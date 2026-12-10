// The player Casino as procedural Gaussian splats, authored in world space around the camera shots
// of RoomStage: an 17 m x 11 m hall with a patterned carpet, panelled walls with arched alcoves,
// a coffered ceiling, four columns, rows of lit decor machines and a neon KASINO sign.
// The roulette table is a separate cloud in table-local space so it can sit in the game layer.
import { JACKPOT_GROUPS } from '../../overlay/jackpot/jackpotSceneData'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../../overlay/kitt/kittSurface'

/** Groups reuse the Onnenpotti splat shader: static, chasing bulbs, sign and flickering lights. */
export const HALL_GROUPS = {
  STATIC: JACKPOT_GROUPS.STATIC,
  BULBS: JACKPOT_GROUPS.BULBS,
  SIGN: JACKPOT_GROUPS.SIGN,
  LIGHTS: JACKPOT_GROUPS.TABLE_LIGHTS,
} as const

export const ROULETTE_GROUPS = { TABLE: JACKPOT_GROUPS.STATIC, ROTOR: JACKPOT_GROUPS.REEL_0 } as const

/** Hall warm/cold accent lights for the splat shader's two local lights. */
export const HALL_LIGHTS: { position: Vec3; color: string; range: number }[] = [
  { position: [-4.6, 2.8, -2.6], color: '#ff5fae', range: 6.5 },
  { position: [4.6, 2.8, -2.6], color: '#4fdcff', range: 6.5 },
]

export const ROULETTE_WHEEL = { center: [1.36, 1.15, 0] as Vec3, bowl: 0.84, pocketsIn: 0.44, pocketsOut: 0.71 }

const HALL = { left: -8.6, right: 8.6, back: -5.1, front: 6.2, height: 4.9 }

const RAMPS = {
  carpetRed: [0x24040f, 0x3a0819, 0x520d24, 0x6a1430],
  carpetGold: [0x6a4312, 0x9a6a1f, 0xd2a14a, 0xf2cf82],
  carpetTeal: [0x062224, 0x0b3a3c, 0x125458],
  wallPlum: [0x170a1a, 0x24122a, 0x33193b, 0x43224c],
  wallPanel: [0x2a0f22, 0x3c1630, 0x521f40],
  wood: [0x1e0a0e, 0x32121a, 0x4a1d24, 0x63282c],
  brass: [0x6a4310, 0x9a6a1f, 0xc99a4b, 0xf2cf82, 0xfff0c0],
  ceiling: [0x0e0710, 0x170c1b, 0x221329],
  column: [0x2a1020, 0x3f1830, 0x58223f],
  velvet: [0x4a0614, 0x6e0b20, 0x92142e],
  machinePurple: [0x1c0a2c, 0x2e1248, 0x45206a, 0x5d2d8a],
  machineDark: [0x0c0612, 0x170b22, 0x241236],
  feltGreen: [0x0c2a1f, 0x123a2b, 0x1b4d39],
  pocketRed: 0x902c39,
  pocketBlack: 0x17151d,
  pocketGreen: 0x217253,
}

let cachedHall: KittDioramaCloud | undefined
let cachedRoulette: KittDioramaCloud | undefined

export function getCasinoHallCloud() {
  if (!cachedHall) {
    const s = new KittSurface(4242)
    buildCarpet(s)
    buildWalls(s)
    buildCeiling(s)
    buildColumns(s)
    buildDecorMachines(s)
    buildSign(s)
    buildRopes(s)
    cachedHall = s.finish(new Set([HALL_GROUPS.BULBS, HALL_GROUPS.SIGN]))
  }
  return cachedHall
}

export function getRouletteTableCloud() {
  if (!cachedRoulette) {
    const s = new KittSurface(3737)
    buildRouletteTable(s)
    buildRouletteWheel(s)
    cachedRoulette = s.finish(new Set([ROULETTE_GROUPS.ROTOR]))
  }
  return cachedRoulette
}

/* ------------------------------------------------------------------ floor */

function buildCarpet(s: KittSurface) {
  s.defaultGroup = HALL_GROUPS.STATIC
  const step = 0.072
  for (let z = HALL.back + step / 2; z < HALL.front; z += step) {
    for (let x = HALL.left + step / 2; x < HALL.right; x += step) {
      // Repeating casino carpet: gold lattice, teal medallions and a darker walkway border.
      const u = x / 1.1
      const v = z / 1.1
      const lattice = Math.abs(Math.sin((u + v) * Math.PI)) < 0.09 || Math.abs(Math.sin((u - v) * Math.PI)) < 0.09
      const cu = u - Math.round(u)
      const cv = v - Math.round(v)
      const medallion = Math.hypot(cu, cv)
      const star = Math.abs(Math.sin(Math.atan2(cv, cu) * 4)) * 0.12 + 0.17
      let color = pigment(RAMPS.carpetRed, 0.35 + 0.35 * s.rand())
      if (medallion < star) color = pigment(RAMPS.carpetTeal, 0.3 + 0.5 * s.rand())
      if (medallion < 0.06) color = pigment(RAMPS.carpetGold, 0.5 + 0.3 * s.rand())
      if (lattice) color = pigment(RAMPS.carpetGold, 0.25 + 0.3 * s.rand())
      const border = Math.min(x - HALL.left, HALL.right - x, z - HALL.back)
      if (border < 0.55) color = mixColor(color, 0x14030a, 0.6)
      if (Math.abs(border - 0.6) < 0.04) color = pigment(RAMPS.carpetGold, 0.6)
      s.dot([x + (s.rand() - 0.5) * 0.01, 0.002, z + (s.rand() - 0.5) * 0.01], [0, 1, 0], step * 0.78, color, { thickness: 0.12, shape: 1 })
    }
  }
}

/* ------------------------------------------------------------------ walls */

function archInside(u: number, v: number, cu: number, halfWidth: number, spring: number) {
  const du = Math.abs(u - cu)
  if (du > halfWidth) return false
  if (v < spring) return true
  return Math.hypot(du, v - spring) < halfWidth
}

function wallPaint(s: KittSurface, along: number, y: number, bays: number[]) {
  // Wainscot, panelled middle, gold cornice and arched alcoves lit from inside.
  if (y < 0.18) return pigment(RAMPS.wood, 0.3 + 0.2 * s.rand())
  if (y < 1.05) {
    const seam = Math.abs(((along + 0.3) % 0.6) - 0.3) < 0.02
    return seam ? pigment(RAMPS.brass, 0.35) : pigment(RAMPS.wood, 0.5 + 0.25 * s.rand())
  }
  if (Math.abs(y - 1.08) < 0.035 || Math.abs(y - HALL.height + 0.3) < 0.05) return pigment(RAMPS.brass, 0.55 + 0.3 * s.rand())
  for (const bay of bays) {
    if (archInside(along, y, bay, 0.95, 2.6)) {
      const glow = clamp(1 - Math.abs(along - bay) / 0.95, 0, 1)
      return mixColor(pigment(RAMPS.wallPanel, 0.3 + 0.3 * s.rand()), 0x6a2448, glow * 0.45)
    }
    if (archInside(along, y, bay, 1.04, 2.6)) return pigment(RAMPS.brass, 0.5 + 0.3 * s.rand())
  }
  const damask = Math.abs(Math.sin(along * 7.5) * Math.sin(y * 6.2)) > 0.82
  return damask ? pigment(RAMPS.wallPlum, 0.85) : pigment(RAMPS.wallPlum, 0.35 + 0.3 * s.rand())
}

function buildWalls(s: KittSurface) {
  s.defaultGroup = HALL_GROUPS.STATIC
  const step = 0.075
  const backBays = [-6, -3, 0, 3, 6]
  s.panel([HALL.left, 0, HALL.back], [HALL.right, 0, HALL.back], [HALL.right, HALL.height, HALL.back], [HALL.left, HALL.height, HALL.back], [0, 0, 1],
    (_u, _v, p) => wallPaint(s, p[0], p[1], backBays), { step })
  for (const side of [-1, 1]) {
    const x = side < 0 ? HALL.left : HALL.right
    s.panel([x, 0, HALL.front], [x, 0, HALL.back], [x, HALL.height, HALL.back], [x, HALL.height, HALL.front], [-side, 0, 0],
      (_u, _v, p) => wallPaint(s, p[2], p[1], [-2.6, 1.6]), { step: 0.085 })
  }
  // Sconces between the back alcoves and a bulb strip along the cornice.
  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    const at: Vec3 = [x, 2.35, HALL.back + 0.08]
    s.oval(at, [0.08, 0.12, 0.05], 0xffe2a8, { step: 0.02, shape: 0, emissive: 1.1, group: HALL_GROUPS.LIGHTS })
    s.rod([x, 2.1, HALL.back + 0.04], [x, 2.25, HALL.back + 0.08], 0.02, pigment(RAMPS.brass, 0.7), { step: 0.016 })
    s.glow([x, 2.4, HALL.back + 0.3], [0.5, 0.7, 0.3], 0xffb46a, 0.2, { group: HALL_GROUPS.LIGHTS })
  }
  for (let x = HALL.left + 0.3; x < HALL.right; x += 0.32) {
    s.oval([x, HALL.height - 0.48, HALL.back + 0.07], [0.035, 0.035, 0.035], 0xfff0c8, { step: 0.016, shape: 0, emissive: 1, group: HALL_GROUPS.BULBS })
  }
}

/* --------------------------------------------------------------- ceiling */

function buildCeiling(s: KittSurface) {
  s.defaultGroup = HALL_GROUPS.STATIC
  const y = HALL.height
  s.panel([HALL.left, y, HALL.back], [HALL.right, y, HALL.back], [HALL.right, y, HALL.front], [HALL.left, y, HALL.front], [0, -1, 0],
    (_u, _v, p) => {
      const cx = Math.abs(((p[0] + 8.6) % 2.15) - 1.075)
      const cz = Math.abs(((p[2] + 5.1) % 2.15) - 1.075)
      const beam = cx > 0.95 || cz > 0.95
      return beam ? pigment(RAMPS.wood, 0.55 + 0.2 * s.rand()) : Math.max(cx, cz) > 0.86 ? pigment(RAMPS.brass, 0.4) : pigment(RAMPS.ceiling, 0.4 + 0.4 * s.rand())
    }, { step: 0.11 })
  // Two crystal chandeliers over the game floor.
  for (const [x, z] of [[-2.4, -0.6], [2.2, -0.2]] as const) {
    s.rod([x, y, z], [x, y - 0.55, z], 0.02, pigment(RAMPS.brass, 0.7), { step: 0.02 })
    for (let ring = 0; ring < 3; ring++) {
      const r = 0.55 - ring * 0.16
      const ry = y - 0.62 - ring * 0.18
      const n = Math.ceil((TAU * r) / 0.05)
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU
        s.oval([x + Math.cos(a) * r, ry, z + Math.sin(a) * r], [0.022, 0.04, 0.022], k % 4 ? 0xfff3d6 : 0xffd27a,
          { step: 0.014, shape: 0, emissive: 0.9, group: HALL_GROUPS.LIGHTS })
      }
      s.tube((t) => [x + Math.cos(t * TAU) * r, ry + 0.05, z + Math.sin(t * TAU) * r], 0.014, pigment(RAMPS.brass, 0.8), { step: 0.02 })
    }
    s.glow([x, y - 0.85, z], [0.9, 0.55, 0.9], 0xffd9a0, 0.3, { group: HALL_GROUPS.LIGHTS })
  }
}

/* --------------------------------------------------------------- columns */

function buildColumns(s: KittSurface) {
  s.defaultGroup = HALL_GROUPS.STATIC
  for (const x of [-4.05, 4.05]) {
    for (const z of [-1.7, 1.45]) {
      s.block([x, 0.17, z], [0.76, 0.34, 0.76], RAMPS.wood, { step: 0.05 })
      s.tube((t) => [x, 0.34 + t * 4.2, z], 0.27, (t, a) => Math.abs(Math.sin(a * 6)) > 0.9 ? pigment(RAMPS.column, 0.2) : pigment(RAMPS.column, 0.45 + 0.25 * t),
        { step: 0.06, shape: 1, thickness: 0.3 })
      for (const y of [0.45, 2.3, 4.45]) {
        s.tube((t) => [x + Math.cos(t * TAU) * 0.33, y, z + Math.sin(t * TAU) * 0.33], 0.05, pigment(RAMPS.brass, 0.65), { step: 0.03, shape: 1 })
      }
      s.block([x, 4.7, z], [0.8, 0.26, 0.8], RAMPS.brass, { step: 0.05, skipBottom: false })
    }
  }
}

/* ----------------------------------------------------- decor slot machines */

function decorMachine(s: KittSurface, at: Vec3, yaw: number, accent: number) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  const w = (p: Vec3): Vec3 => [at[0] + p[0] * cos + p[2] * sin, at[1] + p[1], at[2] - p[0] * sin + p[2] * cos]
  const n = (v: Vec3): Vec3 => [v[0] * cos + v[2] * sin, v[1], -v[0] * sin + v[2] * cos]
  s.block(w([0, 0.1, 0]), [0.8, 0.2, 0.62], RAMPS.machineDark, { yaw, step: 0.045 })
  s.block(w([0, 0.82, 0]), [0.68, 1.24, 0.52], RAMPS.machinePurple, { yaw, step: 0.045 })
  s.block(w([0, 1.56, -0.02]), [0.74, 0.24, 0.48], RAMPS.machineDark, { yaw, step: 0.04 })
  s.panel(w([-0.24, 1.0, 0.265]), w([0.24, 1.0, 0.265]), w([0.24, 1.28, 0.265]), w([-0.24, 1.28, 0.265]), n([0, 0, 1]),
    (u) => Math.abs(u - 1 / 3) < 0.03 || Math.abs(u - 2 / 3) < 0.03 ? 0x6a4310 : 0xf6ecd4, { step: 0.026, emissive: 0.5 })
  s.tube((t) => w([-0.34 + t * 0.68, 1.58, 0.25]), 0.018, accent, { step: 0.022, emissive: 1, group: HALL_GROUPS.LIGHTS })
  s.oval(w([0, 1.74, 0]), [0.09, 0.07, 0.09], accent, { step: 0.022, shape: 0, emissive: 1.1, group: HALL_GROUPS.LIGHTS })
  s.glow(w([0, 1.74, 0.06]), 0.26, accent, 0.24, { group: HALL_GROUPS.LIGHTS })
  // Stool in front of the machine.
  const stool = w([0, 0, 0.62])
  s.rod([stool[0], 0.02, stool[2]], [stool[0], 0.56, stool[2]], 0.025, pigment(RAMPS.brass, 0.6), { step: 0.02 })
  s.oval([stool[0], 0.6, stool[2]], [0.19, 0.05, 0.19], pigment(RAMPS.velvet, 0.6), { step: 0.03, shape: 1 })
}

function buildDecorMachines(s: KittSurface) {
  s.defaultGroup = HALL_GROUPS.STATIC
  const accents = [0xff4fa3, 0x38e8ff, 0xffd45a, 0x7cff6b]
  // A row in every back alcove, angled rows along the side walls.
  ;[-6, -3, 3, 6].forEach((bay, i) => {
    for (const dx of [-0.45, 0.45]) decorMachine(s, [bay + dx, 0, HALL.back + 0.5], 0, accents[(i + (dx > 0 ? 1 : 0)) % accents.length])
  })
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      decorMachine(s, [side * (HALL.right - 0.55), 0, -3.6 + k * 0.95], -side * Math.PI / 2, accents[(k + (side > 0 ? 2 : 0)) % accents.length])
    }
  }
}

/* ------------------------------------------------------------------ sign */

function buildSign(s: KittSurface) {
  const z = HALL.back + 0.12
  // Backboard in the middle alcove, the neon KASINO sign and a crown of chasing bulbs.
  s.panel([-1.6, 3.0, z - 0.02], [1.6, 3.0, z - 0.02], [1.6, 4.05, z - 0.02], [-1.6, 4.05, z - 0.02], [0, 0, 1], [0x0c0410, 0x150818], { step: 0.05 })
  s.neonText('KASINO', [0, 3.52, z + 0.02], [1, 0, 0], [0, 1, 0], [0, 0, 1], {
    charW: 0.36, charH: 0.62, gap: 0.1, tubeRadius: 0.03, step: 0.026, color: 0xffe9a8, glowColor: 0xff7ab8, emissive: 1.3, group: HALL_GROUPS.SIGN,
  })
  for (let x = -1.55; x <= 1.56; x += 0.155) {
    for (const y of [2.98, 4.07]) s.oval([x, y, z + 0.03], [0.032, 0.032, 0.032], 0xfff0c8, { step: 0.015, shape: 0, emissive: 1, group: HALL_GROUPS.BULBS })
  }
  // Big chip stacks on plinths either side of the sign alcove.
  for (const x of [-1.3, 1.3]) {
    s.block([x, 0.3, HALL.back + 0.6], [0.6, 0.6, 0.6], RAMPS.wood, { step: 0.05 })
    const colors = [0xe23b3b, 0x111111, 0xd9a441, 0x2b6be0, 0xe23b3b, 0x2fae5a]
    s.tube((t) => [x, 0.6 + t * 0.6, HALL.back + 0.6], 0.2, (t, a) => {
      const index = Math.min(colors.length - 1, Math.floor(t * colors.length))
      return (t * colors.length) % 1 < 0.1 ? 0x2a1a10 : Math.sin(a * 8) > 0.55 ? 0xf4f1e8 : colors[index]
    }, { step: 0.035, shape: 1, thickness: 0.5 })
    s.oval([x, 1.21, HALL.back + 0.6], [0.2, 0.012, 0.2], 0x2fae5a, { step: 0.03, shape: 1 })
  }
}

function buildRopes(s: KittSurface) {
  s.defaultGroup = HALL_GROUPS.STATIC
  // Velvet ropes that frame the walkway in front of the games.
  for (const side of [-1, 1]) {
    const posts: Vec3[] = [[side * 3.2, 0, 3.4], [side * 4.8, 0, 3.4], [side * 6.4, 0, 3.4]]
    for (const post of posts) {
      s.rod([post[0], 0.02, post[2]], [post[0], 0.95, post[2]], 0.035, pigment(RAMPS.brass, 0.7), { step: 0.024 })
      s.oval([post[0], 0.99, post[2]], [0.06, 0.06, 0.06], pigment(RAMPS.brass, 0.9), { step: 0.02, shape: 0, emissive: 0.2 })
      s.oval([post[0], 0.03, post[2]], [0.16, 0.03, 0.16], pigment(RAMPS.brass, 0.5), { step: 0.03, shape: 1 })
    }
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i]
      const b = posts[i + 1]
      s.tube((t) => [a[0] + (b[0] - a[0]) * t, 0.86 - Math.sin(t * Math.PI) * 0.18, a[2]], 0.028, pigment(RAMPS.velvet, 0.7), { step: 0.024, shape: 0 })
    }
  }
}

/* --------------------------------------------------------------- roulette */

function insideTop(x: number, z: number, grow = 0) {
  // Roulette top: a rounded rectangle with a semicircular wheel end, as RouletteTable.
  const hz = 0.82 + grow
  if (x > 1.47) return Math.hypot((x - 1.47) / (0.89 + grow), z / hz) <= 1
  if (x < -2.2 - grow || Math.abs(z) > hz) return false
  if (x < -2.0) return Math.hypot(Math.max(0, -2.0 - x) / (0.2 + grow), Math.max(0, Math.abs(z) - 0.62) / (0.2 + grow)) <= 1
  return true
}

function buildRouletteTable(s: KittSurface) {
  s.defaultGroup = ROULETTE_GROUPS.TABLE
  // Pedestals.
  for (const x of [-1.48, 1.48]) {
    s.block([x, 0.09, 0], [0.62, 0.18, 1.45], RAMPS.wood, { step: 0.04 })
    s.block([x, 0.56, 0], [0.37, 1.03, 0.67], RAMPS.wood, { step: 0.04 })
    s.panel([x - 0.095, 0.26, 0.338], [x + 0.095, 0.26, 0.338], [x + 0.095, 0.98, 0.338], [x - 0.095, 0.98, 0.338], [0, 0, 1],
      (_u, v) => Math.abs(Math.sin(v * 18)) > 0.8 ? pigment(RAMPS.brass, 0.85) : pigment(RAMPS.brass, 0.5), { step: 0.024, emissive: 0.08 })
  }
  // Apron, padded rail and a felt surround under the interactive betting mat.
  const step = 0.035
  for (let x = -2.45; x <= 2.4; x += step) {
    for (let z = -1.05; z <= 1.05; z += step) {
      const outer = insideTop(x, z, 0.14)
      if (!outer) continue
      const inner = insideTop(x, z, 0)
      // The betting mat itself is a sharp mesh drawn outside the pixel layer; leave room for it.
      if (inner && Math.abs(x + 0.72) < 1.3 && Math.abs(z) < 0.76) continue
      if (inner) {
        // Overlapping felt splats with no dark layer below, so no gaps show through as black dots.
        s.dot([x, 1.13, z], [0, 1, 0], step * 1.05, pigment(RAMPS.feltGreen, 0.45 + 0.2 * s.rand()), { thickness: 0.14, shape: 1 })
      } else {
        const edge = !insideTop(x, z, 0.1)
        s.dot([x, edge ? 1.17 : 1.19, z], [0, 1, 0], step * 0.85, edge ? pigment(RAMPS.wood, 0.45 + 0.2 * s.rand()) : pigment(RAMPS.velvet, 0.3 + 0.3 * s.rand()),
          { thickness: 0.3, shape: 0 })
      }
    }
  }
  // Apron sides, sampled along the outline by marching the rim.
  const outline: Vec3[] = []
  for (let k = 0; k < 720; k++) {
    const a = (k / 720) * TAU
    const dir: [number, number] = [Math.cos(a), Math.sin(a)]
    let r = 0.2
    while (r < 3 && insideTop(0.05 + dir[0] * r, dir[1] * r, 0.14)) r += 0.01
    outline.push([0.05 + dir[0] * r, 0, dir[1] * r])
  }
  outline.forEach((p, k) => {
    const next = outline[(k + 1) % outline.length]
    if (k % 2) return
    const nx = next[2] - p[2]
    const nz = -(next[0] - p[0])
    for (let y = 0.98; y <= 1.17; y += 0.03) {
      s.dot([p[0], y, p[2]], [-nx, 0, -nz], 0.022, Math.abs(y - 1.07) < 0.012 ? pigment(RAMPS.brass, 0.8) : pigment(RAMPS.wood, 0.4 + 0.2 * s.rand()),
        { thickness: 0.3, shape: 1 })
    }
  })
}

function buildRouletteWheel(s: KittSurface) {
  const [cx, cy, cz] = ROULETTE_WHEEL.center
  const { bowl, pocketsIn, pocketsOut } = ROULETTE_WHEEL
  // Static bowl: brass lip, wooden apron and a sloped ball track.
  s.defaultGroup = ROULETTE_GROUPS.TABLE
  for (let r = pocketsOut + 0.02; r <= bowl; r += 0.014) {
    const n = Math.ceil((TAU * r) / 0.014)
    const t = (r - pocketsOut) / (bowl - pocketsOut)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU
      const lip = r > bowl - 0.03
      s.dot([cx + Math.cos(a) * r, cy + 0.02 + t * 0.08, cz + Math.sin(a) * r], [-Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3], 0.012,
        lip ? pigment(RAMPS.brass, 0.7 + 0.2 * s.rand()) : pigment(RAMPS.wood, 0.55 + 0.25 * t), { thickness: 0.2, shape: 0, emissive: lip ? 0.1 : 0 })
    }
  }
  s.tube((t) => [cx + Math.cos(t * TAU) * bowl, cy - 0.04, cz + Math.sin(t * TAU) * bowl], 0.05, pigment(RAMPS.wood, 0.4), { step: 0.02, shape: 1 })

  // Rotor: 37 coloured pockets with brass frets, a cone and the turret handle.
  s.defaultGroup = ROULETTE_GROUPS.ROTOR
  const order = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
  const reds = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
  const sector = TAU / order.length
  for (let r = pocketsIn; r <= pocketsOut; r += 0.011) {
    const n = Math.ceil((TAU * r) / 0.011)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU
      // Pocket i spans angles [i, i + 1] * sector in x/z, like the pocket labels and the ball.
      const index = Math.floor(a / sector) % order.length
      const fret = (a % sector) < 0.016
      const pocket = order[index]
      const color = fret ? pigment(RAMPS.brass, 0.8) : pocket === 0 ? RAMPS.pocketGreen : reds.has(pocket) ? RAMPS.pocketRed : RAMPS.pocketBlack
      s.dot([cx + Math.cos(a) * r, cy + 0.014, cz + Math.sin(a) * r], [0, 1, 0], 0.0105, color, { thickness: 0.2, shape: 1, emissive: fret ? 0.15 : 0.05 })
    }
  }
  for (let r = 0.03; r < pocketsIn; r += 0.014) {
    const n = Math.ceil((TAU * r) / 0.014)
    const h = (1 - r / pocketsIn) * 0.15
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU
      s.dot([cx + Math.cos(a) * r, cy + 0.02 + h, cz + Math.sin(a) * r], [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], 0.013,
        Math.abs(Math.sin(a * 4)) > 0.96 ? pigment(RAMPS.brass, 0.8) : pigment(RAMPS.wood, 0.6 + 0.2 * (r / pocketsIn)), { thickness: 0.2, shape: 0 })
    }
  }
  s.rod([cx, cy + 0.16, cz], [cx, cy + 0.36, cz], 0.035, pigment(RAMPS.brass, 0.85), { step: 0.014, shape: 0 })
  for (const a of [0, Math.PI / 2]) {
    const dx = Math.cos(a) * 0.17
    const dz = Math.sin(a) * 0.17
    s.rod([cx - dx, cy + 0.33, cz - dz], [cx + dx, cy + 0.33, cz + dz], 0.016, pigment(RAMPS.brass, 0.9), { step: 0.012, shape: 0, emissive: 0.1 })
    for (const end of [-1, 1]) s.oval([cx + end * dx, cy + 0.33, cz + end * dz], [0.034, 0.034, 0.034], pigment(RAMPS.brass, 0.95), { step: 0.012, shape: 0, emissive: 0.15 })
  }
}
