// Muumipappa (Haulikko & Muumitalo + Mörkö AoE Freeze) procedural Gaussian splat diorama builder
// Matches Pirstale Varjolukki oval tabletop (seaRadii = [3.7238, 4.6764], exponent = 2)
// - Sunlit Moominvalley green grassy hill, smooth round-splat stone/earth oval rim, white late-snow patches,
//   tiny purple/pink wildflowers, mossy boulders, flanking Nordic pine trees, garden birch tree & 2 warm outdoor lanterns
// - Iconic blue cylindrical Muumitalo (Kuva 1): stone foundation, vertical-plank blue tower, wooden ladder,
//   side bay window, scalloped red-tile conical roof + dormer + white finial spire + brick chimney,
//   white-railed front veranda porch with wooden steps, dark vestibule, and articulated hinged front door (`DOOR`)
// - Articulated Muumipappa (Kuva 2): plump pale-white/lavender pear body + tail (`BODY`), hippo snout + stern brows +
//   curved smoking pipe (`HEAD`), tall glossy black top hat with crimson band (`HAT`), articulated arms (`ARM_R`, `ARM_L`),
//   stubby walking legs (`LEG_L`, `LEG_R`), and flared-muzzle dark-iron blunderbuss shotgun (`GUN`)
// - Articulated Mörkö / The Groke (Kuva 3): looming dark midnight-purple bell silhouette with flared frost-trailing cloak hem,
//   staring white eyes with dark pupils, and eerie horizontal row of white teeth (`GROKE` — hidden until `groke_freeze`!)

import { MUUMIPAPPA_BASE_Z } from '../../cards/muumipappaCombat.mjs'
import { seaRadii } from '../ikiTurso/SeaFloatMotion'
import { KittSurface, TAU, clamp, lerpVec, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../kitt/kittSurface'

export const MUUMIPAPPA_GROUPS = {
  STATIC: 0,
  DOOR: 1,
  LANTERN_GLOW: 2,
  BODY: 3,
  HEAD: 4,
  ARM_R: 5,
  ARM_L: 6,
  GUN: 7,
  LEG_L: 8,
  LEG_R: 9,
  HAT: 10,
  GROKE: 11,
} as const

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]
export const HOUSE_Z = -3.32
export { MUUMIPAPPA_BASE_Z }

// Articulation pivots (Muumipappa & Mörkö built in local space at origin facing +Z;
// character's right side is -X, character's left side is +X)
export const MUUMIPAPPA_PIVOTS = {
  // World-space hinge of Muumitalo's front door (left jamb when facing the porch)
  DOOR_HINGE: [-0.47, 1.32, -2.16] as Vec3,
  // Boss local pivots
  HEAD: [0, 1.06, 0.04] as Vec3,
  HAT: [0, 1.44, 0.02] as Vec3,
  ARM_R: [-0.36, 0.94, 0.04] as Vec3,
  ARM_L: [0.36, 0.94, 0.04] as Vec3,
  GUN: [-0.22, 0.82, 0.22] as Vec3,
  LEG_R: [-0.19, 0.34, 0.02] as Vec3,
  LEG_L: [0.19, 0.34, 0.02] as Vec3,
  // Tip of the smoking pipe bowl in HEAD local space
  PIPE_TIP_LOCAL: [-0.34, 1.22, 0.44] as Vec3,
  // Flared blunderbuss muzzle tip in GUN local space (relative to origin, i.e. GUN pivot + [0, 0.03, 0.96])
  GUN_MUZZLE_LOCAL: [-0.22, 0.85, 1.18] as Vec3,
}

export type PineTreeSpec = {
  x: number
  z: number
  height: number
  radius: number
  seedOffset: number
}

// Flanking Nordic spruce/pine trees kept completely outside the player card/hero arc!
export const PINE_TREES: PineTreeSpec[] = [
  { x: -2.68, z: -2.55, height: 2.35, radius: 0.72, seedOffset: 11 },
  { x: -2.92, z: -1.42, height: 2.05, radius: 0.66, seedOffset: 23 },
  { x: -2.35, z: -3.22, height: 1.95, radius: 0.62, seedOffset: 37 },
  { x: -2.72, z: -0.45, height: 1.65, radius: 0.56, seedOffset: 49 },
  { x: 2.66, z: -2.48, height: 2.30, radius: 0.70, seedOffset: 61 },
  { x: 2.94, z: -1.36, height: 1.98, radius: 0.64, seedOffset: 73 },
  { x: 2.34, z: -3.18, height: 1.92, radius: 0.60, seedOffset: 89 },
  { x: 2.74, z: -0.42, height: 1.62, radius: 0.55, seedOffset: 101 },
]

// Iconic leafy birch/garden tree right beside Muumitalo (matching Kuva 1!)
export const GARDEN_BIRCH_POS: Vec3 = [1.76, 0.0, -2.52]

// 2 warm outdoor garden lanterns flanking the path (controlled by streetLights / Sivuvalot)
export const GARDEN_LANTERN_POSITIONS: Vec3[] = [
  [-1.76, 1.04, -0.96],
  [1.76, 1.04, -0.96],
]

const RAMPS = {
  grassSunny: [0x588a42, 0x9ec26a],
  grassShade: [0x3d6934, 0x739c50],
  gardenPath: [0xa69474, 0xd9ccb0],
  earthRim: [0x4c4034, 0x85755e],
  mossRock: [0x616c69, 0xa8b4ae],
  mossTop: [0x4d7840, 0x7da65e],
  snowPatch: [0xd2e4f0, 0xf8fcff],
  pineDark: [0x214237, 0x45705d],
  pineLight: [0x36604e, 0x67947b],
  barkBrown: [0x3e2a1d, 0x73523a],
  birchLeaf: [0x588c48, 0x9ac46c],
  houseBlue: [0x2f6396, 0x67a7d4],
  houseBlueDark: [0x21476e, 0x3f78ad],
  roofRed: [0x6e201d, 0xc2493b],
  roofRedDark: [0x481211, 0x8c2a24],
  stoneBase: [0x5e4a3d, 0xa18874],
  porchWhite: [0xd2dae2, 0xf7f9fc],
  doorWood: [0x5b6c80, 0x93a8bf],
  windowWarm: [0xe8a440, 0xfff0b2],
  windowFrame: [0x2a2420, 0x544a42],
  finialWhite: [0xc4d4e0, 0xf6fbff],
  chimneyBrick: [0x783226, 0xb85942],
  lanternIron: [0x1c2026, 0x444b56],
  lanternGlow: [0xffb442, 0xfff6c4],
  // Muumipappa (Kuva 2)
  moominFur: [0xc4c8df, 0xf2f4fc],
  moominShade: [0x9fa6c9, 0xd8dcf0],
  hatBlack: [0x0e0e14, 0x2d303c],
  hatCrimson: [0x6c0e14, 0xc42028],
  pipeWood: [0x481b12, 0x8f3a24],
  pipeEmber: [0xff5518, 0xffd268],
  gunStock: [0x4b2a19, 0x8a5334],
  gunSteel: [0x383d48, 0x7a8292],
  gunIron: [0x1a1720, 0x3c3445],
  // Mörkö / The Groke (Kuva 3)
  grokeCloak: [0x0f0d18, 0x27223a],
  grokeHemFrost: [0x232d45, 0x557599],
  grokeEyeWhite: [0xe6f2ff, 0xffffff],
} as const

export function insideMoominOval(x: number, z: number, scale = 1.0) {
  const rx = TABLE_RX * scale
  const rz = TABLE_RZ * scale
  return (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1.0
}

/**
 * Moominvalley grassy hill heightfield:
 * - Completely flat at `-0.048` across the BossFloorGauge zone (`x ∈ [-1.5, +1.5]`, `z ∈ [-0.85, +0.15]`)
 *   so grass splats stay well below the floor gauge!
 * - Clean flat sunlit meadow across the front player card & hero arc (`z >= -0.3`, `y ≈ -0.045`)
 *   so cards (y = 0.036) and 3D player heroes (y = 0.03) sit crisply without clipping!
 * - Gentle scenic green hill rising toward Muumitalo (`z < -1.9`) matching Kuva 1!
 */
export function meadowFloorHeight(x: number, z: number) {
  const hillMask = clamp((-z - 1.75) / 2.25, 0, 1)
  const hillCurve = hillMask * hillMask * (3 - 2 * hillMask)
  const radialHouse = Math.exp(-((x * x) / 6.2 + Math.pow((z - HOUSE_Z) / 2.3, 2)))
  const hillLift = hillCurve * 0.16 + radialHouse * 0.12
  const gentleRoll =
    clamp((-z - 0.5) / 2.5, 0, 1) * (0.024 * Math.sin(x * 1.15 + 0.4) * Math.cos(z * 0.85))
  const micro = Math.sin(x * 5.8 + z * 4.9) * 0.004
  const rawY = -0.046 + hillLift + gentleRoll + micro

  // Flatten completely at -0.048 across the BossFloorGauge zone (x ∈ [-1.5, +1.5], z ∈ [-0.85, +0.15])
  const dx = Math.max(0, Math.abs(x) - 1.5)
  const dz = z < -0.85 ? -0.85 - z : z > 0.15 ? z - 0.15 : 0
  const gaugeDist = Math.hypot(dx, dz)
  if (gaugeDist <= 0) return -0.048
  const blend = clamp(gaugeDist / 0.45, 0, 1)
  const smoothBlend = blend * blend * (3 - 2 * blend)
  return -0.048 + (rawY - -0.048) * smoothBlend
}

let cachedCloud: KittDioramaCloud | undefined

export function getMuumipappaDioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildMuumipappaDioramaCloud(1945)
  return cachedCloud
}

function buildMuumipappaDioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  const rand = s.rand

  // 1. MOOMINVALLEY SUNLIT GRASSY HILL, SNOW PATCHES, WILDFLOWERS, GARDEN PATH & SMOOTH ROUND-SPLAT RIM
  buildMoominMeadowTabletop(s, rand)

  // 2. ICONIC MUUMITALO TOWER, RED CONICAL ROOF, FINIAL, CHIMNEY, BAY WINDOW, PORCH & HINGED FRONT DOOR
  buildMuumitalo(s, rand)

  // 3. NORDIC PINE TREES, GARDEN BIRCH TREE, MOSSY ROCKS & 2 OUTDOOR GARDEN LANTERNS
  buildValleyTreesPropsAndLanterns(s, rand)

  // 4. ARTICULATED MUUMIPAPPA WITH TOP HAT, PIPE & FLARED BLUNDERBUSS SHOTGUN (LOCAL SPACE)
  buildMuumipappaBoss(s, rand)

  // 5. LOOMING MÖRKÖ / THE GROKE SILHOUETTE (LOCAL SPACE — HIDDEN UNTIL `groke_freeze`)
  buildGrokeBoss(s, rand)

  // 6. WARM OUTDOOR GARDEN LANTERN & WINDOW GLOWS
  buildValleyGlows(s)

  return s.finish(
    new Set([
      MUUMIPAPPA_GROUPS.BODY,
      MUUMIPAPPA_GROUPS.HEAD,
      MUUMIPAPPA_GROUPS.ARM_R,
      MUUMIPAPPA_GROUPS.ARM_L,
      MUUMIPAPPA_GROUPS.GUN,
      MUUMIPAPPA_GROUPS.LEG_L,
      MUUMIPAPPA_GROUPS.LEG_R,
      MUUMIPAPPA_GROUPS.HAT,
      MUUMIPAPPA_GROUPS.GROKE,
    ]),
  )
}

function buildMoominMeadowTabletop(s: KittSurface, rand: () => number) {
  s.defaultGroup = MUUMIPAPPA_GROUPS.STATIC
  const STEP = 0.094

  // Snow patch centers (late winter/spring patches scattered across the green hill just like Kuva 1!)
  const snowPatches: { x: number; z: number; rx: number; rz: number }[] = [
    { x: -1.45, z: -1.65, rx: 0.62, rz: 0.34 },
    { x: 1.38, z: -1.55, rx: 0.56, rz: 0.30 },
    { x: -2.08, z: -0.35, rx: 0.58, rz: 0.36 },
    { x: 2.02, z: -0.25, rx: 0.52, rz: 0.32 },
    { x: -0.95, z: -2.42, rx: 0.48, rz: 0.28 },
    { x: 0.92, z: -2.35, rx: 0.45, rz: 0.25 },
    { x: -1.92, z: 1.55, rx: 0.54, rz: 0.30 },
    { x: 1.88, z: 1.68, rx: 0.50, rz: 0.28 },
    { x: -0.45, z: 3.35, rx: 0.64, rz: 0.26 },
  ]

  for (let row = -Math.ceil(TABLE_RZ / STEP); row <= Math.ceil(TABLE_RZ / STEP); row++) {
    for (let col = -Math.ceil(TABLE_RX / STEP); col <= Math.ceil(TABLE_RX / STEP); col++) {
      const x = col * STEP + (rand() - 0.5) * 0.02
      const z = row * STEP + (rand() - 0.5) * 0.02
      const rxNorm = x / TABLE_RX
      const rzNorm = z / TABLE_RZ
      const r2 = rxNorm * rxNorm + rzNorm * rzNorm
      if (r2 > 0.992) continue

      const y = meadowFloorHeight(x, z)
      const eps = 0.09
      const dydx = (meadowFloorHeight(x + eps, z) - meadowFloorHeight(x - eps, z)) / (2 * eps)
      const dydz = (meadowFloorHeight(x, z + eps) - meadowFloorHeight(x, z - eps)) / (2 * eps)
      const normal: Vec3 = [-dydx, 1, -dydz]

      // Gentle winding garden path leading from Muumitalo's front steps down toward center
      const pathCenterX = Math.sin((z + 1.8) * 0.85) * 0.24
      const pathWidth = z < -1.1 ? 0.68 : 0.72
      const pathDist = Math.abs(x - pathCenterX)
      const inPathZ = z >= -2.15 && z <= 0.72
      const pathMask = inPathZ ? clamp(1 - (pathDist - pathWidth * 0.42) / (pathWidth * 0.58), 0, 1) : 0

      // Check late-spring snow patches
      let snowMask = 0
      for (const sp of snowPatches) {
        const dx = (x - sp.x) / sp.rx
        const dz = (z - sp.z) / sp.rz
        const d2 = dx * dx + dz * dz + 0.14 * Math.sin(x * 7.2 + z * 5.8)
        if (d2 < 1.0) {
          snowMask = Math.max(snowMask, clamp((1.0 - d2) * 2.2, 0, 1))
        }
      }
      snowMask *= 1 - pathMask * 0.85

      const wave = 0.5 + 0.3 * Math.sin(x * 1.9 + z * 1.5) + 0.2 * Math.cos(x * 3.7 - z * 2.8)
      const shade = clamp(0.45 + 0.32 * wave + (rand() - 0.5) * 0.16, 0.12, 0.96)

      // Deeper shaded grass around side trees, bright sunlit meadow across the hill & center
      const flankShade = clamp((Math.abs(x) - 1.95) / 1.4, 0, 1) * clamp((-z + 0.4) / 2.2, 0, 1)
      let colHex = mixColor(
        pigment(RAMPS.grassSunny, shade),
        pigment(RAMPS.grassShade, shade),
        flankShade * 0.65,
      )

      if (pathMask > 0.04) {
        const cobble = 0.42 + 0.32 * (Math.sin(x * 14.0) * Math.cos(z * 14.0) * 0.5 + 0.5) + (rand() - 0.5) * 0.14
        colHex = mixColor(colHex, pigment(RAMPS.gardenPath, cobble), pathMask * 0.88)
      }

      if (snowMask > 0.06) {
        const snowCol = pigment(RAMPS.snowPatch, 0.58 + 0.35 * snowMask + (rand() - 0.5) * 0.1)
        colHex = mixColor(colHex, snowCol, snowMask * 0.92)
      }

      if (r2 > 0.88) {
        colHex = mixColor(colHex, pigment(RAMPS.earthRim, 0.48 + 0.3 * rand()), clamp((r2 - 0.88) / 0.12, 0, 1) * 0.55)
      }

      s.dot([x, y + snowMask * 0.012, z], normal, STEP * 0.96, colHex, {
        thickness: 0.18,
        shape: 0, // Smooth organic meadow splats!
      })
    }
  }

  // Smooth round-splat stone & earthy turf rim around the Varjolukki oval silhouette (shape: 0!)
  const rimSegs = 136
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * TAU
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const rx = TABLE_RX * 0.988
    const rz = TABLE_RZ * 0.988
    const x = cos * rx
    const z = sin * rz
    const topY = meadowFloorHeight(x * 0.97, z * 0.97)
    const outN: Vec3 = [cos / rx, -0.14, sin / rz]

    for (let layer = 0; layer < 4; layer++) {
      const ly = topY - 0.022 - layer * 0.084
      const inset = 1 - layer * 0.012
      const isMossyTop = layer === 0 && rand() > 0.35
      const c = isMossyTop
        ? pigment(RAMPS.mossTop, 0.45 + 0.35 * rand())
        : pigment(layer % 2 === 1 ? RAMPS.mossRock : RAMPS.earthRim, 0.65 - layer * 0.14 + 0.16 * rand())
      s.dot([x * inset, ly, z * inset], outN, 0.125 - layer * 0.012, c, {
        thickness: 0.52,
        shape: 0, // Smooth round stone/earth splats!
      })
    }
  }

  // Tiny purple, lavender & soft pink wildflowers with dark green leaves (matching Kuva 1!)
  // Kept short & out of the central card faces so cards read crisply!
  const flowerClusters: { x: number; z: number; count: number; pink: boolean }[] = [
    { x: -1.78, z: -0.45, count: 6, pink: false },
    { x: -1.18, z: -1.22, count: 5, pink: true },
    { x: 1.24, z: -1.18, count: 5, pink: false },
    { x: 1.84, z: -0.35, count: 6, pink: true },
    { x: -2.25, z: 0.72, count: 6, pink: false },
    { x: 2.28, z: 0.65, count: 5, pink: true },
    { x: -1.68, z: -2.18, count: 5, pink: false },
    { x: 1.62, z: -2.12, count: 5, pink: true },
    { x: -1.45, z: 3.45, count: 6, pink: false },
    { x: 1.38, z: 3.48, count: 6, pink: true },
    { x: -0.25, z: 3.92, count: 5, pink: false },
    { x: 0.58, z: 3.88, count: 5, pink: true },
  ]
  for (const cl of flowerClusters) {
    for (let k = 0; k < cl.count; k++) {
      const fx = cl.x + (rand() - 0.5) * 0.44
      const fz = cl.z + (rand() - 0.5) * 0.36
      if (!insideMoominOval(fx, fz, 0.93)) continue
      const fy = meadowFloorHeight(fx, fz) + 0.025
      // Tiny dark-green leaves under bloom
      for (let lf = 0; lf < 3; lf++) {
        const la = (lf / 3) * TAU + rand() * 0.6
        s.dot([fx + Math.cos(la) * 0.032, fy - 0.008, fz + Math.sin(la) * 0.032], [0, 1, 0], 0.024, 0x355c32, {
          thickness: 0.35,
          shape: 0,
        })
      }
      // Petals (purple/lavender or soft pink) + sunny golden center
      const petalCol = cl.pink
        ? (k % 2 === 0 ? 0xf2a6c4 : 0xe384ac)
        : (k % 2 === 0 ? 0xa378cc : 0x7c4fa8)
      for (let pt = 0; pt < 5; pt++) {
        const pa = (pt / 5) * TAU + k * 0.4
        s.dot([fx + Math.cos(pa) * 0.022, fy + 0.016, fz + Math.sin(pa) * 0.022], [0, 1, 0], 0.018, petalCol, {
          thickness: 0.45,
          shape: 0,
        })
      }
      s.dot([fx, fy + 0.022, fz], [0, 1, 0], 0.013, 0xffd65c, { thickness: 0.55, shape: 0, emissive: 0.15 })
    }
  }
}

function buildMuumitalo(s: KittSurface, rand: () => number) {
  s.defaultGroup = MUUMIPAPPA_GROUPS.STATIC
  const cx = 0
  const cz = HOUSE_Z
  const baseY = meadowFloorHeight(cx, cz)
  const porchFloorY = baseY + 0.22

  // 1. Stone masonry foundation drum (brown/grey river stones matching Kuva 1!)
  const foundR = 1.21
  const foundH = 0.34
  const foundStep = 0.072
  const foundRings = Math.ceil(foundH / foundStep)
  for (let r = 0; r <= foundRings; r++) {
    const y = baseY + (r / foundRings) * foundH
    const rad = foundR + (1 - r / foundRings) * 0.055
    const segs = Math.ceil((TAU * rad) / foundStep)
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const x = cx + Math.cos(a) * rad
      const z = cz + Math.sin(a) * rad
      // Keep the wide doorway threshold clean above porch floor level
      if (z > cz + 0.5 && Math.abs(x) < 0.48 && y >= porchFloorY + 0.02) continue
      const stoneVar = ((i + r * 3) % 3 === 0 ? 0.25 : 0.65) + (rand() - 0.5) * 0.18
      s.dot([x, y, z], [Math.cos(a), 0.15, Math.sin(a)], 0.060, pigment(RAMPS.stoneBase, stoneVar), {
        thickness: 0.42,
        shape: 0,
      })
    }
  }

  // 2. Tall Blue Vertical-Plank Cylindrical Tower (`y = baseY + 0.32` up to `baseY + 3.38`)
  const towerR = 1.08
  const towerY0 = baseY + 0.32
  const towerY1 = baseY + 3.38
  const towerStep = 0.070
  const towerRows = Math.ceil((towerY1 - towerY0) / towerStep)
  const plankCount = 36

  for (let r = 0; r <= towerRows; r++) {
    const v = r / towerRows
    const y = towerY0 + v * (towerY1 - towerY0)
    // Slight classic hand-drawn storybook barrel swell
    const swell = Math.sin(v * Math.PI) * 0.030
    const rad = towerR + swell
    const segs = Math.ceil((TAU * rad) / towerStep)
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const cos = Math.cos(a)
      const sin = Math.sin(a)
      const x = cx + cos * rad
      const z = cz + sin * rad

      // Leave the full-sized front doorway opening (x ∈ [-0.49, +0.49], height ~1.82 above porchFloorY) cleanly carved out!
      if (z > cz + 0.4 && Math.abs(x) < 0.485 && y >= porchFloorY + 0.02 && y <= porchFloorY + 1.85) continue

      // Vertical plank groove shading around the blue tower!
      const plankPhase = ((a / TAU) * plankCount) % 1
      const isSeam = plankPhase < 0.14 || plankPhase > 0.88
      const plankTint = 0.35 + 0.45 * Math.abs(Math.sin(Math.floor((a / TAU) * plankCount) * 2.13))
      const topShade = 0.85 - v * 0.15 // Slightly darker under the eaves
      const col = isSeam
        ? pigment(RAMPS.houseBlueDark, 0.35 + 0.2 * rand())
        : pigment(RAMPS.houseBlue, clamp(plankTint * topShade + (rand() - 0.5) * 0.1, 0.1, 0.95))

      s.dot([x, y, z], [cos, 0.05, sin], 0.056, col, { thickness: 0.24, shape: 1 })
    }
  }

  // White decorative wooden trim ring right under the roof eaves
  const eaveY = towerY1 - 0.035
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU
    s.dot(
      [cx + Math.cos(a) * (towerR + 0.048), eaveY, cz + Math.sin(a) * (towerR + 0.048)],
      [Math.cos(a), -0.2, Math.sin(a)],
      0.052,
      pigment(RAMPS.porchWhite, 0.72),
      { thickness: 0.4, shape: 1 },
    )
  }

  // 3. Tower Multi-Pane Windows (left column x2 + upper right, matching Kuva 1!)
  const addTowerWindow = (angleDeg: number, wy: number, wWidth = 0.29, wHeight = 0.42) => {
    const a = (angleDeg * Math.PI) / 180
    const nx = Math.sin(a)
    const nz = Math.cos(a)
    const tx = Math.cos(a)
    const tz = -Math.sin(a)
    const dist = towerR + 0.048
    const wx = cx + nx * dist
    const wz = cz + nz * dist
    const n: Vec3 = [nx, 0, nz]

    // Dark window frame & warm glowing amber glass panes
    for (let j = -3; j <= 3; j++) {
      for (let i = -2; i <= 2; i++) {
        const u = i / 2
        const v = j / 3
        const px = wx + tx * u * (wWidth * 0.5)
        const py = wy + v * (wHeight * 0.5)
        const pz = wz + tz * u * (wWidth * 0.5)
        const isFrame = Math.abs(i) === 2 || Math.abs(j) === 3 || i === 0 || j === 0
        const col = isFrame ? pigment(RAMPS.windowFrame, 0.55) : pigment(RAMPS.windowWarm, 0.55 + 0.35 * (1 - Math.abs(v)))
        s.dot([px, py, pz], n, 0.042, col, {
          thickness: 0.22,
          shape: 1,
          emissive: isFrame ? 0 : 0.72,
          group: isFrame ? MUUMIPAPPA_GROUPS.STATIC : MUUMIPAPPA_GROUPS.LANTERN_GLOW,
        })
      }
    }
    // White windowsill
    for (let i = -3; i <= 3; i++) {
      const u = i / 3
      s.dot(
        [wx + tx * u * (wWidth * 0.62) + nx * 0.030, wy - wHeight * 0.54, wz + tz * u * (wWidth * 0.62) + nz * 0.030],
        [nx, 0.5, nz],
        0.040,
        0xf2f6fa,
        { thickness: 0.45, shape: 1 },
      )
    }
  }
  // Tower windows positioned cleanly above/beside the enlarged porch roof so all stay 100% unobstructed!
  addTowerWindow(-60, towerY0 + 1.66)
  addTowerWindow(-34, towerY0 + 2.66)
  addTowerWindow(28, towerY0 + 2.64)

  // Iconic wooden ladder climbing up the left-front of the blue tower (Kuva 1!), clear of the wider porch roof
  const ladAng = (-50 * Math.PI) / 180
  const ladR = towerR + 0.095
  const lx = cx + Math.sin(ladAng) * ladR
  const lz = cz + Math.cos(ladAng) * ladR
  const ltx = Math.cos(ladAng)
  const ltz = -Math.sin(ladAng)
  for (const side of [-0.088, 0.088]) {
    s.rod(
      [lx + ltx * side, towerY0 + 0.74, lz + ltz * side],
      [lx + ltx * side, towerY1 + 0.03, lz + ltz * side],
      0.021,
      0x4e3524,
      { step: 0.05, shape: 1 },
    )
  }
  for (let ry = towerY0 + 0.88; ry <= towerY1 - 0.08; ry += 0.18) {
    s.rod(
      [lx - ltx * 0.088, ry, lz - ltz * 0.088],
      [lx + ltx * 0.088, ry, lz + ltz * 0.088],
      0.016,
      0x6b4b34,
      { step: 0.042, shape: 1 },
    )
  }

  // 4. Right-Side Protruding Bay Window Box with its own little red pitched roof (Kuva 1!)
  const bayX = cx + 1.04
  const bayY = towerY0 + 1.46
  const bayZ = cz + 0.50
  s.block([bayX, bayY, bayZ], [0.50, 0.46, 0.45], RAMPS.houseBlueDark, { step: 0.06, yaw: -0.45, shape: 1, skipBottom: false })
  // Glowing front panes on the bay window
  for (let i = -2; i <= 2; i++) {
    s.dot(
      [bayX + i * 0.074, bayY + 0.02, bayZ + 0.24],
      [0.38, 0, 0.92],
      0.042,
      i === 0 ? 0x3b312a : 0xffdf88,
      { thickness: 0.25, shape: 1, emissive: i === 0 ? 0 : 0.72, group: i === 0 ? MUUMIPAPPA_GROUPS.STATIC : MUUMIPAPPA_GROUPS.LANTERN_GLOW },
    )
  }
  // Sloped red-tile bay window mini-roof
  for (let layer = 0; layer < 4; layer++) {
    const f = layer / 3
    s.block(
      [bayX - f * 0.05, bayY + 0.27 + f * 0.17, bayZ - f * 0.06],
      [0.60 * (1 - f * 0.35), 0.065, 0.54 * (1 - f * 0.35)],
      RAMPS.roofRed,
      { step: 0.058, yaw: -0.45, shape: 1 },
    )
  }

  // 5. Scalloped Red-Tile Conical Roof (`y = towerY1 - 0.07` up to `towerY1 + 1.97`)
  const roofY0 = towerY1 - 0.07
  const roofH = 2.04
  const roofBaseR = 1.42
  const roofStep = 0.068
  const roofRows = Math.ceil(roofH / roofStep)

  for (let r = 0; r <= roofRows; r++) {
    const v = r / roofRows
    const y = roofY0 + v * roofH
    // Slight graceful bell-cone flair near the eaves matching Kuva 1
    const rad = Math.max(0.04, roofBaseR * Math.pow(1 - v, 0.92) + (1 - v) * (1 - v) * 0.06)
    const segs = Math.max(6, Math.ceil((TAU * rad) / roofStep))
    const slopeTilt = 0.62
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const cos = Math.cos(a)
      const sin = Math.sin(a)
      // Scalloped shingle wave pattern!
      const scallopWave = Math.sin(a * 16 + (r % 2) * Math.PI) * 0.5 + 0.5
      const rowBand = (r % 2) * 0.22
      const tileShade = clamp(0.32 + scallopWave * 0.45 + rowBand + (rand() - 0.5) * 0.14, 0.08, 0.96)
      const isDarkEdge = scallopWave < 0.18
      const col = isDarkEdge ? pigment(RAMPS.roofRedDark, 0.42) : pigment(RAMPS.roofRed, tileShade)

      // Scalloped lower eave edge dips slightly downward
      const eaveScallop = r === 0 ? -scallopWave * 0.055 : 0
      s.dot([cx + cos * rad, y + eaveScallop, cz + sin * rad], [cos * slopeTilt, 0.78, sin * slopeTilt], 0.060, col, {
        thickness: 0.28,
        shape: 0, // Rounded scalloped terracotta tiles!
      })
    }
  }

  // Small triangular attic dormer window on the left-front roof slope (Kuva 1!)
  const dormX = cx - 0.66
  const dormY = roofY0 + 0.80
  const dormZ = cz + 0.61
  s.block([dormX, dormY, dormZ], [0.27, 0.28, 0.31], RAMPS.porchWhite, { step: 0.05, yaw: 0.45, shape: 1 })
  s.dot([dormX - 0.05, dormY, dormZ + 0.165], [-0.45, 0.0, 0.89], 0.066, 0xffe296, {
    thickness: 0.25,
    shape: 1,
    emissive: 0.68,
    group: MUUMIPAPPA_GROUPS.LANTERN_GLOW,
  })
  s.block([dormX, dormY + 0.19, dormZ - 0.025], [0.34, 0.11, 0.36], RAMPS.roofRed, { step: 0.05, yaw: 0.45, shape: 1 })

  // 6. Iconic White Finial Orb & Spire crowning the peak (`y = roofY0 + roofH` .. `+ 0.80`)
  const peakY = roofY0 + roofH
  s.oval([cx, peakY + 0.13, cz], [0.145, 0.135, 0.145], pigment(RAMPS.finialWhite, 0.82), { step: 0.042, shape: 0 })
  s.tube(
    (t) => [cx, peakY + 0.24 + t * 0.56, cz],
    (t) => 0.115 * (1 - t * 0.82) * (t < 0.25 ? 0.7 + t * 1.2 : 1.0),
    (t) => pigment(RAMPS.finialWhite, 0.55 + t * 0.4),
    { step: 0.038, shape: 0 },
  )

  // 7. Brick Chimney on the right roof slope + pale cap + dark weathervane star (Kuva 1!)
  const chimX = cx + 0.52
  const chimZ = cz + 0.10
  const chimY0 = roofY0 + 1.06
  const chimY1 = roofY0 + 2.14
  s.block([chimX, (chimY0 + chimY1) * 0.5, chimZ], [0.27, chimY1 - chimY0, 0.27], RAMPS.chimneyBrick, { step: 0.055, shape: 1 })
  // Pale chimney top cap & little weathervane
  s.oval([chimX, chimY1 + 0.10, chimZ], [0.11, 0.15, 0.11], 0xd8e8f2, { step: 0.042, shape: 0 })
  for (let sp = 0; sp < 6; sp++) {
    const sa = (sp / 6) * TAU
    s.rod(
      [chimX, chimY1 + 0.30, chimZ],
      [chimX + Math.cos(sa) * 0.15, chimY1 + 0.30 + Math.sin(sa) * 0.125, chimZ + Math.sin(sa) * 0.05],
      0.018,
      0x26242c,
      { step: 0.036, shape: 0 },
    )
  }

  // 8. Enlarged Front Veranda Terrace (`z = -2.36 .. -1.64`, width `2.08`) with generous full-height doorway (`0.98 x 1.82`),
  //    stone plinth, wide wooden steps (`width 1.14`), tall white columns (`porchFloorY + 1.92`), balustrades & pitched red roof!
  const porchZ = -2.00

  // Rear landing stone foundation & wooden porch deck across full width (`z = -2.36 .. -1.98`)
  s.block([cx, baseY + 0.10, -2.17], [2.10, 0.24, 0.42], RAMPS.stoneBase, { step: 0.064, shape: 0 })
  s.block([cx, porchFloorY + 0.02, -2.17], [2.08, 0.06, 0.40], RAMPS.barkBrown, { step: 0.058, shape: 1 })

  // Left & right forward terrace veranda wings (`|x| ∈ [0.55, 1.04]`, `z = -1.98 .. -1.64`) flanking the wide central steps!
  for (const side of [-1, 1] as const) {
    s.block([side * 0.795, baseY + 0.10, -1.81], [0.52, 0.24, 0.38], RAMPS.stoneBase, { step: 0.060, shape: 0 })
    s.block([side * 0.795, porchFloorY + 0.02, -1.81], [0.50, 0.06, 0.36], RAMPS.barkBrown, { step: 0.054, shape: 1 })
  }

  // 3 Wide Wooden Porch Steps (`width = 1.14`) descending cleanly between the veranda wings right behind Muumipappa!
  for (let st = 0; st < 3; st++) {
    const sy = porchFloorY - 0.05 - st * 0.105
    const sz = -1.95 + st * 0.10
    s.block([cx, sy, sz], [1.14, 0.08, 0.115], RAMPS.barkBrown, { step: 0.048, shape: 1 })
  }

  // Deep cozy dimly-lit cottage interior hallway recess behind the full-sized front doorway (`width ~0.98`, `height ~1.82`)
  s.panel(
    [-0.50, porchFloorY + 0.04, -2.36],
    [0.50, porchFloorY + 0.04, -2.36],
    [0.50, porchFloorY + 1.86, -2.36],
    [-0.50, porchFloorY + 1.86, -2.36],
    [0, 0, 1],
    [0x241914, 0x4a3424],
    { step: 0.054, shape: 1 },
  )
  // Cozy warm interior cottage floor & subtle staircase/hallway light glow visible through the open front door!
  s.panel(
    [-0.49, porchFloorY + 0.05, -2.14],
    [0.49, porchFloorY + 0.05, -2.14],
    [0.49, porchFloorY + 0.05, -2.36],
    [-0.49, porchFloorY + 0.05, -2.36],
    [0, 1, 0],
    [0x543824, 0x825a3c],
    { step: 0.052, shape: 1 },
  )
  s.oval([0, porchFloorY + 1.56, -2.30], [0.14, 0.11, 0.12], 0xffe296, {
    step: 0.045,
    shape: 0,
    emissive: 0.85,
    group: MUUMIPAPPA_GROUPS.LANTERN_GLOW,
  })
  // Interior vestibule side walls & soffit ceiling so the open doorway shows real cozy cottage depth
  s.panel(
    [-0.49, porchFloorY + 0.04, -2.16],
    [-0.49, porchFloorY + 0.04, -2.36],
    [-0.49, porchFloorY + 1.86, -2.36],
    [-0.49, porchFloorY + 1.86, -2.16],
    [1, 0, 0],
    [0x1e1512, 0x3b2a1e],
    { step: 0.056, shape: 1 },
  )
  s.panel(
    [0.49, porchFloorY + 0.04, -2.36],
    [0.49, porchFloorY + 0.04, -2.16],
    [0.49, porchFloorY + 1.86, -2.16],
    [0.49, porchFloorY + 1.86, -2.36],
    [-1, 0, 0],
    [0x1e1512, 0x3b2a1e],
    { step: 0.056, shape: 1 },
  )
  s.panel(
    [-0.49, porchFloorY + 1.85, -2.36],
    [0.49, porchFloorY + 1.85, -2.36],
    [0.49, porchFloorY + 1.85, -2.16],
    [-0.49, porchFloorY + 1.85, -2.16],
    [0, -1, 0],
    [0x16100e, 0x2c1f18],
    { step: 0.056, shape: 1 },
  )

  // Crisp white doorway frame jambs & lintel (`opening x ∈ [-0.49, +0.49]`, `height ~1.82` above `porchFloorY`)
  s.block([-0.525, porchFloorY + 0.95, -2.16], [0.075, 1.84, 0.09], RAMPS.porchWhite, { step: 0.046, shape: 1 })
  s.block([0.525, porchFloorY + 0.95, -2.16], [0.075, 1.84, 0.09], RAMPS.porchWhite, { step: 0.046, shape: 1 })
  s.block([0.0, porchFloorY + 1.88, -2.16], [1.14, 0.09, 0.09], RAMPS.porchWhite, { step: 0.046, shape: 1 })

  // Tall white veranda porch columns (4 front posts + 2 back corner posts rising to `porchFloorY + 1.92`)
  const colPositions: [number, number][] = [
    [-1.02, -1.66],
    [-0.56, -1.66],
    [0.56, -1.66],
    [1.02, -1.66],
    [-1.02, -2.32],
    [1.02, -2.32],
  ]
  for (const [px, pz] of colPositions) {
    s.rod([px, porchFloorY + 0.04, pz], [px, porchFloorY + 1.92, pz], 0.044, 0xf2f6fa, { step: 0.052, shape: 1 })
  }
  // White upper porch fascia beam + left & right side beams at `porchFloorY + 1.92`
  s.block([cx, porchFloorY + 1.92, -1.66], [2.12, 0.105, 0.09], RAMPS.porchWhite, { step: 0.052, shape: 1 })
  s.block([-1.02, porchFloorY + 1.92, porchZ], [0.09, 0.105, 0.72], RAMPS.porchWhite, { step: 0.052, shape: 1 })
  s.block([1.02, porchFloorY + 1.92, porchZ], [0.09, 0.105, 0.72], RAMPS.porchWhite, { step: 0.052, shape: 1 })

  // White veranda balustrade railings on the left & right wings (`|x| > 0.56`), leaving the wide central entrance open!
  for (const side of [-1, 1] as const) {
    const x0 = side * 0.58
    const x1 = side * 1.00
    s.rod([x0, porchFloorY + 0.52, -1.66], [x1, porchFloorY + 0.52, -1.66], 0.028, 0xf2f6fa, { step: 0.044, shape: 1 })
    s.rod([x0, porchFloorY + 0.14, -1.66], [x1, porchFloorY + 0.14, -1.66], 0.025, 0xdce4ec, { step: 0.044, shape: 1 })
    for (let b = 0; b < 4; b++) {
      const bx = x0 + ((x1 - x0) * (b + 0.5)) / 4
      s.rod([bx, porchFloorY + 0.12, -1.66], [bx, porchFloorY + 0.52, -1.66], 0.018, 0xedf2f7, { step: 0.044, shape: 1 })
    }
    // Side wing railings + balusters
    s.rod([side * 1.02, porchFloorY + 0.52, -2.30], [side * 1.02, porchFloorY + 0.52, -1.66], 0.028, 0xf2f6fa, { step: 0.044, shape: 1 })
    s.rod([side * 1.02, porchFloorY + 0.14, -2.30], [side * 1.02, porchFloorY + 0.14, -1.66], 0.025, 0xdce4ec, { step: 0.044, shape: 1 })
    for (let sb = 0; sb < 5; sb++) {
      const bz = -2.26 + ((sb + 0.5) / 5) * 0.56
      s.rod([side * 1.02, porchFloorY + 0.12, bz], [side * 1.02, porchFloorY + 0.52, bz], 0.018, 0xedf2f7, { step: 0.044, shape: 1 })
    }
  }

  // Pitched Red-Shingle Porch Roof crowning the taller porch (`porchFloorY + 1.92` up to `porchFloorY + 2.52`)
  for (let layer = 0; layer < 10; layer++) {
    const f = layer / 9
    const w = 2.28 * (1 - f * 0.76)
    const d = 0.90 * (1 - f * 0.44)
    s.block(
      [cx, porchFloorY + 1.95 + f * 0.57, porchZ - f * 0.16],
      [w, 0.082, d],
      RAMPS.roofRed,
      { step: 0.064, shape: 0 },
    )
  }

  // 9. ARTICULATED HINGED WOODEN FRONT DOOR (`DOOR` group — full-sized `0.94 x 1.76`, swings wide open during intro!)
  s.defaultGroup = MUUMIPAPPA_GROUPS.DOOR
  const doorBottomY = porchFloorY + 0.05
  const doorTopY = porchFloorY + 1.81
  const doorZ = -2.16
  s.block([0, (doorBottomY + doorTopY) * 0.5, doorZ], [0.94, doorTopY - doorBottomY, 0.064], RAMPS.doorWood, {
    step: 0.048,
    shape: 1,
    group: MUUMIPAPPA_GROUPS.DOOR,
  })
  // Warm multi-pane glowing window on the upper half of the full-sized door (Kuva 1!)
  for (let wy = -2; wy <= 2; wy++) {
    for (let wx = -2; wx <= 2; wx++) {
      const isMullion = wx === 0 || wy === 0
      s.dot(
        [wx * 0.072, doorBottomY + 1.24 + wy * 0.082, doorZ + 0.038],
        [0, 0, 1],
        0.042,
        isMullion ? 0x384452 : 0xffdc88,
        {
          thickness: 0.25,
          shape: 1,
          emissive: isMullion ? 0 : 0.55,
          group: MUUMIPAPPA_GROUPS.DOOR,
        },
      )
    }
  }
  // Subtle recessed wooden lower door panel border
  for (const sx of [-0.28, 0.28]) {
    s.rod([sx, doorBottomY + 0.18, doorZ + 0.036], [sx, doorBottomY + 0.72, doorZ + 0.036], 0.018, 0x3b4858, {
      step: 0.045,
      shape: 1,
      group: MUUMIPAPPA_GROUPS.DOOR,
    })
  }
  // Polished brass doorknob on right side (opposite left jamb hinge at x = -0.47)
  s.dot([0.36, doorBottomY + 0.82, doorZ + 0.044], [0, 0, 1], 0.034, 0xf2c652, {
    thickness: 0.65,
    shape: 0,
    emissive: 0.2,
    group: MUUMIPAPPA_GROUPS.DOOR,
  })
  s.defaultGroup = MUUMIPAPPA_GROUPS.STATIC
}

function buildValleyTreesPropsAndLanterns(s: KittSurface, rand: () => number) {
  s.defaultGroup = MUUMIPAPPA_GROUPS.STATIC

  // 1. Flanking Nordic Spruce / Pine Trees (leaving player card zone completely open!)
  for (const tree of PINE_TREES) {
    const ty = meadowFloorHeight(tree.x, tree.z)
    // Sturdy brown trunk
    s.tube(
      (t) => [tree.x, ty + t * (tree.height * 0.48), tree.z],
      (t) => 0.085 * (1 - t * 0.4),
      () => pigment(RAMPS.barkBrown, 0.4 + 0.35 * rand()),
      { step: 0.055, shape: 0 },
    )
    // 5 stacked drooping pine-bough tiers
    const tiers = 5
    for (let k = 0; k < tiers; k++) {
      const f = k / (tiers - 1)
      const tierY0 = ty + tree.height * (0.20 + f * 0.58)
      const tierH = tree.height * (0.34 - f * 0.10)
      const tierR = tree.radius * (1 - f * 0.66)
      const rows = 5
      for (let r = 0; r <= rows; r++) {
        const rv = r / rows
        const y = tierY0 + rv * tierH
        const rad = Math.max(0.04, tierR * (1 - rv * 0.88))
        const segs = Math.max(6, Math.ceil((TAU * rad) / 0.115))
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * TAU + k * 0.5 + tree.seedOffset
          const jagged = 0.86 + 0.24 * Math.sin(a * 5 + r)
          const px = tree.x + Math.cos(a) * rad * jagged
          const pz = tree.z + Math.sin(a) * rad * jagged
          const isSnowTip = rv > 0.68 && rand() > 0.62
          const col = isSnowTip
            ? pigment(RAMPS.snowPatch, 0.72 + 0.22 * rand())
            : pigment(rv > 0.45 ? RAMPS.pineLight : RAMPS.pineDark, 0.35 + 0.55 * rv + (rand() - 0.5) * 0.16)
          s.dot([px, y, pz], [Math.cos(a) * 0.65, 0.75, Math.sin(a) * 0.65], 0.085 - f * 0.012, col, {
            thickness: 0.45,
            shape: 0,
          })
        }
      }
    }
  }

  // 2. Iconic Garden Birch / Apple Tree right beside Muumitalo (matching Kuva 1!)
  const bx = GARDEN_BIRCH_POS[0]
  const bz = GARDEN_BIRCH_POS[2]
  const by = meadowFloorHeight(bx, bz)
  s.tube(
    (t) => [bx + Math.sin(t * 1.4) * 0.06, by + t * 1.05, bz],
    (t) => 0.072 * (1 - t * 0.45),
    () => pigment(RAMPS.barkBrown, 0.52 + 0.25 * rand()),
    { step: 0.048, shape: 0 },
  )
  // Forked slender branches + airy sunlit green leaf tufts
  const branchTips: Vec3[] = [
    [bx - 0.34, by + 1.38, bz + 0.12],
    [bx + 0.36, by + 1.46, bz + 0.06],
    [bx + 0.04, by + 1.72, bz - 0.06],
    [bx - 0.22, by + 1.62, bz - 0.18],
    [bx + 0.26, by + 1.24, bz + 0.22],
  ]
  for (const tip of branchTips) {
    s.rod([bx + 0.02, by + 0.88, bz], tip, 0.024, 0x5c3e2a, { step: 0.048, shape: 0 })
    for (let lf = 0; lf < 16; lf++) {
      const la = rand() * TAU
      const lr = 0.06 + rand() * 0.22
      const ly = (rand() - 0.35) * 0.24
      s.dot(
        [tip[0] + Math.cos(la) * lr, tip[1] + ly, tip[2] + Math.sin(la) * lr],
        [Math.cos(la) * 0.4, 0.9, Math.sin(la) * 0.4],
        0.065 + rand() * 0.028,
        pigment(RAMPS.birchLeaf, 0.32 + 0.58 * rand()),
        { thickness: 0.48, shape: 0 },
      )
    }
  }

  // 3. Smooth Mossy Boulders scattered around the grassy hill & flanks (Kuva 1!)
  const rocks: { x: number; z: number; rx: number; ry: number; rz: number }[] = [
    { x: -1.42, z: -2.08, rx: 0.26, ry: 0.16, rz: 0.22 },
    { x: -2.18, z: -1.05, rx: 0.24, ry: 0.14, rz: 0.20 },
    { x: 1.56, z: -1.96, rx: 0.22, ry: 0.14, rz: 0.18 },
    { x: 2.15, z: -0.95, rx: 0.28, ry: 0.16, rz: 0.22 },
    { x: -1.85, z: 0.48, rx: 0.20, ry: 0.11, rz: 0.16 },
    { x: 1.88, z: 0.52, rx: 0.22, ry: 0.12, rz: 0.18 },
  ]
  for (const rk of rocks) {
    const ry = meadowFloorHeight(rk.x, rk.z) + rk.ry * 0.38
    s.oval([rk.x, ry, rk.z], [rk.rx, rk.ry, rk.rz], pigment(RAMPS.mossRock, 0.62), { step: 0.048, shape: 0 })
    // Moss cap on top of boulder
    s.oval([rk.x, ry + rk.ry * 0.58, rk.z], [rk.rx * 0.68, rk.ry * 0.32, rk.rz * 0.65], pigment(RAMPS.mossTop, 0.58), {
      step: 0.045,
      shape: 0,
    })
  }

  // 4. Two Cozy Warm Outdoor Garden Lantern Posts flanking the garden path!
  for (const lpos of GARDEN_LANTERN_POSITIONS) {
    const lx = lpos[0]
    const ly = lpos[1]
    const lz = lpos[2]
    const fy = meadowFloorHeight(lx, lz)

    // Stone base pedestal & wrought-iron post
    s.oval([lx, fy + 0.06, lz], [0.13, 0.08, 0.13], pigment(RAMPS.mossRock, 0.52), { step: 0.042, shape: 0 })
    s.rod([lx, fy + 0.08, lz], [lx, ly - 0.12, lz], 0.032, 0x262b33, { step: 0.045, shape: 0 })
    // Lantern base plate & peaked iron cap
    s.block([lx, ly - 0.12, lz], [0.22, 0.04, 0.22], RAMPS.lanternIron, { step: 0.04, shape: 1 })
    s.block([lx, ly + 0.14, lz], [0.26, 0.05, 0.26], RAMPS.lanternIron, { step: 0.04, shape: 1 })
    s.oval([lx, ly + 0.21, lz], [0.09, 0.07, 0.09], 0x2a3038, { step: 0.035, shape: 0 })

    // Warm golden glowing glass panes (`LANTERN_GLOW` group reacts to `uSideLight`!)
    s.block([lx, ly + 0.01, lz], [0.15, 0.22, 0.15], RAMPS.lanternGlow, {
      step: 0.04,
      shape: 1,
      emissive: 1.35,
      group: MUUMIPAPPA_GROUPS.LANTERN_GLOW,
    })
  }
}

function buildMuumipappaBoss(s: KittSurface, rand: () => number) {
  // === 1. BODY (Plump pale-white/lavender pear-shaped Moomin torso + curved tail with tuft) ===
  s.defaultGroup = MUUMIPAPPA_GROUPS.BODY
  const bodyStep = 0.034
  const bodyY0 = 0.24
  const bodyY1 = 1.14
  const bodyRows = Math.ceil((bodyY1 - bodyY0) / bodyStep)

  for (let r = 0; r <= bodyRows; r++) {
    const v = r / bodyRows
    const y = bodyY0 + v * (bodyY1 - bodyY0)
    // Iconic pear-shaped plump Moomin silhouette: wide cuddly belly tapering cleanly to shoulders
    const pearProfile = Math.sin(Math.pow(v, 0.72) * Math.PI)
    const rx = 0.14 + 0.31 * pearProfile + (1 - v) * 0.06
    const rz = 0.14 + 0.28 * pearProfile + (1 - v) * 0.05
    const segs = Math.max(12, Math.ceil((TAU * Math.max(rx, rz)) / bodyStep))
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const cos = Math.cos(a)
      const sin = Math.sin(a)
      // Slight belly forward bulge
      const bellyFwd = sin > 0 ? Math.sin(v * Math.PI) * 0.055 * sin : 0
      const px = cos * rx
      const pz = sin * rz + bellyFwd
      const shade = clamp(0.55 + 0.32 * Math.max(0, sin) + 0.12 * v + (rand() - 0.5) * 0.05, 0.2, 0.98)
      const col = pigment(sin > -0.2 ? RAMPS.moominFur : RAMPS.moominShade, shade)
      s.dot([px, y, pz], [cos / rx, (v - 0.45) * 0.65, sin / rz], 0.032, col, {
        thickness: 0.44,
        shape: 0,
        group: MUUMIPAPPA_GROUPS.BODY,
      })
    }
  }
  // Smooth cap on bottom of pelvis
  s.oval([0, 0.28, 0.0], [0.32, 0.12, 0.28], pigment(RAMPS.moominShade, 0.52), {
    step: 0.036,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.BODY,
  })

  // Iconic curved Moomin tail + dark fluffy tuft at the rear!
  s.tube(
    (t) => [0, 0.38 - Math.sin(t * Math.PI) * 0.08 + t * 0.12, -0.34 - t * 0.36],
    (t) => 0.048 * (1 - t * 0.38),
    (t) => pigment(RAMPS.moominShade, 0.52 + t * 0.32),
    { step: 0.026, shape: 0, group: MUUMIPAPPA_GROUPS.BODY },
  )
  s.oval([0, 0.50, -0.74], [0.075, 0.065, 0.095], pigment(RAMPS.hatBlack, 0.58), {
    step: 0.026,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.BODY,
  })

  // === 2. STUBBY PLUMP WALKING LEGS (`LEG_R`, `LEG_L`) ===
  for (const [grp, side] of [
    [MUUMIPAPPA_GROUPS.LEG_R, -1],
    [MUUMIPAPPA_GROUPS.LEG_L, 1],
  ] as const) {
    const lx = side * 0.19
    // Plump leg column
    s.tube(
      (t) => [lx, 0.06 + t * 0.30, 0.02],
      (t) => 0.115 + t * 0.022,
      (t) => pigment(RAMPS.moominFur, 0.48 + t * 0.32),
      { step: 0.03, shape: 0, group: grp },
    )
    // Rounded Moomin foot resting flush at y = 0
    s.oval([lx, 0.07, 0.09], [0.12, 0.07, 0.17], pigment(RAMPS.moominFur, 0.68), {
      step: 0.03,
      shape: 0,
      group: grp,
    })
  }

  // === 3. HEAD (Dome cranium, BIG round hippo-like snout, ears, stern eyes & eyebrows, smoking pipe!) ===
  s.defaultGroup = MUUMIPAPPA_GROUPS.HEAD
  // Smooth cranium dome
  s.oval([0, 1.24, 0.02], [0.30, 0.27, 0.28], pigment(RAMPS.moominFur, 0.78), {
    step: 0.03,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.HEAD,
  })
  // Iconic BIG plump round hippo-like Moomin snout projecting boldly forward (+Z)!
  s.oval([0, 1.15, 0.30], [0.31, 0.23, 0.30], pigment(RAMPS.moominFur, 0.88), {
    step: 0.028,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.HEAD,
  })
  // Smooth cheek bridge connecting snout & neck
  s.oval([0, 1.12, 0.14], [0.32, 0.20, 0.22], pigment(RAMPS.moominFur, 0.76), {
    step: 0.032,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.HEAD,
  })

  // Cute small pointed Moomin ears peeking under the top hat brim
  for (const side of [-1, 1] as const) {
    s.oval([side * 0.22, 1.43, -0.02], [0.055, 0.105, 0.048], pigment(RAMPS.moominFur, 0.72), {
      step: 0.024,
      shape: 0,
      group: MUUMIPAPPA_GROUPS.HEAD,
    })
  }

  // Large crisp white oval EYES with dark outlines & bold staring black pupils (Kuva 2!)
  for (const side of [-1, 1] as const) {
    const ex = side * 0.115
    const ey = 1.355
    const ez = 0.265
    // Dark outline rim behind white sclera
    s.oval([ex, ey, ez - 0.008], [0.068, 0.082, 0.036], 0x1a1822, {
      step: 0.018,
      shape: 0,
      group: MUUMIPAPPA_GROUPS.HEAD,
    })
    // Bright white eye sclera
    s.oval([ex, ey, ez + 0.006], [0.056, 0.068, 0.032], 0xfcfdff, {
      step: 0.017,
      shape: 0,
      emissive: 0.22,
      group: MUUMIPAPPA_GROUPS.HEAD,
    })
    // Bold round black pupil looking straight forward
    s.oval([ex * 0.94, ey - 0.004, ez + 0.034], [0.028, 0.034, 0.018], 0x0b0b10, {
      step: 0.014,
      shape: 0,
      group: MUUMIPAPPA_GROUPS.HEAD,
    })
    // Stern V-angled protective eyebrow right above each eye (iconic Kuva 2 expression!)
    s.rod(
      [side * 0.175, ey + 0.095, ez + 0.018],
      [side * 0.055, ey + 0.062, ez + 0.036],
      0.016,
      0x1a1824,
      { step: 0.014, shape: 0, group: MUUMIPAPPA_GROUPS.HEAD },
    )
  }

  // Subtle snout crease & mouth curve
  s.rod([-0.06, 1.26, 0.34], [0.06, 1.26, 0.34], 0.010, 0x6f7594, {
    step: 0.014,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.HEAD,
  })
  // Curved mahogany SMOKING PIPE held on the right side of his mouth (matching Kuva 2!)
  s.tube(
    (t) => [
      -0.19 - t * 0.15,
      1.09 - Math.sin(t * Math.PI) * 0.045 + t * 0.04,
      0.32 + t * 0.12,
    ],
    (t) => 0.016 + t * 0.008,
    () => 0x261410,
    { step: 0.014, shape: 0, group: MUUMIPAPPA_GROUPS.HEAD },
  )
  // Polished mahogany pipe bowl
  s.tube(
    (t) => [-0.34, 1.11 + t * 0.11, 0.44],
    (t) => 0.034 + Math.sin(t * Math.PI) * 0.018,
    (t) => pigment(RAMPS.pipeWood, 0.38 + t * 0.42),
    { step: 0.015, shape: 0, group: MUUMIPAPPA_GROUPS.HEAD },
  )
  // Glowing warm ember inside top of pipe bowl
  s.dot([-0.34, 1.225, 0.44], [0, 1, 0], 0.030, pigment(RAMPS.pipeEmber, 0.82), {
    thickness: 0.45,
    shape: 0,
    emissive: 1.35,
    group: MUUMIPAPPA_GROUPS.HEAD,
  })

  // === 4. TALL GLOSSY BLACK TOP HAT WITH CRIMSON-RED BAND (`HAT` group — pops off on death!) ===
  s.defaultGroup = MUUMIPAPPA_GROUPS.HAT
  const hatBaseY = 1.44
  // Wide circular black brim
  const brimStep = 0.028
  for (let ri = 2; ri <= 10; ri++) {
    const rad = 0.18 + (ri / 10) * 0.25
    const segs = Math.max(14, Math.ceil((TAU * rad) / brimStep))
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const curl = ri >= 8 ? (ri - 7) * 0.008 : 0
      const col = pigment(RAMPS.hatBlack, 0.35 + 0.35 * (Math.cos(a - 0.6) * 0.5 + 0.5))
      s.dot([Math.cos(a) * rad, hatBaseY + curl, 0.02 + Math.sin(a) * rad], [0, 1, 0], 0.028, col, {
        thickness: 0.38,
        shape: 0,
        group: MUUMIPAPPA_GROUPS.HAT,
      })
    }
  }
  // Tall slightly-flared cylindrical black crown + BOLD CRIMSON-RED HATBAND (Kuva 2!)
  const crownH = 0.54
  const crownRows = Math.ceil(crownH / 0.028)
  for (let r = 0; r <= crownRows; r++) {
    const v = r / crownRows
    const y = hatBaseY + 0.015 + v * crownH
    const isBand = v >= 0.02 && v <= 0.22
    const rad = 0.255 + v * 0.042 + (isBand ? 0.008 : 0)
    const segs = Math.ceil((TAU * rad) / 0.028)
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const gloss = Math.pow(Math.max(0, Math.cos(a - 0.8)), 3)
      const col = isBand
        ? pigment(RAMPS.hatCrimson, 0.45 + 0.48 * gloss)
        : pigment(RAMPS.hatBlack, 0.25 + 0.68 * gloss)
      s.dot([Math.cos(a) * rad, y, 0.02 + Math.sin(a) * rad], [Math.cos(a), 0.08, Math.sin(a)], 0.027, col, {
        thickness: 0.35,
        shape: 0,
        group: MUUMIPAPPA_GROUPS.HAT,
      })
    }
  }
  // Top flat crown lid
  for (let ri = 0; ri <= 6; ri++) {
    const rad = (ri / 6) * 0.295
    const segs = Math.max(1, Math.ceil((TAU * rad) / 0.03))
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      s.dot([Math.cos(a) * rad, hatBaseY + crownH + 0.015, 0.02 + Math.sin(a) * rad], [0, 1, 0], 0.028, 0x171822, {
        thickness: 0.32,
        shape: 0,
        group: MUUMIPAPPA_GROUPS.HAT,
      })
    }
  }

  // === 5. PLUMP ARTICULATED ARMS (`ARM_R`, `ARM_L`) ===
  // Right arm (character's right = -X) reaching forward to grip shotgun stock/trigger
  s.tube(
    (t) => lerpVec([-0.34, 0.94, 0.04], [-0.25, 0.78, 0.34], t),
    (t) => 0.105 * (1 - t * 0.22),
    (t) => pigment(RAMPS.moominFur, 0.62 + t * 0.25),
    { step: 0.026, shape: 0, group: MUUMIPAPPA_GROUPS.ARM_R },
  )
  s.oval([-0.24, 0.77, 0.36], [0.082, 0.072, 0.088], pigment(RAMPS.moominFur, 0.82), {
    step: 0.024,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.ARM_R,
  })

  // Left arm (character's left = +X) reaching forward/inward to cradle the blunderbuss barrel
  s.tube(
    (t) => lerpVec([0.34, 0.94, 0.04], [0.04, 0.79, 0.56], t),
    (t) => 0.105 * (1 - t * 0.22),
    (t) => pigment(RAMPS.moominFur, 0.62 + t * 0.25),
    { step: 0.026, shape: 0, group: MUUMIPAPPA_GROUPS.ARM_L },
  )
  s.oval([0.02, 0.79, 0.58], [0.082, 0.072, 0.088], pigment(RAMPS.moominFur, 0.84), {
    step: 0.024,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.ARM_L,
  })

  // === 6. FLARED-MUZZLE DARK-IRON BLUNDERBUSS SHOTGUN (`GUN` group — matching Kuva 2!) ===
  // Built pointing forward along +Z from GUN pivot [-0.22, 0.82, 0.22]
  s.defaultGroup = MUUMIPAPPA_GROUPS.GUN
  const gx = MUUMIPAPPA_PIVOTS.GUN[0]
  const gy = MUUMIPAPPA_PIVOTS.GUN[1]
  const gz = MUUMIPAPPA_PIVOTS.GUN[2]

  // Curved wooden pistol-grip stock behind receiver
  s.tube(
    (t) => [gx, gy - 0.02 - t * 0.10, gz - t * 0.24],
    (t) => 0.046 + t * 0.016,
    (t) => pigment(RAMPS.gunStock, 0.42 + t * 0.35),
    { step: 0.02, shape: 0, group: MUUMIPAPPA_GROUPS.GUN },
  )
  // Grey steel receiver body + curved trigger guard + cocked iron hammer (exact Kuva 2 details!)
  s.block([gx, gy + 0.01, gz + 0.08], [0.09, 0.11, 0.22], RAMPS.gunSteel, {
    step: 0.022,
    shape: 1,
    group: MUUMIPAPPA_GROUPS.GUN,
  })
  // Trigger guard loop underneath receiver
  s.tube(
    (t) => [gx, gy - 0.055 - Math.sin(t * Math.PI) * 0.055, gz + 0.02 + t * 0.14],
    0.013,
    0x484f5c,
    { step: 0.016, shape: 0, group: MUUMIPAPPA_GROUPS.GUN },
  )
  // Cocked hammer spur on top rear of receiver
  s.rod([gx, gy + 0.06, gz + 0.01], [gx, gy + 0.135, gz - 0.04], 0.016, 0x626b7a, {
    step: 0.016,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.GUN,
  })
  // Heavy dark-iron blunderbuss barrel tapering into the iconic WIDE FLARED TRUMPET MUZZLE!
  s.tube(
    (t) => [gx, gy + 0.03, gz + 0.18 + t * 0.78],
    (t) => {
      // Straight heavy barrel then dramatic flared blunderbuss bell at the front!
      const flare = Math.pow(Math.max(0, (t - 0.58) / 0.42), 1.85)
      return 0.052 + t * 0.014 + flare * 0.082
    },
    (t, a) => {
      const shine = Math.pow(Math.max(0, Math.cos(a - 1.1)), 2)
      return pigment(RAMPS.gunIron, 0.28 + 0.55 * shine + t * 0.12)
    },
    { step: 0.021, shape: 0, group: MUUMIPAPPA_GROUPS.GUN },
  )
  // Dark hollow muzzle bore inside the flared trumpet lip
  s.dot([gx, gy + 0.03, gz + 0.965], [0, 0, 1], 0.095, 0x07060a, {
    thickness: 0.18,
    shape: 0,
    group: MUUMIPAPPA_GROUPS.GUN,
  })

  s.defaultGroup = MUUMIPAPPA_GROUPS.STATIC
}

function buildGrokeBoss(s: KittSurface, rand: () => number) {
  // === MÖRKÖ / THE GROKE (`GROKE` group — built in local space at origin facing +Z, matching Kuva 3!) ===
  s.defaultGroup = MUUMIPAPPA_GROUPS.GROKE
  const totalH = 2.02
  const step = 0.042
  const rows = Math.ceil(totalH / step)

  for (let r = 0; r <= rows; r++) {
    const v = r / rows
    const y = 0.04 + v * (totalH - 0.04)

    // Iconic bell-cone looming silhouette from Kuva 3:
    // - Flared pleated cloak hem at bottom (`v < 0.16`)
    // - Broad imposing hunched body (`v = 0.16..0.64`)
    // - Smoothly sloping neck/head into rounded dome top (`v = 0.64..1.0`)
    let rx: number
    let rz: number
    if (v < 0.15) {
      const hemT = 1 - v / 0.15
      rx = 0.72 + hemT * hemT * 0.24
      rz = 0.56 + hemT * hemT * 0.20
    } else if (v < 0.62) {
      const midT = (v - 0.15) / 0.47
      rx = 0.72 - midT * 0.20 + Math.sin(midT * Math.PI) * 0.04
      rz = 0.56 - midT * 0.15
    } else {
      const topT = (v - 0.62) / 0.38
      const dome = Math.sqrt(Math.max(0.002, 1 - topT * topT))
      rx = 0.52 * dome
      rz = 0.41 * dome
    }

    const segs = Math.max(10, Math.ceil((TAU * Math.max(rx, rz)) / step))
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const cos = Math.cos(a)
      const sin = Math.sin(a)

      // Subtle scalloped vertical cloak pleats along the flared bottom hem (Kuva 3!)
      const hemMask = clamp((0.20 - v) / 0.20, 0, 1)
      const pleat = hemMask * 0.065 * Math.sin(a * 9.0)
      // Slight hunched side cloak bulges (arms tucked inside cloak)
      const armBulge = Math.exp(-Math.pow((v - 0.28) / 0.14, 2)) * Math.pow(Math.abs(cos), 3) * 0.06
      const px = cos * (rx + pleat + armBulge)
      const pz = sin * (rz + pleat * 0.7)

      // Midnight-purple charcoal cloak with chilly frost-blue hem edge
      const rimHint = Math.abs(cos) * 0.4 + v * 0.25
      let col = pigment(RAMPS.grokeCloak, clamp(0.28 + rimHint * 0.52 + (rand() - 0.5) * 0.1, 0.08, 0.95))
      if (hemMask > 0.12) {
        col = mixColor(col, pigment(RAMPS.grokeHemFrost, 0.45 + 0.45 * hemMask), hemMask * 0.72)
      }

      s.dot([px, y, pz], [cos / Math.max(0.1, rx), v > 0.85 ? 0.65 : 0.08, sin / Math.max(0.1, rz)], 0.044, col, {
        thickness: 0.46,
        shape: 0,
        group: MUUMIPAPPA_GROUPS.GROKE,
      })
    }
  }

  // Iconic staring wide round WHITE EYES with tiny dark pupils (Kuva 3!)
  for (const side of [-1, 1] as const) {
    const ex = side * 0.105
    const ey = 1.66
    const ez = 0.305
    s.oval([ex, ey, ez], [0.056, 0.064, 0.026], pigment(RAMPS.grokeEyeWhite, 0.92), {
      step: 0.016,
      shape: 0,
      emissive: 0.92,
      group: MUUMIPAPPA_GROUPS.GROKE,
    })
    s.oval([ex, ey, ez + 0.024], [0.021, 0.024, 0.012], 0x05050a, {
      step: 0.012,
      shape: 0,
      group: MUUMIPAPPA_GROUPS.GROKE,
    })
  }

  // Iconic eerie straight horizontal line of 9 tiny crisp white TEETH (Kuva 3!)
  const teethCount = 9
  for (let i = 0; i < teethCount; i++) {
    const u = (i / (teethCount - 1)) * 2 - 1 // -1..+1
    const tx = u * 0.19
    const tz = 0.405 - u * u * 0.035
    s.dot([tx, 1.38, tz], [u * 0.25, 0, 1], 0.018, 0xf2f8ff, {
      thickness: 0.48,
      shape: 1,
      emissive: 0.82,
      group: MUUMIPAPPA_GROUPS.GROKE,
    })
  }

  s.defaultGroup = MUUMIPAPPA_GROUPS.STATIC
}

function buildValleyGlows(s: KittSurface) {
  // Warm golden soft halos around the 2 outdoor garden lanterns (react to uSideLight!)
  for (const pos of GARDEN_LANTERN_POSITIONS) {
    s.glow([pos[0], pos[1] + 0.02, pos[2]], [0.52, 0.48, 0.52], 0xffbe55, 0.36, {
      group: MUUMIPAPPA_GROUPS.LANTERN_GLOW,
      additive: 1,
    })
  }
  // Subtle cozy warm window glow halo in front of Muumitalo's enlarged porch
  s.glow([0, 1.50, -1.94], [1.04, 0.86, 0.68], 0xffb858, 0.18, {
    group: MUUMIPAPPA_GROUPS.LANTERN_GLOW,
    additive: 1,
  })
}
