import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import { artPath, type Card } from '../cards/card'
import { faceSize, imageWindow, landscapeWindow, paintFace, portraitRectFor, type CardStatDeltas } from '../cards/face'
import { stockBackground } from '../cards/stock'
import { paintWearOverlay, raggedCardClipPath, raggedCardPolygon } from '../cards/wear'
import { paintCardBack } from '../overlay/textures'
import { finishes, maxUses } from '../cards/equipment.mjs'

export type AttachedCardItem = {
  id: string
  label: string
  slotLabel: string
  image: string
  color: string
  grade: 'regular' | 'legendary' | 'unique'
  tierLabel: string
  summary: string
  lore?: string
}

function placement(rect: typeof imageWindow, bounds = { x: 0, y: 0, ...faceSize }): CSSProperties {
  return { left: (rect.x - bounds.x) / bounds.width * 100 + '%', top: (rect.y - bounds.y) / bounds.height * 100 + '%',
    width: rect.width / bounds.width * 100 + '%', height: rect.height / bounds.height * 100 + '%' }
}

export function HeroCard({
  card,
  deltas,
  attached = [],
  fusion,
  target,
}: {
  card: Card
  deltas?: CardStatDeltas
  attached?: AttachedCardItem[]
  fusion: number
  target: RefObject<HTMLDivElement | null>
}) {
  const panel = useRef<HTMLCanvasElement>(null)
  const backPanel = useRef<HTMLCanvasElement>(null)
  const wearPanel = useRef<HTMLCanvasElement>(null)
  const lastAngle = useRef(0)
  const [peeking, setPeeking] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [showBack, setShowBack] = useState(false)
  const showStack = peeking || pinned
  const usedWear = (maxUses - card.condition.uses) / maxUses
  const hpWear = 1 - card.condition.hp / Math.max(1, card.condition.maximum)
  const cardWear =
    card.condition.uses >= maxUses && card.condition.hp >= card.condition.maximum
      ? 0
      : Math.max(0, Math.min(1, Math.max(hpWear, usedWear)))
  const wearSeed = useMemo(() => {
    let seed = 17 + card.lore.length * 13 + card.condition.uses * 7
    for (let i = 0; i < card.name.length; i++) seed += card.name.charCodeAt(i) * (i + 5)
    return seed
  }, [card.name, card.lore.length, card.condition.uses])
  const raggedClip = useMemo(() => {
    if (!showBack) return raggedCardClipPath(cardWear, wearSeed)
    const pts = raggedCardPolygon(cardWear, wearSeed)
    if (!pts) return undefined
    return `polygon(${pts.map(([x, y]) => `${(100 - x).toFixed(2)}% ${y.toFixed(2)}%`).join(', ')})`
  }, [cardWear, wearSeed, showBack])
  useLayoutEffect(() => {
    const ctx = panel.current?.getContext('2d')
    if (ctx) paintFace(ctx, card, lastAngle.current, cardWear, deltas, wearSeed)
    const bctx = backPanel.current?.getContext('2d')
    if (bctx) paintCardBack(bctx, card, cardWear, wearSeed)
    const wctx = wearPanel.current?.getContext('2d')
    if (wctx) paintWearOverlay(wctx, cardWear, wearSeed, true, lastAngle.current, true)
  }, [card, cardWear, deltas, wearSeed, showBack])
  function reflect(angle: number) {
    const next = Math.round(angle * 16) / 16
    if (lastAngle.current === next) return
    lastAngle.current = next
    if (card.grade !== 'regular' || card.tierId === 'epic') {
      const ctx = panel.current?.getContext('2d')
      if (ctx) paintFace(ctx, card, next, cardWear, deltas, wearSeed)
    }
    if (cardWear > 0.04) {
      const wctx = wearPanel.current?.getContext('2d')
      if (wctx) paintWearOverlay(wctx, cardWear, wearSeed, true, next, true)
    }
  }
  const motion = useRef({ x: 0, y: 0, frame: 0 })
  useLayoutEffect(() => () => cancelAnimationFrame(motion.current.frame), [])
  function rest() {
    const m = motion.current
    cancelAnimationFrame(m.frame)
    const { x, y } = m
    const start = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function step(now: number) {
      const t = reduced ? 1 : Math.min(1, (now - start) / 1150)
      const weight = (1 - t) ** 3
      paintTilt(x * weight, y * weight)
      if (t < 1) m.frame = requestAnimationFrame(step)
    }
    m.frame = requestAnimationFrame(step)
  }
  function tilt(event: PointerEvent<HTMLDivElement>) {
    cancelAnimationFrame(motion.current.frame)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = event.currentTarget.getBoundingClientRect()
    paintTilt((event.clientX - box.left) / box.width - .5, (event.clientY - box.top) / box.height - .5)
  }
  function paintTilt(dx: number, dy: number) {
    motion.current.x = dx
    motion.current.y = dy
    const style = target.current?.style
    if (!style) return
    style.setProperty('--tilt-x', -dy * 16 + 'deg')
    style.setProperty('--tilt-y', dx * 22 + 'deg')
    style.setProperty('--pan-x', dx * 12 + 'px')
    style.setProperty('--pan-y', dy * 8 + 'px')
    reflect(dx * 1.4 - dy * .6)
  }
  return (
    <div
      className={`card-stage${attached.length > 0 ? ' has-stack' : ''}${showStack ? ' stack-peeking' : ''}`}
      ref={target}
      onPointerMove={tilt}
      onPointerCancel={rest}
      onPointerLeave={() => {
        rest()
        setPeeking(false)
      }}
      onPointerUp={(e) => { if (e.pointerType === 'touch') rest() }}
    >
      {/* Attached Equipment & Weapon Card Stack peeking behind HeroCard ("Korttipino") */}
      {attached.length > 0 && (
        <div
          className="card-stack-behind"
          role="button"
          tabIndex={0}
          aria-expanded={showStack}
          aria-label={`Kiinnitetyt kortit (${attached.length}) — vie hiiri päälle vilkaisemaan`}
          onPointerEnter={() => setPeeking(true)}
          onMouseEnter={() => setPeeking(true)}
          onClick={() => setPinned((v) => !v)}
          onFocus={() => setPeeking(true)}
          onBlur={() => setPeeking(false)}
        >
          {attached.map((item, idx) => (
            <span
              key={item.id}
              className="stack-slice"
              data-grade={item.grade}
              style={{
                '--slice-i': idx,
                '--slice-col': item.color,
                '--stock': stockBackground(item.grade, 0, item.tierLabel.toLowerCase()),
              } as CSSProperties}
              aria-hidden="true"
            >
              <span className="stack-slice-inner">
                <img src={`${artPath}/collectibles/${item.image}.png`} alt="" draggable={false} />
              </span>
            </span>
          ))}
          <span className="stack-count-badge" title="Vie hiiri pinoon nähdäksesi kiinnitetyt kortit">
            +{attached.length}
          </span>
        </div>
      )}
      {attached.length > 0 && showStack && (
        <div
          className="card-stack-popover"
          role="tooltip"
          onPointerEnter={() => setPeeking(true)}
          onMouseEnter={() => setPeeking(true)}
          onPointerLeave={() => setPeeking(false)}
        >
          <div className="stack-pop-head">
            <strong>Kiinnitetty korttipino ({attached.length})</strong>
          </div>
          <ul className="stack-pop-list">
            {attached.map((item) => (
              <li key={item.id} style={{ '--slice-col': item.color } as CSSProperties}>
                <img src={`${artPath}/collectibles/${item.image}.png`} alt="" />
                <div>
                  <b>{item.label}</b>
                  <span>
                    {item.slotLabel} · <em style={{ color: item.color }}>{item.tierLabel}</em>
                  </span>
                  <small>{item.summary}</small>
                  {item.lore && <p className="stack-pop-lore">{item.lore}</p>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="hero-face-3d" data-worn={cardWear > 0.04 ? '1' : undefined} style={{ '--wear': cardWear.toFixed(3) } as CSSProperties}>
        {cardWear > 0.04 && <span className="hero-curl-shadow" aria-hidden="true" />}
        <div
          className={`hero-face${showBack ? ' showing-back' : ''}`}
          data-grade={card.grade}
          data-worn={cardWear > 0.04 ? '1' : undefined}
          style={
            {
              '--element': finishes[card.grade].color,
              '--wear': cardWear.toFixed(3),
              clipPath: raggedClip,
            } as CSSProperties
          }
        >
          {showBack ? (
            <canvas className="printed-back" ref={backPanel} width={faceSize.width} height={faceSize.height} aria-label="Kortin kääntöpuoli" />
          ) : (
            <>
              <div className="art-aperture" style={placement(imageWindow)}>
                <img className="printed-background" src={artPath + '/bg-' + card.background + '.png'} alt="" style={placement(landscapeWindow, imageWindow)} />
                <img className="printed-layer body-layer" alt="" draggable={false}
                  src={card.art.portrait} style={placement(portraitRectFor(card.name), imageWindow)} />
              </div>
              <canvas className="printed-frame" ref={panel} width={faceSize.width} height={faceSize.height} aria-hidden="true" />
              <canvas className="printed-wear" ref={wearPanel} width={faceSize.width} height={faceSize.height} aria-hidden="true" />
            </>
          )}
          {card.grade === 'legendary' && !showBack && <span className="legendary-gold-sheen" aria-hidden="true" />}
          {cardWear > 0.04 && <span className="wear-curl-overlay" aria-hidden="true" />}
          {cardWear > 0.04 && <span className="wear-glint" aria-hidden="true" />}
          <div className="readable-card"><h2>{card.name}</h2><p>{finishes[card.grade].label} · {card.stats.role} · {card.element.label}</p>
            <p>{card.condition.hp}/{card.condition.maximum} HP · {card.condition.uses} käyttöä</p>
            <p>Hyökkäys {card.stats.attack}, suoja {card.stats.shield}, nopeus {card.stats.speed}, kriittinen {card.stats.critical} %, parannus {card.stats.heal}.</p>
            <p>Ultimate: {card.ultimateName} · {card.ultimateSummary}.{card.stats.synergy ? ' ' + card.stats.synergy : ''}</p>
            <p>{card.lore}</p></div>
          {fusion > 0 && <span key={fusion} className="fusion-burst" aria-hidden="true" />}
        </div>
        <button
          type="button"
          className="card-flip-btn"
          title={showBack ? 'Näytä etupuoli' : 'Käännä kortin takapuoli'}
          aria-pressed={showBack}
          onClick={() => setShowBack((v) => !v)}
        >
          ↻
        </button>
      </div>
    </div>
  )
}
