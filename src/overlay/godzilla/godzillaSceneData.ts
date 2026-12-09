// Godzilla (Kaiju-Kuningas) Dense Coastal Metropolis Raid Arena procedural Gaussian splat builder
// Matches Pirstale Varjolukki oval tabletop (seaRadii = [3.7238, 4.6764], exponent = 2)
// - Dense modern metropolis skyline (8 tall curtain-wall skyscrapers on both sides, 2 collapsible intro towers!)
// - ONLY 2 flaming iron hazard torches right at the center of the table on both sides (`z = 0.0`)!
// - RAZOR-SHARP chiseled MonsterVerse Godzilla built from angular faceted armor slabs (`shape: 1` EVERYWHERE,
//   ZERO round blobs/balls, seamlessly fused pelvis-to-thigh hips, angular bent clawed arms, wedge crocodilian skull,
//   jagged stepped dorsal crystal fins & articulated tail!)

import { GODZILLA_BASE_Z } from '../../cards/godzillaCombat.mjs'
import { seaRadii } from '../ikiTurso/SeaFloatMotion'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../kitt/kittSurface'

export const GODZILLA_GROUPS = {
  STATIC: 0,
  BODY: 1,
  HEAD: 2,
  JAW: 3,
  LEG_R: 4,
  LEG_L: 5,
  TAIL: 6,
  CITY_LIGHTS: 7,
  DORSAL_SPINES: 8,
  ARM_R: 9,
  ARM_L: 10,
  COLLAPSE_L: 11,
  COLLAPSE_R: 12,
} as const

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]
export { GODZILLA_BASE_Z }

export const GODZILLA_PIVOTS = {
  HEAD: [0, 2.38, 0.24] as Vec3,
  JAW: [0, 2.34, 0.42] as Vec3,
  LEG_R: [-0.36, 1.06, 0.04] as Vec3,
  LEG_L: [0.36, 1.06, 0.04] as Vec3,
  ARM_R: [-0.46, 1.84, 0.14] as Vec3,
  ARM_L: [0.46, 1.84, 0.14] as Vec3,
  TAIL: [0, 0.86, -0.34] as Vec3,
  MOUTH_LOCAL: [0, 2.34, 0.84] as Vec3,
  COLLAPSE_L: [-2.12, 0.0, -1.68] as Vec3,
  COLLAPSE_R: [2.12, 0.0, -1.62] as Vec3,
}

export type CityBuildingDef = {
  pos: Vec3
  size: Vec3
  yaw: number
  group: number
  style: 'glass' | 'concrete' | 'ribbed'
}

// 6 tall flanking modern skyscrapers behind the card arc & center torches (front card arc stays 100% clear!)
export const CITY_BUILDINGS: CityBuildingDef[] = [
  { pos: [-2.72, 1.72, -0.82], size: [0.92, 3.44, 1.08], yaw: 0.12, group: GODZILLA_GROUPS.STATIC, style: 'glass' },
  { pos: [2.72, 1.76, -0.80], size: [0.94, 3.52, 1.10], yaw: -0.12, group: GODZILLA_GROUPS.STATIC, style: 'glass' },
  { pos: [-2.12, 1.28, -1.72], size: [0.76, 2.56, 0.88], yaw: 0.18, group: GODZILLA_GROUPS.COLLAPSE_L, style: 'concrete' },
  { pos: [2.12, 1.34, -1.66], size: [0.78, 2.68, 0.90], yaw: -0.18, group: GODZILLA_GROUPS.COLLAPSE_R, style: 'concrete' },
  { pos: [-2.02, 1.15, -2.78], size: [0.82, 2.30, 0.92], yaw: 0.25, group: GODZILLA_GROUPS.STATIC, style: 'ribbed' },
  { pos: [2.02, 1.20, -2.75], size: [0.84, 2.40, 0.94], yaw: -0.25, group: GODZILLA_GROUPS.STATIC, style: 'ribbed' },
]

// Single pair of blazing torches/braziers right at the outer-center of the table on both sides (`z = 0.08`)!
export const CITY_LIGHT_POSITIONS: Vec3[] = [
  [-2.62, 1.18, 0.08],
  [2.62, 1.18, 0.08],
]

const RAMPS = {
  asphalt: [0x1c2026, 0x3b424d],
  concrete: [0x4c545e, 0x8d96a2],
  concreteDark: [0x262b33, 0x525a66],
  glassTower: [0x24313d, 0x5d7284],
  harborWater: [0x0c1e2e, 0x1d435c],
  hazardYellow: [0xa87a14, 0xffd24a],
  windowWarm: [0xb8681c, 0xffcc62],
  windowCyan: [0x1c7fa8, 0x7ae8ff],
  torchFlame: [0xff6a1c, 0xffe48a],
  kaijuHide: [0x151b20, 0x38434d],
  kaijuScales: [0x222a32, 0x4b5864],
  kaijuBelly: [0x29333c, 0x566470],
  spineBone: [0x283844, 0x6f96ad],
  spineAtomic: [0x1ea8e8, 0x8ef7ff],
  toothIvory: [0xb8b09c, 0xf2ebd8],
  eyeAmber: [0xff8c1a, 0xffe46b],
} as const

export function insideCityOval(x: number, z: number, scale = 1.0) {
  const rx = TABLE_RX * scale
  const rz = TABLE_RZ * scale
  return (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1.0
}

export function cityFloorHeight(x: number, z: number) {
  const waterDip = clamp((-z - 3.35) / 1.15, 0, 1)
  const crack = Math.sin(x * 5.8 + z * 4.2) * 0.0045
  return -0.045 - waterDip * 0.10 + crack
}

let cachedCloud: KittDioramaCloud | undefined

export function getGodzillaDioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildGodzillaDioramaCloud(1954)
  return cachedCloud
}

function buildGodzillaDioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  const rand = s.rand

  // 1. CRACKED METROPOLIS ASPHALT STREET, HARBOR EDGE & CONCRETE RIM
  buildCityTabletop(s, rand)

  // 2. DENSE FLANKING MODERN SKYSCRAPERS (8 TOWERS, 2 COLLAPSIBLE) & 2 CENTER TORCHES
  buildRuinedMetropolis(s, rand)

  // 3. RAZOR-SHARP FACETED MONSTERVERSE GODZILLA (SEAMLESS FUSED HIPS/LEGS, ZERO ROUND BLOBS!)
  buildGodzillaBoss(s)

  // 4. CENTER TORCH & ATOMIC HORIZON GLOWS
  buildCityGlows(s)

  return s.finish(
    new Set([
      GODZILLA_GROUPS.BODY,
      GODZILLA_GROUPS.HEAD,
      GODZILLA_GROUPS.JAW,
      GODZILLA_GROUPS.LEG_R,
      GODZILLA_GROUPS.LEG_L,
      GODZILLA_GROUPS.TAIL,
      GODZILLA_GROUPS.DORSAL_SPINES,
      GODZILLA_GROUPS.ARM_R,
      GODZILLA_GROUPS.ARM_L,
    ]),
  )
}

function buildCityTabletop(s: KittSurface, rand: () => number) {
  s.defaultGroup = GODZILLA_GROUPS.STATIC
  const STEP = 0.092

  for (let row = -Math.ceil(TABLE_RZ / STEP); row <= Math.ceil(TABLE_RZ / STEP); row++) {
    for (let col = -Math.ceil(TABLE_RX / STEP); col <= Math.ceil(TABLE_RX / STEP); col++) {
      const x = col * STEP + (rand() - 0.5) * 0.012
      const z = row * STEP + (rand() - 0.5) * 0.012
      const r2 = (x * x) / (TABLE_RX * TABLE_RX) + (z * z) / (TABLE_RZ * TABLE_RZ)
      if (r2 > 0.995) continue

      const y = cityFloorHeight(x, z)
      const isHarbor = z < -3.35
      const isRoadCenterDash = !isHarbor && Math.abs(x) < 0.08 && Math.sin(z * 3.8) > 0.15
      const isSidewalk = !isHarbor && Math.abs(x) > 1.85
      const isImpactCrack = Math.abs(Math.hypot(x, z - GODZILLA_BASE_Z) - 1.15) < 0.065

      let colHex = isHarbor
        ? pigment(RAMPS.harborWater, 0.35 + 0.4 * rand())
        : isRoadCenterDash
          ? pigment(RAMPS.hazardYellow, 0.72)
          : isSidewalk
            ? pigment(RAMPS.concrete, 0.35 + 0.3 * rand())
            : pigment(RAMPS.asphalt, 0.32 + 0.36 * rand())
      let emissive = 0
      if (isImpactCrack && !isHarbor) {
        colHex = mixColor(colHex, 0x3ad8ff, 0.55)
        emissive = 0.35
      }
      if (r2 > 0.87) {
        colHex = mixColor(colHex, pigment(RAMPS.concreteDark, 0.45), clamp((r2 - 0.87) / 0.13, 0, 1) * 0.65)
      }

      s.dot([x, y, z], [0, 1, 0], STEP * 0.96, colHex, { thickness: 0.16, shape: 0, emissive })
    }
  }

  // Smooth round-splat concrete & steel foundation rim around the oval tabletop (zero sawtooth edges!)
  const rimSegs = 160
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * TAU
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const rx = TABLE_RX * 0.986
    const rz = TABLE_RZ * 0.986
    const x = cos * rx
    const z = sin * rz
    const topY = cityFloorHeight(x * 0.97, z * 0.97)
    const outN: Vec3 = [cos / rx, -0.18, sin / rz]
    for (let layer = 0; layer < 4; layer++) {
      const ly = topY - 0.025 - layer * 0.085
      const inset = 1 - layer * 0.011
      const c = pigment(RAMPS.concreteDark, 0.58 - layer * 0.12 + 0.1 * rand())
      s.dot([x * inset, ly, z * inset], outN, 0.118 - layer * 0.01, c, { thickness: 0.44, shape: 0 })
    }
  }
}

function buildRuinedMetropolis(s: KittSurface, rand: () => number) {
  // 8 dense flanking skyscrapers with sharp vertical mullions & curtain-wall windows
  CITY_BUILDINGS.forEach((b, bIdx) => {
    const grp = b.group
    s.defaultGroup = grp
    const [cx, , cz] = b.pos
    const [w, h, l] = b.size
    const baseY = cityFloorHeight(cx, cz)
    const side = cx < 0 ? -1 : 1
    const cosY = Math.cos(b.yaw)
    const sinY = Math.sin(b.yaw)
    const toWorld = (lx: number, ly: number, lz: number): Vec3 => [
      cx + lx * cosY + lz * sinY,
      baseY + ly,
      cz - lx * sinY + lz * cosY,
    ]

    const bodyRamp = b.style === 'glass' ? RAMPS.glassTower : b.style === 'ribbed' ? RAMPS.concrete : RAMPS.concreteDark
    s.block([cx, baseY + h * 0.5, cz], [w, h, l], bodyRamp, {
      step: 0.098,
      yaw: b.yaw,
      shape: 1,
      skipBottom: true,
      group: grp,
    })

    const wallX = -side * (w * 0.5 + 0.022)
    for (const rFrac of [-0.42, -0.14, 0.14, 0.42]) {
      s.block(toWorld(wallX, h * 0.5, rFrac * l), [0.045, h, 0.055], RAMPS.concrete, {
        step: 0.085,
        yaw: b.yaw,
        shape: 1,
        skipBottom: true,
        group: grp,
      })
    }

    if (bIdx % 2 === 0) {
      s.block(toWorld(0, h + 0.14, 0), [w * 0.62, 0.28, l * 0.58], RAMPS.concreteDark, {
        step: 0.08,
        yaw: b.yaw,
        shape: 1,
        skipBottom: false,
        group: grp,
      })
    } else {
      for (let k = 0; k < 4; k++) {
        const kz = (-0.36 + k * 0.24) * l
        const chH = 0.14 + ((k * 31 + bIdx * 11) % 3) * 0.10
        s.block(toWorld(-side * w * 0.16, h + chH * 0.5, kz), [w * 0.52, chH, l * 0.22], RAMPS.concreteDark, {
          step: 0.075,
          yaw: b.yaw,
          shape: 1,
          skipBottom: false,
          group: grp,
        })
      }
    }

    const rows = Math.min(6, Math.floor((h - 0.35) / 0.40))
    for (let row = 0; row < rows; row++) {
      const wy = 0.38 + row * 0.40
      for (let col = -1; col <= 1; col++) {
        const wz = col * (l * 0.28)
        const lit = rand() > 0.36
        const winCol = !lit
          ? [0x111822, 0x1c2632]
          : (row + col + bIdx) % 3 === 0
            ? RAMPS.windowCyan
            : RAMPS.windowWarm
        s.block(toWorld(wallX - side * 0.01, wy, wz), [0.04, 0.20, 0.17], winCol, {
          step: 0.058,
          yaw: b.yaw,
          shape: 1,
          emissive: lit ? 0.68 : 0,
          skipBottom: false,
          group: grp,
        })
      }
      for (const fx of [-0.24, 0.24]) {
        const lit = rand() > 0.40
        const winCol = !lit ? [0x101620, 0x1a222c] : (row + bIdx) % 2 === 0 ? RAMPS.windowCyan : RAMPS.windowWarm
        s.block(toWorld(fx * w, wy, l * 0.5 + 0.02), [0.16, 0.19, 0.04], winCol, {
          step: 0.058,
          yaw: b.yaw,
          shape: 1,
          emissive: lit ? 0.64 : 0,
          skipBottom: false,
          group: grp,
        })
      }
    }
  })

  s.defaultGroup = GODZILLA_GROUPS.STATIC
  // Sharp angular shattered concrete rubble blocks along street edges (ZERO round ovals!)
  const rubbleBlocks: { pos: Vec3; size: Vec3; yaw: number }[] = [
    { pos: [-1.84, 0.10, 0.92], size: [0.34, 0.20, 0.24], yaw: 0.4 },
    { pos: [1.88, 0.11, 0.96], size: [0.36, 0.22, 0.26], yaw: -0.35 },
    { pos: [-1.72, 0.09, -1.08], size: [0.30, 0.18, 0.22], yaw: 0.6 },
    { pos: [1.76, 0.10, -1.12], size: [0.32, 0.20, 0.24], yaw: -0.5 },
  ]
  for (const rb of rubbleBlocks) {
    if (!insideCityOval(rb.pos[0], rb.pos[2], 0.94)) continue
    const fy = cityFloorHeight(rb.pos[0], rb.pos[2])
    s.block([rb.pos[0], fy + rb.size[1] * 0.5, rb.pos[2]], rb.size, RAMPS.concrete, {
      step: 0.052,
      yaw: rb.yaw,
      shape: 1,
      skipBottom: true,
    })
  }

  // ONLY 2 blazing steel-iron torches (`soihdut`) right at the middle of both sides (`z = 0.0`, controlled by Sivuvalot!)
  for (const pos of CITY_LIGHT_POSITIONS) {
    const floorY = cityFloorHeight(pos[0], pos[2])
    s.defaultGroup = GODZILLA_GROUPS.STATIC
    s.block([pos[0], floorY + 0.06, pos[2]], [0.24, 0.12, 0.24], RAMPS.concreteDark, { step: 0.045, shape: 1, skipBottom: true })
    s.block([pos[0], floorY + (pos[1] - floorY) * 0.5, pos[2]], [0.065, pos[1] - floorY - 0.10, 0.065], RAMPS.concreteDark, { step: 0.042, shape: 1, skipBottom: true })
    s.block([pos[0], pos[1] - 0.04, pos[2]], [0.22, 0.12, 0.22], RAMPS.concreteDark, { step: 0.040, shape: 1, skipBottom: false })
    for (const [cx, cz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) {
      s.block([pos[0] + cx, pos[1] + 0.05, pos[2] + cz], [0.028, 0.14, 0.028], RAMPS.concreteDark, { step: 0.028, shape: 1, skipBottom: false })
    }
    s.defaultGroup = GODZILLA_GROUPS.CITY_LIGHTS
    s.block([pos[0], pos[1] + 0.09, pos[2]], [0.13, 0.14, 0.13], RAMPS.torchFlame, {
      step: 0.032,
      shape: 1,
      emissive: 1.65,
      group: GODZILLA_GROUPS.CITY_LIGHTS,
    })
    s.block([pos[0], pos[1] + 0.22, pos[2]], [0.075, 0.15, 0.075], RAMPS.torchFlame, {
      step: 0.026,
      shape: 1,
      emissive: 1.85,
      group: GODZILLA_GROUPS.CITY_LIGHTS,
    })
    s.defaultGroup = GODZILLA_GROUPS.STATIC
  }
}

function buildGodzillaBoss(s: KittSurface) {
  // === 1. SCULPTED ORGANIC-BEVELED TORSO, SEAMLESSLY FUSED HIPS & PYRAMIDAL NECK (BODY) ===
  // Smoothly rounded muscular MonsterVerse core with chiseled belly scutes & beveled armor — NOT boxy, NOT a blob!
  s.defaultGroup = GODZILLA_GROUPS.BODY

  // Wide fused pelvis/hip bridge seamlessly anchoring BOTH thighs (ZERO detached gaps!)
  s.oval([0, 0.96, 0.02], [0.56, 0.28, 0.38], pigment(RAMPS.kaijuHide, 0.34), { step: 0.040, shape: 1, group: GODZILLA_GROUPS.BODY })
  // Muscular tapered organic torso -> broad sloping shoulders -> thick pyramidal crocodilian neck (y: 0.86 -> 2.38)
  s.tube(
    (t) => [0, 0.86 + t * 1.52, -0.02 + t * 0.24],
    (t) => {
      if (t < 0.25) return 0.50 - 0.06 * (t / 0.25) // Wide fused pelvis
      if (t < 0.62) return 0.44 + 0.09 * Math.sin(((t - 0.25) / 0.37) * Math.PI) // Muscular V-chest & shoulders
      const u = (t - 0.62) / 0.38
      return 0.45 * (1 - u) + 0.20 * u // Thick pyramidal crocodilian neck!
    },
    (t, a) => {
      const belly = Math.cos(a) > 0.50
      const scute = 0.08 * Math.sin(t * 28)
      return belly
        ? pigment(RAMPS.kaijuBelly, 0.46 + 0.24 * Math.cos(a) + scute)
        : pigment(RAMPS.kaijuHide, 0.26 + 0.36 * t + scute)
    },
    { step: 0.042, shape: 1, group: GODZILLA_GROUPS.BODY },
  )
  // Beveled sloping shoulder-trapezius muscles framing the pyramidal neck
  for (const side of [-1, 1] as const) {
    s.tube(
      (t) => [side * (0.20 + t * 0.30), 2.12 - t * 0.30, 0.14 - t * 0.02],
      (t) => 0.16 + 0.05 * Math.sin(t * Math.PI),
      (t) => pigment(RAMPS.kaijuScales, 0.34 + 0.28 * t),
      { step: 0.036, shape: 1, group: GODZILLA_GROUPS.BODY },
    )
  }
  // Subtle terraced crocodilian belly armor plates down front center
  for (let i = 0; i < 6; i++) {
    const ty = 1.02 + i * 0.19
    const tz = 0.34 + i * 0.022
    const tw = 0.42 - Math.abs(i - 2.5) * 0.04
    s.block([0, ty, tz], [tw, 0.10, 0.08], RAMPS.kaijuBelly, {
      step: 0.034,
      shape: 1,
      skipBottom: false,
      group: GODZILLA_GROUPS.BODY,
    })
  }

  // === 2. CHISELED ANGULAR ARMORED KAIJU LEGS & 3-TOED CLAWED FEET (LEG_R = -X, LEG_L = +X — NOT ROUND!) ===
  for (const [side, group] of [
    [-1, GODZILLA_GROUPS.LEG_R],
    [1, GODZILLA_GROUPS.LEG_L],
  ] as const) {
    s.defaultGroup = group
    // Deeply embedded angular hip joint seamlessly fused into pelvis
    s.block([side * 0.36, 1.00, 0.04], [0.36, 0.34, 0.48], RAMPS.kaijuHide, {
      step: 0.038,
      yaw: -side * 0.12,
      shape: 1,
      skipBottom: false,
      group,
    })
    // Chiseled angular muscular thigh armor slab with beveled flank plate
    s.block([side * 0.44, 0.72, 0.10], [0.36, 0.36, 0.44], RAMPS.kaijuScales, {
      step: 0.036,
      yaw: -side * 0.16,
      shape: 1,
      skipBottom: false,
      group,
    })
    // Sharp angular armored knee ridge + faceted tapered shin
    s.block([side * 0.46, 0.45, 0.16], [0.28, 0.30, 0.34], RAMPS.kaijuHide, {
      step: 0.034,
      yaw: -side * 0.10,
      shape: 1,
      skipBottom: false,
      group,
    })
    s.block([side * 0.47, 0.22, 0.14], [0.26, 0.22, 0.32], RAMPS.kaijuScales, {
      step: 0.032,
      shape: 1,
      skipBottom: false,
      group,
    })
    // Heavy angular armored foot + 3 razor clawed toes planted flat on asphalt
    s.block([side * 0.47, 0.09, 0.22], [0.34, 0.14, 0.40], RAMPS.kaijuHide, {
      step: 0.032,
      shape: 1,
      skipBottom: true,
      group,
    })
    for (const toeOff of [-0.11, 0, 0.11]) {
      s.block([side * 0.47 + toeOff, 0.07, 0.45], [0.075, 0.095, 0.15], RAMPS.kaijuScales, {
        step: 0.024,
        shape: 1,
        skipBottom: true,
        group,
      })
      s.block([side * 0.47 + toeOff, 0.055, 0.56], [0.048, 0.068, 0.11], RAMPS.toothIvory, {
        step: 0.020,
        shape: 1,
        skipBottom: true,
        group,
      })
    }
  }

  // === 3. SMOOTH MUSCULAR BENT KAIJU ARMS WITH CLAWS (ARM_R = 9, ARM_L = 10 — SEAMLESS SHOULDER SOCKET!) ===
  for (const [side, group] of [
    [-1, GODZILLA_GROUPS.ARM_R],
    [1, GODZILLA_GROUPS.ARM_L],
  ] as const) {
    s.defaultGroup = group
    // Rounded muscular upper arm seated deep into shoulder -> bent muscular forearm -> clawed fist
    s.tube(
      (t) => [side * (0.44 + t * 0.38), 1.82 - t * 0.34, 0.14 + t * 0.16],
      (t) => 0.165 - 0.03 * t,
      (t) => pigment(RAMPS.kaijuHide, 0.32 + 0.32 * t),
      { step: 0.034, shape: 1, group },
    )
    s.tube(
      (t) => [side * (0.82 + t * 0.14), 1.48 - t * 0.28, 0.30 + t * 0.36],
      (t) => 0.135 - 0.032 * t,
      (t) => pigment(RAMPS.kaijuScales, 0.34 + 0.34 * t),
      { step: 0.032, shape: 1, group },
    )
    s.oval([side * 0.96, 1.18, 0.66], [0.10, 0.09, 0.11], pigment(RAMPS.kaijuScales, 0.42), { step: 0.028, shape: 1, group })
    for (const cOff of [-0.064, -0.021, 0.021, 0.064]) {
      s.block([side * 0.96 + cOff, 1.12, 0.79], [0.030, 0.052, 0.12], RAMPS.toothIvory, {
        step: 0.020,
        shape: 1,
        skipBottom: false,
        group,
      })
    }
  }

  // === 4. SWEEPING ORGANIC TAPERED ARMORED TAIL (TAIL) ===
  s.defaultGroup = GODZILLA_GROUPS.TAIL
  s.tube(
    (t) => [
      Math.sin(t * Math.PI * 1.15) * 0.48 * t,
      0.82 * (1 - t * 0.76) + 0.12 * Math.sin(t * Math.PI),
      -0.30 - t * 1.88,
    ],
    (t) => 0.32 * (1 - 0.80 * t),
    (t) => pigment(RAMPS.kaijuHide, 0.28 + 0.36 * (1 - t) + 0.08 * Math.sin(t * 24)),
    { step: 0.042, shape: 1, group: GODZILLA_GROUPS.TAIL },
  )

  // === 5. LONGER SQUARED CROCODILIAN HEAD (HEAD) & ELONGATED HINGED ROARING JAW (JAW) ===
  s.defaultGroup = GODZILLA_GROUPS.HEAD
  // Angular armored cranium block
  s.block([0, 2.50, 0.32], [0.34, 0.26, 0.36], RAMPS.kaijuHide, { step: 0.030, shape: 1, skipBottom: false, group: GODZILLA_GROUPS.HEAD })
  // Elongated squared crocodilian upper snout!
  s.block([0, 2.48, 0.68], [0.25, 0.16, 0.46], RAMPS.kaijuScales, { step: 0.028, shape: 1, skipBottom: false, group: GODZILLA_GROUPS.HEAD })
  // Sharp armored scowling brow overhang slabs & fierce glowing amber slit eyes
  for (const side of [-1, 1] as const) {
    s.block([side * 0.14, 2.59, 0.48], [0.09, 0.07, 0.34], RAMPS.kaijuHide, { step: 0.024, shape: 1, skipBottom: false, group: GODZILLA_GROUPS.HEAD })
    s.dot([side * 0.14, 2.52, 0.54], [side * 0.45, 0.15, 0.88], 0.034, pigment(RAMPS.eyeAmber, 0.90), {
      thickness: 0.72,
      shape: 1,
      emissive: 1.50,
      group: GODZILLA_GROUPS.HEAD,
    })
  }
  // Sharp jagged upper ivory fangs along extended squared snout
  for (const fx of [-0.10, -0.05, 0, 0.05, 0.10]) {
    s.block([fx, 2.36, 0.88 - Math.abs(fx) * 0.55], [0.026, 0.075, 0.026], RAMPS.toothIvory, {
      step: 0.018,
      shape: 1,
      skipBottom: false,
      group: GODZILLA_GROUPS.HEAD,
    })
  }
  // Glowing atomic throat core inside mouth (ignites blazing cyan when uAtomicCharge > 0!)
  s.defaultGroup = GODZILLA_GROUPS.DORSAL_SPINES
  s.block([0, 2.38, 0.60], [0.16, 0.12, 0.22], RAMPS.spineAtomic, {
    step: 0.026,
    shape: 1,
    emissive: 0.38,
    skipBottom: false,
    group: GODZILLA_GROUPS.DORSAL_SPINES,
  })

  // Hinged Elongated Squared Lower Jaw (JAW group -> rotates open wide for Atomic Breath Laser & Sky Roar!)
  s.defaultGroup = GODZILLA_GROUPS.JAW
  s.block([0, 2.28, 0.64], [0.23, 0.11, 0.46], RAMPS.kaijuBelly, {
    step: 0.028,
    shape: 1,
    skipBottom: false,
    group: GODZILLA_GROUPS.JAW,
  })
  for (const fx of [-0.09, -0.045, 0.045, 0.09]) {
    s.block([fx, 2.35, 0.85 - Math.abs(fx) * 0.55], [0.024, 0.068, 0.024], RAMPS.toothIvory, {
      step: 0.018,
      shape: 1,
      skipBottom: false,
      group: GODZILLA_GROUPS.JAW,
    })
  }

  // === 6. 3 ROWS OF RAZOR-SHARP JAGGED CRYSTAL DORSAL FIN PLATES (DORSAL_SPINES = 8 — STEPPED BLOCK SHARDS!) ===
  s.defaultGroup = GODZILLA_GROUPS.DORSAL_SPINES
  const spineCount = 11
  for (let i = 0; i < spineCount; i++) {
    const t = i / (spineCount - 1)
    const baseY = 2.36 - t * 1.62
    const baseZ = -0.04 - t * 0.72
    const plateH = 0.24 + Math.sin(t * Math.PI) * 0.40
    // Tall jagged stepped center blade (base shard -> razor atomic tip!)
    s.block([0, baseY + plateH * 0.28, baseZ - plateH * 0.32], [0.09, plateH * 0.55, plateH * 0.62], RAMPS.spineBone, {
      step: 0.032,
      shape: 1,
      emissive: 0.26,
      skipBottom: false,
      group: GODZILLA_GROUPS.DORSAL_SPINES,
    })
    s.block([0, baseY + plateH * 0.62, baseZ - plateH * 0.66], [0.055, plateH * 0.44, plateH * 0.48], RAMPS.spineAtomic, {
      step: 0.028,
      shape: 1,
      emissive: 0.45,
      skipBottom: false,
      group: GODZILLA_GROUPS.DORSAL_SPINES,
    })
    // Flanking left & right sharp angular secondary fins
    for (const side of [-1, 1] as const) {
      s.block(
        [side * 0.20, baseY + plateH * 0.34, baseZ - plateH * 0.38],
        [0.06, plateH * 0.44, plateH * 0.46],
        RAMPS.spineAtomic,
        { step: 0.032, yaw: side * 0.28, shape: 1, emissive: 0.32, skipBottom: false, group: GODZILLA_GROUPS.DORSAL_SPINES },
      )
    }
  }
  s.defaultGroup = GODZILLA_GROUPS.STATIC
}

function buildCityGlows(s: KittSurface) {
  // Center torch warm-fire halos (CITY_LIGHTS -> scaled cleanly by Sivuvalot uSideLight!)
  for (const pos of CITY_LIGHT_POSITIONS) {
    s.glow([pos[0], pos[1] + 0.16, pos[2]], [0.55, 0.55, 0.55], 0xff6e24, 0.36, {
      group: GODZILLA_GROUPS.CITY_LIGHTS,
      additive: 1,
    })
  }
  // Eerie cyan atomic mist along the open misty harbor horizon behind Godzilla
  s.glow([0, 1.05, -3.55], [2.85, 1.05, 0.95], 0x2692c8, 0.18, { group: GODZILLA_GROUPS.STATIC, additive: 1 })
}
