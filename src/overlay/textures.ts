import { CanvasTexture, SRGBColorSpace } from 'three'
import { paintFace } from '../cards/face'
import { finishes } from '../cards/equipment.mjs'
import type { Card } from '../cards/card'

export function drawTexture(
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D ei ole käytettävissä.')
  paint(context)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - radius)
  ctx.lineTo(x + radius * 0.62, y)
  ctx.lineTo(x, y + radius)
  ctx.lineTo(x - radius * 0.62, y)
  ctx.closePath()
}

function cardBorder(ctx: CanvasRenderingContext2D, accent: string) {
  ctx.beginPath()
  ctx.roundRect(4, 4, 504, 712, 29)
  const base = ctx.createLinearGradient(0, 0, 460, 720)
  base.addColorStop(0, '#241436')
  base.addColorStop(0.52, '#100b1f')
  base.addColorStop(1, '#201333')
  ctx.fillStyle = base
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = accent
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(18, 19, 476, 682, 20)
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#665281'
  ctx.stroke()
  for (const x of [26, 486]) {
    for (const y of [28, 692]) {
      ctx.fillStyle = '#f1c7ff'
      diamond(ctx, x, y, 7)
      ctx.fill()
    }
  }
}

export function cardFront(card: Card, wear = 0) {
  return drawTexture(512, 720, (ctx) => paintFace(ctx, card, 0, wear))
}

export function cardBack(card: Card) {
  return drawTexture(512, 720, (ctx) => {
    cardBorder(ctx, finishes[card.grade].color)
    ctx.translate(256, 343)
    ctx.strokeStyle = '#654276'
    ctx.lineWidth = 2
    for (const radius of [109, 136, 156]) {
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (let i = 0; i < 24; i++) {
      ctx.save()
      ctx.rotate(i * Math.PI / 12)
      diamond(ctx, 0, -156, i % 3 === 0 ? 10 : 4)
      ctx.fillStyle = i % 3 === 0 ? '#d9a1f3' : '#79608f'
      ctx.fill()
      ctx.restore()
    }
    ctx.fillStyle = '#ddadff'
    ctx.beginPath()
    ctx.arc(-12, 0, 60, Math.PI * 0.38, Math.PI * 1.62)
    ctx.bezierCurveTo(-29, -26, -29, 26, 10, 56)
    ctx.fill()
    diamond(ctx, 40, -26, 20)
    ctx.fill()
    ctx.font = 'bold 31px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(card.player ? `@${card.player}` : card.stats.role, 0, 243, 397)
    ctx.fillStyle = '#d9c4e7'
    ctx.font = '19px Georgia, serif'
    const words = card.lore.split(' ')
    let line = ''
    let y = 172
    for (const word of words) {
      const proposed = line ? `${line} ${word}` : word
      if (ctx.measureText(proposed).width > 380) {
        ctx.fillText(line, 0, y)
        y += 22
        line = word
      } else {
        line = proposed
      }
    }
    ctx.fillText(line, 0, y)
  })
}

export function tableInlay() {
  return drawTexture(1024, 1024, (ctx) => {
    ctx.translate(512, 512)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 475)
    gradient.addColorStop(0, '#b36df62b')
    gradient.addColorStop(0.65, '#7547dd29')
    gradient.addColorStop(1, '#7547dd00')
    ctx.fillStyle = gradient
    ctx.fillRect(-512, -512, 1024, 1024)
    for (const radius of [124, 198, 250, 282, 339, 445, 474]) {
      ctx.strokeStyle = radius === 250 || radius === 445 ? '#bb80f4' : '#694f9b'
      ctx.lineWidth = radius === 445 ? 5 : 2
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (let index = 0; index < 32; index++) {
      ctx.save()
      ctx.rotate(index * Math.PI / 16)
      ctx.strokeStyle = index % 4 === 0 ? '#e5acf8' : '#ae73e5'
      ctx.fillStyle = '#d19af5'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, -351)
      ctx.lineTo(0, -394)
      ctx.lineTo(index % 2 === 0 ? 12 : -12, -383)
      ctx.moveTo(-10, -366)
      ctx.lineTo(10, -376)
      ctx.stroke()
      diamond(ctx, 0, -425, index % 4 === 0 ? 11 : 4)
      ctx.fill()
      ctx.restore()
    }
    ctx.strokeStyle = '#d698ff'
    ctx.lineWidth = 4
    for (let index = 0; index < 8; index++) {
      ctx.save()
      ctx.rotate(index * Math.PI / 4)
      ctx.beginPath()
      ctx.moveTo(-46, -221)
      ctx.lineTo(0, -266)
      ctx.lineTo(46, -221)
      ctx.lineTo(0, -149)
      ctx.closePath()
      ctx.stroke()
      ctx.restore()
    }
    diamond(ctx, 0, 0, 114)
    ctx.stroke()
    diamond(ctx, 0, 0, 70)
    ctx.stroke()
  })
}
