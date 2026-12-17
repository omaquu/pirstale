import { useEffect, useRef, type CSSProperties } from 'react'
import { artPath, type Card, type ChestDrop } from '../cards/card'
import { faceSize, imageWindow, paintFace, portraitRectFor } from '../cards/face'
import { lootFlightStart } from '../cards/raidResults.mjs'
import { cardWearSeed } from '../cards/wear'
import { getObsHideTableBossHp, useDevRenderSettings, type DevRenderSettings } from './devRenderSettings'
import { TABLE_SLOT_COUNT, slotIndexFor } from './formation'
import { IKI_TARGET, seaActorTransform, type IkiTrial } from './ikiTurso/rig'
import type { DamagePopup, TableCardSlot } from './RaidScene'
import {
  paintBossFloorGauge, paintBottomHudPlate, paintTopDebuffPlate,
  raidBossPlateSize, raidDebuffPlateSize, raidHealthPlateSize,
} from './raidGaugePaint'
import { paintCardBack } from './textures'
import './myrskymeriArena.css'
import { LegendaryFoil } from '../viewer/LegendaryFoil'

type Frame = {
  move?: string
  at?: number
  target?: number
  rain: boolean
  reducedMotion: boolean
  demo: boolean
  slots: ({ id: string; fallen?: boolean; attackAt: number } | null)[]
}
type Point = { x: number; y: number; visible: boolean }
type Berth = Point & { card: string; cardVisible: boolean; nameplate: Point }
type BossPoint = Point & { plaque: string; plaqueVisible: boolean }
type Bridge = {
  setState: (frame: Frame) => void
  setRenderSettings: (settings: DevRenderSettings) => void
  setProjectionListener: (listener?: (berths: Berth[], boss: BossPoint, chest: Point) => void) => void
}
type ArenaProps = {
  slots: TableCardSlot[]
  trial?: IkiTrial
  demo: boolean
  deathAt?: number
  rain: boolean
  reducedMotion: boolean
  obs: boolean
  bossName: string
  bossHp: number
  bossMaxHp: number
  bossResistances?: string[]
  bossWeaknesses?: string[]
  popups: DamagePopup[]
  chestDrops: ChestDrop[]
  rewardStartAt?: number
  onDropLand: (drop: ChestDrop) => void
  flippedIds: Record<string, boolean>
  onFlipSlot: (id: string) => void
}

const noTime = Number.NEGATIVE_INFINITY
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const noElements: string[] = []

function fetchImage(src: string) {
  return new Promise<HTMLImageElement | undefined>((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(undefined)
    image.src = src
  })
}

function RaidCardPrint({ card, back, wear, pixelSize, dither }: {
  card: Card; back: boolean; wear: number; pixelSize: number; dither: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const currentCard = useRef(card)
  currentCard.current = card
  const key = JSON.stringify(card)

  useEffect(() => {
    let active = true
    const face = currentCard.current
    const source = document.createElement('canvas')
    source.width = faceSize.width
    source.height = faceSize.height
    const ctx = source.getContext('2d')
    if (!ctx) return
    const seed = cardWearSeed(face.wearId)
    if (back) paintCardBack(ctx, face, wear, seed, () => copy())
    else paintFace(ctx, face, 0, wear, undefined, seed)
    const copy = () => {
      const output = canvas.current
      if (!active || !output) return
      const width = pixelSize <= 1 ? faceSize.width : Math.max(8, Math.round(64 / pixelSize))
      output.width = width
      output.height = Math.round(width * faceSize.height / faceSize.width)
      const outputContext = output.getContext('2d', { willReadFrequently: dither > 0 })
      if (!outputContext) return
      outputContext.drawImage(source, 0, 0, output.width, output.height)
      if (dither === 0) return
      const pixels = outputContext.getImageData(0, 0, output.width, output.height)
      for (let i = 0; i < pixels.width * pixels.height; i++) {
        const x = i % pixels.width, y = Math.floor(i / pixels.width)
        const threshold = (bayer[(y % 4) * 4 + x % 4] + .5) / 16
        for (let channel = 0; channel < 3; channel++) {
          const index = i * 4 + channel
          const value = pixels.data[index]
          const ordered = Math.floor(value * 15 / 255 + threshold) * 17
          pixels.data[index] = value + (ordered - value) * dither
        }
      }
      outputContext.putImageData(pixels, 0, 0)
    }
    copy()
    if (!back) void Promise.all([
      fetchImage(`${artPath}/bg-${face.background}.png`),
      fetchImage(face.art.portrait),
    ]).then(([background, portrait]) => {
      if (!active) return
      const window = imageWindow
      const rect = portraitRectFor(face.name)
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(window.x, window.y, window.width, window.height, 5)
      ctx.clip()
      ctx.globalCompositeOperation = 'destination-over'
      if (portrait) ctx.drawImage(portrait, rect.x, rect.y, rect.width, rect.height)
      if (background) ctx.drawImage(background, window.x, window.y, window.width, window.height)
      ctx.fillStyle = '#17121c'
      ctx.fillRect(window.x, window.y, window.width, window.height)
      ctx.restore()
      copy()
    })
    return () => { active = false }
  }, [key, back, wear, pixelSize, dither])

  return <canvas ref={canvas} style={{ imageRendering: pixelSize > 1 ? 'pixelated' : 'auto' }} />
}

function RaidCardGauges({ slot }: { slot: TableCardSlot }) {
  const top = useRef<HTMLCanvasElement>(null)
  const bottom = useRef<HTMLCanvasElement>(null)
  const { hp, maxHp, shieldHp = 0, buffs, guarded, frozen, stunned, webbed, poisoned } = slot
  const burning = Boolean(slot.burning && !slot.charging)
  const shield = shieldHp > 0 || Boolean(buffs?.shield || guarded)
  const atk = Boolean(buffs?.atk)
  const crit = Boolean(buffs?.crit)
  const doubleAtk = Boolean(buffs?.doubleAtk)
  const loot = Boolean(buffs?.loot)

  useEffect(() => {
    if (top.current) paintTopDebuffPlate(top.current, {
      burning, frozen: Boolean(frozen), stunned: Boolean(stunned), webbed: Boolean(webbed), poisoned: Boolean(poisoned),
    })
  }, [burning, frozen, stunned, webbed, poisoned])
  useEffect(() => {
    if (bottom.current) paintBottomHudPlate(bottom.current, hp, maxHp, shieldHp, { shield, atk, crit, doubleAtk, loot })
  }, [hp, maxHp, shieldHp, shield, atk, crit, doubleAtk, loot])

  return <>
    <canvas ref={top} className="myrskymeri-debuffs" {...raidDebuffPlateSize} aria-hidden="true" />
    <canvas ref={bottom} className="myrskymeri-card-health" {...raidHealthPlateSize} role="img"
      aria-label={`Elämä ${hp} / ${maxHp}${shieldHp > 0 ? `, suojaa ${shieldHp}` : ''}`} />
  </>
}

function ActorName({ slot }: { slot: TableCardSlot }) {
  const tank = slot.card.stats.role === 'Tankki'
  const status = slot.frozen ? 'frozen'
    : slot.stunned ? 'stunned'
      : slot.burning ? 'burning'
        : slot.webbed ? 'webbed'
          : slot.guarded || tank ? 'tank'
            : slot.activeTurn || slot.charging ? 'active' : ''
  const icon = slot.frozen ? '❄' : slot.stunned ? '⚡' : slot.poisoned ? '☠' : slot.burning ? '🔥'
    : slot.webbed ? '🕸' : slot.lootWon ? '🎁' : tank ? '🛡' : ''
  return <div className={`actor-nameplate ${status}`}>
    {icon && <span aria-hidden="true">{icon} </span>}
    {slot.card.player || 'Katsoja'}
  </div>
}

function place(element: HTMLElement | null, point: Point | undefined) {
  if (!element) return
  element.style.visibility = point?.visible ? 'visible' : 'hidden'
  if (point?.visible) element.style.transform = `translate(${point.x}px,${point.y}px)`
}

const boardPositions = Array.from({ length: TABLE_SLOT_COUNT }, (_, index) => seaActorTransform(index).position)

function popupAnchor(popup: DamagePopup) {
  const [x, , z] = popup.position
  let distance = Math.hypot(IKI_TARGET[0] - x, IKI_TARGET[2] - z)
  let seat = -1
  for (const [index, [sx, , sz]] of boardPositions.entries()) {
    const candidate = Math.hypot(sx - x, sz - z)
    if (candidate < distance) {
      distance = candidate
      seat = index
    }
  }
  return seat
}

export function MyrskymeriArena({
  slots, trial, demo, deathAt, rain, reducedMotion, obs, bossName, bossHp, bossMaxHp,
  bossResistances = noElements, bossWeaknesses = noElements,
  popups, chestDrops, rewardStartAt, onDropLand, flippedIds, onFlipSlot,
}: ArenaProps) {
  const frame = useRef<HTMLIFrameElement>(null)
  const bridge = useRef<Bridge>(null)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const portraits = useRef<(HTMLDivElement | null)[]>([])
  const bossHud = useRef<HTMLCanvasElement>(null)
  const damage = useRef<HTMLDivElement>(null)
  const loot = useRef<HTMLDivElement>(null)
  const lastLand = useRef(new Set<string>())
  const landing = useRef(onDropLand)
  landing.current = onDropLand

  const settings = useDevRenderSettings()
  const { cardPixelSize, cardDither, actorNameScale, actorNameBackdrop, popupScale, popupDuration, popupOpacity } = settings
  const frameSlots = Array<Frame['slots'][number]>(TABLE_SLOT_COUNT).fill(null)
  for (const [index, slot] of slots.entries()) {
    frameSlots[slotIndexFor(index, slots.length)] = {
      id: slot.id, fallen: slot.fallen,
      attackAt: slot.attackAt === undefined ? noTime : performance.timeOrigin + slot.attackAt,
    }
  }
  const state = useRef<Frame>({ rain, reducedMotion, demo, slots: frameSlots })
  const flightStart = rewardStartAt === undefined ? noTime : lootFlightStart(rewardStartAt, deathAt, true, 'iki-turso')
  state.current = {
    move: deathAt !== undefined ? 'death' : trial?.move,
    at: deathAt !== undefined ? performance.timeOrigin + deathAt : trial ? performance.timeOrigin + trial.at : undefined,
    target: trial?.targetIndex,
    rain, reducedMotion, demo, slots: frameSlots,
  }
  useEffect(() => { bridge.current?.setState(state.current) })
  useEffect(() => { bridge.current?.setRenderSettings?.(settings) }, [settings])
  useEffect(() => () => bridge.current?.setProjectionListener(), [])

  const resistanceKey = bossResistances.join(',')
  const weaknessKey = bossWeaknesses.join(',')
  useEffect(() => {
    if (bossHud.current) paintBossFloorGauge(
      bossHud.current, 'iki-turso', bossName, bossHp, bossMaxHp, bossResistances, bossWeaknesses, false,
    )
  }, [bossName, bossHp, bossMaxHp, resistanceKey, weaknessKey])

  useEffect(() => {
    if (rewardStartAt === undefined || !chestDrops.length) return
    const timers = chestDrops.filter(drop => !lastLand.current.has(drop.id)).map(drop => window.setTimeout(() => {
      lastLand.current.add(drop.id)
      landing.current(drop)
    }, Math.max(0, flightStart + drop.landAtMs - performance.now())))
    return () => timers.forEach(clearTimeout)
  }, [chestDrops, rewardStartAt, flightStart])

  function connect() {
    const doc = frame.current?.contentWindow as (Window & { myrskymeriRaid?: Bridge }) | null
    bridge.current?.setProjectionListener()
    bridge.current = doc?.myrskymeriRaid ?? null
    bridge.current?.setRenderSettings?.(settings)
    bridge.current?.setState(state.current)
    bridge.current?.setProjectionListener((points, boss, chest) => {
      for (const [index, point] of points.entries()) {
        const card = cards.current[index]
        if (card && point.cardVisible) {
          card.style.visibility = 'visible'
          card.style.transform = point.card
        } else if (card) card.style.visibility = 'hidden'
        place(portraits.current[index], point.nameplate)
      }
      if (bossHud.current) {
        const showPlaque = boss.plaqueVisible && !getObsHideTableBossHp()
        bossHud.current.style.visibility = showPlaque ? 'visible' : 'hidden'
        if (showPlaque) bossHud.current.style.transform = boss.plaque
      }
      for (const node of damage.current?.children ?? []) {
        const popup = node as HTMLDivElement
        const seat = Number(popup.dataset.seat)
        place(popup, seat < 0 ? boss : points[seat])
      }
      const now = performance.now()
      for (const node of loot.current?.children ?? []) {
        const spark = node as HTMLSpanElement
        const berth = points[Number(spark.dataset.seat)]
        const launch = Number(spark.dataset.launch)
        const land = Number(spark.dataset.land)
        const progress = (now - launch) / Math.max(1, land - launch)
        place(spark, chest.visible && berth?.visible && progress >= 0 && progress < 1 ? {
          x: chest.x + (berth.x - chest.x) * progress,
          y: chest.y + (berth.y - chest.y) * progress - 62 * Math.sin(progress * Math.PI),
          visible: true,
        } : undefined)
      }
    })
  }

  return (
    <div className="myrskymeri-arena" style={{
      '--myrskymeri-name-scale': actorNameScale,
      '--actor-name-backdrop': actorNameBackdrop,
      '--myrskymeri-popup-scale': popupScale,
      '--myrskymeri-popup-duration': `${popupDuration}s`,
      '--myrskymeri-popup-opacity': popupOpacity,
    } as CSSProperties}>
      <iframe ref={frame} onLoad={connect} title="Iki-Turso · Myrskymeri"
        src={`${import.meta.env.BASE_URL}overlay/Myrskymeri-raid.html${obs ? '?obs=1' : ''}`} />
      {bossHp > 0 && <canvas ref={bossHud} className="myrskymeri-boss-health" {...raidBossPlateSize} role="img"
        aria-label={`${bossName}: ${bossHp} / ${bossMaxHp} HP`} />}
      {slots.map((slot, index) => {
        const seat = slotIndexFor(index, slots.length)
        const back = Boolean(slot.faceDown || flippedIds[slot.id])
        return <div key={slot.id}>
          <div ref={element => { cards.current[seat] = element }}
            className={`myrskymeri-card${slot.activeTurn ? ' active' : ''}${slot.fallen ? ' fallen' : ''}`}>
            <button type="button" aria-label={`Käännä kortti ${slot.card.name}`} onClick={() => onFlipSlot(slot.id)}>
              <RaidCardPrint card={slot.card} wear={slot.wear} back={back} pixelSize={cardPixelSize} dither={cardDither} />
              {slot.card.grade === 'legendary' && !slot.fallen && !back && <LegendaryFoil />}
            </button>
            {!slot.faceDown && !slot.fallen && <RaidCardGauges slot={slot} />}
          </div>
          {!slot.fallen && <div ref={element => { portraits.current[seat] = element }} className="myrskymeri-name">
            <ActorName slot={slot} />
          </div>}
        </div>
      })}
      <div ref={damage} className="myrskymeri-damage">
        {popups.map(popup => <div key={popup.id} data-seat={popupAnchor(popup)}>
          <span className={popup.isHeal ? 'is-heal' : popup.critical ? 'is-critical' : ''}
            style={{ '--myrskymeri-popup-delay': `${popup.delay ?? 0}ms` } as CSSProperties}>
            {popup.damage > 0 && `${popup.isHeal ? '+' : '−'}${popup.damage}`}{popup.statusText && <small>{popup.statusText}</small>}
          </span>
        </div>)}
      </div>
      {!reducedMotion && chestDrops.length > 0 && <div ref={loot} className="myrskymeri-loot" aria-hidden="true">
        {chestDrops.map(drop => {
          const index = slots.findIndex(slot => slot.id === drop.slotId)
          return index >= 0 && <span key={drop.id} className={drop.kind}
            data-seat={slotIndexFor(index, slots.length)}
            data-launch={flightStart + drop.launchAtMs} data-land={flightStart + drop.landAtMs} />
        })}
      </div>}
    </div>
  )
}
