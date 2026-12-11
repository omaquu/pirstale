// The duel hall (Kaksintaistelusali) as procedural Gaussian splats: a dark stone hall lit by torches and
// a candle chandelier, with a long duel table in the middle. The table has three gold-framed card slots
// on each side: the challenger's (haastaja) row nearest the camera and the challenged player's
// (haastettava) row across the table. A gold line with crossed swords divides the felt.
// Authored in world space around the duel shots of RoomStage, in the same way as the Casino halls.
import { JACKPOT_GROUPS } from '../../overlay/jackpot/jackpotSceneData'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../../overlay/kitt/kittSurface'

const G = { STATIC: JACKPOT_GROUPS.STATIC, LIGHTS: JACKPOT_GROUPS.TABLE_LIGHTS, BULBS: JACKPOT_GROUPS.BULBS, SIGN: JACKPOT_GROUPS.SIGN }

/** The splat shader takes two local lights: warm torchlight from either side of the table. */
export const DUEL_LIGHTS: { position: Vec3; color: string; range: number }[] = [
  { position: [-3.4, 2.6, -1.4], color: '#ffb468', range: 6 },
  { position: [3.4, 2.6, -1.4], color: '#ffb468', range: 6 },
]

const H = { left: -6, right: 6, back: -5.4, front: 6.4, height: 5 }
/** The duel table's felt top. */
export const DUEL_TABLE = { top: 0.82, halfWidth: 1.78, halfDepth: 1.24 }
/** A card lying in a slot: the size of a card print in world units (the card face is 512 × 720). */
export const DUEL_CARD = { width: 0.46, height: 0.46 * 720 / 512 }
const SLOT_X = [-0.98, 0, 0.98]
const SLOT_Z = [0.64, -0.64]

export type DuelSlot = { side: 0 | 1; index: number; position: Vec3 }
/** Three slots per side, side 0 (the challenger) nearest the camera. */
export const DUEL_SLOTS: DuelSlot[] = SLOT_Z.flatMap((z, side) => SLOT_X.map((x, index) => ({
  side: side as 0 | 1, index, position: [x, DUEL_TABLE.top + 0.004, z] as Vec3,
})))

const R = {
  flag: [0x24242a, 0x30303a, 0x3c3c46, 0x4a4a56],
  grout: [0x0a0a0e, 0x101016],
  wall: [0x2a2428, 0x362e34, 0x433a40, 0x52484e],
  felt: [0x143e32, 0x1a4c3c, 0x205a48, 0x286a56],
  feltDeep: [0x0c2820, 0x103228, 0x143c30],
  gold: [0x4a4430, 0x6a6244, 0x948a62, 0xbcb284, 0xe4dcb4],
  oak: [0x180c08, 0x24120a, 0x341a0e, 0x462414],
  leather: [0x1a0808, 0x2a0e0c, 0x3a1612],
  blue: [0x0a1638, 0x10204e, 0x182e68],
  red: [0x380a0e, 0x4e1016, 0x681820],
  iron: [0x18181c, 0x24242a, 0x34343c],
}

let cached: KittDioramaCloud | undefined
export function getDuelHallCloud() {
  if (!cached) {
    const s = new KittSurface(9191)
    s.defaultGroup = G.STATIC
    floor(s)
    walls(s)
    pillars(s)
    banners(s)
    table(s)
    chandelier(s)
    cached = s.finish(new Set([G.BULBS, G.SIGN]))
  }
  return cached
}

/* ------------------------------------------------------------------ floor */

function floor(s: KittSurface) {
  const step = 0.075
  for (let z = H.back + step / 2; z < H.front; z += step) {
    for (let x = H.left + step / 2; x < H.right; x += step) {
      // Worn flagstones, and a crimson rug under the table with a gold border.
      const rugX = Math.abs(x), rugZ = Math.abs(z)
      let color: number
      if (rugX < 2.7 && rugZ < 2.15) {
        const border = rugX > 2.5 || rugZ > 1.95 || (Math.abs(rugX - 2.35) < 0.03 && rugZ < 1.8) || (Math.abs(rugZ - 1.8) < 0.03 && rugX < 2.35)
        color = border ? pigment(R.gold, 0.35 + 0.25 * s.rand()) : pigment(R.red, 0.2 + 0.35 * s.rand())
      } else {
        const tile = 0.7
        const row = Math.floor(z / tile)
        const tu = (((x + row * 0.35) / tile) % 1 + 1) % 1
        const tv = ((z / tile) % 1 + 1) % 1
        const grout = tu < 0.05 || tv < 0.05
        const id = Math.floor((x + row * 0.35) / tile) * 13 + row * 7
        const tint = ((Math.sin(id * 12.9898) * 43758.5453) % 1 + 1) % 1
        color = grout ? pigment(R.grout, s.rand()) : pigment(R.flag, clamp(0.2 + 0.45 * tint + 0.15 * s.rand(), 0, 1))
        // Torchlight pools near the side walls.
        color = mixColor(color, 0x6a4020, Math.exp(-((Math.abs(x) - 4.2) ** 2 + (z + 2.6) ** 2) / 2.5) * 0.35)
      }
      s.dot([x + (s.rand() - 0.5) * 0.008, 0.002, z + (s.rand() - 0.5) * 0.008], [0, 1, 0], step * 0.78, color, { thickness: 0.1, shape: 0 })
    }
  }
}

/* ------------------------------------------------------------------ walls */

function stoneWall(s: KittSurface, along: number, y: number) {
  // Ashlar blocks in running bond, with a dark plinth.
  if (y < 0.3) return pigment(R.grout, 0.6 + 0.3 * s.rand())
  const course = Math.floor(y / 0.42)
  const bu = (((along + course * 0.45) / 0.9) % 1 + 1) % 1
  const bv = ((y / 0.42) % 1 + 1) % 1
  if (bu < 0.04 || bv < 0.06) return pigment(R.grout, s.rand())
  const id = Math.floor((along + course * 0.45) / 0.9) * 11 + course * 5
  const tint = ((Math.sin(id * 78.233) * 43758.5453) % 1 + 1) % 1
  return pigment(R.wall, clamp(0.15 + 0.5 * tint + 0.2 * s.rand(), 0, 1))
}

function walls(s: KittSurface) {
  s.panel([H.left, 0, H.back], [H.right, 0, H.back], [H.right, H.height, H.back], [H.left, H.height, H.back], [0, 0, 1], (_u, _v, p) => {
    // A tall arched doorway behind the challenged player, dark beyond.
    const dx = Math.abs(p[0])
    if (dx < 1.1 && (p[1] < 2.6 || Math.hypot(p[0], p[1] - 2.6) < 1.1)) return mixColor(pigment(R.grout, s.rand()), 0x05030a, 0.5)
    if (dx < 1.32 && (p[1] < 2.6 || Math.hypot(p[0], p[1] - 2.6) < 1.32)) return pigment(R.gold, 0.3 + 0.25 * s.rand())
    return stoneWall(s, p[0], p[1])
  }, { step: 0.07 })
  for (const side of [-1, 1]) {
    const x = side * H.right
    s.panel([x, 0, H.front], [x, 0, H.back], [x, H.height, H.back], [x, H.height, H.front], [-side, 0, 0],
      (_u, _v, p) => stoneWall(s, p[2], p[1]), { step: 0.085 })
  }
  // Dark timber ceiling with beams running across.
  s.panel([H.left, H.height, H.back], [H.right, H.height, H.back], [H.right, H.height, H.front], [H.left, H.height, H.front], [0, -1, 0],
    (_u, _v, p) => ((p[2] / 1.2) % 1 + 1) % 1 < 0.16 ? pigment(R.oak, 0.55) : pigment(R.oak, 0.1 + 0.15 * s.rand()), { step: 0.12 })
}

function torch(s: KittSurface, at: Vec3, out: Vec3) {
  s.rod([at[0], at[1] - 0.35, at[2]], [at[0] + out[0] * 0.18, at[1], at[2] + out[2] * 0.18], 0.03, pigment(R.iron, 0.6), { step: 0.02 })
  const cup: Vec3 = [at[0] + out[0] * 0.2, at[1] + 0.04, at[2] + out[2] * 0.2]
  s.tube((t) => [cup[0], cup[1] + t * 0.1, cup[2]], (t) => 0.05 + t * 0.04, pigment(R.iron, 0.5), { step: 0.018 })
  s.oval([cup[0], cup[1] + 0.2, cup[2]], [0.06, 0.13, 0.06], 0xffb048, { step: 0.016, shape: 0, emissive: 1.5, group: G.LIGHTS })
  s.oval([cup[0], cup[1] + 0.17, cup[2]], [0.035, 0.07, 0.035], 0xfff0b0, { step: 0.012, shape: 0, emissive: 1.8, group: G.LIGHTS })
  s.glow([cup[0] + out[0] * 0.15, cup[1] + 0.25, cup[2] + out[2] * 0.15], [0.7, 0.85, 0.7], 0xff8a30, 0.26, { group: G.LIGHTS })
}

function pillars(s: KittSurface) {
  for (const x of [-4.2, 4.2]) {
    for (const z of [-2.6, 1.4]) {
      s.tube((t) => [x, t * H.height, z], (t) => 0.32 - 0.04 * Math.sin(t * Math.PI), (t) => {
        const band = Math.abs(t - 0.06) < 0.02 || Math.abs(t - 0.92) < 0.02
        return band ? pigment(R.gold, 0.45 + 0.2 * s.rand()) : pigment(R.wall, 0.35 + 0.35 * s.rand())
      }, { step: 0.06, shape: 1, thickness: 0.3 })
      // Torches face the table.
      torch(s, [x - Math.sign(x) * 0.34, 2.05, z], [-Math.sign(x), 0, 0])
    }
  }
}

/* ------------------------------------------------------------------ banners */

function banner(s: KittSurface, x: number, z: number, top: number, len: number, ramp: readonly number[], sword: boolean) {
  const w = 0.42
  s.panel([x - w, top - len, z], [x + w, top - len, z], [x + w, top, z], [x - w, top, z], [0, 0, 1], (u, v) => {
    // Swallow-tail hem.
    if (v < 0.12 && Math.abs(u - 0.5) < (0.12 - v) * 2.4) return 0x08080c
    if (u < 0.06 || u > 0.94 || v > 0.95) return pigment(R.gold, 0.55)
    const cu = u - 0.5, cv = v - 0.58
    // A gold sword (point down) or a gold shield on the cloth.
    const mark = sword
      ? (Math.abs(cu) < 0.03 && cv > -0.25 && cv < 0.22) || (Math.abs(cv - 0.14) < 0.025 && Math.abs(cu) < 0.16)
      : Math.abs(cu) < 0.2 - Math.max(0, -cv) * 0.5 && cv > -0.25 && cv < 0.15 && (Math.abs(cu) > 0.14 - Math.max(0, -cv) * 0.5 || cv > 0.1)
    return mark ? pigment(R.gold, 0.75) : pigment(ramp, 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(u * 22)))
  }, { step: 0.035, thickness: 0.2 })
  s.rod([x - w - 0.1, top, z], [x + w + 0.1, top, z], 0.025, pigment(R.gold, 0.7), { step: 0.02 })
}

function banners(s: KittSurface) {
  // Blue for the challenger, red for the challenged player, either side of the doorway.
  banner(s, -2.5, H.back + 0.08, 4.4, 2.4, R.blue, true)
  banner(s, 2.5, H.back + 0.08, 4.4, 2.4, R.red, false)
}

/* ------------------------------------------------------------------ table */

/** The felt colour at a point of the table top. */
function feltPaint(s: KittSurface, x: number, z: number) {
  const top = DUEL_TABLE
  // Gold inlay around the playing field.
  const ex = top.halfWidth - Math.abs(x), ez = top.halfDepth - Math.abs(z)
  if ((ex > 0.1 && ex < 0.13 && ez > 0.1) || (ez > 0.1 && ez < 0.13 && ex > 0.1)) return pigment(R.gold, 0.55 + 0.2 * s.rand())
  // The dividing line and the crossed swords in the middle.
  if (Math.abs(z) < 0.014 && Math.abs(x) > 0.3 && ex > 0.13) return pigment(R.gold, 0.6)
  const swords = [1, -1].some(dir => {
    const u = (x + dir * z) / Math.SQRT2, v = (z - dir * x) / Math.SQRT2
    return (Math.abs(v) < 0.012 && Math.abs(u) < 0.22) || (Math.abs(u + 0.13 * dir) < 0.01 && Math.abs(v) < 0.06)
  })
  if (swords) return pigment(R.gold, 0.8)
  if (Math.abs(Math.hypot(x, z) - 0.27) < 0.01) return pigment(R.gold, 0.5)
  for (const slot of DUEL_SLOTS) {
    const dx = Math.abs(x - slot.position[0]), dz = Math.abs(z - slot.position[2])
    const hw = DUEL_CARD.width / 2 + 0.05, hh = DUEL_CARD.height / 2 + 0.05
    if (dx < hw && dz < hh) {
      // A thin gold frame with diamond corners; the slot itself is a darker, worn bed of felt.
      const fx = hw - dx, fz = hh - dz
      if ((fx < 0.018 || fz < 0.018)) return pigment(R.gold, 0.6 + 0.2 * s.rand())
      if (Math.abs(fx - fz) < 0.012 && fx < 0.07) return pigment(R.gold, 0.45)
      const tint = slot.side === 0 ? 0x10204e : 0x4e1016
      return mixColor(pigment(R.feltDeep, 0.3 + 0.4 * s.rand()), tint, 0.25)
    }
  }
  // Woven baize with a soft pool of light under the chandelier, each half tinted by its side.
  const weave = 0.5 + 0.5 * Math.sin(x * 260) * Math.sin(z * 260)
  const light = Math.exp(-(x * x + z * z) / 1.6)
  let color = pigment(R.felt, clamp(0.25 + 0.3 * weave * 0.4 + 0.45 * light + 0.1 * s.rand(), 0, 1))
  color = mixColor(color, z > 0 ? 0x1a2a5a : 0x5a1a22, 0.08)
  return color
}

function table(s: KittSurface) {
  const top = DUEL_TABLE
  const step = 0.02
  for (let z = -top.halfDepth + step / 2; z < top.halfDepth; z += step) {
    for (let x = -top.halfWidth + step / 2; x < top.halfWidth; x += step) {
      s.dot([x, top.top, z], [0, 1, 0], step * 0.8, feltPaint(s, x, z), { thickness: 0.1, shape: 0 })
    }
  }
  // Padded leather rail with gold studs.
  const rw = 0.12
  const rail = (a: Vec3, b: Vec3) => s.rod(a, b, rw * 0.6, pigment(R.leather, 0.5), { step: 0.03 })
  const y = top.top + 0.04
  const X = top.halfWidth + rw * 0.5, Z = top.halfDepth + rw * 0.5
  rail([-X, y, Z], [X, y, Z])
  rail([-X, y, -Z], [X, y, -Z])
  rail([-X, y, -Z], [-X, y, Z])
  rail([X, y, -Z], [X, y, Z])
  for (let k = 0; k <= 14; k++) {
    const x = -X + (2 * X * k) / 14
    for (const z of [Z, -Z]) s.oval([x, y + rw * 0.55, z], [0.018, 0.012, 0.018], pigment(R.gold, 0.85), { step: 0.01, shape: 0 })
  }
  // Oak apron and a heavy carved base on two pedestals.
  s.block([0, top.top - 0.12, 0], [top.halfWidth * 2 + 0.16, 0.2, top.halfDepth * 2 + 0.16], R.oak, { step: 0.035, skipBottom: false })
  for (const x of [-1.05, 1.05]) {
    s.tube((t) => [x, 0.02 + t * (top.top - 0.24), 0], (t) => 0.16 + 0.1 * Math.cos(t * TAU) ** 2, (t) =>
      Math.abs(t - 0.5) < 0.04 ? pigment(R.gold, 0.6) : pigment(R.oak, 0.35 + 0.3 * s.rand()), { step: 0.03, shape: 1, thickness: 0.3 })
    s.block([x, 0.06, 0], [0.7, 0.12, 1.4], R.oak, { step: 0.035 })
  }
  // A soft pool of light on the felt.
  s.glow([0, top.top + 0.05, 0], [1.6, 0.05, 1.0], 0xffd9a0, 0.08, { group: G.LIGHTS })
}

/* ------------------------------------------------------------------ chandelier */

function chandelier(s: KittSurface) {
  const cy = 3.35
  s.rod([0, H.height, 0], [0, cy + 0.15, 0], 0.02, pigment(R.iron, 0.6), { step: 0.02 })
  // An iron ring of candles.
  const r = 0.75
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * TAU
    s.oval([Math.cos(a) * r, cy, Math.sin(a) * r * 0.62], [0.035, 0.035, 0.035], pigment(R.iron, 0.5), { step: 0.02, shape: 0 })
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2
    const at: Vec3 = [Math.cos(a) * r, cy, Math.sin(a) * r * 0.62]
    s.rod([0, cy + 0.15, 0], at, 0.012, pigment(R.iron, 0.45), { step: 0.02 })
    s.rod([at[0], cy + 0.03, at[2]], [at[0], cy + 0.17, at[2]], 0.022, 0xeee2c8, { step: 0.014 })
    s.oval([at[0], cy + 0.22, at[2]], [0.016, 0.038, 0.016], 0xffc060, { step: 0.01, shape: 0, emissive: 1.5, group: G.LIGHTS })
    s.glow([at[0], cy + 0.23, at[2]], [0.2, 0.25, 0.2], 0xff9a40, 0.28, { group: G.LIGHTS })
  }
  s.glow([0, cy - 0.2, 0], [1.4, 0.7, 1.1], 0xffc070, 0.1, { group: G.LIGHTS })
}
