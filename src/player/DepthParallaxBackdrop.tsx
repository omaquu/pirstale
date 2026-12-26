import { useEffect, useRef, useState } from 'react'

type Props = {
  imageSrc: string
  depthSrc: string
  className?: string
  /** Relief depth intensity (default 1.0). */
  strength?: number
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

/**
 * Static single-pass PBR Depth Relief & Contact Shadow Shader:
 * - Zero mouse movement, zero animation loop (renders ONCE on load/resize -> 0% GPU/CPU usage!).
 * - Uses the AI PBR depth map to:
 *   1. Cast realistic directional contact shadows from tall props (candles, bottles, crystals, desk edges)
 *      onto the wooden tabletop below them so foreground objects visually lift OFF the table.
 *   2. Compute 3D surface normals from the depth gradient to add warm golden candlelight rim highlights
 *      and subtle cool shadow bevels on raised edges.
 *   3. Add gentle foreground/background depth separation (warm crisp lift on raised objects, deeper moody tabletop).
 */
const FRAG_SRC = `
precision mediump float;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform vec2 uResolution;
uniform vec2 uImageSize;
uniform float uRelief;
varying vec2 vUv;

vec2 coverUv(vec2 uv, vec2 canvasSize, vec2 imgSize) {
  float canvasAspect = canvasSize.x / max(canvasSize.y, 1.0);
  float imgAspect = imgSize.x / max(imgSize.y, 1.0);
  vec2 scale = vec2(1.0);
  if (canvasAspect > imgAspect) {
    scale.y = imgAspect / canvasAspect;
  } else {
    scale.x = canvasAspect / imgAspect;
  }
  return (uv - 0.5) * scale + 0.5;
}

float sampleDepth(vec2 uv) {
  return texture2D(uDepth, clamp(uv, 0.002, 0.998)).r;
}

void main() {
  vec2 uv = coverUv(vUv, uResolution, uImageSize);
  vec4 base = texture2D(uColor, uv);
  float d = sampleDepth(uv);

  vec2 px = vec2(1.0 / max(uImageSize.x, 1.0), 1.0 / max(uImageSize.y, 1.0));

  // 1. Multi-radius Sobel-like depth gradient for crisp 3D surface normal
  vec2 gStep = px * 2.4;
  float dL = sampleDepth(uv - vec2(gStep.x, 0.0));
  float dR = sampleDepth(uv + vec2(gStep.x, 0.0));
  float dU = sampleDepth(uv - vec2(0.0, gStep.y));
  float dD = sampleDepth(uv + vec2(0.0, gStep.y));
  float dx = dR - dL;
  float dy = dD - dU;
  vec3 normal = normalize(vec3(-dx * 5.2 * uRelief, -dy * 5.2 * uRelief, 1.0));

  // 2. Dual-candlelight raymarched directional cast shadows + contact AO onto the wooden tabletop
  // Longer reach (12 steps, ~90px) with soft penumbra so candles, vials & crystals cast clear shadows across the table.
  vec2 dirRight = normalize(vec2(0.58, -0.81));  // toward upper-right candle light
  vec2 dirLeft  = normalize(vec2(-0.56, -0.83)); // toward upper-left candle light
  float castRight = 0.0;
  float castLeft = 0.0;
  for (int i = 1; i <= 12; i++) {
    float fi = float(i);
    float dist = fi * 7.5;
    float falloff = 1.0 - (fi - 1.0) / 13.0;
    float hR = sampleDepth(uv + dirRight * px * dist) - d - 0.012 * (1.0 + fi * 0.14);
    float hL = sampleDepth(uv + dirLeft  * px * dist) - d - 0.012 * (1.0 + fi * 0.14);
    castRight = max(castRight, clamp(hR * 4.2, 0.0, 1.0) * falloff);
    castLeft  = max(castLeft,  clamp(hL * 4.2, 0.0, 1.0) * falloff);
  }
  float castShadow = clamp(castRight * 0.62 + castLeft * 0.44, 0.0, 0.88);

  // Tight contact ambient occlusion right where objects sit on the tabletop
  float ringAvg = (
    sampleDepth(uv + vec2(px.x * 10.0, 0.0)) +
    sampleDepth(uv - vec2(px.x * 10.0, 0.0)) +
    sampleDepth(uv + vec2(0.0, px.y * 10.0)) +
    sampleDepth(uv - vec2(0.0, px.y * 10.0)) +
    sampleDepth(uv + vec2(px.x * 6.0, -px.y * 6.0)) +
    sampleDepth(uv + vec2(-px.x * 6.0, -px.y * 6.0))
  ) / 6.0;
  float cavityAo = clamp(max(0.0, ringAvg - d - 0.006) * 2.8, 0.0, 0.55);

  // Only lower surfaces (tabletop) receive full cast shadows; tall objects stay crisp and lit
  float shadowReceiver = 1.0 - smoothstep(0.68, 0.94, d) * 0.7;
  float shadowFactor = clamp(1.0 - (castShadow * 0.62 + cavityAo * 0.55) * shadowReceiver * uRelief, 0.30, 1.0);

  // 3. Dual warm candlelight rim + subtle tabletop wood reflection sheen
  vec3 keyLight = normalize(vec3(0.46, -0.58, 0.67));
  vec3 fillLight = normalize(vec3(-0.48, -0.34, 0.81));
  float keyDiff = max(0.0, dot(normal, keyLight));
  float fillDiff = max(0.0, dot(normal, fillLight));
  float edgeStrength = clamp(length(vec2(dx, dy)) * 10.5, 0.0, 1.0);
  float rimSpec = pow(max(0.0, dot(normal, normalize(vec3(0.38, -0.62, 0.68)))), 2.8) * edgeStrength;

  // Soft warm wood-polish specular reflection on unshadowed tabletop zones near the top candles
  float tableFlat = 1.0 - smoothstep(0.02, 0.16, length(vec2(dx, dy)));
  float topWarmGlow = smoothstep(0.85, 0.05, uv.y) * tableFlat * shadowFactor;

  // 4. Foreground elevation pop: raised props stay crisp & warm while shadows carve deeply into the wood below
  float elevation = smoothstep(0.30, 0.88, d);
  vec3 col = base.rgb * shadowFactor;
  // Cool tint slightly inside cast shadows so warm candlelight contrast pops
  col = mix(col * vec3(0.86, 0.88, 1.04), col, shadowFactor);
  col *= mix(0.92, 1.09, elevation);
  col += vec3(1.0, 0.82, 0.48) * (keyDiff * 0.095 + rimSpec * 0.30) * (0.42 + 0.58 * elevation) * shadowFactor * uRelief;
  col += vec3(1.0, 0.78, 0.42) * topWarmGlow * 0.06 * uRelief;
  col += vec3(0.68, 0.74, 1.0) * fillDiff * 0.03 * uRelief;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export function DepthParallaxBackdrop({ imageSrc, depthSrc, className = '', strength = 1.0 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [glReady, setGlReady] = useState(false)

  useEffect(() => {
    setGlReady(false)
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true })
    if (!gl) return

    let disposed = false

    const compile = (type: number, source: string) => {
      const sh = gl.createShader(type)
      if (!sh) return null
      gl.shaderSource(sh, source)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh)
        return null
      }
      return sh
    }

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC)
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC)
    if (!vs || !fs) return
    const prog = gl.createProgram()
    if (!prog) return
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog)
      return
    }
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const aPos = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    const uColor = gl.getUniformLocation(prog, 'uColor')
    const uDepth = gl.getUniformLocation(prog, 'uDepth')
    const uResolution = gl.getUniformLocation(prog, 'uResolution')
    const uImageSize = gl.getUniformLocation(prog, 'uImageSize')
    const uRelief = gl.getUniformLocation(prog, 'uRelief')

    const makeTex = (unit: number, img: HTMLImageElement) => {
      const tex = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      return tex
    }

    let colorTex: WebGLTexture | null = null
    let depthTex: WebGLTexture | null = null
    let imgW = 1920
    let imgH = 1080
    let texturesLoaded = false
    const reliefScale = strength < 0.2 ? 1.0 : strength

    const renderOnce = () => {
      if (disposed || !texturesLoaded) return
      const w = Math.max(1, Math.floor(window.innerWidth))
      const h = Math.max(1, Math.floor(window.innerHeight))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uResolution, canvas.width, canvas.height)
      gl.uniform2f(uImageSize, imgW, imgH)
      gl.uniform1f(uRelief, reliefScale)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(renderOnce, 120)
    }
    window.addEventListener('resize', onResize)

    Promise.all([loadImg(imageSrc), loadImg(depthSrc)])
      .then(([colImg, depImg]) => {
        if (disposed) return
        imgW = colImg.naturalWidth || 1920
        imgH = colImg.naturalHeight || 1080
        colorTex = makeTex(0, colImg)
        depthTex = makeTex(1, depImg)
        gl.uniform1i(uColor, 0)
        gl.uniform1i(uDepth, 1)
        texturesLoaded = true
        renderOnce()
        setGlReady(true)
      })
      .catch(() => {
        // Fallback <img> stays cleanly visible
      })

    return () => {
      disposed = true
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      if (colorTex) gl.deleteTexture(colorTex)
      if (depthTex) gl.deleteTexture(depthTex)
      if (buf) gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [imageSrc, depthSrc, strength])

  return (
    <>
      <img
        className={`v2-backdrop-img ${className}`}
        src={imageSrc}
        alt=""
        aria-hidden="true"
        style={glReady ? { opacity: 0 } : undefined}
      />
      <canvas
        ref={canvasRef}
        className={`v2-backdrop-depth-canvas ${className}${glReady ? ' is-ready' : ''}`}
        aria-hidden="true"
      />
    </>
  )
}
