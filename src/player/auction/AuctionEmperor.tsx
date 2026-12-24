// The auction host (huutokaupan pitäjä): a Depth Studio transparent WebM video character standing behind the podium.
// Colour (with alpha) and per-frame depth WebM videos play forward once while capturing ~18 fps frames to memory,
// then ping-pong seamlessly as a zero-flicker boomerang (no video seeks, no black flash, locked colour + depth!).
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { CanvasTexture, DoubleSide, LinearFilter, MathUtils, ShaderMaterial, SRGBColorSpace, Vector3, type Mesh, type Texture } from 'three'
import { getDevRenderSettings } from '../../overlay/devRenderSettings'

const base = `${import.meta.env.BASE_URL}cards/market/auction-emperor/`

function makeVideo(name: string) {
  const video = document.createElement('video')
  video.src = base + name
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

const vertex = /* glsl */ `
uniform sampler2D uDepth;
uniform float uRelief;
uniform vec2 uTexel;
varying vec2 vUv;
varying vec3 vWorld;
// Soft cross-tap depth sampling evens out compression noise while preserving 3D relief.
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
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragment = /* glsl */ `
uniform sampler2D uColor;
uniform vec3 uLightDir;
uniform float uAmbient;
uniform float uKey;
uniform float uIsVideo;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vec4 rgba = texture2D(uColor, vUv);
  if (rgba.a < 0.42) discard;
  vec3 lin = uIsVideo > 0.5 ? pow(max(rgba.rgb, vec3(0.0)), vec3(2.2)) : rgba.rgb;
  // Facet normal from the displaced surface, for subtle directional lighting across the 3D relief.
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float lambert = max(dot(n, normalize(uLightDir)), 0.0);
  gl_FragColor = vec4(lin * (uAmbient + uKey * lambert), 1.0);
}`

export const EMPEROR_POSITION: [number, number, number] = [0, 0.32, -2.25]

export function AuctionEmperor({ position = EMPEROR_POSITION, height = 2.38 }: { position?: [number, number, number]; height?: number }) {
  const mesh = useRef<Mesh>(null)
  const [fallbackColor, fallbackDepth] = useTexture([base + 'auction-host.png', base + 'auction-host-depth.png']) as Texture[]
  useMemo(() => {
    fallbackColor.colorSpace = SRGBColorSpace
    fallbackColor.needsUpdate = true
  }, [fallbackColor])

  const img = fallbackColor.image as HTMLImageElement | undefined
  const srcW = img && img.width > 0 ? img.width : 1088
  const srcH = img && img.height > 0 ? img.height : 1920

  const videos = useMemo(() => ({
    color: makeVideo('auction-host.webm'),
    depth: makeVideo('auction-host-depth.webm'),
  }), [])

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
    const maxH = 544
    const scale = Math.min(1, maxH / Math.max(1, srcH))
    const cw = Math.max(64, Math.round(srcW * scale))
    const ch = Math.max(64, Math.round(srcH * scale))
    return {
      w: cw,
      h: ch,
      color: makeSurface(cw, ch),
      depth: makeSurface(cw, ch),
    }
  }, [srcW, srcH])

  const material = useMemo(() => new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    side: DoubleSide,
    uniforms: {
      uColor: { value: fallbackColor },
      uDepth: { value: fallbackDepth },
      uRelief: { value: 0.32 },
      uTexel: { value: [1 / surfaces.w, 1 / surfaces.h] },
      uLightDir: { value: new Vector3(0.35, 0.5, 0.8) },
      uAmbient: { value: 0.72 },
      uKey: { value: 0.42 },
      uIsVideo: { value: 0 },
    },
  }), [fallbackColor, fallbackDepth, surfaces.w, surfaces.h])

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
    const all = [videos.color, videos.depth]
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
      for (const video of all) {
        if (video.paused) void video.play().catch(() => undefined)
      }
    }
    const finishCapture = () => {
      if (reduced || bm.mode !== 'capture') return
      if (bm.colorFrames.length >= 6) {
        bm.mode = 'playback'
        bm.dir = -1
        bm.frameIndex = bm.colorFrames.length - 1
        bm.accum = 0
        for (const v of all) v.pause()
      } else {
        for (const v of all) { v.currentTime = 0; void v.play().catch(() => undefined) }
      }
    }

    videos.color.addEventListener('canplay', start)
    videos.color.addEventListener('loadeddata', start)
    videos.color.addEventListener('ended', finishCapture)
    videos.depth.addEventListener('canplay', start)
    start()
    window.addEventListener('pointerdown', start)
    return () => {
      videos.color.removeEventListener('canplay', start)
      videos.color.removeEventListener('loadeddata', start)
      videos.color.removeEventListener('ended', finishCapture)
      videos.depth.removeEventListener('canplay', start)
      window.removeEventListener('pointerdown', start)
      for (const video of all) { video.pause(); video.removeAttribute('src'); video.load() }
      for (const c of bm.colorFrames) { c.width = 0; c.height = 0 }
      for (const c of bm.depthFrames) { c.width = 0; c.height = 0 }
      bm.colorFrames = []
      bm.depthFrames = []
      surfaces.color.texture.dispose()
      surfaces.depth.texture.dispose()
      surfaces.color.canvas.width = surfaces.color.canvas.height = 0
      surfaces.depth.canvas.width = surfaces.depth.canvas.height = 0
      material.dispose()
    }
  }, [videos, surfaces, material])

  useFrame(({ camera }, delta) => {
    const u = material.uniforms
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const bm = boomerang.current
    const dt = Math.min(delta, 0.05)

    if (!still) {
      if (bm.mode === 'capture') {
        const colorReady = videos.color.readyState >= 2 && !videos.color.seeking && videos.color.videoWidth > 0
        const depthReady = videos.depth.readyState >= 2 && !videos.depth.seeking && videos.depth.videoWidth > 0
        const dur = Number.isFinite(videos.color.duration) ? videos.color.duration : 0

        if (colorReady) {
          const curT = videos.color.currentTime
          if (curT !== bm.lastCaptureTime) {
            surfaces.color.ctx.clearRect(0, 0, surfaces.w, surfaces.h)
            surfaces.color.ctx.drawImage(videos.color, 0, 0, surfaces.w, surfaces.h)
            surfaces.color.texture.needsUpdate = true
            bm.hasDrawnColor = true
            if (depthReady) {
              surfaces.depth.ctx.clearRect(0, 0, surfaces.w, surfaces.h)
              surfaces.depth.ctx.drawImage(videos.depth, 0, 0, surfaces.w, surfaces.h)
              surfaces.depth.texture.needsUpdate = true
              bm.hasDrawnDepth = true
            }
            if (bm.colorFrames.length < 96 && (bm.lastCaptureTime < 0 || curT - bm.lastCaptureTime >= 1 / bm.fps)) {
              bm.lastCaptureTime = curT
              const cf = document.createElement('canvas')
              cf.width = surfaces.w
              cf.height = surfaces.h
              cf.getContext('2d')!.drawImage(surfaces.color.canvas, 0, 0)
              bm.colorFrames.push(cf)
              if (bm.hasDrawnDepth) {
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
              videos.depth.pause()
            }
          } else {
            const now = performance.now()
            if (videos.color.paused && now - bm.lastPlayTry > 600) {
              bm.lastPlayTry = now
              void videos.color.play().catch(() => undefined)
              if (videos.depth.paused) void videos.depth.play().catch(() => undefined)
            }
            if (depthReady && Math.abs(videos.depth.currentTime - curT) > 0.08) {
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
          if (bm.depthFrames.length) {
            const df = bm.depthFrames[Math.min(bm.frameIndex, bm.depthFrames.length - 1)]
            if (df) {
              surfaces.depth.ctx.clearRect(0, 0, surfaces.w, surfaces.h)
              surfaces.depth.ctx.drawImage(df, 0, 0)
              surfaces.depth.texture.needsUpdate = true
            }
          }
        }
      }

      if (bm.hasDrawnColor && u.uColor.value !== surfaces.color.texture) {
        u.uColor.value = surfaces.color.texture
        u.uIsVideo.value = 1
      }
      if (bm.hasDrawnDepth && u.uDepth.value !== surfaces.depth.texture) {
        u.uDepth.value = surfaces.depth.texture
      }
    }

    const cfg = getDevRenderSettings()
    u.uRelief.value = 0.32 * (cfg.dealerDepth / 0.2)
    const azimuth = MathUtils.degToRad(cfg.dealerLightAzimuth), elevation = MathUtils.degToRad(cfg.dealerLightElevation)
    u.uLightDir.value.set(Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth))
    u.uKey.value = cfg.dealerLightIntensity
    u.uAmbient.value = cfg.dealerAmbient + 0.15
    // Turn gently toward the camera, so the depth relief is never seen edge-on.
    if (mesh.current) {
      const toward = Math.atan2(camera.position.x - position[0], camera.position.z - position[2])
      const target = MathUtils.clamp(toward, -0.9, 0.9) * cfg.emperorFacing
      mesh.current.rotation.y = MathUtils.damp(mesh.current.rotation.y, target, 2.5, Math.min(delta, 0.1))
    }
  })

  const aspect = srcH > 0 ? srcW / srcH : 1088 / 1920
  const width = height * aspect
  return <mesh ref={mesh} position={[position[0], position[1] + height / 2, position[2]]}>
    <planeGeometry args={[width, height, 136, 240]} />
    <primitive object={material} attach="material" />
  </mesh>
}
