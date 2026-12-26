import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { packArt } from '../cards/artUrls'
import { PirstaleCoinIcon } from './PirstaleCoinIcon'

const LootChestVisual = lazy(() => import('../overlay/drop/LootChestVisual').then((mod) => ({ default: mod.LootChestVisual })))
export type ChestLootEntry = {
  kind: 'coin' | 'usvavala' | 'weapons' | 'equipment'
  cents?: number
  label: string
}
export type ChestReceipt = { count: number; items: ChestLootEntry[] }

// Synthesize heavy stone slam + bright golden chest-open audio via WebAudio
function playChestSound(phase: 'impact' | 'open') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    if (phase === 'impact') {
      const sub = ctx.createOscillator()
      const subGain = ctx.createGain()
      sub.type = 'sine'
      sub.frequency.setValueAtTime(118, now)
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.34)
      subGain.gain.setValueAtTime(0.28, now)
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38)
      sub.connect(subGain).connect(ctx.destination)
      sub.start(now)
      sub.stop(now + 0.4)

      const bufLen = Math.floor(ctx.sampleRate * 0.24)
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
      const data = noiseBuf.getChannelData(0)
      for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.8)
      const noise = ctx.createBufferSource()
      noise.buffer = noiseBuf
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.setValueAtTime(420, now)
      const nGain = ctx.createGain()
      nGain.gain.setValueAtTime(0.22, now)
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24)
      noise.connect(lp).connect(nGain).connect(ctx.destination)
      noise.start(now)
    } else {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = 'triangle'
        const t0 = now + i * 0.055
        osc.frequency.setValueAtTime(freq, t0)
        g.gain.setValueAtTime(0.0001, t0)
        g.gain.linearRampToValueAtTime(0.11, t0 + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55)
        osc.connect(g).connect(ctx.destination)
        osc.start(t0)
        osc.stop(t0 + 0.58)
      })
    }
    window.setTimeout(() => { void ctx.close().catch(() => {}) }, 1200)
  } catch {}
}


// A receipt is already settled by HP705. No animation may request another roll.
export function PersonalChest({ receipt, onClose, onPack }: {
  receipt: ChestReceipt
  onClose: () => void
  onPack: (item: ChestLootEntry) => void
}) {
  const [stage, setStage] = useState<'loading'|'dropping'|'impact'|'open'>('loading')
  const [revealed, reveal] = useState(false)
  const shell = useRef<HTMLDivElement>(null)
  const mouth = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (stage === 'loading') setStage('dropping')
      if (stage === 'dropping') { playChestSound('impact'); setStage('impact') }
      if (stage === 'impact') { playChestSound('open'); setStage('open') }
      // A WebGL failure must never hide an already credited reward.
      if (stage === 'open') reveal(true)
    }, {loading: 1000, dropping: 500, impact: 420, open: 2100}[stage])
    return () => clearTimeout(timer)
  }, [stage])
  useLayoutEffect(() => {
    if (!revealed || !shell.current || !mouth.current) return
    const origin = mouth.current.getBoundingClientRect()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const flights: Animation[] = []
    shell.current.querySelectorAll<HTMLElement>('.v2-chest-loot-item').forEach((item, index) => {
      if (reduced || !item.animate) return
      const icon = item.firstElementChild!.getBoundingClientRect()
      const x = origin.left + origin.width / 2 - icon.left - icon.width / 2
      const y = origin.top + origin.height * 0.56 - icon.top - icon.height / 2
      const rise = Math.min(origin.height * .39, 134)
      const tilt = x > 0 ? -13 : 13
      item.style.transformOrigin = `50% ${icon.height / 2}px`
      flights.push(item.animate([
        { transform:`translate(${x}px,${y}px) rotate(${tilt * -2}deg) scale(.08)`,opacity:0 },
        { offset:.12, transform:`translate(${x * .96}px,${y - rise * .57}px) rotate(${tilt}deg) scale(.4)`,opacity:1 },
        { offset:.36, transform:`translate(${x * .65}px,${y - rise}px) rotate(${tilt}deg) scale(.77)` },
        { offset:.62, transform:`translate(${x * .2}px,${y * .63}px) rotate(${tilt * .44}deg) scale(1.05)` },
        { offset:.9, transform:'translate(0,5px) scale(.98)' },
        { transform:'translate(0,0) scale(1)',opacity:1 },
      ], {duration:890, delay:index * 155, easing:'ease-in-out', fill:'backwards'}))
    })
    shell.current.querySelector<HTMLButtonElement>('.v2-inspect-actions button')?.focus({preventScroll:true})
    return () => flights.forEach(f => f.cancel())
  }, [revealed])
  const rockShards = [
    { dx: -175, dy: -82, rot: -145, size: 22, delay: 0 },
    { dx: -130, dy: -115, rot: -92, size: 15, delay: 20 },
    { dx: -95, dy: -55, rot: -210, size: 18, delay: 40 },
    { dx: -210, dy: -42, rot: -175, size: 14, delay: 30 },
    { dx: -62, dy: -128, rot: -65, size: 12, delay: 10 },
    { dx: 68, dy: -124, rot: 78, size: 13, delay: 15 },
    { dx: 112, dy: -62, rot: 195, size: 19, delay: 35 },
    { dx: 148, dy: -108, rot: 128, size: 16, delay: 20 },
    { dx: 188, dy: -74, rot: 162, size: 23, delay: 0 },
    { dx: 220, dy: -38, rot: 215, size: 13, delay: 45 },
    { dx: -152, dy: -26, rot: -120, size: 11, delay: 55 },
    { dx: 164, dy: -24, rot: 140, size: 11, delay: 50 },
  ]
  const stardustMotes = Array.from({ length: 18 }, (_, i) => ({
    left: 28 + ((i * 23) % 44),
    delay: (i * 190) % 2400,
    dur: 1700 + ((i * 271) % 1300),
    size: 3 + (i % 4) * 1.6,
    drift: ((i % 2 === 0 ? 1 : -1) * (10 + (i * 7) % 26)),
  }))
  return createPortal(
    <div
      className={`v2-chest-modal-backdrop is-${stage}`}
      role="dialog"
      onKeyDown={e => { if (e.key === 'Escape') onClose() }}
      aria-modal="true"
      aria-label="Arkun avaus"
      onClick={(e) => {
        if (e.target === e.currentTarget && revealed) onClose()
      }}
    >
      <div ref={shell} className={`v2-chest-modal-shell is-${stage}`}>
        <div ref={mouth} className={`v2-chest-drop-stage is-${stage}`}>
          {/* Upward golden light beam & rising stardust from inside the open chest */}
          {stage === 'open' && (
            <>
              <div className="v2-chest-light-pillar" aria-hidden="true" />
              <div className="v2-chest-stardust" aria-hidden="true">
                {stardustMotes.map((m, idx) => (
                  <span
                    key={idx}
                    className="v2-chest-stardust-mote"
                    style={{
                      left: `${m.left}%`,
                      width: `${m.size}px`,
                      height: `${m.size}px`,
                      animationDelay: `${m.delay}ms`,
                      animationDuration: `${m.dur}ms`,
                      '--sd-drift': `${m.drift}px`,
                    } as CSSProperties}
                  />
                ))}
              </div>
            </>
          )}

          {/* Ground slam shockwaves, dust & flying rocks on impact! */}
          {(stage === 'impact' || stage === 'open') && (
            <>
              <div className="v2-chest-impact-ring" aria-hidden="true" />
              <div className="v2-chest-impact-ring is-second" aria-hidden="true" />
              <div className="v2-chest-dust-cloud" aria-hidden="true" />
              <div className="v2-chest-rocks" aria-hidden="true">
                {rockShards.map((r, idx) => (
                  <span
                    key={idx}
                    className="v2-chest-rock"
                    style={{
                      width: `${r.size}px`,
                      height: `${Math.round(r.size * 0.78)}px`,
                      animationDelay: `${r.delay}ms`,
                      '--rk-dx': `${r.dx}px`,
                      '--rk-dy': `${r.dy}px`,
                      '--rk-rot': `${r.rot}deg`,
                    } as CSSProperties}
                  />
                ))}
              </div>
            </>
          )}

          <div className={`v2-chest-3d-body is-${stage}`}>
            <Suspense fallback={null}>
              <LootChestVisual
                open={stage === 'open'}
                hideInteriorReward
                chestScale={1.14}
                onLidOpen={() => reveal(true)}
                dramaticBeam={false}
                onReady={() => setStage(cur => cur === 'loading' ? 'dropping' : cur)}
              />
            </Suspense>
          </div>
        </div>

        <div className="v2-chest-loot-reveal" data-revealed={revealed} style={{visibility:revealed ? 'visible' : 'hidden'}}>
            <h3>{receipt.count > 1 ? `✨ Avasit ${receipt.count} arkkua!` : '✨ Arkku avattu!'}</h3>
            <div className="v2-chest-loot-cards">
              {receipt.items.map((item, idx) => {
                const packTarget = item.kind !== 'coin'
                const openThisPack = () => { if (packTarget) onPack(item) }
                return (
                  <div
                    key={`${item.kind}-${idx}`}
                    className={`v2-chest-loot-item is-${item.kind}${packTarget ? ' is-clickable-pack' : ''}`}
                    style={{'--reward-delay': `${idx * 155 + 730}ms`} as CSSProperties}
                  >
                    {item.kind === 'coin' ? (
                      <div className="v2-chest-coin-stage">
                        <span className="v2-chest-coin-halo" aria-hidden="true" />
                        <PirstaleCoinIcon size={168} className="v2-chest-p-coin" />
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="v2-chest-pack-stage"
                        onClick={openThisPack}
                        title={`Avaa ${item.label}`}
                      >
                        <span className="v2-chest-pack-orbit" aria-hidden="true" />
                        <span className="v2-chest-pack-glow" aria-hidden="true" />
                        <img src={packArt(item.kind)} alt={item.label} className="v2-chest-pack-img" />
                      </button>
                    )}
                    <strong>{item.label}</strong>
                    {packTarget && (
                      <button
                        type="button"
                        className="v2-btn-gold v2-chest-item-open-btn"
                        onClick={openThisPack}
                      >
                        Avaa
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="v2-inspect-actions">
              <button type="button" className="v2-btn-obsidian" onClick={() => onClose()}>
                Sulje
              </button>
            </div>
          </div>
      </div>
    </div>, document.body)
}