// The auction house (Huutokauppa) as procedural Gaussian splats, authored in world space around the
// market camera shots of RoomStage, after the approved hall-market painting: a navy hall with gold
// pilasters and arches, a polished slate floor, a stepped stage with a walnut podium in front of a
// navy curtain with a gold fan, lit glass display cases along the walls and leather bidder booths.
import { JACKPOT_GROUPS } from '../../overlay/jackpot/jackpotSceneData'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../../overlay/kitt/kittSurface'

export const AUCTION_GROUPS = {
  STATIC: JACKPOT_GROUPS.STATIC,
  BULBS: JACKPOT_GROUPS.BULBS,
  SIGN: JACKPOT_GROUPS.SIGN,
  LIGHTS: JACKPOT_GROUPS.TABLE_LIGHTS,
} as const

/** Two warm accent lights for the splat shader: the sconces either side of the stage. */
export const AUCTION_LIGHTS: { position: Vec3; color: string; range: number }[] = [
  { position: [-3.2, 2.6, -2.4], color: '#ffc47a', range: 6 },
  { position: [3.2, 2.6, -2.4], color: '#ffc47a', range: 6 },
]

export const AUCTION_HALL = { left: -6.4, right: 6.4, back: -4.6, front: 6.4, height: 5.4 }
/** The stage top, where the podium and the centre display case stand. */
export const AUCTION_STAGE = { top: 0.32, front: -0.95, back: -3.5, half: 2.3 }
/** The podium's front centre; the auction emperor stands behind it. */
export const AUCTION_PODIUM: Vec3 = [0, AUCTION_STAGE.top, -1.42]

const H = AUCTION_HALL
const RAMPS = {
  slate: [0x10141f, 0x171d2b, 0x1f2638, 0x2a3247],
  grout: [0x07090f, 0x0b0e16],
  navy: [0x0a1030, 0x101a44, 0x172458, 0x1f2f6c],
  navyDeep: [0x060a1e, 0x0a1030, 0x0f173f],
  gold: [0x3a3424, 0x5a5034, 0x7e7250, 0xa49a72, 0xd0c8a0],
  stone: [0x4a4a52, 0x62626a, 0x7a7a82, 0x96949a],
  walnut: [0x1e0e08, 0x2e160c, 0x442212, 0x5c2f18],
  leather: [0x120a08, 0x1e120e, 0x2a1a14],
  velvet: [0x0a1236, 0x111c4c, 0x1a2862],
  glass: [0x2a3a52, 0x3c5270],
}

let cached: KittDioramaCloud | undefined

export function getAuctionHallCloud() {
  if (!cached) {
    const s = new KittSurface(7171)
    buildFloor(s)
    buildBackWall(s)
    buildSideWalls(s)
    buildCeiling(s)
    buildStage(s)
    buildPodium(s)
    buildDisplayCases(s)
    buildBooths(s)
    cached = s.finish(new Set([AUCTION_GROUPS.BULBS, AUCTION_GROUPS.SIGN]))
  }
  return cached
}

/* ------------------------------------------------------------------ floor */

function buildFloor(s: KittSurface) {
  s.defaultGroup = AUCTION_GROUPS.STATIC
  const step = 0.075
  const tile = 0.9
  for (let z = H.back + step / 2; z < H.front; z += step) {
    for (let x = H.left + step / 2; x < H.right; x += step) {
      // Large slate tiles with dark grout; a soft sheen down the aisle toward the stage.
      const tu = ((x / tile) % 1 + 1) % 1
      const tv = ((z / tile) % 1 + 1) % 1
      const grout = tu < 0.04 || tv < 0.04
      const tileId = Math.floor(x / tile) * 31 + Math.floor(z / tile) * 17
      const shade = 0.35 + 0.25 * ((Math.sin(tileId * 12.9898) * 43758.5453) % 1 + 1) % 1 * 0.6 + 0.15 * s.rand()
      let color = grout ? pigment(RAMPS.grout, s.rand()) : pigment(RAMPS.slate, clamp(shade, 0, 1))
      const sheen = Math.exp(-(x * x) / 3.2) * clamp((z + 1) / 6, 0, 1)
      if (!grout) color = mixColor(color, 0x6a6a8a, sheen * 0.35)
      s.dot([x + (s.rand() - 0.5) * 0.008, 0.002, z + (s.rand() - 0.5) * 0.008], [0, 1, 0], step * 0.78, color, { thickness: 0.1, shape: 0 })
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

/** Navy wall paint with gold pilasters, a cornice, a dado and recessed arches at the given positions. */
function wallPaint(s: KittSurface, along: number, y: number, arches: number[], pilasters: number[]) {
  if (y < 0.22) return pigment(RAMPS.walnut, 0.3 + 0.3 * s.rand())
  if (Math.abs(y - 0.25) < 0.03 || Math.abs(y - H.height + 0.35) < 0.06) return pigment(RAMPS.gold, 0.5 + 0.3 * s.rand())
  for (const p of pilasters) {
    const d = Math.abs(along - p)
    if (d < 0.26) return d > 0.2 || Math.abs(((y * 3) % 1) - 0.5) < 0.04 ? pigment(RAMPS.gold, 0.45 + 0.3 * s.rand()) : pigment(RAMPS.stone, 0.35 + 0.3 * s.rand())
  }
  for (const a of arches) {
    if (archInside(along, y, a, 0.92, 2.9)) {
      const depth = clamp(1 - Math.abs(along - a) / 0.92, 0, 1)
      return mixColor(pigment(RAMPS.navyDeep, 0.3 + 0.4 * s.rand()), 0x23306a, depth * 0.35)
    }
    if (archInside(along, y, a, 1.02, 2.9)) return pigment(RAMPS.gold, 0.45 + 0.35 * s.rand())
  }
  // A faint diamond damask in the navy.
  const damask = Math.abs(Math.sin((along + y) * 5.2) * Math.sin((along - y) * 5.2)) > 0.88
  return damask ? pigment(RAMPS.navy, 0.85) : pigment(RAMPS.navy, 0.25 + 0.35 * s.rand())
}

function sconce(s: KittSurface, at: Vec3, out: Vec3) {
  s.rod([at[0], at[1] - 0.2, at[2]], [at[0] + out[0] * 0.12, at[1], at[2] + out[2] * 0.12], 0.018, pigment(RAMPS.gold, 0.7), { step: 0.016 })
  const lamp: Vec3 = [at[0] + out[0] * 0.14, at[1] + 0.06, at[2] + out[2] * 0.14]
  s.oval(lamp, [0.06, 0.1, 0.06], 0xffe0a0, { step: 0.018, shape: 0, emissive: 1.1, group: AUCTION_GROUPS.LIGHTS })
  s.glow([lamp[0] + out[0] * 0.2, lamp[1] + 0.05, lamp[2] + out[2] * 0.2], [0.45, 0.65, 0.45], 0xffb860, 0.22, { group: AUCTION_GROUPS.LIGHTS })
}

function banner(s: KittSurface, x: number, z: number, top: number) {
  const w = 0.32
  const len = 1.35
  s.panel([x - w, top - len, z], [x + w, top - len, z], [x + w, top, z], [x - w, top, z], [0, 0, 1], (u, v) => {
    // Swallowtail point, gold border and a gold spear crest.
    const tail = v < 0.12 && Math.abs(u - 0.5) < (0.12 - v) * 4.2 - 0.02
    if (tail) return 0x000000
    if (u < 0.07 || u > 0.93 || v > 0.94) return pigment(RAMPS.gold, 0.6)
    const crest = Math.abs(u - 0.5) < 0.035 && v > 0.3 && v < 0.82 || Math.hypot(u - 0.5, (v - 0.62) * 1.6) < 0.14 && Math.hypot(u - 0.5, (v - 0.62) * 1.6) > 0.1
    return crest ? pigment(RAMPS.gold, 0.75) : pigment(RAMPS.velvet, 0.35 + 0.3 * s.rand())
  }, { step: 0.035, thickness: 0.2 })
  s.rod([x - w - 0.06, top + 0.02, z], [x + w + 0.06, top + 0.02, z], 0.02, pigment(RAMPS.gold, 0.7), { step: 0.02 })
}

function buildBackWall(s: KittSurface) {
  s.defaultGroup = AUCTION_GROUPS.STATIC
  const z = H.back
  const arches = [-4.2, 4.2]
  const pilasters = [-5.6, -2.9, 2.9, 5.6]
  s.panel([H.left, 0, z], [H.right, 0, z], [H.right, H.height, z], [H.left, H.height, z], [0, 0, 1], (_u, _v, p) => {
    // The great central arch is left open for the curtain.
    if (archInside(p[0], p[1], 0, 1.75, 3.2)) return Math.abs(p[0]) > 1.6 || p[1] > 3.2 + Math.sqrt(Math.max(0, 1.6 ** 2 - p[0] ** 2)) ? pigment(RAMPS.gold, 0.55 + 0.3 * s.rand()) : pigment(RAMPS.navyDeep, 0.2)
    return wallPaint(s, p[0], p[1], arches, pilasters)
  }, { step: 0.08 })

  // The curtain in the central arch: navy velvet folds with a gold art-deco fan.
  const cz = z + 0.12
  for (let y = 0.3; y < 4.9; y += 0.04) {
    for (let x = -1.58; x <= 1.58; x += 0.04) {
      if (!archInside(x, y, 0, 1.58, 3.2)) continue
      const fold = Math.sin(x * 14) * 0.035
      const fx = x
      const fy = y - 1.1
      const angle = Math.atan2(fx, fy)
      const r = Math.hypot(fx, fy)
      const ray = fy > 0 && r > 0.45 && r < 2.3 && Math.abs(angle) < 1.0 && Math.abs(((angle / 0.25) % 1 + 1) % 1 - 0.5) < 0.035
      const seam = Math.abs(x) < 0.02
      const color = ray || seam ? pigment(RAMPS.gold, 0.55 + 0.35 * s.rand()) : pigment(RAMPS.velvet, 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(x * 14)) + 0.1 * s.rand())
      s.dot([x, y, cz + fold], [Math.cos(x * 14) * -0.3, 0, 1], 0.032, color, { thickness: 0.2, shape: 1 })
    }
  }
  s.glow([0, 2.6, cz + 0.4], [1.5, 1.8, 0.4], 0x3a4fb0, 0.12, { group: AUCTION_GROUPS.LIGHTS })

  // Stone columns either side of the arch.
  for (const x of [-2.15, 2.15]) {
    s.block([x, 0.22, z + 0.45], [0.7, 0.44, 0.7], RAMPS.stone, { step: 0.05 })
    s.tube((t) => [x, 0.44 + t * 3.6, z + 0.45], 0.26, (t, a) => Math.abs(Math.sin(a * 8)) > 0.92 ? pigment(RAMPS.stone, 0.2) : pigment(RAMPS.stone, 0.45 + 0.3 * t),
      { step: 0.055, shape: 1, thickness: 0.3 })
    s.block([x, 4.2, z + 0.45], [0.74, 0.32, 0.74], RAMPS.gold, { step: 0.045, skipBottom: false })
    sconce(s, [x + (x < 0 ? -0.6 : 0.6), 2.7, z + 0.04], [0, 0, 1])
  }
  for (const x of [-5.6, -2.9, 2.9, 5.6]) banner(s, x === -2.9 || x === 2.9 ? x * 1.45 : x, z + 0.06, 4.75)
  for (const x of arches) sconce(s, [x, 3.95, z + 0.04], [0, 0, 1])
}

function buildSideWalls(s: KittSurface) {
  s.defaultGroup = AUCTION_GROUPS.STATIC
  for (const side of [-1, 1]) {
    const x = side < 0 ? H.left : H.right
    s.panel([x, 0, H.front], [x, 0, H.back], [x, H.height, H.back], [x, H.height, H.front], [-side, 0, 0],
      (_u, _v, p) => wallPaint(s, p[2], p[1], [-2.4, 1.2], [-3.8, -0.6, 2.9]), { step: 0.09 })
    for (const z of [-2.4, 1.2]) sconce(s, [x - side * 0.04, 3.95, z], [-side, 0, 0])
  }
}

/* --------------------------------------------------------------- ceiling */

function buildCeiling(s: KittSurface) {
  s.defaultGroup = AUCTION_GROUPS.STATIC
  const y = H.height
  s.panel([H.left, y, H.back], [H.right, y, H.back], [H.right, y, H.front], [H.left, y, H.front], [0, -1, 0], (_u, _v, p) => {
    const cx = Math.abs(((p[0] + 6.4) % 1.6) - 0.8)
    const cz = Math.abs(((p[2] + 4.6) % 1.6) - 0.8)
    if (cx > 0.72 || cz > 0.72) return pigment(RAMPS.gold, 0.3 + 0.2 * s.rand())
    return pigment(RAMPS.navyDeep, 0.3 + 0.4 * s.rand())
  }, { step: 0.12 })
  // A gold chandelier over the stage.
  const [x, z] = [0, -1.6]
  s.rod([x, y, z], [x, y - 0.7, z], 0.02, pigment(RAMPS.gold, 0.7), { step: 0.02 })
  for (let ring = 0; ring < 3; ring++) {
    const r = 0.7 - ring * 0.2
    const ry = y - 0.78 - ring * 0.2
    const n = Math.ceil((TAU * r) / 0.06)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU
      s.oval([x + Math.cos(a) * r, ry, z + Math.sin(a) * r], [0.024, 0.045, 0.024], k % 3 ? 0xfff0d0 : 0xffd27a,
        { step: 0.015, shape: 0, emissive: 0.9, group: AUCTION_GROUPS.LIGHTS })
    }
    s.tube((t) => [x + Math.cos(t * TAU) * r, ry + 0.05, z + Math.sin(t * TAU) * r], 0.015, pigment(RAMPS.gold, 0.8), { step: 0.02 })
  }
  s.glow([x, y - 1.05, z], [1.1, 0.6, 1.1], 0xffd9a0, 0.28, { group: AUCTION_GROUPS.LIGHTS })
}

/* ----------------------------------------------------------------- stage */

function buildStage(s: KittSurface) {
  s.defaultGroup = AUCTION_GROUPS.STATIC
  const { top, front, back, half } = AUCTION_STAGE
  // Platform with a dark marble top and a gold nosing, two steps down to the floor.
  s.panel([-half, top, back], [half, top, back], [half, top, front], [-half, top, front], [0, 1, 0],
    (_u, _v, p) => Math.abs(p[2] - front) < 0.05 || Math.abs(Math.abs(p[0]) - half) < 0.05 ? pigment(RAMPS.gold, 0.55)
      : pigment(RAMPS.slate, 0.45 + 0.35 * s.rand()), { step: 0.06, shape: 0 })
  s.panel([-half, 0, front], [half, 0, front], [half, top, front], [-half, top, front], [0, 0, 1], RAMPS.walnut, { step: 0.05 })
  for (const side of [-1, 1]) {
    s.panel([side * half, 0, back], [side * half, 0, front], [side * half, top, front], [side * half, top, back], [side, 0, 0], RAMPS.walnut, { step: 0.05 })
  }
  for (const [i, depth] of [[0, 0.24], [1, 0.48]] as const) {
    const y = top * (1 - (i + 1) / 3)
    const z0 = front + i * 0.24
    const w = half - 0.6 - i * 0.15
    s.panel([-w, y, z0], [w, y, z0], [w, y, z0 + 0.24], [-w, y, z0 + 0.24], [0, 1, 0],
      (_u, v) => v > 0.82 ? pigment(RAMPS.gold, 0.6) : pigment(RAMPS.slate, 0.5 + 0.3 * s.rand()), { step: 0.045, shape: 0 })
    s.panel([-w, 0, z0 + 0.24], [w, 0, z0 + 0.24], [w, y, z0 + 0.24], [-w, y, z0 + 0.24], [0, 0, 1], RAMPS.walnut, { step: 0.045 })
    void depth
  }
}

/* ---------------------------------------------------------------- podium */

function buildPodium(s: KittSurface) {
  s.defaultGroup = AUCTION_GROUPS.STATIC
  const [px, py, pz] = AUCTION_PODIUM
  const w = 0.68
  const h = 1.12
  const d = 0.5
  const zc = pz - d / 2
  s.block([px, py + h / 2, zc], [w * 2, h, d], RAMPS.walnut, { step: 0.035 })
  // Front: raised panel frame and a gold sunburst fan.
  s.panel([px - w + 0.06, py + 0.1, pz + 0.006], [px + w - 0.06, py + 0.1, pz + 0.006], [px + w - 0.06, py + h - 0.12, pz + 0.006], [px - w + 0.06, py + h - 0.12, pz + 0.006], [0, 0, 1],
    (u, v, p) => {
      const fx = p[0] - px
      const fy = p[1] - (py + 0.28)
      const r = Math.hypot(fx, fy)
      const angle = Math.atan2(fx, fy)
      const fan = fy > 0 && r < 0.52 && Math.abs(angle) < 1.2 && (Math.abs(((angle / 0.2) % 1 + 1) % 1 - 0.5) < 0.18 || r < 0.1)
      const frame = u < 0.04 || u > 0.96 || v < 0.05 || v > 0.95
      return fan || frame ? pigment(RAMPS.gold, 0.5 + 0.4 * s.rand()) : pigment(RAMPS.walnut, 0.55 + 0.3 * s.rand())
    }, { step: 0.022, thickness: 0.18 })
  // Slanted top with a gold edge, and the gavel on its block.
  s.block([px, py + h + 0.03, zc + 0.02], [w * 2 + 0.12, 0.06, d + 0.12], RAMPS.gold, { step: 0.03, skipBottom: false })
  s.oval([px + 0.32, py + h + 0.09, zc + 0.05], [0.1, 0.03, 0.1], pigment(RAMPS.walnut, 0.7), { step: 0.016, shape: 1 })
  s.rod([px + 0.26, py + h + 0.15, zc + 0.05], [px + 0.42, py + h + 0.15, zc + 0.05], 0.045, pigment(RAMPS.walnut, 0.75), { step: 0.014 })
  s.rod([px + 0.34, py + h + 0.15, zc + 0.05], [px + 0.1, py + h + 0.2, zc + 0.12], 0.016, pigment(RAMPS.walnut, 0.6), { step: 0.012 })
  for (const x of [px + 0.255, px + 0.425]) s.tube((t) => [x, py + h + 0.15 + Math.cos(t * TAU) * 0.047, zc + 0.05 + Math.sin(t * TAU) * 0.047], 0.008, pigment(RAMPS.gold, 0.8), { step: 0.01 })
  s.glow([px, py + h + 0.3, zc + 0.2], [0.7, 0.35, 0.4], 0xffd08a, 0.14, { group: AUCTION_GROUPS.LIGHTS })
}

/* ---------------------------------------------------------- display cases */

function displayCase(s: KittSurface, x: number, z: number, treasure: 'crystal' | 'trophy' | 'card') {
  // Walnut plinth, gold-framed glass box lit from inside, and a treasure that glows.
  s.block([x, 0.45, z], [0.9, 0.9, 0.7], RAMPS.walnut, { step: 0.04 })
  s.block([x, 0.93, z], [0.96, 0.06, 0.76], RAMPS.gold, { step: 0.03, skipBottom: false })
  const top = 1.85
  for (const [dx, dz] of [[-0.45, -0.35], [0.45, -0.35], [-0.45, 0.35], [0.45, 0.35]] as const) {
    s.rod([x + dx, 0.96, z + dz], [x + dx, top, z + dz], 0.016, pigment(RAMPS.gold, 0.75), { step: 0.016 })
  }
  s.block([x, top, z], [0.96, 0.05, 0.76], RAMPS.gold, { step: 0.03, skipBottom: false })
  s.panel([x - 0.44, 0.97, z + 0.355], [x + 0.44, 0.97, z + 0.355], [x + 0.44, top - 0.03, z + 0.355], [x - 0.44, top - 0.03, z + 0.355], [0, 0, 1],
    () => pigment(RAMPS.glass, s.rand()), { step: 0.09, radiusMul: 0.35, thickness: 0.05 })
  const center: Vec3 = [x, 1.25, z]
  if (treasure === 'crystal') {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7
      s.rod([x + Math.cos(a) * 0.08, 0.98, z + Math.sin(a) * 0.06], [x + Math.cos(a) * 0.12, 1.2 + k * 0.06, z + Math.sin(a) * 0.08], 0.04, 0x9fdcff,
        { step: 0.016, emissive: 0.8, group: AUCTION_GROUPS.LIGHTS })
    }
  } else if (treasure === 'trophy') {
    s.tube((t) => [x, 0.98 + t * 0.42, z], (t) => t < 0.25 ? 0.09 - t * 0.2 : t < 0.5 ? 0.04 : 0.04 + (t - 0.5) * 0.34, pigment(RAMPS.gold, 0.85), { step: 0.016, emissive: 0.3 })
  } else {
    s.panel([x - 0.13, 1.0, z], [x + 0.13, 1.0, z], [x + 0.13, 1.36, z], [x - 0.13, 1.36, z], [0, 0, 1],
      (u, v) => u < 0.08 || u > 0.92 || v < 0.06 || v > 0.94 ? pigment(RAMPS.gold, 0.8) : 0xc8a0ff, { step: 0.02, emissive: 0.6 })
  }
  s.glow(center, [0.38, 0.42, 0.3], 0xffe6b0, 0.3, { group: AUCTION_GROUPS.LIGHTS })
  s.glow([x, 1.82, z], [0.4, 0.06, 0.3], 0xfff2d0, 0.4, { group: AUCTION_GROUPS.LIGHTS })
}

function buildDisplayCases(s: KittSurface) {
  s.defaultGroup = AUCTION_GROUPS.STATIC
  const kinds = ['crystal', 'trophy', 'card'] as const
  ;[-5.4, -4.3, -3.2].forEach((x, i) => displayCase(s, x, H.back + 0.75, kinds[i % 3]))
  ;[3.2, 4.3, 5.4].forEach((x, i) => displayCase(s, x, H.back + 0.75, kinds[(i + 1) % 3]))
}

/* ---------------------------------------------------------- bidder booths */

function booth(s: KittSurface, x: number, z: number, side: number) {
  // A walnut desk facing the aisle with a brass rail and a little lamp, and a tufted leather seat back.
  const yaw = side * 0.35
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  const w = (p: Vec3): Vec3 => [x + p[0] * cos + p[2] * sin, p[1], z - p[0] * sin + p[2] * cos]
  s.block(w([0, 0.45, 0]), [1.2, 0.9, 0.5], RAMPS.walnut, { yaw, step: 0.04 })
  s.panel(w([-0.55, 0.12, 0.256]), w([0.55, 0.12, 0.256]), w([0.55, 0.8, 0.256]), w([-0.55, 0.8, 0.256]), [sin, 0, cos],
    (u, v) => u < 0.04 || u > 0.96 || v < 0.05 || v > 0.95 ? pigment(RAMPS.gold, 0.55) : pigment(RAMPS.walnut, 0.6 + 0.25 * s.rand()), { step: 0.03 })
  s.rod(w([-0.6, 1.02, 0.2]), w([0.6, 1.02, 0.2]), 0.016, pigment(RAMPS.gold, 0.8), { step: 0.016 })
  for (const px of [-0.5, 0.5]) s.rod(w([px, 0.9, 0.2]), w([px, 1.02, 0.2]), 0.012, pigment(RAMPS.gold, 0.7), { step: 0.014 })
  const lamp = w([0.4, 1.08, -0.05])
  s.rod([lamp[0], 0.9, lamp[2]], lamp, 0.012, pigment(RAMPS.gold, 0.7), { step: 0.014 })
  s.oval([lamp[0], lamp[1] + 0.05, lamp[2]], [0.09, 0.04, 0.09], pigment(RAMPS.gold, 0.85), { step: 0.016, emissive: 0.5 })
  s.glow([lamp[0], lamp[1], lamp[2]], [0.3, 0.2, 0.3], 0xffd08a, 0.25, { group: AUCTION_GROUPS.LIGHTS })
  // Seat back behind the desk.
  s.panel(w([-0.55, 0.5, -0.75]), w([0.55, 0.5, -0.75]), w([0.55, 1.35, -0.75]), w([-0.55, 1.35, -0.75]), [sin, 0, cos], (u, v) => {
    const cu = (u * 6) % 1
    const cv = (v * 4) % 1
    return Math.hypot(cu - 0.5, cv - 0.5) < 0.12 ? pigment(RAMPS.gold, 0.4) : pigment(RAMPS.leather, 0.3 + 0.5 * Math.hypot(cu - 0.5, cv - 0.5))
  }, { step: 0.03, thickness: 0.25 })
}

function buildBooths(s: KittSurface) {
  s.defaultGroup = AUCTION_GROUPS.STATIC
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) booth(s, side * (4.6 + k * 0.35), -0.6 + k * 1.45, side)
  }
}
