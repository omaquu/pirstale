import { CanvasTexture, SRGBColorSpace } from 'three'
import { paintFace } from '../cards/face'
import { pirstaleLogo } from '../cards/artUrls'
import { fixedHero } from '../cards/usvavala.mjs'
import { stockTile } from '../cards/stock'
import { paintRaggedEdgeRim, paintWearOverlay } from '../cards/wear'
import { finishes } from '../cards/equipment.mjs'
import type { BossKind, Card } from '../cards/card'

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

let ravenBack: HTMLImageElement | undefined
let backLogoImg: HTMLImageElement | undefined
if (typeof Image !== 'undefined') {
  ravenBack = new Image()
  ravenBack.src = `${import.meta.env.BASE_URL}cards/nyx/usvavala/reverse.webp`
  backLogoImg = new Image()
  backLogoImg.src = pirstaleLogo
}
const pendingBacks = new WeakMap<CanvasRenderingContext2D, Card>()

function paintPirstaleBackLogo(ctx: CanvasRenderingContext2D) {
  ctx.save()
  // Subtle dark medallion halo inside the eclipse so the Pirstale logo crest pops cleanly
  const halo = ctx.createRadialGradient(256, 360, 14, 256, 360, 130)
  halo.addColorStop(0, 'rgba(5, 12, 20, 0.78)')
  halo.addColorStop(0.65, 'rgba(5, 12, 20, 0.36)')
  halo.addColorStop(1, 'rgba(5, 12, 20, 0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(256, 360, 130, 0, Math.PI * 2)
  ctx.fill()

  if (backLogoImg && backLogoImg.complete && backLogoImg.naturalWidth > 0) {
    const aspect = backLogoImg.naturalWidth / Math.max(1, backLogoImg.naturalHeight)
    const maxW = 320
    const maxH = 156
    let drawW = maxW
    let drawH = drawW / aspect
    if (drawH > maxH) {
      drawH = maxH
      drawW = drawH * aspect
    }
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 3
    ctx.drawImage(backLogoImg, 256 - drawW / 2, 360 - drawH / 2, drawW, drawH)
  }
  ctx.restore()
}

export function paintCardBack(ctx: CanvasRenderingContext2D, card: Card, wear = 0, seed = 1, onDecoded?: () => void) {
  ctx.clearRect(0, 0, 512, 720)
  pendingBacks.delete(ctx)
  if (fixedHero(card.name)) {
    if (!ravenBack && typeof Image !== 'undefined') {
      ravenBack = new Image()
      ravenBack.src = `${import.meta.env.BASE_URL}cards/nyx/usvavala/reverse.webp`
    }
    if (!backLogoImg && typeof Image !== 'undefined') {
      backLogoImg = new Image()
      backLogoImg.src = pirstaleLogo
    }
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(2, 2, 508, 716, 26)
    ctx.clip()
    const scheduleRedraw = (img: HTMLImageElement) => {
      pendingBacks.set(ctx, card)
      img.addEventListener('load', () => {
        if (pendingBacks.get(ctx) !== card) return
        paintCardBack(ctx, card, wear, seed)
        onDecoded?.()
      }, { once: true })
    }
    if (ravenBack && ravenBack.complete && ravenBack.naturalWidth) {
      ctx.drawImage(ravenBack, 0, 0, 512, 720)
    } else {
      // Matching dark teal-gold placeholder while decoding — NEVER flashes the old purple card back!
      const bg = ctx.createLinearGradient(0, 0, 512, 720)
      bg.addColorStop(0, '#0a1c26')
      bg.addColorStop(0.5, '#061119')
      bg.addColorStop(1, '#0d222c')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 512, 720)
      if (ravenBack && !ravenBack.complete) scheduleRedraw(ravenBack)
    }
    if (backLogoImg && !backLogoImg.complete) scheduleRedraw(backLogoImg)
    paintPirstaleBackLogo(ctx)
    // Crisp rounded metallic gold border matching front card corners
    ctx.strokeStyle = 'rgba(232, 189, 102, 0.78)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.roundRect(3, 3, 506, 714, 25)
    ctx.stroke()
    if (wear > 0.04) {
      ctx.translate(512, 0)
      ctx.scale(-1, 1)
      paintWearOverlay(ctx, wear, seed, false, 0.35, false)
      paintRaggedEdgeRim(ctx, wear, seed)
    }
    ctx.restore()
    return
  }
  ctx.save()
  const accent = finishes[card.grade].color
  cardBorder(ctx, accent)

  // Rich embossed cardstock grain texture & swirling astral backdrop graphic across the entire card back!
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(18, 19, 476, 682, 20)
  ctx.clip()

  const grain = ctx.createPattern(stockTile(card.grade, 0.25), 'repeat')
  if (grain) {
    ctx.fillStyle = grain
    ctx.globalAlpha = card.grade === 'regular' ? 0.42 : 0.68
    ctx.fillRect(0, 0, 512, 720)
  }

  // Deep cosmic astral radial vignette glow behind central emblem
  ctx.globalAlpha = 1
  const aura = ctx.createRadialGradient(256, 330, 24, 256, 330, 320)
  aura.addColorStop(0, 'rgba(176, 108, 255, 0.34)')
  aura.addColorStop(0.42, 'rgba(92, 46, 152, 0.24)')
  aura.addColorStop(0.78, 'rgba(26, 16, 46, 0.36)')
  aura.addColorStop(1, 'rgba(10, 6, 20, 0.72)')
  ctx.fillStyle = aura
  ctx.fillRect(0, 0, 512, 720)

  // Ornate gothic diamond-lattice wallpaper pattern
  ctx.strokeStyle = 'rgba(168, 124, 214, 0.14)'
  ctx.lineWidth = 1.1
  for (let gx = -320; gx <= 820; gx += 32) {
    ctx.beginPath()
    ctx.moveTo(gx, 0)
    ctx.lineTo(gx + 360, 720)
    ctx.moveTo(gx + 360, 0)
    ctx.lineTo(gx, 720)
    ctx.stroke()
  }

  // Guilloche wave tapestry top & bottom ribbons
  ctx.strokeStyle = accent
  ctx.globalAlpha = 0.22
  ctx.lineWidth = 1.0
  for (let row = 0; row < 10; row++) {
    ctx.beginPath()
    for (let x = 18; x <= 494; x += 4) {
      const y = 42 + row * 6 + Math.sin(x / 18 + row * 0.5) * 6
      if (x === 18) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.beginPath()
    for (let x = 18; x <= 494; x += 4) {
      const y = 626 + row * 6 + Math.cos(x / 18 + row * 0.5) * 6
      if (x === 18) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // Filigree gothic corner brackets
  ctx.globalAlpha = 0.72
  ctx.strokeStyle = accent
  ctx.lineWidth = 2.0
  for (const [cx, cy, sx, sy] of [[34, 34, 1, 1], [478, 34, -1, 1], [34, 686, 1, -1], [478, 686, -1, -1]]) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sx, sy)
    ctx.beginPath()
    ctx.moveTo(0, 62); ctx.lineTo(0, 12); ctx.quadraticCurveTo(0, 0, 12, 0); ctx.lineTo(62, 0)
    ctx.moveTo(10, 44); ctx.lineTo(10, 14); ctx.lineTo(44, 10)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  // Central PIRSTALE Celestial Seal + 8-point astral star + crescent moon emblem
  ctx.save()
  ctx.translate(256, 326)
  // Top embossed title arc
  ctx.fillStyle = '#e9d3b0'
  ctx.font = 'bold 21px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText('P I R S T A L E', 0, -236)

  // 8-point filigree star behind rings
  ctx.strokeStyle = 'rgba(218, 174, 255, 0.36)'
  ctx.fillStyle = 'rgba(130, 74, 198, 0.22)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2
    const r = i % 2 === 0 ? 186 : 74
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.strokeStyle = '#8b5ea3'
  ctx.lineWidth = 2.2
  for (const radius of [92, 118, 148, 166]) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let i = 0; i < 24; i++) {
    ctx.save()
    ctx.rotate((i * Math.PI) / 12)
    diamond(ctx, 0, -156, i % 3 === 0 ? 11 : 4.5)
    ctx.fillStyle = i % 3 === 0 ? '#f0c8ff' : '#8e71a8'
    ctx.fill()
    ctx.restore()
  }
  // Glowing crescent moon + companion star
  const moonGrad = ctx.createLinearGradient(-60, -60, 48, 56)
  moonGrad.addColorStop(0, '#fff2ff')
  moonGrad.addColorStop(0.55, '#dcb0ff')
  moonGrad.addColorStop(1, '#9d68e0')
  ctx.fillStyle = moonGrad
  ctx.beginPath()
  ctx.arc(-12, 0, 60, Math.PI * 0.38, Math.PI * 1.62)
  ctx.bezierCurveTo(-29, -26, -29, 26, 10, 56)
  ctx.fill()
  ctx.fillStyle = '#ffe9b2'
  diamond(ctx, 40, -26, 20)
  ctx.fill()
  diamond(ctx, 22, 34, 9)
  ctx.fill()

  ctx.font = 'bold 26px Georgia, serif'
  ctx.fillStyle = '#f2ddf8'
  ctx.textAlign = 'center'
  ctx.fillText(card.player ? `@${card.player}` : card.stats.role, 0, 314, 397)
  ctx.fillStyle = '#d9c4e7'
  ctx.font = 'italic 16.5px Georgia, serif'
  const words = card.lore.split(' ')
  let line = ''
  let y = 204
  let lineCount = 0
  for (const word of words) {
    const proposed = line ? `${line} ${word}` : word
    if (line && ctx.measureText(proposed).width > 384) {
      if (lineCount < 2) {
        ctx.fillText(line, 0, y)
        y += 22
        lineCount++
        line = word
      } else {
        line = line.replace(/[.,;:\s]+$/, '') + '…'
        break
      }
    } else {
      line = proposed
    }
  }
  if (line) ctx.fillText(line, 0, y)
  ctx.restore()

  // Matching physical cardboard wear on the card back (ZERO wear on mint/intact cards!)
  if (wear > 0.04) {
    ctx.save()
    ctx.translate(512, 0)
    ctx.scale(-1, 1)
    paintWearOverlay(ctx, wear, seed, false, 0.35, false)
    paintRaggedEdgeRim(ctx, wear, seed)
    ctx.restore()
  }
  ctx.restore()
}

export function cardBack(card: Card, wear = 0, seed = 1) {
  const texture: CanvasTexture = drawTexture(512, 720, ctx => paintCardBack(ctx, card, wear, seed, () => { texture.needsUpdate = true }))
  return texture
}

function seededRng(seed: number) {
  let s = Math.floor(Math.abs(seed) * 9973 + 17) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Portrait-safe small light-reflective micro-scratches & frayed cardstock edges
export function cardWearOverlay(wear: number, seed = 1) {
  return drawTexture(512, 720, (ctx) => paintWearOverlay(ctx, wear, seed, true, 0.35, true))
}

// Translucent jagged crystalline frost glaze & ice-spike frame for Frozen cards!
export function cardFrostOverlay(seed = 1) {
  return drawTexture(512, 720, (ctx) => {
    ctx.clearRect(0, 0, 512, 720)
    const rand = seededRng(seed * 31.3 + 5)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(2, 2, 508, 716, 25)
    ctx.clip()

    // Cold translucent frost wash strongest around edges
    const grad = ctx.createRadialGradient(256, 360, 110, 256, 360, 410)
    grad.addColorStop(0, 'rgba(155, 232, 255, 0.18)')
    grad.addColorStop(0.65, 'rgba(110, 212, 255, 0.44)')
    grad.addColorStop(1, 'rgba(218, 250, 255, 0.86)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 720)

    // Faceted diagonal translucent ice planes
    const facets: [number, number][][] = [
      [[0, 0], [220, 0], [95, 195], [0, 140]],
      [[512, 0], [310, 0], [420, 210], [512, 165]],
      [[0, 720], [0, 510], [160, 560], [240, 720]],
      [[512, 720], [512, 495], [345, 575], [290, 720]],
      [[40, 220], [290, 150], [460, 310], [185, 385]],
      [[80, 440], [375, 385], [470, 540], [170, 560]],
    ]
    for (const poly of facets) {
      ctx.beginPath()
      ctx.moveTo(poly[0][0], poly[0][1])
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1])
      ctx.closePath()
      ctx.fillStyle = `rgba(215, 250, 255, ${(0.12 + rand() * 0.16).toFixed(3)})`
      ctx.fill()
      ctx.strokeStyle = 'rgba(235, 253, 255, 0.72)'
      ctx.lineWidth = 2.2
      ctx.stroke()
    }

    // Jagged ice crystal teeth growing inward from all 4 borders
    for (let i = 0; i < 28; i++) {
      const side = i % 4
      const t = rand()
      const reach = 26 + rand() * 52
      const half = 12 + rand() * 20
      ctx.beginPath()
      if (side === 0) {
        const x = t * 512
        ctx.moveTo(x - half, 0); ctx.lineTo(x + (rand() - 0.5) * 14, reach); ctx.lineTo(x + half, 0)
      } else if (side === 1) {
        const x = t * 512
        ctx.moveTo(x - half, 720); ctx.lineTo(x + (rand() - 0.5) * 14, 720 - reach); ctx.lineTo(x + half, 720)
      } else if (side === 2) {
        const y = t * 720
        ctx.moveTo(0, y - half); ctx.lineTo(reach, y + (rand() - 0.5) * 14); ctx.lineTo(0, y + half)
      } else {
        const y = t * 720
        ctx.moveTo(512, y - half); ctx.lineTo(512 - reach, y + (rand() - 0.5) * 14); ctx.lineTo(512, y + half)
      }
      ctx.closePath()
      ctx.fillStyle = `rgba(202, 246, 255, ${(0.35 + rand() * 0.35).toFixed(3)})`
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)'
      ctx.lineWidth = 1.6
      ctx.stroke()
    }

    // Bright icy specular glints
    for (let i = 0; i < 14; i++) {
      const gx = 35 + rand() * 442
      const gy = 35 + rand() * 650
      const r = 6 + rand() * 14
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(gx - r, gy); ctx.lineTo(gx + r, gy)
      ctx.moveTo(gx, gy - r); ctx.lineTo(gx, gy + r)
      ctx.stroke()
    }

    ctx.restore()
  })
}

export function tableInlay(bossId: BossKind = 'warden') {
  return drawTexture(1024, 1024, (ctx) => {
    ctx.translate(512, 512)
    if (bossId === 'warden') {
      // Dracolich Graveyard Krypta: spectral emerald-teal necromantic rune circle (Image 1!)
      const gradient = ctx.createRadialGradient(0, -40, 0, 0, 0, 475)
      gradient.addColorStop(0, '#4bf7c82c')
      gradient.addColorStop(0.62, '#1c887d22')
      gradient.addColorStop(1, '#10383a00')
      ctx.fillStyle = gradient
      ctx.fillRect(-512, -512, 1024, 1024)
      for (const radius of [128, 198, 252, 286, 344, 446, 472]) {
        ctx.strokeStyle = radius === 252 || radius === 446 ? '#54fbd0' : '#2a6f75'
        ctx.lineWidth = radius === 446 ? 5 : 2.2
        ctx.beginPath()
        ctx.arc(0, 0, radius, 0, Math.PI * 2)
        ctx.stroke()
      }
      for (let index = 0; index < 32; index++) {
        ctx.save()
        ctx.rotate((index * Math.PI) / 16)
        ctx.strokeStyle = index % 4 === 0 ? '#a8ffea' : '#40cdb3'
        ctx.fillStyle = '#5efcd3'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(0, -352)
        ctx.lineTo(0, -396)
        ctx.lineTo(index % 2 === 0 ? 13 : -13, -384)
        ctx.moveTo(-10, -368)
        ctx.lineTo(10, -378)
        ctx.stroke()
        diamond(ctx, 0, -425, index % 4 === 0 ? 11 : 4)
        ctx.fill()
        ctx.restore()
      }
      ctx.strokeStyle = '#6cfee0'
      ctx.lineWidth = 3.5
      for (let index = 0; index < 8; index++) {
        ctx.save()
        ctx.rotate((index * Math.PI) / 4)
        ctx.beginPath()
        ctx.moveTo(-42, -218)
        ctx.lineTo(0, -274)
        ctx.lineTo(42, -218)
        ctx.lineTo(0, -148)
        ctx.closePath()
        ctx.stroke()
        ctx.restore()
      }
      diamond(ctx, 0, 0, 114)
      ctx.stroke()
      diamond(ctx, 0, 0, 68)
      ctx.stroke()
      return
    }

    if (bossId === 'ember') {
      // Tuhkakuningas Volcanic Magma Citadel: molten amber-crimson caldera rune ring & lava fissures!
      const gradient = ctx.createRadialGradient(0, -35, 0, 0, 0, 480)
      gradient.addColorStop(0, '#ff6a1f3c')
      gradient.addColorStop(0.55, '#b8250a26')
      gradient.addColorStop(1, '#1a090600')
      ctx.fillStyle = gradient
      ctx.fillRect(-512, -512, 1024, 1024)
      // Cracked volcanic lava fissures radiating from caldera center
      const rand = seededRng(77.3)
      for (let i = 0; i < 14; i++) {
        const baseA = (i / 14) * Math.PI * 2 + (rand() - 0.5) * 0.16
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(Math.cos(baseA) * 76, Math.sin(baseA) * 76)
        for (let s = 1; s <= 6; s++) {
          const r = 76 + s * 62
          const a = baseA + (rand() - 0.5) * 0.11
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
        }
        ctx.strokeStyle = 'rgba(255, 86, 20, 0.38)'
        ctx.lineWidth = 7
        ctx.stroke()
        ctx.strokeStyle = 'rgba(255, 206, 98, 0.86)'
        ctx.lineWidth = 2.1
        ctx.stroke()
        ctx.restore()
      }
      for (const radius of [118, 224, 318, 438, 466]) {
        ctx.strokeStyle = radius === 438 || radius === 224 ? '#ff9638' : '#a83c18'
        ctx.lineWidth = radius === 438 ? 5.2 : 2.4
        ctx.beginPath()
        ctx.arc(0, 0, radius, 0, Math.PI * 2)
        ctx.stroke()
      }
      // Forge-anvil & volcanic crown glyphs around ring
      for (let index = 0; index < 24; index++) {
        ctx.save()
        ctx.rotate((index * Math.PI) / 12)
        ctx.fillStyle = index % 3 === 0 ? '#ffd87a' : '#ff6f28'
        ctx.strokeStyle = '#ff9c42'
        ctx.lineWidth = 2.6
        ctx.beginPath()
        ctx.moveTo(-12, -338)
        ctx.lineTo(0, -396)
        ctx.lineTo(12, -338)
        ctx.stroke()
        diamond(ctx, 0, -418, index % 3 === 0 ? 12 : 5)
        ctx.fill()
        ctx.restore()
      }
      // Central molten octagonal seal
      ctx.strokeStyle = '#ffc55a'
      ctx.lineWidth = 3.6
      ctx.beginPath()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const r = i % 2 === 0 ? 122 : 84
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.stroke()
      return
    }

    if (bossId === 'angler') {
      // Syvyysahven Abyssal Trench: concentric sonar/wave rings + glowing bioluminescent teal currents
      const gradient = ctx.createRadialGradient(0, -20, 0, 0, 0, 475)
      gradient.addColorStop(0, '#28e6ff2c')
      gradient.addColorStop(0.55, '#0b5b8c20')
      gradient.addColorStop(1, '#04142400')
      ctx.fillStyle = gradient
      ctx.fillRect(-512, -512, 1024, 1024)
      for (const [r, w, col] of [[448, 4.5, '#38ecff'], [376, 2.2, '#229ec4'], [290, 2.4, '#44f2ff99'], [195, 2.0, '#28b4d888'], [104, 3.0, '#6cf8ff']] as const) {
        ctx.strokeStyle = col
        ctx.lineWidth = w
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      for (let i = 0; i < 16; i++) {
        ctx.save()
        ctx.rotate((i * Math.PI) / 8)
        ctx.strokeStyle = '#48f0ff88'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(0, -125)
        ctx.quadraticCurveTo(28, -240, 0, -370)
        ctx.stroke()
        diamond(ctx, 0, -412, i % 2 === 0 ? 11 : 5)
        ctx.fillStyle = i % 2 === 0 ? '#6ef8ff' : '#2eaad8'
        ctx.fill()
        ctx.restore()
      }
      return
    }

    if (bossId === 'wasp') {
      // Ampiaiskuningatar Hive: golden honeycomb hex seal + venomous lime runes
      const gradient = ctx.createRadialGradient(0, -20, 0, 0, 0, 475)
      gradient.addColorStop(0, '#ffd83b28')
      gradient.addColorStop(0.55, '#66b81818')
      gradient.addColorStop(1, '#120f0500')
      ctx.fillStyle = gradient
      ctx.fillRect(-512, -512, 1024, 1024)
      for (const [r, w, col] of [[448, 4.5, '#ffd844'], [366, 2.4, '#92e832'], [264, 2.6, '#ffcb3899'], [152, 3.0, '#ffe166']] as const) {
        ctx.strokeStyle = col
        ctx.lineWidth = w
        ctx.beginPath()
        for (let s = 0; s < 6; s++) {
          const a = (s / 6) * Math.PI * 2 - Math.PI / 6
          if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
        }
        ctx.closePath()
        ctx.stroke()
      }
      for (let i = 0; i < 12; i++) {
        ctx.save()
        ctx.rotate((i * Math.PI) / 6)
        diamond(ctx, 0, -408, i % 2 === 0 ? 12 : 6)
        ctx.fillStyle = i % 2 === 0 ? '#ffe052' : '#8ef028'
        ctx.fill()
        ctx.restore()
      }
      return
    }

    // Varjolukki Spider Cavern: glowing ice-blue cobweb spokes + neon crimson-magenta runes (Image 3!)
    const gradient = ctx.createRadialGradient(0, -30, 0, 0, 0, 475)
    gradient.addColorStop(0, '#ff3e8a26')
    gradient.addColorStop(0.58, '#4f6ee820')
    gradient.addColorStop(1, '#120d2600')
    ctx.fillStyle = gradient
    ctx.fillRect(-512, -512, 1024, 1024)
    const spokes = 16
    ctx.strokeStyle = '#7bd4ff99'
    ctx.lineWidth = 2.4
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(Math.cos(a) * 462, Math.sin(a) * 462)
      ctx.stroke()
    }
    for (const r of [96, 164, 232, 304, 380, 448]) {
      ctx.strokeStyle = r === 448 || r === 232 ? '#ff5ca3' : '#79d0ffbb'
      ctx.lineWidth = r === 448 ? 4.5 : 2.2
      ctx.beginPath()
      for (let i = 0; i <= spokes; i++) {
        const a0 = (i / spokes) * Math.PI * 2
        const a1 = ((i + 1) / spokes) * Math.PI * 2
        const am = (a0 + a1) * 0.5
        if (i === 0) ctx.moveTo(Math.cos(a0) * r, Math.sin(a0) * r)
        ctx.quadraticCurveTo(Math.cos(am) * r * 0.88, Math.sin(am) * r * 0.88, Math.cos(a1) * r, Math.sin(a1) * r)
      }
      ctx.stroke()
    }
    for (let i = 0; i < 16; i++) {
      ctx.save()
      ctx.rotate((i * Math.PI) / 8)
      diamond(ctx, 0, -412, i % 2 === 0 ? 11 : 5)
      ctx.fillStyle = i % 2 === 0 ? '#ff62ab' : '#9ee5ff'
      ctx.fill()
      ctx.restore()
    }
  })
}
