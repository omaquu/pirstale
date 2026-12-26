import { useEffect, useRef, useState } from 'react'

export type DeskSceneId = 'workshop' | 'vault' | 'binder'

type Props = {
  imageSrc: string
  depthSrc?: string
  scene?: DeskSceneId
  className?: string
  strength?: number
}

type CandleDef = {
  x: number
  y: number
  h: number
  w: number
  intensity: number
  falloff: number
  seed: number
  isLantern?: number
}

/** Pixel-measured real candle wick coordinates for each tabletop background. */
const SCENE_CANDLES: Record<DeskSceneId, CandleDef[]> = {
  workshop: [
    { x: 0.1373, y: 0.1750, h: 0.036, w: 0.0115, intensity: 0.14, falloff: 3.4, seed: 1.3 },
    { x: 0.1902, y: 0.0800, h: 0.044, w: 0.0135, intensity: 0.15, falloff: 3.1, seed: 4.7 },
    { x: 0.8277, y: 0.0966, h: 0.045, w: 0.0150, intensity: 0.16, falloff: 2.8, seed: 8.1 },
    { x: 0.9073, y: 0.5189, h: 0.042, w: 0.0135, intensity: 0.15, falloff: 3.1, seed: 12.4 },
    { x: 0.9490, y: 0.6134, h: 0.034, w: 0.0110, intensity: 0.13, falloff: 3.6, seed: 16.9 },
    { x: 0.9844, y: 0.3241, h: 0.028, w: 0.0160, intensity: 0.10, falloff: 4.2, seed: 21.2, isLantern: 1 },
  ],
  vault: [
    { x: 0.0648, y: 0.1366, h: 0.044, w: 0.0130, intensity: 0.14, falloff: 3.0, seed: 2.1 },
    { x: 0.1827, y: 0.0926, h: 0.046, w: 0.0135, intensity: 0.15, falloff: 2.7, seed: 6.4 },
    { x: 0.8248, y: 0.0873, h: 0.044, w: 0.0130, intensity: 0.15, falloff: 2.7, seed: 10.8 },
    { x: 0.9260, y: 0.1550, h: 0.040, w: 0.0120, intensity: 0.14, falloff: 3.1, seed: 15.3 },
  ],
  binder: [
    { x: 0.7895, y: 0.1185, h: 0.056, w: 0.0170, intensity: 0.17, falloff: 2.1, seed: 3.7 },
  ],
}

const MAX_CANDLES = 6

function inferScene(imageSrc: string, explicit?: DeskSceneId): DeskSceneId {
  if (explicit) return explicit
  if (imageSrc.includes('vault')) return 'vault'
  if (imageSrc.includes('binder')) return 'binder'
  return 'workshop'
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
 * Clean Original Tabletop Artwork + Live Procedural Burning Candle Flames:
 * - Zero depth-map distortion, zero fake specular/plastic sheen: wood, leather & stone stay 100% natural and crisp.
 * - Live animated teardrop candle flames pinned pixel-exact to each real candle wick + subtle matte warm flicker.
 * - Smooth closer camera framing on the Collector Binder page.
 */
const FRAG_SRC = `
precision highp float;

uniform sampler2D uColor;
uniform vec2 uResolution;
uniform vec2 uImageSize;
uniform float uTime;
uniform float uCameraZoom;
uniform vec2 uCameraCenter;
// uCandles[i] = (wickX, wickY, flameH, intensity)
uniform vec4 uCandles[${MAX_CANDLES}];
// uCandleMeta[i] = (flameW, seed, isLantern, falloff)
uniform vec4 uCandleMeta[${MAX_CANDLES}];

varying vec2 vUv;

vec2 coverZoomUv(vec2 uv, vec2 canvasSize, vec2 imgSize, float zoom, vec2 center) {
  float canvasAspect = canvasSize.x / max(canvasSize.y, 1.0);
  float imgAspect = imgSize.x / max(imgSize.y, 1.0);
  vec2 scale = vec2(1.0);
  if (canvasAspect > imgAspect) {
    scale.y = imgAspect / canvasAspect;
  } else {
    scale.x = canvasAspect / imgAspect;
  }
  vec2 zUv = (uv - 0.5) * (scale / max(zoom, 1.0)) + center;
  return clamp(zUv, 0.001, 0.999);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float candleFlicker(float t, float seed) {
  float slow = sin(t * 3.1 + seed) * 0.055 + sin(t * 5.7 + seed * 1.7) * 0.04;
  float fast = sin(t * 11.3 + seed * 2.3) * 0.028 + sin(t * 17.9 + seed * 0.9) * 0.016;
  float dip = pow(max(0.0, sin(t * 1.9 + seed * 3.1)), 6.0) * 0.07;
  return clamp(1.0 + slow + fast - dip, 0.80, 1.18);
}

float candleSway(float t, float seed) {
  return sin(t * 2.8 + seed * 1.4) * 0.45
       + sin(t * 6.9 + seed * 2.6) * 0.28
       + cos(t * 12.1 + seed * 0.7) * 0.14;
}

void main() {
  vec2 uv = coverZoomUv(vUv, uResolution, uImageSize, uCameraZoom, uCameraCenter);
  float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);

  // Subtle rising heat shimmer strictly right above each candle flame tip
  vec2 shimmer = vec2(0.0);
  for (int i = 0; i < ${MAX_CANDLES}; i++) {
    vec4 c = uCandles[i];
    vec4 m = uCandleMeta[i];
    if (c.w > 0.001 && m.z < 0.5) {
      float fx = (uv.x - c.x) / max(m.x, 0.004);
      float fy = (c.y - uv.y) / max(c.z, 0.008);
      if (fy > 0.55 && fy < 2.5 && abs(fx) < 1.6) {
        float env = smoothstep(0.55, 1.05, fy) * smoothstep(2.5, 1.25, fy) * smoothstep(1.6, 0.0, abs(fx));
        float wave = sin(fy * 10.0 - uTime * 9.5 + m.y) * cos(fx * 5.0 + uTime * 4.2);
        shimmer.x += wave * env * 0.0010;
      }
    }
  }
  vec2 sampleUv = clamp(uv + shimmer, 0.001, 0.999);

  // Original untouched tabletop artwork (crisp matte wood, leather & stone)
  vec3 col = texture2D(uColor, sampleUv).rgb;

  // Replace frozen static flame highlight on each wick with background so the live flame doesn't double
  for (int i = 0; i < ${MAX_CANDLES}; i++) {
    vec4 c = uCandles[i];
    vec4 m = uCandleMeta[i];
    if (c.w > 0.001 && m.z < 0.5) {
      float fx = (uv.x - c.x) / max(m.x, 0.004);
      float fy = (c.y - uv.y) / max(c.z, 0.008);
      if (fy > 0.02 && fy < 1.30 && abs(fx) < 1.35) {
        float staticMask = smoothstep(1.30, 0.45, length(vec2(fx * 0.95, (fy - 0.56) * 1.45)));
        float brightFlame = smoothstep(0.56, 0.90, luma(col));
        float replaceAmt = staticMask * brightFlame * smoothstep(0.02, 0.16, fy);
        if (replaceAmt > 0.001) {
          vec3 bgL = texture2D(uColor, clamp(vec2(c.x - m.x * 2.5, uv.y), 0.001, 0.999)).rgb;
          vec3 bgR = texture2D(uColor, clamp(vec2(c.x + m.x * 2.5, uv.y), 0.001, 0.999)).rgb;
          vec3 cleanBg = min(bgL, bgR) * 0.65 + (bgL + bgR) * 0.175;
          col = mix(col, cleanBg, replaceAmt * 0.92);
        }
      }
    }
  }

  // Gentle, purely matte warm candlelight breathing around each candle (zero specular / zero plastic shine)
  vec3 matteLight = vec3(0.0);
  for (int i = 0; i < ${MAX_CANDLES}; i++) {
    vec4 c = uCandles[i];
    vec4 m = uCandleMeta[i];
    if (c.w <= 0.001) continue;
    float flk = candleFlicker(uTime, m.y);
    float swy = candleSway(uTime, m.y);
    vec2 lightUv = vec2(c.x + swy * m.x * 0.25, c.y - c.z * 0.45);
    float dist2 = length((lightUv - sampleUv) * vec2(imgAspect, 1.0));
    float atten = 1.0 / (1.0 + dist2 * dist2 * m.w * 3.8);
    // Centered around 0 so the table only subtly breathes warmer/cooler with the flame
    float breathe = (flk - 0.96) * 1.35;
    matteLight += vec3(1.0, 0.72, 0.34) * c.w * atten * (0.28 + breathe);
  }
  col *= (vec3(1.0) + matteLight);

  // Live procedural burning candle flame shader right on each wick
  for (int i = 0; i < ${MAX_CANDLES}; i++) {
    vec4 c = uCandles[i];
    vec4 m = uCandleMeta[i];
    if (c.w <= 0.001) continue;

    float flk = candleFlicker(uTime, m.y);
    float swy = candleSway(uTime, m.y);
    float fx = (uv.x - c.x) / max(m.x, 0.004);
    float fy = (c.y - uv.y) / max(c.z, 0.008);

    if (m.z > 0.5) {
      float dLan = length(vec2(fx * 0.7, (fy - 0.45) * 0.85));
      float lanGlow = exp(-dLan * 2.2) * 0.44 * flk + exp(-dLan * 0.9) * 0.13 * flk;
      col += vec3(1.0, 0.66, 0.24) * lanGlow;
      continue;
    }

    // Soft atmospheric halo around flame + warm wax glow right under wick
    vec2 glowVec = vec2((uv.x - c.x - swy * m.x * 0.16) * imgAspect, uv.y - (c.y - c.z * 0.46));
    float gDist = length(glowVec) / max(c.z, 0.01);
    float innerHalo = exp(-gDist * 2.45) * 0.36 * flk;
    float outerHalo = exp(-gDist * 0.85) * 0.11 * flk;
    col += vec3(1.0, 0.64, 0.20) * innerHalo + vec3(1.0, 0.46, 0.10) * outerHalo;

    if (fy > -0.80 && fy < 0.12 && abs(fx) < 1.7) {
      float waxGlow = exp(-length(vec2(fx * 0.75, (fy + 0.26) * 1.7)) * 2.2) * 0.28 * flk;
      col += vec3(1.0, 0.58, 0.16) * waxGlow;
    }

    if (fy > -0.14 && fy < 1.45 && abs(fx) < 2.2) {
      float heightPulse = 0.94 + (flk - 1.0) * 0.65 + 0.045 * sin(uTime * 13.7 + m.y);
      float y = fy / max(heightPulse, 0.75);

      float tipTurb = sin(uTime * 10.4 + y * 5.8 + m.y * 1.9) * 0.14 * y;
      float bend = (swy * 0.52 * y * y) + tipTurb * y;
      float xLocal = fx - bend;

      float yClamp = clamp(y, 0.0, 1.0);
      float flutter = 1.0 + 0.075 * sin(y * 8.5 - uTime * 12.0 + m.y);
      float halfW = sin(pow(yClamp, 0.78) * 3.1415926) * mix(1.05, 0.42, yClamp) * flutter;

      float r = abs(xLocal) / max(halfW, 0.001);
      float inY = smoothstep(-0.04, 0.10, y) * smoothstep(1.04, 0.78, y);
      float body = smoothstep(1.12, 0.14, r) * inY;

      float coreDist = length(vec2(xLocal / max(halfW * 0.56, 0.001), (y - 0.34) * 2.15));
      float core = smoothstep(1.0, 0.05, coreDist) * inY;

      float blueDist = length(vec2(xLocal * 1.45, (y - 0.10) * 4.2));
      float blueZone = smoothstep(1.0, 0.15, blueDist) * smoothstep(0.28, 0.06, y) * smoothstep(-0.03, 0.04, y);

      float wickStub = smoothstep(0.18, 0.04, abs(fx)) * smoothstep(-0.10, 0.0, fy) * smoothstep(0.17, 0.07, fy);
      float ember = smoothstep(0.22, 0.03, length(vec2(fx * 1.4, (fy - 0.11) * 2.4)));

      vec3 outerCol = vec3(1.0, 0.32, 0.04);
      vec3 midCol = vec3(1.0, 0.74, 0.18);
      vec3 hotCol = vec3(1.0, 0.99, 0.90);

      vec3 flameCol = mix(outerCol, midCol, smoothstep(1.0, 0.25, r) * smoothstep(1.02, 0.25, y));
      flameCol = mix(flameCol, hotCol, clamp(core * 1.15, 0.0, 1.0));
      flameCol = mix(flameCol, vec3(0.32, 0.56, 1.0), blueZone * 0.55);

      col = mix(col, vec3(0.05, 0.03, 0.02), wickStub * 0.85);
      col += vec3(1.0, 0.42, 0.08) * ember * 0.65;
      col = mix(col, flameCol, clamp(body * 0.92, 0.0, 0.96));
      col += flameCol * (core * 0.50 + body * 0.24) * flk;
    }
  }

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

export function DepthParallaxBackdrop({ imageSrc, scene, className = '' }: Props) {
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
    const uResolution = gl.getUniformLocation(prog, 'uResolution')
    const uImageSize = gl.getUniformLocation(prog, 'uImageSize')
    const uTime = gl.getUniformLocation(prog, 'uTime')
    const uCameraZoom = gl.getUniformLocation(prog, 'uCameraZoom')
    const uCameraCenter = gl.getUniformLocation(prog, 'uCameraCenter')
    const uCandles = gl.getUniformLocation(prog, 'uCandles[0]') ?? gl.getUniformLocation(prog, 'uCandles')
    const uCandleMeta = gl.getUniformLocation(prog, 'uCandleMeta[0]') ?? gl.getUniformLocation(prog, 'uCandleMeta')

    const resolvedScene = inferScene(imageSrc, scene)
    const candleList = SCENE_CANDLES[resolvedScene]
    const candleData = new Float32Array(MAX_CANDLES * 4)
    const candleMetaData = new Float32Array(MAX_CANDLES * 4)
    for (let i = 0; i < Math.min(candleList.length, MAX_CANDLES); i++) {
      const c = candleList[i]
      candleData[i * 4 + 0] = c.x
      candleData[i * 4 + 1] = c.y
      candleData[i * 4 + 2] = c.h
      candleData[i * 4 + 3] = c.intensity
      candleMetaData[i * 4 + 0] = c.w
      candleMetaData[i * 4 + 1] = c.seed
      candleMetaData[i * 4 + 2] = c.isLantern ?? 0
      candleMetaData[i * 4 + 3] = c.falloff
    }
    gl.uniform4fv(uCandles, candleData)
    gl.uniform4fv(uCandleMeta, candleMetaData)

    let colorTex: WebGLTexture | null = null
    let imgW = 1344
    let imgH = 756
    let textureLoaded = false
    const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

    const computeCamera = () => {
      if (resolvedScene !== 'binder') {
        return { zoom: 1.0, cx: 0.5, cy: 0.5 }
      }
      const vw = window.innerWidth || 1920
      const narrowBoost = Math.max(0, Math.min(0.18, (1720 - vw) / 2600))
      return {
        zoom: 1.18 + narrowBoost,
        cx: 0.535,
        cy: 0.435 - narrowBoost * 0.22,
      }
    }

    const resize = () => {
      if (disposed) return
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
      if (disposed || !textureLoaded) return
      const cam = computeCamera()
      gl.uniform2f(uResolution, canvas.width, canvas.height)
      gl.uniform2f(uImageSize, imgW, imgH)
      gl.uniform1f(uTime, tSec)
      gl.uniform1f(uCameraZoom, cam.zoom)
      gl.uniform2f(uCameraCenter, cam.cx, cam.cy)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        resize()
        draw((performance.now() - startMs) / 1000)
      }, 90)
    }
    window.addEventListener('resize', onResize)

    const startMs = performance.now()
    let lastDrawMs = 0
    const FRAME_MS = 40

    const tick = (now: number) => {
      if (disposed) return
      rafId = requestAnimationFrame(tick)
      if (now - lastDrawMs < FRAME_MS) return
      if (document.hidden || document.querySelector('dialog[open]')) return
      lastDrawMs = now
      draw((now - startMs) / 1000)
    }

    loadImg(imageSrc)
      .then((colImg) => {
        if (disposed) return
        imgW = colImg.naturalWidth || 1344
        imgH = colImg.naturalHeight || 756
        colorTex = gl.createTexture()
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, colorTex)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, colImg)
        gl.uniform1i(uColor, 0)
        textureLoaded = true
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
      if (buf) gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [imageSrc, scene])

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
