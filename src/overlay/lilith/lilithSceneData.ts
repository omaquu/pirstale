// Lilith (Diablo 4 Crimson Cathedral / Verinen Temppeli) Raid Arena procedural Gaussian splat builder
// Matches Pirstale Varjolukki oval tabletop (seaRadii = [3.7238, 4.6764], exponent = 2)
// - Blood-stained obsidian & crimson marble cathedral floor with occult blood-sigil inlay & carved gothic rim
// - Half-height curved gothic cathedral side walls from rear wall to midpoint (church nave feel!)
// - 2 pairs of towering gothic stone pillars, 3 rows of wooden church pews per side, 2 outer-edge blazing torches (Sivuvalot),
//   and monumental backlit crimson-amber Gothic Stained-Glass Rose Window directly behind Lilith!
// - Lilith uses the game's real 3D Player Hero (`Perusasu` + `goth-f` gothic outfit in LilithArena.tsx)
//   crowned with these articulated sweeping double-curved Diablo 4 horns (`HEAD`) & massive demonic bat wings (`WING_R`, `WING_L`)!

import { LILITH_BASE_Z } from '../../cards/lilithCombat.mjs'
import { seaRadii } from '../ikiTurso/SeaFloatMotion'
import { KittSurface, TAU, clamp, lerpVec, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../kitt/kittSurface'

export const LILITH_GROUPS = {
  STATIC: 0,
  BODY: 1,
  HEAD: 2,
  WING_R: 3,
  WING_L: 4,
  ARM_R: 5,
  ARM_L: 6,
  CANDLE_GLOW: 7,
} as const

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]
export { LILITH_BASE_Z }

// Pivots precisely calibrated to the real Player Hero (`Perusasu` at scale = 1.24 -> head crown ~2.04, shoulders ~1.64)!
export const LILITH_PIVOTS = {
  HEAD: [0, 1.88, -0.02] as Vec3,
  WING_R: [-0.19, 1.62, -0.14] as Vec3,
  WING_L: [0.19, 1.62, -0.14] as Vec3,
  ARM_R: [-0.24, 1.64, -0.04] as Vec3,
  ARM_L: [0.24, 1.64, -0.04] as Vec3,
}

// 2 pairs of gothic stone pillars (front-mid + rear framing the 3 rows of pews!)
export const CATHEDRAL_PILLARS: { pos: Vec3; radius: number; height: number }[] = [
  { pos: [-2.76, 0, -0.18], radius: 0.24, height: 2.75 },
  { pos: [2.76, 0, -0.18], radius: 0.24, height: 2.75 },
  { pos: [-2.36, 0, -2.18], radius: 0.28, height: 3.15 },
  { pos: [2.36, 0, -2.18], radius: 0.28, height: 3.15 },
]

// Single pair of blazing gothic iron torches moved closer to the outer rim at the table midpoint (`z = 0.0`)!
export const CANDELABRA_POSITIONS: Vec3[] = [
  [-3.12, 1.18, 0.08],
  [3.12, 1.18, 0.08],
]

// 3 rows of wooden church pews per side (6 pews total) neatly tucked between the pillars!
export const CATHEDRAL_PEWS: { pos: Vec3; size: Vec3 }[] = [
  { pos: [-2.40, 0.34, -0.58], size: [0.84, 0.68, 0.34] },
  { pos: [-2.36, 0.34, -1.14], size: [0.84, 0.68, 0.34] },
  { pos: [-2.24, 0.34, -1.68], size: [0.84, 0.68, 0.34] },
  { pos: [2.40, 0.34, -0.58], size: [0.84, 0.68, 0.34] },
  { pos: [2.36, 0.34, -1.14], size: [0.84, 0.68, 0.34] },
  { pos: [2.24, 0.34, -1.68], size: [0.84, 0.68, 0.34] },
]

const RAMPS = {
  marbleDark: [0x171014, 0x3b262c],
  marbleCrimson: [0x3d0d12, 0x8f1e24],
  bloodPool: [0x4c0508, 0xb81218],
  gothicStone: [0x21191c, 0x544246],
  ironBlack: [0x141013, 0x342c30],
  glassAmber: [0x9e300d, 0xff9a36],
  glassCrimson: [0x6e0d0c, 0xe83b1e],
  glassGold: [0xc45814, 0xffd268],
  hornDark: [0x1d1314, 0x5c3e3a],
  wingBone: [0x1a0b0d, 0x451a1d],
  wingMembrane: [0x59090b, 0xd42b1c],
  candleFlame: [0xff6a1c, 0xffe48a],
} as const

export function insideCathedralOval(x: number, z: number, scale = 1.0) {
  const rx = TABLE_RX * scale
  const rz = TABLE_RZ * scale
  return (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1.0
}

export function cathedralFloorHeight(x: number, z: number) {
  const altarStep = clamp((-z - 1.55) / 0.85, 0, 1)
  const smoothStep = altarStep * altarStep * (3 - 2 * altarStep) * 0.08
  const tileNoise = Math.sin(x * 6.5) * Math.cos(z * 6.5) * 0.004
  return -0.045 + smoothStep + tileNoise
}

let cachedCloud: KittDioramaCloud | undefined

export function getLilithDioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildLilithDioramaCloud(6664)
  return cachedCloud
}

function buildLilithDioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  const rand = s.rand

  // 1. BLOOD-STAINED GOTHIC CATHEDRAL FLOOR + OCCULT SIGIL + CARVED STONE RIM
  buildCathedralFloor(s, rand)

  // 2. MONUMENTAL BACKLIT CRIMSON STAINED-GLASS ROSE WINDOW & HALF-HEIGHT SIDE CHURCH WALLS!
  buildStainedGlassCathedralWall(s, rand)
  buildCathedralHalfSideWalls(s, rand)

  // 3. 2 PAIRS OF GOTHIC PILLARS, 3 ROWS OF CHURCH PEWS PER SIDE & 2 OUTER-EDGE TORCHES
  buildCathedralPillarsAndCandles(s)

  // 4. LILITH ARTICULATED DEMONIC BAT WINGS & SWEEPING DIABLO 4 HORNS (mounted on real Player Hero body!)
  buildLilithWingsAndHorns(s)

  // 5. WARM CRIMSON STAINED-GLASS & TORCH ATMOSPHERIC GLOWS
  buildCathedralGlows(s)

  return s.finish(
    new Set([
      LILITH_GROUPS.BODY,
      LILITH_GROUPS.HEAD,
      LILITH_GROUPS.WING_R,
      LILITH_GROUPS.WING_L,
      LILITH_GROUPS.ARM_R,
      LILITH_GROUPS.ARM_L,
    ]),
  )
}

function buildCathedralFloor(s: KittSurface, rand: () => number) {
  s.defaultGroup = LILITH_GROUPS.STATIC
  const STEP = 0.092

  for (let row = -Math.ceil(TABLE_RZ / STEP); row <= Math.ceil(TABLE_RZ / STEP); row++) {
    for (let col = -Math.ceil(TABLE_RX / STEP); col <= Math.ceil(TABLE_RX / STEP); col++) {
      const x = col * STEP + (rand() - 0.5) * 0.012
      const z = row * STEP + (rand() - 0.5) * 0.012
      const r2 = (x * x) / (TABLE_RX * TABLE_RX) + (z * z) / (TABLE_RZ * TABLE_RZ)
      if (r2 > 0.995) continue

      const y = cathedralFloorHeight(x, z)
      const tileEdge = Math.abs(Math.sin(x * 3.8)) < 0.08 || Math.abs(Math.sin(z * 3.8)) < 0.08
      const dCenter = Math.hypot(x, z + 0.65)
      const bloodSigilRing = Math.abs(dCenter - 1.52) < 0.075 || Math.abs(dCenter - 0.92) < 0.055
      const bloodPool =
        Math.hypot(x + 1.45, z + 0.85) < 0.68 ||
        Math.hypot(x - 1.45, z + 0.78) < 0.66 ||
        Math.hypot(x, z - LILITH_BASE_Z) < 0.75

      let colHex = pigment(RAMPS.marbleDark, 0.32 + 0.36 * rand() + (tileEdge ? -0.16 : 0.08))
      let emissive = 0
      if (bloodPool) {
        colHex = mixColor(colHex, pigment(RAMPS.bloodPool, 0.45 + 0.4 * rand()), 0.76)
        emissive = 0.22
      }
      if (bloodSigilRing) {
        colHex = pigment(RAMPS.glassCrimson, 0.72 + 0.2 * rand())
        emissive = 0.65
      }
      if (r2 > 0.86) {
        colHex = mixColor(colHex, pigment(RAMPS.marbleCrimson, 0.42 + 0.25 * rand()), clamp((r2 - 0.86) / 0.14, 0, 1) * 0.65)
      }

      s.dot([x, y, z], [0, 1, 0], STEP * 0.96, colHex, { thickness: 0.16, shape: 0, emissive })
    }
  }

  // Smooth carved obsidian-crimson gothic stone rim around the oval tabletop (round splats -> zero sawtooth edges!)
  const rimSegs = 160
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * TAU
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const rx = TABLE_RX * 0.986
    const rz = TABLE_RZ * 0.986
    const x = cos * rx
    const z = sin * rz
    const topY = cathedralFloorHeight(x * 0.97, z * 0.97)
    const outN: Vec3 = [cos / rx, -0.18, sin / rz]
    for (let layer = 0; layer < 4; layer++) {
      const ly = topY - 0.025 - layer * 0.085
      const inset = 1 - layer * 0.011
      const c = layer === 0 ? pigment(RAMPS.marbleCrimson, 0.55) : pigment(RAMPS.gothicStone, 0.42 - layer * 0.08 + 0.1 * rand())
      s.dot([x * inset, ly, z * inset], outN, 0.118 - layer * 0.01, c, { thickness: 0.44, shape: 0 })
    }
  }
}

function buildStainedGlassCathedralWall(s: KittSurface, rand: () => number) {
  s.defaultGroup = LILITH_GROUPS.STATIC
  const wallZ = -3.45
  const roseCenterY = 1.98
  const roseR = 1.62

  // Towering gothic pointed stone arch frame surrounding the stained-glass cathedral window
  const archPts = 42
  for (let i = 0; i <= archPts; i++) {
    const u = i / archPts
    const side = u < 0.5 ? -1 : 1
    const t = u < 0.5 ? u * 2 : (1 - u) * 2
    const x = side * (2.05 * Math.pow(1 - t, 0.72))
    const y = 0.05 + t * 3.55 + Math.sin(t * Math.PI) * 0.42
    if (!insideCathedralOval(x, wallZ, 0.98)) continue
    s.block([x, y, wallZ + 0.06], [0.32, 0.30, 0.34], RAMPS.gothicStone, {
      step: 0.095,
      shape: 1,
      skipBottom: false,
    })
  }

  // Radiant backlit Gothic Crimson-Amber Stained-Glass Window Panes
  const STEP = 0.095
  for (let gx = -1.95; gx <= 1.95; gx += STEP) {
    for (let gy = 0.18; gy <= 3.55; gy += STEP) {
      const archHalfW = 1.98 * Math.pow(clamp(1 - (gy - 0.18) / 3.55, 0, 1), 0.58)
      if (Math.abs(gx) > archHalfW) continue
      if (!insideCathedralOval(gx, wallZ, 0.97)) continue

      const dx = gx
      const dy = gy - roseCenterY
      const rad = Math.hypot(dx, dy)
      const ang = Math.atan2(dy, dx)

      const isOuterRing = Math.abs(rad - roseR * 0.92) < 0.075 || Math.abs(rad - roseR * 0.54) < 0.065
      const isSpoke = rad < roseR && rad > 0.38 && Math.abs(Math.sin(ang * 6)) < 0.11
      const isVerticalMullion = gy < roseCenterY - 0.4 && (Math.abs(Math.abs(gx) - 0.65) < 0.065 || Math.abs(Math.abs(gx) - 1.30) < 0.065)

      const medDx = gx
      const medDy = gy - (roseCenterY + 0.48)
      const isDemonHead = Math.hypot(medDx * 1.1, medDy) < 0.26
      const isDemonHorn =
        Math.abs(medDy - 0.12 - Math.pow(Math.abs(medDx) - 0.16, 2) * 1.2) < 0.085 &&
        Math.abs(medDx) > 0.14 &&
        Math.abs(medDx) < 0.62
      const isDemonShoulder = Math.abs(medDx) < 0.52 && medDy < -0.18 && medDy > -0.58 && Math.abs(medDx) < 0.55 - (medDy + 0.18) * -0.4

      if (isOuterRing || isSpoke || isVerticalMullion || isDemonHead || isDemonHorn || isDemonShoulder) {
        s.dot([gx, gy, wallZ + 0.03], [0, 0, 1], STEP * 0.78, pigment(RAMPS.ironBlack, 0.32 + 0.2 * rand()), {
          thickness: 0.34,
          shape: 1,
        })
      } else {
        const radialHeat = clamp(1 - rad / 2.25, 0, 1)
        const paneTint = Math.sin(Math.floor(gx * 4) * 1.7 + Math.floor(gy * 4) * 2.3) * 0.5 + 0.5
        const colHex =
          radialHeat > 0.58
            ? pigment(RAMPS.glassGold, 0.45 + 0.45 * paneTint)
            : radialHeat > 0.28
              ? pigment(RAMPS.glassAmber, 0.38 + 0.48 * paneTint)
              : pigment(RAMPS.glassCrimson, 0.35 + 0.50 * paneTint)
        s.dot([gx, gy, wallZ], [0, 0, 1], STEP * 0.90, colHex, {
          thickness: 0.22,
          shape: 1,
          emissive: 0.92 + radialHeat * 0.65,
        })
      }
    }
  }
}

function buildCathedralHalfSideWalls(s: KittSurface, rand: () => number) {
  // Half-height gothic cathedral stone walls curving along BOTH left & right outer edges from rear to table midpoint (z: -3.4 -> +0.15)!
  s.defaultGroup = LILITH_GROUPS.STATIC
  const rx = TABLE_RX * 0.945
  const rz = TABLE_RZ * 0.945
  for (const side of [-1, 1] as const) {
    // Parametric oval arc from rear stained-glass junction (~-0.78*PI / -0.22*PI) forward to midpoint (z = +0.15)!
    const segs = 14
    for (let i = 0; i < segs; i++) {
      const f = i / (segs - 1) // 0 = rear junction, 1 = midpoint front cutoff
      const z = -3.32 + f * 3.45
      const zNorm = clamp(z / rz, -0.96, 0.96)
      const x = side * rx * Math.sqrt(Math.max(0.02, 1 - zNorm * zNorm))
      const baseY = cathedralFloorHeight(x, z)
      // Taper height slightly down at the front edge so it blends gracefully into the open front half
      const wallH = f > 0.84 ? 1.52 * (1 - (f - 0.84) * 2.2) : 1.56
      const tangentYaw = Math.atan2(-side * rx * zNorm / Math.sqrt(Math.max(0.04, 1 - zNorm * zNorm)), rz)

      // Thick dark gothic stone masonry wall segment
      s.block([x, baseY + wallH * 0.5, z], [0.22, wallH, 0.36], RAMPS.gothicStone, {
        step: 0.088,
        yaw: tangentYaw,
        shape: 1,
        skipBottom: true,
      })
      // Crimson-marble gothic top cornice coping ledge
      s.block([x, baseY + wallH + 0.06, z], [0.28, 0.11, 0.38], RAMPS.marbleCrimson, {
        step: 0.078,
        yaw: tangentYaw,
        shape: 1,
        skipBottom: false,
      })
      // Subtle glowing amber-crimson gothic side slit windows spaced along the cathedral side wall!
      if (i % 3 === 1 && wallH > 1.35) {
        const innerX = x - side * 0.11
        s.block([innerX, baseY + 0.96, z], [0.05, 0.58, 0.14], rand() > 0.4 ? RAMPS.glassCrimson : RAMPS.glassAmber, {
          step: 0.055,
          yaw: tangentYaw,
          shape: 1,
          emissive: 0.82,
          skipBottom: false,
        })
      }
    }
  }
}

function buildCathedralPillarsAndCandles(s: KittSurface) {
  s.defaultGroup = LILITH_GROUPS.STATIC
  for (const p of CATHEDRAL_PILLARS) {
    const baseY = cathedralFloorHeight(p.pos[0], p.pos[2])
    s.tube(
      (t) => [p.pos[0], baseY + t * p.height, p.pos[2]],
      (t) => p.radius * (t < 0.08 ? 1.28 : t > 0.90 ? 1.24 : 0.92 + 0.08 * Math.sin(t * Math.PI * 3)),
      (t, a) => pigment(RAMPS.gothicStone, 0.25 + 0.38 * (0.5 + 0.5 * Math.cos(a * 6)) + 0.14 * t),
      { step: 0.072, shape: 1 },
    )
    s.block([p.pos[0], baseY + 0.12, p.pos[2]], [p.radius * 2.5, 0.22, p.radius * 2.5], RAMPS.gothicStone, {
      step: 0.075,
      shape: 1,
      skipBottom: true,
    })
    s.block([p.pos[0], baseY + p.height + 0.08, p.pos[2]], [p.radius * 2.6, 0.20, p.radius * 2.6], RAMPS.marbleCrimson, {
      step: 0.075,
      shape: 1,
      skipBottom: false,
    })
  }

  // Tall blazing gothic iron torches (`soihdut`) moved closer to the outer edge at the table midpoint (`z = 0.08`)!
  for (const pos of CANDELABRA_POSITIONS) {
    const floorY = cathedralFloorHeight(pos[0], pos[2])
    s.defaultGroup = LILITH_GROUPS.STATIC
    s.block([pos[0], floorY + 0.06, pos[2]], [0.24, 0.12, 0.24], RAMPS.ironBlack, { step: 0.045, shape: 1, skipBottom: true })
    s.block([pos[0], floorY + (pos[1] - floorY) * 0.5, pos[2]], [0.065, pos[1] - floorY - 0.10, 0.065], RAMPS.ironBlack, { step: 0.042, shape: 1, skipBottom: true })
    s.block([pos[0], pos[1] - 0.04, pos[2]], [0.22, 0.12, 0.22], RAMPS.ironBlack, { step: 0.040, shape: 1, skipBottom: false })
    for (const [cx, cz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) {
      s.block([pos[0] + cx, pos[1] + 0.05, pos[2] + cz], [0.028, 0.14, 0.028], RAMPS.ironBlack, { step: 0.028, shape: 1, skipBottom: false })
    }
    s.defaultGroup = LILITH_GROUPS.CANDLE_GLOW
    s.block([pos[0], pos[1] + 0.09, pos[2]], [0.13, 0.14, 0.13], RAMPS.candleFlame, {
      step: 0.032,
      shape: 1,
      emissive: 1.65,
      group: LILITH_GROUPS.CANDLE_GLOW,
    })
    s.block([pos[0], pos[1] + 0.22, pos[2]], [0.075, 0.15, 0.075], RAMPS.candleFlame, {
      step: 0.026,
      shape: 1,
      emissive: 1.85,
      group: LILITH_GROUPS.CANDLE_GLOW,
    })
    s.defaultGroup = LILITH_GROUPS.STATIC
  }

  // 3 rows of dark weathered gothic wooden church pews per side!
  const pewWood: readonly number[] = [0x241411, 0x522e25]
  const pewTrim: readonly number[] = [0x160c0b, 0x381d18]
  for (const pew of CATHEDRAL_PEWS) {
    const [px, , pz] = pew.pos
    if (!insideCathedralOval(px, pz, 0.94)) continue
    const py = cathedralFloorHeight(px, pz)
    s.block([px, py + 0.28, pz], [0.84, 0.07, 0.32], pewWood, { step: 0.062, shape: 1, skipBottom: false })
    s.block([px, py + 0.54, pz + 0.14], [0.84, 0.44, 0.07], pewWood, { step: 0.062, shape: 1, skipBottom: false })
    for (const ex of [-0.40, 0.40]) {
      s.block([px + ex, py + 0.34, pz], [0.07, 0.66, 0.35], pewTrim, { step: 0.058, shape: 1, skipBottom: true })
    }
  }
}

function buildDemonWing(s: KittSurface, side: -1 | 1, group: number) {
  s.defaultGroup = group
  const px = side * 0.19
  const py = 1.62
  const pz = -0.14

  const elbow: Vec3 = [px + side * 0.58, py + 0.42, pz - 0.12]
  const wrist: Vec3 = [px + side * 1.18, py + 0.88, pz - 0.06]
  const tip1: Vec3 = [px + side * 1.88, py + 0.58, pz + 0.14]
  const tip2: Vec3 = [px + side * 1.66, py - 0.04, pz + 0.08]
  const tip3: Vec3 = [px + side * 1.12, py - 0.42, pz - 0.04]
  const tip4: Vec3 = [px + side * 0.52, py - 0.58, pz - 0.10]

  s.tube((t) => lerpVec([px, py, pz], elbow, t), (t) => 0.062 - 0.015 * t, () => pigment(RAMPS.wingBone, 0.45), { step: 0.036, group })
  s.tube((t) => lerpVec(elbow, wrist, t), (t) => 0.050 - 0.012 * t, () => pigment(RAMPS.wingBone, 0.55), { step: 0.034, group })
  s.tube(
    (t) => [wrist[0] - side * 0.08 * t, wrist[1] + 0.24 * t - 0.08 * t * t, wrist[2] + 0.14 * t],
    (t) => 0.030 * (1 - 0.72 * t),
    () => pigment(RAMPS.hornDark, 0.65),
    { step: 0.026, group },
  )
  for (const tip of [tip1, tip2, tip3, tip4]) {
    s.tube((t) => lerpVec(wrist, tip, t), (t) => 0.032 * (1 - 0.65 * t), () => pigment(RAMPS.wingBone, 0.50), { step: 0.036, group })
  }

  const spans: [Vec3, Vec3, Vec3][] = [
    [wrist, tip1, tip2],
    [wrist, tip2, tip3],
    [wrist, tip3, tip4],
    [elbow, wrist, tip4],
    [[px, py - 0.35, pz - 0.05], elbow, tip4],
  ]
  for (const [a, b, c] of spans) {
    const stepsU = 8
    const stepsV = 7
    for (let i = 0; i <= stepsU; i++) {
      const u = i / stepsU
      for (let j = 0; j <= stepsV; j++) {
        const v = j / stepsV
        if (u + v > 1.02) continue
        const w = Math.max(0, 1 - u - v)
        const mp: Vec3 = [
          a[0] * w + b[0] * u + c[0] * v,
          a[1] * w + b[1] * u + c[1] * v,
          a[2] * w + b[2] * u + c[2] * v,
        ]
        const centerGlow = clamp(Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 1.4, 0, 1)
        const col = pigment(RAMPS.wingMembrane, 0.22 + 0.72 * centerGlow)
        s.dot(mp, [0, 0.1, 1], 0.068, col, {
          thickness: 0.22,
          shape: 0,
          emissive: 0.25 + centerGlow * 0.58,
          group,
        })
      }
    }
  }
}

function buildLilithWingsAndHorns(s: KittSurface) {
  // Lilith's real face, hair, body & `goth-f` gothic outfit are rendered by Pirstale's Player Hero (`GaussianActor` in LilithArena.tsx)!
  // Here we attach her iconic obsidian brow horn-crest + sweeping Diablo 4 horns (`HEAD`) & massive articulated demon wings (`WING_R`, `WING_L`)!

  // === 1. OBSIDIAN FOREHEAD HORN-CREST + SWEEPING DOUBLE-CURVED DIABLO 4 HORNS (shifted BACK cleanly behind her eyes!) ===
  s.defaultGroup = LILITH_GROUPS.HEAD
  // Sleek obsidian gothic brow crown resting cleanly on top/back of her forehead (`z = -0.055`, NEVER blocking her eyes!)
  s.block([0, 2.08, -0.055], [0.20, 0.062, 0.095], RAMPS.hornDark, { step: 0.022, shape: 1, skipBottom: false, group: LILITH_GROUPS.HEAD })
  // Signature glowing fiery-red forehead crown eyes perched high above brow
  s.dot([-0.068, 2.085, -0.004], [0, 0, 1], 0.018, 0xff4814, { thickness: 0.72, shape: 1, emissive: 1.55, group: LILITH_GROUPS.HEAD })
  s.dot([0.068, 2.085, -0.004], [0, 0, 1], 0.018, 0xff4814, { thickness: 0.72, shape: 1, emissive: 1.55, group: LILITH_GROUPS.HEAD })

  // Sweeping double-curved ribbed Diablo 4 horns arching dramatically outward & backward from her crown!
  for (const side of [-1, 1] as const) {
    s.tube(
      (t) => [
        side * (0.09 + t * 0.48 + Math.sin(t * Math.PI) * 0.07),
        2.07 + Math.sin(t * Math.PI * 1.15) * 0.16 + t * 0.18,
        -0.075 - Math.sin(t * Math.PI) * 0.13 + t * 0.03,
      ],
      (t) => (0.060 - 0.042 * t) * (0.88 + 0.16 * Math.sin(t * 28)),
      (t) => pigment(RAMPS.hornDark, 0.32 + 0.45 * (1 - t) + 0.12 * Math.sin(t * 26)),
      { step: 0.024, shape: 1, group: LILITH_GROUPS.HEAD },
    )
    // Lower sweeping demon horns framing behind her cheeks/ears
    s.tube(
      (t) => [
        side * (0.15 + Math.sin(t * Math.PI) * 0.15 + t * 0.05),
        1.92 - t * 0.24,
        -0.12 + Math.sin(t * Math.PI) * 0.06,
      ],
      (t) => 0.032 * (1 - 0.68 * t),
      () => pigment(RAMPS.hornDark, 0.44),
      { step: 0.022, shape: 1, group: LILITH_GROUPS.HEAD },
    )
  }

  // === 2. MASSIVE ARTICULATED DEMONIC BAT WINGS ===
  buildDemonWing(s, -1, LILITH_GROUPS.WING_R)
  buildDemonWing(s, 1, LILITH_GROUPS.WING_L)

  s.defaultGroup = LILITH_GROUPS.STATIC
}

function buildCathedralGlows(s: KittSurface) {
  // Warm gothic outer-edge torch halos (CANDLE_GLOW -> scaled cleanly by Sivuvalot uSideLight!)
  for (const pos of CANDELABRA_POSITIONS) {
    s.glow([pos[0], pos[1] + 0.14, pos[2]], [0.55, 0.55, 0.55], 0xff621e, 0.36, {
      group: LILITH_GROUPS.CANDLE_GLOW,
      additive: 1,
    })
  }
  // Radiant crimson-orange backlight pouring through the gothic stained-glass rose window!
  s.glow([0, 2.05, -3.28], [2.25, 1.95, 0.85], 0xe83814, 0.38, { group: LILITH_GROUPS.STATIC, additive: 1 })
  s.glow([0, 2.25, -3.20], [1.15, 1.05, 0.55], 0xff9a34, 0.28, { group: LILITH_GROUPS.STATIC, additive: 1 })
  // Subtle crimson altar mist around Lilith's base
  s.glow([0, 0.22, LILITH_BASE_Z], [1.45, 0.35, 1.25], 0xb81814, 0.22, { group: LILITH_GROUPS.STATIC, additive: 1 })
}
