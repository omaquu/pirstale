// The roulette dealer as a plain photo on a relief mesh (no Gaussian splats): the depth map pushes
// a dense grid forward, the Dev settings set the relief depth, its edge softening and her own light,
// and the vertex shader adds breathing and a little life (sway, a nod, a slight arm drift, a lean
// while the wheel spins). The mesh is continuous, so moving parts stretch the photo but never tear
// it. A copy of the relief in the main scene casts her shadow, cut out by the photo's alpha.
import { useEffect, useMemo, useRef } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import {
  BufferAttribute, CanvasTexture, DoubleSide, LinearFilter, SRGBColorSpace, MathUtils, MeshBasicMaterial, MeshDepthMaterial, PlaneGeometry, ShaderMaterial, Vector2, Vector3,
  type Group, type Texture,
} from 'three'
import { useArtHostScene } from '../../overlay/ArenaArtLayer'
import { getDevRenderSettings, useRenderSetting } from '../../overlay/devRenderSettings'
import type { DealerPortrait } from './CasinoDealerSplat'

const COLUMNS = 256
const ROWS = 384

type Field = { W: number; H: number; depth: Float32Array; alpha: Float32Array }

function readField(image: HTMLImageElement, depthImage: HTMLImageElement): Field {
  const W = image.width, H = image.height
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const rgba = ctx.getImageData(0, 0, W, H).data
  ctx.clearRect(0, 0, W, H)
  ctx.drawImage(depthImage, 0, 0, W, H)
  const d = ctx.getImageData(0, 0, W, H).data
  const depth = new Float32Array(W * H), alpha = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    depth[i] = d[i * 4] / 255
    alpha[i] = rgba[i * 4 + 3] / 255
  }
  return { W, H, depth, alpha }
}

/** Separable box blur. */
function boxBlur(field: Float32Array, W: number, H: number, r: number) {
  if (r < 1) return field.slice()
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    let sum = 0
    for (let x = -r; x <= r; x++) sum += field[y * W + Math.min(W - 1, Math.max(0, x))]
    for (let x = 0; x < W; x++) {
      tmp[y * W + x] = sum / (2 * r + 1)
      sum += field[y * W + Math.min(W - 1, x + r + 1)] - field[y * W + Math.max(0, x - r)]
    }
  }
  for (let x = 0; x < W; x++) {
    let sum = 0
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(H - 1, Math.max(0, y)) * W + x]
    for (let y = 0; y < H; y++) {
      out[y * W + x] = sum / (2 * r + 1)
      sum += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]
    }
  }
  return out
}

/**
 * Depth Studio's edge softening: near the outline the depth blends into an alpha-weighted blur, so
 * the rim curves back smoothly instead of standing as a wall; outside the figure the blur carries the
 * edge depth on, so the cut-out border never jumps to the background.
 */
function softenedDepth(field: Field, softening: number) {
  const { W, H, depth, alpha } = field
  const radius = Math.round(4 + 20 * softening)
  const weighted = boxBlur(depth.map((d, i) => d * alpha[i]), W, H, radius)
  const cover = boxBlur(alpha, W, H, radius)
  const wide = boxBlur(depth.map((d, i) => d * alpha[i]), W, H, 60)
  const wideCover = boxBlur(alpha, W, H, 60)
  const out = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const blurred = cover[i] > 0.02 ? weighted[i] / cover[i] : wideCover[i] > 0.01 ? wide[i] / wideCover[i] : 0.5
    const inside = softening > 0 ? MathUtils.smoothstep(cover[i], 0.5 + 0.1 * softening, 0.97) : 1
    out[i] = alpha[i] > 0.5 ? depth[i] * inside + blurred * (1 - inside) : blurred
  }
  return out
}

/** Displace the grid: z from the softened depth, normals from its slope. */
function applyRelief(geometry: PlaneGeometry, field: Field, soft: Float32Array, width: number, height: number, amount: number) {
  const position = geometry.getAttribute('position') as BufferAttribute
  const normal = geometry.getAttribute('normal') as BufferAttribute
  const { W, H } = field
  const sample = (u: number, v: number) => {
    const x = Math.min(W - 1, Math.max(0, Math.round(u * (W - 1))))
    const y = Math.min(H - 1, Math.max(0, Math.round(v * (H - 1))))
    return (soft[y * W + x] - 0.5) * amount * width
  }
  const n = new Vector3()
  const du = 1 / COLUMNS, dv = 1 / ROWS
  for (let row = 0; row <= ROWS; row++) {
    for (let col = 0; col <= COLUMNS; col++) {
      const i = row * (COLUMNS + 1) + col
      const u = col / COLUMNS, v = row / ROWS
      position.setZ(i, sample(u, v))
      const dzdx = (sample(u + du, v) - sample(u - du, v)) / (2 * du * width)
      const dzdy = (sample(u, v - dv) - sample(u, v + dv)) / (2 * dv * height)
      n.set(-dzdx, -dzdy, 1).normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
  }
  position.needsUpdate = true
  normal.needsUpdate = true
  geometry.computeBoundingSphere()
}

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uBreath;
uniform float uSpin;
uniform vec2 uSize;
varying vec2 vUv;
varying vec3 vNormal;

// Weights from the height on the figure (0 feet, 1 crown) and the distance from her centre line.
vec3 life(vec3 p) {
  float up = clamp(p.y / uSize.y + 0.5, 0.0, 1.0);
  float across = abs(p.x) / (uSize.x * 0.5);
  // Breathing, about every five seconds: the chest fills forward and a little wider, and the upper
  // body with its arms rises.
  float breath = sin(uTime * 1.25) * uBreath;
  float chest = smoothstep(0.5, 0.64, up) * (1.0 - smoothstep(0.78, 0.86, up)) * (1.0 - smoothstep(0.25, 0.6, across));
  p.z += breath * 0.03 * chest;
  p.x += p.x * breath * 0.018 * chest;
  p.y += breath * 0.012 * smoothstep(0.42, 0.78, up);
  // A slow sway from the ankles and a small nod.
  p.x += (sin(uTime * 0.55) * 0.01 + sin(uTime * 0.93 + 1.3) * 0.004) * up * up;
  float head = smoothstep(0.82, 0.9, up) * (1.0 - smoothstep(0.2, 0.34, across));
  p.y += head * sin(uTime * 0.7 + 0.8) * 0.004;
  p.z += head * sin(uTime * 0.7) * 0.008;
  // The arms drift a little, out of step with each other.
  float side = p.x < 0.0 ? -1.0 : 1.0;
  float arm = smoothstep(0.3, 0.5, across) * smoothstep(0.25, 0.4, up) * (1.0 - smoothstep(0.66, 0.76, up));
  p.x += arm * side * 0.008 * sin(uTime * 0.9 + side * 1.4);
  p.z += arm * 0.012 * sin(uTime * 0.8 + side);
  // While the wheel spins she leans into it.
  p.x -= uSpin * 0.03 * smoothstep(0.35, 0.8, up) * (0.6 + 0.4 * sin(uTime * 3.0));
  return p;
}

void main() {
  vUv = uv;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(life(position), 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uLightDir;
uniform float uKey;
uniform float uAmbient;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;
  // The photo has its own lighting; her light only shades the relief on top of it.
  float ndl = max(dot(normalize(vNormal), normalize(uLightDir)), 0.0);
  gl_FragColor = vec4(c.rgb * (uAmbient + uKey * ndl), 1.0);
}
`

const videoVertexShader = /* glsl */ `
uniform sampler2D uDepth;
uniform float uRelief;
uniform vec2 uTexel;
uniform float uTime;
uniform float uSpin;
uniform vec2 uSize;
varying vec2 vUv;
varying vec3 vWorld;

float depthAt(vec2 uv) {
  float d = texture2D(uDepth, uv).r * 0.4;
  d += texture2D(uDepth, uv + vec2(uTexel.x * 2.0, 0.0)).r * 0.15;
  d += texture2D(uDepth, uv - vec2(uTexel.x * 2.0, 0.0)).r * 0.15;
  d += texture2D(uDepth, uv + vec2(0.0, uTexel.y * 2.0)).r * 0.15;
  d += texture2D(uDepth, uv - vec2(0.0, uTexel.y * 2.0)).r * 0.15;
  return d;
}

void main() {
  vUv = uv;
  vec3 p = position;
  p.z += (depthAt(uv) - 0.5) * uRelief;
  float up = clamp(p.y / uSize.y + 0.5, 0.0, 1.0);
  p.x -= uSpin * 0.03 * smoothstep(0.35, 0.8, up) * (0.6 + 0.4 * sin(uTime * 3.0));
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const videoFragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uLightDir;
uniform float uKey;
uniform float uAmbient;
uniform float uIsVideo;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.42) discard;
  vec3 lin = uIsVideo > 0.5 ? pow(max(c.rgb, vec3(0.0)), vec3(2.2)) : c.rgb;
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float ndl = max(dot(n, normalize(uLightDir)), 0.0);
  gl_FragColor = vec4(lin * (uAmbient + uKey * ndl), 1.0);
}
`

function makeDealerVideo(src: string) {
  const video = document.createElement('video')
  video.src = src
  video.muted = true
  video.defaultMuted = true
  video.autoplay = true
  video.loop = false
  video.playsInline = true
  video.setAttribute('playsinline', '')
  video.setAttribute('muted', '')
  video.crossOrigin = 'anonymous'
  video.preload = 'auto'
  return video
}

function CasinoVideoDealer({ portrait, position, height = 2.45, spinning = false }: {
  portrait: DealerPortrait
  position: [number, number, number]
  height?: number
  spinning?: boolean
}) {
  const art = `${import.meta.env.BASE_URL}cards/market/`
  const [fallbackImage, fallbackDepth] = useTexture([art + portrait.image, art + portrait.depth]) as Texture[]
  useMemo(() => {
    fallbackImage.colorSpace = SRGBColorSpace
    fallbackImage.needsUpdate = true
  }, [fallbackImage])

  const img = fallbackImage.image as HTMLImageElement | undefined
  const srcW = img?.width || 1088
  const srcH = img?.height || 1920
  const width = height * srcW / srcH
  const geometry = useMemo(() => new PlaneGeometry(width, height, 136, 240), [width, height])
  useEffect(() => () => geometry.dispose(), [geometry])

  const videos = useMemo(() => ({
    color: makeDealerVideo(art + portrait.video!),
    depth: portrait.depthVideo ? makeDealerVideo(art + portrait.depthVideo) : undefined,
  }), [art, portrait.video, portrait.depthVideo])

  const surfaces = useMemo(() => {
    const makeSurface = (w: number, h: number) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      const texture = new CanvasTexture(canvas)
      texture.minFilter = LinearFilter
      texture.magFilter = LinearFilter
      texture.generateMipmaps = false
      return { canvas, ctx, texture }
    }
    const maxH = 512
    const scale = Math.min(1, maxH / Math.max(1, srcH))
    const cw = Math.max(64, Math.round(srcW * scale))
    const ch = Math.max(64, Math.round(srcH * scale))
    return {
      w: cw,
      h: ch,
      color: makeSurface(cw, ch),
      depth: videos.depth ? makeSurface(cw, ch) : undefined,
    }
  }, [videos, srcW, srcH])

  const material = useMemo(() => new ShaderMaterial({
    vertexShader: videoVertexShader,
    fragmentShader: videoFragmentShader,
    side: DoubleSide,
    uniforms: {
      uMap: { value: fallbackImage },
      uDepth: { value: fallbackDepth },
      uRelief: { value: 0.28 },
      uTexel: { value: [1 / surfaces.w, 1 / surfaces.h] },
      uTime: { value: 0 },
      uSpin: { value: 0 },
      uSize: { value: new Vector2(width, height) },
      uLightDir: { value: new Vector3(0, 0, 1) },
      uKey: { value: 0.5 },
      uAmbient: { value: 0.65 },
      uIsVideo: { value: 0 },
    },
  }), [fallbackImage, fallbackDepth, surfaces.w, surfaces.h, width, height])

  const host = useArtHostScene()
  const anchor = useRef<Group>(null)
  const caster = useRef<Group>(null)
  const shadow = useMemo(() => ({
    hidden: new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    depth: new MeshDepthMaterial({ map: fallbackImage, alphaTest: 0.45, side: DoubleSide }),
  }), [fallbackImage])

  const boomerang = useRef<{
    mode: 'capture' | 'playback'
    dir: 1 | -1
    frameIndex: number
    accum: number
    lastPlayTry: number
    lastCaptureTime: number
    fps: number
    colorFrames: HTMLCanvasElement[]
    depthFrames: HTMLCanvasElement[]
    hasDrawnColor: boolean
    hasDrawnDepth: boolean
  }>({
    mode: 'capture',
    dir: 1,
    frameIndex: 0,
    accum: 0,
    lastPlayTry: 0,
    lastCaptureTime: -1,
    fps: 18,
    colorFrames: [],
    depthFrames: [],
    hasDrawnColor: false,
    hasDrawnDepth: false,
  })

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const list = [videos.color, videos.depth].filter((v): v is HTMLVideoElement => Boolean(v))
    const bm = boomerang.current
    bm.mode = 'capture'
    bm.dir = 1
    bm.frameIndex = 0
    bm.accum = 0
    bm.lastCaptureTime = -1
    bm.colorFrames = []
    bm.depthFrames = []
    bm.hasDrawnColor = false
    bm.hasDrawnDepth = false

    const start = () => {
      if (reduced || bm.mode !== 'capture') return
      for (const v of list) {
        if (v.paused) void v.play().catch(() => undefined)
      }
    }
    const finishCapture = () => {
      if (reduced || bm.mode !== 'capture') return
      if (bm.colorFrames.length >= 6) {
        bm.mode = 'playback'
        bm.dir = -1
        bm.frameIndex = bm.colorFrames.length - 1
        bm.accum = 0
        for (const v of list) v.pause()
      } else {
        for (const v of list) { v.currentTime = 0; void v.play().catch(() => undefined) }
      }
    }

    videos.color.addEventListener('canplay', start)
    videos.color.addEventListener('loadeddata', start)
    videos.color.addEventListener('ended', finishCapture)
    videos.depth?.addEventListener('canplay', start)
    start()
    window.addEventListener('pointerdown', start)
    return () => {
      videos.color.removeEventListener('canplay', start)
      videos.color.removeEventListener('loadeddata', start)
      videos.color.removeEventListener('ended', finishCapture)
      videos.depth?.removeEventListener('canplay', start)
      window.removeEventListener('pointerdown', start)
      for (const v of list) { v.pause(); v.removeAttribute('src'); v.load() }
      for (const c of bm.colorFrames) { c.width = 0; c.height = 0 }
      for (const c of bm.depthFrames) { c.width = 0; c.height = 0 }
      bm.colorFrames = []
      bm.depthFrames = []
      surfaces.color.texture.dispose()
      surfaces.depth?.texture.dispose()
      surfaces.color.canvas.width = surfaces.color.canvas.height = 0
      if (surfaces.depth) surfaces.depth.canvas.width = surfaces.depth.canvas.height = 0
      material.dispose()
      shadow.hidden.dispose()
      shadow.depth.dispose()
    }
  }, [videos, surfaces, material, shadow])

  useFrame(({ clock }, delta) => {
    const u = material.uniforms
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const bm = boomerang.current
    const dt = Math.min(delta, 0.05)

    if (!still) {
      if (bm.mode === 'capture') {
        const colorReady = videos.color.readyState >= 2 && !videos.color.seeking && videos.color.videoWidth > 0
        const depthReady = Boolean(videos.depth && videos.depth.readyState >= 2 && !videos.depth.seeking && videos.depth.videoWidth > 0)
        const dur = Number.isFinite(videos.color.duration) ? videos.color.duration : 0

        if (colorReady) {
          const curT = videos.color.currentTime
          // Draw live forward frame to persistent canvas (never blanks!)
          if (curT !== bm.lastCaptureTime) {
            surfaces.color.ctx.clearRect(0, 0, surfaces.w, surfaces.h)
            surfaces.color.ctx.drawImage(videos.color, 0, 0, surfaces.w, surfaces.h)
            surfaces.color.texture.needsUpdate = true
            bm.hasDrawnColor = true
            if (depthReady && surfaces.depth && videos.depth) {
              surfaces.depth.ctx.clearRect(0, 0, surfaces.w, surfaces.h)
              surfaces.depth.ctx.drawImage(videos.depth, 0, 0, surfaces.w, surfaces.h)
              surfaces.depth.texture.needsUpdate = true
              bm.hasDrawnDepth = true
            }
            // Snapshot frame at ~18 fps (up to 90 frames) for zero-flicker boomerang replay
            if (bm.colorFrames.length < 90 && (bm.lastCaptureTime < 0 || curT - bm.lastCaptureTime >= 1 / bm.fps)) {
              bm.lastCaptureTime = curT
              const cf = document.createElement('canvas')
              cf.width = surfaces.w
              cf.height = surfaces.h
              cf.getContext('2d')!.drawImage(surfaces.color.canvas, 0, 0)
              bm.colorFrames.push(cf)
              if (surfaces.depth && bm.hasDrawnDepth) {
                const df = document.createElement('canvas')
                df.width = surfaces.w
                df.height = surfaces.h
                df.getContext('2d')!.drawImage(surfaces.depth.canvas, 0, 0)
                bm.depthFrames.push(df)
              }
            }
          }

          if (dur > 0.25 && (videos.color.ended || curT >= dur - 0.055)) {
            if (bm.colorFrames.length >= 6) {
              bm.mode = 'playback'
              bm.dir = -1
              bm.frameIndex = bm.colorFrames.length - 1
              bm.accum = 0
              videos.color.pause()
              videos.depth?.pause()
            }
          } else {
            const now = performance.now()
            if (videos.color.paused && now - bm.lastPlayTry > 600) {
              bm.lastPlayTry = now
              void videos.color.play().catch(() => undefined)
              if (videos.depth?.paused) void videos.depth.play().catch(() => undefined)
            }
            if (depthReady && videos.depth && Math.abs(videos.depth.currentTime - curT) > 0.08) {
              videos.depth.currentTime = curT
            }
          }
        }
      } else if (bm.colorFrames.length >= 2) {
        // Pure in-memory ping-pong boomerang: 0 video seeks, 0 black flicker, locked color + depth!
        bm.accum += dt
        const frameStep = 1 / bm.fps
        if (bm.accum >= frameStep) {
          const steps = Math.min(3, Math.floor(bm.accum / frameStep))
          bm.accum -= steps * frameStep
          for (let s = 0; s < steps; s++) {
            bm.frameIndex += bm.dir
            if (bm.frameIndex >= bm.colorFrames.length - 1) {
              bm.frameIndex = bm.colorFrames.length - 1
              bm.dir = -1
            } else if (bm.frameIndex <= 0) {
              bm.frameIndex = 0
              bm.dir = 1
            }
          }
          const cf = bm.colorFrames[bm.frameIndex]
          if (cf) {
            surfaces.color.ctx.clearRect(0, 0, surfaces.w, surfaces.h)
            surfaces.color.ctx.drawImage(cf, 0, 0)
            surfaces.color.texture.needsUpdate = true
          }
          if (surfaces.depth && bm.depthFrames.length) {
            const df = bm.depthFrames[Math.min(bm.frameIndex, bm.depthFrames.length - 1)]
            if (df) {
              surfaces.depth.ctx.clearRect(0, 0, surfaces.w, surfaces.h)
              surfaces.depth.ctx.drawImage(df, 0, 0)
              surfaces.depth.texture.needsUpdate = true
            }
          }
        }
      }
    }

    if (bm.hasDrawnColor && u.uMap.value !== surfaces.color.texture) {
      u.uMap.value = surfaces.color.texture
      u.uIsVideo.value = 1
    }
    if (bm.hasDrawnDepth && surfaces.depth && u.uDepth.value !== surfaces.depth.texture) {
      u.uDepth.value = surfaces.depth.texture
    }

    const cfg = getDevRenderSettings()
    u.uTime.value = still ? 0 : clock.elapsedTime
    u.uSpin.value = MathUtils.damp(u.uSpin.value, spinning && !still ? 1 : 0, 3, Math.min(delta, 0.05))
    u.uRelief.value = cfg.dealerDepth * width * 1.15
    const azimuth = MathUtils.degToRad(cfg.dealerLightAzimuth), elevation = MathUtils.degToRad(cfg.dealerLightElevation)
    u.uLightDir.value.set(Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth))
    u.uKey.value = cfg.dealerLightIntensity
    u.uAmbient.value = cfg.dealerAmbient + 0.12
    if (anchor.current && caster.current) {
      anchor.current.updateWorldMatrix(true, false)
      caster.current.matrix.copy(anchor.current.matrixWorld)
      caster.current.matrixWorldNeedsUpdate = true
    }
  })

  return <group position={position}>
    <group ref={anchor} />
    <mesh geometry={geometry} material={material} frustumCulled={false} />
    {createPortal(<group ref={caster} matrixAutoUpdate={false}>
      <mesh geometry={geometry} material={shadow.hidden} customDepthMaterial={shadow.depth} castShadow frustumCulled={false} />
    </group>, host)}
  </group>
}

function CasinoPhotoDealer({ portrait, position, height = 2.45, spinning = false }: {
  portrait: DealerPortrait
  /** Centre of the photo, in the roulette station's frame. */
  position: [number, number, number]
  height?: number
  spinning?: boolean
}) {
  const art = `${import.meta.env.BASE_URL}cards/market/`
  const [image, depthImage] = useTexture([art + portrait.image, art + portrait.depth]) as Texture[]
  const field = useMemo(() => readField(image.image as HTMLImageElement, depthImage.image as HTMLImageElement), [image, depthImage])
  const width = height * field.W / field.H
  const geometry = useMemo(() => new PlaneGeometry(width, height, COLUMNS, ROWS), [width, height])
  useEffect(() => () => geometry.dispose(), [geometry])

  const softening = Math.round(useRenderSetting('dealerSoftening') * 20) / 20
  const amount = useRenderSetting('dealerDepth')
  const soft = useMemo(() => softenedDepth(field, softening), [field, softening])
  useEffect(() => { applyRelief(geometry, field, soft, width, height, amount) }, [geometry, field, soft, width, height, amount])

  useMemo(() => { image.colorSpace = SRGBColorSpace; image.needsUpdate = true }, [image])
  const material = useMemo(() => new ShaderMaterial({
    vertexShader, fragmentShader, side: DoubleSide,
    uniforms: {
      uMap: { value: image }, uTime: { value: 0 }, uBreath: { value: 1 }, uSpin: { value: 0 },
      uSize: { value: new Vector2(width, height) }, uLightDir: { value: new Vector3(0, 0, 1) }, uKey: { value: 0.5 }, uAmbient: { value: 0.6 },
    },
  }), [image, width, height])
  useEffect(() => () => material.dispose(), [material])

  // The shadow: an invisible copy of the relief in the main scene, cut out by the photo's alpha.
  const host = useArtHostScene()
  const anchor = useRef<Group>(null)
  const caster = useRef<Group>(null)
  const shadow = useMemo(() => ({
    hidden: new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    depth: new MeshDepthMaterial({ map: image, alphaTest: 0.5, side: DoubleSide }),
  }), [image])
  useEffect(() => () => { shadow.hidden.dispose(); shadow.depth.dispose() }, [shadow])

  useFrame(({ clock }, delta) => {
    const cfg = getDevRenderSettings()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const u = material.uniforms
    u.uTime.value = still ? 0 : clock.elapsedTime
    u.uBreath.value = still ? 0 : cfg.dealerBreathing
    u.uSpin.value = MathUtils.damp(u.uSpin.value, spinning && !still ? 1 : 0, 3, Math.min(delta, 0.05))
    const azimuth = MathUtils.degToRad(cfg.dealerLightAzimuth), elevation = MathUtils.degToRad(cfg.dealerLightElevation)
    u.uLightDir.value.set(Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth))
    u.uKey.value = cfg.dealerLightIntensity
    u.uAmbient.value = cfg.dealerAmbient
    if (anchor.current && caster.current) {
      anchor.current.updateWorldMatrix(true, false)
      caster.current.matrix.copy(anchor.current.matrixWorld)
      caster.current.matrixWorldNeedsUpdate = true
    }
  })

  return <group position={position}>
    <group ref={anchor} />
    <mesh geometry={geometry} material={material} frustumCulled={false} />
    {createPortal(<group ref={caster} matrixAutoUpdate={false}>
      <mesh geometry={geometry} material={shadow.hidden} customDepthMaterial={shadow.depth} castShadow frustumCulled={false} />
    </group>, host)}
  </group>
}

export function CasinoDepthDealer(props: {
  portrait: DealerPortrait
  /** Centre of the photo, in the roulette station's frame. */
  position: [number, number, number]
  height?: number
  spinning?: boolean
}) {
  if (props.portrait.video) return <CasinoVideoDealer {...props} />
  return <CasinoPhotoDealer {...props} />
}
