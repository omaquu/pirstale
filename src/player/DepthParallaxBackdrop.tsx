import { useEffect, useRef, useState } from 'react'

type Props = {
  imageSrc: string
  depthSrc: string
  className?: string
  /** Parallax displacement intensity in UV units (default 0.018). */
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

const FRAG_SRC = `
precision mediump float;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform vec2 uOffset;
uniform vec2 uResolution;
uniform vec2 uImageSize;
uniform float uTime;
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
  // Slight 3% zoom margin so parallax displacement never exposes texture edges
  return (uv - 0.5) * scale * 0.96 + 0.5;
}

void main() {
  vec2 baseUv = coverUv(vUv, uResolution, uImageSize);

  // Two-step parallax occlusion sampling using the AI PBR depth map
  float d0 = texture2D(uDepth, baseUv).r;
  vec2 uv1 = clamp(baseUv + uOffset * (d0 - 0.45), 0.002, 0.998);
  float d1 = texture2D(uDepth, uv1).r;
  float depth = mix(d0, d1, 0.55);
  vec2 finalUv = clamp(baseUv + uOffset * (depth - 0.45), 0.002, 0.998);

  vec4 color = texture2D(uColor, finalUv);

  // Subtle candlelight relief micro-shading derived from local depth slope
  vec2 px = vec2(1.8 / max(uImageSize.x, 1.0), 1.8 / max(uImageSize.y, 1.0));
  float dx = texture2D(uDepth, clamp(finalUv + vec2(px.x, 0.0), 0.0, 1.0)).r
           - texture2D(uDepth, clamp(finalUv - vec2(px.x, 0.0), 0.0, 1.0)).r;
  float dy = texture2D(uDepth, clamp(finalUv + vec2(0.0, px.y), 0.0, 1.0)).r
           - texture2D(uDepth, clamp(finalUv - vec2(0.0, px.y), 0.0, 1.0)).r;
  vec3 normal = normalize(vec3(-dx * 2.2, -dy * 2.2, 1.0));
  vec3 lightDir = normalize(vec3(-uOffset.x * 16.0, -0.35 - uOffset.y * 12.0, 1.0));
  float rim = max(0.0, dot(normal, lightDir)) * 0.11;

  color.rgb += vec3(1.0, 0.84, 0.56) * rim;
  gl_FragColor = vec4(color.rgb, 1.0);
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

export function DepthParallaxBackdrop({ imageSrc, depthSrc, className = '', strength = 0.017 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [glReady, setGlReady] = useState(false)

  useEffect(() => {
    setGlReady(false)
    const canvas = canvasRef.current
    if (!canvas) return
    const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false })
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
    const uOffset = gl.getUniformLocation(prog, 'uOffset')
    const uResolution = gl.getUniformLocation(prog, 'uResolution')
    const uImageSize = gl.getUniformLocation(prog, 'uImageSize')
    const uTime = gl.getUniformLocation(prog, 'uTime')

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
    let targetX = 0
    let targetY = 0
    let curX = 0
    let curY = 0
    let texturesLoaded = false

    const drawFrame = () => {
      if (disposed || !texturesLoaded) return
      gl.uniform2f(uOffset, curX * strength, curY * strength)
      gl.uniform2f(uResolution, canvas.width, canvas.height)
      gl.uniform2f(uImageSize, imgW, imgH)
      gl.uniform1f(uTime, 0)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    const tick = () => {
      rafId = 0
      if (disposed || !texturesLoaded) return
      if (document.hidden || document.querySelector('dialog[open]')) return
      const dx = targetX - curX
      const dy = targetY - curY
      if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
        curX = targetX
        curY = targetY
        drawFrame()
        return
      }
      curX += dx * 0.12
      curY += dy * 0.12
      drawFrame()
      rafId = requestAnimationFrame(tick)
    }

    const scheduleRender = () => {
      if (disposed || !texturesLoaded || rafId !== 0) return
      if (document.hidden || document.querySelector('dialog[open]')) return
      rafId = requestAnimationFrame(tick)
    }

    const resize = () => {
      // Cap at 1x native CSS pixel resolution so the fullscreen depth shader stays silky-smooth with zero lag
      const w = Math.max(1, Math.floor(window.innerWidth))
      const h = Math.max(1, Math.floor(window.innerHeight))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
      drawFrame()
    }

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1
      targetX = Math.max(-1, Math.min(1, nx))
      targetY = Math.max(-1, Math.min(1, ny))
      scheduleRender()
    }

    const onPointerLeave = () => {
      targetX = 0
      targetY = 0
      scheduleRender()
    }

    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('blur', onPointerLeave)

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
        setGlReady(true)
      })
      .catch(() => {
        // Fallback <img> stays cleanly visible
      })

    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('blur', onPointerLeave)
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
