// The vault (Varasto) as procedural Gaussian splats, after the approved hall-inventory painting:
// walls of numbered brass safe-deposit drawers, grey marble floor with a teal art-deco runner,
// stone pillars with brass lamps, teal pennants with gold fans, a vaulted ceiling of teal glass and
// trailing ivy. Authored in world space around the inventory shots of RoomStage.
import { JACKPOT_GROUPS } from '../../overlay/jackpot/jackpotSceneData'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../../overlay/kitt/kittSurface'

const G = { STATIC: JACKPOT_GROUPS.STATIC, LIGHTS: JACKPOT_GROUPS.TABLE_LIGHTS, BULBS: JACKPOT_GROUPS.BULBS, SIGN: JACKPOT_GROUPS.SIGN }

export const VAULT_LIGHTS: { position: Vec3; color: string; range: number }[] = [
  { position: [-3.4, 2.4, -1.2], color: '#ffe2b0', range: 5 },
  { position: [3.4, 2.4, -1.2], color: '#5fe0d0', range: 6 },
]

const H = { left: -5.6, right: 5.6, back: -5.2, front: 6, height: 5.2 }
const R = {
  marble: [0x3a3c42, 0x4c4f56, 0x60636a, 0x75787f],
  vein: [0x24262b, 0x2e3036],
  teal: [0x06302e, 0x0b4744, 0x12605a, 0x1b7b72],
  brass: [0x3c3424, 0x5a4e32, 0x7c6c46, 0xa08e62, 0xcab88a],
  brassDark: [0x1e1a12, 0x2c261a, 0x3c3424],
  stone: [0x55565a, 0x6c6d71, 0x838488, 0x9c9da0],
  glass: [0x0b4a4c, 0x137070, 0x1e9690, 0x46c4b4],
  ivy: [0x123a14, 0x1d5420, 0x2a702c, 0x3c8a38],
  wood: [0x1c0c08, 0x2c140c, 0x3e1e12],
}

let cached: KittDioramaCloud | undefined
export function getVaultHallCloud() {
  if (!cached) {
    const s = new KittSurface(5151)
    s.defaultGroup = G.STATIC
    floor(s)
    drawerWalls(s)
    ceiling(s)
    pillars(s)
    cached = s.finish(new Set([G.BULBS, G.SIGN]))
  }
  return cached
}

function floor(s: KittSurface) {
  const step = 0.075
  for (let z = H.back + step / 2; z < H.front; z += step) {
    for (let x = H.left + step / 2; x < H.right; x += step) {
      let color: number
      const runner = Math.abs(x) < 1.05 && z < 4.5
      if (runner) {
        // Teal runner with a gold border and a deco chevron pattern.
        const edge = Math.abs(x)
        const chevron = Math.abs(((z + Math.abs(x) * 0.8) * 1.6) % 1 - 0.5) < 0.05 && edge < 0.8
        color = edge > 0.96 || Math.abs(edge - 0.86) < 0.025 || chevron ? pigment(R.brass, 0.5 + 0.2 * s.rand()) : pigment(R.teal, 0.35 + 0.3 * s.rand())
      } else {
        const tile = 0.8
        const grout = ((x / tile) % 1 + 1) % 1 < 0.035 || ((z / tile) % 1 + 1) % 1 < 0.035
        const vein = Math.abs(Math.sin(x * 2.3 + Math.sin(z * 1.7) * 1.6 + z * 0.9)) < 0.05
        color = grout ? pigment(R.vein, s.rand()) : vein ? pigment(R.vein, 0.6) : pigment(R.marble, 0.3 + 0.45 * s.rand())
        color = mixColor(color, 0x9aa4a8, Math.exp(-((x * x) / 6)) * 0.18)
      }
      s.dot([x, 0.002, z], [0, 1, 0], step * 0.78, color, { thickness: 0.1, shape: 0 })
    }
  }
}

/** A wall of brass drawers, 0.5 m cells with a handle and a nameplate, and a walnut skirting. */
function drawerPaint(s: KittSurface, along: number, y: number) {
  if (y < 0.25) return pigment(R.wood, 0.4 + 0.3 * s.rand())
  const cu = ((along / 0.5) % 1 + 1) % 1
  const cv = (((y - 0.25) / 0.42) % 1 + 1) % 1
  if (cu < 0.07 || cv < 0.08) return pigment(R.brassDark, 0.3 + 0.3 * s.rand())
  const plate = Math.abs(cu - 0.5) < 0.16 && Math.abs(cv - 0.72) < 0.08
  const handle = Math.abs(cu - 0.5) < 0.12 && Math.abs(cv - 0.42) < 0.04
  if (plate) return pigment(R.brass, 0.85)
  if (handle) return pigment(R.brass, 0.95)
  return pigment(R.brass, 0.38 + 0.2 * s.rand() + 0.15 * cv)
}

function drawerWalls(s: KittSurface) {
  const top = 3.6
  // Back wall: drawers either side of a central arch with a lit drawer bay inside.
  s.panel([H.left, 0, H.back], [H.right, 0, H.back], [H.right, H.height, H.back], [H.left, H.height, H.back], [0, 0, 1], (_u, _v, p) => {
    const arch = Math.abs(p[0]) < 1.4 && (p[1] < 3 || Math.hypot(p[0], p[1] - 3) < 1.4)
    if (arch) return p[1] < 3.0 ? drawerPaint(s, p[0], p[1]) : pigment(R.glass, 0.35 + 0.3 * s.rand())
    if (Math.abs(Math.hypot(p[0], p[1] - 3) - 1.48) < 0.08 && p[1] > 3) return pigment(R.stone, 0.6)
    return p[1] < top ? drawerPaint(s, p[0], p[1]) : pigment(R.stone, 0.4 + 0.3 * s.rand())
  }, { step: 0.07 })
  for (const side of [-1, 1]) {
    const x = side * H.right
    s.panel([x, 0, H.front], [x, 0, H.back], [x, H.height, H.back], [x, H.height, H.front], [-side, 0, 0],
      (_u, _v, p) => p[1] < top ? drawerPaint(s, p[2], p[1]) : pigment(R.stone, 0.4 + 0.3 * s.rand()), { step: 0.075 })
    // Brass cornice over the drawers.
    s.rod([x - side * 0.05, top + 0.05, H.front], [x - side * 0.05, top + 0.05, H.back], 0.06, pigment(R.brass, 0.7), { step: 0.04 })
  }
  s.rod([H.left, top + 0.05, H.back + 0.05], [H.right, top + 0.05, H.back + 0.05], 0.06, pigment(R.brass, 0.7), { step: 0.04 })
  s.glow([0, 1.6, H.back + 0.4], [1.3, 1.5, 0.4], 0xffd890, 0.16, { group: G.LIGHTS })
}

function ceiling(s: KittSurface) {
  // A barrel vault of teal glass panes between stone ribs.
  const steps = 64
  for (let i = 0; i < steps; i++) {
    const a = (i + 0.5) / steps * Math.PI
    const x = Math.cos(a) * H.right
    const y = 3.9 + Math.sin(a) * 1.5
    const n: Vec3 = [-Math.cos(a), -Math.sin(a), 0]
    for (let z = H.back; z < H.front; z += 0.11) {
      const rib = Math.abs(((z + 5.2) % 1.6) - 0.8) > 0.72 || i % 8 === 0
      const color = rib ? pigment(R.stone, 0.45 + 0.2 * s.rand()) : pigment(R.glass, 0.3 + 0.5 * s.rand())
      s.dot([x, y, z], n, 0.09, color, { thickness: 0.15, shape: 0, emissive: rib ? 0 : 0.35 })
    }
  }
  s.glow([0, 4.6, -1], [3.5, 0.6, 4.5], 0x3fc7b8, 0.12, { group: G.LIGHTS })
}

function lamp(s: KittSurface, at: Vec3) {
  s.oval(at, [0.09, 0.14, 0.09], 0xffdf9a, { step: 0.02, shape: 0, emissive: 1.1, group: G.LIGHTS })
  s.tube((t) => [at[0] + Math.cos(t * TAU) * 0.1, at[1] + 0.15, at[2] + Math.sin(t * TAU) * 0.1], 0.02, pigment(R.brass, 0.8), { step: 0.02 })
  s.glow(at, [0.5, 0.6, 0.5], 0xffb860, 0.25, { group: G.LIGHTS })
}

function pennant(s: KittSurface, x: number, z: number, faceX: number) {
  const w = 0.3
  const top = 3.45
  const len = 1.3
  const n: Vec3 = [faceX, 0, faceX === 0 ? 1 : 0]
  const at = (u: number, v: number): Vec3 => faceX === 0 ? [x + (u - 0.5) * 2 * w, top - (1 - v) * len, z] : [x, top - (1 - v) * len, z + (u - 0.5) * 2 * w]
  s.panel(at(0, 0), at(1, 0), at(1, 1), at(0, 1), n, (u, v) => {
    if (u < 0.07 || u > 0.93) return pigment(R.brass, 0.6)
    const fx = u - 0.5
    const fy = v - 0.35
    const angle = Math.atan2(fx, fy)
    const fan = fy > 0 && Math.hypot(fx, fy) < 0.32 && Math.abs(angle) < 1.1 && Math.abs(((angle / 0.27) % 1 + 1) % 1 - 0.5) < 0.18
    return fan ? pigment(R.brass, 0.8) : pigment(R.teal, 0.3 + 0.3 * s.rand())
  }, { step: 0.035, thickness: 0.2 })
}

function ivy(s: KittSurface, from: Vec3, length: number, seed: number) {
  for (let k = 0; k < length * 40; k++) {
    const t = k / (length * 40)
    const p: Vec3 = [from[0] + Math.sin(t * 9 + seed) * 0.18, from[1] - t * length, from[2] + Math.cos(t * 7 + seed) * 0.12]
    s.dot(p, [Math.sin(k), 0.3, Math.cos(k)], 0.05 + 0.02 * s.rand(), pigment(R.ivy, s.rand()), { thickness: 0.25, shape: 1 })
  }
}

function pillars(s: KittSurface) {
  for (const x of [-3.9, 3.9]) {
    for (const z of [-3.6, -0.9]) {
      s.block([x, 0.2, z], [0.8, 0.4, 0.8], R.stone, { step: 0.05 })
      s.block([x, 1.95, z], [0.62, 3.1, 0.62], R.stone, { step: 0.055 })
      s.block([x, 3.6, z], [0.82, 0.22, 0.82], R.brass, { step: 0.045, skipBottom: false })
      lamp(s, [x + (x < 0 ? 0.42 : -0.42), 2.35, z + 0.1])
      pennant(s, x + (x < 0 ? 0.32 : -0.32), z + 0.32, 0)
      ivy(s, [x + (x < 0 ? -0.3 : 0.3), 3.6, z + 0.31], clamp(1.4 + (z + 3.6) * 0.2, 1, 2.4), x + z)
    }
  }
  // Brass planters with greenery by the far pillars.
  for (const x of [-2.6, 2.6]) {
    s.tube((t) => [x, t * 0.7, -2.9], (t) => 0.2 + 0.08 * Math.sin(t * Math.PI), pigment(R.brass, 0.7), { step: 0.03 })
    for (let k = 0; k < 220; k++) {
      const a = s.rand() * TAU
      const r = s.rand() * 0.38
      s.dot([x + Math.cos(a) * r, 0.75 + s.rand() * 0.9 * (1 - r), -2.9 + Math.sin(a) * r], [Math.cos(a), 0.6, Math.sin(a)], 0.06, pigment(R.ivy, s.rand()), { thickness: 0.3 })
    }
  }
}
