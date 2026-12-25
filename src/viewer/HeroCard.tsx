import { SeriesArt } from './SeriesArt'
import { fixedHero } from '../cards/usvavala.mjs'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import { artPath, type Card } from '../cards/card'
import { equipmentArt } from '../cards/artUrls'
import { cardSlotRect, faceSize, imageWindow, landscapeWindow, paintFace, portraitRectFor, type CardStatDeltas } from '../cards/face'
import { stockBackground } from '../cards/stock'
import { LegendaryFoil } from './LegendaryFoil'
import { paintWearOverlay, raggedCardClipPath, raggedCardPolygon, cardWearLevels, cardWearSeed } from '../cards/wear'
import { paintCardBack } from '../overlay/textures'
import { WornHeroFace, tornSlotPlacement } from './TornHeroFace'
import { allConsumables, finishes, slotLabels, slotRequirements, slots } from '../cards/equipment.mjs'
import { EquipmentCardFace, equipmentCardPrint } from './EquipmentCardFace'

import { tiers } from '../cards/heroes.mjs'

const cardSlots = ['weapon', ...slots] as const
const CurledCardCanvas = lazy(() => import('./CurledCardCanvas'))

// Disabled for now (kept intact so it can be re-enabled later): stacked equipment cards behind HeroCard.
const SHOW_BACK_EQUIP_STACK = false

export type AttachedCardItem = {
  id: string
  label: string
  slotLabel: string
  elementLabel: string
  image: string
  color: string
  grade: 'regular' | 'legendary' | 'unique'
  tierLabel: string
  attack: number
  shield: number
  summary: string
  lore?: string
  awakenedStats?: Partial<Record<'dodge' | 'rarityFind' | 'lootLuck' | 'doubleAttack' | 'shieldGrant', number>> | null
}

function placement(rect: typeof imageWindow, bounds = { x: 0, y: 0, ...faceSize }): CSSProperties {
  return { left: (rect.x - bounds.x) / bounds.width * 100 + '%', top: (rect.y - bounds.y) / bounds.height * 100 + '%',
    width: rect.width / bounds.width * 100 + '%', height: rect.height / bounds.height * 100 + '%' }
}

export function HeroCard({
  card,
  deltas,
  attached = [],
  slotCards,
  fusion,
  target,
}: {
  card: Card
  deltas?: CardStatDeltas
  attached?: AttachedCardItem[]
  slotCards?: (AttachedCardItem | null)[]
  fusion: number
  target: RefObject<HTMLDivElement | null>
}) {
  const resolvedSlotCards: (AttachedCardItem | null)[] = slotCards ?? card.attachedSlots ?? [null, null, null, null, null, null]
  const panel = useRef<HTMLCanvasElement>(null)
  const backPanel = useRef<HTMLCanvasElement>(null)
  const wearPanel = useRef<HTMLCanvasElement>(null)
  const lastAngle = useRef(0)
  const curledHotspots = useRef<HTMLDivElement>(null)
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null)
  const [activeStackIdx, setActiveStackIdx] = useState<number | null>(null)
  const [showBack, setShowBack] = useState(false)
  useEffect(() => {
    setActiveStackIdx((cur) => (cur !== null && cur < attached.length ? cur : null))
  }, [attached.length])
  const activeStackItem = SHOW_BACK_EQUIP_STACK && activeStackIdx !== null ? attached[activeStackIdx] ?? null : null
  const activePreviewItem =
    hoveredSlot !== null ? resolvedSlotCards[hoveredSlot] ?? null : activeStackItem
  const hoveredSlotType = hoveredSlot === null ? null : cardSlots[hoveredSlot]
  const hoveredSlotLocked = hoveredSlot !== null && hoveredSlot > (card.maxGearSlots ?? 5)

  function cycleBackStack(clickedIdx: number) {
    setHoveredSlot(null)
    if (attached.length === 0) {
      setActiveStackIdx(null)
      return
    }
    setActiveStackIdx((cur) => {
      if (cur === null) return clickedIdx
      const next = cur + 1
      return next >= attached.length ? null : next
    })
  }
  const { scratchWear, curlWear, isBroken } = cardWearLevels(card.condition)
  const cardWear = scratchWear
  const wearSeed = cardWearSeed(card.wearId)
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
    if (bctx) paintCardBack(bctx, card, cardWear, wearSeed, () => {
      const retry = backPanel.current?.getContext('2d')
      if (retry) paintCardBack(retry, card, cardWear, wearSeed)
    })
    const wctx = wearPanel.current?.getContext('2d')
    if (wctx) paintWearOverlay(wctx, cardWear, wearSeed, true, lastAngle.current, true)
  }, [card, cardWear, deltas, wearSeed, showBack])
  function reflect(angle: number) {
    const next = Math.round(angle * 16) / 16
    if (lastAngle.current === next) return
    lastAngle.current = next
    if (card.grade === 'unique' || card.tierId === 'epic') {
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
    if (card.grade === 'legendary') {
      style.setProperty('--card-light-x', `${43 + dx * 84}%`)
      style.setProperty('--card-light-y', `${36 + dy * 62}%`)
    }
    reflect(dx * 1.4 - dy * .6)
  }
  function slotHotspots(shape: 'flat' | 'torn' | 'curled') {
    if (showBack) return null
    return <div ref={shape === 'curled' ? curledHotspots : undefined} className={`slot-square-hotspots ${shape}-slot-hotspots`} aria-label="Kiinnitetyt korttipaikat">
      {[0, 1, 2, 3, 4, 5].map((idx) => {
        const isUnlockPreview = deltas?.unlockingSlotIndex === idx
        const locked = !isUnlockPreview && idx > (card.maxGearSlots ?? 5)
        const item = resolvedSlotCards[idx] ?? null
        const { x, y, size } = cardSlotRect(idx)
        const geometry = shape === 'torn' ? tornSlotPlacement(card, x, y, size) : placement({ x, y, width: size, height: size })
        return (
          <button
            key={idx}
            type="button"
            className={`slot-hotspot${hoveredSlot === idx ? ' active' : ''}${locked ? ' locked' : ''}${isUnlockPreview ? ' is-unlocking-preview' : ''}`}
            style={geometry}
            aria-label={isUnlockPreview
              ? `${slotLabels[cardSlots[idx]]}: avautuu onnistuneessa yhdistämisessä`
              : item
                ? `${item.slotLabel}: ${item.label}`
                : `${slotLabels[cardSlots[idx]]}: ${locked ? `vaatii ${tiers[slotRequirements[cardSlots[idx]]].label}` : 'tyhjä'}`}
            onPointerEnter={() => {
              setHoveredSlot(idx)
            }}
            onPointerLeave={() => setHoveredSlot((cur) => (cur === idx ? null : cur))}
            onFocus={() => {
              setHoveredSlot(idx)
            }}
            onBlur={() => setHoveredSlot((cur) => (cur === idx ? null : cur))}
          />
        )
      })}
    </div>
  }
  return (
    <div
      className={`card-stage${SHOW_BACK_EQUIP_STACK && attached.length > 0 ? ' has-stack' : ''}${activeStackItem ? ' stack-peeking' : ''}`}
      ref={target}
      onPointerMove={tilt}
      onPointerCancel={rest}
      onPointerLeave={() => {
        rest()
        setHoveredSlot(null)
      }}
      onPointerUp={(e) => { if (e.pointerType === 'touch') rest() }}
    >
      {/* Attached Equipment & Weapon Cards: normal full-size 1:1 cards behind HeroCard — click to cycle through & peek each card! */}
      {SHOW_BACK_EQUIP_STACK && attached.length > 0 && (
        <div
          className="card-stack-behind"
          aria-label={`Kiinnitetyt kortit (${attached.length}) — klikkaa selataksesi`}
        >
          {attached.map((item, idx) => {
            const isSelected = activeStackIdx === idx
            return (
              <button
                key={item.id}
                type="button"
                className={`collectible stack-slice${isSelected ? ' active' : ''}`}
                data-grade={item.grade}
                style={{
                  '--slice-i': idx,
                  '--element': item.color,
                  '--slice-col': item.color,
                  '--stock': stockBackground(item.grade, 0, item.tierLabel.toLowerCase()),
                } as CSSProperties}
                title={`Klikkaa nähdäksesi kiinnitetyt kortit (${idx + 1}/${attached.length})`}
                aria-label={`${item.label} (${item.slotLabel}) — klikkaa seuraavaan`}
                onClick={(e) => {
                  e.stopPropagation()
                  cycleBackStack(idx)
                }}
              >
                <span className="card-type">
                  {item.slotLabel} <span>{item.elementLabel}</span>
                </span>
                <strong className="item-name">{item.label}</strong>
                <span className="item-art">
                  <img src={equipmentArt(item.image, item.id)} alt="" draggable={false} />
                </span>
                <span className="item-stats">
                  <span>Hyökk. +{item.attack}</span>
                  <span>Suoja +{item.shield}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Single-Card Tooltip shown when hovering one of the 6 top-right squares — renders the REAL collectible EquipmentCardFace! */}
      {(activePreviewItem || hoveredSlot !== null) && (() => {
        const realEquipItem = activePreviewItem ? allConsumables.find((c) => c.id === activePreviewItem.id) ?? null : null
        return (
        <div className="single-slot-popover" role="tooltip">
          {realEquipItem && activePreviewItem ? (
            <div className="collectible item-card single-real-equip-card" {...equipmentCardPrint(realEquipItem)}>
              <EquipmentCardFace item={realEquipItem} state={activePreviewItem.slotLabel} awakenedStats={activePreviewItem.awakenedStats} />
            </div>
          ) : activePreviewItem ? (
            <div
              className="single-card-preview"
              data-grade={activePreviewItem.grade}
              style={{
                '--slice-col': activePreviewItem.color,
                '--stock': stockBackground(activePreviewItem.grade, 0, activePreviewItem.tierLabel.toLowerCase()),
              } as CSSProperties}
            >
              <div className="scp-top">
                <span>{activePreviewItem.slotLabel}</span>
                <em style={{ color: activePreviewItem.color }}>{activePreviewItem.tierLabel}</em>
              </div>
              <strong className="scp-name">{activePreviewItem.label}</strong>
              <div className="scp-art">
                <img src={equipmentArt(activePreviewItem.image, activePreviewItem.id)} alt="" />
              </div>
              <div className="scp-stats">{activePreviewItem.summary}</div>
              {activePreviewItem.lore && <p className="scp-lore">{activePreviewItem.lore}</p>}
            </div>
          ) : hoveredSlot !== null && deltas?.unlockingSlotIndex === hoveredSlot ? (
            <div className="single-slot-empty">
              <strong>🔓 {hoveredSlotType && slotLabels[hoveredSlotType]} · Avautuu!</strong>
              <span>Tämä varustepaikka avautuu, kun yhdistäminen onnistuu.</span>
            </div>
          ) : hoveredSlotLocked ? (
            <div className="single-slot-empty locked">
              <strong>{hoveredSlotType && slotLabels[hoveredSlotType]} · Lukittu</strong>
              <span>{hoveredSlotType && `Vaatii ${tiers[slotRequirements[hoveredSlotType]].label}-hahmon tai päivityksen.`}</span>
            </div>
          ) : (
            <div className="single-slot-empty">
              <strong>{hoveredSlotType && slotLabels[hoveredSlotType]} · Tyhjä</strong>
              <span>
                {hoveredSlot === 0
                  ? 'Ei asekorttia — hahmo käyttää peruslyöntiä.'
                  : 'Kiinnitä varustekortti varastosta.'}
              </span>
            </div>
          )}
        </div>
        )
      })()}

      <div className="hero-face-3d" data-worn={!isBroken && curlWear > 0.04 ? '1' : undefined} style={{ '--wear': curlWear.toFixed(3) } as CSSProperties}>
        {isBroken && card.condition.repairingRounds === 0 ? (
          <div className="hero-face torn-hero-face">
            <WornHeroFace torn card={card} wear={scratchWear} curlWear={curlWear} wearSeed={wearSeed} deltas={deltas} showBack={showBack} tiltRef={motion} />
            {slotHotspots('torn')}
          </div>
        ) : curlWear > 0.04 ? (
          <div className="hero-face worn-3d-face" data-grade={card.grade} data-worn="1">
            <Suspense fallback={<div className="curled-3d-fallback" />}>
              <CurledCardCanvas
                card={card}
                deltas={deltas}
                scratchWear={scratchWear}
                curlWear={curlWear}
                wearSeed={wearSeed}
                showBack={showBack}
                tiltRef={motion}
                hotspots={curledHotspots}
              />
            </Suspense>
            {slotHotspots('curled')}
            {fusion > 0 && <span key={fusion} className="fusion-burst" aria-hidden="true" />}
            {card.condition.repairingRounds > 0 && (
              <div className="card-repair-overlay" aria-label={`Kortti korjaamolla, ${card.condition.repairingRounds} kierrosta jäljellä`}>
                <span className="repair-scan-beam" aria-hidden="true" />
                <span className="repair-sparks" aria-hidden="true" />
                <div className="repair-badge-center">
                  <span className="repair-wrench-icon" aria-hidden="true">🔧</span>
                  <strong>KORJAAMOLLA</strong>
                  <span>{card.condition.repairingRounds} kierrosta jäljellä</span>
                </div>
              </div>
            )}
          </div>
        ) : (
        <div
          className={`hero-face${showBack ? ' showing-back' : ''}`}
          data-grade={card.grade}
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
                {fixedHero(card.name) ? <SeriesArt name={card.name} src={card.art.portrait}/> : <>
                <img className="printed-background" src={artPath + '/bg-' + card.background + '.png'} alt="" style={placement(landscapeWindow, imageWindow)} />
                <img className="printed-layer body-layer" alt="" draggable={false}
                  src={card.art.portrait} style={placement(portraitRectFor(card.name), imageWindow)} />
                </>}
              </div>
              <canvas className="printed-frame" ref={panel} width={faceSize.width} height={faceSize.height} aria-hidden="true" />
              <canvas className="printed-wear" ref={wearPanel} width={faceSize.width} height={faceSize.height} aria-hidden="true" />
              {slotHotspots('flat')}
            </>
          )}
          {card.grade === 'legendary' && !showBack && !isBroken && <LegendaryFoil />}
          <div className="readable-card"><h2>{card.name}</h2><p>{finishes[card.grade].label} · {card.stats.role} · {card.element.label}</p>
            <p>{card.condition.hp}/{card.condition.maximum} HP · {card.condition.infinite ? 'Ikuinen' : `${card.condition.uses}/${card.condition.maxUses} käyttöä`}</p>
            <p>Hyökkäys {card.stats.attack}, suoja {card.stats.shield}, nopeus {card.stats.speed}, kriittinen {card.stats.guaranteedCritical ? 100 : card.stats.critical} %, väistö {card.stats.dodge} %, parannus {card.stats.heal}.</p>
            {card.hasUltimate && <p>Ultimate: {card.ultimateName} · {card.ultimateSummary}.</p>}
            {card.heroPerks?.length ? <p>{card.heroPerks.join(' · ')}</p> : null}
            <p>{card.lore}</p></div>
          {fusion > 0 && <span key={fusion} className="fusion-burst" aria-hidden="true" />}
          {card.condition.repairingRounds > 0 && (
            <div className="card-repair-overlay" aria-label={`Kortti korjaamolla, ${card.condition.repairingRounds} kierrosta jäljellä`}>
              <span className="repair-scan-beam" aria-hidden="true" />
              <span className="repair-sparks" aria-hidden="true" />
              <div className="repair-badge-center">
                <span className="repair-wrench-icon" aria-hidden="true">🔧</span>
                <strong>KORJAAMOLLA</strong>
                <span>{card.condition.repairingRounds} kierrosta jäljellä</span>
              </div>
            </div>
          )}
        </div>
        )}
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

/**
 * Full authentic HeroCard rendered at compact inventory card size (512x720 canvas with ALL text,
 * stats, ultimate, lore, durability & the 6 top-right equipped equipment squares) + identical 3D
 * pointer tilt & holo reflection movement as weapon/equipment ItemCards!
 */
export function MiniHeroCard({
  card,
  active,
  disabled,
  onSelect,
  illustration,
  showSlotHotspots = false,
}: {
  card: Card
  active: boolean
  disabled: boolean
  onSelect?: () => void
  illustration?: string
  showSlotHotspots?: boolean
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLCanvasElement>(null)
  const wearRef = useRef<HTMLCanvasElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const lastAngle = useRef(0)
  const motion = useRef({ x: 0, y: 0, frame: 0 })
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null)
  const { scratchWear, curlWear, isBroken } = cardWearLevels(card.condition)
  const wearSeed = cardWearSeed(card.wearId)
  const wornPrint = card.condition.repairingRounds === 0 && (isBroken || curlWear > .04)
  const resolvedSlotCards: (AttachedCardItem | null)[] = card.attachedSlots ?? [null, null, null, null, null, null]
  const activePreviewItem = hoveredSlot !== null ? resolvedSlotCards[hoveredSlot] ?? null : null
  const hoveredSlotType = hoveredSlot === null ? null : cardSlots[hoveredSlot]
  const hoveredSlotLocked = hoveredSlot !== null && hoveredSlot > (card.maxGearSlots ?? 5)

  useEffect(() => () => cancelAnimationFrame(motion.current.frame), [])

  useLayoutEffect(() => {
    const ctx = panelRef.current?.getContext('2d')
    if (ctx) paintFace(ctx, card, lastAngle.current, scratchWear, undefined, wearSeed)
    const wctx = wearRef.current?.getContext('2d')
    if (wctx) paintWearOverlay(wctx, scratchWear, wearSeed, true, lastAngle.current, true)
  }, [card, scratchWear, wearSeed])

  function paintTilt(dx: number, dy: number) {
    motion.current.x = dx
    motion.current.y = dy
    const targets: (HTMLElement | null)[] = [wrapRef.current, btnRef.current]
    if (!targets[0] && !targets[1]) return
    for (const el of targets) {
      if (!el) continue
      el.style.setProperty('--tilt-x', `${-dy * 15}deg`)
      el.style.setProperty('--tilt-y', `${dx * 20}deg`)
      el.style.setProperty('--pan-x', `${dx * 10}px`)
      el.style.setProperty('--pan-y', `${dy * 8}px`)
      if (card.grade === 'legendary') {
        el.style.setProperty('--card-light-x', `${43 + dx * 84}%`)
        el.style.setProperty('--card-light-y', `${36 + dy * 62}%`)
      }
    }
    const nextAngle = Math.round((dx * 1.4 - dy * 0.6) * 12) / 12
    if (lastAngle.current !== nextAngle) {
      lastAngle.current = nextAngle
      if (card.grade === 'unique' || card.tierId === 'epic') {
        const ctx = panelRef.current?.getContext('2d')
        if (ctx) paintFace(ctx, card, nextAngle, scratchWear, undefined, wearSeed)
      }
      if (scratchWear > 0.04) {
        const wctx = wearRef.current?.getContext('2d')
        if (wctx) paintWearOverlay(wctx, scratchWear, wearSeed, true, nextAngle, true)
      }
    }
  }

  function handleMove(event: PointerEvent<HTMLElement>) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    cancelAnimationFrame(motion.current.frame)
    const rect = event.currentTarget.getBoundingClientRect()
    paintTilt((event.clientX - rect.left) / rect.width - 0.5, (event.clientY - rect.top) / rect.height - 0.5)
  }

  function handleLeave() {
    setHoveredSlot(null)
    const m = motion.current
    cancelAnimationFrame(m.frame)
    const { x, y } = m
    const start = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function step(now: number) {
      const t = reduced ? 1 : Math.min(1, (now - start) / 480)
      const w = (1 - t) ** 3
      paintTilt(x * w, y * w)
      if (t < 1) m.frame = requestAnimationFrame(step)
    }
    m.frame = requestAnimationFrame(step)
  }

  const realEquipItem = activePreviewItem ? allConsumables.find((c) => c.id === activePreviewItem.id) ?? null : null

  return (
    <div
      ref={wrapRef}
      className={`item-card-wrap${showSlotHotspots ? ' has-mini-hotspots' : ''}`}
      onPointerMove={showSlotHotspots ? handleMove : undefined}
      onPointerLeave={showSlotHotspots ? handleLeave : undefined}
    >
      <button
        ref={btnRef}
        type="button"
        className={`mini-hero-full-btn${active ? ' active-hero-mini' : ''}${isBroken ? ' is-broken' : ''}`}
        data-grade={card.grade}
        disabled={disabled}
        aria-pressed={active}
        title={`${card.name} · ${card.tierLabel}${active ? ' (Käytössä)' : disabled ? '' : ' - klikkaa valitaksesi'}`}
        aria-label={`${card.name} · ${card.tierLabel}${isBroken ? card.condition.hp === 0 ? ' · Kaatunut' : ' · Hajonnut' : ''}`}
        onPointerMove={!showSlotHotspots ? handleMove : undefined}
        onPointerLeave={!showSlotHotspots ? handleLeave : undefined}
        onBlur={handleLeave}
        onClick={onSelect}
      >
        <div className="mini-hero-full-face">
          {wornPrint ? <WornHeroFace compact torn={isBroken} card={card} wear={scratchWear} curlWear={curlWear} wearSeed={wearSeed} /> : <>
          <div className="art-aperture" style={placement(imageWindow)}>
            {fixedHero(card.name) ? <SeriesArt name={card.name} src={card.art.portrait}/> : illustration
              ? <img className="printed-illustration" src={illustration} alt="" draggable={false} loading="lazy" />
              : <>
                <img className="printed-background" src={`${artPath}/bg-${card.background}.png`} alt="" style={placement(landscapeWindow, imageWindow)} />
                <img className="printed-layer body-layer" alt="" draggable={false} src={card.art.portrait} style={placement(portraitRectFor(card.name), imageWindow)} />
              </>}
          </div>
          <canvas className="printed-frame" ref={panelRef} width={faceSize.width} height={faceSize.height} aria-hidden="true" />
          <canvas className="printed-wear" ref={wearRef} width={faceSize.width} height={faceSize.height} aria-hidden="true" />
          {card.grade === 'legendary' && !isBroken && <LegendaryFoil />}
          {card.condition.repairingRounds > 0 && (
            <div className="card-repair-overlay mini" aria-hidden="true">
              <span className="repair-scan-beam" />
              <div className="repair-badge-mini">
                <span className="repair-wrench-icon">🔧</span>
                <b>{card.condition.repairingRounds}k</b>
              </div>
            </div>
          )}
          </>}
        </div>
        {active && <span className="mini-hero-active-pill">Käytössä</span>}
      </button>

      {showSlotHotspots && (
        <div className="slot-square-hotspots mini-slot-hotspots" aria-label="Kiinnitetyt varustepaikat">
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const locked = idx > (card.maxGearSlots ?? 5)
            const item = resolvedSlotCards[idx] ?? null
            const { x, y, size } = cardSlotRect(idx)
            const geometry = placement({ x, y, width: size, height: size })
            return (
              <span
                key={idx}
                className={`slot-hotspot${hoveredSlot === idx ? ' active' : ''}${locked ? ' locked' : ''}`}
                style={geometry}
                aria-label={item
                  ? `${item.slotLabel}: ${item.label}`
                  : `${slotLabels[cardSlots[idx]]}: ${locked ? `vaatii ${tiers[slotRequirements[cardSlots[idx]]].label}` : 'tyhjä'}`}
                onPointerEnter={() => setHoveredSlot(idx)}
                onPointerLeave={() => setHoveredSlot((cur) => (cur === idx ? null : cur))}
              />
            )
          })}
        </div>
      )}

      {showSlotHotspots && hoveredSlot !== null && (
        <div className="single-slot-popover mini-slot-popover" role="tooltip">
          {realEquipItem && activePreviewItem ? (
            <div className="collectible item-card single-real-equip-card" {...equipmentCardPrint(realEquipItem)}>
              <EquipmentCardFace item={realEquipItem} state={activePreviewItem.slotLabel} awakenedStats={activePreviewItem.awakenedStats} />
            </div>
          ) : activePreviewItem ? (
            <div
              className="single-card-preview"
              data-grade={activePreviewItem.grade}
              style={{
                '--slice-col': activePreviewItem.color,
                '--stock': stockBackground(activePreviewItem.grade, 0, activePreviewItem.tierLabel.toLowerCase()),
              } as CSSProperties}
            >
              <div className="scp-top">
                <span>{activePreviewItem.slotLabel}</span>
                <em style={{ color: activePreviewItem.color }}>{activePreviewItem.tierLabel}</em>
              </div>
              <strong className="scp-name">{activePreviewItem.label}</strong>
              <div className="scp-art">
                <img src={equipmentArt(activePreviewItem.image, activePreviewItem.id)} alt="" />
              </div>
              <div className="scp-stats">{activePreviewItem.summary}</div>
              {activePreviewItem.lore && <p className="scp-lore">{activePreviewItem.lore}</p>}
            </div>
          ) : hoveredSlotLocked ? (
            <div className="single-slot-empty locked">
              <strong>{hoveredSlotType && slotLabels[hoveredSlotType]} · Lukittu</strong>
              <span>{hoveredSlotType && `Vaatii ${tiers[slotRequirements[hoveredSlotType]].label}-hahmon tai päivityksen.`}</span>
            </div>
          ) : (
            <div className="single-slot-empty">
              <strong>{hoveredSlotType && slotLabels[hoveredSlotType]} · Tyhjä</strong>
              <span>
                {hoveredSlot === 0
                  ? 'Ei asekorttia kiinnitettynä.'
                  : 'Ei varustekorttia kiinnitettynä.'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
