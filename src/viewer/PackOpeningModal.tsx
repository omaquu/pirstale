import { packArt } from '../cards/artUrls'
import { type Card } from '../cards/card'
import { itemTier } from '../cards/equipment.mjs'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { EquipmentCardFace, equipmentCardPrint, type EquipmentItem } from './EquipmentCardFace'
import { MiniHeroCard } from './HeroCard'
import { type PackModalData as Rewards } from './PackRewardCards'
import './workshop.css'
import './PackOpeningModal.css'

// Printed expansion cards are presentation-only. Never add them to the hero or gear pool.
export type PackModalData = Rewards & {
  prints?: { name: string; tier: string; face: React.ReactNode }[]
}

type RarityTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'unique'

type PackRevealEntry =
  | { key: string; kind: 'print'; face: React.ReactNode; tier: RarityTier; name: string }
  | { key: string; kind: 'hero'; card: Card; tier: RarityTier; name: string }
  | { key: string; kind: 'item'; item: EquipmentItem; tier: RarityTier; name: string }

const RARITY_RANK: Record<RarityTier, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  unique: 5,
}

const RARITY_BANNER: Partial<Record<RarityTier, string>> = {
  uncommon: '✦ Epätavallinen',
  rare: '★ HARVINAINEN!',
  epic: '✦ EEPPINEN!',
  legendary: '👑 LEGENDAARINEN!',
  unique: '✧ UNIIKKI!',
}

const RARITY_FX_COLOR: Record<RarityTier, string> = {
  common: '#b2bdc7',
  uncommon: '#8bc595',
  rare: '#7bc6ff',
  epic: '#d48eff',
  legendary: '#ffd264',
  unique: '#84ffea',
}

const SPARK_COUNT: Record<RarityTier, number> = {
  common: 0,
  uncommon: 0,
  rare: 10,
  epic: 16,
  legendary: 22,
  unique: 26,
}

function normalizeTier(raw?: string): RarityTier {
  if (raw === 'uncommon' || raw === 'rare' || raw === 'epic' || raw === 'legendary' || raw === 'unique') return raw
  return 'common'
}

/** Synthesize crisp WebAudio card flip whoosh + tiered rarity chime on user gesture (zero external audio files). */
function playRevealSound(tier: RarityTier) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    // 1. Crisp card flip swoosh (filtered short noise burst)
    const bufferSize = Math.floor(ctx.sampleRate * 0.09)
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const out = noiseBuffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) out[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize)
    const noise = ctx.createBufferSource()
    noise.buffer = noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(900, now)
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.08)
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.11, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
    noise.connect(filter).connect(noiseGain).connect(ctx.destination)
    noise.start(now)

    // 2. Tiered celebration chime for Uncommon+
    const notesByTier: Record<RarityTier, number[]> = {
      common: [],
      uncommon: [523.25, 659.25],
      rare: [523.25, 659.25, 783.99, 1046.5],
      epic: [440, 554.37, 659.25, 880, 1108.73],
      legendary: [392, 523.25, 659.25, 783.99, 1046.5, 1318.51],
      unique: [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98, 2093],
    }
    const notes = notesByTier[tier]
    const isHigh = tier === 'legendary' || tier === 'unique'
    const isMid = tier === 'rare' || tier === 'epic'

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = isHigh ? 'triangle' : isMid ? 'sine' : 'sine'
      const t0 = now + 0.05 + idx * (isHigh ? 0.07 : 0.065)
      const dur = isHigh ? 0.65 : isMid ? 0.45 : 0.25
      osc.frequency.setValueAtTime(freq, t0)
      gain.gain.setValueAtTime(0.0001, t0)
      gain.gain.linearRampToValueAtTime(isHigh ? 0.13 : isMid ? 0.095 : 0.06, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t0)
      osc.stop(t0 + dur + 0.02)
    })

    // Warm sub-bass impact for Epic / Legendary / Unique
    if (tier === 'epic' || isHigh) {
      const sub = ctx.createOscillator()
      const subGain = ctx.createGain()
      sub.type = 'sine'
      sub.frequency.setValueAtTime(isHigh ? 140 : 120, now + 0.04)
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.48)
      subGain.gain.setValueAtTime(isHigh ? 0.2 : 0.12, now + 0.04)
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)
      sub.connect(subGain).connect(ctx.destination)
      sub.start(now + 0.04)
      sub.stop(now + 0.54)
    }

    window.setTimeout(() => { void ctx.close().catch(() => {}) }, 1600)
  } catch {
    // Ignore audio errors when device/browser has no audio output
  }
}

export function PackOpeningModal({ packId, name, remainingCount = 0, onCut, onClose, onCollect, collectLabel = 'Kerää korttivarastoon',
  coverSrc, reverseSrc, muted = false, autoCut = false }: {
  coverSrc?: string; reverseSrc?: string; muted?: boolean; autoCut?: boolean
  packId: string; name: string; remainingCount?: number; onCut: () => Promise<PackModalData | null>; onClose: () => void;
  onCollect: (pack: PackModalData) => void; collectLabel?: string
}) {
  const [cutting, setCutting] = useState(false)
  const [pack, setPack] = useState<PackModalData | null>(null)
  const [failed, setFailed] = useState(false)
  const [revealedCount, setRevealedCount] = useState(0)
  const [burstKey, setBurstKey] = useState(0)
  const [flashTier, setFlashTier] = useState<RarityTier | null>(null)
  const [zoomIdx, setZoomIdx] = useState<number | null>(null)

  const dialog = useRef<HTMLDialogElement>(null)
  const collect = useRef<HTMLButtonElement>(null)
  const cut = useRef<HTMLButtonElement>(null)
  const opening = useRef(false)
  const cutStart = useRef<number | null>(null)
  const mounted = useRef(false)
  const cover = coverSrc ?? packArt(packId)
  const cardBackSrc = reverseSrc ?? `${import.meta.env.BASE_URL}cards/nyx/usvavala/reverse.webp`

  // Build ordered stack: common/uncommon first -> rare/epic/legendary/unique LAST for maximum finale suspense!
  const deck = useMemo<PackRevealEntry[]>(() => {
    if (!pack) return []
    const items: PackRevealEntry[] = pack.items.map((item, idx) => ({
      key: `item-${item.id}-${idx}`,
      kind: 'item',
      item,
      tier: normalizeTier(itemTier(item.id).tier),
      name: item.label,
    }))
    const heroes: PackRevealEntry[] = pack.heroes.map((card, idx) => ({
      key: `hero-${card.name}-${idx}`,
      kind: 'hero',
      card,
      tier: normalizeTier(card.tierId),
      name: card.name,
    }))
    const prints: PackRevealEntry[] = (pack.prints ?? []).map(({ name, tier, face }, idx) => ({
      key: `print-${idx}`, kind: 'print', name, tier: normalizeTier(tier), face,
    }))
    return [...items, ...heroes, ...prints].sort((a, b) => {
      const rankDiff = RARITY_RANK[a.tier] - RARITY_RANK[b.tier]
      if (rankDiff !== 0) return rankDiff
      return (a.kind === 'hero' ? 1 : 0) - (b.kind === 'hero' ? 1 : 0)
    })
  }, [pack])

  const totalCards = deck.length
  const allRevealed = totalCards > 0 && revealedCount >= totalCards

  useEffect(() => {
    const node = dialog.current
    mounted.current = true
    if (autoCut) void cutPack()
    if (node && !node.open) {
      try { node.showModal() } catch {}
    }
    return () => {
      mounted.current = false
      if (node?.open) node.close()
    }
  }, [])

  useEffect(() => {
    if (allRevealed) collect.current?.focus()
    else if (!pack && !cutting) cut.current?.focus()
  }, [pack, cutting, allRevealed])

  async function cutPack(force = false) {
    if (opening.current || (!force && pack)) return
    opening.current = true
    setFailed(false)
    setCutting(true)
    const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 780
    const [reward] = await Promise.all([
      onCut().catch(() => null),
      new Promise<void>((resolve) => window.setTimeout(resolve, delay)),
    ])
    if (!mounted.current) return
    setPack(reward)
    setRevealedCount(0)
    setZoomIdx(null)
    setFlashTier(null)
    setFailed(!reward)
    setCutting(false)
    opening.current = false
  }

  function openNextPack() {
    if (opening.current || remainingCount <= 0) return
    setPack(null)
    setRevealedCount(0)
    setZoomIdx(null)
    setFlashTier(null)
    setFailed(false)
    void cutPack(true)
  }

  function flipNextCard() {
    if (!pack || revealedCount >= totalCards) return
    const nextEntry = deck[revealedCount]
    const nextCount = revealedCount + 1
    setRevealedCount(nextCount)
    if (!muted) playRevealSound(nextEntry.tier)
    if (RARITY_RANK[nextEntry.tier] >= RARITY_RANK.rare) {
      setFlashTier(nextEntry.tier)
      setBurstKey((k) => k + 1)
    }
  }

  function revealAllCards() {
    if (!pack || revealedCount >= totalCards) return
    let bestTier: RarityTier = 'common'
    for (let i = revealedCount; i < totalCards; i++) {
      if (RARITY_RANK[deck[i].tier] > RARITY_RANK[bestTier]) bestTier = deck[i].tier
    }
    setRevealedCount(totalCards)
    if (!muted) playRevealSound(bestTier)
    if (RARITY_RANK[bestTier] >= RARITY_RANK.rare) {
      setFlashTier(bestTier)
      setBurstKey((k) => k + 1)
    }
  }

  const zoomedEntry = zoomIdx !== null ? deck[zoomIdx] ?? null : null

  const modalNode = (
    <dialog
      ref={dialog}
      className="pack-modal-backdrop pack-dialog"
      aria-label={name}
      data-custom-print={reverseSrc ? true : undefined}
      onCancel={(event) => {
        event.preventDefault()
        if (zoomIdx !== null) {
          setZoomIdx(null)
          return
        }
        if (!opening.current) pack ? onCollect(pack) : onClose()
      }}
    >
      {flashTier && <div key={`flash-${burstKey}`} className={`pack-stage-flash is-${flashTier}`} aria-hidden="true" />}

      <div className="pack-modal-inner">
        {!pack && (
          <div className="booster-stage">
            <h2>{name}</h2>
            <div className="pack-cut-wrapper" data-cutting={cutting}>
              <button
                type="button"
                className="pack-cut-cover"
                ref={cut}
                onClick={() => void cutPack()}
                disabled={cutting}
                aria-label="Leikkaa pakka auki"
                onPointerDown={(event) => {
                  const bounds = event.currentTarget.getBoundingClientRect()
                  if (event.isPrimary && event.clientY <= bounds.top + bounds.height * 0.25) cutStart.current = event.clientX
                }}
                onPointerMove={(event) => {
                  if (cutStart.current === null || Math.abs(event.clientX - cutStart.current) < event.currentTarget.clientWidth * 0.17) return
                  cutStart.current = null
                  void cutPack()
                }}
                onPointerUp={() => { cutStart.current = null }}
                onPointerCancel={() => { cutStart.current = null }}
                onPointerLeave={() => { cutStart.current = null }}
              >
                <img src={cover} className="pack-cut-cap" alt="" draggable={false} />
                <img src={cover} className="pack-cut-body" alt="" draggable={false} />
                <span className="pack-cut-guide" aria-hidden="true" />
                <span className="pack-cut-scissors" aria-hidden="true">✂</span>
              </button>
            </div>
            <p role="status" className="booster-prompt">
              {cutting
                ? 'Leikataan pakkaa…'
                : failed
                  ? 'Avaus keskeytyi. Yritä uudelleen.'
                  : 'Leikkaa painamalla pakkaa tai pyyhkäisemällä sen yläreunaa.'}
            </p>
            <button type="button" className="pack-dialog-close" disabled={cutting} onClick={onClose}>Sulje</button>
          </div>
        )}

        {pack && (
          <div className="pack-reveal-stage">
            <div className="pack-reveal-head">
              <h2 className="pack-reveal-title">
                {allRevealed
                  ? `Pakasta löytyi ${totalCards} korttia!`
                  : `${name} · ${revealedCount}/${totalCards} käännetty`}
              </h2>
              <p className="pack-reveal-hint" role="status">
                {allRevealed
                  ? pack.prints ? 'Avaa kortti lähempään tarkasteluun painamalla sitä.' : 'Kaikki kortit paljastettu — klikkaa korttia tarkastellaksesi tai kerää varastoon.'
                  : revealedCount === 0
                    ? 'Klikkaa pinoa kääntääksesi ensimmäisen kortin!'
                    : revealedCount === totalCards - 1
                      ? 'Klikkaa viimeistä korttia kääntääksesi sen ympäri!'
                      : 'Klikkaa seuraavaa korttia pinosta!'}
              </p>
            </div>

            <div
              className="pack-stack-arena"
              style={{ '--pack-count': Math.max(1, totalCards) } as CSSProperties}
            >
              {deck.map((entry, idx) => {
                const isRevealed = idx < revealedCount
                const isNextTop = idx === revealedCount
                const depthInStack = idx - revealedCount // 0 for top of remaining stack, 1 for underneath, etc.
                const mid = (totalCards - 1) / 2
                const isGoodPull = RARITY_RANK[entry.tier] >= RARITY_RANK.rare
                const bannerText = RARITY_BANNER[entry.tier]
                const sparkCount = SPARK_COUNT[entry.tier]
                const fxColor = RARITY_FX_COLOR[entry.tier]

                // Exact choreography:
                // - Before any flip (revealedCount === 0): entire stack sits dead-center with subtle stacked depth.
                // - After click 1+: revealed cards glide smoothly into left-to-right spread slots 0, 1, ...
                //   while the remaining face-down stack shifts cleanly to the rightmost slot so nothing overlaps!
                // - Final card is already at the rightmost slot and flips right in place!
                let tx: string
                let ty: string
                let rz: string
                let zIndex: number

                if (isRevealed) {
                  const slotDelta = idx - mid
                  tx = `calc(${slotDelta} * var(--slot-step))`
                  ty = '0px'
                  rz = '0deg'
                  zIndex = idx === revealedCount - 1 ? 80 : 20 + idx
                } else if (revealedCount === 0) {
                  tx = `${depthInStack * 6}px`
                  ty = `${depthInStack * 5}px`
                  rz = `${(depthInStack - 0.8) * 1.8}deg`
                  zIndex = 60 - depthInStack
                } else {
                  const rightSlotDelta = (totalCards - 1) - mid
                  tx = `calc(${rightSlotDelta} * var(--slot-step) + ${depthInStack * 5}px)`
                  ty = `${depthInStack * 4}px`
                  rz = `${depthInStack * 2.1}deg`
                  zIndex = 60 - depthInStack
                }

                const moverStyle = {
                  '--tx': tx,
                  '--ty': ty,
                  '--rz': rz,
                  zIndex,
                } as CSSProperties

                return (
                  <div
                    key={entry.key}
                    className={[
                      'pack-card-mover',
                      `tier-${entry.tier}`,
                      isRevealed ? 'is-revealed' : 'is-facedown',
                      isNextTop ? 'is-next-top' : '',
                      isRevealed && isGoodPull ? 'is-burst-pop' : '',
                    ].filter(Boolean).join(' ')}
                    style={moverStyle}
                    role={isNextTop ? 'button' : undefined}
                    tabIndex={isNextTop ? 0 : undefined}
                    aria-label={isNextTop ? `Käännä kortti ${idx + 1}/${totalCards}` : undefined}
                    onClick={() => {
                      if (isNextTop) flipNextCard()
                      else if (isRevealed) setZoomIdx(idx)
                    }}
                    onKeyDown={(e) => {
                      if (!isNextTop) return
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        flipNextCard()
                      }
                    }}
                  >
                    {/* Rarity banner + light rays + shockwaves + sparks on revealed good pulls */}
                    {isRevealed && bannerText && (
                      <span className={`pack-rarity-banner tier-${entry.tier}`}>
                        {bannerText}
                      </span>
                    )}

                    {isRevealed && isGoodPull && (
                      <>
                        <div className={`pack-fx-layer tier-${entry.tier}`} style={{ '--fx-color': fxColor } as CSSProperties} aria-hidden="true">
                          <div className="pack-fx-rays" />
                          <span className="pack-fx-ring" />
                          {RARITY_RANK[entry.tier] >= RARITY_RANK.epic && <span className="pack-fx-ring is-second" />}
                        </div>
                        {sparkCount > 0 && (
                          <div className="pack-fx-sparks" aria-hidden="true">
                            {Array.from({ length: sparkCount }, (_, si) => {
                              const angle = (360 / sparkCount) * si + (si % 2 === 0 ? 7 : -5)
                              const dist = 125 + ((si * 37) % 115)
                              const size = 5 + ((si * 5) % 7)
                              const dur = 760 + ((si * 73) % 440)
                              const delay = (si * 28) % 210
                              const sparkCol = entry.tier === 'unique'
                                ? ['#84ffea', '#d698ff', '#ffe28a', '#ffffff'][si % 4]
                                : entry.tier === 'legendary'
                                  ? ['#ffe794', '#ffb83c', '#ffffff'][si % 3]
                                  : fxColor
                              return (
                                <span
                                  key={si}
                                  className="pack-fx-spark"
                                  style={{
                                    '--sp-ang': `${angle}deg`,
                                    '--sp-dist': `${dist}px`,
                                    '--sp-size': `${size}px`,
                                    '--sp-dur': `${dur}ms`,
                                    '--sp-delay': `${delay}ms`,
                                    '--sp-col': sparkCol,
                                  } as CSSProperties}
                                />
                              )
                            })}
                          </div>
                        )}
                      </>
                    )}

                    <div className="pack-card-flipper">
                      {/* Face-down card back */}
                      <div className="pack-card-face pack-card-back">
                        <img src={cardBackSrc} alt="" className="pack-card-back-img" draggable={false} />
                        {isNextTop && (
                          <span className="pack-card-back-prompt">
                            {revealedCount === totalCards - 1 ? '✦ Käännä viimeinen!' : `✦ Käännä (${idx + 1}/${totalCards})`}
                          </span>
                        )}
                      </div>

                      {/* Face-up large real card */}
                      <div className="pack-card-face pack-card-front">
                        {entry.kind === 'print' ? entry.face : entry.kind === 'hero' ? (
                          <MiniHeroCard card={entry.card} active={false} disabled={false} />
                        ) : (
                          <div className="collectible item-card" {...equipmentCardPrint(entry.item)}>
                            <EquipmentCardFace item={entry.item} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="pack-reveal-controls">
              {!allRevealed && totalCards - revealedCount > 1 && (
                <button type="button" className="pack-reveal-all-btn" onClick={revealAllCards}>
                  ✨ Paljasta kaikki ({totalCards - revealedCount})
                </button>
              )}
              {allRevealed && remainingCount > 0 && (
                <button
                  type="button"
                  className="pack-collect-btn pack-next-btn"
                  onClick={openNextPack}
                >
                  🃏 Avaa seuraava paketti ({remainingCount} jäljellä)
                </button>
              )}
              <button
                type="button"
                ref={collect}
                className={`pack-collect-btn ${!allRevealed || remainingCount > 0 ? 'is-secondary' : ''}`}
                onClick={() => onCollect(pack)}
              >
                {allRevealed ? `✓ ${collectLabel}` : collectLabel}
              </button>
            </div>
          </div>
        )}
      </div>

      {zoomedEntry && (
        <div
          className="pack-zoom-backdrop"
          role="dialog"
          aria-label={zoomedEntry.name}
          onClick={() => setZoomIdx(null)}
        >
          <div className="pack-zoom-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="pack-zoom-close" aria-label="Sulje" onClick={() => setZoomIdx(null)}>✕</button>
            {zoomedEntry.kind === 'print' ? zoomedEntry.face : zoomedEntry.kind === 'hero' ? (
              <MiniHeroCard card={zoomedEntry.card} active={false} disabled={false} />
            ) : (
              <div className="collectible item-card" {...equipmentCardPrint(zoomedEntry.item)}>
                <EquipmentCardFace item={zoomedEntry.item} />
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  )

  return typeof document !== 'undefined' && document.body ? createPortal(modalNode, document.body) : modalNode
}
