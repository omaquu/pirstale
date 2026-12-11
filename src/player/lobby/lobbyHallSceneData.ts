// The player lobby (Aula) as procedural Gaussian splats: a grand Gothic castle hall. A nave of
// dark stone flags with a crimson runner leads past a floating Pirstale crystal to the great iron
// gate of the raid (Taistelu) under a rose window. Three pointed doorways on each side wall lead to
// the other rooms: the economy on the left (Kasino, Huutokauppa, Kauppa) and the hero's own rooms on
// the right (Peliwiki, Varasto, Kaksintaistelu). Clustered piers carry a ribbed pointed vault with a
// starry blue web, iron chandeliers and torches light the hall. Authored in world space around the
// lobby shots of RoomStage.
import { JACKPOT_GROUPS } from '../../overlay/jackpot/jackpotSceneData'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../../overlay/kitt/kittSurface'

export const LOBBY_GROUPS = {
  STATIC: JACKPOT_GROUPS.STATIC,
  /** The floating crystal: its own group so it can turn and bob. */
  CRYSTAL: JACKPOT_GROUPS.REEL_0,
  BULBS: JACKPOT_GROUPS.BULBS,
  SIGN: JACKPOT_GROUPS.SIGN,
  /** Candles, torches and glass: these flicker in the splat shader. */
  LIGHTS: JACKPOT_GROUPS.TABLE_LIGHTS,
} as const

export type LobbyGate = 'battle' | 'duels' | 'inventory' | 'shop' | 'market' | 'slots' | 'wiki'

export const LOBBY_HALL = { left: -6.2, right: 6.2, back: -9.4, front: 10.4, wall: 6.4, apex: 9.6 }
/** The pier lines across the nave; the doorways sit in the bays between them. */
export const LOBBY_PIERS = [6.0, 2.6, -0.8, -4.2, -7.6] as const
/** The bays between the piers that hold the side doorways, nearest first. */
export const LOBBY_BAYS = [0.9, -2.5, -5.9] as const
const BAYS = LOBBY_BAYS
export const LOBBY_CRYSTAL: Vec3 = [0, 2.2, 0.9]

const DOOR = { half: 1.05, spring: 2.5 }
const MAIN_GATE = { half: 1.7, spring: 3.0 }

/** Where each gate is, which way it faces and its own light colour. */
export const LOBBY_GATES: Record<LobbyGate, { center: Vec3; normal: Vec3; width: number; height: number; color: number }> = {
  slots: { center: [LOBBY_HALL.left, 0, BAYS[0]], normal: [1, 0, 0], width: DOOR.half * 2, height: archApex(DOOR.half, DOOR.spring), color: 0xff4fa8 },
  market: { center: [LOBBY_HALL.left, 0, BAYS[1]], normal: [1, 0, 0], width: DOOR.half * 2, height: archApex(DOOR.half, DOOR.spring), color: 0xb07bff },
  shop: { center: [LOBBY_HALL.left, 0, BAYS[2]], normal: [1, 0, 0], width: DOOR.half * 2, height: archApex(DOOR.half, DOOR.spring), color: 0xffd36a },
  wiki: { center: [LOBBY_HALL.right, 0, BAYS[0]], normal: [-1, 0, 0], width: DOOR.half * 2, height: archApex(DOOR.half, DOOR.spring), color: 0xf3e2a0 },
  inventory: { center: [LOBBY_HALL.right, 0, BAYS[1]], normal: [-1, 0, 0], width: DOOR.half * 2, height: archApex(DOOR.half, DOOR.spring), color: 0x3fe0c8 },
  duels: { center: [LOBBY_HALL.right, 0, BAYS[2]], normal: [-1, 0, 0], width: DOOR.half * 2, height: archApex(DOOR.half, DOOR.spring), color: 0x6fa8ff },
  battle: { center: [0, 0, LOBBY_HALL.back], normal: [0, 0, 1], width: MAIN_GATE.half * 2, height: archApex(MAIN_GATE.half, MAIN_GATE.spring), color: 0xff7a2e },
}

/** Two local lights for the splat shader: the crystal's cold glow and the fire behind the raid gate. */
export const LOBBY_LIGHTS: { position: Vec3; color: string; range: number }[] = [
  { position: [LOBBY_CRYSTAL[0], LOBBY_CRYSTAL[1], LOBBY_CRYSTAL[2]], color: '#9d86ff', range: 7.5 },
  { position: [0, 2.6, LOBBY_HALL.back + 1.2], color: '#ff8a3a', range: 7 },
]

const H = LOBBY_HALL
const R = {
  flag: [0x16141b, 0x1e1b24, 0x27232e, 0x312c39],
  flagLight: [0x2c2832, 0x38333f, 0x46404e],
  grout: [0x08070b, 0x0d0c11],
  stone: [0x2a2630, 0x36313d, 0x433d4b, 0x524b5a],
  stoneLight: [0x4c4654, 0x5e5768, 0x726a7c, 0x8a8294],
  stoneDark: [0x121016, 0x19161e, 0x221e28],
  crimson: [0x2a040c, 0x420814, 0x5c0d1d, 0x781428],
  gold: [0x3a2c12, 0x5e4620, 0x8a6a30, 0xb89448, 0xe2c27a],
  iron: [0x0e0e12, 0x17171c, 0x222228, 0x2e2e36],
  vaultBlue: [0x070a1c, 0x0b1028, 0x101838, 0x16214a],
  wood: [0x170b07, 0x24120a, 0x33190e],
  crystal: [0x3b1f8a, 0x5a35c8, 0x7f62ff, 0xa898ff, 0xd8d0ff],
}

let cached: KittDioramaCloud | undefined

export function getLobbyHallCloud() {
  if (!cached) {
    const s = new KittSurface(9393)
    s.defaultGroup = LOBBY_GROUPS.STATIC
    buildFloor(s)
    buildSideWalls(s)
    buildEndWall(s)
    buildVault(s)
    buildPiers(s)
    buildChandeliers(s)
    buildDais(s)
    buildCrystal(s)
    cached = s.finish(new Set([LOBBY_GROUPS.BULBS, LOBBY_GROUPS.SIGN]))
  }
  return cached
}

/* ---------------------------------------------------------------- shapes */

/** The apex height of an equilateral pointed arch of the given half width. */
function archApex(half: number, spring: number) {
  return spring + half * Math.sqrt(3)
}

/** Inside an equilateral pointed arch: u is the distance from its centre line, v the height. */
function inPointedArch(u: number, v: number, half: number, spring: number) {
  const du = Math.abs(u)
  if (du > half || v < 0) return false
  if (v <= spring) return true
  return Math.hypot(du + half, v - spring) <= half * 2
}

/** A hash of a cell to [0, 1), stable across runs. */
function cellNoise(a: number, b: number) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** The vault's height above a point across the nave: a pointed arch springing from both walls. */
const VAULT_C = (H.right * H.right - (H.apex - H.wall) ** 2) / (2 * H.right)
const VAULT_R = H.right - VAULT_C
export function vaultHeight(x: number) {
  const dx = Math.min(H.right, Math.abs(x)) - VAULT_C
  return H.wall + Math.sqrt(Math.max(0, VAULT_R * VAULT_R - dx * dx))
}

/* ----------------------------------------------------------------- floor */

function buildFloor(s: KittSurface) {
  const step = 0.085
  const flag = 1.0
  const [cx, , cz] = LOBBY_CRYSTAL
  for (let z = H.back + step / 2; z < H.front + 1.2; z += step) {
    for (let x = H.left + step / 2; x < H.right; x += step) {
      const fx = Math.floor((x + 0.5) / flag)
      const fz = Math.floor(z / flag)
      const tu = ((x + 0.5) / flag) - fx
      const tv = (z / flag) - fz
      const grout = tu < 0.035 || tv < 0.035
      const checker = (fx + fz) & 1
      const noise = cellNoise(fx, fz)
      let color = grout ? pigment(R.grout, s.rand())
        : checker ? pigment(R.flagLight, 0.25 + 0.5 * noise + 0.15 * s.rand()) : pigment(R.flag, 0.25 + 0.55 * noise + 0.15 * s.rand())
      // A gold mosaic ring under the crystal with a dark star inside.
      const dr = Math.hypot(x - cx, z - cz)
      const angle = Math.atan2(z - cz, x - cx)
      if (dr < 1.95) {
        if (dr > 1.78) color = pigment(R.gold, 0.45 + 0.4 * s.rand())
        else if (dr > 1.62) color = pigment(R.crimson, 0.4 + 0.3 * s.rand())
        else {
          const star = dr < 0.45 + 0.95 * Math.pow(Math.abs(Math.cos(angle * 4)), 6)
          color = star ? mixColor(pigment(R.gold, 0.55 + 0.3 * s.rand()), 0x7f62ff, 0.15) : pigment(R.stoneDark, 0.3 + 0.4 * s.rand())
        }
      } else if (Math.abs(x) < 1.15 && z > H.back + 1.8) {
        // The crimson runner with gold borders and a repeating fleur pattern.
        const edge = Math.abs(x)
        if (edge > 1.05) color = pigment(R.gold, 0.4 + 0.3 * s.rand())
        else if (edge > 0.97) color = pigment(R.crimson, 0.15)
        else if (edge > 0.9) color = pigment(R.gold, 0.55 + 0.3 * s.rand())
        else {
          const mz = ((z % 1.1) + 1.1) % 1.1 - 0.55
          const motif = Math.abs(x) + Math.abs(mz) < 0.26 && Math.abs(x) + Math.abs(mz) > 0.18
          color = motif ? pigment(R.gold, 0.5) : pigment(R.crimson, 0.35 + 0.35 * s.rand() + 0.12 * Math.sin(x * 9))
        }
      }
      // Light pooling under the crystal and before each gate, in the gate's colour.
      const pool = Math.exp(-(dr * dr) / 6) * 0.22
      if (pool > 0.01 && !grout) color = mixColor(color, 0x8a78ff, pool)
      for (const gate of Object.values(LOBBY_GATES)) {
        const gx = gate.center[0] + gate.normal[0] * 0.6
        const gz = gate.center[2] + gate.normal[2] * 0.6
        const spill = Math.exp(-((x - gx) ** 2 + (z - gz) ** 2) / (gate.width * 0.55)) * 0.45
        if (spill > 0.02 && !grout) color = mixColor(color, gate.color, spill)
      }
      s.dot([x + (s.rand() - 0.5) * 0.008, 0.002, z + (s.rand() - 0.5) * 0.008], [0, 1, 0], step * 0.78, color, { thickness: 0.1, shape: 0 })
    }
  }
}

/* ----------------------------------------------------------------- walls */

/** Ashlar masonry: stone courses with offset joints, a dado and a moulding under the vault. */
function masonry(s: KittSurface, along: number, y: number) {
  if (y < 0.5) return pigment(R.stoneDark, 0.35 + 0.4 * s.rand())
  if (Math.abs(y - 0.55) < 0.05 || Math.abs(y - (H.wall - 0.15)) < 0.12) return pigment(R.stoneLight, 0.45 + 0.3 * s.rand())
  const course = 0.42
  const row = Math.floor(y / course)
  const shift = row % 2 ? 0.45 : 0
  const block = 0.9
  const col = Math.floor((along + shift) / block)
  const fu = (along + shift) / block - col
  const fv = y / course - row
  if (fu < 0.03 || fv < 0.05) return pigment(R.stoneDark, 0.2 + 0.2 * s.rand())
  return pigment(R.stone, 0.2 + 0.55 * cellNoise(col, row) + 0.15 * s.rand())
}

type Wall = { point: (along: number, y: number) => Vec3; normal: Vec3 }

/** A pointed doorway: a stone surround with a gold keystone, jambs and a glowing recess of the gate's colour. */
function doorway(s: KittSurface, wall: Wall, along: number, half: number, spring: number, color: number, depth: number) {
  const apex = archApex(half, spring)
  const inward = wall.normal
  const out = (p: Vec3, d: number): Vec3 => [p[0] - inward[0] * d, p[1], p[2] - inward[2] * d]
  const step = 0.065
  // Jambs and soffit: the inside of the arch traced around its edge, stepping back into the wall.
  const edge: [number, number][] = []
  for (let y = 0; y <= spring; y += step) edge.push([-half, y], [half, y])
  for (let a = 0; a <= Math.PI / 3; a += step / (half * 2)) {
    edge.push([half - half * 2 * Math.cos(a), spring + half * 2 * Math.sin(a)])
    edge.push([-(half - half * 2 * Math.cos(a)), spring + half * 2 * Math.sin(a)])
  }
  for (const [u, v] of edge) {
    for (let d = 0.02; d < depth; d += step) {
      const p = out(wall.point(along + u, v), d)
      const toward: Vec3 = [-Math.sign(u) * (inward[2] !== 0 ? 1 : 0), v > spring ? -1 : 0, -Math.sign(u) * (inward[0] !== 0 ? 1 : 0)]
      const glowT = d / depth
      const c = mixColor(pigment(R.stone, 0.3 + 0.35 * s.rand()), color, 0.15 + 0.35 * glowT)
      s.dot(p, toward, step * 0.8, c, { thickness: 0.14 })
    }
  }
  // The back of the recess: a haze of the gate's colour, brightest low in the middle.
  for (let v = step / 2; v < apex; v += step) {
    for (let u = -half + step / 2; u < half; u += step) {
      if (!inPointedArch(u, v, half, spring)) continue
      const glow = clamp(1 - Math.hypot(u / half, (v - spring * 0.6) / apex) * 0.8, 0, 1)
      const c = mixColor(0x05040a, color, 0.35 + 0.6 * glow * (0.85 + 0.15 * s.rand()))
      s.dot(out(wall.point(along + u, v), depth), inward, step * 0.8, c, { thickness: 0.12, emissive: 0.5 + 0.7 * glow, group: LOBBY_GROUPS.LIGHTS })
    }
  }
  const mid = out(wall.point(along, spring * 0.7), depth * 0.55)
  s.glow(mid, [half * 0.9 + Math.abs(inward[0]) * 0.3, spring * 0.8, half * 0.9 + Math.abs(inward[2]) * 0.3], color, 0.32, { group: LOBBY_GROUPS.LIGHTS })
  // Moulded surround: two rings of light voussoirs, the outer with a gold keystone.
  for (let v = 0; v < apex + 0.3; v += 0.045) {
    for (let u = -half - 0.3; u < half + 0.3; u += 0.045) {
      if (inPointedArch(u, v, half, spring) || !inPointedArch(u, v, half + 0.28, spring)) continue
      const outer = !inPointedArch(u, v, half + 0.14, spring)
      const keystone = Math.abs(u) < 0.13 && v > apex - 0.05
      const voussoir = Math.floor(Math.atan2(v - spring, u) * 9) % 2 === 0
      const c = keystone ? pigment(R.gold, 0.6 + 0.3 * s.rand()) : outer ? pigment(R.stoneLight, (voussoir ? 0.45 : 0.6) + 0.2 * s.rand()) : pigment(R.stoneLight, 0.25 + 0.2 * s.rand())
      const p = wall.point(along + u, v)
      s.dot([p[0] + inward[0] * (outer ? 0.07 : 0.03), p[1], p[2] + inward[2] * (outer ? 0.07 : 0.03)], inward, 0.045 * 0.8, c, { thickness: 0.2, emissive: keystone ? 0.25 : 0 })
    }
  }
}

/** A tall lancet of stained glass with stone tracery, lit from outside. */
function lancet(s: KittSurface, wall: Wall, along: number, bottom: number, half: number, spring: number, palette: number[]) {
  const apex = archApex(half, spring - bottom) + bottom
  const step = 0.045
  for (let v = bottom; v < apex + 0.12; v += step) {
    for (let u = -half - 0.12; u < half + 0.12; u += step) {
      const inside = inPointedArch(u, v - bottom, half, spring - bottom)
      const frame = !inside && inPointedArch(u, v - bottom, half + 0.1, spring - bottom)
      if (!inside && !frame) continue
      const p = wall.point(along + u, v)
      if (frame) {
        s.dot([p[0] + wall.normal[0] * 0.04, p[1], p[2] + wall.normal[2] * 0.04], wall.normal, step * 0.8, pigment(R.stoneLight, 0.5 + 0.2 * s.rand()), { thickness: 0.2 })
        continue
      }
      // Lead lines: a mullion, diamond quarries and a small rose at the top.
      const mullion = Math.abs(u) < 0.03
      const qa = (u * 5 + (v - bottom) * 3.2)
      const qb = (u * 5 - (v - bottom) * 3.2)
      const lead = mullion || Math.abs(qa - Math.round(qa)) < 0.07 || Math.abs(qb - Math.round(qb)) < 0.07
      const cell = Math.floor(qa) * 7 + Math.floor(qb) * 3
      const pane = palette[((cell % palette.length) + palette.length) % palette.length]
      const height = (v - bottom) / (apex - bottom)
      const c = lead ? pigment(R.iron, 0.4) : mixColor(pane, 0xffffff, 0.08 + 0.18 * height + 0.06 * s.rand())
      s.dot([p[0] - wall.normal[0] * 0.02, p[1], p[2] - wall.normal[2] * 0.02], wall.normal, step * 0.82, c,
        { thickness: 0.1, emissive: lead ? 0 : 0.85, group: lead ? LOBBY_GROUPS.STATIC : LOBBY_GROUPS.LIGHTS })
    }
  }
  const mid = wall.point(along, (bottom + apex) / 2)
  s.glow([mid[0] + wall.normal[0] * 0.35, mid[1], mid[2] + wall.normal[2] * 0.35], [0.5 + Math.abs(wall.normal[2]) * half, (apex - bottom) * 0.5, 0.5 + Math.abs(wall.normal[0]) * half],
    palette[1], 0.14, { group: LOBBY_GROUPS.LIGHTS })
}

/** A round shield above a doorway with the room's emblem painted in glowing gold or colour. */
function emblem(s: KittSurface, wall: Wall, along: number, y: number, color: number, symbol: (x: number, y: number) => number | undefined, r = 0.46) {
  const step = 0.03
  for (let ly = -r; ly <= r; ly += step) {
    for (let lx = -r; lx <= r; lx += step) {
      const d = Math.hypot(lx, ly)
      if (d > r) continue
      const p = wall.point(along + lx, y + ly)
      const lift = 0.09 - d * 0.05
      const at: Vec3 = [p[0] + wall.normal[0] * lift, p[1], p[2] + wall.normal[2] * lift]
      if (d > r - 0.06) {
        s.dot(at, wall.normal, step * 0.85, pigment(R.gold, 0.5 + 0.35 * s.rand()), { thickness: 0.2, emissive: 0.15 })
        continue
      }
      const mark = symbol(lx / (r - 0.08), ly / (r - 0.08))
      if (mark !== undefined) s.dot(at, wall.normal, step * 0.85, mark, { thickness: 0.2, emissive: 0.75, group: LOBBY_GROUPS.LIGHTS })
      else s.dot(at, wall.normal, step * 0.85, mixColor(pigment(R.stoneDark, 0.4 + 0.3 * s.rand()), color, 0.12), { thickness: 0.2 })
    }
  }
  const p = wall.point(along, y)
  s.glow([p[0] + wall.normal[0] * 0.25, p[1], p[2] + wall.normal[2] * 0.25], 0.42, color, 0.16, { group: LOBBY_GROUPS.LIGHTS })
}

const near = (a: number, b: number, w: number) => Math.abs(a - b) < w
/** Distance from point (x, y) to the segment a-b, all in the emblem's unit disc. */
function segment(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
  return Math.hypot(x - ax - dx * t, y - ay - dy * t)
}

const SYMBOLS: Record<Exclude<LobbyGate, 'battle'>, (x: number, y: number) => number | undefined> = {
  // A red diamond card suit with a gold pip.
  slots: (x, y) => Math.abs(x) * 1.25 + Math.abs(y) < 0.8 ? (Math.abs(x) * 1.25 + Math.abs(y) < 0.18 ? 0xffd36a : 0xff3f7a) : undefined,
  // A gavel: head and handle, with its striking block.
  market: (x, y) => {
    const head = segment(x, y, -0.55, 0.3, 0.05, 0.62) < 0.17
    const handle = segment(x, y, -0.2, 0.45, 0.55, -0.45) < 0.07
    const block = Math.abs(y + 0.62) < 0.08 && Math.abs(x + 0.2) < 0.45
    return head || handle || block ? 0xd6b3ff : undefined
  },
  // The game's gold sign: a coin with a diamond cut through it.
  shop: (x, y) => {
    const d = Math.hypot(x, y)
    if (Math.abs(x) + Math.abs(y) < 0.36) return undefined
    return d < 0.72 && d > 0.6 || d < 0.6 && Math.abs(x) + Math.abs(y) < 0.48 ? 0xffd36a : d < 0.6 ? 0xb88a2a : undefined
  },
  // An open book with lines of text.
  wiki: (x, y) => {
    const page = Math.abs(x) < 0.72 && y < 0.45 - Math.abs(x) * 0.18 && y > -0.5 - Math.abs(x) * 0.12
    if (!page) return undefined
    if (Math.abs(x) < 0.04) return 0x8a6a30
    const line = Math.abs(x) > 0.12 && Math.abs(x) < 0.62 && near(((y + 0.5) * 6.5) % 1, 0.5, 0.12)
    return line ? 0x6a5530 : 0xf3e2a0
  },
  // A vault door wheel: ring, hub and six spokes.
  inventory: (x, y) => {
    const d = Math.hypot(x, y)
    const a = Math.atan2(y, x)
    const spoke = d < 0.7 && Math.abs(Math.sin(a * 3)) < 0.14 / Math.max(d, 0.1)
    return d < 0.78 && d > 0.62 || d < 0.2 || spoke ? 0x5ff2dc : undefined
  },
  // Two crossed swords with guards.
  duels: (x, y) => {
    const bladeA = segment(x, y, -0.62, -0.62, 0.55, 0.62) < 0.06
    const bladeB = segment(x, y, 0.62, -0.62, -0.55, 0.62) < 0.06
    const guardA = segment(x, y, -0.62, -0.25, -0.25, -0.62) < 0.05
    const guardB = segment(x, y, 0.62, -0.25, 0.25, -0.62) < 0.05
    return guardA || guardB ? 0xffd36a : bladeA || bladeB ? 0xb8d4ff : undefined
  },
}

function buildSideWalls(s: KittSurface) {
  const step = 0.085
  const sides: [-1 | 1, Exclude<LobbyGate, 'battle'>[]][] = [[-1, ['slots', 'market', 'shop']], [1, ['wiki', 'inventory', 'duels']]]
  for (const [side, gates] of sides) {
    const x = side < 0 ? H.left : H.right
    const wall: Wall = { point: (z, y) => [x, y, z], normal: [-side, 0, 0] }
    const windows = [8.2, 4.3, -8.5]
    for (let z = H.back + step / 2; z < H.front; z += step) {
      for (let y = step / 2; y < H.wall; y += step) {
        if (BAYS.some(bz => inPointedArch(z - bz, y, DOOR.half + 0.02, DOOR.spring))) continue
        if (windows.some(wz => inPointedArch(z - wz, y - 1.4, 0.52, 3.2))) continue
        s.dot([x, y, z], wall.normal, step * 0.78, masonry(s, z, y), { thickness: 0.12 })
      }
    }
    gates.forEach((gate, i) => {
      const color = LOBBY_GATES[gate].color
      doorway(s, wall, BAYS[i], DOOR.half, DOOR.spring, color, 0.85)
      // A sign hangs out from the wall on an iron bracket, turned toward the entrance so it reads from the hall.
      const sx = x - side * 0.95
      const sy = archApex(DOOR.half, DOOR.spring) + 0.55
      const sz = BAYS[i] + 0.15
      s.rod([x - side * 0.04, sy + 0.72, sz], [sx - side * 0.25, sy + 0.72, sz], 0.03, pigment(R.iron, 0.6), { step: 0.03 })
      s.rod([x - side * 0.04, sy + 0.2, sz], [x - side * 0.6, sy + 0.72, sz], 0.02, pigment(R.iron, 0.5), { step: 0.03 })
      for (const dx of [-0.3, 0.3]) s.rod([sx + dx, sy + 0.72, sz], [sx + dx * 0.8, sy + 0.5, sz], 0.012, pigment(R.iron, 0.6), { step: 0.02 })
      emblem(s, { point: (a, y) => [sx + (a - sz), y, sz], normal: [0, 0, 1] }, sz, sy, color, SYMBOLS[gate], 0.5)
      // The gate's colour spills out over the floor and into the nave.
      s.glow([x - side * 0.7, 1.5, BAYS[i]], [0.7, 1.5, 1.2], color, 0.12, { group: LOBBY_GROUPS.LIGHTS })
    })
    const glass = side < 0 ? [0x9a1030, 0x2244b0, 0xd0a030, 0x6a28a0] : [0x1a5ac0, 0x9a1030, 0x2a8a60, 0xd0a030]
    for (const wz of windows) lancet(s, wall, wz, 1.4, 0.5, 4.6, glass)
  }
}

function buildEndWall(s: KittSurface) {
  const z = H.back
  const wall: Wall = { point: (x, y) => [x, y, z], normal: [0, 0, 1] }
  const step = 0.085
  const rose = { y: 7.75, r: 1.35 }
  const lancets = [-3.9, 3.9]
  for (let y = step / 2; y < H.apex; y += step) {
    for (let x = H.left + step / 2; x < H.right; x += step) {
      if (y > vaultHeight(x)) continue
      if (inPointedArch(x, y, MAIN_GATE.half + 0.02, MAIN_GATE.spring)) continue
      if (Math.hypot(x, y - rose.y) < rose.r + 0.2) continue
      if (lancets.some(lx => inPointedArch(x - lx, y - 1.6, 0.58, 3.4))) continue
      s.dot([x, y, z], wall.normal, step * 0.78, masonry(s, x, y), { thickness: 0.12 })
    }
  }
  doorway(s, wall, 0, MAIN_GATE.half, MAIN_GATE.spring, LOBBY_GATES.battle.color, 1.4)
  // The raid gate's portcullis: iron bars with spikes in front of the fire.
  const apex = archApex(MAIN_GATE.half, MAIN_GATE.spring)
  for (let bx = -MAIN_GATE.half + 0.2; bx < MAIN_GATE.half; bx += 0.34) {
    let top = 0
    while (inPointedArch(bx, top + 0.05, MAIN_GATE.half, MAIN_GATE.spring)) top += 0.05
    s.rod([bx, 0.35, z - 0.25], [bx, top, z - 0.25], 0.035, pigment(R.iron, 0.6), { step: 0.03 })
    s.oval([bx, 0.3, z - 0.25], [0.04, 0.09, 0.04], pigment(R.iron, 0.8), { step: 0.02, shape: 0 })
  }
  for (let by = 0.9; by < apex - 0.3; by += 0.85) {
    let w = 0
    while (inPointedArch(w + 0.05, by, MAIN_GATE.half, MAIN_GATE.spring)) w += 0.05
    s.rod([-w, by, z - 0.22], [w, by, z - 0.22], 0.03, pigment(R.iron, 0.5), { step: 0.03 })
  }
  // Fire and embers beyond the gate.
  s.glow([0, 1.2, z - 1.0], [1.4, 1.1, 0.5], 0xff6a1e, 0.5, { group: LOBBY_GROUPS.LIGHTS })
  s.glow([0, 2.6, z - 1.1], [1.2, 1.6, 0.5], 0xffa040, 0.28, { group: LOBBY_GROUPS.LIGHTS })
  for (let k = 0; k < 40; k++) {
    s.dot([(s.rand() - 0.5) * 2.6, 0.4 + s.rand() * 3.6, z - 0.6 - s.rand() * 0.6], [0, 0, 1], 0.025, k % 3 ? 0xffb050 : 0xff6020,
      { thickness: 0.6, shape: 0, emissive: 1.2, group: LOBBY_GROUPS.LIGHTS })
  }
  // Two lancets flanking the gate, and the rose window above it.
  for (const lx of lancets) lancet(s, wall, lx, 1.6, 0.58, 5.0, lx < 0 ? [0x9a1030, 0x2244b0, 0xd0a030] : [0x2244b0, 0x9a1030, 0x6a28a0])
  roseWindow(s, [0, rose.y, z], rose.r)
  // Banners either side of the gate: crimson with a gold crystal.
  for (const x of [-2.35, 2.35]) banner(s, x, z + 0.06, 5.6, [0, 0, 1])
}

/** The rose window: twelve petals of coloured glass in stone tracery around a violet heart. */
function roseWindow(s: KittSurface, center: Vec3, r: number) {
  const step = 0.04
  const petals = [0x9a1030, 0x2244b0, 0xd0a030, 0x6a28a0, 0x1a7a90, 0xc04020]
  for (let y = -r - 0.2; y <= r + 0.2; y += step) {
    for (let x = -r - 0.2; x <= r + 0.2; x += step) {
      const d = Math.hypot(x, y)
      if (d > r + 0.2) continue
      const p: Vec3 = [center[0] + x, center[1] + y, center[2]]
      if (d > r) {
        s.dot([p[0], p[1], p[2] + 0.05], [0, 0, 1], step * 0.82, pigment(R.stoneLight, 0.45 + 0.3 * s.rand()), { thickness: 0.2 })
        continue
      }
      const a = Math.atan2(y, x)
      const sector = Math.floor(((a + Math.PI) / TAU) * 12)
      const local = (((a + Math.PI) / TAU) * 12) % 1
      const radial = d / r
      const spoke = Math.abs(local - 0.5) > 0.44 && radial > 0.28
      const ring = Math.abs(radial - 0.28) < 0.035 || Math.abs(radial - 0.66) < 0.03
      // Each petal is a pointed lobe; the tracery around it is stone.
      const lobe = Math.abs(local - 0.5) * (radial < 0.66 ? 2.2 : 1.6) + Math.abs(radial - (radial < 0.66 ? 0.47 : 0.84)) * 2.4 < 0.62
      const tracery = spoke || ring || (radial > 0.28 && !lobe)
      if (tracery) {
        s.dot(p, [0, 0, 1], step * 0.82, pigment(R.stone, 0.45 + 0.3 * s.rand()), { thickness: 0.2 })
        continue
      }
      const pane = radial < 0.28 ? 0x7f62ff : petals[(sector + (radial > 0.66 ? 3 : 0)) % petals.length]
      s.dot([p[0], p[1], p[2] - 0.02], [0, 0, 1], step * 0.84, mixColor(pane, 0xffffff, 0.1 + 0.1 * s.rand() + (radial < 0.28 ? 0.2 : 0)),
        { thickness: 0.1, emissive: 0.95, group: LOBBY_GROUPS.LIGHTS })
    }
  }
  s.glow([center[0], center[1], center[2] + 0.4], [r * 1.05, r * 1.05, 0.4], 0x8a5ad0, 0.2, { group: LOBBY_GROUPS.LIGHTS })
  // A faint shaft of coloured light falling toward the crystal.
  for (let t = 0.15; t < 1; t += 0.12) {
    s.glow([center[0], center[1] - t * 4.6, center[2] + 0.6 + t * (LOBBY_CRYSTAL[2] - center[2] - 0.6)], [0.55 + t * 0.4, 0.55 + t * 0.4, 0.55 + t * 0.4], 0x7a5ad0, 0.035, { group: LOBBY_GROUPS.LIGHTS })
  }
}

/** A hanging crimson banner with gold edges and a gold Pirstale crystal. */
function banner(s: KittSurface, along: number, depth: number, top: number, normal: Vec3) {
  const w = 0.42
  const len = 2.3
  const point = (u: number, y: number): Vec3 => normal[2] !== 0 ? [along + u, y, depth] : [depth, y, along + u]
  const step = 0.045
  for (let y = top - len; y < top; y += step) {
    for (let u = -w; u < w; u += step) {
      const v = (y - (top - len)) / len
      const tail = v < 0.14 && Math.abs(u) < (0.14 - v) * 4.2 * w
      if (tail) continue
      const fold = Math.sin(u * 16) * 0.02
      const p = point(u, y)
      const pp: Vec3 = [p[0] + normal[0] * fold, p[1], p[2] + normal[2] * fold]
      const border = Math.abs(u) > w - 0.06 || v > 0.95
      const cy = (v - 0.58) / 0.22
      const crystal = Math.abs(u) / 0.16 + Math.abs(cy) < 1 && !(Math.abs(u) < 0.025)
      const c = border || crystal ? pigment(R.gold, 0.5 + 0.35 * s.rand()) : pigment(R.crimson, 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(u * 16)) + 0.1 * s.rand())
      s.dot(pp, normal, step * 0.82, c, { thickness: 0.22, emissive: crystal ? 0.2 : 0 })
    }
  }
  const a = point(-w - 0.08, top + 0.03)
  const b = point(w + 0.08, top + 0.03)
  s.rod([a[0] + normal[0] * 0.02, a[1], a[2] + normal[2] * 0.02], [b[0] + normal[0] * 0.02, b[1], b[2] + normal[2] * 0.02], 0.022, pigment(R.gold, 0.7), { step: 0.02 })
}

/* ----------------------------------------------------------------- vault */

function buildVault(s: KittSurface) {
  // The pointed vault web: deep blue with scattered gold stars, sampled along the arc.
  const zStep = 0.12
  for (let z = H.back + zStep / 2; z < H.front; z += zStep) {
    for (const side of [-1, 1]) {
      const theta0 = 0
      const thetaMax = Math.atan2(H.apex - H.wall, -VAULT_C)
      const n = Math.ceil((VAULT_R * (thetaMax - theta0)) / 0.11)
      for (let i = 0; i < n; i++) {
        const th = theta0 + ((i + 0.5) / n) * (thetaMax - theta0)
        const x = (VAULT_C + VAULT_R * Math.cos(th)) * side
        const y = H.wall + VAULT_R * Math.sin(th)
        const normal: Vec3 = [-Math.cos(th) * side, -Math.sin(th), 0]
        const star = cellNoise(Math.round(x * 6), Math.round(z * 6)) > 0.992
        const c = star ? 0xfff0c0 : pigment(R.vaultBlue, 0.25 + 0.45 * s.rand() + 0.2 * (y - H.wall) / (H.apex - H.wall))
        s.dot([x, y, z], normal, 0.12 * 0.82, c, { thickness: 0.12, emissive: star ? 0.5 : 0, group: star ? LOBBY_GROUPS.LIGHTS : LOBBY_GROUPS.STATIC })
      }
    }
  }
  const arc = (t: number, side: number): [number, number] => {
    const thetaMax = Math.atan2(H.apex - H.wall, -VAULT_C)
    const th = t * thetaMax
    return [(VAULT_C + VAULT_R * Math.cos(th)) * side, H.wall + VAULT_R * Math.sin(th)]
  }
  const ribColor = (t: number) => pigment(R.stoneLight, 0.45 + 0.25 * Math.sin(t * 30))
  // Transverse ribs over every pier, diagonal ribs across every bay, and a ridge rib along the apex.
  const lines = [H.front - 0.05, ...LOBBY_PIERS, H.back + 0.05]
  for (const z of LOBBY_PIERS) {
    for (const side of [-1, 1]) s.tube((t) => { const [x, y] = arc(t, side); return [x, y - 0.06, z] }, 0.095, ribColor, { step: 0.08, thickness: 0.4 })
  }
  for (let k = 0; k < lines.length - 1; k++) {
    const z0 = lines[k]
    const z1 = lines[k + 1]
    for (const side of [-1, 1]) {
      for (const [from, to] of [[z0, z1], [z1, z0]] as const) {
        // From the springing on one side to the bay's centre at the apex.
        s.tube((t) => { const [x, y] = arc(t, side); return [x, y - 0.08, from + (to - from) * 0.5 * t] }, 0.07, ribColor, { step: 0.085, thickness: 0.4 })
      }
    }
    // A gold boss at the crossing.
    s.oval([0, H.apex - 0.2, (z0 + z1) / 2], [0.22, 0.14, 0.22], pigment(R.gold, 0.7), { step: 0.03, emissive: 0.2 })
  }
  s.rod([0, H.apex - 0.08, H.back], [0, H.apex - 0.08, H.front], 0.07, pigment(R.stoneLight, 0.55), { step: 0.05 })
}

/* ----------------------------------------------------------------- piers */

function torch(s: KittSurface, at: Vec3, out: Vec3) {
  s.rod([at[0], at[1] - 0.25, at[2]], [at[0] + out[0] * 0.22, at[1] + 0.05, at[2] + out[2] * 0.22], 0.025, pigment(R.iron, 0.7), { step: 0.02 })
  const cup: Vec3 = [at[0] + out[0] * 0.24, at[1] + 0.1, at[2] + out[2] * 0.24]
  s.oval(cup, [0.07, 0.05, 0.07], pigment(R.iron, 0.8), { step: 0.02 })
  s.oval([cup[0], cup[1] + 0.12, cup[2]], [0.05, 0.12, 0.05], 0xffb040, { step: 0.016, shape: 0, emissive: 1.3, group: LOBBY_GROUPS.LIGHTS })
  s.oval([cup[0], cup[1] + 0.09, cup[2]], [0.03, 0.07, 0.03], 0xfff0b0, { step: 0.012, shape: 0, emissive: 1.5, group: LOBBY_GROUPS.LIGHTS })
  s.glow([cup[0] + out[0] * 0.1, cup[1] + 0.2, cup[2] + out[2] * 0.1], [0.5, 0.6, 0.5], 0xff9a40, 0.26, { group: LOBBY_GROUPS.LIGHTS })
}

function buildPiers(s: KittSurface) {
  for (const z of LOBBY_PIERS) {
    for (const side of [-1, 1]) {
      const x = side * (H.right - 0.42)
      const shaft = (t: number, a: number) => Math.abs(Math.sin(a * 2)) > 0.97 ? pigment(R.stoneDark, 0.4) : pigment(R.stoneLight, 0.3 + 0.25 * t + 0.15 * cellNoise(a * 10, t * 20))
      s.block([x, 0.25, z], [1.0, 0.5, 1.0], R.stoneLight, { step: 0.07 })
      s.block([x, 0.56, z], [0.86, 0.12, 0.86], R.stone, { step: 0.06, skipBottom: false })
      s.tube((t) => [x, 0.62 + t * (H.wall - 0.9), z], 0.34, shaft, { step: 0.08, shape: 1, thickness: 0.35 })
      // Three attached shafts: toward the nave and along the wall.
      for (const [dx, dz] of [[-side * 0.36, 0], [0, 0.36], [0, -0.36]] as const) {
        s.tube((t) => [x + dx, 0.62 + t * (H.wall - 0.75), z + dz], 0.12, (t, a) => pigment(R.stoneLight, 0.45 + 0.2 * Math.sin(a * 3) + 0.1 * t), { step: 0.07, shape: 1, thickness: 0.35 })
      }
      // Gilded capital where the ribs spring.
      s.tube((t) => [x, H.wall - 0.3 + t * 0.22, z], (t) => 0.46 + t * 0.1, (_t, a) => pigment(R.gold, 0.45 + 0.3 * Math.abs(Math.sin(a * 6))), { step: 0.06, thickness: 0.35 })
      torch(s, [x - side * 0.5, 3.1, z], [-side, 0, 0])
      if (z !== LOBBY_PIERS[0]) banner(s, z, x - side * 0.52, 5.75, [-side, 0, 0])
    }
  }
}

/* ------------------------------------------------------------ chandeliers */

function chandelier(s: KittSurface, x: number, z: number, y: number) {
  s.rod([x, vaultHeight(x) - 0.2, z], [x, y + 0.35, z], 0.022, pigment(R.iron, 0.6), { step: 0.03 })
  for (const [r, dy] of [[1.05, 0], [0.62, 0.38]] as const) {
    s.tube((t) => [x + Math.cos(t * TAU) * r, y + dy, z + Math.sin(t * TAU) * r], 0.04, pigment(R.iron, 0.55), { step: 0.04 })
    const n = Math.round(r * 14)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU
      const c: Vec3 = [x + Math.cos(a) * r, y + dy + 0.08, z + Math.sin(a) * r]
      s.rod([c[0], c[1] - 0.05, c[2]], [c[0], c[1] + 0.08, c[2]], 0.02, 0xe8dcc0, { step: 0.015 })
      s.oval([c[0], c[1] + 0.14, c[2]], [0.022, 0.05, 0.022], 0xffc860, { step: 0.012, shape: 0, emissive: 1.4, group: LOBBY_GROUPS.LIGHTS })
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4
      s.rod([x + Math.cos(a) * r, y + dy, z + Math.sin(a) * r], [x, y + 0.35, z], 0.018, pigment(R.iron, 0.5), { step: 0.03 })
    }
  }
  s.glow([x, y + 0.2, z], [1.4, 0.55, 1.4], 0xffc070, 0.2, { group: LOBBY_GROUPS.LIGHTS })
}

function buildChandeliers(s: KittSurface) {
  chandelier(s, 0, 6.6, 6.7)
}

/* --------------------------------------------------------------- the dais */

function buildDais(s: KittSurface) {
  // Two broad steps up to the raid gate, with gold nosings.
  for (const [i, top] of [[0, 0.16], [1, 0.32]] as const) {
    const front = H.back + 1.6 - i * 0.4
    const half = 3.0 - i * 0.4
    s.panel([-half, top, front], [half, top, front], [half, top, H.back], [-half, top, H.back], [0, 1, 0],
      (_u, _v, p) => Math.abs(p[2] - front) < 0.05 ? pigment(R.gold, 0.55) : pigment(R.flagLight, 0.3 + 0.4 * s.rand()), { step: 0.06, shape: 0 })
    s.panel([-half, top - 0.16, front], [half, top - 0.16, front], [half, top, front], [-half, top, front], [0, 0, 1], R.stone, { step: 0.05 })
    for (const side of [-1, 1]) s.panel([side * half, top - 0.16, H.back], [side * half, top - 0.16, front], [side * half, top, front], [side * half, top, H.back], [side, 0, 0], R.stone, { step: 0.05 })
  }
  // Iron braziers either side of the steps.
  for (const x of [-2.6, 2.6]) {
    const z = H.back + 2.0
    s.tube((t) => [x, t * 1.0, z], (t) => 0.08 + (t > 0.85 ? (t - 0.85) * 2.6 : 0), pigment(R.iron, 0.55), { step: 0.035 })
    s.oval([x, 1.08, z], [0.3, 0.1, 0.3], pigment(R.iron, 0.7), { step: 0.03 })
    for (let k = 0; k < 18; k++) {
      s.oval([x + (s.rand() - 0.5) * 0.3, 1.16 + s.rand() * 0.28, z + (s.rand() - 0.5) * 0.3], [0.05, 0.09, 0.05], k % 2 ? 0xffa030 : 0xffe080,
        { step: 0.018, shape: 0, emissive: 1.4, group: LOBBY_GROUPS.LIGHTS })
    }
    s.glow([x, 1.4, z], [0.6, 0.7, 0.6], 0xff8a30, 0.3, { group: LOBBY_GROUPS.LIGHTS })
  }
}

/* --------------------------------------------------------------- crystal */

/** A pointed hexagonal shard along the given axis. */
function shard(s: KittSurface, base: Vec3, axis: Vec3, length: number, radius: number, group: number) {
  const len = Math.hypot(...axis)
  const d: Vec3 = [axis[0] / len, axis[1] / len, axis[2] / len]
  s.tube((t) => [base[0] + d[0] * length * t, base[1] + d[1] * length * t, base[2] + d[2] * length * t],
    (t) => radius * Math.min(1, t / 0.18, (1 - t) / 0.32),
    (t, a) => {
      // Six facets lit unevenly, a bright edge between them and a pale cyan glint toward the tip.
      const f = ((a / TAU) * 6 + 6) % 6
      const facet = Math.floor(f)
      const edge = Math.abs(f - facet - 0.5) > 0.4
      if (edge) return mixColor(0xd8d0ff, 0xffffff, 0.3 * t)
      const shade = [0.15, 0.55, 0.85, 0.45, 0.1, 0.3][facet] * (0.75 + 0.35 * t)
      return mixColor(pigment(R.crystal, clamp(shade, 0, 1)), 0x8ff0ff, Math.max(0, t - 0.65) * 0.7)
    }, { step: 0.024, shape: 0, thickness: 0.3, emissive: 0.32, group })
}

/** The stone plinth and the floating Pirstale crystal: a cluster of shards and orbiting splinters. */
function buildCrystal(s: KittSurface) {
  const [cx, cy, cz] = LOBBY_CRYSTAL
  // Plinth: a low octagonal stone drum with a gold band; the crystal floats above it.
  s.tube((t) => [cx, t * 0.75, cz], (t) => 0.95 - t * 0.12, (t, a) => t > 0.82 ? pigment(R.gold, 0.6) : pigment(R.stoneLight, 0.35 + 0.2 * Math.abs(Math.sin(a * 4))), { step: 0.05, thickness: 0.3 })
  for (let dz = -0.82; dz <= 0.82; dz += 0.05) {
    for (let dx = -0.82; dx <= 0.82; dx += 0.05) {
      if (Math.hypot(dx, dz) > 0.82) continue
      s.dot([cx + dx, 0.76, cz + dz], [0, 1, 0], 0.04, mixColor(pigment(R.stoneDark, 0.4 + 0.3 * s.rand()), 0x7f62ff, 0.25 * (1 - Math.hypot(dx, dz))), { thickness: 0.1, shape: 0 })
    }
  }
  const g = LOBBY_GROUPS.CRYSTAL
  // The main shard points up, with smaller ones leaning out of its base and a broken shard below.
  shard(s, [cx, cy - 0.65, cz], [0, 1, 0], 1.55, 0.28, g)
  shard(s, [cx, cy - 0.55, cz], [0, -1, 0], 0.55, 0.22, g)
  const leaning: [number, number, number, number][] = [[0.4, 0.8, 0.15, 0.95], [-0.45, 0.75, 0.2, 0.85], [0.1, 0.7, -0.5, 0.8], [-0.2, 0.8, 0.45, 0.7], [0.45, 0.6, -0.35, 0.6]]
  for (const [ax, ay, az, length] of leaning) shard(s, [cx + ax * 0.12, cy - 0.5, cz + az * 0.12], [ax, ay, az], length, 0.14, g)
  // Splinters floating around it.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.3
    const r = 0.95 + 0.25 * Math.sin(k * 2.3)
    const y = cy - 0.3 + 0.9 * cellNoise(k, 4)
    shard(s, [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r], [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], 0.22 + 0.1 * cellNoise(k, 9), 0.05, g)
  }
  s.glow([cx, cy, cz], [0.75, 1.1, 0.75], 0x8f78ff, 0.22, { group: g })
  s.glow([cx, cy + 0.1, cz], [1.6, 1.7, 1.6], 0x5a40c0, 0.12, { group: g })
  s.glow([cx, 0.9, cz], [1.1, 0.25, 1.1], 0x7a64ff, 0.18, { group: LOBBY_GROUPS.LIGHTS })
}
