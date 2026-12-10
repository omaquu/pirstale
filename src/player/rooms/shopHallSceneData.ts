// The merchant's shop (Kauppa) as procedural Gaussian splats, after the approved merchant-interior
// painting: dark walnut panelling, a plank floor, shelves of purple and crimson pack boxes, purple
// stained-glass windows, candles, hanging brass lanterns, velvet banners and crimson ivy.
// Authored in world space around the shop's counter shot in RoomStage.
import { JACKPOT_GROUPS } from '../../overlay/jackpot/jackpotSceneData'
import { KittSurface, TAU, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../../overlay/kitt/kittSurface'

const G = { STATIC: JACKPOT_GROUPS.STATIC, LIGHTS: JACKPOT_GROUPS.TABLE_LIGHTS, BULBS: JACKPOT_GROUPS.BULBS, SIGN: JACKPOT_GROUPS.SIGN }

export const SHOP_LIGHTS: { position: Vec3; color: string; range: number }[] = [
  { position: [-1.6, 3, -1.8], color: '#ffb35c', range: 5.5 },
  { position: [2.6, 2.4, -2.6], color: '#b46bff', range: 5.5 },
]

const H = { left: -4.8, right: 4.8, back: -3.3, front: 5, height: 4.6 }
const R = {
  plank: [0x1a0c0a, 0x26120e, 0x341a14, 0x44221a],
  walnut: [0x160906, 0x221009, 0x30170e, 0x401f12],
  plum: [0x1a0a20, 0x26102e, 0x34163e],
  violet: [0x3a1a5a, 0x52287e, 0x6e3ca2, 0x9466c8],
  crimson: [0x3e0c16, 0x5a1420, 0x781e2e],
  brass: [0x4a3414, 0x6e521e, 0x9a7630, 0xc6a050, 0xeed08a],
  velvet: [0x2a0a36, 0x3c1250, 0x521a6a],
  ivy: [0x3a0610, 0x5a0c1a, 0x7a1424, 0x9a2030],
}

let cached: KittDioramaCloud | undefined
export function getShopHallCloud() {
  if (!cached) {
    const s = new KittSurface(6161)
    s.defaultGroup = G.STATIC
    floor(s)
    walls(s)
    shelves(s)
    windows(s)
    lanterns(s)
    decor(s)
    cached = s.finish(new Set([G.BULBS, G.SIGN]))
  }
  return cached
}

function floor(s: KittSurface) {
  const step = 0.07
  for (let z = H.back + step / 2; z < H.front; z += step) {
    for (let x = H.left + step / 2; x < H.right; x += step) {
      // Long planks running into the room, with seams, grain and a violet sheen from the windows.
      const plank = Math.floor(x / 0.24)
      const seamX = ((x / 0.24) % 1 + 1) % 1 < 0.06
      const seamZ = (((z + plank * 0.77) / 1.8) % 1 + 1) % 1 < 0.025
      const grain = 0.5 + 0.5 * Math.sin(z * 9 + plank * 2.1 + Math.sin(z * 2.3) * 2)
      let color = seamX || seamZ ? pigment(R.plank, 0.05) : pigment(R.plank, 0.25 + 0.35 * grain * (0.7 + 0.3 * s.rand()))
      const sheen = Math.exp(-((x - 2.3) ** 2) / 3) * Math.exp(-((z + 1.5) ** 2) / 6)
      color = mixColor(color, 0x6a3a9a, sheen * 0.3)
      s.dot([x, 0.002, z], [0, 1, 0], step * 0.78, color, { thickness: 0.1, shape: 0 })
    }
  }
}

function panelPaint(s: KittSurface, along: number, y: number) {
  // Gothic wainscot: framed panels below a moulding, darker boards above.
  if (y < 0.12) return pigment(R.walnut, 0.1)
  if (y < 1.25) {
    const cu = ((along / 0.75) % 1 + 1) % 1
    const frame = cu < 0.08 || cu > 0.92 || y < 0.22 || y > 1.15
    const arch = Math.hypot(cu - 0.5, (y - 0.95) * 1.6) < 0.38 && Math.hypot(cu - 0.5, (y - 0.95) * 1.6) > 0.34
    return frame || arch ? pigment(R.walnut, 0.75) : pigment(R.walnut, 0.35 + 0.2 * s.rand())
  }
  if (Math.abs(y - 1.3) < 0.05) return pigment(R.brass, 0.35)
  const board = ((along / 0.18) % 1 + 1) % 1 < 0.08
  return board ? pigment(R.walnut, 0.15) : mixColor(pigment(R.walnut, 0.3 + 0.25 * s.rand()), 0x2a1036, 0.25)
}

function walls(s: KittSurface) {
  s.panel([H.left, 0, H.back], [H.right, 0, H.back], [H.right, H.height, H.back], [H.left, H.height, H.back], [0, 0, 1], (_u, _v, p) => {
    // A dark doorway on the left, hung with a velvet curtain.
    const door = p[0] > -3.9 && p[0] < -2.3 && (p[1] < 2.4 || Math.hypot(p[0] + 3.1, p[1] - 2.4) < 0.8)
    if (door) return mixColor(pigment(R.velvet, 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(p[0] * 30))), 0x05020a, 0.4)
    return panelPaint(s, p[0], p[1])
  }, { step: 0.07 })
  for (const side of [-1, 1]) {
    const x = side * H.right
    s.panel([x, 0, H.front], [x, 0, H.back], [x, H.height, H.back], [x, H.height, H.front], [-side, 0, 0],
      (_u, _v, p) => panelPaint(s, p[2], p[1]), { step: 0.085 })
  }
  s.panel([H.left, H.height, H.back], [H.right, H.height, H.back], [H.right, H.height, H.front], [H.left, H.height, H.front], [0, -1, 0],
    (_u, _v, p) => ((p[0] / 0.9) % 1 + 1) % 1 < 0.12 ? pigment(R.walnut, 0.6) : pigment(R.plum, 0.2 + 0.3 * s.rand()), { step: 0.12 })
}

function box(s: KittSurface, at: Vec3, color: readonly number[], w = 0.2) {
  // A foil pack box with a brass label strip and a star.
  s.panel([at[0] - w / 2, at[1], at[2]], [at[0] + w / 2, at[1], at[2]], [at[0] + w / 2, at[1] + 0.24, at[2]], [at[0] - w / 2, at[1] + 0.24, at[2]], [0, 0, 1],
    (u, v) => v < 0.28 ? (Math.abs(u - 0.5) < 0.08 && Math.abs(v - 0.14) < 0.08 ? pigment(R.brass, 0.95) : pigment(R.brass, 0.55))
      : pigment(color, 0.35 + 0.45 * Math.abs(Math.sin(u * 9 + v * 5))), { step: 0.02, emissive: 0.15 })
}

function shelves(s: KittSurface) {
  // The tall pack cabinet in the middle of the back wall, and a smaller one at the right.
  const cabinets: [number, number, number][] = [[-0.9, 1.9, 3.3], [3.9, 1.1, 2.6]]
  for (const [cx, width, height] of cabinets) {
    const z = H.back + 0.3
    s.block([cx, 0.45, z], [width, 0.9, 0.55], R.walnut, { step: 0.04 })
    s.panel([cx - width / 2, 0.9, z - 0.2], [cx + width / 2, 0.9, z - 0.2], [cx + width / 2, height, z - 0.2], [cx - width / 2, height, z - 0.2], [0, 0, 1],
      () => pigment(R.walnut, 0.1 + 0.15 * s.rand()), { step: 0.05 })
    for (const side of [-1, 1]) s.block([cx + side * (width / 2 + 0.04), (height + 0.9) / 2, z], [0.08, height - 0.9, 0.5], R.walnut, { step: 0.035 })
    for (let level = 0; level < 4; level++) {
      const y = 0.95 + level * ((height - 1.1) / 3.4)
      s.block([cx, y, z], [width, 0.05, 0.5], R.walnut, { step: 0.03, skipBottom: false })
      if (y > height - 0.4) continue
      const count = Math.floor(width / 0.24)
      for (let k = 0; k < count; k++) {
        const x = cx - width / 2 + 0.14 + k * 0.24
        if ((k + level) % 5 === 4) continue
        box(s, [x, y + 0.03, z + 0.05], (k + level) % 3 === 0 ? R.crimson : R.violet)
      }
      s.glow([cx, y + 0.18, z + 0.2], [width * 0.45, 0.14, 0.15], 0xa060ff, 0.08, { group: G.LIGHTS })
    }
    s.block([cx, height + 0.05, z], [width + 0.2, 0.1, 0.6], R.walnut, { step: 0.035, skipBottom: false })
  }
}

function windows(s: KittSurface) {
  // Two pointed stained-glass windows of swirling violet, above a candle ledge.
  for (const cx of [1.25, 2.6]) {
    const half = 0.55
    const sill = 1.45
    const spring = 3.2
    const z = H.back + 0.02
    for (let y = sill; y < spring + 1.0; y += 0.035) {
      for (let x = cx - half; x <= cx + half; x += 0.035) {
        const dx = Math.abs(x - cx)
        // Pointed gothic arch: two circles meeting at the top.
        if (y > spring && Math.hypot(half - dx + half * 0.6, y - spring) > half * 1.6) continue
        const leadV = Math.abs(((x - cx + half) / (half * 2 / 3)) % 1) < 0.06
        const leadH = Math.abs(((y - sill) / 0.55) % 1) < 0.05
        const swirl = 0.5 + 0.5 * Math.sin(x * 7 + Math.sin(y * 3 + x * 2) * 2.5 + y * 2)
        const color = leadV || leadH ? 0x150a18 : pigment(R.violet, 0.25 + 0.7 * swirl)
        s.dot([x, y, z], [0, 0, 1], 0.026, color, { thickness: 0.2, shape: 0, emissive: leadV || leadH ? 0 : 0.85 })
      }
    }
    s.glow([cx, 2.6, z + 0.6], [0.9, 1.5, 0.6], 0x9a50ff, 0.2, { group: G.LIGHTS })
  }
  // Ledge with candles.
  s.block([1.9, 1.38, H.back + 0.2], [2.4, 0.08, 0.35], R.walnut, { step: 0.03, skipBottom: false })
  for (const x of [0.9, 1.1, 1.95, 2.75, 2.95]) {
    const tall = 0.12 + 0.08 * ((x * 7) % 1)
    s.rod([x, 1.42, H.back + 0.22], [x, 1.42 + tall, H.back + 0.22], 0.025, 0xeee2c8, { step: 0.015 })
    s.oval([x, 1.47 + tall, H.back + 0.22], [0.015, 0.035, 0.015], 0xffc060, { step: 0.01, shape: 0, emissive: 1.4, group: G.LIGHTS })
    s.glow([x, 1.48 + tall, H.back + 0.25], [0.18, 0.22, 0.18], 0xff9a40, 0.3, { group: G.LIGHTS })
  }
}

function lantern(s: KittSurface, at: Vec3) {
  s.rod([at[0], H.height, at[2]], [at[0], at[1] + 0.32, at[2]], 0.012, pigment(R.brass, 0.6), { step: 0.02 })
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU
    s.rod([at[0] + Math.cos(a) * 0.14, at[1] - 0.22, at[2] + Math.sin(a) * 0.14], [at[0] + Math.cos(a) * 0.17, at[1] + 0.2, at[2] + Math.sin(a) * 0.17], 0.012, pigment(R.brass, 0.75), { step: 0.015 })
  }
  s.tube((t) => [at[0], at[1] + 0.2 + t * 0.12, at[2]], (t) => 0.18 - t * 0.15, pigment(R.brass, 0.7), { step: 0.02 })
  s.oval(at, [0.1, 0.17, 0.1], 0xffcf80, { step: 0.02, shape: 0, emissive: 1.2, group: G.LIGHTS })
  s.glow(at, [0.55, 0.6, 0.55], 0xffa850, 0.3, { group: G.LIGHTS })
}

function lanterns(s: KittSurface) {
  lantern(s, [1.9, 3.5, -2.6])
  lantern(s, [-3.4, 3.4, -2.2])
  lantern(s, [3.9, 3.6, -1.4])
}

function banner(s: KittSurface, x: number, z: number, top: number, len: number) {
  const w = 0.34
  s.panel([x - w, top - len, z], [x + w, top - len, z], [x + w, top, z], [x - w, top, z], [0, 0, 1], (u, v) => {
    if (u < 0.06 || u > 0.94 || v < 0.06) return pigment(R.brass, 0.6)
    const star = Math.abs(u - 0.5) * 3 + Math.abs(v - 0.55) * 1.2 < 0.3 && (Math.abs(u - 0.5) < 0.03 || Math.abs(v - 0.55) < 0.04)
    return star ? pigment(R.brass, 0.85) : pigment(R.velvet, 0.3 + 0.3 * s.rand())
  }, { step: 0.035, thickness: 0.2 })
  s.rod([x - w - 0.08, top, z], [x + w + 0.08, top, z], 0.02, pigment(R.brass, 0.7), { step: 0.02 })
}

function decor(s: KittSurface) {
  banner(s, -4.1, H.back + 0.06, 4.3, 2)
  banner(s, 0.35, H.back + 0.1, 4.45, 1.3)
  // Crimson ivy trailing from the cornice around the windows and the cabinet.
  for (const [x, len, seed] of [[-1.9, 1.6, 1], [0.15, 1.2, 2], [0.6, 2.0, 3], [3.3, 1.8, 4]] as const) {
    for (let k = 0; k < len * 45; k++) {
      const t = k / (len * 45)
      const p: Vec3 = [x + Math.sin(t * 11 + seed) * 0.2, H.height - 0.1 - t * len, H.back + 0.12 + Math.cos(t * 7 + seed) * 0.06]
      s.dot(p, [Math.sin(k), 0.2, 1], 0.05 + 0.025 * s.rand(), pigment(R.ivy, s.rand()), { thickness: 0.25, shape: 1 })
    }
  }
  // Brass urns on the small cabinet.
  for (const x of [3.6, 4.2]) s.tube((t) => [x, 2.75 + t * 0.3, H.back + 0.3], (t) => 0.07 + 0.06 * Math.sin(t * Math.PI), pigment(R.brass, 0.75), { step: 0.015 })
}
