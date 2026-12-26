import { Canvas, useFrame } from '@react-three/fiber'
import { Component, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { tableUrl } from '../cards/practice'
import { packArt } from '../cards/artUrls'
import type { OverlayAnchor, OverlayRules } from '../admin/rules'
import { ArenaArtLayer } from './ArenaArtLayer'
import { readCasinoRenderProfile, setArenaRenderProfile } from './devRenderSettings'
import { SplatClawMachine, SplatWheelOfFortune, type ClawAttemptVisual, type WheelSpinVisual } from '../player/casino/ArcadeSplats'
import './ArcadeOverlayWidget.css'

type ClawSnapshot = {
  id: string
  phase: 'open' | 'closed'
  startedAt: number
  endsAt: number
  noticeEndsAt: number
  costCoins: number
  grabChancePercent: number
  queueCount: number
  queueNames: string[]
  completedCount: number
  refunded: { name: string; cents: number; count: number }[]
  currentAttempt: ClawAttemptVisual | null
  now: number
}

type WheelSnapshot = WheelSpinVisual & { queuedCount?: number; now: number }

type ArcadePayload = {
  now: number
  overlay?: OverlayRules
  claw?: ClawSnapshot | null
  wheel?: WheelSnapshot | null
}

const query = new URLSearchParams(location.search)
const previewMode = query.get('preview') === '1' ? query.get('mode') : null
const isObs = query.get('obs') === '1'
const volume = Number(query.get('volume') ?? 0.6)
const muted = query.get('mute') === '1' || query.get('sound') === '0' || !(volume > 0)
const sourceUrl = (() => {
  const u = new URL(tableUrl, location.href)
  u.searchParams.set('drops', '1')
  return u
})()

const formatCoins = (v: number) => new Intl.NumberFormat('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)

class CanvasBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

/** Applies the Casino profile's cinematic camera sway and splat settings to OBS arcade widgets. */
function ArcadeObsCamera({ baseY, baseZ, lookY }: { baseY: number; baseZ: number; lookY: number }) {
  useFrame(({ camera, clock }) => {
    const cfg = readCasinoRenderProfile('casino')
    const t = clock.getElapsedTime()
    const yawRad = (cfg.cameraYaw * Math.PI) / 180 + (cfg.cinematicCamera ? Math.sin(t * 0.42) * 0.16 : 0)
    const zoom = Math.max(0.55, Math.min(1.6, cfg.cameraZoom || 1))
    const r = baseZ / zoom
    camera.position.set(Math.sin(yawRad) * r, baseY + (cfg.cinematicCamera ? Math.sin(t * 0.31) * 0.08 : 0), Math.cos(yawRad) * r)
    camera.lookAt(0, lookY, 0)
  })
  return null
}

function anchorStyle(anchor: OverlayAnchor | undefined, ox: number | undefined, oy: number | undefined, scale: number | undefined): CSSProperties {
  const x = ox ?? 0
  const y = oy ?? 0
  const s = scale ?? 1
  const pos: CSSProperties = {}
  const a = anchor ?? 'bottom-left'
  if (a.startsWith('top')) pos.top = '18px'
  else pos.bottom = '18px'
  let tx = `${x}vw`
  if (a.endsWith('left')) { pos.left = '22px'; pos.transformOrigin = a.startsWith('top') ? 'top left' : 'bottom left' }
  else if (a.endsWith('right')) { pos.right = '22px'; pos.transformOrigin = a.startsWith('top') ? 'top right' : 'bottom right' }
  else { pos.left = '50%'; tx = `calc(-50% + ${x}vw)`; pos.transformOrigin = a.startsWith('top') ? 'top center' : 'bottom center' }
  pos.transform = `translate(${tx}, ${y}vh) scale(${s})`
  return pos
}

function playArcadeTone(kind: 'win' | 'jackpot' | 'miss') {
  if (muted) return
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const gainBase = Math.min(0.4, Math.max(0.05, volume * 0.28))
    const notes = kind === 'jackpot'
      ? [[523.25, 0, 0.14], [659.25, 0.12, 0.14], [783.99, 0.24, 0.16], [1046.5, 0.40, 0.45]]
      : kind === 'win'
        ? [[440, 0, 0.12], [554.37, 0.1, 0.14], [659.25, 0.22, 0.3]]
        : [[260, 0, 0.15], [196, 0.14, 0.25]]
    for (const [freq, dt, dur] of notes) {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = kind === 'miss' ? 'triangle' : 'sawtooth'
      osc.frequency.setValueAtTime(freq, now + dt)
      g.gain.setValueAtTime(0.0001, now + dt)
      g.gain.linearRampToValueAtTime(gainBase, now + dt + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, now + dt + dur)
      osc.connect(g).connect(ctx.destination)
      osc.start(now + dt)
      osc.stop(now + dt + dur + 0.04)
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 1400)
  } catch { /* ignore */ }
}

function makePreviewClaw(now: number): ClawSnapshot {
  const cycle = Math.floor(now / 10000)
  const start = cycle * 10000
  const grabbed = cycle % 2 === 0
  return {
    id: `preview-claw-${cycle}`,
    phase: 'open',
    startedAt: start,
    endsAt: start + 120000,
    noticeEndsAt: 0,
    costCoins: 1,
    grabChancePercent: 40,
    queueCount: 3,
    queueNames: ['Aava', 'Myrsky', 'Kajo'],
    completedCount: 2,
    refunded: [],
    currentAttempt: {
      id: `preview-attempt-${cycle}`,
      name: grabbed ? 'Kuunvarjo' : 'Revontuli',
      startedAt: start + 500,
      revealAt: start + 6100,
      endsAt: start + 9500,
      grabbed,
      reward: grabbed ? { kind: 'usvavala', packId: 'usvavala', label: 'Usvavala-pakka' } : null,
      targetX: 0.22,
      targetZ: 0.08,
    },
    now,
  }
}

function makePreviewWheel(now: number): WheelSnapshot {
  const cycle = Math.floor(now / 9000)
  const start = cycle * 9000
  const picks = [
    { sectorIndex: 11, multiplier: 10, label: '10×', shortLabel: 'SUPER 10×', jackpot: true },
    { sectorIndex: 1, multiplier: 2, label: '2×', shortLabel: '2×', jackpot: false },
    { sectorIndex: 5, multiplier: 5, label: '5×', shortLabel: 'JÄTTI 5×', jackpot: true },
    { sectorIndex: 0, multiplier: 0, label: '0×', shortLabel: 'HÄVIÖ', jackpot: false },
  ]
  const pick = picks[cycle % picks.length]
  return {
    id: `preview-wheel-${cycle}`,
    name: 'Kuunvarjo',
    startedAt: start + 200,
    revealAt: start + 5300,
    endsAt: start + 8800,
    betCents: 200,
    payoutCents: 200 * pick.multiplier,
    ...pick,
    now,
  }
}

export default function ArcadeOverlayWidget() {
  const [data, setData] = useState<ArcadePayload | null>(null)
  const [tickNow, setTickNow] = useState(() => Date.now())
  const [leavingClaw, setLeavingClaw] = useState<ClawSnapshot | null>(null)
  const [leavingWheel, setLeavingWheel] = useState<WheelSnapshot | null>(null)
  const lastClawRef = useRef<ClawSnapshot | null>(null)
  const lastWheelRef = useRef<WheelSnapshot | null>(null)
  const offsetRef = useRef(0)
  const cuedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (previewMode === 'claw' || previewMode === 'wheel') setArenaRenderProfile('casino')
  }, [])

  const hasActiveArcade = Boolean(previewMode === 'claw' || previewMode === 'wheel' || data?.claw || data?.wheel || leavingClaw || leavingWheel)

  useEffect(() => {
    if (!hasActiveArcade) return
    setTickNow(Date.now())
    const timer = window.setInterval(() => setTickNow(Date.now()), 200)
    return () => window.clearInterval(timer)
  }, [hasActiveArcade])

  useEffect(() => {
    if (!isObs || previewMode === 'claw' || previewMode === 'wheel') return
    let active = true
    let timerId = 0
    const poll = async () => {
      let busyNow = false
      try {
        const res = await fetch(sourceUrl, { cache: 'no-store' })
        if (res.ok && active) {
          const json = await res.json() as ArcadePayload
          if (active) {
            if (Number.isFinite(json.now)) offsetRef.current = json.now - Date.now()
            busyNow = Boolean(json.claw || json.wheel)
            setData((prev) => {
              if (!busyNow && !prev?.claw && !prev?.wheel) return prev
              return json
            })
          }
        }
      } catch { /* retry next tick */ }
      if (active) {
        timerId = window.setTimeout(() => void poll(), busyNow ? 1200 : 3000)
      }
    }
    void poll()
    return () => { active = false; window.clearTimeout(timerId) }
  }, [])

  const clockOffset = previewMode ? 0 : offsetRef.current
  const now = tickNow + clockOffset
  const overlay = data?.overlay
  const liveClaw = previewMode === 'claw' ? makePreviewClaw(now) : data?.claw ?? null
  const liveWheel = previewMode === 'wheel' ? makePreviewWheel(now) : data?.wheel ?? null

  useEffect(() => {
    if (liveClaw) {
      lastClawRef.current = liveClaw
      setLeavingClaw(null)
    } else if (lastClawRef.current) {
      const prev = lastClawRef.current
      lastClawRef.current = null
      setLeavingClaw(prev)
      const t = window.setTimeout(() => setLeavingClaw(null), 700)
      return () => window.clearTimeout(t)
    }
  }, [liveClaw?.id, Boolean(liveClaw)])

  useEffect(() => {
    if (liveWheel) {
      lastWheelRef.current = liveWheel
      setLeavingWheel(null)
    } else if (lastWheelRef.current) {
      const prev = lastWheelRef.current
      lastWheelRef.current = null
      setLeavingWheel(prev)
      const t = window.setTimeout(() => setLeavingWheel(null), 700)
      return () => window.clearTimeout(t)
    }
  }, [liveWheel?.id, Boolean(liveWheel)])

  const claw = liveClaw ?? leavingClaw
  const wheel = liveWheel ?? leavingWheel
  const clawLeaving = Boolean(leavingClaw || (liveClaw && liveClaw.phase === 'closed' && liveClaw.noticeEndsAt - now <= 750))
  const wheelLeaving = Boolean(leavingWheel || (liveWheel && liveWheel.endsAt - now <= 750))

  // Trigger celebratory sound once when an attempt or spin reaches its reveal moment
  useEffect(() => {
    const attempt = claw?.currentAttempt
    if (attempt && now >= attempt.revealAt && !cuedRef.current.has(`claw:${attempt.id}`)) {
      cuedRef.current.add(`claw:${attempt.id}`)
      playArcadeTone(attempt.grabbed ? (attempt.reward?.kind === 'usvavala' ? 'jackpot' : 'win') : 'miss')
    }
    if (wheel && now >= wheel.revealAt && !cuedRef.current.has(`wheel:${wheel.id}`)) {
      cuedRef.current.add(`wheel:${wheel.id}`)
      playArcadeTone(wheel.multiplier <= 0 ? 'miss' : wheel.jackpot ? 'jackpot' : 'win')
    }
  }, [claw?.currentAttempt?.id, wheel?.id, now])

  if (!claw && !wheel) return null

  const clawRevealed = Boolean(claw?.currentAttempt && now >= claw.currentAttempt.revealAt)
  const clawSecsLeft = claw ? Math.max(0, Math.ceil((claw.endsAt - now) / 1000)) : 0
  const wheelRevealed = Boolean(wheel && now >= wheel.revealAt)

  return (
    <>
      {claw && (
        <aside
          className={`arcade-obs-widget arcade-obs-claw ${clawRevealed && claw.currentAttempt?.grabbed ? 'is-win' : ''}`}
          data-leaving={clawLeaving ? 'true' : undefined}
          style={anchorStyle(overlay?.clawAnchor ?? 'bottom-left', overlay?.clawOffsetX, overlay?.clawOffsetY, overlay?.clawScale)}
          aria-live="polite"
        >
          <div className="arcade-obs-header">
            <span className="arcade-obs-badge">🦾 KOURAKONE</span>
            {claw.phase === 'open' ? (
              <span className="arcade-obs-timer">{Math.floor(clawSecsLeft / 60)}:{String(clawSecsLeft % 60).padStart(2, '0')}</span>
            ) : (
              <span className="arcade-obs-timer is-closed">SULJETTU</span>
            )}
          </div>

          <div className="arcade-obs-stage">
            <CanvasBoundary fallback={<div className="arcade-obs-fallback">🦾</div>}>
              <Canvas
                dpr={isObs ? 1 : [1, 1.5]}
                camera={{ position: [0, 1.72, 3.65], fov: 38, near: 0.1, far: 30 }}
                gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
                onCreated={({ gl }) => { gl.setClearColor(0x000000, 0) }}
              >
                <Suspense fallback={null}>
                  <ArcadeObsCamera baseY={1.72} baseZ={3.65} lookY={1.38} />
                  {previewMode === 'claw' ? (
                    <ArenaArtLayer kind="boss" renderOrder={4}>
                      <group position={[0, -0.1, 0]}>
                        <SplatClawMachine attempt={claw.currentAttempt} shape={readCasinoRenderProfile('casino').splatShape} standalone clockOffsetMs={clockOffset} />
                      </group>
                    </ArenaArtLayer>
                  ) : (
                    <group position={[0, -0.1, 0]}>
                      <SplatClawMachine attempt={claw.currentAttempt} shape={readCasinoRenderProfile('casino').splatShape} standalone clockOffsetMs={clockOffset} />
                    </group>
                  )}
                </Suspense>
              </Canvas>
            </CanvasBoundary>

            {clawRevealed && claw.currentAttempt?.grabbed && claw.currentAttempt.reward && (
              <div className="arcade-obs-win-reveal">
                <div className="arcade-obs-win-burst" aria-hidden="true" />
                {claw.currentAttempt.reward.kind !== 'coin' && claw.currentAttempt.reward.packId ? (
                  <img
                    className="arcade-obs-win-pack"
                    src={packArt(claw.currentAttempt.reward.packId)}
                    alt={claw.currentAttempt.reward.label ?? 'Palkinto'}
                  />
                ) : (
                  <div className="arcade-obs-win-coin">🪙</div>
                )}
                <div className="arcade-obs-win-caption">
                  <strong>🎉 {claw.currentAttempt.name}</strong>
                  <span>{claw.currentAttempt.reward.label}</span>
                </div>
              </div>
            )}
          </div>

          <div className="arcade-obs-footer">
            {claw.phase === 'open' ? (
              <>
                <div className="arcade-obs-cmd-row">
                  <span className="arcade-obs-cmd">!grab</span>
                  <span className="arcade-obs-cost">Hinta: <b>{formatCoins(claw.costCoins)} 🪙</b></span>
                </div>
                {claw.currentAttempt ? (
                  <div className={`arcade-obs-status ${clawRevealed ? (claw.currentAttempt.grabbed ? 'is-win' : 'is-miss') : ''}`}>
                    {!clawRevealed
                      ? `Nostossa: ${claw.currentAttempt.name}…`
                      : claw.currentAttempt.grabbed
                        ? `✨ ${claw.currentAttempt.name} voitti: ${claw.currentAttempt.reward?.label}!`
                        : `💨 ${claw.currentAttempt.name}: koura lipsahti!`}
                  </div>
                ) : (
                  <div className="arcade-obs-status">Kirjoita !grab chattiin yrittääksesi!</div>
                )}
                {claw.queueCount > 0 && (
                  <div className="arcade-obs-queue">Jonossa: {claw.queueCount} ({claw.queueNames.join(', ')})</div>
                )}
              </>
            ) : (
              <div className="arcade-obs-status is-closed">
                {claw.refunded.length > 0
                  ? `⏱️ Aika loppui! Rahat palautettu: ${claw.refunded.map(r => r.name).join(', ')}`
                  : `⏱️ Kourakone sulkeutui (${claw.completedCount} nostoa)`}
              </div>
            )}
          </div>
        </aside>
      )}

      {wheel && (
        <aside
          className={`arcade-obs-widget arcade-obs-wheel ${wheelRevealed ? (wheel.multiplier > 0 ? (wheel.jackpot ? 'is-jackpot' : 'is-win') : 'is-miss') : ''}`}
          data-leaving={wheelLeaving ? 'true' : undefined}
          style={anchorStyle(overlay?.wheelAnchor ?? 'bottom-right', overlay?.wheelOffsetX, overlay?.wheelOffsetY, overlay?.wheelScale)}
          aria-live="polite"
        >
          <div className="arcade-obs-header">
            <span className="arcade-obs-badge">🎡 ONNENPYÖRÄ</span>
            <span className="arcade-obs-cost">Panos: <b>{formatCoins(wheel.betCents / 100)} 🪙</b></span>
          </div>

          <div className="arcade-obs-stage">
            <CanvasBoundary fallback={<div className="arcade-obs-fallback">🎡</div>}>
              <Canvas
                dpr={isObs ? 1 : [1, 1.5]}
                camera={{ position: [0, 1.56, 3.45], fov: 38, near: 0.1, far: 30 }}
                gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
                onCreated={({ gl }) => { gl.setClearColor(0x000000, 0) }}
              >
                <Suspense fallback={null}>
                  <ArcadeObsCamera baseY={1.56} baseZ={3.45} lookY={1.48} />
                  {previewMode === 'wheel' ? (
                    <ArenaArtLayer kind="boss" renderOrder={4}>
                      <SplatWheelOfFortune spin={wheel} shape={readCasinoRenderProfile('casino').splatShape} standalone clockOffsetMs={clockOffset} />
                    </ArenaArtLayer>
                  ) : (
                    <SplatWheelOfFortune spin={wheel} shape={readCasinoRenderProfile('casino').splatShape} standalone clockOffsetMs={clockOffset} />
                  )}
                </Suspense>
              </Canvas>
            </CanvasBoundary>

            {wheelRevealed && (
              <div className={`arcade-obs-wheel-result ${wheel.multiplier > 1 ? (wheel.jackpot ? 'is-jackpot' : 'is-win') : wheel.multiplier === 1 ? 'is-win' : 'is-miss'}`}>
                <strong>{wheel.multiplier > 1 ? (wheel.jackpot ? `★ JÄTTI ${wheel.label} ★` : `🎉 ${wheel.label} VOITTO!`) : wheel.multiplier === 1 ? '🤝 1× OMAT TAKAISIN' : '💀 0× HÄVIÖ'}</strong>
                <span>
                  {wheel.multiplier > 1
                    ? `${wheel.name} voitti ${formatCoins(wheel.payoutCents / 100)} 🪙!`
                    : wheel.multiplier === 1
                      ? `${wheel.name} sai panoksen (${formatCoins(wheel.payoutCents / 100)} 🪙) takaisin`
                      : `${wheel.name} menetti panoksen`}
                </span>
              </div>
            )}
          </div>

          <div className="arcade-obs-footer">
            <div className="arcade-obs-cmd-row">
              <span className="arcade-obs-cmd">!gamble &lt;summa | all&gt;</span>
              <span className="arcade-obs-player">{wheel.name}</span>
            </div>
          </div>
        </aside>
      )}
    </>
  )
}
