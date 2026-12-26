import { fixedHero, usvavala } from './usvavala.mjs'
import { units } from '../katko-actors/units.mjs'
import { paintUsvaFrame } from './usvaFrame'
import type { Card } from './card'
import { finishes } from './equipment.mjs'
import { tiers } from './heroes.mjs'
import { paintLegendaryRim, stockTile } from './stock'
import { cardWearLevels, paintRaggedEdgeRim } from './wear'

export const faceSize = { width: 512, height: 720 }
export const imageWindow = { x: 23, y: 116, width: 466, height: 304 }
export const portraitWindow = { x: 71, y: 70, width: 370, height: 358 }
export const lilithPortraitWindow = { x: 100, y: 120, width: 312, height: 302 }
export const landscapeWindow = { x: 3, y: 90, width: 506, height: 354 }

export function portraitRectFor(heroName?: string) {
  if (fixedHero(heroName) || units.some(unit => unit.name === heroName)) return imageWindow
  return heroName === 'Lilith' ? lilithPortraitWindow : portraitWindow
}

export type CardStatDeltas = {
  hp?: number
  attack?: number
  shield?: number
  speed?: number
  critical?: number
  heal?: number
  role?: string
  element?: string
  ranges?: {
    hp?: string
    attack?: string
    shield?: string
    speed?: string
    critical?: string
    heal?: string
  }
  unlockingSlotIndex?: number
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fillStyle = color
  ctx.fill()
}

const tierSurface: Record<string, [string, string, string]> = {
  common: ['#211e2d', '#34303e', '#211d29'],
  uncommon: ['#162621', '#213a31', '#15251f'],
  rare: ['#162234', '#223552', '#141f30'],
  epic: ['#251836', '#392554', '#221532'],
  legendary: ['#2d2113', '#46331b', '#281d10'],
  unique: ['#14282e', '#1f3f48', '#11242a'],
}

export function paintCardSurface(
  ctx: CanvasRenderingContext2D,
  { grade, tierId, tint = tiers.find(tier => tier.id === tierId)?.color ?? tiers[0].color }:
    Pick<Card, 'grade' | 'tierId'> & { tint?: string },
  angle = 0,
  gilded = true,
) {
  const { width, height } = faceSize
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  const [outerBg, innerBg, headBg] = tierSurface[tierId] ?? tierSurface.common
  panel(ctx, 2, 2, 508, 716, 25, tint)
  panel(ctx, 10, 10, 492, 700, 19, outerBg)
  panel(ctx, 17, 17, 478, 686, 14, innerBg)
  panel(ctx, 22, 21, 468, 402, 10, headBg)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(2, 2, 508, 716, 25)
  ctx.clip()
  const grain = ctx.createPattern(stockTile(grade, angle, tierId), 'repeat')!
  ctx.fillStyle = grain
  ctx.globalAlpha = grade === 'regular' ? (tierId === 'common' ? 0.50 : 0.64) : 0.80
  ctx.fillRect(0, 0, width, height)
  ctx.globalAlpha = .21
  ctx.strokeStyle = tint
  ctx.lineWidth = .9
  for (let line = 0; line < 16; line++) {
    ctx.beginPath()
    for (let x = 0; x <= width; x += 3) {
      const y = 653 + line * 2 + 5 * Math.sin(x / 16 + line * .48) + 4 * Math.sin(x / 39)
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.restore()
  if (grade === 'legendary' && gilded) {
    paintLegendaryRim(ctx, width, height, angle)
  }
  const { x, y: top, width: w, height: h } = imageWindow
  panel(ctx, x-5, top-5, w+10, h+10, 8, tint)
  panel(ctx, x-3, top-3, w+6, h+6, 6, '#17121c')
  ctx.globalCompositeOperation = 'destination-out'
  panel(ctx, x, top, w, h, 5, '#000')
  ctx.restore()
}

export function paintFace(
  ctx: CanvasRenderingContext2D,
  card: Card,
  angle = 0,
  wearOverride?: number,
  deltas?: CardStatDeltas,
  raggedSeed?: number,
) {
  const finish = { color:card.tint, label:card.tierLabel + (card.grade === 'regular' ? '' : ' · '+finishes[card.grade].label) }
  const autoWear = cardWearLevels(card.condition).scratchWear
  const damageWear = Math.max(0, Math.min(1, wearOverride ?? autoWear))
  paintCardSurface(ctx, card, angle, card.condition.hp > 0 && card.condition.uses > 0)
  ctx.save()
  const printed = fixedHero(card.name)
  if (printed) paintUsvaFrame(ctx,card.tint,usvavala.indexOf(printed)+1,usvavala.length)
  function text(value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
    ctx.font = font
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.fillText(value, x, y)
  }
  function drawDelta(value: string, x: number, y: number, positive: boolean, font: string, align: CanvasTextAlign = 'left', maxWidth?: number) {
    ctx.save()
    ctx.font = font
    ctx.textAlign = align
    ctx.lineJoin = 'round'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#120b1c'
    if (maxWidth !== undefined) ctx.strokeText(value, x, y, maxWidth)
    else ctx.strokeText(value, x, y)
    ctx.fillStyle = positive ? '#6cff97' : '#ff6c82'
    if (maxWidth !== undefined) ctx.fillText(value, x, y, maxWidth)
    else ctx.fillText(value, x, y)
    ctx.restore()
  }
  ctx.font = 'bold 19px sans-serif'
  ctx.textAlign = 'left'
  ctx.fillStyle = finish.color
  const finishLabel = card.grade === 'legendary' ? card.tierLabel : finish.label
  ctx.fillText(finishLabel.toLocaleUpperCase('fi'), 35, 54, 304)
  // 6 attached card rarity indicators in top-right corner (square 0 = weapon, 1..maxGearSlots = gear, >maxGearSlots = locked!)
  const slotColors = card.slotColors ?? [null, null, null, null, null, null]
  const maxGear = card.maxGearSlots ?? 5
  const slotCount = Math.max(6, slotColors.length)
  for (let i = 0; i < slotCount; i++) {
    const { x: sx, y: sy, size } = cardSlotRect(i)
    const col = slotColors[i]
    const isUnlockPreview = deltas?.unlockingSlotIndex === i
    const locked = !isUnlockPreview && i > maxGear
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(sx, sy, size, size, 4)
    if (isUnlockPreview) {
      // Radiant golden glow for the next equipment slot that unlocks on a successful fusion!
      ctx.shadowColor = '#ffd85e'
      ctx.shadowBlur = 16
      const grad = ctx.createLinearGradient(sx, sy, sx, sy + size)
      grad.addColorStop(0, '#fff7cc')
      grad.addColorStop(0.5, '#f6c24a')
      grad.addColorStop(1, '#b87616')
      ctx.fillStyle = grad
      ctx.fill()
      ctx.strokeStyle = '#fff9df'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.shadowBlur = 0
      // Crisp inner sparkle "+" emblem
      ctx.beginPath()
      ctx.moveTo(sx + size / 2, sy + 4)
      ctx.lineTo(sx + size / 2, sy + size - 4)
      ctx.moveTo(sx + 4, sy + size / 2)
      ctx.lineTo(sx + size - 4, sy + size / 2)
      ctx.strokeStyle = '#2d1804'
      ctx.lineWidth = 2
      ctx.stroke()
    } else if (col && !locked) {
      ctx.shadowColor = col
      ctx.shadowBlur = 10
      ctx.fillStyle = col
      ctx.fill()
      ctx.shadowBlur = 0
      // Crisp gem-like top highlight sheen
      ctx.fillStyle = 'rgba(255,255,255,0.48)'
      ctx.fillRect(sx + 3, sy + 3, 13, 4)
      ctx.strokeStyle = '#fff5e6'
      ctx.lineWidth = 1.5
      ctx.stroke()
    } else if (locked) {
      ctx.fillStyle = 'rgba(9, 6, 16, 0.72)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(84, 68, 104, 0.55)'
      ctx.lineWidth = 1.1
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(sx + 5, sy + 5)
      ctx.lineTo(sx + 14, sy + 14)
      ctx.moveTo(sx + 14, sy + 5)
      ctx.lineTo(sx + 5, sy + 14)
      ctx.strokeStyle = 'rgba(130, 108, 154, 0.55)'
      ctx.lineWidth = 1.3
      ctx.stroke()
    } else {
      ctx.fillStyle = '#150d24'
      ctx.fill()
      ctx.strokeStyle = i === 0 ? '#d8b778' : '#8a72a8'
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.font = 'bold 51px Georgia'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#fff4e5'
  const displayName = (card.upgradeLevel ?? 0) > 0 ? `${card.name} +${card.upgradeLevel}` : card.name
  ctx.fillText(displayName, 32, 102, 255)
  const hpLabel = card.condition.hp + '/' + card.condition.maximum + ' HP'
  if (deltas?.ranges?.hp) {
    const rStr = deltas.ranges.hp
    ctx.font = 'bold 19px sans-serif'
    const rWidth = Math.min(92, ctx.measureText(rStr).width)
    drawDelta(rStr, 475, 87, true, 'bold 19px sans-serif', 'right', 92)
    text(hpLabel, 475 - rWidth - 6, 88, 'bold 23px Georgia', '#ffd2cd', 'right')
  } else if (deltas?.hp) {
    const dStr = (deltas.hp > 0 ? '+' : '') + deltas.hp
    ctx.font = 'bold 23px sans-serif'
    const dWidth = ctx.measureText(dStr).width
    drawDelta(dStr, 475, 87, deltas.hp > 0, 'bold 23px sans-serif', 'right')
    text(hpLabel, 475 - dWidth - 7, 88, 'bold 27px Georgia', '#ffd2cd', 'right')
  } else {
    text(hpLabel, 475, 88, 'bold 30px Georgia', '#ffd2cd', 'right')
  }
  const roleLine = card.stats.role + '  ·  ' + card.element.label
  if (deltas?.role || deltas?.element) {
    text(roleLine, 32, 454, 'bold 21px Georgia', '#fff1db')
    ctx.font = 'bold 21px Georgia'
    const baseW = ctx.measureText(roleLine).width
    const change = ' → ' + [deltas.role, deltas.element].filter(Boolean).join(' · ')
    ctx.save()
    ctx.font = 'bold 18px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ffe08c'
    ctx.fillText(change, 32 + baseW + 4, 454, Math.max(80, 444 - baseW))
    ctx.restore()
  } else {
    text(roleLine, 32, 454, 'bold 24px Georgia', '#fff1db')
  }
  const stats: [string, string, number, string, string | undefined][] = [
    ['HYÖKK.', String(card.stats.attack), deltas?.attack ?? 0, '', deltas?.ranges?.attack],
    ['SUOJA', String(card.stats.shield), deltas?.shield ?? 0, '', deltas?.ranges?.shield],
    ['NOP.', String(card.stats.speed), deltas?.speed ?? 0, '', deltas?.ranges?.speed],
    ['KRIT.', (card.stats.guaranteedCritical ? 100 : card.stats.critical) + '%', card.stats.guaranteedCritical ? 0 : deltas?.critical ?? 0, '%', deltas?.ranges?.critical],
    ['PAR.', String(card.stats.heal), deltas?.heal ?? 0, '', deltas?.ranges?.heal],
  ]
  stats.forEach(([label, value, diff, suffix, rangeStr], i) => {
    const colX = 33 + i * 91
    if (rangeStr) {
      text(label, colX, 479, 'bold 15px sans-serif', '#d2becd')
      const valFont = i === 3 && value.length >= 4 ? 'bold 19px Georgia' : 'bold 22px Georgia'
      text(value, colX, 501, valFont, '#fff6e8')
      drawDelta(rangeStr, colX, 519, true, 'bold 15.5px sans-serif', 'left', 86)
    } else {
      text(label, colX, 483, 'bold 16px sans-serif', '#d2becd')
      if (diff !== 0) {
        const valFont = i === 3 && value.length >= 3 ? 'bold 20px Georgia' : 'bold 23px Georgia'
        text(value, colX, 511, valFont, '#fff6e8')
        ctx.font = valFont
        const valW = ctx.measureText(value).width
        const dStr = (diff > 0 ? '+' : '') + diff + suffix
        const dFont = suffix ? 'bold 16px sans-serif' : 'bold 19px sans-serif'
        drawDelta(dStr, colX + valW + 3, 510, diff > 0, dFont, 'left', Math.max(24, 86 - valW))
      } else {
        text(value, colX, 511, 'bold 28px Georgia', '#fff6e8')
      }
    }
  })

  // Printed Ultimate & Role Synergy typography natively integrated onto the cardstock (flat serif print, no 3D box!)
  ctx.save()
  ctx.fillStyle = finish.color
  ctx.globalAlpha = 0.45
  ctx.fillRect(33, 524, 446, 1.2)
  ctx.globalAlpha = 1
  if (card.hasUltimate && card.ultimateName) {
    const ultTitle = '✦ ' + card.ultimateName
    const escapedUlt = card.ultimateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const ultDesc = card.ultimateSummary
      .replace(new RegExp('^' + escapedUlt + '\\s*[:·-]?\\s*', 'i'), '')
      .replace(/^\((.+)\)$/, '$1')
      .trim()
    ctx.font = 'bold 17px Georgia'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#f6dfb4'
    ctx.fillText(ultTitle, 33, 546, 200)
    const ultW = Math.min(200, ctx.measureText(ultTitle).width)
    if (ultDesc) {
      ctx.font = '15px Georgia'
      ctx.fillStyle = '#dfd0e4'
      ctx.fillText(' · ' + ultDesc, 33 + ultW, 546, Math.max(80, 446 - ultW))
    }
  }
  const synY = card.hasUltimate && card.ultimateName ? 568 : 552
  if (card.stats.synergy) {
    ctx.font = 'italic bold 14.5px Georgia'
    ctx.fillStyle = '#bde5c2'
    ctx.fillText('◆ ' + card.stats.synergy, 33, synY, 446)
  } else {
    ctx.font = 'italic 13.5px Georgia'
    ctx.fillStyle = '#b9a6c4'
    const printed = fixedHero(card.name)
    ctx.fillText(printed ? `◆ ${printed.title} · Luontainen rooli: ${printed.affinity}`
      : '◆ Tarina vihjaa luontaisen roolin — löydä sopiva ase bonukseen', 33, synY, 446)
  }
  ctx.restore()

  ctx.fillStyle = finish.color
  ctx.fillRect(33, 581, 446, 1.5)
  const heroPerkLine = card.heroPerks?.join('  ·  ')
  if (heroPerkLine) {
    ctx.font = 'bold 16px Georgia'
    ctx.textAlign = 'left'
    ctx.fillStyle = finish.color
    ctx.fillText(heroPerkLine, 33, 602, 446)
  }
  const loreFont = 'italic 15.5px Georgia'
  ctx.font = loreFont
  let line = '', y = heroPerkLine ? 622 : 603, lineCount = 0
  for (const word of card.lore.split(' ')) {
    const candidate = line ? line + ' ' + word : word
    if (line && ctx.measureText(candidate).width > 444) {
      if (lineCount < (heroPerkLine ? 1 : 2)) {
        text(line, 33, y, loreFont, '#eee2db')
        y += 19
        lineCount++
        line = word
      } else {
        line = line.replace(/[.,;:\s]+$/, '') + '…'
        break
      }
    } else line = candidate
  }
  if (line) text(line, 33, y, loreFont, '#eee2db', 'left')
  const wear =
    card.condition.hp === 0
      ? 'KAATUNUT'
      : card.condition.infinite
        ? 'KESTO ∞'
        : card.condition.uses === 0
          ? 'HAJONNUT'
          : 'KESTO ' + card.condition.uses + '/' + card.condition.maxUses
  text(wear, 33, 686, 'bold 18px sans-serif', finish.color)
  if (card.player) {
    ctx.textAlign = 'right'
    ctx.font = '17px sans-serif'
    ctx.fillText('@' + card.player, 477, 686, 270)
  }
  if (raggedSeed !== undefined && damageWear > 0.04) {
    paintRaggedEdgeRim(ctx, damageWear, raggedSeed)
  }
  ctx.restore()
}

export function cardSlotRect(index: number) {
  return { x: 330 + index * 24, y: 35, size: 19 }
}
