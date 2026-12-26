import { reconcileHudOrder } from './raidHudOrder.mjs'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { artPath, type BossKind, type Card } from '../cards/card'
import {
  faceSize,
  imageWindow,
  landscapeWindow,
  paintFace,
  portraitRectFor,
} from '../cards/face'
import { cardTearSeed } from '../cards/cardTear'
import { cardWearLevels, cardWearSeed, paintWearOverlay } from '../cards/wear'
import { LegendaryFoil } from '../viewer/LegendaryFoil'
import { paintPrintedArtwork } from '../viewer/printedArtwork'
import {
  BOSS_INTRO_DURATION_MS,
  bossBgImageUrl,
  buildTornBossCardSheet,
  cardRectPlacement,
  getBossCardSpec,
  matchActiveBossSkillIndex,
  paintBossCardFace,
  paintProgressiveCardTear,
} from './bossCardData'
import type { HudAnchor, OverlayDeckDirection, OverlayDeckLayout } from './devRenderSettings'
import { paintBossFloorGauge, raidBossPlateSize } from './raidGaugePaint'
import { SeriesArt } from '../viewer/SeriesArt'
import { fixedHero } from '../cards/usvavala.mjs'
import type { TableCardSlot } from './RaidScene'
import { paintCardBack } from './textures'
import './RaidOverlayHud.css'

export type { HudAnchor, OverlayDeckDirection, OverlayDeckLayout }

export type RaidOverlayHudConfig = {
  // 2D Overlay Boss HP Bar (reuses exact tabletop `paintBossFloorGauge`)
  bossBarEnabled: boolean
  bossBarAnchor: HudAnchor
  bossBarOffsetX: number
  bossBarOffsetY: number
  bossBarScale: number

  // 2.5D Playing Card Turn Deck
  deckEnabled: boolean
  deckLayout: OverlayDeckLayout
  deckDirection: OverlayDeckDirection
  deckOverlap: number // 0..82 (%)
  activeCardOnBossBar: boolean
  deckAnchor: HudAnchor
  deckOffsetX: number
  deckOffsetY: number
  deckScale: number
  deckFanAngle: number
  deckTestCycleCount: number

  // 2.5D Red Boss Playing Card Demo
  bossCardEnabled: boolean
  bossCardAnchor: HudAnchor
  bossCardOffsetX: number
  bossCardOffsetY: number
  bossCardScale: number
}

export type RaidOverlayHudProps = {
  bossId: BossKind
  bossName: string
  bossHp: number
  bossMaxHp: number
  bossResistances: string[]
  bossWeaknesses: string[]
  chestMode: boolean
  slots: TableCardSlot[]
  weatherDebuff?: 'sandstorm' | 'sunlight'
  activeBossSkill?: string
  activeBossSkillAt?: number
  bossIntroAt?: number
  config: RaidOverlayHudConfig
}

const reviewLayout = typeof location !== 'undefined' && new URLSearchParams(location.search).get('hud') === '1'
const CYCLE_DURATION_MS = 640
const HIT_FLASH_MS = 550
const MAX_VISIBLE_FAN_BACKS = 7
const MAX_VISIBLE_ROW_CARDS = 6

const BOSS_GLOW_COLOR: Partial<Record<BossKind, string>> = {
  warden: 'rgba(72, 247, 200, 0.36)',
  spider: 'rgba(255, 94, 166, 0.38)',
  ember: 'rgba(255, 130, 40, 0.42)',
  angler: 'rgba(58, 234, 255, 0.38)',
  kalma: 'rgba(157, 201, 158, 0.34)',
  'iki-turso': 'rgba(74, 219, 232, 0.4)',
  wasp: 'rgba(255, 212, 56, 0.38)',
  kitt: 'rgba(255, 100, 184, 0.4)',
  sandworm: 'rgba(232, 139, 58, 0.38)',
  gunslinger: 'rgba(230, 140, 50, 0.38)',
  lilith: 'rgba(217, 40, 30, 0.44)',
  godzilla: 'rgba(56, 216, 255, 0.42)',
  muumipappa: 'rgba(92, 180, 242, 0.36)',
  'wow-player': 'rgba(77, 240, 56, 0.38)',
  jackpot: 'rgba(255, 216, 92, 0.42)',
  mimic: 'rgba(255, 42, 90, 0.42)',
  minotaur: 'rgba(220, 152, 75, 0.38)',
}

const EMBER_SEEDS = [
  { left: '14%', delay: '0s', drift: '8px' },
  { left: '29%', delay: '0.28s', drift: '-10px' },
  { left: '46%', delay: '0.56s', drift: '12px' },
  { left: '63%', delay: '0.18s', drift: '-8px' },
  { left: '78%', delay: '0.72s', drift: '10px' },
  { left: '89%', delay: '0.44s', drift: '-12px' },
] as const

const IMAGE_APERTURE_STYLE = cardRectPlacement(imageWindow)
const LANDSCAPE_BG_STYLE = cardRectPlacement(landscapeWindow, imageWindow)

function normalizeHudOffset(value: number): number {
  if (!Number.isFinite(value)) return 0
  // Legacy AdminOverlayControls stored HUD offsets in -400..400 px (mapped at 0.28px / 560px = 1/20 vw).
  const pct = Math.abs(value) > 55 ? value / 20 : value
  return Math.max(-90, Math.min(90, Math.round(pct * 10) / 10))
}

function anchorStyle(
  anchor: HudAnchor,
  offsetX: number,
  offsetY: number,
  scale: number,
): CSSProperties {
  const ox = normalizeHudOffset(offsetX)
  const oy = normalizeHudOffset(offsetY)
  const sc = Number.isFinite(scale) ? Math.max(0.25, scale) : 1

  switch (anchor) {
    case 'bottom-center':
      return {
        bottom: 18,
        left: '50%',
        transformOrigin: 'center bottom',
        transform: `translate(calc(-50% + ${ox}vw), ${oy}vh) scale(${sc})`,
      }
    case 'top-center':
      return {
        top: 18,
        left: '50%',
        transformOrigin: 'center top',
        transform: `translate(calc(-50% + ${ox}vw), ${oy}vh) scale(${sc})`,
      }
    case 'top-left':
      return {
        top: 18,
        left: 20,
        transformOrigin: 'left top',
        transform: `translate(${ox}vw, ${oy}vh) scale(${sc})`,
      }
    case 'top-right':
      return {
        top: 18,
        right: 20,
        transformOrigin: 'right top',
        transform: `translate(${ox}vw, ${oy}vh) scale(${sc})`,
      }
    case 'bottom-left':
      return {
        bottom: 18,
        left: 20,
        transformOrigin: 'left bottom',
        transform: `translate(${ox}vw, ${oy}vh) scale(${sc})`,
      }
    case 'bottom-right':
      return {
        bottom: 18,
        right: 20,
        transformOrigin: 'right bottom',
        transform: `translate(${ox}vw, ${oy}vh) scale(${sc})`,
      }
  }
}

function computeFanMetrics(
  depth: number,
  visibleCount: number,
  fanAngleDeg: number,
  overlapPct: number,
  direction: OverlayDeckDirection,
) {
  const clampedFan = Math.max(0, Math.min(30, Number.isFinite(fanAngleDeg) ? fanAngleDeg : 14))
  const tightness = 1 - Math.max(0, Math.min(82, overlapPct)) / 105 // higher overlap -> tighter fan spacing
  const perCardDeg =
    visibleCount > 0
      ? Math.min(clampedFan / visibleCount, Math.max(4.5, clampedFan * 0.42))
      : 0
  // If next card comes from the right, trailing cards fan behind to the left; if from left, fan behind to the right.
  const dirSign = direction === 'left' ? 1 : -1
  const rot = dirSign * depth * perCardDeg
  const tx = dirSign * depth * (5.5 + perCardDeg * 1.15) * (0.45 + tightness)
  const ty = depth * (1.8 + perCardDeg * 0.22)
  const cardScale = Math.max(0.84, 1 - depth * 0.018)
  return { tx, ty, rot, cardScale }
}

/**
 * Draws a luminous glowing highlight directly onto the 512×720 hero card canvas over the
 * currently used attack/stat or Ultimate line so the player's move glows right on the card!
 */
function paintHeroActiveActionGlow(
  ctx: CanvasRenderingContext2D,
  card: Card,
  mode: 'attack' | 'ultimate',
) {
  ctx.save()
  if (mode === 'ultimate' && card.hasUltimate && card.ultimateName) {
    const grad = ctx.createLinearGradient(26, 526, 486, 562)
    grad.addColorStop(0, 'rgba(255, 206, 68, 0.38)')
    grad.addColorStop(0.5, 'rgba(255, 245, 160, 0.42)')
    grad.addColorStop(1, 'rgba(188, 120, 255, 0.36)')
    ctx.beginPath()
    ctx.roundRect(26, 527, 460, 30, 7)
    ctx.fillStyle = grad
    ctx.shadowColor = '#ffd24c'
    ctx.shadowBlur = 18
    ctx.fill()
    ctx.lineWidth = 1.8
    ctx.strokeStyle = '#fff0a4'
    ctx.stroke()

    ctx.font = 'bold 17.5px Georgia'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#fffce0'
    ctx.shadowColor = '#ffbe38'
    ctx.shadowBlur = 14
    const ultTitle = '✦ ' + card.ultimateName
    ctx.fillText(ultTitle, 33, 546, 220)
  } else {
    // Highlight the Role/Element action header + HYÖKK. stat column when executing a normal attack
    const grad = ctx.createLinearGradient(24, 464, 134, 518)
    grad.addColorStop(0, 'rgba(255, 198, 66, 0.36)')
    grad.addColorStop(1, 'rgba(255, 124, 44, 0.32)')
    ctx.beginPath()
    ctx.roundRect(25, 464, 102, 54, 7)
    ctx.fillStyle = grad
    ctx.shadowColor = '#ffbe44'
    ctx.shadowBlur = 16
    ctx.fill()
    ctx.lineWidth = 1.6
    ctx.strokeStyle = '#ffe994'
    ctx.stroke()

    ctx.font = 'bold 16px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#fff5cc'
    ctx.shadowColor = '#ffaa32'
    ctx.shadowBlur = 10
    ctx.fillText('HYÖKK.', 33, 483)
    ctx.font = 'bold 29px Georgia'
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = '#ffd55c'
    ctx.shadowBlur = 14
    ctx.fillText(String(card.stats.attack), 33, 511)
  }
  ctx.restore()
}

function RealCardBack25D({
  card,
  fallen,
}: {
  card: Card
  fallen: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wearSeed = cardWearSeed(card.wearId)
  const { scratchWear } = cardWearLevels(card.condition)

  useLayoutEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) paintCardBack(ctx, card, scratchWear, wearSeed, () => {
      const retry = canvasRef.current?.getContext('2d')
      if (retry) paintCardBack(retry, card, scratchWear, wearSeed)
    })
  }, [card, scratchWear, wearSeed])

  return (
    <div className={`raid-real-back-face${fallen ? ' is-fallen' : ''}`}>
      <canvas
        ref={canvasRef}
        className="raid-real-canvas"
        width={faceSize.width}
        height={faceSize.height}
        aria-hidden="true"
      />
    </div>
  )
}

const TEAR_ANIM_DURATION_MS = 1950

/**
 * Animated slow progressive tear for a fallen hero card: builds the offscreen 512×720 card sheet
 * and tears it smoothly from top center down the jagged seam with bending flaps over ~1.95s!
 */
function AnimatedTornHeroCanvas({
  card,
  wear,
  wearSeed,
}: {
  card: Card
  wear: number
  wearSeed: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let active = true
    let rafId = 0
    const { width, height } = faceSize
    const sheet = document.createElement('canvas')
    sheet.width = width
    sheet.height = height
    const face = document.createElement('canvas')
    face.width = width
    face.height = height
    const print = sheet.getContext('2d')
    const frame = face.getContext('2d')
    if (!print || !frame) return

    const seed = cardTearSeed(card.name)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const startAt = performance.now()
    let sheetReady = false

    const rebuildSheet = () => {
      if (!active) return
      print.clearRect(0, 0, width, height)
      paintPrintedArtwork(print, card, rebuildSheet, { x: 0, y: 0 })
      paintFace(frame, card, 0, wear, undefined, wearSeed)
      print.drawImage(face, 0, 0)
      paintWearOverlay(print, wear, wearSeed, false, 0, true, true)
      sheetReady = true
      const out = canvasRef.current?.getContext('2d')
      if (out) {
        const p = reduced ? 1 : Math.min(1, (performance.now() - startAt) / TEAR_ANIM_DURATION_MS)
        paintProgressiveCardTear(out, sheet, seed, p)
      }
    }

    rebuildSheet()

    const tick = (now: number) => {
      if (!active) return
      const p = reduced ? 1 : Math.min(1, (now - startAt) / TEAR_ANIM_DURATION_MS)
      const out = canvasRef.current?.getContext('2d')
      if (out && sheetReady) {
        paintProgressiveCardTear(out, sheet, seed, p)
      }
      if (p < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }
    if (!reduced) {
      rafId = requestAnimationFrame(tick)
    }

    return () => {
      active = false
      cancelAnimationFrame(rafId)
    }
  }, [card, wear, wearSeed])

  return (
    <canvas
      ref={canvasRef}
      className="raid-torn-boss-canvas"
      width={faceSize.width}
      height={faceSize.height}
      aria-label={`${card.name} · Kaatunut`}
    />
  )
}

/**
 * Clean, authentic Real 2.5D Pirstale Hero Playing Card (no extra pill badges or numbers!).
 * - When `slot.fallen`, smoothly tears down the middle with bending flaps!
 * - When acting/charging an attack or Ultimate, glows that skill/attack text directly on the card.
 */
function RealHeroCard25D({
  slot,
  weatherDebuff,
  isHitRecent = false,
  hitPulseKey = 0,
  isOutgoing = false,
  isHeroActing = false,
  compact = false,
  tiltPhase = 0,
}: {
  slot: TableCardSlot
  weatherDebuff?: 'sandstorm' | 'sunlight'
  isHitRecent?: boolean
  hitPulseKey?: number
  isOutgoing?: boolean
  isHeroActing?: boolean
  compact?: boolean
  tiltPhase?: number
}) {
  const frameRef = useRef<HTMLCanvasElement>(null)
  const wearRef = useRef<HTMLCanvasElement>(null)

  const liveHp = Math.max(0, Math.round(slot.hp))
  const liveMaxHp = Math.max(1, Math.round(slot.maxHp))
  const shieldHp = Math.max(0, Math.round(slot.shieldHp ?? 0))

  const liveCard = useMemo<Card>(
    () => ({
      ...slot.card,
      condition: {
        ...slot.card.condition,
        hp: slot.fallen ? 0 : liveHp,
        maximum: liveMaxHp,
      },
    }),
    [slot.card, slot.fallen, liveHp, liveMaxHp],
  )

  const { scratchWear, isBroken } = cardWearLevels(liveCard.condition)
  const wearSeed = cardWearSeed(liveCard.wearId)
  const portraitPlacement = useMemo(
    () => cardRectPlacement(portraitRectFor(liveCard.name), imageWindow),
    [liveCard.name],
  )

  const isChargingUlt = Boolean(slot.charging && !slot.fallen && (slot.chargingSkillName || liveCard.hasUltimate))
  const activeMode: 'ultimate' | 'attack' | null =
    slot.fallen
      ? null
      : isChargingUlt
        ? 'ultimate'
        : isHeroActing || slot.activeTurn
          ? 'attack'
          : null

  useLayoutEffect(() => {
    if (slot.fallen) return
    const ctx = frameRef.current?.getContext('2d')
    const print = (angle:number) => {
      if (!ctx) return
      paintFace(ctx, liveCard, angle, scratchWear, undefined, wearSeed)
      if (activeMode) paintHeroActiveActionGlow(ctx, liveCard, activeMode)
    }
    print(.18)
    const wctx = wearRef.current?.getContext('2d')
    if (wctx) {
      wctx.clearRect(0, 0, faceSize.width, faceSize.height)
      if (scratchWear > 0.04) {
        paintWearOverlay(wctx, scratchWear, wearSeed, true, 0.18, true)
      }
    }
    // Only the large active card needs moving foil. Keep the queue cheap and still.
    if (compact || isOutgoing || !fixedHero(liveCard.name) ||
        (liveCard.grade !== 'unique' && liveCard.tierId !== 'epic')) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let last = 2
    const timer = window.setInterval(() => {
      const step = motion.matches ? 2 : Math.round(9 * Math.sin(performance.now() * .0012 + tiltPhase))
      if (step === last) return
      last = step
      print(step / 12)
    }, 90)
    return () => clearInterval(timer)
  }, [liveCard, scratchWear, wearSeed, slot.fallen, activeMode, compact, isOutgoing, tiltPhase])

  const denom = Math.max(1, liveMaxHp, liveHp + shieldHp)
  const hpPct = Math.max(0, Math.min(100, (liveHp / denom) * 100))
  const shieldPct = Math.max(0, Math.min(100 - hpPct, (shieldHp / denom) * 100))
  const hpRatio = liveHp / liveMaxHp
  const hpTone = hpRatio <= 0.3 ? 'low' : hpRatio <= 0.6 ? 'mid' : ''

  const ultPct = Math.max(0, Math.min(100, Math.round(slot.ult ?? 0)))
  const ultReady = liveCard.hasUltimate && ultPct >= 100

  const statusChips: { key: string; icon: string; cls: string }[] = []
  if (slot.burning) statusChips.push({ key: 'burning', icon: '🔥', cls: 'st-burning' })
  if (slot.frozen) statusChips.push({ key: 'frozen', icon: '❄', cls: 'st-frozen' })
  if (slot.stunned) statusChips.push({ key: 'stunned', icon: '★', cls: 'st-stunned' })
  if (slot.webbed) statusChips.push({ key: 'webbed', icon: '🕸', cls: 'st-webbed' })
  if (slot.poisoned) statusChips.push({ key: 'poisoned', icon: '☠', cls: 'st-poisoned' })
  if (slot.feared) statusChips.push({ key: 'feared', icon: '👁', cls: 'st-feared' })
  if (weatherDebuff === 'sandstorm') statusChips.push({ key: 'sandstorm', icon: '🌪', cls: 'st-sandstorm' })
  else if (weatherDebuff === 'sunlight') statusChips.push({ key: 'sunlight', icon: '☀️', cls: 'st-sunlight' })

  const activeBuffs: { key: string; icon: string; color: string }[] = []
  if (slot.buffs?.shield || slot.guarded) activeBuffs.push({ key: 'shield', icon: '🛡', color: '#54ccff' })
  if (slot.buffs?.atk) activeBuffs.push({ key: 'atk', icon: '⚔', color: '#ff9d42' })
  if (slot.buffs?.crit) activeBuffs.push({ key: 'crit', icon: '🎯', color: '#ffd95e' })
  if (slot.buffs?.doubleAtk) activeBuffs.push({ key: 'doubleAtk', icon: '⚡', color: '#d482ff' })
  if (slot.buffs?.loot) activeBuffs.push({ key: 'loot', icon: '🍀', color: '#5ee88d' })

  const cardClasses = [
    'raid-card25d',
    compact ? 'is-compact' : '',
    activeMode ? 'is-active-turn' : '',
    slot.charging && !slot.fallen ? 'is-charging' : '',
    slot.burning ? 'is-burning' : '',
    slot.frozen ? 'is-frozen' : '',
    slot.stunned ? 'is-stunned' : '',
    slot.poisoned ? 'is-poisoned' : '',
    slot.fallen ? 'is-fallen is-torn' : '',
    isHitRecent && !isOutgoing ? 'is-hit' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const cardVars = {
    '--card-accent': liveCard.tint || '#d9ab54',
    '--tilt-delay': `${(-tiltPhase * 1.15).toFixed(2)}s`,
  } as CSSProperties

  return (
    <div
      className={cardClasses}
      data-seat={slot.id}
      aria-label={`${liveCard.player || 'Katsoja'} · ${liveCard.name} · ${liveHp}/${liveMaxHp} HP`}
      style={cardVars}
    >
      <div className="raid-card25d-tilt">
        {!slot.fallen && <div className="raid-card25d-edge" aria-hidden="true" />}
        {slot.fallen ? (
          <div className="raid-card25d-torn-wrap">
            <AnimatedTornHeroCanvas
              card={liveCard}
              wear={Math.max(0.85, scratchWear)}
              wearSeed={wearSeed}
            />
          </div>
        ) : (
          <div className="raid-card25d-face" data-grade={liveCard.grade}>
            <div className="raid-art-aperture" style={IMAGE_APERTURE_STYLE}>
              {fixedHero(liveCard.name) ? <SeriesArt name={liveCard.name} src={liveCard.art.portrait} drift={!compact && !isOutgoing}/> : <>
              <img
                className="raid-printed-bg"
                src={`${artPath}/bg-${liveCard.background}.png`}
                alt=""
                draggable={false}
                style={LANDSCAPE_BG_STYLE}
              />
              <img
                className="raid-printed-portrait"
                crossOrigin={liveCard.katkoUnit == null ? undefined : 'anonymous'}
                src={liveCard.art.portrait}
                alt={liveCard.name}
                draggable={false}
                style={portraitPlacement}
              />
              </>}
            </div>

            <canvas
              ref={frameRef}
              className="raid-real-canvas raid-printed-frame"
              width={faceSize.width}
              height={faceSize.height}
              aria-hidden="true"
            />
            <canvas
              ref={wearRef}
              className="raid-real-canvas raid-printed-wear"
              width={faceSize.width}
              height={faceSize.height}
              aria-hidden="true"
            />

            {liveCard.grade === 'legendary' && !isBroken && <LegendaryFoil />}

            {(statusChips.length > 0 || activeBuffs.length > 0) && (
              <div className="raid-real-status-dock">
                {statusChips.map((chip) => (
                  <span key={chip.key} className={`raid-status-chip ${chip.cls}`}>
                    {chip.icon}
                  </span>
                ))}
                {activeBuffs.map((buff) => (
                  <span
                    key={buff.key}
                    className="raid-buff-pip"
                    style={{ '--buff-color': buff.color } as CSSProperties}
                  >
                    {buff.icon}
                  </span>
                ))}
              </div>
            )}

            {weatherDebuff === 'sandstorm' && <div className="raid-fx-sandstorm" aria-hidden="true" />}
            {weatherDebuff === 'sunlight' && <div className="raid-fx-sunlight" aria-hidden="true" />}
            {slot.poisoned && <div className="raid-fx-poison" aria-hidden="true" />}
            {slot.feared && <div className="raid-fx-fear" aria-hidden="true" />}
            {slot.frozen && <div className="raid-fx-frost" aria-hidden="true" />}

            {slot.burning && (
              <div className="raid-fx-embers" aria-hidden="true">
                {EMBER_SEEDS.map((e, i) => (
                  <span
                    key={i}
                    className="raid-fx-ember"
                    style={
                      {
                        left: e.left,
                        animationDelay: e.delay,
                        '--ember-drift': e.drift,
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            {slot.stunned && (
              <div className="raid-fx-stun-stars" aria-hidden="true">
                <span className="raid-fx-star s1">★</span>
                <span className="raid-fx-star s2">★</span>
                <span className="raid-fx-star s3">★</span>
              </div>
            )}

            {slot.webbed && (
              <svg
                className="raid-fx-web"
                viewBox="0 0 200 282"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <g stroke="rgba(226, 236, 255, 0.78)" strokeWidth="1.2" fill="none">
                  <path d="M0 0 L84 18 M0 0 L68 58 M0 0 L38 82 M0 0 L14 92" />
                  <path d="M24 5 Q20 18 6 24 M46 10 Q38 34 12 46 M68 15 Q52 50 18 68" />
                  <path d="M200 0 L122 16 M200 0 L138 52 M200 0 L166 76 M200 0 L188 86" />
                  <path d="M176 5 Q180 18 194 24 M154 10 Q164 32 188 44 M136 14 Q150 46 182 64" />
                </g>
              </svg>
            )}

            {isHitRecent && !isOutgoing && (
              <div key={hitPulseKey} className="raid-fx-hit-flash" aria-hidden="true" />
            )}

            <div className="raid-real-live-strip">
              <div className={`raid-mini-hp-bar${shieldHp > 0 ? ' has-shield' : ''}`}>
                <div className="raid-card-hp-track">
                  {hpPct > 0 && (
                    <div
                      className={`raid-card-hp-fill${hpTone ? ` ${hpTone}` : ''}`}
                      style={{ width: `${hpPct}%` }}
                    />
                  )}
                  {shieldPct > 0 && (
                    <div className="raid-card-shield-fill" style={{ width: `${shieldPct}%` }} />
                  )}
                </div>
                {!compact && (
                  <span className="raid-mini-hp-text">
                    {liveHp}
                    {shieldHp > 0 ? `+${shieldHp}` : ''}/{liveMaxHp}
                  </span>
                )}
              </div>
              {!compact && (
                <div
                  className={`raid-mini-ult-bar${ultReady ? ' is-ready' : ''}${
                    !liveCard.hasUltimate && ultPct === 0 ? ' is-locked' : ''
                  }`}
                >
                  <div className="raid-card-ult-fill" style={{ width: `${ultPct}%` }} />
                  <span className="raid-mini-ult-text">
                    {ultReady ? '⚡ ULT' : `${ultPct}%`}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Slowly animated Torn-in-half Canvas for defeated Boss Card:
 * bends at the top center corner, rips progressively down the jagged seam with peeling flaps &
 * tiny fluttering paper fibers over ~1.95s, then settles into the two torn halves!
 */
function TornBossCardCanvas({
  spec,
  maxHp,
  resistances,
  weaknesses,
}: {
  spec: ReturnType<typeof getBossCardSpec>
  maxHp: number
  resistances: string[]
  weaknesses: string[]
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const resKey = resistances.join(',')
  const weakKey = weaknesses.join(',')

  useEffect(() => {
    let active = true
    let rafId = 0
    const bgImg = new Image()
    bgImg.crossOrigin = 'anonymous'
    bgImg.src = bossBgImageUrl(spec.background)

    let portraitImg: HTMLImageElement | null = null
    if (spec.portraitUrl) {
      portraitImg = new Image()
      portraitImg.crossOrigin = 'anonymous'
      portraitImg.src = spec.portraitUrl
    }

    const seed = cardTearSeed(spec.name)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const startAt = performance.now()
    let cachedSheet = buildTornBossCardSheet(spec, maxHp, resistances, weaknesses, bgImg, portraitImg)

    const rebuildSheet = () => {
      if (!active) return
      cachedSheet = buildTornBossCardSheet(spec, maxHp, resistances, weaknesses, bgImg, portraitImg)
      const ctx = canvasRef.current?.getContext('2d')
      if (ctx) {
        const p = reduced ? 1 : Math.min(1, (performance.now() - startAt) / TEAR_ANIM_DURATION_MS)
        paintProgressiveCardTear(ctx, cachedSheet, seed, p)
      }
    }

    bgImg.onload = rebuildSheet
    if (portraitImg) portraitImg.onload = rebuildSheet

    const tick = (now: number) => {
      if (!active) return
      const p = reduced ? 1 : Math.min(1, (now - startAt) / TEAR_ANIM_DURATION_MS)
      const ctx = canvasRef.current?.getContext('2d')
      if (ctx) {
        paintProgressiveCardTear(ctx, cachedSheet, seed, p)
      }
      if (p < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    const initialCtx = canvasRef.current?.getContext('2d')
    if (initialCtx) {
      paintProgressiveCardTear(initialCtx, cachedSheet, seed, reduced ? 1 : 0)
    }
    if (!reduced) {
      rafId = requestAnimationFrame(tick)
    }

    return () => {
      active = false
      cancelAnimationFrame(rafId)
    }
  }, [spec, maxHp, resKey, weakKey])

  return (
    <canvas
      ref={canvasRef}
      className="raid-torn-boss-canvas"
      width={faceSize.width}
      height={faceSize.height}
      aria-label={`${spec.name} · 0/${Math.max(1, Math.round(maxHp))} HP`}
    />
  )
}

/**
 * Red 2.5D Boss Playing Card Demo:
 * - Crimson-red cardstock & rim, NO extra top pill
 * - Waits for boss intro animation to complete, then flies in & slams down onto the table!
 * - Glows the active skill text brightly whenever the boss performs an attack!
 * - When defeated (`bossHp <= 0 || chestMode`), displays `0/xx HP` and tears cleanly in half!
 */
export function BossCard25D({
  bossId,
  bossName,
  bossHp,
  bossMaxHp,
  bossResistances,
  bossWeaknesses,
  chestMode,
  activeBossSkill,
  activeBossSkillAt,
  bossIntroAt,
  config,
}: {
  bossId: BossKind
  bossName: string
  bossHp: number
  bossMaxHp: number
  bossResistances: string[]
  bossWeaknesses: string[]
  chestMode: boolean
  activeBossSkill?: string
  activeBossSkillAt?: number
  bossIntroAt?: number
  config?: Pick<RaidOverlayHudConfig, 'bossCardAnchor' | 'bossCardOffsetX' | 'bossCardOffsetY' | 'bossCardScale'>
}) {
  const frameRef = useRef<HTMLCanvasElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const motionRef = useRef({ x: 0, y: 0, frame: 0 })
  const lastAngleRef = useRef(0.22)
  const spec = useMemo(() => ({ ...getBossCardSpec(bossId, bossName), name: bossName || getBossCardSpec(bossId).name }), [bossId, bossName])
  const [portraitFailed, setPortraitFailed] = useState<string | null>(null)
  const [slamPhase, setSlamPhase] = useState<'waiting' | 'slamming' | 'settled'>('slamming')
  const [slamKey, setSlamKey] = useState(1)
  const [timedSkillActive, setTimedSkillActive] = useState(true)
  const [pointerActive, setPointerActive] = useState(false)

  useEffect(() => () => cancelAnimationFrame(motionRef.current.frame), [])

  useEffect(() => {
    if (!activeBossSkill) {
      setTimedSkillActive(false)
      return
    }
    if (!activeBossSkillAt || !Number.isFinite(activeBossSkillAt)) {
      setTimedSkillActive(true)
      return
    }
    const remaining = activeBossSkillAt + 3600 - performance.now()
    if (remaining <= 0) {
      setTimedSkillActive(false)
      return
    }
    setTimedSkillActive(true)
    const t = window.setTimeout(() => setTimedSkillActive(false), remaining)
    return () => window.clearTimeout(t)
  }, [activeBossSkill, activeBossSkillAt])

  const resKey = bossResistances.join(',')
  const weakKey = bossWeaknesses.join(',')
  const isDead = chestMode || bossHp <= 0
  const activeSkillIndex = useMemo(
    () => (isDead || !timedSkillActive ? -1 : matchActiveBossSkillIndex(spec, activeBossSkill)),
    [spec, activeBossSkill, isDead, timedSkillActive],
  )

  function paintBossTilt(dx: number, dy: number) {
    motionRef.current.x = dx
    motionRef.current.y = dy
    const el = cardRef.current
    if (!el) return
    el.style.setProperty('--boss-tilt-x', `${(-dy * 18).toFixed(2)}deg`)
    el.style.setProperty('--boss-tilt-y', `${(dx * 22).toFixed(2)}deg`)
    el.style.setProperty('--boss-pan-x', `${(dx * 12).toFixed(2)}px`)
    el.style.setProperty('--boss-pan-y', `${(dy * 9).toFixed(2)}px`)
    el.style.setProperty('--card-light-x', `${(50 + dx * 92).toFixed(1)}%`)
    el.style.setProperty('--card-light-y', `${(40 + dy * 72).toFixed(1)}%`)
    el.style.setProperty('--holo-pos-x', `${(50 + dx * 85).toFixed(1)}%`)
    el.style.setProperty('--holo-pos-y', `${(50 + dy * 85).toFixed(1)}%`)
    el.style.setProperty('--holo-angle', `${(118 + dx * 68 - dy * 36).toFixed(1)}deg`)
    const nextAngle = Math.round((0.22 + dx * 1.4 - dy * 0.6) * 12) / 12
    if (!isDead && lastAngleRef.current !== nextAngle) {
      lastAngleRef.current = nextAngle
      const ctx = frameRef.current?.getContext('2d')
      if (ctx) {
        paintBossCardFace(ctx, spec, bossHp, bossMaxHp, bossResistances, bossWeaknesses, activeSkillIndex, nextAngle)
      }
    }
  }

  function handleBossPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (isDead || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    cancelAnimationFrame(motionRef.current.frame)
    if (!pointerActive) setPointerActive(true)
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    paintBossTilt((e.clientX - rect.left) / rect.width - 0.5, (e.clientY - rect.top) / rect.height - 0.5)
  }

  function handleBossPointerLeave() {
    const m = motionRef.current
    cancelAnimationFrame(m.frame)
    const { x, y } = m
    const start = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function step(now: number) {
      const t = reduced ? 1 : Math.min(1, (now - start) / 620)
      const w = (1 - t) ** 3
      paintBossTilt(x * w, y * w)
      if (t < 1) {
        m.frame = requestAnimationFrame(step)
      } else {
        setPointerActive(false)
      }
    }
    m.frame = requestAnimationFrame(step)
  }

  // Sync Boss Card arrival to the exact end of the boss's 3D entrance animation!
  useEffect(() => {
    const introDur = BOSS_INTRO_DURATION_MS[bossId] ?? 2200
    const now = performance.now()
    const introStart = bossIntroAt && Number.isFinite(bossIntroAt) ? bossIntroAt : 0
    const remaining = introStart > 0 ? introStart + introDur - now : 0

    let settleTimer: number | null = null
    if (remaining > 120) {
      setSlamPhase('waiting')
      const slamTimer = window.setTimeout(() => {
        setSlamKey((k) => k + 1)
        setSlamPhase('slamming')
        settleTimer = window.setTimeout(() => setSlamPhase('settled'), 680)
      }, remaining)
      return () => {
        window.clearTimeout(slamTimer)
        if (settleTimer !== null) window.clearTimeout(settleTimer)
      }
    }

    // Intro already complete (or card just toggled on): perform crisp immediate slam-in!
    setSlamKey((k) => k + 1)
    setSlamPhase('slamming')
    settleTimer = window.setTimeout(() => setSlamPhase('settled'), 680)
    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer)
    }
  }, [bossId, bossIntroAt])

  useLayoutEffect(() => {
    if (isDead || slamPhase === 'waiting') return
    const ctx = frameRef.current?.getContext('2d')
    if (!ctx) return
    paintBossCardFace(
      ctx,
      spec,
      bossHp,
      bossMaxHp,
      bossResistances,
      bossWeaknesses,
      activeSkillIndex,
      0.22,
    )
  }, [spec, bossHp, bossMaxHp, resKey, weakKey, isDead, activeSkillIndex, slamPhase, slamKey])

  if (slamPhase === 'waiting') return null

  const posStyle = config && anchorStyle(
    config.bossCardAnchor,
    config.bossCardOffsetX,
    config.bossCardOffsetY,
    config.bossCardScale,
  )

  const hpVal = isDead ? 0 : Math.max(0, Math.round(bossHp))
  const maxVal = Math.max(1, Math.round(bossMaxHp))
  const hasPortrait = Boolean(spec.portraitUrl && portraitFailed !== spec.portraitUrl)

  const cardVars = {
    '--card-accent': '#e63946',
    '--boss-art-a': spec.artAccent[0],
    '--boss-art-b': spec.artAccent[1],
    '--boss-art-c': spec.artAccent[2],
    '--tilt-delay': '-1.8s',
  } as CSSProperties

  return (
    <div className={config ? 'raid-hud-anchor' : 'raid-gallery-card'} style={posStyle}>
      <div
        key={`boss-slam-${slamKey}`}
        className={`raid-boss-card-shell${slamPhase === 'slamming' ? ' is-boss-slamming' : ''}${!config ? ' is-interactive-pbr' : ''}`}
        role="region"
        aria-label={`${spec.name}: ${hpVal}/${maxVal} HP`}
      >
        {slamPhase === 'slamming' && <div className="raid-slam-shockwave is-red" aria-hidden="true" />}
        <div
          ref={cardRef}
          data-skill={spec.skills[activeSkillIndex]?.name}
          data-boss={spec.id}
          className={`raid-card25d raid-boss-card25d${isDead ? ' is-torn' : ''}${
            activeSkillIndex >= 0 ? ' is-boss-acting' : ''
          }${pointerActive ? ' is-pointer-tilting' : ''}`}
          style={cardVars}
          onPointerMove={!config ? handleBossPointerMove : undefined}
          onPointerLeave={!config ? handleBossPointerLeave : undefined}
          onPointerCancel={!config ? handleBossPointerLeave : undefined}
        >
          <div className="raid-card25d-tilt">
            {!isDead && <div className="raid-card25d-edge is-red-edge" aria-hidden="true" />}
            {isDead ? (
              <div className="raid-card25d-torn-wrap">
                <TornBossCardCanvas
                  spec={spec}
                  maxHp={maxVal}
                  resistances={bossResistances}
                  weaknesses={bossWeaknesses}
                />
              </div>
            ) : (
              <div className="raid-card25d-face raid-boss-red-face" data-grade="legendary">
                <div className="raid-art-aperture raid-boss-aperture" style={IMAGE_APERTURE_STYLE}>
                  {!hasPortrait && <img
                    className="raid-printed-bg"
                    src={bossBgImageUrl(spec.background)}
                    alt=""
                    draggable={false}
                    style={LANDSCAPE_BG_STYLE}
                  />}
                  <div className="raid-boss-art-wash" aria-hidden="true" />
                  {hasPortrait ? (
                    <img
                      className="raid-boss-portrait-img"
                      src={spec.portraitUrl}
                      alt={spec.name}
                      draggable={false}
                      onError={() => setPortraitFailed(spec.portraitUrl ?? null)}
                    />
                  ) : (
                    <div className="raid-boss-emblem-stage" aria-hidden="true">
                      <div className="raid-boss-emblem-ring" />
                      <span className="raid-boss-emblem-glyph">{spec.emblem}</span>
                      <span className="raid-boss-emblem-caption">{spec.role}</span>
                    </div>
                  )}
                </div>

                <canvas
                  ref={frameRef}
                  className="raid-real-canvas raid-printed-frame"
                  width={faceSize.width}
                  height={faceSize.height}
                  aria-hidden="true"
                />

                {/* PBR holographic foil + specular Fresnel metallic sheen */}
                <LegendaryFoil />
                <div className="raid-boss-holo-pbr" aria-hidden="true" />
                <div className="raid-boss-pbr-specular" aria-hidden="true" />

                <svg className="raid-crimson-trace" viewBox="0 0 512 720" aria-hidden="true">
                  <rect x="8" y="8" width="496" height="704" rx="19" pathLength="100" />
                  <rect x="8" y="8" width="496" height="704" rx="19" pathLength="100" />
                  <path d="M16 68V24L24 16H68 M444 16H488L496 24V68 M16 652V696L24 704H68 M444 704H488L496 696V652" />
                </svg>
                {activeSkillIndex >= 0 && (
                  <span className="raid-crimson-cast" key={`${activeSkillIndex}:${activeBossSkillAt}`}>
                    {spec.skills[activeSkillIndex].name}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function BossHpPlaque({
  bossId,
  bossName,
  bossHp,
  bossMaxHp,
  bossResistances,
  bossWeaknesses,
  chestMode,
}: {
  bossId: BossKind
  bossName: string
  bossHp: number
  bossMaxHp: number
  bossResistances: string[]
  bossWeaknesses: string[]
  chestMode: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const resKey = bossResistances.join(',')
  const weakKey = bossWeaknesses.join(',')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    paintBossFloorGauge(
      canvas,
      bossId,
      bossName,
      bossHp,
      bossMaxHp,
      bossResistances,
      bossWeaknesses,
      chestMode,
    )
  }, [bossId, bossName, bossHp, bossMaxHp, resKey, weakKey, chestMode])

  const glowStyle = {
    '--boss-glow': BOSS_GLOW_COLOR[bossId] ?? 'rgba(130, 215, 255, 0.32)',
  } as CSSProperties

  return (
    <div
      className={`raid-hud-boss-bar${chestMode ? ' is-chest' : ''}`}
      style={glowStyle}
      role="status"
      aria-label={`${bossName}: ${Math.max(0, Math.round(bossHp))} / ${Math.max(1, Math.round(bossMaxHp))} HP`}
    >
      <canvas
        ref={canvasRef}
        className="raid-hud-boss-canvas"
        width={raidBossPlateSize.width}
        height={raidBossPlateSize.height}
      />
    </div>
  )
}

export function RaidOverlayHud({
  bossId,
  bossName,
  bossHp,
  bossMaxHp,
  bossResistances,
  bossWeaknesses,
  chestMode,
  slots,
  weatherDebuff,
  activeBossSkill,
  activeBossSkillAt,
  bossIntroAt,
  config,
}: RaidOverlayHudProps) {
  const [order, setOrder] = useState<string[]>(() => slots.map((s) => s.id))
  const [cyclingOut, setCyclingOut] = useState<{
    id: string
    fallbackSlot: TableCardSlot
    key: number
    flyDx: number
    flyDy: number
    enterDx: number
    enterDy: number
  } | null>(null)
  const [promoteKey, setPromoteKey] = useState(0)
  const [singleFlourishKey, setSingleFlourishKey] = useState(0)
  const [hitPulseKey, setHitPulseKey] = useState(0)
  const [isHitRecent, setIsHitRecent] = useState(false)

  const perchRef = useRef<HTMLDivElement>(null)
  const deckHeadRef = useRef<HTMLDivElement>(null)
  const deckTailRef = useRef<HTMLDivElement>(null)

  const cycleSeqRef = useRef(0)
  const cycleTimerRef = useRef<number | null>(null)
  const prevTestCycleRef = useRef(config.deckTestCycleCount)

  const slotMap = useMemo(() => {
    const map = new Map<string, TableCardSlot>()
    for (const s of slots) map.set(s.id, s)
    return map
  }, [slots])

  const normalizedOrder = useMemo(
    () => reconcileHudOrder(order, slots.map(s => s.id)) as string[],
    [order, slots],
  )
  const rosterKey = JSON.stringify(slots.map(slot => slot.id))
  useLayoutEffect(() => {
    setOrder(slots.map(slot => slot.id))
    setCyclingOut(null)
    setPromoteKey(0)
    if (cycleTimerRef.current !== null) window.clearTimeout(cycleTimerRef.current)
  }, [rosterKey, bossId])

  const orderRef = useRef(normalizedOrder)
  orderRef.current = normalizedOrder
  const slotMapRef = useRef(slotMap)
  slotMapRef.current = slotMap

  useEffect(() => {
    return () => {
      if (cycleTimerRef.current !== null) {
        window.clearTimeout(cycleTimerRef.current)
      }
    }
  }, [])

  const triggerCycleAnimation = (outgoingId: string, outgoingSlot: TableCardSlot) => {
    if (cycleTimerRef.current !== null) {
      window.clearTimeout(cycleTimerRef.current)
    }
    // Measure exact real screen vectors from Boss-Bar perch -> deck tail & deck head -> Boss-Bar perch
    let flyDx = config.deckDirection === 'right' ? -360 : 360
    let flyDy = 60
    let enterDx = config.deckDirection === 'right' ? -240 : 240
    let enterDy = 50
    const perchRect = perchRef.current?.getBoundingClientRect()
    const tailRect = deckTailRef.current?.getBoundingClientRect()
    const headRect = deckHeadRef.current?.getBoundingClientRect()
    const scaleDiv = Math.max(0.35, config.bossBarScale)

    if (perchRect && tailRect) {
      flyDx = ((tailRect.left + tailRect.width / 2) - (perchRect.left + perchRect.width / 2)) / scaleDiv
      flyDy = ((tailRect.top + tailRect.height / 2) - (perchRect.top + perchRect.height / 2)) / scaleDiv
    }
    if (perchRect && headRect) {
      enterDx = ((headRect.left + headRect.width / 2) - (perchRect.left + perchRect.width / 2)) / scaleDiv
      enterDy = ((headRect.top + headRect.height / 2) - (perchRect.top + perchRect.height / 2)) / scaleDiv
    }

    const nextKey = ++cycleSeqRef.current
    setCyclingOut({
      id: outgoingId,
      fallbackSlot: outgoingSlot,
      key: nextKey,
      flyDx,
      flyDy,
      enterDx,
      enterDy,
    })
    setPromoteKey(nextKey)
    cycleTimerRef.current = window.setTimeout(() => {
      setCyclingOut(null)
      cycleTimerRef.current = null
    }, CYCLE_DURATION_MS)
  }

  // Automatic rotation when live raid activeTurn shifts to another hero
  const activeTurnId = useMemo(
    () => slots.find((s) => s.activeTurn)?.id ?? null,
    [slots],
  )

  useEffect(() => {
    if (!activeTurnId) return
    const current = orderRef.current
    if (current.length <= 1 || current[0] === activeTurnId) return
    const targetIdx = current.indexOf(activeTurnId)
    if (targetIdx <= 0) return

    const outgoingId = current[0]
    const outgoingSlot = slotMapRef.current.get(outgoingId)
    const rotated = [...current.slice(targetIdx), ...current.slice(0, targetIdx)]
    setOrder(rotated)
    if (outgoingSlot) {
      triggerCycleAnimation(outgoingId, outgoingSlot)
    }
  }, [activeTurnId, rosterKey, bossId])

  // Manual test cycle button in Dev-säädöt
  useEffect(() => {
    if (config.deckTestCycleCount === prevTestCycleRef.current) return
    prevTestCycleRef.current = config.deckTestCycleCount

    const current = orderRef.current
    if (current.length === 0) return
    if (current.length === 1) {
      setSingleFlourishKey((k) => k + 1)
      return
    }
    const outgoingId = current[0]
    const outgoingSlot = slotMapRef.current.get(outgoingId)
    const rotated = [...current.slice(1), outgoingId]
    setOrder(rotated)
    if (outgoingSlot) {
      triggerCycleAnimation(outgoingId, outgoingSlot)
    }
  }, [config.deckTestCycleCount])

  const frontId = normalizedOrder[0]
  const frontSlot = frontId ? slotMap.get(frontId) : undefined

  useEffect(() => {
    const hitAt = frontSlot?.hitAt
    if (hitAt === undefined || !Number.isFinite(hitAt)) {
      setIsHitRecent(false)
      return
    }
    const age = performance.now() - hitAt
    if (age < 0 || age >= HIT_FLASH_MS) {
      setIsHitRecent(false)
      return
    }
    setIsHitRecent(true)
    setHitPulseKey((k) => k + 1)
    const timer = window.setTimeout(
      () => setIsHitRecent(false),
      Math.max(16, HIT_FLASH_MS - age),
    )
    return () => window.clearTimeout(timer)
  }, [frontSlot?.id, frontSlot?.hitAt])

  if (!config.bossBarEnabled && !config.deckEnabled && !config.bossCardEnabled) return null

  const showPerchedActive = Boolean(config.deckEnabled && config.activeCardOnBossBar && frontSlot)
  const showBossStack = config.bossBarEnabled || showPerchedActive
  const deckIds = showPerchedActive ? normalizedOrder.slice(1) : normalizedOrder
  const outgoingSlot = cyclingOut
    ? slotMap.get(cyclingOut.id) ?? cyclingOut.fallbackSlot
    : null

  const bossAnchorPos = anchorStyle(
    config.bossBarAnchor,
    config.bossBarOffsetX,
    config.bossBarOffsetY,
    config.bossBarScale,
  )

  const deckAnchorPos = anchorStyle(
    config.deckAnchor,
    config.deckOffsetX,
    config.deckOffsetY,
    config.deckScale,
  )

  const overlapPct = Math.max(0, Math.min(82, Number.isFinite(config.deckOverlap) ? config.deckOverlap : 54))
  // Base row card width is 124px; negative margin shrinks stride smoothly from +8px (0%) to -102px (82%)
  const rowOverlapMarginPx = overlapPct === 0 ? 8 : -Math.round(124 * (overlapPct / 100))
  const rowPushShiftPx = Math.max(16, 124 + rowOverlapMarginPx)

  const fanBackIds = deckIds.slice(1, 1 + MAX_VISIBLE_FAN_BACKS)
  const fanFrontSlot = deckIds[0] ? slotMap.get(deckIds[0]) : undefined
  const tailMetrics = computeFanMetrics(
    Math.max(1, fanBackIds.length),
    Math.max(1, fanBackIds.length),
    config.deckFanAngle,
    overlapPct,
    config.deckDirection,
  )
  const fanStageVars = {
    '--fan-tail-x': `${tailMetrics.tx.toFixed(1)}px`,
    '--fan-tail-y': `${tailMetrics.ty.toFixed(1)}px`,
    '--fan-tail-rot': `${tailMetrics.rot.toFixed(2)}deg`,
  } as CSSProperties

  const rowVisibleIds = deckIds.slice(0, MAX_VISIBLE_ROW_CARDS)
  const dirIsRight = config.deckDirection === 'right'

  const perchVars = {
    '--fly-dx': `${(cyclingOut?.flyDx ?? -320).toFixed(1)}px`,
    '--fly-dy': `${(cyclingOut?.flyDy ?? 55).toFixed(1)}px`,
    '--enter-dx': `${(cyclingOut?.enterDx ?? -220).toFixed(1)}px`,
    '--enter-dy': `${(cyclingOut?.enterDy ?? 45).toFixed(1)}px`,
  } as CSSProperties

  const rowStageVars = {
    '--row-overlap-margin': `${rowOverlapMarginPx}px`,
    '--row-push-shift': `${(dirIsRight ? -rowPushShiftPx : rowPushShiftPx).toFixed(1)}px`,
  } as CSSProperties

  return (
    <div className={`raid-overlay-hud${reviewLayout ? ' is-review-layout' : ''}`}>
      {/* 1. Boss HP Bar + Perched Active 2.5D Playing Card Slamming Down Above It */}
      {showBossStack && (
        <div className="raid-hud-anchor" style={bossAnchorPos}>
          <div className="raid-hud-boss-stack">
            {showPerchedActive && frontSlot && (
              <div ref={perchRef} className="raid-perch-stage" style={perchVars}>
                <div
                  key={promoteKey > 0 ? `perch-${promoteKey}` : `perch-single-${singleFlourishKey}`}
                  className={`raid-perch-card-wrap${
                    promoteKey > 0
                      ? ' is-table-slam'
                      : singleFlourishKey > 0
                        ? ' is-single-flourish'
                        : ' is-initial-slam'
                  }`}
                >
                  {promoteKey > 0 && <div className="raid-slam-shockwave" aria-hidden="true" />}
                  <RealHeroCard25D
                    slot={frontSlot}
                    weatherDebuff={weatherDebuff}
                    isHitRecent={isHitRecent}
                    hitPulseKey={hitPulseKey}
                    isHeroActing={Boolean(frontSlot.activeTurn || frontSlot.charging || (frontSlot.attackAt && performance.now() - frontSlot.attackAt < 1800))}
                  />
                </div>

                {/* Outgoing played card physically flying in an arc to the back/tail of the deck! */}
                {cyclingOut && outgoingSlot && (
                  <div
                    key={`perch-out-${cyclingOut.key}`}
                    className="raid-perch-fly-to-tail"
                    aria-hidden="true"
                  >
                    <RealHeroCard25D
                      slot={outgoingSlot}
                      weatherDebuff={weatherDebuff}
                      isOutgoing
                    />
                  </div>
                )}
              </div>
            )}

            {config.bossBarEnabled && (
              <BossHpPlaque
                bossId={bossId}
                bossName={bossName}
                bossHp={bossHp}
                bossMaxHp={bossMaxHp}
                bossResistances={bossResistances}
                bossWeaknesses={bossWeaknesses}
                chestMode={chestMode}
              />
            )}
          </div>
        </div>
      )}

      {/* 2. Clean 2.5D Playing Card Queue (Row or Fan, configurable overlap & left/right feed direction) */}
      {config.deckEnabled && slots.length > 0 && (
        <div className="raid-hud-anchor" style={deckAnchorPos}>
          <div
            className={`raid-hud-deck-shell${
              config.deckLayout === 'row' ? ' is-row-mode' : ' is-fan-mode'
            }${dirIsRight ? ' is-dir-right' : ' is-dir-left'}`}
            role="region"
            aria-label="Vuoropakka"
            data-order={normalizedOrder.join(' ')}
          >
            {config.deckLayout === 'row' && deckIds.length > rowVisibleIds.length && (
              <span className="raid-deck-rest">+{deckIds.length - rowVisibleIds.length}</span>
            )}
            {config.deckLayout === 'row' ? (
              <div
                key={`row-push-${promoteKey}`}
                className={`raid-deck-row-stage${dirIsRight ? ' is-dir-right' : ' is-dir-left'}${
                  promoteKey > 0 ? ' is-pushing-row' : ''
                }`}
                style={rowStageVars}
              >
                {rowVisibleIds.map((id, idx) => {
                  const slot = slotMap.get(id)
                  if (!slot) return null
                  const isHead = idx === 0
                  const isTail = idx === rowVisibleIds.length - 1
                  const isArrivingTail = Boolean(cyclingOut && cyclingOut.id === id)
                  const isFrontTurn = !showPerchedActive && isHead

                  return (
                    <div
                      key={id}
                      ref={isHead ? deckHeadRef : isTail ? deckTailRef : undefined}
                      className={`raid-row-card-item${isHead ? ' is-head' : ''}${
                        isArrivingTail ? ' is-arriving-tail' : ''
                      }`}
                      style={{ zIndex: rowVisibleIds.length + 2 - idx }}
                    >
                      <RealHeroCard25D
                        slot={slot}
                        weatherDebuff={weatherDebuff}
                        isHitRecent={isFrontTurn ? isHitRecent : false}
                        hitPulseKey={isFrontTurn ? hitPulseKey : 0}
                        isHeroActing={isFrontTurn && Boolean(slot.activeTurn || slot.charging)}
                        compact={!isHead}
                        tiltPhase={idx + 1}
                      />
                    </div>
                  )
                })}
              </div>
            ) : (
              /* Fan mode (Viuhka) respecting overlap & direction */
              <div className="raid-hud-deck-stage" style={fanStageVars}>
                {fanBackIds.map((id, idx) => {
                  const slot = slotMap.get(id)
                  if (!slot) return null
                  const depth = idx + 1
                  const isTail = idx === fanBackIds.length - 1
                  const { tx, ty, rot, cardScale } = computeFanMetrics(
                    depth,
                    fanBackIds.length,
                    config.deckFanAngle,
                    overlapPct,
                    config.deckDirection,
                  )
                  const isArrivingBottom = Boolean(cyclingOut && cyclingOut.id === id)
                  const backStyle = {
                    zIndex: MAX_VISIBLE_FAN_BACKS + 2 - depth,
                    transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${-depth * 6}px) rotate(${rot.toFixed(2)}deg) scale(${cardScale.toFixed(3)})`,
                  } as CSSProperties

                  return (
                    <div
                      key={id}
                      ref={isTail ? deckTailRef : undefined}
                      className={`raid-deck-back-card${
                        isArrivingBottom ? ' is-entering-bottom' : ''
                      }`}
                      style={backStyle}
                      aria-hidden="true"
                    >
                      <RealCardBack25D card={slot.card} fallen={Boolean(slot.fallen)} />
                    </div>
                  )
                })}

                {fanFrontSlot && (
                  <div
                    ref={deckHeadRef}
                    key={promoteKey > 0 ? `front-${promoteKey}` : `single-${singleFlourishKey}`}
                    className={`raid-deck-front-wrap${
                      promoteKey > 0
                        ? ' is-promoting'
                        : singleFlourishKey > 0
                          ? ' is-single-flourish'
                          : ''
                    }`}
                  >
                    <RealHeroCard25D
                      slot={fanFrontSlot}
                      weatherDebuff={weatherDebuff}
                      isHitRecent={!showPerchedActive ? isHitRecent : false}
                      hitPulseKey={!showPerchedActive ? hitPulseKey : 0}
                      isHeroActing={!showPerchedActive && Boolean(fanFrontSlot.activeTurn || fanFrontSlot.charging)}
                    />
                  </div>
                )}

                {!showPerchedActive && cyclingOut && outgoingSlot && (
                  <div
                    key={`out-${cyclingOut.key}`}
                    className="raid-deck-outgoing-wrap"
                    aria-hidden="true"
                  >
                    <RealHeroCard25D
                      slot={outgoingSlot}
                      weatherDebuff={weatherDebuff}
                      isOutgoing
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Red 2.5D Boss Playing Card Demo (Slams in after boss intro, glows active skill, tears in half at 0 HP!) */}
      {config.bossCardEnabled && (
        <BossCard25D
          bossId={bossId}
          bossName={bossName}
          bossHp={bossHp}
          bossMaxHp={bossMaxHp}
          bossResistances={bossResistances}
          bossWeaknesses={bossWeaknesses}
          chestMode={chestMode}
          activeBossSkill={activeBossSkill}
          activeBossSkillAt={activeBossSkillAt}
          bossIntroAt={bossIntroAt}
          config={config}
        />
      )}
    </div>
  )
}

export default RaidOverlayHud
