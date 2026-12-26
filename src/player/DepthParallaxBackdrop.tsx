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
 * Razor-sharp PBR Candlelight & Swaying Shadow Shader:
 * - Native DPR resolution (crisp wood grain, zero blur!).
 * - Multi-harmonic flickering candle flames in upper corners + gently drifting warm light pools across the table.
 * - Cast shadows from candles, vials, crystals & desk edges subtly dance/sway in real time with the flame.
 * - Throttled to an ultra-light ~22 FPS and auto-paused whenever a <dialog open> (e.g. PackOpeningModal) is active -> zero lag!
 */
const FRAG_SRC = `
precision mediump float;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform vec2 uResolution;
uniform vec2 uImageSize;
uniform float uTime;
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
  vec2 px = vec2(1.0 / max(uImageSize.x, 1.0), 1.0 / max(uImageSize.y, 1.0));

  // Crisp subtle unsharp boost so tabletop wood grain stays razor-sharp
  vec3 cCenter = texture2D(uColor, uv).rgb;
  vec3 cBlur = (
    texture2D(uColor, clamp(uv + vec2(px.x, 0.0), 0.001, 0.999)).rgb +
    texture2D(uColor, clamp(uv - vec2(px.x, 0.0), 0.001, 0.999)).rgb +
    texture2D(uColor, clamp(uv + vec2(0.0, px.y), 0.001, 0.999)).rgb +
    texture2D(uColor, clamp(uv - vec2(0.0, px.y), 0.001, 0.999)).rgb
  ) * 0.25;
  vec3 base = clamp(cCenter + (cCenter - cBlur) * 0.28, 0.0, 1.0);

  float d = sampleDepth(uv);

  // 1. Crisp 3D surface normal from depth map
  vec2 gStep = px * 2.0;
  float dx = sampleDepth(uv + vec2(gStep.x, 0.0)) - sampleDepth(uv - vec2(gStep.x, 0.0));
  float dy = sampleDepth(uv + vec2(0.0, gStep.y)) - sampleDepth(uv - vec2(0.0, gStep.y));
  vec3 normal = normalize(vec3(-dx * 4.8 * uRelief, -dy * 4.8 * uRelief, 1.0));

  // 2. Organic flickering candle flames (intensity + gentle flame sway)
  float f1 = 1.0
    + 0.11 * sin(uTime * 3.7)
    + 0.06 * sin(uTime * 8.3 + 1.1)
    + 0.035 * sin(uTime * 15.1 + 2.4);
  float f2 = 1.0
    + 0.10 * sin(uTime * 3.1 + 2.2)
    + 0.055 * sin(uTime * 7.6 + 0.5)
    + 0.03 * sin(uTime * 13.9 + 4.0);

  vec2 sway1 = vec2(sin(uTime * 2.3) * 0.035, cos(uTime * 2.9) * 0.025);
  vec2 sway2 = vec2(cos(uTime * 2.1 + 1.4) * 0.035, sin(uTime * 2.6 + 0.8) * 0.025);

  // Virtual candle light positions (upper-right & upper-left + warm ambient sweep)
  vec2 candlePosR = vec2(0.84, 0.14) + sway1;
  vec2 candlePosL = vec2(0.16, 0.18) + sway2;

  vec2 toR = candlePosR - uv;
  vec2 toL = candlePosL - uv;
  float distR = length(toR * vec2(1.15, 1.0));
  float distL = length(toL * vec2(1.15, 1.0));
  float attenR = 1.0 / (1.0 + distR * distR * 2.35);
  float attenL = 1.0 / (1.0 + distL * distL * 2.75);

  // 3. Dynamic depth-map cast shadows swaying gently with the candle flames (8 crisp steps)
  vec2 dirR = normalize(toR + vec2(0.0001));
  vec2 dirL = normalize(toL + vec2(0.0001));
  float castR = 0.0;
  float castL = 0.0;
  for (int i = 1; i <= 8; i++) {
    float fi = float(i);
    float stepD = fi * 9.5;
    float falloff = 1.0 - (fi - 1.0) / 9.0;
    float hR = sampleDepth(uv + dirR * px * stepD) - d - 0.014 * (1.0 + fi * 0.12);
    float hL = sampleDepth(uv + dirL * px * stepD) - d - 0.014 * (1.0 + fi * 0.12);
    castR = max(castR, clamp(hR * 3.8, 0.0, 1.0) * falloff);
    castL = max(castL, clamp(hL * 3.8, 0.0, 1.0) * falloff);
  }

  // Contact AO right around object bases
  float ringAvg = (
    sampleDepth(uv + vec2(px.x * 8.0, 0.0)) +
    sampleDepth(uv - vec2(px.x * 8.0, 0.0)) +
    sampleDepth(uv + vec2(0.0, px.y * 8.0)) +
    sampleDepth(uv - vec2(0.0, px.y * 8.0))
  ) * 0.25;
  float cavityAo = clamp(max(0.0, ringAvg - d - 0.007) * 2.5, 0.0, 0.45);

  float receiver = 1.0 - smoothstep(0.66, 0.94, d) * 0.72;
  float visR = clamp(1.0 - castR * 0.78 * receiver * uRelief, 0.22, 1.0);
  float visL = clamp(1.0 - castL * 0.72 * receiver * uRelief, 0.28, 1.0);
  float combinedShadow = clamp(mix(visR, visL, 0.42) * (1.0 - cavityAo * 0.55 * receiver), 0.34, 1.0);

  // 4. Moving candlelight diffuse + crisp rim highlights on candles, brass & crystals
  vec3 lVecR = normalize(vec3(toR.x * 1.4, toR.y * 1.4, 0.58));
  vec3 lVecL = normalize(vec3(toL.x * 1.4, toL.y * 1.4, 0.62));
  float nDotR = max(0.0, dot(normal, lVecR));
  float nDotL = max(0.0, dot(normal, lVecL));
  float edgeMask = clamp(length(vec2(dx, dy)) * 10.0, 0.0, 1.0);
  float rimR = pow(nDotR, 2.6) * edgeMask * attenR * f1 * visR;
  float rimL = pow(nDotL, 2.6) * edgeMask * attenL * f2 * visL;

  // Gently sweeping warm candle reflection across the flat tabletop
  float sweep = 0.5 + 0.5 * sin(uv.x * 3.8 - uv.y * 2.1 + uTime * 0.75);
  float candlePool = (attenR * f1 * visR * 0.85 + attenL * f2 * visL * 0.68);
  float elevation = smoothstep(0.32, 0.88, d);

  vec3 col = base * combinedShadow;
  col = mix(col * vec3(0.88, 0.90, 1.05), col, combinedShadow);
  col *= mix(0.92, 1.08, elevation);
  // Warm flickering firelight pool & moving reflection on tabletop
  col += base * vec3(1.0, 0.76, 0.38) * (candlePool * 0.34 + sweep * 0.055 * combinedShadow) * uRelief;
  // Crisp golden candlelight specular rims on raised props
  col += vec3(1.0, 0.84, 0.48) * (rimR * 0.42 + rimL * 0.32 + (nDotR * attenR * f1 * visR + nDotL * attenL * f2 * visL) * 0.09) * uRelief;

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
    let rafId = 0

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
    const uTime = gl.getUniformLocation(prog, 'uTime')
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
    const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

    const resize = () => {
      if (disposed) return
      // Full crisp native DPR (capped at 1.75) so wood grain & candlelight details are razor-sharp
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      const w = Math.max(1, Math.floor(window.innerWidth * dpr))
      const h = Math.max(1, Math.floor(window.innerHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
    }

    const draw = (tSec: number) => {
      if (disposed || !texturesLoaded) return
      gl.uniform2f(uResolution, canvas.width, canvas.height)
      gl.uniform2f(uImageSize, imgW, imgH)
      gl.uniform1f(uTime, tSec)
      gl.uniform1f(uRelief, reliefScale)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        resize()
        draw((performance.now() - startMs) / 1000)
      }, 100)
    }
    window.addEventListener('resize', onResize)

    const startMs = performance.now()
    let lastDrawMs = 0
    const FRAME_MS = 45 // ~22 FPS: organic silky candlelight flicker with ~65% less GPU load than 60 FPS!

    const tick = (now: number) => {
      if (disposed) return
      rafId = requestAnimationFrame(tick)
      if (now - lastDrawMs < FRAME_MS) return
      // Pause immediately when tab is hidden or a modal dialog (e.g. PackOpeningModal) is open -> zero pack-opening lag!
      if (document.hidden || document.querySelector('dialog[open]')) return
      lastDrawMs = now
      draw((now - startMs) / 1000)
    }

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
        resize()
        draw(0)
        setGlReady(true)
        if (!reducedMotion) {
          rafId = requestAnimationFrame(tick)
        }
      })
      .catch(() => {
        // Fallback <img> stays cleanly visible
      })

    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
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
