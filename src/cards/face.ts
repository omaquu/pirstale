import type { Card } from './card'
import { finishes, maxUses } from './equipment.mjs'
import { stockTile } from './stock'

export const faceSize = { width: 512, height: 720 }
export const imageWindow = { x: 23, y: 121, width: 466, height: 343 }
export const portraitWindow = { x: 71, y: 75, width: 370, height: 399 }
export const landscapeWindow = { x: 3, y: 96, width: 506, height: 393 }

export function paintFace(ctx: CanvasRenderingContext2D, card: Card, angle = 0, wearOverride?: number) {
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
  panel(22, 21, 468, 442, 10, '#211d29')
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
  text(finish.label.toLocaleUpperCase('fi'), 35, 54, 'bold 19px sans-serif', finish.color)
  text(card.name, 32, 102, 'bold 51px Georgia', '#fff4e5')
  text(card.condition.hp + '/' + card.condition.maximum + ' HP', 475, 88, 'bold 30px Georgia', '#ffd2cd', 'right')
  text(card.stats.role + '  ·  ' + card.element.label, 32, 502, 'bold 25px Georgia', '#fff1db')
  const stats = [['HYÖKK.',card.stats.attack],['SUOJA',card.stats.shield],['NOP.',card.stats.speed],
    ['KRIT.',card.stats.critical + '%'],['PAR.',card.stats.heal]]
  stats.forEach(([label, value], i) => {
    const x = 33 + i * 91
    text(String(label), x, 533, 'bold 17px sans-serif', '#d2becd')
    text(String(value), x, 562, 'bold 29px Georgia', '#fff6e8')
  })
  ctx.fillStyle = finish.color
  ctx.fillRect(33, 575, 446, 2)
  ctx.font = 'italic 21px Georgia'
  let line = '', y = 604
  for (const word of card.lore.split(' ')) {
    const candidate = line ? line + ' ' + word : word
    if (line && ctx.measureText(candidate).width > 445) {
      text(line, 33, y, 'italic 21px Georgia', '#eee2db')
      y += 24
      line = word
    } else line = candidate
  }
  text(line, 33, y, 'italic 21px Georgia', '#eee2db')
  const wear = card.condition.hp === 0 ? 'KAATUNUT' : card.condition.uses === 0 ? 'HAJONNUT' : 'KESTO ' + card.condition.uses + '/' + maxUses
  text(wear, 33, 686, 'bold 18px sans-serif', finish.color)
  if (card.player) {
    ctx.textAlign = 'right'
    ctx.font = '17px sans-serif'
    ctx.fillText('@' + card.player, 477, 686, 270)
  }
  if (damageWear > 0.05) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(2, 2, 508, 716, 25)
    ctx.clip()
    const edgeGrad = ctx.createRadialGradient(width / 2, height / 2, 180, width / 2, height / 2, 430)
    edgeGrad.addColorStop(0, 'rgba(18, 9, 14, 0)')
    edgeGrad.addColorStop(1, `rgba(18, 9, 14, ${(damageWear * 0.65).toFixed(3)})`)
    ctx.fillStyle = edgeGrad
    ctx.fillRect(0, 0, width, height)
    ctx.strokeStyle = `rgba(215, 168, 118, ${(0.25 + damageWear * 0.48).toFixed(3)})`
    ctx.lineWidth = 1.6
    const creases = Math.min(8, Math.ceil(damageWear * 8))
    const lines: [number, number, number, number][] = [
      [8, 62, 54, 14], [454, 12, 504, 72], [14, 648, 72, 708], [442, 706, 506, 636],
      [6, 320, 42, 355], [468, 390, 506, 432], [18, 190, 46, 224], [472, 210, 504, 248],
    ]
    for (let i = 0; i < creases; i++) {
      const [x1, y1, x2, y2] = lines[i]
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo((x1 + x2) / 2 + (i % 2 ? 7 : -7), (y1 + y2) / 2 + 5)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()
}
