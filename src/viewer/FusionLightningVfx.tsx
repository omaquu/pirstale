import { useEffect, useRef, useState } from 'react'

export type FusionVfxMode = 'idle' | 'ready' | 'charged' | 'casting'
export type FusionVfxBurstKind = 'win' | 'reroll' | 'fail' | 'ignite'
export type FusionVfxPalette = 'arcane' | 'common' | 'rare' | 'epic' | 'legendary' | 'unique' | 'gold' | 'crimson'

export type FusionVfxBurst = {
  kind: FusionVfxBurstKind
  seq: number
}

type Props = {
  mode: FusionVfxMode
  palette?: FusionVfxPalette
  burst?: FusionVfxBurst | null
  compact?: boolean
}

type Rgb = [number, number, number]

const PALETTE_RGB: Record<FusionVfxPalette, { main: Rgb; alt: Rgb }> = {
  arcane: { main: [255, 214, 118], alt: [176, 128, 255] },
  common: { main: [128, 228, 255], alt: [255, 220, 130] },
  rare: { main: [110, 196, 255], alt: [255, 222, 122] },
  epic: { main: [212, 138, 255], alt: [255, 216, 118] },
  legendary: { main: [255, 212, 92], alt: [255, 162, 86] },
  unique: { main: [255, 134, 192], alt: [255, 216, 118] },
  gold: { main: [255, 224, 118], alt: [134, 236, 255] },
  crimson: { main: [255, 98, 118], alt: [198, 96, 255] },
}

// Minimal typed surface for official EffekseerForWebGL (1.70e) global `window.effekseer`
interface EffekseerHandleApi {
  readonly exists: boolean
  stop(): void
  stopRoot(): void
  setLocation(x: number, y: number, z: number): void
  setRotation(x: number, y: number, z: number): void
  setScale(x: number, y: number, z: number): void
  setAllColor(r: number, g: number, b: number, a: number): void
  setSpeed(speed: number): void
}

interface EffekseerEffectApi {
  readonly isLoaded?: boolean
}

interface EffekseerContextApi {
  init(gl: WebGLRenderingContext | WebGL2RenderingContext, settings?: Record<string, unknown>): void
  update(deltaFrames?: number): void
  draw(): void
  setProjectionPerspective(fov: number, aspect: number, near: number, far: number): void
  setCameraLookAt(
    px: number, py: number, pz: number,
    tx: number, ty: number, tz: number,
    ux: number, uy: number, uz: number,
  ): void
  loadEffect(
    path: string,
    scale?: number,
    onload?: () => void,
    onerror?: (reason: string, path: string) => void,
  ): EffekseerEffectApi
  releaseEffect(effect: EffekseerEffectApi): void
  play(effect: EffekseerEffectApi, x: number, y: number, z: number): EffekseerHandleApi | null
  stopAll(): void
  setRestorationOfStatesFlag(flag: boolean): void
}

interface EffekseerGlobalApi {
  initRuntime(wasmPath: string, onload: () => void, onerror?: () => void): void
  createContext(): EffekseerContextApi
  releaseContext(ctx: EffekseerContextApi): void
  setSetLogEnabled?(flag: boolean): void
}

declare global {
  interface Window {
    effekseer?: EffekseerGlobalApi
  }
}

const basePath = import.meta.env.BASE_URL

let effekseerReadyPromise: Promise<EffekseerGlobalApi> | null = null

function loadEffekseerForWebGL(): Promise<EffekseerGlobalApi> {
  if (effekseerReadyPromise) return effekseerReadyPromise
  effekseerReadyPromise = new Promise<EffekseerGlobalApi>((resolve, reject) => {
    const initWasm = () => {
      const api = window.effekseer
      if (!api) {
        reject(new Error('EffekseerForWebGL global not found'))
        return
      }
      try {
        api.setSetLogEnabled?.(false)
      } catch {
        // ignore optional log flag
      }
      api.initRuntime(
        `${basePath}effekseer/effekseer.wasm`,
        () => resolve(api),
        () => reject(new Error('EffekseerForWebGL WASM init failed')),
      )
    }

    if (window.effekseer) {
      initWasm()
      return
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-effekseer-webgl="1"]')
    if (existing) {
      existing.addEventListener('load', initWasm, { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load effekseer.min.js')), { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = `${basePath}effekseer/effekseer.min.js`
    script.async = true
    script.dataset.effekseerWebgl = '1'
    script.onload = initWasm
    script.onerror = () => reject(new Error('Failed to load effekseer.min.js'))
    document.head.appendChild(script)
  }).catch((err) => {
    effekseerReadyPromise = null
    throw err
  })
  return effekseerReadyPromise
}

// Lightweight perimeter spark/lightning accent (also acts as clean fallback if WebGL is unavailable)
type Vec2 = { x: number; y: number }
type AccentBolt = {
  pts: Vec2[]
  fork: Vec2[] | null
  age: number
  life: number
  color: Rgb
  width: number
}

function jaggedPath(a: Vec2, b: Vec2, amp: number, depth = 4): Vec2[] {
  let pts: Vec2[] = [a, b]
  let curAmp = amp
  for (let d = 0; d < depth; d++) {
    const next: Vec2[] = [pts[0]]
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i]
      const p1 = pts[i + 1]
      const dx = p1.x - p0.x
      const dy = p1.y - p0.y
      const len = Math.hypot(dx, dy) || 1
      const off = (Math.random() - 0.5) * 2 * curAmp
      next.push({ x: (p0.x + p1.x) * 0.5 - (dy / len) * off, y: (p0.y + p1.y) * 0.5 + (dx / len) * off })
      next.push(p1)
    }
    pts = next
    curAmp *= 0.54
  }
  return pts
}

function samplePerimeter(cx: number, cy: number, hw: number, hh: number, t: number, pad: number): Vec2 {
  const w = hw + pad
  const h = hh + pad
  let d = (((t % 1) + 1) % 1) * 4 * (w + h)
  if (d < 2 * w) return { x: cx - w + d, y: cy - h }
  d -= 2 * w
  if (d < 2 * h) return { x: cx + w, y: cy - h + d }
  d -= 2 * h
  if (d < 2 * w) return { x: cx + w - d, y: cy + h }
  d -= 2 * w
  return { x: cx - w, y: cy + h - d }
}

export function FusionLightningVfx({
  mode,
  palette = 'arcane',
  burst = null,
  compact = false,
}: Props) {
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const accentCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const [burstElevated, setBurstElevated] = useState(false)

  const modeRef = useRef<FusionVfxMode>(mode)
  const paletteRef = useRef<FusionVfxPalette>(palette)
  const lastBurstSeqRef = useRef<number>(0)
  const queuedBurstRef = useRef<FusionVfxBurst | null>(null)
  const burstTimerRef = useRef<number | null>(null)

  modeRef.current = mode
  paletteRef.current = palette

  useEffect(() => {
    if (burst && burst.seq !== lastBurstSeqRef.current) {
      lastBurstSeqRef.current = burst.seq
      queuedBurstRef.current = burst
      setBurstElevated(true)
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current)
      burstTimerRef.current = window.setTimeout(() => {
        setBurstElevated(false)
        burstTimerRef.current = null
      }, 1550)
    }
  }, [burst])

  useEffect(() => () => {
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current)
  }, [])

  // 1) REAL EffekseerForWebGL (WebGL + WASM) GPU Particle Runtime
  useEffect(() => {
    const canvas = webglCanvasRef.current
    if (!canvas) return

    const W = compact ? 520 : 640
    const H = compact ? 560 : 700
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)

    const glOpts: WebGLContextAttributes = {
      alpha: true,
      antialias: true,
      depth: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    }
    const gl = (canvas.getContext('webgl2', glOpts) || canvas.getContext('webgl', glOpts)) as
      | WebGL2RenderingContext
      | WebGLRenderingContext
      | null
    if (!gl) return

    let disposed = false
    let rafId = 0
    let apiRef: EffekseerGlobalApi | null = null
    let efkCtx: EffekseerContextApi | null = null
    let loadedEffects: Record<string, EffekseerEffectApi> = {}
    const loadedFlags: Record<string, boolean> = {}

    const start = async () => {
      let api: EffekseerGlobalApi
      try {
        api = await loadEffekseerForWebGL()
      } catch {
        return
      }
      if (disposed) return

      apiRef = api
      const ctx = api.createContext()
      efkCtx = ctx
      ctx.init(gl, { instanceMaxCount: 2400, squareMaxCount: 4800 })
      ctx.setRestorationOfStatesFlag(false)
      ctx.setProjectionPerspective(38, W / H, 0.5, 200)
      ctx.setCameraLookAt(0, 0.8, compact ? 17.5 : 15.8, 0, 0.2, 0, 0, 1, 0)

      const fxBase = `${basePath}effekseer/effects/`
      const loadOne = (key: string, file: string, scale: number) => {
        loadedEffects[key] = ctx.loadEffect(
          `${fxBase}${file}`,
          scale,
          () => { loadedFlags[key] = true },
          () => { loadedFlags[key] = false },
        )
      }

      loadOne('thunder', 'MagicThunder.efk', compact ? 1.05 : 1.28)
      loadOne('sparks', 'Simple_Turbulence_Particles.efkefc', compact ? 1.05 : 1.32)
      loadOne('powerup', 'PowerUp.efk', compact ? 1.25 : 1.55)
      loadOne('light', 'Light.efkefc', compact ? 1.0 : 1.25)
      loadOne('magicLight', 'MagicLight.efk', compact ? 1.05 : 1.3)
      loadOne('magicDark', 'MagicDark.efk', compact ? 1.05 : 1.25)

      let sparksHandle: EffekseerHandleApi | null = null
      let thunderTimer = 0.2
      let ambientAuraTimer = 0.9
      let lastTs = performance.now()
      let burstSideToggle = 1

      const playColored = (
        key: string,
        x: number,
        y: number,
        z: number,
        rgb: Rgb,
        opts?: { scale?: number; speed?: number; rotZ?: number; rotY?: number },
      ): EffekseerHandleApi | null => {
        if (!loadedFlags[key] || !loadedEffects[key]) return null
        const h = ctx.play(loadedEffects[key], x, y, z)
        if (!h) return null
        h.setAllColor(rgb[0], rgb[1], rgb[2], 255)
        if (opts?.scale !== undefined) h.setScale(opts.scale, opts.scale, opts.scale)
        if (opts?.speed !== undefined) h.setSpeed(opts.speed)
        if (opts?.rotZ !== undefined || opts?.rotY !== undefined) {
          h.setRotation(0, opts?.rotY ?? 0, opts?.rotZ ?? 0)
        }
        return h
      }

      const fireUpgradeBurst = (kind: FusionVfxBurstKind) => {
        const pal = PALETTE_RGB[paletteRef.current]
        if (kind === 'win') {
          // Massive AAA EffekseerForWebGL Upgrade Detonation!
          playColored('light', 0, -0.4, 0.5, [255, 226, 128], { scale: 1.35, speed: 1.1 })
          playColored('powerup', 0, -2.4, 0.3, [255, 218, 108], { scale: 1.45, speed: 1.15 })
          playColored('magicLight', 0, -1.2, 0.4, [150, 238, 255], { scale: 1.25, speed: 1.2 })
          playColored('thunder', -2.6, -1.2, 0.2, [255, 226, 128], { scale: 1.15, speed: 1.3, rotZ: 0.25 })
          playColored('thunder', 2.6, -1.0, 0.2, [132, 236, 255], { scale: 1.15, speed: 1.35, rotZ: -0.25 })
          playColored('thunder', 0, -0.8, 0.6, [255, 248, 210], { scale: 1.35, speed: 1.2 })
        } else if (kind === 'ignite' || kind === 'reroll') {
          playColored('powerup', 0, -2.2, 0.3, pal.main, { scale: 1.32, speed: 1.25 })
          playColored('magicLight', 0, -1.0, 0.2, pal.alt, { scale: 1.1, speed: 1.2 })
          playColored('thunder', -2.2, -1.0, 0.2, pal.main, { scale: 1.05, speed: 1.35, rotZ: 0.2 })
          playColored('thunder', 2.2, -1.0, 0.2, pal.alt, { scale: 1.05, speed: 1.35, rotZ: -0.2 })
        } else {
          // Fail discharge
          playColored('magicDark', 0, -1.0, 0.4, [255, 92, 114], { scale: 1.35, speed: 1.15 })
          playColored('thunder', -2.0, -0.8, 0.3, [255, 86, 108], { scale: 1.1, speed: 1.4, rotZ: 0.32 })
          playColored('thunder', 2.0, -0.8, 0.3, [196, 86, 255], { scale: 1.1, speed: 1.4, rotZ: -0.32 })
        }
      }

      const tick = (now: number) => {
        if (disposed) return
        rafId = window.requestAnimationFrame(tick)
        if (document.hidden) {
          lastTs = now
          return
        }

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
        lastTs = now

        const curMode = modeRef.current
        const pal = PALETTE_RGB[paletteRef.current]
        const isCasting = curMode === 'casting'
        const isCharged = curMode === 'charged' || isCasting
        const isReady = curMode === 'ready' || isCharged

        // Fire queued upgrade burst once effects are ready
        if (queuedBurstRef.current && (loadedFlags.thunder || loadedFlags.powerup || loadedFlags.light)) {
          const b = queuedBurstRef.current
          queuedBurstRef.current = null
          fireUpgradeBurst(b.kind)
        }

        // Continuous sparkling particle vortex behind the Lopputulos card
        if (loadedFlags.sparks) {
          if (!sparksHandle || !sparksHandle.exists) {
            sparksHandle = playColored('sparks', 0, 0, -0.6, pal.main, {
              scale: isCharged ? 1.18 : 0.96,
              speed: isCasting ? 2.1 : isCharged ? 1.35 : 0.9,
            })
          } else {
            sparksHandle.setAllColor(pal.main[0], pal.main[1], pal.main[2], 255)
            sparksHandle.setSpeed(isCasting ? 2.2 : isCharged ? 1.35 : isReady ? 1.05 : 0.82)
          }
        }

        // Periodic crackling Effekseer MagicThunder lightning strikes framing the Lopputulos card
        thunderTimer -= dt
        if (thunderTimer <= 0 && loadedFlags.thunder) {
          burstSideToggle *= -1
          const xOff = burstSideToggle * (2.3 + Math.random() * 1.45)
          const yOff = -2.2 + Math.random() * 1.8
          const rotZ = burstSideToggle * (0.12 + Math.random() * 0.28)
          const col = Math.random() < 0.55 ? pal.main : pal.alt
          playColored('thunder', xOff, yOff, -0.3, col, {
            scale: isCasting ? 1.05 : isCharged ? 0.88 : 0.72,
            speed: isCasting ? 1.85 : isCharged ? 1.45 : 1.18,
            rotZ,
            rotY: Math.random() * Math.PI * 2,
          })
          thunderTimer = isCasting
            ? 0.2 + Math.random() * 0.16
            : isCharged
              ? 0.55 + Math.random() * 0.45
              : isReady
                ? 0.95 + Math.random() * 0.65
                : 1.35 + Math.random() * 0.85
        }

        // Subtle periodic sparkling energy ring surge when charged or casting
        ambientAuraTimer -= dt
        if (ambientAuraTimer <= 0 && loadedFlags.powerup && isCharged) {
          playColored('powerup', 0, -2.5, -0.8, pal.alt, {
            scale: isCasting ? 1.15 : 0.95,
            speed: isCasting ? 1.5 : 0.92,
          })
          ambientAuraTimer = isCasting ? 0.55 : 2.4
        }

        ctx.update(dt * 60.0)
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        ctx.draw()
      }

      rafId = window.requestAnimationFrame(tick)
    }

    void start()

    return () => {
      disposed = true
      if (rafId) window.cancelAnimationFrame(rafId)
      if (efkCtx) {
        try {
          efkCtx.stopAll()
          for (const ef of Object.values(loadedEffects)) {
            efkCtx.releaseEffect(ef)
          }
          apiRef?.releaseContext(efkCtx)
        } catch {
          // ignore cleanup race
        }
      }
      loadedEffects = {}
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext()
      } catch {
        // ignore
      }
    }
  }, [compact])

  // 2) Crisp perimeter micro-lightning contour hugging the card border (enhances EffekseerForWebGL & acts as fallback)
  useEffect(() => {
    const canvas = accentCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = compact ? 520 : 640
    const H = compact ? 560 : 700
    const cx = W / 2
    const cy = H / 2
    const cardHW = compact ? 132 : 168
    const cardHH = compact ? 186 : 236
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)

    const bolts: AccentBolt[] = []
    let cd = 0.14
    let lastTs = performance.now()
    let rafId = 0

    const step = (now: number) => {
      rafId = window.requestAnimationFrame(step)
      if (document.hidden) {
        lastTs = now
        return
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now

      const curMode = modeRef.current
      const pal = PALETTE_RGB[paletteRef.current]
      const isCasting = curMode === 'casting'
      const isCharged = curMode === 'charged' || isCasting

      cd -= dt
      if (cd <= 0) {
        const t = Math.random()
        const span = 0.1 + Math.random() * (isCharged ? 0.2 : 0.14)
        const dir = Math.random() < 0.5 ? 1 : -1
        const a = samplePerimeter(cx, cy, cardHW, cardHH, t, 3 + Math.random() * 12)
        const b = samplePerimeter(cx, cy, cardHW, cardHH, t + span * dir, 5 + Math.random() * 16)
        const pts = jaggedPath(a, b, isCharged ? 22 : 15, 4)
        let fork: Vec2[] | null = null
        if (Math.random() < (isCharged ? 0.65 : 0.35) && pts.length > 4) {
          const mid = pts[Math.floor(pts.length * 0.5)]
          const ang = Math.atan2(mid.y - cy, mid.x - cx) + (Math.random() - 0.5) * 0.9
          const len = 34 + Math.random() * 48
          fork = jaggedPath(mid, { x: mid.x + Math.cos(ang) * len, y: mid.y + Math.sin(ang) * len }, 11, 3)
        }
        bolts.push({
          pts,
          fork,
          age: 0,
          life: 0.16 + Math.random() * 0.16,
          color: Math.random() < 0.55 ? pal.main : pal.alt,
          width: isCharged ? 1.8 : 1.3,
        })
        cd = isCasting ? 0.06 : isCharged ? 0.14 + Math.random() * 0.12 : 0.26 + Math.random() * 0.22
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      const drawSeg = (pts: Vec2[], col: Rgb, w: number, a: number) => {
        if (pts.length < 2) return
        const trace = () => {
          ctx.beginPath()
          ctx.moveTo(pts[0].x, pts[0].y)
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
          ctx.stroke()
        }
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(a * 0.28).toFixed(3)})`
        ctx.lineWidth = w * 4.8
        trace()
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(a * 0.68).toFixed(3)})`
        ctx.lineWidth = w * 1.9
        trace()
        ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, a * 0.95).toFixed(3)})`
        ctx.lineWidth = Math.max(0.7, w * 0.7)
        trace()
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i]
        b.age += dt
        if (b.age >= b.life) {
          bolts.splice(i, 1)
          continue
        }
        const a = Math.pow(1 - b.age / b.life, 1.35)
        drawSeg(b.pts, b.color, b.width, a)
        if (b.fork) drawSeg(b.fork, b.color, b.width * 0.65, a * 0.8)
      }
    }

    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [compact])

  return (
    <>
      <canvas
        ref={accentCanvasRef}
        className={`wv2-effekseer-vfx is-back ${compact ? 'is-compact' : ''}`}
        aria-hidden="true"
      />
      <canvas
        ref={webglCanvasRef}
        className={`wv2-effekseer-vfx wv2-effekseer-webgl ${burstElevated ? 'is-front' : 'is-back'} ${compact ? 'is-compact' : ''}`}
        aria-hidden="true"
      />
    </>
  )
}
