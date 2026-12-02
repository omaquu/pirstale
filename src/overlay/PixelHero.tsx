import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, NearestFilter, Sprite, SRGBColorSpace } from 'three'
import type { Draft } from '../cards/card'

const W = 72
const H = 72
const OUTLINE = 0xff1f0b12 // ABGR little-endian for #120b1f

function packHex(hex: string, alpha = 255): number {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return ((alpha & 255) << 24) | (b << 16) | (g << 8) | r
}

type HeroPalette = {
  hairDark: number
  hairMid: number
  hairHi: number
  eye: number
  skin: number
  skinShade: number
  outfitDark: number
  outfitMid: number
  outfitTrim: number
}

const PALETTES: Record<string, HeroPalette> = {
  Lilith: {
    hairDark: packHex('#14101d'),
    hairMid: packHex('#281f38'),
    hairHi: packHex('#664c8c'),
    eye: packHex('#ff4f9e'),
    skin: packHex('#fae1dc'),
    skinShade: packHex('#d8b0ad'),
    outfitDark: packHex('#161221'),
    outfitMid: packHex('#2e2540'),
    outfitTrim: packHex('#f2ecff'),
  },
  Nyx: {
    hairDark: packHex('#1b1230'),
    hairMid: packHex('#442d73'),
    hairHi: packHex('#9973e6'),
    eye: packHex('#d47dff'),
    skin: packHex('#f7dfd9'),
    skinShade: packHex('#d4aeb0'),
    outfitDark: packHex('#1e1530'),
    outfitMid: packHex('#3b285c'),
    outfitTrim: packHex('#e2c8ff'),
  },
  Vesper: {
    hairDark: packHex('#25273d'),
    hairMid: packHex('#545b82'),
    hairHi: packHex('#a6b4e6'),
    eye: packHex('#66e4ff'),
    skin: packHex('#f7e2de'),
    skinShade: packHex('#d1b2b8'),
    outfitDark: packHex('#1d2036'),
    outfitMid: packHex('#373e63'),
    outfitTrim: packHex('#bfe8ff'),
  },
  Lyra: {
    hairDark: packHex('#4d2219'),
    hairMid: packHex('#9c4a2b'),
    hairHi: packHex('#eb975e'),
    eye: packHex('#58e8a8'),
    skin: packHex('#fae2d6'),
    skinShade: packHex('#d6ad9e'),
    outfitDark: packHex('#261829'),
    outfitMid: packHex('#4d2f45'),
    outfitTrim: packHex('#ffe2ad'),
  },
  Selene: {
    hairDark: packHex('#566180'),
    hairMid: packHex('#a6b4d6'),
    hairHi: packHex('#eef4ff'),
    eye: packHex('#7ad4ff'),
    skin: packHex('#f9e4e2'),
    skinShade: packHex('#d4b4bc'),
    outfitDark: packHex('#1d2138'),
    outfitMid: packHex('#384066'),
    outfitTrim: packHex('#e8f6ff'),
  },
  Iris: {
    hairDark: packHex('#173142'),
    hairMid: packHex('#2c6b82'),
    hairHi: packHex('#73d4e0'),
    eye: packHex('#ffd166'),
    skin: packHex('#f7e1d7'),
    skinShade: packHex('#cfaea4'),
    outfitDark: packHex('#162433'),
    outfitMid: packHex('#2c4761'),
    outfitTrim: packHex('#c8f7ff'),
  },
  Astra: {
    hairDark: packHex('#754d1b'),
    hairMid: packHex('#cf993e'),
    hairHi: packHex('#ffe499'),
    eye: packHex('#66c8ff'),
    skin: packHex('#fbe3d9'),
    skinShade: packHex('#d6b1a5'),
    outfitDark: packHex('#2c1d3b'),
    outfitMid: packHex('#573c73'),
    outfitTrim: packHex('#fff1bd'),
  },
  Mira: {
    hairDark: packHex('#5e1d3d'),
    hairMid: packHex('#b84479'),
    hairHi: packHex('#ff9ec8'),
    eye: packHex('#ff70b8'),
    skin: packHex('#fce2de'),
    skinShade: packHex('#d8b1b4'),
    outfitDark: packHex('#29162a'),
    outfitMid: packHex('#4f2b52'),
    outfitTrim: packHex('#ffd4ec'),
  },
}

const C = {
  white: packHex('#ffffff'),
  silver: packHex('#d9e1f2'),
  silverDark: packHex('#7e8ca8'),
  gold: packHex('#ffd266'),
  goldDark: packHex('#b37b22'),
  crimson: packHex('#e63956'),
  crimsonHi: packHex('#ff7a92'),
  cyan: packHex('#66f2ff'),
  cyanDark: packHex('#268fb8'),
  violet: packHex('#b86bff'),
  violetDark: packHex('#54268a'),
  batDark: packHex('#261438'),
  batMid: packHex('#5a2d82'),
  batHi: packHex('#9c5ad4'),
  angelDark: packHex('#b0bed6'),
  angelMid: packHex('#e4ecfa'),
  angelHi: packHex('#ffffff'),
  foxDark: packHex('#9c3b16'),
  foxMid: packHex('#e66c27'),
  foxHi: packHex('#ffad52'),
  hoodieDark: packHex('#221636'),
  hoodieMid: packHex('#3f2961'),
  hoodieHi: packHex('#7652a8'),
  bootDark: packHex('#181324'),
  bootMid: packHex('#322947'),
  pink: packHex('#ff8fb8'),
  iceA: packHex('#5ccdff', 175),
  iceB: packHex('#baf2ff', 210),
  iceC: packHex('#ffffff', 235),
  star: packHex('#ffe65c'),
  fireA: packHex('#ff6a1a'),
  fireB: packHex('#ffd84d'),
}

class PixelCanvas {
  buf = new Uint32Array(W * H)

  clear() {
    this.buf.fill(0)
  }

  px(x: number, y: number, col: number) {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || ix >= W || iy < 0 || iy >= H) return
    const a = col >>> 24
    if (a === 255) {
      this.buf[iy * W + ix] = col
    } else if (a > 0) {
      const idx = iy * W + ix
      const dst = this.buf[idx]
      if ((dst >>> 24) === 0) {
        this.buf[idx] = col
      } else {
        const f = a / 255
        const r = Math.round((col & 255) * f + (dst & 255) * (1 - f))
        const g = Math.round(((col >> 8) & 255) * f + ((dst >> 8) & 255) * (1 - f))
        const b = Math.round(((col >> 16) & 255) * f + ((dst >> 16) & 255) * (1 - f))
        this.buf[idx] = (Math.max(a, dst >>> 24) << 24) | (b << 16) | (g << 8) | r
      }
    }
  }

  rect(x: number, y: number, w: number, h: number, col: number) {
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    const x1 = Math.round(x + w)
    const y1 = Math.round(y + h)
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.px(xx, yy, col)
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, col: number) {
    const x0 = Math.floor(cx - rx)
    const x1 = Math.ceil(cx + rx)
    const y0 = Math.floor(cy - ry)
    const y1 = Math.ceil(cy + ry)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / Math.max(0.5, rx)
        const dy = (y - cy) / Math.max(0.5, ry)
        if (dx * dx + dy * dy <= 1.0) this.px(x, y, col)
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, col: number, thick = 1) {
    const dx = x1 - x0
    const dy = y1 - y0
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.4))
    const r = Math.max(0, (thick - 1) * 0.5)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const x = x0 + dx * u
      const y = y0 + dy * u
      if (r <= 0.1) this.px(x, y, col)
      else this.ellipse(x, y, r, r, col)
    }
  }

  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, col: number) {
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)))
    const maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)))
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)))
    const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)))
    const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0)
    if (Math.abs(area) < 1e-4) return
    const sign = area > 0 ? 1 : -1
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w0 = ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)) * sign
        const w1 = ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) * sign
        const w2 = ((x0 - x2) * (y - y2) - (y0 - y2) * (x - x2)) * sign
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) this.px(x, y, col)
      }
    }
  }

  applyOutline(outlineCol = OUTLINE) {
    const copy = new Uint32Array(this.buf)
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const idx = y * W + x
        if ((copy[idx] >>> 24) >= 180) continue
        if (
          (copy[idx - 1] >>> 24) >= 200 ||
          (copy[idx + 1] >>> 24) >= 200 ||
          (copy[idx - W] >>> 24) >= 200 ||
          (copy[idx + W] >>> 24) >= 200
        ) {
          this.buf[idx] = outlineCol
        }
      }
    }
  }

  tintFlash(hex: string, amount: number) {
    const col = packHex(hex)
    const tr = col & 255
    const tg = (col >> 8) & 255
    const tb = (col >> 16) & 255
    for (let i = 0; i < this.buf.length; i++) {
      const p = this.buf[i]
      const a = p >>> 24
      if (a < 20) continue
      const r = Math.round((p & 255) * (1 - amount) + tr * amount)
      const g = Math.round(((p >> 8) & 255) * (1 - amount) + tg * amount)
      const b = Math.round(((p >> 16) & 255) * (1 - amount) + tb * amount)
      this.buf[i] = (a << 24) | (b << 16) | (g << 8) | r
    }
  }
}

function drawWings(p: PixelCanvas, kind: string | null, cx: number, cy: number, flap: number, backView: boolean) {
  if (!kind) return
  for (const s of [-1, 1]) {
    const spreadX = backView ? 1.05 : 0.96
    const tipX = cx + s * (22 + flap * 3.5) * spreadX
    const tipY = cy - 11 + flap * 9.5
    const midX = cx + s * (12 + flap * 1.5) * spreadX
    const midY = cy - 6 + flap * 5.2
    const lowX = cx + s * (17 + flap * 2.0) * spreadX
    const lowY = cy + 6 + flap * 6.5

    if (kind === 'bat') {
      // Ribbed dark-violet leather bat wing membrane with scalloped lobes!
      p.tri(cx + s * 3, cy - 1, midX, midY, lowX, lowY, C.batDark)
      p.tri(midX, midY, tipX, tipY, lowX, lowY, C.batMid)
      p.tri(cx + s * 3, cy + 4, cx + s * 9, cy + 8 + flap * 3, lowX, lowY, C.batDark)
      // Highlight web crease & wing finger bones
      p.line(cx + s * 3, cy, midX, midY, C.batHi, 2)
      p.line(midX, midY, tipX, tipY, C.batHi, 2)
      p.line(midX, midY, lowX, lowY, C.batHi, 1)
      p.line(midX, midY, cx + s * 11, cy + 9 + flap * 4, C.batHi, 1)
      // Tiny claw spur at wing bend
      p.px(midX, midY - 2, C.silver)
    } else if (kind === 'angel') {
      // Multi-tiered feathered angel wings fanning smoothly with flap!
      p.tri(cx + s * 3, cy - 2, midX, midY - 2, tipX, tipY, C.angelMid)
      p.tri(cx + s * 3, cy + 2, midX, midY, lowX, lowY + 2, C.angelDark)
      // Individual layered feathers along trailing edge
      for (let f = 0; f < 5; f++) {
        const u = f / 4
        const fx0 = cx + s * (6 + u * 13) * spreadX
        const fy0 = cy - 3 - u * 6 + flap * (3 + u * 6)
        const fx1 = fx0 + s * (5 + (1 - u) * 3)
        const fy1 = fy0 + 7 + (1 - u) * 3 + flap * 2
        p.line(fx0, fy0, fx1, fy1, f % 2 === 0 ? C.angelHi : C.angelMid, 2.5)
      }
      // Golden upper wing crest edge
      p.line(cx + s * 3, cy - 2, midX, midY - 2, C.gold, 2)
      p.line(midX, midY - 2, tipX, tipY, C.angelHi, 2)
    }
  }
}

function drawTail(p: PixelCanvas, hasTail: boolean, cx: number, cy: number, wag: number, backView: boolean) {
  if (!hasTail) return
  const dir = backView ? 1 : -1
  const pts: [number, number][] = [
    [cx + dir * 4, cy + 6],
    [cx + dir * 11, cy + 8 + wag * 0.4],
    [cx + dir * 17, cy + 3 + wag * 0.8],
    [cx + dir * 20, cy - 4 + wag],
  ]
  for (let i = 0; i < pts.length - 1; i++) {
    const col = i === 0 ? C.foxDark : i === 1 ? C.foxMid : C.foxHi
    p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], col, i === 1 ? 5 : 4)
  }
  p.ellipse(pts[3][0], pts[3][1], 2.5, 2.5, C.white)
}

function drawWeapon(
  p: PixelCanvas,
  weapon: string | null,
  hx: number,
  hy: number,
  swing: number,
  charging: boolean,
  t: number,
) {
  if (!weapon) return
  const angle = -0.55 + swing * 1.35 + (charging ? -0.55 : 0)
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const px = -dy
  const py = dx

  if (weapon === 'blade') {
    // Kuunsirppi: sleek dark shaft + curved glowing crimson-silver crescent scythe blade!
    const x0 = hx - dx * 6, y0 = hy - dy * 6
    const x1 = hx + dx * 18, y1 = hy + dy * 18
    p.line(x0, y0, x1, y1, C.silverDark, 2)
    // Crescent moon scythe blade sweeping off the tip
    const b1x = x1 + px * 7 - dx * 2, b1y = y1 + py * 7 - dy * 2
    const b2x = x1 + px * 11 - dx * 9, b2y = y1 + py * 11 - dy * 9
    p.line(x1, y1, b1x, b1y, C.crimson, 3)
    p.line(b1x, b1y, b2x, b2y, C.crimsonHi, 2)
    p.line(x1, y1, b1x - px, b1y - py, C.silver, 1)
  } else if (weapon === 'wand') {
    // Varjosauva: ornate rune staff + pulsing violet/cyan magic orb!
    const x0 = hx - dx * 5, y0 = hy - dy * 5
    const x1 = hx + dx * 17, y1 = hy + dy * 17
    p.line(x0, y0, x1, y1, C.violetDark, 2)
    p.ellipse(x1, y1, 3.2, 3.2, C.violet)
    p.ellipse(x1 - 0.5, y1 - 0.5, 1.8, 1.8, charging ? C.fireB : C.cyan)
    p.px(x1 - 1, y1 - 1, C.white)
  } else if (weapon === 'bow') {
    // Ketunjousi: curved golden recurve bow + bright glowing cyan bowstring!
    const topX = hx + dx * 4 + px * 11, topY = hy + dy * 4 + py * 11
    const botX = hx + dx * 4 - px * 11, botY = hy + dy * 4 - py * 11
    const midX = hx + dx * 9, midY = hy + dy * 9
    p.line(topX, topY, midX, midY, C.gold, 2)
    p.line(midX, midY, botX, botY, C.goldDark, 2)
    p.line(topX, topY, botX, botY, C.cyan, 1)
    // Nocked glowing arrow
    p.line(hx, hy, hx + dx * 14, hy + dy * 14, C.white, 1)
    p.px(hx + dx * 15, hy + dy * 15, C.cyan)
  } else if (weapon === 'relic') {
    // Aamunkajo: radiant golden sun-staff with halo gem!
    const x0 = hx - dx * 5, y0 = hy - dy * 5
    const x1 = hx + dx * 17, y1 = hy + dy * 17
    p.line(x0, y0, x1, y1, C.goldDark, 2)
    p.ellipse(x1, y1, 4.2, 4.2, C.gold)
    p.ellipse(x1, y1, 2.2, 2.2, C.cyan)
    p.px(x1, y1, C.white)
    for (let r = 0; r < 4; r++) {
      const a = (r * Math.PI) / 2 + t * 1.2
      p.px(x1 + Math.cos(a) * 6, y1 + Math.sin(a) * 6, C.gold)
    }
  }

  // Charging ember sparks swirling around weapon tip!
  if (charging) {
    const tipX = hx + dx * 15
    const tipY = hy + dy * 15
    for (let i = 0; i < 4; i++) {
      const a = t * 7 + (i * Math.PI) / 2
      p.px(tipX + Math.cos(a) * 5, tipY + Math.sin(a) * 5, i % 2 ? C.fireA : C.fireB)
    }
  }
}

function drawEars(p: PixelCanvas, ears: string | null, cx: number, headY: number) {
  if (!ears) return
  for (const s of [-1, 1]) {
    if (ears === 'cat') {
      p.tri(cx + s * 4, headY - 6, cx + s * 10, headY - 14, cx + s * 11, headY - 4, C.batDark)
      p.tri(cx + s * 5.5, headY - 6, cx + s * 9.5, headY - 11.5, cx + s * 9.8, headY - 5, C.pink)
    } else if (ears === 'fox') {
      p.tri(cx + s * 3, headY - 6, cx + s * 12, headY - 17, cx + s * 11, headY - 3, C.foxMid)
      p.tri(cx + s * 5, headY - 6, cx + s * 10, headY - 13, cx + s * 10, headY - 4.5, C.white)
      p.px(cx + s * 12, headY - 17, C.batDark)
    } else if (ears === 'horns') {
      p.line(cx + s * 5, headY - 6, cx + s * 10, headY - 12, C.crimson, 2.5)
      p.line(cx + s * 10, headY - 12, cx + s * 8, headY - 17, C.crimsonHi, 1.5)
      p.px(cx + s * 8, headY - 10, C.gold)
    }
  }
}

function renderPixelHero(
  p: PixelCanvas,
  draft: Draft,
  opts: {
    t: number
    phase: number
    backView: boolean
    charging: boolean
    attackSwing: number
    hurtFlash: number
    frozen: boolean
    stunned: boolean
    knockedDown: boolean
    fallen: boolean
    cheering: boolean
  },
) {
  p.clear()
  const heroName = draft.hero?.name ?? 'Nyx'
  const pal = PALETTES[heroName] ?? PALETTES.Nyx
  const { t, phase, backView, charging, attackSwing, hurtFlash, frozen, stunned, knockedDown, fallen, cheering } = opts
  const still = frozen || knockedDown || fallen
  const bob = still ? 0 : cheering ? -Math.abs(Math.sin(t * 7)) * 4 : Math.round(Math.sin(t * 3.0 + phase) * 1.0)
  const flap = still ? -0.18 : Math.sin(t * (charging || cheering ? 10.5 : 5.4) + phase)
  const wag = still ? 0 : Math.sin(t * 4.2 + phase) * 3.0
  const wobbleX = stunned && !still ? Math.round(Math.sin(t * 8.5 + phase) * 1.5) : 0

  const cx = 36 + wobbleX
  const baseY = 63 + bob
  const waistY = baseY - 21
  const torsoY = baseY - 29
  const headY = baseY - 39

  // Ground contact shadow ellipse (drawn directly on buffer before outline only when standing!)
  if (!knockedDown && !fallen) {
    p.ellipse(36, 65, 11, 3, packHex('#080510', 130))
  }

  // 1. Back wings & tail (in front view they sit BEHIND the body!)
  if (!backView) {
    drawWings(p, draft.parts.wings, cx, torsoY + 2, flap, false)
    drawTail(p, !!draft.parts.tail, cx, waistY, wag, false)
  }

  // 2. Back hair layer (long flowing gothic hair / twin-tails behind shoulders)
  p.ellipse(cx, headY + 4, 10, 8, pal.hairDark)
  p.line(cx - 8, headY + 3, cx - 10, waistY + 2, pal.hairMid, 4)
  p.line(cx + 8, headY + 3, cx + 10, waistY + 2, pal.hairMid, 4)
  p.line(cx - 9, headY + 5, cx - 11, waistY + 4, pal.hairHi, 1.5)
  p.line(cx + 9, headY + 5, cx + 11, waistY + 4, pal.hairHi, 1.5)

  // 3. Slim separated legs + pale upper thighs + tall laced dark goth boots!
  for (const s of [-1, 1]) {
    const lx = cx + s * 3.6
    // Pale upper thigh gap between miniskirt and boot
    p.rect(lx - 1.5, waistY + 7, 3.2, 6, pal.skin)
    p.px(lx - 1.5, waistY + 8, pal.skinShade)
    // Tall dark thigh-high boot + silver cuff + platform sole
    p.rect(lx - 2, waistY + 12, 4, 2, C.silver)
    p.rect(lx - 2, waistY + 14, 4, 8, C.bootDark)
    p.rect(lx - 1, waistY + 14, 2, 7, C.bootMid)
    p.rect(lx - 2, baseY - 1, 4.5, 2, C.bootDark)
  }

  // 4. Crisp flared pleated gothic miniskirt!
  p.tri(cx - 6, waistY, cx + 6, waistY, cx + 10, waistY + 9, pal.outfitDark)
  p.tri(cx - 6, waistY, cx + 6, waistY, cx - 10, waistY + 9, pal.outfitDark)
  for (const pxOff of [-6, -2, 2, 6]) {
    p.line(cx + pxOff * 0.6, waistY + 1, cx + pxOff * 1.1, waistY + 9, pal.outfitMid, 1.5)
  }
  p.rect(cx - 6, waistY - 1, 12, 2, C.silver) // silver belt

  // 5. Torso & Equipped Clothing (default goth ruffle babydoll | hoodie | armor)
  const cloth = draft.parts.clothing
  if (cloth === 'armor') {
    p.rect(cx - 6, torsoY - 2, 12, 10, C.silverDark)
    p.rect(cx - 4, torsoY - 1, 8, 8, C.silver)
    p.rect(cx - 2, torsoY, 4, 4, C.white)
    // Golden pauldrons
    p.ellipse(cx - 7, torsoY, 3, 2.5, C.gold)
    p.ellipse(cx + 7, torsoY, 3, 2.5, C.gold)
    p.rect(cx - 1, torsoY + 4, 2, 5, C.crimson)
  } else if (cloth === 'hoodie') {
    p.rect(cx - 7, torsoY - 3, 14, 12, C.hoodieDark)
    p.rect(cx - 5, torsoY - 2, 10, 10, C.hoodieMid)
    // Glowing rune & white hoodie strings
    if (!backView) {
      p.line(cx - 2, torsoY - 1, cx - 2, torsoY + 4, C.white, 1)
      p.line(cx + 2, torsoY - 1, cx + 2, torsoY + 4, C.white, 1)
      p.px(cx, torsoY + 4, C.cyan)
    }
    p.rect(cx - 6, torsoY - 3, 12, 3, C.hoodieHi)
  } else {
    // Default signature hot goth ruffle V-neck babydoll top!
    p.rect(cx - 6, torsoY - 2, 12, 10, pal.outfitDark)
    p.rect(cx - 4, torsoY - 1, 8, 8, pal.outfitMid)
    if (!backView) {
      // Exposed pale V-neckline + crisp white lace ruffle trim + silver choker!
      p.tri(cx - 3.5, torsoY - 2, cx + 3.5, torsoY - 2, cx, torsoY + 4, pal.skin)
      p.line(cx - 4, torsoY - 2, cx, torsoY + 4, pal.outfitTrim, 1.2)
      p.line(cx + 4, torsoY - 2, cx, torsoY + 4, pal.outfitTrim, 1.2)
      p.rect(cx - 3, torsoY - 4, 6, 1.5, C.silver)
    }
  }

  // 6. Slender Arms (right hand holds equipped weapon and swings dynamically!)
  const handX = cx + 9 + Math.round(attackSwing * 4)
  const handY = torsoY + 4 - Math.round((charging ? 5 : 0) + attackSwing * 3 + (cheering ? 5 : 0))
  p.line(cx - 6, torsoY, cx - 9, torsoY + 6, cloth === 'hoodie' ? C.hoodieMid : pal.outfitMid, 2.5)
  p.ellipse(cx - 9, torsoY + 7, 1.5, 1.5, pal.skin)
  p.line(cx + 6, torsoY, handX, handY, cloth === 'hoodie' ? C.hoodieMid : pal.outfitMid, 2.5)
  p.ellipse(handX, handY, 1.6, 1.6, pal.skin)

  // 7. Head, Expressive Anime Face & Layered Hair!
  p.rect(cx - 2, torsoY - 5, 4, 3, pal.skinShade) // neck
  p.ellipse(cx, headY, 7.5, 7.8, pal.skin)
  p.ellipse(cx, headY - 3, 8.2, 6.2, pal.hairMid) // hair crown
  p.ellipse(cx - 1, headY - 5, 6.0, 3.2, pal.hairHi) // specular hair band

  if (!backView) {
    // Expressive eyes (periodic blink every ~3.6s unless frozen/stunned)
    const blink = !still && !charging && !stunned && Math.sin(t * 1.7 + phase * 3) > 0.97
    for (const s of [-1, 1]) {
      const ex = cx + s * 3.1
      const ey = headY + 1
      if (blink || stunned) {
        p.line(ex - 1.5, ey, ex + 1.5, ey, OUTLINE, 1)
      } else {
        p.rect(ex - 1.5, ey - 1.5, 3, 3, C.white)
        p.rect(ex - 1, ey - 1, 2.2, 2.5, pal.eye)
        p.px(ex - 0.5, ey - 1, C.white) // crisp eye catchlight!
        p.line(ex - 2, ey - 2, ex + 2, ey - 2, OUTLINE, 1) // dark upper lash
      }
    }
    // Soft blush & cute mouth
    p.px(cx - 5, headY + 3, C.pink)
    p.px(cx + 5, headY + 3, C.pink)
    p.rect(cx - 1, headY + 4.5, 2, 1, C.pink)
    // Pointed bangs & side-framing hair locks
    p.tri(cx - 7, headY - 4, cx - 4, headY - 4, cx - 6, headY + 5, pal.hairDark)
    p.tri(cx + 7, headY - 4, cx + 4, headY - 4, cx + 6, headY + 5, pal.hairDark)
    p.tri(cx - 2, headY - 5, cx + 2, headY - 5, cx, headY - 1, pal.hairDark)
    // Equipped Glasses (glowing cyan frames across eyes!)
    if (draft.parts.glasses) {
      p.rect(cx - 6, headY - 1, 5, 4, C.cyan)
      p.rect(cx + 1, headY - 1, 5, 4, C.cyan)
      p.rect(cx - 5, headY, 3, 2, C.cyanDark)
      p.rect(cx + 2, headY, 3, 2, C.cyanDark)
      p.px(cx, headY, C.cyan)
      p.px(cx - 4, headY, C.white)
      p.px(cx + 3, headY, C.white)
    }
  } else {
    // Full back hair cascade when viewing from behind
    p.ellipse(cx, headY + 1, 8.2, 8.2, pal.hairMid)
    p.ellipse(cx, headY - 3, 6.2, 3.0, pal.hairHi)
    p.rect(cx - 7, headY + 3, 14, 10, pal.hairDark)
    p.line(cx - 4, headY + 2, cx - 5, headY + 14, pal.hairHi, 1.5)
    p.line(cx + 4, headY + 2, cx + 5, headY + 14, pal.hairHi, 1.5)
  }

  // 8. Equipped Ears / Horns on top of head
  drawEars(p, draft.parts.ears, cx, headY)

  // 9. Equipped Weapon in hand
  drawWeapon(p, draft.weapon, handX, handY, attackSwing, charging, t)

  // 10. In back view, wings & tail layer IN FRONT of the back!
  if (backView) {
    drawTail(p, !!draft.parts.tail, cx, waistY, wag, true)
    drawWings(p, draft.parts.wings, cx, torsoY + 2, flap, true)
  }

  // 11. Crisp 1px pixel-art dark ink outline around the ENTIRE character & gear!
  p.applyOutline()

  // 12. Combat Status Overlays (Hit flash, Frozen Ice Crystal Prism, Orbiting Yellow Stun Stars!)
  if (hurtFlash > 0.05) {
    p.tintFlash('#ff7052', hurtFlash * 0.65)
  }
  if (frozen) {
    p.tintFlash('#7be4ff', 0.42)
    // Crisp faceted ice crystal block framing the frozen hero!
    p.tri(cx - 13, baseY + 1, cx - 15, headY - 3, cx - 4, headY - 12, C.iceA)
    p.tri(cx - 4, headY - 12, cx + 12, headY - 8, cx + 14, baseY + 1, C.iceB)
    p.line(cx - 14, baseY, cx - 14, headY - 3, C.iceC, 1)
    p.line(cx - 14, headY - 3, cx - 4, headY - 12, C.iceC, 1)
    p.line(cx - 4, headY - 12, cx + 12, headY - 8, C.iceC, 1)
    p.line(cx + 12, headY - 8, cx + 14, baseY, C.iceC, 1)
    p.line(cx - 10, waistY, cx + 9, headY + 2, C.iceC, 1)
  }
  if (stunned && !frozen && !fallen) {
    // 3 orbiting yellow pixel-art stun stars circling above head!
    for (let i = 0; i < 3; i++) {
      const a = t * 5.2 + (i * Math.PI * 2) / 3
      const sx = cx + Math.cos(a) * 10
      const sy = headY - 13 + Math.sin(a) * 3
      p.px(sx, sy, C.white)
      p.px(sx - 1, sy, C.star)
      p.px(sx + 1, sy, C.star)
      p.px(sx, sy - 1, C.star)
      p.px(sx, sy + 1, C.star)
    }
  }
}

export type PixelHeroProps = {
  draft: Draft
  position: [number, number, number]
  scale?: number
  seed?: number
  backView?: boolean
  charging?: boolean
  frozen?: boolean
  stunned?: boolean
  knockedDown?: boolean
  fallen?: boolean
  attackAt?: number
  hurtAt?: number
  ultAt?: number
  cheerAt?: number
  reducedMotion?: boolean
}

export function PixelHero({
  draft,
  position,
  scale = 1,
  seed = 1,
  backView = false,
  charging = false,
  frozen = false,
  stunned = false,
  knockedDown = false,
  fallen = false,
  attackAt = -Infinity,
  hurtAt = -Infinity,
  ultAt = -Infinity,
  cheerAt = -Infinity,
  reducedMotion = false,
}: PixelHeroProps) {
  const spriteRef = useRef<Sprite>(null)
  const runtime = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')!
    const img = ctx.createImageData(W, H)
    const img32 = new Uint32Array(img.data.buffer)
    const pix = new PixelCanvas()
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.minFilter = NearestFilter
    texture.magFilter = NearestFilter
    texture.generateMipmaps = false
    return { canvas, ctx, img, img32, pix, texture, lastTick: -1, lastKey: '' }
  }, [])

  useEffect(() => () => runtime.texture.dispose(), [runtime])

  const gearKey = `${draft.hero?.name ?? 'Nyx'}|${draft.weapon}|${draft.parts.ears}|${draft.parts.wings}|${draft.parts.clothing}|${draft.parts.tail}|${draft.parts.glasses}|${backView}|${charging}|${frozen}|${stunned}|${knockedDown}|${fallen}`

  useFrame(({ clock }) => {
    const obj = spriteRef.current
    if (!obj) return
    const now = performance.now()
    const t = clock.elapsedTime
    const atkAge = (now - attackAt) / 1000
    const hurtAge = (now - hurtAt) / 1000
    const ultAge = (now - ultAt) / 1000
    const cheerAge = (now - cheerAt) / 1000

    const attackSwing = atkAge >= 0 && atkAge < 0.85 ? Math.sin((atkAge / 0.85) * Math.PI) : 0
    const hurtFlash = hurtAge >= 0 && hurtAge < 0.42 ? Math.exp(-hurtAge * 6.5) : 0
    const cheering = (ultAge >= 0 && ultAge < 1.8) || (cheerAge >= 0 && cheerAge < 2.4)

    const tick = reducedMotion ? 0 : Math.floor(t * 18)
    const stateKey = `${gearKey}|${Math.round(attackSwing * 10)}|${Math.round(hurtFlash * 10)}|${cheering}`
    if (tick !== runtime.lastTick || stateKey !== runtime.lastKey) {
      runtime.lastTick = tick
      runtime.lastKey = stateKey
      renderPixelHero(runtime.pix, draft, {
        t: reducedMotion ? 0 : t,
        phase: seed * 2.1,
        backView,
        charging,
        attackSwing,
        hurtFlash,
        frozen,
        stunned,
        knockedDown,
        fallen,
        cheering,
      })
      runtime.img32.set(runtime.pix.buf)
      runtime.ctx.putImageData(runtime.img, 0, 0)
      runtime.texture.needsUpdate = true
    }

    const worldSize = 2.05 * scale
    const shakeX = hurtFlash > 0.05 && !reducedMotion ? Math.sin(hurtAge * 52) * 0.07 : 0
    const lungeZ = attackSwing * -0.26
    const down = knockedDown || fallen
    obj.position.set(
      position[0] + shakeX,
      position[1] + (down ? worldSize * 0.24 : worldSize * 0.46),
      position[2] + lungeZ,
    )
    obj.scale.set(worldSize, worldSize, 1)
    obj.material.rotation = down ? (seed % 2 > 1 ? 1.28 : -1.28) : 0
    obj.material.opacity = fallen ? 0.55 : 1
  })

  return (
    <sprite ref={spriteRef} renderOrder={14}>
      <spriteMaterial map={runtime.texture} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  )
}
