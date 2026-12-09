// Pyssysankari (Wild West Standoff Gunslinger) Raid Arena procedural Gaussian splat builder
// Matches Pirstale Varjolukki oval tabletop (seaRadii = [3.7238, 4.6764], exponent = 2)
// - Sun-baked frontier dirt main street + raised wooden boardwalks + red-rock oval rim
// - Flanking weathered Wild West timber buildings (VOSTERN & SALOON), porches, barrels, spoked wagon wheels, glowing porch oil lanterns
// - Open dry arid desert scrubland & distant low mesas behind (NO rear wall!) + blazing high-noon sun
// - 100% solid 360° articulated Gunslinger boss (body/boots/jeans/vest/gunbelt, flowing duster coat/poncho, head+wide-brimmed cowboy hat,
//   dual articulated revolver arms) + rolling desert tumbleweed!

import { GUNSLINGER_BASE_Z } from '../../cards/gunslingerCombat.mjs'
import { seaRadii } from '../ikiTurso/SeaFloatMotion'
import { KittSurface, TAU, clamp, lerpVec, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../kitt/kittSurface'

export const GUNSLINGER_GROUPS = {
  STATIC: 0,
  BODY: 1,
  CAPE: 2,
  HEAD_HAT: 3,
  ARM_R_GUN: 4,
  ARM_L_GUN: 5,
  TUMBLEWEED: 6,
  LANTERN_GLOW: 7,
  LEG_R: 8,
  LEG_L: 9,
} as const

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]
export { GUNSLINGER_BASE_Z }

// Pivots in Gunslinger local coordinates (character stands at origin facing +Z toward players:
// character's right side is -X, character's left side is +X)
export const GUNSLINGER_PIVOTS = {
  CAPE: [0, 1.72, -0.06] as Vec3,
  HEAD: [0, 1.88, 0.02] as Vec3,
  ARM_R: [-0.38, 1.66, 0.04] as Vec3,
  ARM_L: [0.38, 1.66, 0.04] as Vec3,
  LEG_R: [-0.18, 1.04, 0.0] as Vec3,
  LEG_L: [0.18, 1.04, 0.0] as Vec3,
  // Muzzle tip offsets relative to shoulder pivot when arm points forward (+Z)
  MUZZLE_R_LOCAL: [0.0, -0.02, 0.94] as Vec3,
  MUZZLE_L_LOCAL: [0.0, -0.02, 0.94] as Vec3,
}

export type WesternBuildingProxy = {
  pos: Vec3
  size: Vec3
  yaw: number
}

// Exported for GunslingerArena shadow-casting proxies so Wild West buildings cast crisp high-noon shadows across the dirt street!
export const WESTERN_BUILDINGS: WesternBuildingProxy[] = [
  // Right front VOSTERN saloon
  { pos: [2.78, 1.05, -0.35], size: [1.18, 2.15, 2.05], yaw: -0.08 },
  // Right rear timber hotel / store
  { pos: [2.46, 0.88, -2.18], size: [1.02, 1.76, 1.48], yaw: -0.22 },
  // Left front SALOON building
  { pos: [-2.78, 1.02, -0.45], size: [1.18, 2.08, 2.00], yaw: 0.08 },
  // Left rear sheriff / telegraph office
  { pos: [-2.46, 0.84, -2.22], size: [1.00, 1.68, 1.45], yaw: 0.22 },
]

// Porch oil lantern world positions (used both for splats and warm local lights controlled by Sivuvalot)
export const PORCH_LANTERN_POSITIONS: Vec3[] = [
  [-2.04, 1.18, -0.05],
  [2.04, 1.18, 0.02],
  [-1.92, 1.08, -1.78],
  [1.92, 1.08, -1.72],
]

const RAMPS = {
  dirtStreet: [0x9d6c3e, 0xe0b277],
  dirtTrack: [0x764c29, 0xb88450],
  aridEarth: [0x825532, 0xc7905b],
  cliffRock: [0x4c2416, 0x9c5532],
  mesaRock: [0x6e3a23, 0xc67c4c],
  woodOld: [0x4b3321, 0x9e7750],
  woodDark: [0x2c1c12, 0x62442d],
  woodPlank: [0x66472f, 0xb78b5e],
  woodSign: [0x22150d, 0x452d1d],
  ironDark: [0x1c1c20, 0x4a4d54],
  gunSteel: [0x2a2f38, 0x7e8796],
  brass: [0x9e7226, 0xffd778],
  barrelWood: [0x58361f, 0xa87143],
  scrubGrass: [0x625a2f, 0xa89452],
  denim: [0x1d2b3e, 0x4c688c],
  leatherBoot: [0x28180f, 0x5c3a22],
  leatherBelt: [0x3d2212, 0x804b28],
  dusterCoat: [0x2d241d, 0x695543],
  poncho: [0x3b2d22, 0x7d624b],
  tanShirt: [0x8c6642, 0xd1a779],
  skinTone: [0x9a694b, 0xdfab84],
  hatFelt: [0x161210, 0x3b302a],
  lanternFlame: [0xff9a2e, 0xfff0a8],
} as const

// Custom crisp serif/western block stroke font for VOSTERN & SALOON wood signboards
const WESTERN_FONT: Record<string, [number, number][][]> = {
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.38], [0.8, 0.38]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.78, 0.52]]],
  L: [[[0, 1], [0, 0], [1, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  O: [[[0.18, 0], [0.82, 0], [1, 0.22], [1, 0.78], [0.82, 1], [0.18, 1], [0, 0.78], [0, 0.22], [0.18, 0]]],
  R: [[[0, 0], [0, 1], [0.72, 1], [1, 0.80], [1, 0.62], [0.72, 0.48], [0, 0.48]], [[0.52, 0.48], [1, 0]]],
  S: [[[1, 0.86], [0.75, 1], [0.22, 1], [0, 0.82], [0, 0.62], [0.24, 0.50], [0.76, 0.48], [1, 0.32], [1, 0.14], [0.76, 0], [0.22, 0], [0, 0.14]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  V: [[[0, 1], [0.5, 0], [1, 1]]],
}

export function insideWesternOval(x: number, z: number, scale = 1.0) {
  const rx = TABLE_RX * scale
  const rz = TABLE_RZ * scale
  return (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1.0
}

/**
 * Frontier street & arid desert heightfield:
 * - Clean flat sun-baked dirt road down the center & front 12-card/hero arc (y ≈ -0.045)
 *   so cards (y = 0.036) and 3D player heroes (y = 0.03) sit crisply without clipping!
 * - Subtle wagon-wheel ruts along the street
 * - Gently rolling dry desert earth behind z < -2.65
 */
export function streetHeight(x: number, z: number) {
  const frontFlat = clamp((0.2 - z) / 1.5, 0, 1)
  const smoothRear = clamp((-z - 2.45) / 1.85, 0, 1)
  const rearUndulate =
    smoothRear * smoothRear * (0.14 + 0.07 * Math.sin(x * 1.45 + z * 0.6) + 0.05 * Math.cos(x * 2.1 - z * 0.9))

  // Subtle parallel wagon wheel tracks running down the dusty frontier street
  const trackL = Math.exp(-Math.pow((x + 0.72) / 0.24, 2))
  const trackR = Math.exp(-Math.pow((x - 0.72) / 0.24, 2))
  const ruts = -(trackL + trackR) * 0.014 * (0.45 + 0.55 * frontFlat)

  const microDirt = Math.sin(x * 7.4 + z * 5.2) * 0.0055
  return -0.046 + ruts + microDirt + rearUndulate
}

let cachedCloud: KittDioramaCloud | undefined

export function getGunslingerDioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildGunslingerDioramaCloud(1881)
  return cachedCloud
}

function buildGunslingerDioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  const rand = s.rand

  // 1. OVAL FRONTIER DIRT STREET, WOODEN BOARDWALKS & RED-ROCK RIM
  buildWesternTabletop(s, rand)

  // 2. FLANKING WILD WEST TIMBER BUILDINGS, PORCHES, SIGNBOARDS & OIL LANTERNS
  buildWesternTownBuildings(s, rand)

  // 3. BARRELS, SPOKED WAGON WHEELS, HITCHING RAILS, DRY ARID SCRUB, DISTANT MESAS & HIGH-NOON SUN
  buildWesternPropsAndDesert(s, rand)

  // 4. ARTICULATED 360° WILD WEST GUNSLINGER BOSS (LOCAL SPACE AT ORIGIN)
  buildGunslingerBoss(s, rand)

  // 5. ROLLING DESERT TUMBLEWEED (LOCAL SPACE AT ORIGIN)
  buildTumbleweed(s, rand)

  // 6. WARM HIGH-NOON SUN & PORCH LANTERN GLOWS
  buildWesternGlows(s)

  return s.finish(
    new Set([
      GUNSLINGER_GROUPS.BODY,
      GUNSLINGER_GROUPS.CAPE,
      GUNSLINGER_GROUPS.HEAD_HAT,
      GUNSLINGER_GROUPS.ARM_R_GUN,
      GUNSLINGER_GROUPS.ARM_L_GUN,
      GUNSLINGER_GROUPS.TUMBLEWEED,
      GUNSLINGER_GROUPS.LEG_R,
      GUNSLINGER_GROUPS.LEG_L,
    ]),
  )
}

function buildWesternTabletop(s: KittSurface, rand: () => number) {
  s.defaultGroup = GUNSLINGER_GROUPS.STATIC
  const STEP = 0.092

  for (let row = -Math.ceil(TABLE_RZ / STEP); row <= Math.ceil(TABLE_RZ / STEP); row++) {
    for (let col = -Math.ceil(TABLE_RX / STEP); col <= Math.ceil(TABLE_RX / STEP); col++) {
      const x = col * STEP + (rand() - 0.5) * 0.018
      const z = row * STEP + (rand() - 0.5) * 0.018
      const rxNorm = x / TABLE_RX
      const rzNorm = z / TABLE_RZ
      const r2 = rxNorm * rxNorm + rzNorm * rzNorm
      if (r2 > 0.995) continue

      const y = streetHeight(x, z)
      const eps = 0.08
      const dydx = (streetHeight(x + eps, z) - streetHeight(x - eps, z)) / (2 * eps)
      const dydz = (streetHeight(x, z + eps) - streetHeight(x, z - eps)) / (2 * eps)
      const normal: Vec3 = [-dydx, 1, -dydz]

      // Color variation: dry cracked dirt tracks in center, slightly redder arid earth in back & edges
      const trackFactor =
        Math.exp(-Math.pow((Math.abs(x) - 0.72) / 0.28, 2)) * clamp(1 - Math.max(0, -z - 2.3) * 0.7, 0.2, 1)
      const aridFactor = clamp((-z - 1.9) / 2.2, 0, 1)
      const crackNoise = Math.sin(x * 4.8 + Math.cos(z * 5.3) * 1.4) * 0.5 + 0.5
      const shade = clamp(0.46 + 0.24 * crackNoise + (rand() - 0.5) * 0.14 - trackFactor * 0.18, 0.12, 0.95)

      let colHex = pigment(RAMPS.dirtStreet, shade)
      if (trackFactor > 0.35) colHex = mixColor(colHex, pigment(RAMPS.dirtTrack, shade), trackFactor * 0.55)
      if (aridFactor > 0.08) colHex = mixColor(colHex, pigment(RAMPS.aridEarth, shade), aridFactor * 0.55)
      if (r2 > 0.85) {
        colHex = mixColor(colHex, pigment(RAMPS.cliffRock, 0.5 + 0.3 * rand()), clamp((r2 - 0.85) / 0.15, 0, 1) * 0.6)
      }

      s.dot([x, y, z], normal, STEP * 0.94, colHex, { thickness: 0.18, shape: 1 })
    }
  }

  // Raised wooden boardwalk curbs flanking left & right building fronts
  for (const side of [-1, 1] as const) {
    const bx = side * 2.18
    for (let z = -2.45; z <= 0.65; z += 0.12) {
      if (!insideWesternOval(bx, z, 0.94)) continue
      const y = streetHeight(bx, z) + 0.055
      const plankCol = pigment(RAMPS.woodPlank, 0.35 + 0.35 * ((Math.round(z * 8) & 1) * 0.4 + rand() * 0.5))
      s.block([bx, y, z], [0.46, 0.09, 0.11], [mixColor(plankCol, 0x2f1e12, 0.3), plankCol], {
        step: 0.068,
        shape: 1,
        skipBottom: true,
      })
    }
  }

  // Sun-baked red sandstone layered oval rim around the Varjolukki tabletop silhouette
  const rimSegs = 128
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * TAU
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const rx = TABLE_RX * 0.986
    const rz = TABLE_RZ * 0.986
    const x = cos * rx
    const z = sin * rz
    const topY = streetHeight(x * 0.97, z * 0.97)
    const outN: Vec3 = [cos / rx, -0.18, sin / rz]

    for (let layer = 0; layer < 4; layer++) {
      const ly = topY - 0.025 - layer * 0.085
      const inset = 1 - layer * 0.011
      const c = pigment(RAMPS.cliffRock, 0.68 - layer * 0.15 + 0.12 * rand())
      s.dot([x * inset, ly, z * inset], outN, 0.115 - layer * 0.01, c, { thickness: 0.44, shape: 1 })
    }
  }
}

function drawWoodSignText(
  s: KittSurface,
  text: string,
  origin: Vec3,
  rightDir: Vec3,
  upDir: Vec3,
  normal: Vec3,
  charW: number,
  charH: number,
  gap: number,
  color: number,
) {
  const chars = [...text]
  const totalW = chars.length * charW + Math.max(0, chars.length - 1) * gap
  const start = -totalW * 0.5
  const toWorld = (lx: number, ly: number): Vec3 => [
    origin[0] + rightDir[0] * lx + upDir[0] * ly,
    origin[1] + rightDir[1] * lx + upDir[1] * ly,
    origin[2] + rightDir[2] * lx + upDir[2] * ly,
  ]
  chars.forEach((ch, idx) => {
    const strokes = WESTERN_FONT[ch.toUpperCase()]
    if (!strokes) return
    const cx = start + idx * (charW + gap)
    for (const poly of strokes) {
      for (let k = 0; k < poly.length - 1; k++) {
        const p0 = toWorld(cx + poly[k][0] * charW, (poly[k][1] - 0.5) * charH)
        const p1 = toWorld(cx + poly[k + 1][0] * charW, (poly[k + 1][1] - 0.5) * charH)
        const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
        const samples = Math.max(2, Math.ceil(dist / 0.024))
        for (let i = 0; i <= samples; i++) {
          s.dot(lerpVec(p0, p1, i / samples), normal, 0.024, color, { thickness: 0.42, shape: 1 })
        }
      }
    }
  })
}

function buildWesternBuilding(
  s: KittSurface,
  opts: {
    center: Vec3
    width: number // depth back from street (X)
    height: number
    length: number // along street (Z)
    side: -1 | 1 // -1 left side (faces +X), +1 right side (faces -X)
    yaw: number
    signText?: string
    hasPorch: boolean
    warmWindows: boolean
  },
) {
  const { center, width, height, length, side, yaw, signText, hasPorch, warmWindows } = opts
  const faceSign = -side // street-facing normal direction along local X
  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)

  const localToWorld = (lx: number, ly: number, lz: number): Vec3 => [
    center[0] + lx * cosY + lz * sinY,
    center[1] + ly,
    center[2] - lx * sinY + lz * cosY,
  ]
  const dirToWorld = (lx: number, ly: number, lz: number): Vec3 => [
    lx * cosY + lz * sinY,
    ly,
    -lx * sinY + lz * cosY,
  ]

  // Main weathered timber body
  s.block([center[0], center[1] + height * 0.5, center[2]], [width, height, length], RAMPS.woodOld, {
    step: 0.088,
    yaw,
    shape: 1,
    skipBottom: true,
  })

  // Iconic western false-front stepped parapet crowning the street-facing wall
  const parapetH = 0.46
  const frontX = faceSign * (width * 0.5 - 0.07)
  const parapetCenter = localToWorld(frontX, height + parapetH * 0.5, 0)
  s.block(parapetCenter, [0.16, parapetH, length * 1.02], RAMPS.woodPlank, {
    step: 0.075,
    yaw,
    shape: 1,
    skipBottom: false,
  })
  // Upper stepped crown centerpiece
  s.block(localToWorld(frontX, height + parapetH + 0.12, 0), [0.18, 0.22, length * 0.58], RAMPS.woodDark, {
    step: 0.068,
    yaw,
    shape: 1,
    skipBottom: false,
  })

  // Painted signboard & lettering facing the main street
  if (signText) {
    const signX = faceSign * (width * 0.5 + 0.03)
    const signCenter = localToWorld(signX, height + 0.24, 0)
    s.block(signCenter, [0.06, 0.34, length * 0.84], RAMPS.woodPlank, {
      step: 0.065,
      yaw,
      shape: 1,
      skipBottom: false,
    })
    const textOrigin = localToWorld(signX + faceSign * 0.045, height + 0.24, 0)
    // Right direction when reading text from the street:
    // On right building (side=+1, faceSign=-1), looking +X means right is +Z!
    // On left building (side=-1, faceSign=+1), looking -X means right is -Z!
    const rightDir = dirToWorld(0, 0, side > 0 ? 1 : -1)
    const upDir: Vec3 = [0, 1, 0]
    const faceN = dirToWorld(faceSign, 0, 0)
    drawWoodSignText(s, signText, textOrigin, rightDir, upDir, faceN, 0.135, 0.20, 0.042, 0x1b110a)
  }

  // Ground-floor recessed saloon door & dark/amber timber windows facing the street
  const wallX = faceSign * (width * 0.5 + 0.025)
  const faceN = dirToWorld(faceSign, 0, 0)
  // Swinging batwing saloon doors in center
  const doorCenter = localToWorld(wallX, 0.52, 0)
  s.block(doorCenter, [0.07, 0.96, 0.52], RAMPS.woodDark, { step: 0.062, yaw, shape: 1, skipBottom: true })
  // Flanking windows (ground + upper floor)
  for (const wz of [-length * 0.30, length * 0.30]) {
    // Ground floor window
    const winCol = warmWindows ? [0x3d2210, 0xb86d28] : [0x140e0a, 0x2c2017]
    s.block(localToWorld(wallX, 0.66, wz), [0.06, 0.44, 0.34], winCol, {
      step: 0.056,
      yaw,
      shape: 1,
      emissive: warmWindows ? 0.35 : 0,
      skipBottom: false,
    })
    // Upper floor window
    if (height > 1.75) {
      s.block(localToWorld(wallX, 1.56, wz), [0.06, 0.42, 0.32], [0x15100c, 0x332419], {
        step: 0.056,
        yaw,
        shape: 1,
        skipBottom: false,
      })
    }
  }

  // Covered wooden porch roof & support posts extending out over the boardwalk
  if (hasPorch) {
    const porchDepth = 0.56
    const porchH = 1.24
    const roofX = faceSign * (width * 0.5 + porchDepth * 0.48)
    s.block(localToWorld(roofX, porchH, 0), [porchDepth, 0.09, length * 1.02], RAMPS.woodDark, {
      step: 0.072,
      yaw,
      shape: 1,
      skipBottom: false,
    })
    const postX = faceSign * (width * 0.5 + porchDepth * 0.86)
    for (const pz of [-length * 0.44, 0, length * 0.44]) {
      const pBot = localToWorld(postX, 0.0, pz)
      const pTop = localToWorld(postX, porchH, pz)
      s.rod(pBot, pTop, 0.048, pigment(RAMPS.woodDark, 0.55), { step: 0.048, shape: 1 })
    }
    // Decorative porch frieze rail
    const railA = localToWorld(postX, porchH - 0.14, -length * 0.45)
    const railB = localToWorld(postX, porchH - 0.14, length * 0.45)
    s.rod(railA, railB, 0.032, pigment(RAMPS.woodPlank, 0.45), { step: 0.048, shape: 1 })
  }

  // Subtle vertical plank trim strips on the facade
  for (const tz of [-length * 0.48, length * 0.48]) {
    s.rod(
      localToWorld(wallX, 0.05, tz),
      localToWorld(wallX, height + parapetH, tz),
      0.035,
      pigment(RAMPS.woodDark, 0.45),
      { step: 0.06, shape: 1 },
    )
  }
  void faceN
}

function buildWesternTownBuildings(s: KittSurface, rand: () => number) {
  s.defaultGroup = GUNSLINGER_GROUPS.STATIC
  const groundY = -0.04

  // Right front: iconic VOSTERN wooden saloon building (directly inspired by reference image!)
  buildWesternBuilding(s, {
    center: [2.78, groundY, -0.35],
    width: 1.12,
    height: 1.98,
    length: 1.98,
    side: 1,
    yaw: -0.08,
    signText: 'VOSTERN',
    hasPorch: true,
    warmWindows: true,
  })

  // Right rear: weathered wooden hotel / general store stepping back toward the open desert
  buildWesternBuilding(s, {
    center: [2.46, groundY + 0.02, -2.18],
    width: 0.96,
    height: 1.62,
    length: 1.40,
    side: 1,
    yaw: -0.22,
    hasPorch: true,
    warmWindows: false,
  })

  // Left front: classic frontier SALOON facade
  buildWesternBuilding(s, {
    center: [-2.78, groundY, -0.45],
    width: 1.12,
    height: 1.92,
    length: 1.94,
    side: -1,
    yaw: 0.08,
    signText: 'SALOON',
    hasPorch: true,
    warmWindows: true,
  })

  // Left rear: frontier sheriff / telegraph timber building
  buildWesternBuilding(s, {
    center: [-2.46, groundY + 0.02, -2.22],
    width: 0.94,
    height: 1.54,
    length: 1.38,
    side: -1,
    yaw: 0.22,
    hasPorch: true,
    warmWindows: false,
  })

  // Glowing hanging brass oil lanterns on left & right porch posts (Sivuvalot controls uSideLight!)
  for (const pos of PORCH_LANTERN_POSITIONS) {
    // Iron bracket + lantern cap (STATIC)
    s.defaultGroup = GUNSLINGER_GROUPS.STATIC
    s.rod([pos[0], pos[1] + 0.14, pos[2]], [pos[0], pos[1] + 0.06, pos[2]], 0.018, 0x26211e, { step: 0.024 })
    s.oval([pos[0], pos[1] + 0.06, pos[2]], [0.055, 0.025, 0.055], 0x3b2c1e, { step: 0.028 })
    s.oval([pos[0], pos[1] - 0.07, pos[2]], [0.052, 0.022, 0.052], 0x3b2c1e, { step: 0.028 })

    // Emissive oil lantern glass core (LANTERN_GLOW group -> brightness scaled cleanly by uSideLight!)
    s.defaultGroup = GUNSLINGER_GROUPS.LANTERN_GLOW
    s.oval(pos, [0.048, 0.068, 0.048], pigment(RAMPS.lanternFlame, 0.65 + 0.25 * rand()), {
      step: 0.026,
      shape: 0,
      emissive: 1.45,
      group: GUNSLINGER_GROUPS.LANTERN_GLOW,
    })
  }
  s.defaultGroup = GUNSLINGER_GROUPS.STATIC
}

function buildBarrel(s: KittSurface, cx: number, z: number, radius = 0.22, height = 0.56) {
  const baseY = streetHeight(cx, z)
  const rings = 9
  const segs = 16
  for (let r = 0; r <= rings; r++) {
    const t = r / rings
    const y = baseY + t * height
    const bulge = 1 + 0.14 * Math.sin(t * Math.PI)
    const rad = radius * bulge
    const isHoop = Math.abs(t - 0.18) < 0.06 || Math.abs(t - 0.82) < 0.06
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const nx = Math.cos(a)
      const nz = Math.sin(a)
      const col = isHoop
        ? pigment(RAMPS.ironDark, 0.45 + 0.2 * (i & 1))
        : pigment(RAMPS.barrelWood, 0.35 + 0.35 * ((i % 3) / 2))
      s.dot([cx + nx * rad, y, z + nz * rad], [nx, 0.08, nz], 0.056, col, { thickness: 0.36, shape: 1 })
    }
  }
  // Barrel top lid
  for (let ring = 0; ring <= 2; ring++) {
    const rr = (ring / 2) * radius * 0.88
    const n = Math.max(1, ring * 7)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU
      s.dot([cx + Math.cos(a) * rr, baseY + height, z + Math.sin(a) * rr], [0, 1, 0], 0.058, pigment(RAMPS.woodDark, 0.62), {
        thickness: 0.18,
        shape: 1,
      })
    }
  }
}

function buildWagonWheel(s: KittSurface, center: Vec3, radius: number, yaw: number, tilt: number) {
  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)
  const cosT = Math.cos(tilt)
  const sinT = Math.sin(tilt)

  // Local wheel plane: lies in local YZ plane, axle along local X
  const toWorld = (lx: number, ly: number, lz: number): Vec3 => {
    const tx = lx * cosT - ly * sinT
    const ty = lx * sinT + ly * cosT
    return [
      center[0] + tx * cosY + lz * sinY,
      center[1] + ty,
      center[2] - tx * sinY + lz * cosY,
    ]
  }

  // Outer wooden rim + iron tire
  const rimPts = 28
  for (let i = 0; i < rimPts; i++) {
    const a = (i / rimPts) * TAU
    const ly = Math.sin(a) * radius
    const lz = Math.cos(a) * radius
    const p = toWorld(0, ly, lz)
    const n = toWorld(0, Math.sin(a), Math.cos(a))
    const col = i % 4 === 0 ? pigment(RAMPS.ironDark, 0.55) : pigment(RAMPS.woodPlank, 0.52)
    s.dot(p, [n[0] - center[0], n[1] - center[1], n[2] - center[2]], 0.044, col, { thickness: 0.68, shape: 0 })
  }

  // Central wooden hub
  s.oval(center, [0.085, 0.085, 0.085], pigment(RAMPS.woodDark, 0.58), { step: 0.036, shape: 0 })

  // 10 radial spokes
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU
    const pOut = toWorld(0, Math.sin(a) * (radius - 0.03), Math.cos(a) * (radius - 0.03))
    s.rod(center, pOut, 0.019, pigment(RAMPS.woodOld, 0.62), { step: 0.034, shape: 0 })
  }
}

function buildWesternPropsAndDesert(s: KittSurface, rand: () => number) {
  s.defaultGroup = GUNSLINGER_GROUPS.STATIC

  // Iconic oak barrels flanking VOSTERN right porch & SALOON left porch
  buildBarrel(s, 2.04, 0.14, 0.21, 0.54)
  buildBarrel(s, 2.12, -0.34, 0.20, 0.52)
  buildBarrel(s, -2.06, -0.18, 0.21, 0.54)
  buildBarrel(s, -1.96, -1.52, 0.19, 0.49)

  // Leaning spoked wooden wagon wheels (signature Wild West detail from reference image!)
  buildWagonWheel(s, [2.04, streetHeight(2.04, 0.66) + 0.40, 0.66], 0.40, 0.24, -0.16)
  buildWagonWheel(s, [-2.02, streetHeight(-2.02, 0.58) + 0.36, 0.58], 0.36, -0.28, 0.15)

  // Wooden hitching rail on left side
  const hY = streetHeight(-1.95, -0.95)
  s.rod([-1.92, hY, -0.70], [-1.92, hY + 0.62, -0.70], 0.032, pigment(RAMPS.woodDark, 0.52), { step: 0.044 })
  s.rod([-1.92, hY, -1.25], [-1.92, hY + 0.62, -1.25], 0.032, pigment(RAMPS.woodDark, 0.52), { step: 0.044 })
  s.rod([-1.92, hY + 0.56, -0.64], [-1.92, hY + 0.56, -1.31], 0.030, pigment(RAMPS.woodPlank, 0.55), { step: 0.044 })

  // Dry arid desert background behind the standoff (NO rear wall! Open scrubland + low distant mesas on far rear edges)
  const distantMesas: { x: number; z: number; rx: number; rz: number; h: number }[] = [
    { x: -1.82, z: -3.55, rx: 0.78, rz: 0.42, h: 0.62 },
    { x: 1.88, z: -3.48, rx: 0.84, rz: 0.44, h: 0.68 },
    { x: -0.92, z: -4.08, rx: 0.56, rz: 0.30, h: 0.38 },
    { x: 0.96, z: -4.04, rx: 0.58, rz: 0.30, h: 0.42 },
  ]
  for (const m of distantMesas) {
    const baseY = streetHeight(m.x, m.z) - 0.04
    const layers = 7
    for (let l = 0; l <= layers; l++) {
      const t = l / layers
      const shrink = 1 - t * 0.42
      const y = baseY + t * m.h
      const segs = 18
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * TAU
        const jag = 0.88 + 0.16 * Math.sin(a * 4 + m.x * 2)
        const px = m.x + Math.cos(a) * m.rx * shrink * jag
        const pz = m.z + Math.sin(a) * m.rz * shrink * jag
        if (!insideWesternOval(px, pz, 0.99)) continue
        const c = pigment(RAMPS.mesaRock, 0.28 + t * 0.52 + 0.1 * rand())
        s.dot([px, y, pz], [Math.cos(a), 0.35 + t * 0.4, Math.sin(a)], 0.115, c, { thickness: 0.54, shape: 1 })
      }
    }
    // Flat mesa plateau cap
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TAU
      const rr = (k % 3) * 0.18
      const px = m.x + Math.cos(a) * m.rx * rr
      const pz = m.z + Math.sin(a) * m.rz * rr
      if (!insideWesternOval(px, pz, 0.99)) continue
      s.dot([px, baseY + m.h, pz], [0, 1, 0], 0.12, pigment(RAMPS.mesaRock, 0.78), { thickness: 0.24, shape: 1 })
    }
  }

  // Dry desert scrub tufts & weathered rocks scattered along the dry street edges & rear desert plain
  const scrubSpots: [number, number, number][] = [
    [-1.78, 1.15, 0.18],
    [1.82, 1.24, 0.19],
    [-1.55, -2.78, 0.22],
    [1.52, -2.85, 0.21],
    [-0.78, -3.35, 0.20],
    [0.82, -3.28, 0.22],
    [-0.18, -3.88, 0.18],
    [1.68, 0.22, 0.14],
    [-1.72, 0.12, 0.15],
  ]
  for (const [sx, sz, size] of scrubSpots) {
    if (!insideWesternOval(sx, sz, 0.94)) continue
    const sy = streetHeight(sx, sz)
    for (let b = 0; b < 7; b++) {
      const a = (b / 7) * TAU + rand() * 0.5
      const tip: Vec3 = [
        sx + Math.cos(a) * size * (0.65 + 0.45 * rand()),
        sy + size * (0.75 + 0.55 * rand()),
        sz + Math.sin(a) * size * (0.65 + 0.45 * rand()),
      ]
      s.rod([sx, sy, sz], tip, 0.016, pigment(RAMPS.scrubGrass, 0.35 + 0.5 * rand()), { step: 0.032, shape: 0 })
    }
  }

  // Sun-bleached weathered desert stones near the rear arid plain
  const rocks: [number, number, number][] = [
    [-1.32, -3.15, 0.16],
    [1.26, -3.10, 0.18],
    [-0.52, -3.62, 0.13],
    [0.48, -3.56, 0.14],
  ]
  for (const [rx, rz, r] of rocks) {
    s.oval([rx, streetHeight(rx, rz) + r * 0.42, rz], [r * 1.25, r * 0.65, r], pigment(RAMPS.cliffRock, 0.6), {
      step: 0.048,
      shape: 1,
    })
  }

  // Blazing golden high-noon desert sun in upper-left background sky (clear of navbar & Gunslinger silhouette!)
  s.oval([-2.72, 2.15, -3.65], [0.34, 0.34, 0.14], 0xffe28a, {
    step: 0.052,
    shape: 0,
    emissive: 1.55,
  })
}

function buildRevolver(s: KittSurface, gripCenter: Vec3, group: number) {
  // Classic Colt Single Action Army six-shooter pointing forward (+Z) from hand grip
  const [gx, gy, gz] = gripCenter

  // Walnut wooden grip curving slightly down-back
  s.tube(
    (t) => [gx, gy - 0.14 * t, gz - 0.06 * t - 0.02 * t * t],
    (t) => 0.030 - 0.005 * t,
    () => pigment(RAMPS.barrelWood, 0.48),
    { step: 0.022, shape: 1, group },
  )

  // Steel frame & revolving 6-chamber cylinder
  s.block([gx, gy + 0.03, gz + 0.06], [0.052, 0.068, 0.14], RAMPS.gunSteel, {
    step: 0.022,
    shape: 1,
    group,
    skipBottom: false,
  })
  s.tube(
    (t) => [gx, gy + 0.045, gz + 0.02 + t * 0.10],
    0.042,
    () => pigment(RAMPS.gunSteel, 0.68),
    { step: 0.020, shape: 0, group },
  )

  // Long steel barrel pointing toward +Z
  s.tube(
    (t) => [gx, gy + 0.058, gz + 0.12 + t * 0.30],
    (t) => 0.022 - 0.003 * t,
    () => pigment(RAMPS.gunSteel, 0.78),
    { step: 0.020, shape: 0, group },
  )
  // Under-barrel ejector rod
  s.rod([gx, gy + 0.028, gz + 0.12], [gx, gy + 0.028, gz + 0.34], 0.011, pigment(RAMPS.ironDark, 0.65), {
    step: 0.022,
    shape: 0,
    group,
  })
  // Brass front sight & hammer spur
  s.dot([gx, gy + 0.088, gz + 0.40], [0, 1, 0], 0.022, pigment(RAMPS.brass, 0.85), { shape: 1, group })
  s.dot([gx, gy + 0.09, gz - 0.01], [0, 0.7, -0.7], 0.024, pigment(RAMPS.gunSteel, 0.82), { shape: 1, group })
}

function buildGunslingerBoss(s: KittSurface, rand: () => number) {
  // === 1. BODY GROUP (wide standoff legs, boots, denim jeans, gunbelt, shirt, leather vest — 100% solid 360°) ===
  s.defaultGroup = GUNSLINGER_GROUPS.BODY

  for (const side of [-1, 1] as const) {
    // Character faces +Z: right leg is side = -1 (LEG_R), left leg is side = +1 (LEG_L)
    const legGroup = side < 0 ? GUNSLINGER_GROUPS.LEG_R : GUNSLINGER_GROUPS.LEG_L
    s.defaultGroup = legGroup

    // Tall worn leather cowboy boot (y: 0.0 -> 0.56)
    const footX = side * 0.30
    const kneeX = side * 0.24
    const hipX = side * 0.18

    // Boot toe & sole
    s.oval([footX, 0.07, 0.10], [0.095, 0.072, 0.19], pigment(RAMPS.leatherBoot, 0.42), {
      step: 0.036,
      shape: 1,
      group: legGroup,
    })
    // Brass heel spur
    s.rod([footX, 0.07, -0.09], [footX, 0.07, -0.17], 0.016, pigment(RAMPS.brass, 0.85), {
      step: 0.024,
      group: legGroup,
    })
    // Tall leather boot shaft
    s.tube(
      (t) => [footX + (kneeX - footX) * t * 0.55, 0.08 + t * 0.52, -0.02 + t * 0.03],
      (t) => 0.102 + 0.016 * t,
      (t) => pigment(RAMPS.leatherBoot, 0.32 + 0.35 * t),
      { step: 0.034, shape: 1, group: legGroup },
    )
    // Indigo denim jeans (knee up to hip)
    s.tube(
      (t) => [kneeX + (hipX - kneeX) * t, 0.56 + t * 0.48, 0.01 * Math.sin(t * Math.PI)],
      (t) => 0.118 + 0.036 * t,
      (t, a) => pigment(RAMPS.denim, 0.34 + 0.40 * (0.5 + 0.5 * Math.sin(a)) + 0.12 * t),
      { step: 0.036, shape: 1, group: legGroup },
    )

    // Strapped leather thigh gun holsters on both sides
    s.block([side * 0.33, 0.84, 0.06], [0.09, 0.26, 0.13], RAMPS.leatherBelt, {
      step: 0.032,
      shape: 1,
      group: legGroup,
      skipBottom: false,
    })
  }
  s.defaultGroup = GUNSLINGER_GROUPS.BODY

  // Pelvis / hips in solid denim (closes groin & rear 360°)
  s.oval([0, 1.04, 0], [0.30, 0.18, 0.21], pigment(RAMPS.denim, 0.45), {
    step: 0.038,
    shape: 1,
    group: GUNSLINGER_GROUPS.BODY,
  })

  // Studded cartridge gunbelt + gleaming brass belt buckle + brass bullet loops!
  const beltSegs = 28
  for (let i = 0; i < beltSegs; i++) {
    const a = (i / beltSegs) * TAU
    const bx = Math.sin(a) * 0.315
    const bz = Math.cos(a) * 0.225
    const dip = -0.035 * Math.cos(a) // classic cowboy slung belt dip in front
    s.dot([bx, 1.11 + dip, bz], [Math.sin(a), 0, Math.cos(a)], 0.056, pigment(RAMPS.leatherBelt, 0.55), {
      thickness: 0.52,
      shape: 1,
      group: GUNSLINGER_GROUPS.BODY,
    })
    // Brass cartridge loops around belt
    if (i % 2 === 0 && Math.abs(Math.sin(a)) > 0.22) {
      s.dot([bx * 1.04, 1.11 + dip, bz * 1.04], [Math.sin(a), 0, Math.cos(a)], 0.026, pigment(RAMPS.brass, 0.85), {
        thickness: 0.72,
        shape: 0,
        group: GUNSLINGER_GROUPS.BODY,
      })
    }
  }
  // Ornate brass belt buckle at front center
  s.block([0, 1.08, 0.235], [0.14, 0.10, 0.04], RAMPS.brass, {
    step: 0.026,
    shape: 1,
    group: GUNSLINGER_GROUPS.BODY,
    skipBottom: false,
  })

  // Solid torso: tan frontier shirt + dark brown leather vest (front & back 100% closed!)
  s.tube(
    (t) => [0, 1.12 + t * 0.64, 0],
    (t) => 0.27 + 0.09 * Math.sin(t * Math.PI * 0.85),
    (t, a) => {
      const frontCenter = Math.cos(a) > 0.78
      if (frontCenter) return pigment(RAMPS.tanShirt, 0.52 + 0.22 * t)
      return pigment(RAMPS.leatherBelt, 0.28 + 0.34 * t)
    },
    { step: 0.038, shape: 1, group: GUNSLINGER_GROUPS.BODY },
  )
  // Broad heroic shoulders
  s.oval([0, 1.70, 0], [0.43, 0.15, 0.23], pigment(RAMPS.dusterCoat, 0.52), {
    step: 0.038,
    shape: 1,
    group: GUNSLINGER_GROUPS.BODY,
  })
  // Red-brown frontier neckerchief at collar
  s.oval([0, 1.80, 0.06], [0.16, 0.085, 0.16], 0x7d291a, {
    step: 0.032,
    shape: 0,
    group: GUNSLINGER_GROUPS.BODY,
  })

  // === 2. CAPE / LONG DUSTER COAT & PONCHO GROUP (full 360° back & sweeping flared skirts!) ===
  s.defaultGroup = GUNSLINGER_GROUPS.CAPE
  // Draped shoulder poncho mantle wrapping shoulders & back
  const ponchoLayers = 8
  for (let l = 0; l <= ponchoLayers; l++) {
    const t = l / ponchoLayers
    const y = 1.80 - t * 0.44
    const rx = 0.24 + t * 0.30
    const rz = 0.18 + t * 0.14
    const segs = 26
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      // Slight open V at front chest so tan shirt & gunbelt shine through!
      if (Math.cos(a) > 0.74 && t > 0.22) continue
      const ripple = 0.025 * Math.sin(a * 5 + t * 3)
      const px = Math.sin(a) * (rx + ripple)
      const pz = Math.cos(a) * (rz + ripple) - 0.03
      const col = pigment(RAMPS.poncho, 0.32 + 0.38 * (1 - t) + 0.12 * Math.sin(a * 3))
      s.dot([px, y, pz], [Math.sin(a), 0.22, Math.cos(a)], 0.058, col, {
        thickness: 0.40,
        shape: 1,
        group: GUNSLINGER_GROUPS.CAPE,
      })
    }
  }

  // Long weathered duster coat panels hanging down the back & outer flanks (y: 1.38 -> 0.24)
  const coatRows = 16
  for (let r = 0; r <= coatRows; r++) {
    const t = r / coatRows
    const y = 1.38 - t * 1.14
    const flare = 0.34 + t * 0.24
    const depth = 0.23 + t * 0.13
    // Wrap from right-front flank around the entire back to left-front flank (open in front for standoff legs!)
    const segs = 24
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const angle = 0.62 + u * (TAU - 1.24) // 0 is +Z front, PI is -Z back!
      const billow = Math.sin(u * Math.PI * 4 + t * 2.5) * 0.028 * t
      const px = Math.sin(angle) * (flare + billow)
      const pz = Math.cos(angle) * (depth + billow) - 0.05
      const col = pigment(RAMPS.dusterCoat, 0.26 + 0.40 * (1 - t * 0.55) + 0.10 * rand())
      s.dot([px, y, pz], [Math.sin(angle), 0.06, Math.cos(angle)], 0.064, col, {
        thickness: 0.36,
        shape: 1,
        group: GUNSLINGER_GROUPS.CAPE,
      })
    }
  }

  // === 3. HEAD & WIDE-BRIMMED COWBOY HAT GROUP ===
  s.defaultGroup = GUNSLINGER_GROUPS.HEAD_HAT
  // Solid 360° head
  s.oval([0, 1.98, 0.02], [0.155, 0.185, 0.165], pigment(RAMPS.skinTone, 0.52), {
    step: 0.028,
    shape: 0,
    group: GUNSLINGER_GROUPS.HEAD_HAT,
  })
  // Rugged dark beard / jaw shadow & intense squinted brow
  s.oval([0, 1.90, 0.075], [0.13, 0.085, 0.12], 0x261a12, {
    step: 0.026,
    shape: 0,
    group: GUNSLINGER_GROUPS.HEAD_HAT,
  })
  // Glowing intense duel eyes beneath hat brim
  s.dot([-0.055, 2.00, 0.175], [0, 0, 1], 0.024, 0xffd27a, {
    thickness: 0.7,
    shape: 0,
    emissive: 0.95,
    group: GUNSLINGER_GROUPS.HEAD_HAT,
  })
  s.dot([0.055, 2.00, 0.175], [0, 0, 1], 0.024, 0xffd27a, {
    thickness: 0.7,
    shape: 0,
    emissive: 0.95,
    group: GUNSLINGER_GROUPS.HEAD_HAT,
  })

  // Wide-brimmed Wild West cowboy hat with upturned side curls & pinched crown!
  const brimRings = 5
  for (let r = 1; r <= brimRings; r++) {
    const frac = r / brimRings
    const radX = 0.16 + frac * 0.28
    const radZ = 0.17 + frac * 0.26
    const segs = 28
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const sideCurl = Math.pow(Math.abs(Math.sin(a)), 2) * 0.075 * frac
      const frontDip = -Math.max(0, Math.cos(a)) * 0.045 * frac
      const px = Math.sin(a) * radX
      const pz = Math.cos(a) * radZ + 0.01
      const py = 2.085 + sideCurl + frontDip
      const col = pigment(RAMPS.hatFelt, 0.35 + 0.35 * frac)
      s.dot([px, py, pz], [0, 1, 0], 0.046, col, {
        thickness: 0.28,
        shape: 1,
        group: GUNSLINGER_GROUPS.HEAD_HAT,
      })
    }
  }
  // Pinched cowboy hat crown
  for (let l = 0; l <= 7; l++) {
    const t = l / 7
    const y = 2.09 + t * 0.21
    const pinch = 1 - t * 0.22
    const segs = 22
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const sidePinch = 1 - 0.18 * t * Math.abs(Math.sin(a)) * Math.max(0, Math.cos(a))
      const px = Math.sin(a) * 0.165 * pinch * sidePinch
      const pz = Math.cos(a) * 0.185 * pinch + 0.01
      const col = l === 1 ? pigment(RAMPS.leatherBelt, 0.72) : pigment(RAMPS.hatFelt, 0.42 + 0.3 * t)
      s.dot([px, y, pz], [Math.sin(a), 0.2, Math.cos(a)], 0.040, col, {
        thickness: 0.44,
        shape: 1,
        group: GUNSLINGER_GROUPS.HEAD_HAT,
      })
    }
  }
  // Crown top crease
  s.oval([0, 2.30, 0.01], [0.115, 0.032, 0.135], pigment(RAMPS.hatFelt, 0.52), {
    step: 0.032,
    shape: 1,
    group: GUNSLINGER_GROUPS.HEAD_HAT,
  })

  // === 4. RIGHT ARM + REVOLVER (built pointing forward +Z from right shoulder pivot [-0.38, 1.66, 0.04]) ===
  // When animated in GunslingerArena, rotating around ARM_R pitch/yaw easily drops arm to hip holster OR aims forward!
  const buildRevolverArm = (pivot: Vec3, group: number) => {
    s.defaultGroup = group
    const [px, py, pz] = pivot
    // Upper arm + forearm pointing forward (+Z) from shoulder pivot
    s.tube(
      (t) => [px, py - 0.04 * Math.sin(t * Math.PI), pz + t * 0.56],
      (t) => 0.096 - 0.030 * t,
      (t) => (t < 0.72 ? pigment(RAMPS.dusterCoat, 0.48 + 0.18 * t) : pigment(RAMPS.tanShirt, 0.56)),
      { step: 0.030, shape: 1, group },
    )
    // Gloved gunslinger hand gripping revolver
    s.oval([px, py - 0.02, pz + 0.58], [0.062, 0.060, 0.075], pigment(RAMPS.leatherBoot, 0.55), {
      step: 0.024,
      shape: 0,
      group,
    })
    // Detailed 6-shooter revolver pointing forward (+Z)
    buildRevolver(s, [px, py - 0.02, pz + 0.60], group)
  }

  buildRevolverArm(GUNSLINGER_PIVOTS.ARM_R, GUNSLINGER_GROUPS.ARM_R_GUN)
  buildRevolverArm(GUNSLINGER_PIVOTS.ARM_L, GUNSLINGER_GROUPS.ARM_L_GUN)
  s.defaultGroup = GUNSLINGER_GROUPS.STATIC
}

function buildTumbleweed(s: KittSurface, rand: () => number) {
  s.defaultGroup = GUNSLINGER_GROUPS.TUMBLEWEED
  const r = 0.25
  // Interwoven gnarled desert twig rings forming a classic rolling tumbleweed!
  for (let ring = 0; ring < 9; ring++) {
    const tiltX = (ring / 9) * Math.PI + rand() * 0.4
    const tiltY = (ring * 1.17) % TAU
    const cX = Math.cos(tiltX)
    const sX = Math.sin(tiltX)
    const cY = Math.cos(tiltY)
    const sY = Math.sin(tiltY)
    const pts = 14
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * TAU
      const rad = r * (0.72 + 0.34 * rand())
      const x0 = Math.cos(a) * rad
      const y0 = Math.sin(a) * rad
      const z0 = (rand() - 0.5) * 0.06
      const y1 = y0 * cX - z0 * sX
      const z1 = y0 * sX + z0 * cX
      const x2 = x0 * cY + z1 * sY
      const z2 = -x0 * sY + z1 * cY
      s.dot([x2, y1, z2], [x2, y1, z2], 0.026, pigment(RAMPS.scrubGrass, 0.28 + 0.45 * rand()), {
        thickness: 0.72,
        shape: 0,
        group: GUNSLINGER_GROUPS.TUMBLEWEED,
      })
    }
  }
  s.defaultGroup = GUNSLINGER_GROUPS.STATIC
}

function buildWesternGlows(s: KittSurface) {
  // Warm golden porch oil-lantern halos (LANTERN_GLOW group -> brightness scaled by uSideLight!)
  for (const pos of PORCH_LANTERN_POSITIONS) {
    s.glow(pos, [0.46, 0.46, 0.46], 0xffa838, 0.30, { group: GUNSLINGER_GROUPS.LANTERN_GLOW, additive: 1 })
  }
  // Blazing golden high-noon desert sun corona in upper-left rear sky
  s.glow([-2.72, 2.15, -3.65], [1.25, 1.15, 0.50], 0xffcc62, 0.34, { group: GUNSLINGER_GROUPS.STATIC, additive: 1 })
  // Subtle sunlit desert dust warmth floating along the rear horizon
  s.glow([0, 0.75, -3.45], [2.45, 0.65, 0.95], 0xe8a864, 0.10, { group: GUNSLINGER_GROUPS.STATIC, additive: 1 })
}
