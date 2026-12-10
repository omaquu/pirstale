// Onnenpotti casino arena as procedural Gaussian splats.
// - Oval casino felt on the shared Varjolukki table (seaRadii), flat in front so cards stay readable.
// - A fully closed 360° slot cabinet at the back with articulated groups: cabinet body,
//   three reel drums (painted fruit symbols), lever, marquee bulbs and the neon sign.
// - Neon pillars give the warm/cold side lights; decor machines and chip stacks sit behind the card arc.
// The machine is authored in its own local space (origin at the plinth, facing +z) and placed by
// the CABINET group matrix, so the whole cabinet can rise, spin, wobble and slump on the GPU.

import { JACKPOT_BASE_Z } from '../../cards/jackpotRaid.mjs'
import { seaRadii } from '../ikiTurso/SeaFloatMotion'
import { reelOrder } from './jackpotPlayback'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../kitt/kittSurface'

export const JACKPOT_GROUPS = {
  STATIC: 0,
  CABINET: 1,
  REEL_0: 2,
  REEL_1: 3,
  REEL_2: 4,
  LEVER: 5,
  BULBS: 6,
  SIGN: 7,
  TABLE_LIGHTS: 8,
  /** The Casino machine's fourth reel, the tuplaus reel. */
  REEL_3: 9,
} as const
export const MAX_JACKPOT_GROUPS = 10

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]

export const REEL_SYMBOLS = reelOrder
export const REEL_STEP = TAU / REEL_SYMBOLS.length

/** Machine-local pivots (before the cabinet transform). */
export const JACKPOT_PIVOTS = {
  REEL_Y: 1.57,
  REEL_Z: 0.26,
  REEL_X: [-0.33, 0, 0.33] as const,
  LEVER: [0.74, 1.18, 0.04] as Vec3,
  SIGN: [0, 2.2, 0.26] as Vec3,
}

/** Neon pillars on both flanks: warm pink on the left, cold cyan on the right. */
export const CASINO_LIGHT_POSITIONS: Vec3[] = [
  [-3.05, 1.25, -1.35],
  [3.05, 1.25, -1.35],
]

const RAMPS = {
  feltRed: [0x3a0516, 0x5c0a22, 0x7a1030, 0x9a1a3e, 0xb02a4c],
  feltGold: [0x8a5a12, 0xb8841f, 0xe0b04a, 0xffd77a],
  rimWood: [0x1e0a0e, 0x32121a, 0x4a1d24, 0x63282c],
  brass: [0x6a4310, 0x9a6a1f, 0xc99a4b, 0xf2cf82, 0xfff0c0],
  cabinetPurple: [0x1c0a2c, 0x2e1248, 0x45206a, 0x5d2d8a, 0x7a44a8],
  cabinetDark: [0x0c0612, 0x170b22, 0x241236, 0x311a48],
  chrome: [0x5b6270, 0x8a93a3, 0xc2cad6, 0xeef3fa],
  reelIvory: [0xe9dcc0, 0xf6ecd4, 0xfff7e6],
  pillar: [0x1a0c22, 0x2b1830, 0x3f2546],
}

let cachedCloud: KittDioramaCloud | undefined

export function getJackpotDioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildJackpotDioramaCloud(777)
  return cachedCloud
}

function buildJackpotDioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  buildCasinoFelt(s)
  buildCasinoDecor(s)
  buildSlotCabinet(s)
  buildReels(s)
  buildLever(s)
  buildMarquee(s)
  return s.finish(new Set([
    JACKPOT_GROUPS.CABINET, JACKPOT_GROUPS.REEL_0, JACKPOT_GROUPS.REEL_1, JACKPOT_GROUPS.REEL_2,
    JACKPOT_GROUPS.LEVER, JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN,
  ]))
}

/* ------------------------------------------------------------------ table */

function buildCasinoFelt(s: KittSurface) {
  s.defaultGroup = JACKPOT_GROUPS.STATIC
  const rand = s.rand
  const STEP = 0.05
  for (let row = -Math.ceil(TABLE_RZ / STEP); row <= Math.ceil(TABLE_RZ / STEP); row++) {
    for (let ci = -Math.ceil(TABLE_RX / STEP); ci <= Math.ceil(TABLE_RX / STEP); ci++) {
      const x = ci * STEP + (row % 2) * STEP * 0.5
      const z = row * STEP
      const r2 = (x * x) / (TABLE_RX * TABLE_RX) + (z * z) / (TABLE_RZ * TABLE_RZ)
      if (r2 > 0.985) continue
      const r = Math.sqrt(r2)
      // Diamond quilting, a gold double ring around the card arc and a sunburst under the machine.
      const quilt = Math.abs(Math.sin((x + z) * 4.2)) < 0.07 || Math.abs(Math.sin((x - z) * 4.2)) < 0.07
      const ring = Math.abs(r - 0.93) < 0.012 || Math.abs(r - 0.9) < 0.006 || Math.abs(r - 0.56) < 0.008
      const dm = Math.hypot(x, z - JACKPOT_BASE_Z)
      const burst = dm < 1.25 && dm > 0.72 && Math.abs(Math.sin(Math.atan2(z - JACKPOT_BASE_Z, x) * 12)) > 0.86
      let col = pigment(RAMPS.feltRed, 0.36 + 0.3 * rand() + 0.24 * (1 - r))
      let emissive = 0
      if (quilt) col = mixColor(col, 0x2a0310, 0.45)
      if (burst) col = mixColor(col, pigment(RAMPS.feltGold, 0.5), 0.55)
      if (ring) {
        col = pigment(RAMPS.feltGold, 0.55 + 0.3 * rand())
        emissive = 0.18
      }
      if (r2 > 0.9) col = mixColor(col, 0x22030c, clamp((r2 - 0.9) / 0.085, 0, 1) * 0.55)
      s.dot([x, 0.004, z], [0, 1, 0], STEP * 0.77, col, { thickness: 0.14, shape: 1, emissive })
    }
  }

  // Padded wooden rail with a brass inlay, sampled by arc length so the edge stays seamless.
  const perimeter = Math.PI * (3 * (TABLE_RX + TABLE_RZ) - Math.sqrt((3 * TABLE_RX + TABLE_RZ) * (TABLE_RX + 3 * TABLE_RZ)))
  const segs = Math.ceil(perimeter / 0.03)
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const outN: Vec3 = [cos / TABLE_RX, 0, sin / TABLE_RZ]
    const rail = [
      { k: 0.988, y: 0.03, n: [outN[0] * 0.4, 1, outN[2] * 0.4] as Vec3, c: pigment(RAMPS.brass, 0.62 + 0.2 * rand()), e: 0.12, r: 0.026 },
      { k: 1.0, y: 0.05, n: [outN[0], 0.9, outN[2]] as Vec3, c: pigment(RAMPS.rimWood, 0.6 + 0.25 * rand()), e: 0, r: 0.04 },
      { k: 1.008, y: 0.0, n: [outN[0], 0.2, outN[2]] as Vec3, c: pigment(RAMPS.rimWood, 0.42 + 0.2 * rand()), e: 0, r: 0.042 },
      { k: 1.006, y: -0.08, n: [outN[0], -0.2, outN[2]] as Vec3, c: pigment(RAMPS.rimWood, 0.25 + 0.15 * rand()), e: 0, r: 0.042 },
      { k: 1.0, y: -0.16, n: [outN[0], -0.4, outN[2]] as Vec3, c: pigment(RAMPS.feltGold, 0.3), e: 0.06, r: 0.03 },
    ]
    for (const layer of rail) {
      s.dot([cos * TABLE_RX * layer.k, layer.y, sin * TABLE_RZ * layer.k], layer.n, layer.r, layer.c,
        { thickness: 0.3, shape: 0, emissive: layer.e })
    }
  }
}

function chipStack(s: KittSurface, at: Vec3, colors: number[]) {
  colors.forEach((color, i) => {
    const y = at[1] + 0.017 + i * 0.033
    s.tube((t) => [at[0] + 0.1 * Math.cos(t * TAU), y, at[2] + 0.1 * Math.sin(t * TAU)], 0.016, (t) =>
      Math.sin(t * TAU * 8) > 0.4 ? 0xf4f1e8 : color, { step: 0.02, shape: 1, thickness: 0.5 })
    for (let r = 0.02; r < 0.09; r += 0.03) {
      const n = Math.ceil((TAU * r) / 0.026)
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU
        s.dot([at[0] + r * Math.cos(a), y + 0.016, at[2] + r * Math.sin(a)], [0, 1, 0], 0.017, r > 0.06 ? color : 0xf4f1e8, { thickness: 0.2, shape: 0 })
      }
    }
  })
}

function neonPillar(s: KittSurface, at: Vec3, color: number) {
  s.defaultGroup = JACKPOT_GROUPS.STATIC
  s.tube((t) => [at[0], 0.02 + t * 0.16, at[2]], (t) => 0.24 - t * 0.04, (t) => pigment(RAMPS.pillar, 0.4 + 0.4 * t), { step: 0.03, shape: 1 })
  s.oval([at[0], 0.18, at[2]], [0.2, 0.025, 0.2], pigment(RAMPS.brass, 0.6), { step: 0.03, shape: 1 })
  s.defaultGroup = JACKPOT_GROUPS.TABLE_LIGHTS
  s.rod([at[0], 0.18, at[2]], [at[0], 1.82, at[2]], 0.05, color, { step: 0.026, shape: 0, emissive: 1.1, group: JACKPOT_GROUPS.TABLE_LIGHTS })
  s.oval([at[0], 1.9, at[2]], [0.11, 0.11, 0.11], 0xfff2c8, { step: 0.022, shape: 0, emissive: 1.2, group: JACKPOT_GROUPS.TABLE_LIGHTS })
  for (let y = 0.4; y < 1.9; y += 0.32) s.glow([at[0], y, at[2]], [0.2, 0.26, 0.2], color, 0.22, { group: JACKPOT_GROUPS.TABLE_LIGHTS })
  s.glow([at[0], 1.9, at[2]], 0.34, 0xfff2c8, 0.3, { group: JACKPOT_GROUPS.TABLE_LIGHTS })
  s.defaultGroup = JACKPOT_GROUPS.STATIC
}

/** Small decorative slot machine behind the card arc (static, closed on every side). */
function decorMachine(s: KittSurface, at: Vec3, yaw: number, accent: number) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  const w = (p: Vec3): Vec3 => [at[0] + p[0] * cos + p[2] * sin, at[1] + p[1], at[2] - p[0] * sin + p[2] * cos]
  const n = (v: Vec3): Vec3 => [v[0] * cos + v[2] * sin, v[1], -v[0] * sin + v[2] * cos]
  s.block(w([0, 0.08, 0]), [0.72, 0.16, 0.56], RAMPS.cabinetDark, { yaw, step: 0.04 })
  s.block(w([0, 0.7, 0]), [0.6, 1.08, 0.46], RAMPS.cabinetPurple, { yaw, step: 0.04 })
  s.block(w([0, 1.34, -0.02]), [0.66, 0.2, 0.42], RAMPS.cabinetDark, { yaw, step: 0.035 })
  // Lit reel window and a coloured top light.
  s.panel(w([-0.21, 0.86, 0.235]), w([0.21, 0.86, 0.235]), w([0.21, 1.1, 0.235]), w([-0.21, 1.1, 0.235]), n([0, 0, 1]),
    (u) => Math.abs(u - 1 / 3) < 0.03 || Math.abs(u - 2 / 3) < 0.03 ? 0x6a4310 : 0xf6ecd4, { step: 0.024, emissive: 0.45 })
  s.tube((t) => w([-0.3 + t * 0.6, 1.36, 0.22]), 0.016, accent, { step: 0.02, emissive: 1.0, group: JACKPOT_GROUPS.TABLE_LIGHTS })
  s.oval(w([0, 1.5, 0]), [0.08, 0.06, 0.08], accent, { step: 0.02, shape: 0, emissive: 1.1, group: JACKPOT_GROUPS.TABLE_LIGHTS })
  s.glow(w([0, 1.5, 0.05]), 0.22, accent, 0.26, { group: JACKPOT_GROUPS.TABLE_LIGHTS })
}

function buildCasinoDecor(s: KittSurface) {
  s.defaultGroup = JACKPOT_GROUPS.STATIC
  neonPillar(s, CASINO_LIGHT_POSITIONS[0], 0xff3fa4)
  neonPillar(s, CASINO_LIGHT_POSITIONS[1], 0x38e8ff)
  decorMachine(s, [-2.15, 0, -2.85], 0.55, 0xff4fa3)
  decorMachine(s, [2.15, 0, -2.85], -0.55, 0x38e8ff)
  chipStack(s, [-1.35, 0, -2.95], [0xe23b3b, 0xe23b3b, 0x2b6be0, 0xe23b3b, 0x111111])
  chipStack(s, [-1.08, 0, -3.18], [0x2fae5a, 0x2fae5a, 0x2fae5a])
  chipStack(s, [1.3, 0, -3.0], [0x111111, 0xd9a441, 0x111111, 0xd9a441, 0x111111, 0xd9a441])
  chipStack(s, [1.06, 0, -3.25], [0x7a3cff, 0x7a3cff, 0x7a3cff])
}

/* ---------------------------------------------------------------- machine */

function buildSlotCabinet(s: KittSurface, buttons: readonly number[] = [-0.36, -0.12, 0.12, 0.36]) {
  s.defaultGroup = JACKPOT_GROUPS.CABINET
  const g = JACKPOT_GROUPS.CABINET
  // Plinth and body: separate closed blocks so the reel window can be recessed.
  s.block([0, 0.09, 0], [1.5, 0.18, 1.0], RAMPS.cabinetDark, { step: 0.04, group: g, skipBottom: true })
  s.block([0, 0.72, 0], [1.3, 1.08, 0.84], RAMPS.cabinetPurple, { step: 0.038, group: g })
  s.block([0, 1.62, -0.12], [1.3, 0.72, 0.6], RAMPS.cabinetPurple, { step: 0.038, group: g })
  for (const side of [-1, 1]) s.block([side * 0.585, 1.62, 0.3], [0.13, 0.72, 0.24], RAMPS.cabinetDark, { step: 0.03, group: g })
  s.block([0, 1.92, 0.3], [1.04, 0.12, 0.24], RAMPS.cabinetDark, { step: 0.03, group: g })
  s.block([0, 1.3, 0.3], [1.04, 0.08, 0.24], RAMPS.cabinetDark, { step: 0.03, group: g })
  // Dark recess behind the drums.
  s.panel([-0.52, 1.34, 0.185], [0.52, 1.34, 0.185], [0.52, 1.86, 0.185], [-0.52, 1.86, 0.185], [0, 0, 1], [0x07030c, 0x0d0616], { step: 0.03, group: g })

  // Crown that carries the neon sign, closed on every side.
  s.block([0, 2.2, 0], [1.42, 0.44, 0.5], RAMPS.cabinetDark, { step: 0.035, group: g })
  // Dense backing behind the neon and on the crown's back, so the hall never shows through the sign.
  for (const z of [0.252, -0.252]) {
    s.panel([-0.7, 1.98, z], [0.7, 1.98, z], [0.7, 2.42, z], [-0.7, 2.42, z], [0, 0, Math.sign(z)], [0x14081a, 0x220d2a], { step: 0.02, radiusMul: 1.15, thickness: 0.3, group: g })
  }
  s.tube((t) => [-0.72 + t * 1.44, 2.43, 0.25], 0.022, pigment(RAMPS.brass, 0.75), { step: 0.02, group: g })
  s.tube((t) => [-0.72 + t * 1.44, 1.97, 0.25], 0.022, pigment(RAMPS.brass, 0.75), { step: 0.02, group: g })
  // Domed top with a brass star.
  // The dome is packed tightly (overlapping dots) so it reads as a solid shell, not a lattice.
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI
    const x = Math.cos(a) * 0.62
    const y = 2.42 + Math.sin(a) * 0.26
    for (let z = -0.21; z <= 0.211; z += 0.021) s.dot([x, y, z], [Math.cos(a), Math.sin(a), 0], 0.034, pigment(RAMPS.cabinetPurple, 0.55 + 0.2 * Math.sin(a)), { group: g, thickness: 0.3 })
  }
  for (const zf of [-0.21, 0.21]) {
    for (let r = 0.02; r < 0.63; r += 0.022) {
      const n = Math.max(3, Math.ceil((Math.PI * r) / 0.022))
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI
        const y = 2.42 + Math.sin(a) * r * (0.26 / 0.62)
        s.dot([Math.cos(a) * r, y, zf], [0, 0, Math.sign(zf)], 0.03, pigment(RAMPS.cabinetPurple, 0.5), { group: g, thickness: 0.3 })
      }
    }
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + Math.PI / 2
    s.rod([0, 2.86, 0.02], [Math.cos(a) * 0.12, 2.86 + Math.sin(a) * 0.12, 0.02], 0.022, pigment(RAMPS.brass, 0.85), { step: 0.016, emissive: 0.5, group: g })
  }
  s.glow([0, 2.86, 0.05], 0.18, 0xffd45a, 0.3, { group: JACKPOT_GROUPS.SIGN })

  // Gold trims along the body edges.
  for (const x of [-0.66, 0.66]) {
    for (const z of [-0.43, 0.43]) s.rod([x, 0.18, z], [x, 1.98, z], 0.018, pigment(RAMPS.brass, 0.7), { step: 0.02, group: g })
  }
  // Side art: brass diamonds on both flanks.
  for (const side of [-1, 1]) {
    s.panel([side * 0.656, 0.36, 0.3], [side * 0.656, 0.36, -0.3], [side * 0.656, 1.16, -0.3], [side * 0.656, 1.16, 0.3], [side, 0, 0],
      (u, v) => {
        const d = Math.abs(u - 0.5) * 1.6 + Math.abs(v - 0.5)
        return Math.abs(d - 0.36) < 0.05 ? pigment(RAMPS.brass, 0.7) : d < 0.2 ? 0xd61f4f : pigment(RAMPS.cabinetPurple, 0.62)
      }, { step: 0.03, group: g, emissive: 0 })
  }
  // Back service hatch with vents (the machine is seen from behind when the camera orbits).
  s.panel([-0.4, 0.4, -0.426], [0.4, 0.4, -0.426], [0.4, 1.2, -0.426], [-0.4, 1.2, -0.426], [0, 0, -1],
    (_u, v) => Math.sin(v * 50) > 0.55 ? 0x0a0510 : pigment(RAMPS.chrome, 0.35), { step: 0.026, group: g })

  // Button deck and coin tray.
  s.panel([-0.6, 1.2, 0.42], [0.6, 1.2, 0.42], [0.6, 1.26, 0.62], [-0.6, 1.26, 0.62], [0, 0.95, 0.3], RAMPS.cabinetDark, { step: 0.026, group: g })
  s.block([0, 1.17, 0.52], [1.2, 0.06, 0.2], RAMPS.cabinetDark, { step: 0.03, group: g })
  const buttonColors = [0xd61f4f, 0xffd45a, 0x38e8ff, 0x7cff6b, 0xff8a2a]
  buttons.forEach((x, i) => {
    s.oval([x, 1.27, 0.53], [0.05, 0.022, 0.05], buttonColors[i % buttonColors.length], { step: 0.016, shape: 0, emissive: 0.7, group: g })
  })
  s.block([0, 0.42, 0.53], [0.84, 0.1, 0.22], RAMPS.brass, { step: 0.026, group: g })
  s.panel([-0.36, 0.475, 0.44], [0.36, 0.475, 0.44], [0.36, 0.475, 0.62], [-0.36, 0.475, 0.62], [0, 1, 0], [0x120810, 0x1e0e18], { step: 0.024, group: g })
  s.panel([-0.3, 0.56, 0.425], [0.3, 0.56, 0.425], [0.3, 0.86, 0.425], [-0.3, 0.86, 0.425], [0, 0, 1],
    (u, v) => Math.abs(v - 0.5) < 0.12 && Math.abs(u - 0.5) < 0.38 ? 0x0a0510 : pigment(RAMPS.brass, 0.55 + 0.2 * v), { step: 0.024, group: g })

  // Payline marker arrows either side of the reels.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      s.dot([side * (0.54 - k * 0.012), JACKPOT_PIVOTS.REEL_Y + (k - 2) * 0.012 * (k < 3 ? 1 : -1) * 0, 0.43],
        [0, 0, 1], 0.016, 0xff3f6a, { shape: 0, emissive: 1.1, group: g, thickness: 0.4 })
    }
  }
}

type GlyphPaint = (u: number, v: number) => number | undefined

const disc = (u: number, v: number, cu: number, cv: number, r: number) => (u - cu) ** 2 + (v - cv) ** 2 < r * r
const segDist = (u: number, v: number, a: [number, number], b: [number, number]) => {
  const du = b[0] - a[0]
  const dv = b[1] - a[1]
  const t = clamp(((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv), 0, 1)
  return Math.hypot(u - a[0] - du * t, v - a[1] - dv * t)
}

/** Simple, bold reel glyphs that read at table distance. u is across the reel, v is up. */
const GLYPHS: Record<(typeof REEL_SYMBOLS)[number], GlyphPaint> = {
  cherry: (u, v) => {
    if (disc(u, v, -0.032, -0.022, 0.03) || disc(u, v, 0.032, -0.022, 0.03)) return disc(u, v, -0.04, -0.012, 0.008) || disc(u, v, 0.024, -0.012, 0.008) ? 0xffb0b8 : 0xd81b3a
    if (segDist(u, v, [-0.032, 0.0], [0.012, 0.05]) < 0.007 || segDist(u, v, [0.032, 0.0], [0.012, 0.05]) < 0.007) return 0x2f8f3a
    if (disc(u, v, 0.03, 0.05, 0.016)) return 0x3fae4a
    return undefined
  },
  lemon: (u, v) => {
    const e = (u / 0.062) ** 2 + (v / 0.04) ** 2
    if (e < 1) return e < 0.25 && u < 0 ? 0xfff2a0 : 0xffd43a
    if (disc(u, v, 0.064, 0, 0.012) || disc(u, v, -0.064, 0, 0.012)) return 0xf2b21b
    return undefined
  },
  bell: (u, v) => {
    if (disc(u, v, 0, -0.05, 0.012)) return 0x8a5a12
    if (v > -0.04 && v < 0.015 && Math.abs(u) < 0.026 + (0.015 - v) * 0.55) return v < -0.03 ? 0xc98a10 : u < -0.01 ? 0xffe27a : 0xf2b21b
    if (disc(u, v, 0, 0.018, 0.028)) return u < -0.01 ? 0xffe27a : 0xf2b21b
    if (disc(u, v, 0, 0.052, 0.008)) return 0xc98a10
    return undefined
  },
  gold: (u, v) => {
    const r = Math.hypot(u, v)
    if (r < 0.052) {
      if (r > 0.04) return 0xb57d00
      const star = Math.abs(u) + Math.abs(v) < 0.022
      return star ? 0xfff2b0 : 0xffc61a
    }
    return undefined
  },
  // A heater shield with a gold rim and cross: the equipment pack.
  equipment: (u, v) => {
    const half = v > 0.0 ? 0.046 : 0.046 * Math.sqrt(Math.max(0, 1 - (v / 0.058) ** 2))
    if (v > 0.052 || v < -0.058 || Math.abs(u) > half) return undefined
    if (Math.abs(u) > half - 0.008 || v > 0.044) return 0xd8a840
    if (Math.abs(u) < 0.006 || Math.abs(v - 0.012) < 0.006) return 0xf2d27a
    return u < 0 ? 0x2f5fb0 : 0x24488a
  },
  // A sword: the weapon pack.
  weapons: (u, v) => {
    if (Math.abs(u) < 0.01 && v > -0.012 && v < 0.06) return u < 0 ? 0xf4f7fb : 0xb8c0cc
    if (Math.abs(v + 0.018) < 0.008 && Math.abs(u) < 0.038) return 0xc99a4b
    if (Math.abs(u) < 0.008 && v > -0.052 && v < -0.024) return 0x5a3a1a
    if (disc(u, v, 0, -0.058, 0.01)) return 0xc99a4b
    return undefined
  },
  hero: (u, v) => {
    if (Math.abs(u) < 0.034 && Math.abs(v) < 0.05) {
      if (Math.abs(u) < 0.026 && Math.abs(v) < 0.042) return Math.abs(u) + Math.abs(v) * 0.7 < 0.018 ? 0xffd45a : 0x6b2fd0
      return 0xf6f0ff
    }
    return undefined
  },
  grape: (u, v) => {
    const berries: [number, number][] = [[-0.03, 0.026], [0, 0.026], [0.03, 0.026], [-0.015, 0.0], [0.015, 0.0], [-0.03, 0.0], [0.03, 0.0], [-0.015, -0.026], [0.015, -0.026], [0, -0.05]]
    for (const [cu, cv] of berries) if (disc(u, v, cu, cv, 0.016)) return disc(u, v, cu - 0.005, cv + 0.005, 0.005) ? 0xd9a8ff : 0x7a2fa8
    if (disc(u, v, 0.012, 0.052, 0.014)) return 0x3fae4a
    return undefined
  },
}

/** The colour of a reel's strip at u across and phi around (radians), for the sharp mesh reels. */
export function reelStripColor(reel: number, u: number, phi: number, radius = 0.17): number {
  const k = Math.round(phi / REEL_STEP) % REEL_SYMBOLS.length
  const v = (phi - k * REEL_STEP) * radius
  const wrapped = v > Math.PI * radius ? v - TAU * radius : v
  const edge = Math.abs(Math.abs(wrapped) - REEL_STEP * radius / 2) < 0.004
  const glyph = reel < 3 ? GLYPHS[REEL_SYMBOLS[k]](u, wrapped) : DOUBLE_GLYPHS[DOUBLE_REEL_FACES[k]](u, wrapped)
  if (glyph !== undefined) return glyph
  if (edge) return 0xc99a4b
  if (reel === 3) return 0x2a0c18
  return pigment(RAMPS.reelIvory, 0.5 + 0.3 * Math.cos(u * 9))
}

function buildReels(s: KittSurface, reelX: readonly number[] = JACKPOT_PIVOTS.REEL_X, width = 0.27, drums = true) {
  const radius = 0.17
  const step = 0.011
  const around = Math.ceil((TAU * radius) / step)
  const across = Math.ceil(width / step)
  if (drums) reelX.forEach((cx, reel) => {
    const group = reel < 3 ? JACKPOT_GROUPS.REEL_0 + reel : JACKPOT_GROUPS.REEL_3
    const paint = reel < 3 ? undefined : DOUBLE_GLYPHS
    for (let i = 0; i < around; i++) {
      const phi = (i / around) * TAU
      const k = Math.round(phi / REEL_STEP) % REEL_SYMBOLS.length
      const v = (phi - k * REEL_STEP) * radius
      const wrapped = v > Math.PI * radius ? v - TAU * radius : v
      const ny = Math.sin(phi)
      const nz = Math.cos(phi)
      for (let j = 0; j < across; j++) {
        const u = (j + 0.5) / across * width - width / 2
        const edge = Math.abs(Math.abs(wrapped) - REEL_STEP * radius / 2) < 0.006
        const glyph = paint ? paint[DOUBLE_REEL_FACES[k]](u, wrapped) : GLYPHS[REEL_SYMBOLS[k]](u, wrapped)
        const blank = paint ? 0x2a0c18 : pigment(RAMPS.reelIvory, 0.5 + 0.3 * Math.cos(u * 9))
        const col = glyph ?? (edge ? 0xc99a4b : blank)
        s.dot([cx + u, JACKPOT_PIVOTS.REEL_Y + radius * ny, JACKPOT_PIVOTS.REEL_Z + radius * nz], [0, ny, nz], step * 0.82, col,
          { group, shape: 1, thickness: 0.2, emissive: glyph ? 0.32 : 0.22 })
      }
    }
    // Brass drum caps close the drum when it is seen through the window edges.
    for (const side of [-1, 1]) {
      for (let r = 0.03; r <= radius; r += 0.024) {
        const n = Math.ceil((TAU * r) / 0.024)
        for (let q = 0; q < n; q++) {
          const a = (q / n) * TAU
          s.dot([cx + side * width / 2, JACKPOT_PIVOTS.REEL_Y + r * Math.sin(a), JACKPOT_PIVOTS.REEL_Z + r * Math.cos(a)], [side, 0, 0], 0.016,
            pigment(RAMPS.brass, 0.45), { group, thickness: 0.2 })
        }
      }
    }
  })
  // Payline light across the window (part of the cabinet).
  s.glow([0, JACKPOT_PIVOTS.REEL_Y, 0.47], [0.55, 0.02, 0.02], 0xff3f6a, 0.35, { group: JACKPOT_GROUPS.CABINET })
}

function buildLever(s: KittSurface) {
  const g = JACKPOT_GROUPS.LEVER
  const [px, py, pz] = JACKPOT_PIVOTS.LEVER
  s.tube((t) => [0.65 + t * 0.12, py, pz], 0.07, pigment(RAMPS.brass, 0.6), { step: 0.022, group: JACKPOT_GROUPS.CABINET, shape: 1 })
  s.rod([px + 0.06, py, pz], [px + 0.06, py + 0.62, pz], 0.026, pigment(RAMPS.chrome, 0.8), { step: 0.016, group: g, shape: 1 })
  s.oval([px + 0.06, py + 0.68, pz], [0.09, 0.09, 0.09], 0xd61f4f, { step: 0.02, shape: 0, emissive: 0.35, group: g })
  s.glow([px + 0.06, py + 0.68, pz], 0.14, 0xff4f6a, 0.2, { group: g })
}

function buildMarquee(s: KittSurface) {
  // Chasing bulbs: up both front edges and around the crown. Each bulb is a few round splats
  // so the shader can light them one by one from their local position.
  const g = JACKPOT_GROUPS.BULBS
  const bulb = (p: Vec3, n: Vec3) => {
    s.oval(p, [0.03, 0.03, 0.03], 0xfff0c8, { step: 0.014, shape: 0, emissive: 1.0, group: g })
    s.glow([p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, p[2] + n[2] * 0.02], 0.06, 0xffd27a, 0.22, { group: g })
  }
  for (const side of [-1, 1]) {
    for (let y = 0.3; y <= 1.9; y += 0.16) bulb([side * 0.7, y, 0.44], [0, 0, 1])
  }
  for (let x = -0.66; x <= 0.67; x += 0.132) {
    bulb([x, 1.97, 0.28], [0, 0, 1])
    bulb([x, 2.43, 0.28], [0, 0, 1])
  }
  for (let i = 1; i < 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI
    bulb([Math.cos(a) * 0.66, 2.44 + Math.sin(a) * 0.29, 0.2], [Math.cos(a), Math.sin(a), 0.4])
  }
  // Neon sign on the crown.
  s.neonText('ONNENPOTTI', [0, 2.2, 0.262], [1, 0, 0], [0, 1, 0], [0, 0, 1], {
    charW: 0.096, charH: 0.2, gap: 0.03, tubeRadius: 0.013, step: 0.014, color: 0xffe9a8, glowColor: 0xffb03a, emissive: 1.3, group: JACKPOT_GROUPS.SIGN,
  })
}

let cachedMachine: KittDioramaCloud | undefined

/** The Onnenpotti slot machine alone (cabinet, reels, lever and marquee), for the player Casino. */
export function getJackpotMachineCloud(): KittDioramaCloud {
  if (cachedMachine) return cachedMachine
  const s = new KittSurface(778)
  buildSlotCabinet(s)
  buildReels(s)
  buildLever(s)
  buildMarquee(s)
  cachedMachine = s.finish(new Set([
    JACKPOT_GROUPS.CABINET, JACKPOT_GROUPS.REEL_0, JACKPOT_GROUPS.REEL_1, JACKPOT_GROUPS.REEL_2,
    JACKPOT_GROUPS.LEVER, JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN,
  ]))
  return cachedMachine
}

/** The faces of the Casino machine's tuplaus reel, in the same steps as the fruit reels. */
export const DOUBLE_REEL_FACES = ['x2', 'miss', 'x2', 'miss', 'x2', 'miss', 'x2', 'miss'] as const
export type DoubleReelFace = (typeof DOUBLE_REEL_FACES)[number]

const DOUBLE_GLYPHS: Record<DoubleReelFace, GlyphPaint> = {
  // A gold "2x" on a red plate.
  x2: (u, v) => {
    const stroke = 0.0075
    const two = segDist(u, v, [-0.058, 0.032], [-0.04, 0.046]) < stroke || segDist(u, v, [-0.04, 0.046], [-0.016, 0.04]) < stroke
      || segDist(u, v, [-0.016, 0.04], [-0.014, 0.018]) < stroke || segDist(u, v, [-0.014, 0.018], [-0.058, -0.042]) < stroke
      || segDist(u, v, [-0.058, -0.042], [-0.008, -0.042]) < stroke
    const times = segDist(u, v, [0.01, 0.022], [0.056, -0.04]) < stroke || segDist(u, v, [0.056, 0.022], [0.01, -0.04]) < stroke
    if (two || times) return 0xffd45a
    return Math.abs(u) < 0.075 && Math.abs(v) < 0.062 ? 0xb3122e : undefined
  },
  // A dim cross: the stake is lost.
  miss: (u, v) => {
    if (segDist(u, v, [-0.03, 0.03], [0.03, -0.03]) < 0.006 || segDist(u, v, [0.03, 0.03], [-0.03, -0.03]) < 0.006) return 0x5a5466
    return undefined
  },
}

/** Casino machine layout: four reels (the last is the tuplaus reel) and five buttons under them. */
export const CASINO_MACHINE = {
  REEL_X: [-0.3825, -0.1275, 0.1275, 0.3825] as const,
  REEL_WIDTH: 0.22,
  BUTTON_X: [-0.3825, -0.1275, 0.1275, 0.3825, 0.535] as const,
  BUTTON_Y: 1.27,
  BUTTON_Z: 0.53,
}

let cachedCasinoMachine: KittDioramaCloud | undefined

/** The Casino's Onnenpotti: four reels (three fruit reels and the tuplaus reel) and five buttons. */
export function getCasinoMachineCloud(): KittDioramaCloud {
  if (cachedCasinoMachine) return cachedCasinoMachine
  const s = new KittSurface(779)
  buildSlotCabinet(s, CASINO_MACHINE.BUTTON_X)
  // The Casino draws its reels as sharp meshes outside the pixel layer; only the payline light is a splat.
  buildReels(s, CASINO_MACHINE.REEL_X, CASINO_MACHINE.REEL_WIDTH, false)
  buildLever(s)
  buildMarquee(s)
  cachedCasinoMachine = s.finish(new Set([
    JACKPOT_GROUPS.CABINET, JACKPOT_GROUPS.REEL_0, JACKPOT_GROUPS.REEL_1, JACKPOT_GROUPS.REEL_2, JACKPOT_GROUPS.REEL_3,
    JACKPOT_GROUPS.LEVER, JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN,
  ]))
  return cachedCasinoMachine
}

/** The painted reel glyphs, for printed pay tables. u is across, v is up, both about -0.07..0.07. */
export const REEL_GLYPHS = GLYPHS
