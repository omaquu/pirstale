import type { Card } from './card'
import { finishes, maxUses } from './equipment.mjs'
import { stockTile } from './stock'
import { paintRaggedEdgeRim } from './wear'

export const faceSize = { width: 512, height: 720 }
export const imageWindow = { x: 23, y: 116, width: 466, height: 304 }
export const portraitWindow = { x: 71, y: 70, width: 370, height: 358 }
export const landscapeWindow = { x: 3, y: 90, width: 506, height: 354 }

export type CardStatDeltas = {
  hp?: number
  attack?: number
  shield?: number
  speed?: number
  critical?: number
  heal?: number
  role?: string
  element?: string
}

export function paintFace(
  ctx: CanvasRenderingContext2D,
  card: Card,
  angle = 0,
  wearOverride?: number,
  deltas?: CardStatDeltas,
  raggedSeed?: number,
) {
  const { width, height } = faceSize
  const finish = { color:card.tint, label:card.tierLabel + (card.grade === 'regular' ? '' : ' · '+finishes[card.grade].label) }
  const autoWear = Math.max(
    1 - card.condition.hp / Math.max(1, card.condition.maximum),
    ((maxUses - card.condition.uses) / maxUses) * 0.55,
  )
  const damageWear = Math.max(0, Math.min(1, wearOverride ?? autoWear))
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  function panel(x: number, y: number, w: number, h: number, r: number, color: string) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = color
    ctx.fill()
  }
  function text(value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
    ctx.font = font
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.fillText(value, x, y)
  }
  panel(2, 2, 508, 716, 25, finish.color)
  panel(10, 10, 492, 700, 19, '#211e2d')
  panel(17, 17, 478, 686, 14, '#34303e')
  panel(22, 21, 468, 402, 10, '#211d29')
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(2, 2, 508, 716, 25)
  ctx.clip()
  const grain = ctx.createPattern(stockTile(card.grade, angle), 'repeat')!
  ctx.fillStyle = grain
  ctx.globalAlpha = card.grade === 'regular' ? .48 : .76
  ctx.fillRect(0, 0, width, height)
  ctx.globalAlpha = .21
  ctx.strokeStyle = finish.color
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
  const { x, y: top, width: w, height: h } = imageWindow
  panel(x-5, top-5, w+10, h+10, 8, finish.color)
  panel(x-3, top-3, w+6, h+6, 6, '#17121c')
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  panel(x, top, w, h, 5, '#000')
  ctx.restore()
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
  ctx.fillText(finish.label.toLocaleUpperCase('fi'), 35, 54, 304)
  // 5 equipment slot rarity indicators in top-right corner (dark recessed square if empty, rarity color if equipped!)
  const slotColors = card.slotColors ?? [null, null, null, null, null]
  for (let i = 0; i < 5; i++) {
    const sx = 348 + i * 26
    const sy = 34
    const col = slotColors[i]
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(sx, sy, 20, 20, 4)
    if (col) {
      ctx.shadowColor = col
      ctx.shadowBlur = 9
      ctx.fillStyle = col
      ctx.fill()
      ctx.shadowBlur = 0
      // Crisp gem-like top highlight sheen
      ctx.fillStyle = 'rgba(255,255,255,0.42)'
      ctx.fillRect(sx + 3, sy + 3, 14, 4)
      ctx.strokeStyle = '#fff5e6'
      ctx.lineWidth = 1.4
      ctx.stroke()
    } else {
      ctx.fillStyle = '#120c1d'
      ctx.fill()
      ctx.strokeStyle = '#625076'
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.font = 'bold 51px Georgia'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#fff4e5'
  ctx.fillText(card.name, 32, 102, 255)
  const hpLabel = card.condition.hp + '/' + card.condition.maximum + ' HP'
  if (deltas?.hp) {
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
  const stats: [string, string, number, string][] = [
    ['HYÖKK.', String(card.stats.attack), deltas?.attack ?? 0, ''],
    ['SUOJA', String(card.stats.shield), deltas?.shield ?? 0, ''],
    ['NOP.', String(card.stats.speed), deltas?.speed ?? 0, ''],
    ['KRIT.', card.stats.critical + '%', deltas?.critical ?? 0, '%'],
    ['PAR.', String(card.stats.heal), deltas?.heal ?? 0, ''],
  ]
  stats.forEach(([label, value, diff, suffix], i) => {
    const colX = 33 + i * 91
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
  })

  // Printed Ultimate & Role Synergy ability banner directly ON the card face!
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(30, 523, 452, 52, 8)
  ctx.fillStyle = card.stats.synergy ? '#172826' : '#1b1427'
  ctx.fill()
  ctx.strokeStyle = card.stats.synergy ? '#7ee39b' : finish.color
  ctx.globalAlpha = card.stats.synergy ? 0.85 : 0.65
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.restore()

  const ultTitle = '⚡ ' + card.ultimateName
  const escapedUlt = card.ultimateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const ultDesc = card.ultimateSummary
    .replace(new RegExp('^' + escapedUlt + '\\s*[:·-]?\\s*', 'i'), '')
    .replace(/^\((.+)\)$/, '$1')
    .trim()
  ctx.save()
  ctx.font = 'bold 16px sans-serif'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffe28c'
  ctx.fillText(ultTitle, 40, 544, 195)
  const ultW = Math.min(195, ctx.measureText(ultTitle).width)
  if (ultDesc) {
    ctx.font = '14px sans-serif'
    ctx.fillStyle = '#eee2fa'
    ctx.fillText(' · ' + ultDesc, 40 + ultW, 544, Math.max(80, 434 - ultW))
  }
  if (card.stats.synergy) {
    ctx.font = 'bold 13.5px sans-serif'
    ctx.fillStyle = '#8ef8b0'
    ctx.fillText('✨ ' + card.stats.synergy, 40, 565, 434)
  } else {
    ctx.font = 'italic 12.5px sans-serif'
    ctx.fillStyle = '#c4b0d8'
    ctx.fillText('✦ Tarina vihjaa luontaisen roolin — löydä sopiva ase bonukseen', 40, 565, 434)
  }
  ctx.restore()

  ctx.fillStyle = finish.color
  ctx.fillRect(33, 584, 446, 2)
  const loreFont = 'italic 15.5px Georgia'
  ctx.font = loreFont
  let line = '', y = 605, lineCount = 0
  for (const word of card.lore.split(' ')) {
    const candidate = line ? line + ' ' + word : word
    if (line && ctx.measureText(candidate).width > 444) {
      if (lineCount < 2) {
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
  const wear = card.condition.hp === 0 ? 'KAATUNUT' : card.condition.uses === 0 ? 'HAJONNUT' : 'KESTO ' + card.condition.uses + '/' + maxUses
  text(wear, 33, 686, 'bold 18px sans-serif', finish.color)
  if (card.player) {
    ctx.textAlign = 'right'
    ctx.font = '17px sans-serif'
    ctx.fillText('@' + card.player, 477, 686, 270)
  }
  if (damageWear > 0.08) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(2, 2, 508, 716, 25)
    ctx.clip()
    // Authentic white cardstock fold creases along frame borders (Images 2 & 3 — no grey smudge!)
    const lines: [number, number, number, number][] = [
      [8, 78, 78, 12], [430, 10, 504, 88], [10, 628, 86, 708], [428, 708, 506, 620],
      [6, 488, 138, 548], [362, 565, 506, 492], [20, 665, 210, 588], [285, 595, 494, 680],
    ]
    const creases = Math.min(lines.length, Math.ceil(damageWear * lines.length))
    for (let i = 0; i < creases; i++) {
      const [x1, y1, x2, y2] = lines[i]
      const mx = (x1 + x2) / 2 + (i % 2 ? 9 : -9)
      const my = (y1 + y2) / 2 + 6
      ctx.strokeStyle = `rgba(14, 10, 20, ${(0.35 + damageWear * 0.35).toFixed(3)})`
      ctx.lineWidth = 2.0
      ctx.beginPath()
      ctx.moveTo(x1 + 1.5, y1 + 1.5); ctx.lineTo(mx + 1.5, my + 1.5); ctx.lineTo(x2 + 1.5, y2 + 1.5)
      ctx.stroke()
      ctx.strokeStyle = `rgba(248, 245, 238, ${(0.52 + damageWear * 0.42).toFixed(3)})`
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(x1, y1); ctx.lineTo(mx, my); ctx.lineTo(x2, y2)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (raggedSeed !== undefined && damageWear > 0.04) {
    paintRaggedEdgeRim(ctx, damageWear, raggedSeed)
  }
  ctx.restore()
}
