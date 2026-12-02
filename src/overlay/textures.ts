import { CanvasTexture, SRGBColorSpace } from 'three'
import { paintFace } from '../cards/face'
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

function seededRng(seed: number) {
  let s = Math.floor(Math.abs(seed) * 9973 + 17) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Authentic damaged trading-card fold creases, spiderweb cracks & frayed white paper edges (Images 2 & 3!)
export function cardWearOverlay(wear: number, seed = 1) {
  return drawTexture(512, 720, (ctx) => {
    ctx.clearRect(0, 0, 512, 720)
    if (wear <= 0.04) return
    const rand = seededRng(seed * 13.7 + 1)

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(2, 2, 508, 716, 25)
    ctx.clip()

    function creasePath(pts: [number, number][], width: number, alpha: number) {
      if (pts.length < 2) return
      // Subtle translucent paper-scuff halo along the fold
      ctx.save()
      ctx.lineJoin = 'bevel'
      ctx.lineCap = 'round'
      ctx.strokeStyle = `rgba(244, 240, 232, ${(alpha * 0.24).toFixed(3)})`
      ctx.lineWidth = width * 3.8
      ctx.beginPath()
      ctx.moveTo(pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
      ctx.stroke()
      // Dark 1px shadow trough right next to the crease so it reads 3D bent
      ctx.strokeStyle = `rgba(14, 10, 22, ${(alpha * 0.58).toFixed(3)})`
      ctx.lineWidth = width * 1.15
      ctx.beginPath()
      ctx.moveTo(pts[0][0] + 1.5, pts[0][1] + 1.8)
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + 1.5, pts[i][1] + 1.8)
      ctx.stroke()
      // Sharp bright white exposed cardstock fiber crack line!
      ctx.strokeStyle = `rgba(248, 245, 238, ${Math.min(0.96, alpha).toFixed(3)})`
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
      ctx.stroke()
      ctx.restore()
    }

    function jaggedLine(x0: number, y0: number, x1: number, y1: number, segs: number, jitter: number): [number, number][] {
      const pts: [number, number][] = [[x0, y0]]
      for (let i = 1; i < segs; i++) {
        const u = i / segs
        pts.push([
          x0 + (x1 - x0) * u + (rand() - 0.5) * jitter,
          y0 + (y1 - y0) * u + (rand() - 0.5) * jitter,
        ])
      }
      pts.push([x1, y1])
      return pts
    }

    // Progressive fold & crack network (appears stage by stage as wear rises!)
    const mainCreases: { minWear: number; pts: [number, number][]; w: number; a: number }[] = [
      // Stage 1: Diagonal corner bends & hairline creases
      { minWear: 0.10, pts: jaggedLine(0, 145, 165, 0, 5, 10), w: 1.6, a: 0.78 },
      { minWear: 0.16, pts: jaggedLine(370, 720, 512, 560, 5, 11), w: 1.7, a: 0.80 },
      // Stage 2: Deep crossing diagonal & horizontal folds right across the card face!
      { minWear: 0.28, pts: jaggedLine(0, 410, 512, 340, 8, 16), w: 2.1, a: 0.88 },
      { minWear: 0.36, pts: jaggedLine(88, 0, 430, 720, 9, 18), w: 2.0, a: 0.86 },
      { minWear: 0.44, pts: jaggedLine(512, 165, 120, 610, 8, 18), w: 1.8, a: 0.84 },
      // Stage 3: Branching spiderweb cracks across portrait & stats (Images 2 & 3!)
      { minWear: 0.52, pts: jaggedLine(235, 25, 95, 510, 7, 15), w: 2.2, a: 0.90 },
      { minWear: 0.58, pts: jaggedLine(265, 12, 495, 255, 6, 14), w: 1.8, a: 0.86 },
      { minWear: 0.64, pts: jaggedLine(0, 260, 345, 490, 7, 16), w: 1.9, a: 0.88 },
      { minWear: 0.70, pts: jaggedLine(18, 635, 340, 415, 6, 14), w: 2.3, a: 0.92 },
      // Stage 4: Heavy shatter spiderweb creases across entire card
      { minWear: 0.78, pts: jaggedLine(310, 0, 210, 720, 9, 22), w: 2.4, a: 0.94 },
      { minWear: 0.84, pts: jaggedLine(0, 545, 512, 455, 8, 18), w: 2.2, a: 0.92 },
      { minWear: 0.90, pts: jaggedLine(480, 40, 24, 340, 7, 18), w: 2.1, a: 0.92 },
    ]

    for (const c of mainCreases) {
      if (wear >= c.minWear) {
        const strength = Math.min(1, 0.55 + (wear - c.minWear) * 1.4)
        creasePath(c.pts, c.w * (0.75 + strength * 0.35), c.a * strength)
      }
    }

    // Crisp white cardstock edge scuffing & whitening along all 4 rims (Image 3!)
    const scuffs = Math.round(wear * 65)
    for (let i = 0; i < scuffs; i++) {
      const side = i % 4
      const pos = rand()
      const len = 8 + rand() * (22 + wear * 28)
      const thick = 2 + rand() * (3 + wear * 5)
      ctx.fillStyle = `rgba(246, 243, 236, ${(0.38 + rand() * 0.52 * wear).toFixed(3)})`
      if (side === 0) ctx.fillRect(pos * 480, 2, len, thick)
      else if (side === 1) ctx.fillRect(pos * 480, 718 - thick, len, thick)
      else if (side === 2) ctx.fillRect(2, pos * 690, thick, len)
      else ctx.fillRect(510 - thick, pos * 690, thick, len)
    }

    // Corner whitening / frayed peel at high damage (Image 2 bottom-left & top V-rip!)
    if (wear >= 0.48) {
      const a = Math.min(0.95, (wear - 0.42) * 1.65)
      ctx.fillStyle = `rgba(246, 242, 234, ${a.toFixed(3)})`
      // Top-center V-notch white paper tear rim
      ctx.beginPath()
      ctx.moveTo(212, 0)
      ctx.lineTo(246, 28 + wear * 34)
      ctx.lineTo(278, 0)
      ctx.closePath()
      ctx.fill()
      // Bottom-left frayed white cardstock corner
      ctx.beginPath()
      ctx.moveTo(0, 625 - wear * 35)
      ctx.lineTo(38 + wear * 32, 682)
      ctx.lineTo(66 + wear * 24, 720)
      ctx.lineTo(0, 720)
      ctx.closePath()
      ctx.fill()
    }

    ctx.restore()
  })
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
