// Miami Vice Neon City x K.I.T.T. Boss Arena procedural Gaussian splat builder
// Matches Pirstale Varjolukki oval tabletop (seaRadii = [3.7238, 4.6764], exponent = 2)
// Splits into separate 'table' and 'boss' ArenaArtLayer buckets for full DevRenderPanel support.

import { KITT_BASE_Z } from '../../cards/kittCombat.mjs'
import { seaBuoyPositions, seaRadii } from '../ikiTurso/SeaFloatMotion'
import { KittSurface, TAU, clamp, lerpVec, mixColor, pigment, type KittDioramaCloud, type Vec3 } from './kittSurface'

export const KITT_GROUPS = {
  STATIC: 0,
  KITT_BODY: 1,
  KITT_WHEELS: 2,
  DRONE: 3,
  SIGN_FLICKER: 4,
  PUDDLE_GLOW: 5,
  KITT_WHEEL_FRONT: 6,
  KITT_WHEEL_REAR: 7,
  STREET_LAMP: 8,
} as const

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]
export { KITT_BASE_Z }

const RAMPS = {
  asphalt: [0x070913, 0x171b2d],
  concrete: [0x151226, 0x3b3358],
  curb: [0x201b36, 0x514773],
  strata: [0x0c0a18, 0x2b2345],
  decoWallLeft: [0x121933, 0x32416e],
  decoWallRight: [0x221233, 0x4f2c63],
  bulkhead: [0x161c30, 0x414d6e],
  metalDark: [0x0e111c, 0x2c344a],
  kittBlack: [0x030408, 0x101524],
  kittGlass: [0x07101c, 0x1c354f],
  kittTire: [0x06070c, 0x161924],
  kittRim: [0x121622, 0x586680],
  palmTrunk: [0x161224, 0x3d2e4d],
  palmLeaf: [0x082630, 0x1e6664],
  neonGold: [0xd9822b, 0xffe08a],
  neonCyan: [0x12b8d4, 0x7affff],
  neonPink: [0xc91e78, 0xff77c8],
  skyline: [0x0a0c1e, 0x1e2142],
} as const

export function insideKittOval(x: number, z: number, scale = 1.0) {
  const rx = TABLE_RX * scale
  const rz = TABLE_RZ * scale
  return (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1.0
}

let cachedCloud: KittDioramaCloud | undefined

export function getKittDioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildKittDioramaCloud(1984)
  return cachedCloud
}

function buildKittDioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  const rand = s.rand

  // 1. VARJOLUKKI OVAL TABLETOP + WET NEON STREET + CUT RIM
  const ROAD_HALF_W = 1.62
  const FLOOR_STEP = 0.088

  for (let row = -Math.ceil(TABLE_RZ / FLOOR_STEP); row <= Math.ceil(TABLE_RZ / FLOOR_STEP); row++) {
    for (let col = -Math.ceil(TABLE_RX / FLOOR_STEP); col <= Math.ceil(TABLE_RX / FLOOR_STEP); col++) {
      const x = (col + (row & 1) * 0.5) * FLOOR_STEP
      const z = row * FLOOR_STEP
      if (!insideKittOval(x, z)) continue

      const isRoad = Math.abs(x) < ROAD_HALF_W
      // Keep BOTH wet road (-0.055) and stepped sidewalks (-0.005) cleanly below Pirstale's 12 HologramCard slots (y=0.036)!
      let y = isRoad ? -0.055 : -0.005
      let colHex: number
      let emissive = 0
      const normR = Math.hypot(x / TABLE_RX, z / TABLE_RZ)
      const isOuterRimGlow = normR > 0.955 && normR < 0.985

      if (isOuterRimGlow) {
        colHex = x < 0 ? 0x26e5ff : 0xff3ca8
        emissive = 0.55
      } else if (isRoad) {
        y += 0.005 * Math.cos((x / ROAD_HALF_W) * Math.PI * 0.5)
        const isCenterDash =
          Math.abs(x) < 0.042 &&
          Math.sin(z * 3.8) > 0.25 &&
          (z < KITT_BASE_Z - 1.15 || z > KITT_BASE_Z + 1.48)
        const isEdgeLine = Math.abs(Math.abs(x) - (ROAD_HALF_W - 0.09)) < 0.028

        if (isCenterDash) {
          colHex = pigment(RAMPS.neonGold, 0.55 + 0.15 * rand())
          emissive = 0.24
        } else if (isEdgeLine) {
          colHex = pigment(x < 0 ? RAMPS.neonCyan : RAMPS.neonPink, 0.5 + 0.18 * rand())
          emissive = 0.3
        } else {
          const grain = 0.3 + 0.22 * rand() + 0.06 * Math.sin(x * 13 + z * 9)
          colHex = pigment(RAMPS.asphalt, grain)
          const ripple = 0.5 + 0.5 * Math.sin(z * 16.5 + Math.sin(x * 7.2) * 2.1)
          const fineBreak = Math.sin(z * 32.0 + x * 11.0) > -0.35 ? 1.0 : 0.35

          if (x < -0.36 && x > -1.48 && z > -2.6 && z < 3.6) {
            const band = Math.exp(-Math.pow((x + 1.06) / 0.34, 2))
            const redPatch = z > 0.15 && z < 1.35 && Math.abs(x + 1.04) < 0.36
            const reflCol = redPatch && Math.sin(z * 21) > 0.1 ? 0xff3b52 : 0x24eaff
            const strength = band * ripple * fineBreak * 0.52
            colHex = mixColor(colHex, reflCol, strength)
            emissive = Math.max(emissive, strength * 0.58)
          }
          if (x > 0.36 && x < 1.48 && z > -2.6 && z < 3.6) {
            const band = Math.exp(-Math.pow((x - 1.06) / 0.34, 2))
            const cyanEdge = Math.abs(x - 1.3) < 0.14 || Math.sin(z * 15 + x * 4) > 0.72
            const reflCol = cyanEdge ? 0x35f5ff : 0xff36a3
            const strength = band * ripple * fineBreak * 0.55
            colHex = mixColor(colHex, reflCol, strength)
            emissive = Math.max(emissive, strength * 0.62)
          }
          const shaftX = 0.06 - (z - 0.1) * 0.12
          const shaftDist = Math.abs(x - shaftX)
          if (shaftDist < 0.56 && z > 0.2 && z < 3.2) {
            const gStrength = Math.exp(-Math.pow(shaftDist / 0.26, 2)) * ripple * 0.38
            colHex = mixColor(colHex, 0xffc66b, gStrength)
            emissive = Math.max(emissive, gStrength * 0.5)
          }
        }
      } else {
        const seam = Math.abs(Math.sin(x * 7.6)) < 0.085 || Math.abs(Math.sin(z * 7.6)) < 0.085
        const tileShade = seam ? 0.14 : 0.36 + 0.2 * rand() + 0.07 * Math.sin(x * 4 - z * 5)
        colHex = pigment(RAMPS.concrete, tileShade)
      }

      s.dot([x, y, z], [0, 1, 0], FLOOR_STEP * 0.88, colHex, { thickness: 0.11, shape: 1, emissive })
    }
  }

  for (const side of [-1, 1]) {
    const cx = side * (ROAD_HALF_W + 0.05)
    const maxCurbZ = Math.sqrt(Math.max(0, 1 - (cx * cx) / (TABLE_RX * TABLE_RX))) * TABLE_RZ - 0.12
    for (let z = -maxCurbZ + 0.2; z <= maxCurbZ - 0.2; z += 0.44) {
      s.block([cx, -0.03, z], [0.11, 0.055, 0.42], RAMPS.curb, { step: 0.078 })
    }
    s.rod(
      [side * (ROAD_HALF_W - 0.015), -0.038, -maxCurbZ + 0.1],
      [side * (ROAD_HALF_W - 0.015), -0.038, maxCurbZ - 0.1],
      0.018,
      side < 0 ? 0x38f6ff : 0xff45ae,
      { step: 0.068, emissive: 0.98, shape: 0 },
    )
  }

  const edgeStep = 0.072
  const edgeDepth = 0.36
  const beds = Math.ceil(edgeDepth / edgeStep)
  const segs = 180
  for (let i = 0; i < segs; i++) {
    const a0 = (TAU * i) / segs
    const a1 = (TAU * (i + 1)) / segs
    const x0 = Math.cos(a0) * TABLE_RX
    const z0 = Math.sin(a0) * TABLE_RZ
    const x1 = Math.cos(a1) * TABLE_RX
    const z1 = Math.sin(a1) * TABLE_RZ
    const stations = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / edgeStep))
    for (let k = 0; k < stations; k++) {
      const u = (k + 0.5) / stations
      const x = x0 + (x1 - x0) * u
      const z = z0 + (z1 - z0) * u
      const topY = Math.abs(x) < ROAD_HALF_W ? -0.055 : -0.005
      const nx = x / (TABLE_RX * TABLE_RX)
      const nz = z / (TABLE_RZ * TABLE_RZ)
      for (let j = 0; j <= beds; j++) {
        const f = j / beds
        const tuck = 1 - 0.018 * f
        const y = topY - (edgeDepth + topY) * f
        const isConduit = j === Math.floor(beds * 0.52) && Math.sin(x * 3.2 + z * 3.2) > -0.25
        const col = isConduit
          ? x < 0 ? 0x26e8ff : 0xff3da6
          : pigment(RAMPS.strata, 0.22 + 0.24 * rand() + 0.1 * Math.sin(j * 1.4 + x * 4))
        s.dot([x * tuck, y, z * tuck], [nx, 0.04, nz], edgeStep * 0.94, col, {
          thickness: 0.16,
          shape: 1,
          emissive: isConduit ? 0.82 : 0,
        })
      }
    }
  }

  // 2. K.I.T.T. BOSS CAR (LOCAL SPACE + SPLIT FRONT/REAR WHEEL AXLES)
  buildKittCar(s, rand)

  // 3. MIAMI VICE NEON CITY CRESCENT, STREETLAMPS & SYNTHWAVE SUNSET
  buildCity(s, rand)

  // 4. PALMS
  buildPalm(s, rand, -2.62, -0.005, -0.15, 2.08, 0.36, 0.15)
  buildPalm(s, rand, 2.65, -0.005, -0.25, 2.04, -0.34, 0.14)
  buildPalm(s, rand, -2.28, -0.005, -2.52, 2.38, 0.28, -0.18)
  buildPalm(s, rand, 2.28, -0.005, -2.52, 2.32, -0.28, -0.18)

  // 5. HOVERING CYBER-DRONE (LOCAL SPACE)
  buildDrone(s)

  // 6. VOLUMETRIC GOLDEN LIGHT SHAFT & HALOS
  buildGlows(s, rand)

  return s.finish(new Set([KITT_GROUPS.KITT_BODY, KITT_GROUPS.KITT_WHEEL_FRONT, KITT_GROUPS.KITT_WHEEL_REAR, KITT_GROUPS.DRONE]))
}

function buildKittCar(s: KittSurface, rand: () => number) {
  s.defaultGroup = KITT_GROUPS.KITT_BODY
  const W = (x: number, y: number, z: number): Vec3 => [x, y, z]

  s.block(W(0, 0.31, -0.02), [0.92, 0.24, 2.04], [0x020306, 0x06080f], { step: 0.095, skipBottom: false })

  const bodyStations: [number, number, number, number, number][] = [
    [-1.02, 0.45, 0.49, 0.17, 0.4],
    [-0.82, 0.49, 0.54, 0.14, 0.43],
    [-0.56, 0.51, 0.56, 0.14, 0.45],
    [-0.22, 0.49, 0.53, 0.13, 0.44],
    [0.28, 0.49, 0.53, 0.13, 0.44],
    [0.68, 0.51, 0.56, 0.13, 0.43],
    [0.98, 0.49, 0.53, 0.14, 0.39],
    [1.2, 0.44, 0.48, 0.15, 0.34],
    [1.32, 0.36, 0.4, 0.16, 0.285],
  ]

  const carPaint = (side: number) => (_u: number, v: number, p: Vec3) => {
    const ridge = Math.exp(-Math.pow((v - 0.9) / 0.14, 2))
    const doorSeam = Math.abs(p[2] - 0.36) < 0.018 || Math.abs(p[2] + 0.24) < 0.018
    if (doorSeam) return 0x020306
    const base = pigment(RAMPS.kittBlack, 0.22 + 0.48 * ridge + 0.08 * rand())
    if (ridge > 0.78) return mixColor(base, side < 0 ? 0x1e9cb8 : 0xb82e78, 0.34)
    return base
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < bodyStations.length - 1; i++) {
      const [z0, wb0, wt0, yb0, yt0] = bodyStations[i]
      const [z1, wb1, wt1, yb1, yt1] = bodyStations[i + 1]
      s.panel(W(side * wb0, yb0, z0), W(side * wb1, yb1, z1), W(side * wt1, yt1, z1), W(side * wt0, yt0, z0), [side * 0.96, 0.26, 0], carPaint(side), { step: 0.044 })
      s.panel(
        W(side * wt0, yt0, z0),
        W(side * wt1, yt1, z1),
        W(side * (wt1 - 0.08), yt1 + 0.025, z1),
        W(side * (wt0 - 0.08), yt0 + 0.025, z0),
        [side * 0.36, 0.92, 0.05],
        () => mixColor(pigment(RAMPS.kittBlack, 0.55 + 0.25 * rand()), side < 0 ? 0x22a8c4 : 0xd48e48, 0.22),
        { step: 0.042 },
      )
    }
    s.block(W(side * 0.535, 0.27, 0.34), [0.025, 0.11, 0.13], [0x030408, 0x0d111c], { step: 0.036 })
  }

  const hoodZ = [0.44, 0.68, 0.98, 1.2, 1.32]
  const hoodY = [0.465, 0.445, 0.405, 0.345, 0.292]
  const hoodW = [0.45, 0.47, 0.45, 0.4, 0.33]
  for (let i = 0; i < hoodZ.length - 1; i++) {
    s.panel(
      W(-hoodW[i], hoodY[i], hoodZ[i]),
      W(hoodW[i], hoodY[i], hoodZ[i]),
      W(hoodW[i + 1], hoodY[i + 1], hoodZ[i + 1]),
      W(-hoodW[i + 1], hoodY[i + 1], hoodZ[i + 1]),
      [0, 0.96, 0.26],
      (u, v) => {
        const cx = Math.abs(u - 0.5) * 2
        if (i >= 2 && cx > 0.42 && cx < 0.88 && (v > 0.72 || v < 0.08)) return 0x020306
        let col = pigment(RAMPS.kittBlack, 0.32 + 0.24 * rand())
        col = mixColor(col, 0xd4964c, 0.34 * Math.exp(-Math.pow((u - 0.63 + v * 0.08) / 0.12, 2)))
        col = mixColor(col, 0x269cb8, 0.24 * Math.exp(-Math.pow((u - 0.24) / 0.11, 2)))
        return col
      },
      { step: 0.042 },
    )
  }
  s.panel(W(-0.14, 0.482, 0.48), W(0.14, 0.482, 0.48), W(0.1, 0.415, 1.05), W(-0.1, 0.415, 1.05), [0, 0.97, 0.22], [0x080b14, 0x1b2336], { step: 0.04 })
  s.panel(W(-0.37, 0.275, 1.325), W(0.37, 0.275, 1.325), W(0.35, 0.296, 1.318), W(-0.35, 0.296, 1.318), [0, 0.35, 0.94], [0x06080f, 0x1a2236], { step: 0.036 })
  s.panel(W(-0.36, 0.22, 1.312), W(0.36, 0.22, 1.312), W(0.36, 0.278, 1.312), W(-0.36, 0.278, 1.312), [0, 0, 1], [0x040103, 0x140407], { step: 0.034 })
  s.rod(W(-0.26, 0.248, 1.328), W(0.26, 0.248, 1.328), 0.017, 0xb50c1c, { step: 0.028, emissive: 0.9, shape: 0 })
  s.panel(W(-0.42, 0.135, 1.29), W(0.42, 0.135, 1.29), W(0.39, 0.224, 1.328), W(-0.39, 0.224, 1.328), [0, -0.1, 0.99], [0x05070d, 0x141a2b], { step: 0.038 })
  s.block(W(0, 0.165, 1.305), [0.36, 0.045, 0.03], [0x020306, 0x0a0d16], { step: 0.034 })
  for (const side of [-1, 1]) {
    s.block(W(side * 0.295, 0.172, 1.316), [0.11, 0.036, 0.025], [0xd47d3b, 0xffd584], { step: 0.028, emissive: 0.95 })
    s.block(W(side * 0.435, 0.228, 1.23), [0.035, 0.032, 0.09], [0xbf5a1f, 0xffaa4c], { step: 0.028, emissive: 0.6 })
  }

  s.panel(
    W(-0.43, 0.465, 0.45),
    W(0.43, 0.465, 0.45),
    W(0.36, 0.675, 0.03),
    W(-0.36, 0.675, 0.03),
    [0, 0.56, 0.83],
    (u, v) => mixColor(pigment(RAMPS.kittGlass, 0.22 + 0.5 * v + 0.1 * rand()), 0xffd48f, 0.44 * Math.exp(-Math.pow((u - 0.64 - v * 0.14) / 0.13, 2))),
    { step: 0.038 },
  )
  s.panel(
    W(-0.36, 0.678, 0.03),
    W(0.36, 0.678, 0.03),
    W(0.35, 0.668, -0.34),
    W(-0.35, 0.668, -0.34),
    [0, 1, 0],
    (u, v) => (Math.abs(u - 0.5) < 0.11 || v < 0.12 || v > 0.88 ? pigment(RAMPS.kittBlack, 0.55) : pigment(RAMPS.kittGlass, 0.25 + 0.25 * rand())),
    { step: 0.04 },
  )
  s.panel(
    W(-0.36, 0.665, -0.34),
    W(0.36, 0.665, -0.34),
    W(0.43, 0.445, -0.92),
    W(-0.43, 0.445, -0.92),
    [0, 0.64, -0.77],
    (_u, v) => pigment(RAMPS.kittGlass, (Math.sin(v * 38) > 0.72 ? 0.08 : 0.36) + 0.18 * rand()),
    { step: 0.042 },
  )
  for (const side of [-1, 1]) {
    s.panel(W(side * 0.465, 0.455, 0.4), W(side * 0.465, 0.455, -0.36), W(side * 0.365, 0.665, -0.34), W(side * 0.365, 0.665, 0.03), [side * 0.9, 0.42, 0], RAMPS.kittGlass, { step: 0.042 })
    s.rod(W(side * 0.445, 0.465, 0.45), W(side * 0.365, 0.675, 0.03), 0.02, 0x161c2c, { step: 0.038 })
    s.rod(W(side * 0.47, 0.455, -0.34), W(side * 0.365, 0.665, -0.34), 0.022, 0x121724, { step: 0.038 })
    s.rod(W(side * 0.365, 0.665, -0.34), W(side * 0.455, 0.44, -0.93), 0.02, 0x141928, { step: 0.038 })
    s.block(W(side * 0.515, 0.478, 0.36), [0.09, 0.045, 0.065], RAMPS.kittBlack, { step: 0.034 })
  }

  s.panel(W(-0.46, 0.435, -0.9), W(0.46, 0.435, -0.9), W(0.45, 0.425, -1.03), W(-0.45, 0.425, -1.03), [0, 0.98, -0.15], RAMPS.kittBlack, { step: 0.042 })
  s.block(W(0, 0.452, -0.985), [0.92, 0.042, 0.09], [0x060810, 0x1c2438], { step: 0.04 })
  s.panel(W(-0.45, 0.17, -1.02), W(0.45, 0.17, -1.02), W(0.47, 0.42, -1.02), W(-0.47, 0.42, -1.02), [0, 0, -1], RAMPS.kittBlack, { step: 0.042 })
  s.block(W(0, 0.345, -1.032), [0.84, 0.072, 0.022], [0xa80e1c, 0xff2b3d], { step: 0.034, emissive: 1.15 })
  s.block(W(0, 0.23, -1.03), [0.18, 0.085, 0.018], [0x1c3d7a, 0xe8b93a], { step: 0.03, emissive: 0.4 })
  for (const side of [-1, 1]) {
    for (const dx of [-0.04, 0.04]) s.rod(W(side * 0.28 + dx, 0.145, -0.96), W(side * 0.28 + dx, 0.142, -1.07), 0.022, 0x9ab0cc, { step: 0.032 })
  }

  // Split spinning front/rear 5-spoke wheels
  for (const [axleGroup, wz] of [
    [KITT_GROUPS.KITT_WHEEL_FRONT, 0.74],
    [KITT_GROUPS.KITT_WHEEL_REAR, -0.56],
  ] as const) {
    s.defaultGroup = axleGroup
    for (const side of [-1, 1]) {
      const wheelR = 0.188
      const wheelW = 0.11
      const wx = side * 0.495
      const wy = 0.188
      for (let i = 0; i < 20; i++) {
        const a = (TAU * i) / 20
        const ny = Math.sin(a)
        const nz = Math.cos(a)
        const tone = i % 3 === 0 ? 0.58 : 0.25 + 0.18 * rand()
        for (let k = -1; k <= 1; k++) {
          s.dot(W(wx + k * (wheelW * 0.34), wy + ny * wheelR, wz + nz * wheelR), [0, ny, nz], 0.036, pigment(RAMPS.kittTire, tone), { thickness: 0.28, shape: 1 })
        }
      }
      for (let i = 0; i < 84; i++) {
        const angle = i * 2.399963
        const r = Math.sqrt(i / 84) * wheelR
        const isRim = r < 0.125
        const spoke = isRim ? Math.pow(Math.max(0, Math.cos(angle * 5)), 3) : 0
        const rimRing = r > 0.105 && r < 0.125
        const col = isRim ? (rimRing ? 0x7082a0 : pigment(RAMPS.kittRim, 0.18 + 0.82 * spoke)) : pigment(RAMPS.kittTire, 0.28 + 0.2 * rand())
        s.dot(W(wx + side * (wheelW * 0.52), wy + r * Math.sin(angle), wz + r * Math.cos(angle)), [side, 0, 0], 0.024, col, { thickness: 0.2, shape: 0 })
      }
    }
  }
  s.defaultGroup = KITT_GROUPS.STATIC
}

function buildCity(s: KittSurface, rand: () => number) {
  s.defaultGroup = KITT_GROUPS.STATIC

  for (const side of [-1, 1]) {
    for (let idx = 0; idx < 3; idx++) {
      const zCenter = -2.85 + idx * 0.9
      const xOuter = side * 2.48
      const xInner = side * 1.92
      if (!insideKittOval(xOuter, zCenter, 0.96)) continue
      s.panel(
        [xInner, 0.075, zCenter - 0.34],
        [xInner, 0.075, zCenter + 0.34],
        [xOuter, 0.68, zCenter + 0.34],
        [xOuter, 0.68, zCenter - 0.34],
        [-side * 0.72, 0.69, 0],
        (u, v) => pigment(RAMPS.bulkhead, Math.sin(u * Math.PI * 6) > 0.65 ? 0.72 : 0.28 + 0.22 * v + 0.1 * rand()),
        { step: 0.082 },
      )
      for (const dz of [-0.34, 0.34]) s.block([side * 2.22, 0.38, zCenter + dz], [0.54, 0.54, 0.06], RAMPS.bulkhead, { step: 0.088 })
      s.rod([xOuter - side * 0.08, 0.7, zCenter - 0.3], [xOuter - side * 0.08, 0.7, zCenter + 0.3], 0.017, side < 0 ? 0x35f2ff : 0xff4eb8, { step: 0.062, emissive: 0.95 })
    }
  }

  for (const side of [-1, 1]) {
    const wallRamp = side < 0 ? RAMPS.decoWallLeft : RAMPS.decoWallRight
    const accentCol = side < 0 ? 0x2cf5ff : 0xff3da8
    const altCol = side < 0 ? 0xff4fa8 : 0x2cf5ff
    const bays =
      side < 0
        ? [{ x: side * 2.38, z: -2.95, len: 1.24, h: 3.18 }, { x: side * 2.68, z: -1.78, len: 1.26, h: 2.75 }, { x: side * 2.86, z: -0.68, len: 1.02, h: 2.15 }]
        : [{ x: side * 2.38, z: -2.95, len: 1.24, h: 3.12 }, { x: side * 2.68, z: -1.78, len: 1.26, h: 2.48 }, { x: side * 2.86, z: -0.78, len: 0.88, h: 1.52 }]

    for (const bay of bays) {
      const xFace = bay.x
      const xBack = bay.x + side * 0.46
      const z0 = bay.z - bay.len * 0.5
      const z1 = bay.z + bay.len * 0.5
      s.panel(
        [xFace, 0.075, z0],
        [xFace, 0.075, z1],
        [xFace, bay.h, z1],
        [xFace, bay.h, z0],
        [-side, 0, 0],
        (u, v) => {
          const isWin = (u * 4) % 1 > 0.24 && (u * 4) % 1 < 0.76 && (v * 6) % 1 > 0.25 && (v * 6) % 1 < 0.78 && v > 0.22
          if (isWin) {
            const litSeed = Math.sin(Math.floor(u * 4) * 19.3 + Math.floor(v * 6) * 31.7 + bay.z * 7.1)
            if (litSeed > -0.18) return litSeed > 0.55 ? 0xffd27a : side < 0 ? 0x3ef0ff : 0xff62be
            return 0x0d1224
          }
          return pigment(wallRamp, 0.24 + 0.34 * v + 0.12 * rand())
        },
        { step: 0.098 },
      )
      s.panel([xFace, bay.h, z0], [xFace, bay.h, z1], [xBack, bay.h, z1], [xBack, bay.h, z0], [0, 1, 0], RAMPS.metalDark, { step: 0.115 })
      s.panel([xBack, 0.075, z1], [xBack, 0.075, z0], [xBack, bay.h, z0], [xBack, bay.h, z1], [side, 0, 0], wallRamp, { step: 0.125 })
      s.panel([xFace, 0.075, z1], [xBack, 0.075, z1], [xBack, bay.h, z1], [xFace, bay.h, z1], [0, 0, 1], wallRamp, { step: 0.105 })
      s.rod([xFace - side * 0.04, bay.h - 0.11, z0 + 0.04], [xFace - side * 0.04, bay.h - 0.11, z1 - 0.04], 0.024, accentCol, { step: 0.064, emissive: 1.2 })
      s.rod([xFace - side * 0.04, bay.h - 0.24, z0 + 0.08], [xFace - side * 0.04, bay.h - 0.24, z1 - 0.08], 0.017, altCol, { step: 0.068, emissive: 0.95 })
      s.rod([xFace - side * 0.04, 0.72, z1 - 0.04], [xFace - side * 0.04, bay.h - 0.11, z1 - 0.04], 0.02, accentCol, { step: 0.064, emissive: 1.05 })
    }
  }

  // Left hanging TUNNEL sign
  const signLeft: Vec3 = [-2.08, 1.72, -1.08]
  s.block(signLeft, [1.24, 0.56, 0.12], [0x090c16, 0x1a2033], { step: 0.065 })
  for (const fz of [0.072, -0.072]) {
    const zP = signLeft[2] + fz
    const [xL, xR, yB, yT] = [signLeft[0] - 0.62, signLeft[0] + 0.62, signLeft[1] - 0.28, signLeft[1] + 0.28]
    s.rod([xL, yT, zP], [xR, yT, zP], 0.019, 0x3cf7ff, { step: 0.045, emissive: 1.3 })
    s.rod([xL, yB, zP], [xR, yB, zP], 0.019, 0x3cf7ff, { step: 0.045, emissive: 1.3 })
    s.rod([xL, yB, zP], [xL, yT, zP], 0.019, 0x3cf7ff, { step: 0.045, emissive: 1.3 })
    s.rod([xR, yB, zP], [xR, yT, zP], 0.019, 0x3cf7ff, { step: 0.045, emissive: 1.3 })
  }
  s.neonText('ラメンネル', [signLeft[0], signLeft[1] + 0.105, signLeft[2] + 0.08], [1, 0, 0], [0, 1, 0], [0, 0, 1], { charW: 0.155, charH: 0.17, gap: 0.045, tubeRadius: 0.017, step: 0.026, color: 0xff3b4e, glowColor: 0xff2840, emissive: 1.4 })
  s.neonText('TUNNEL', [signLeft[0], signLeft[1] - 0.105, signLeft[2] + 0.08], [1, 0, 0], [0, 1, 0], [0, 0, 1], { charW: 0.13, charH: 0.16, gap: 0.04, tubeRadius: 0.017, step: 0.026, color: 0x52f9ff, glowColor: 0x26ecff, emissive: 1.4 })

  // Right NIGHT CITY sign
  s.defaultGroup = KITT_GROUPS.SIGN_FLICKER
  const srX = 2.54
  const srY = 1.66
  const srZ = -1.78
  s.block([srX + 0.06, srY, srZ], [0.1, 0.72, 1.5], [0x140a1d, 0x2a1438], { step: 0.068, group: KITT_GROUPS.STATIC })
  const srF = srX - 0.015
  s.rod([srF, srY + 0.34, srZ - 0.73], [srF, srY + 0.34, srZ + 0.73], 0.02, 0x42f8ff, { step: 0.048, emissive: 1.3, group: KITT_GROUPS.STATIC })
  s.rod([srF, srY - 0.34, srZ - 0.73], [srF, srY - 0.34, srZ + 0.73], 0.02, 0x42f8ff, { step: 0.048, emissive: 1.3, group: KITT_GROUPS.STATIC })
  s.rod([srF, srY - 0.34, srZ - 0.73], [srF, srY + 0.34, srZ - 0.73], 0.02, 0x42f8ff, { step: 0.048, emissive: 1.3, group: KITT_GROUPS.STATIC })
  s.rod([srF, srY - 0.34, srZ + 0.73], [srF, srY + 0.34, srZ + 0.73], 0.02, 0x42f8ff, { step: 0.048, emissive: 1.3, group: KITT_GROUPS.STATIC })
  s.neonText('NIGHT CITY', [srF - 0.02, srY, srZ], [0, 0, 1], [0, 1, 0], [-1, 0, 0], { charW: 0.108, charH: 0.3, gap: 0.03, tubeRadius: 0.017, step: 0.028, color: 0xff4bb4, glowColor: 0xff2899, emissive: 1.45, group: KITT_GROUPS.SIGN_FLICKER })

  s.defaultGroup = KITT_GROUPS.STATIC
  s.block([-1.82, 1.38, -2.25], [0.28, 0.84, 0.08], [0x1b0b22, 0x35143c], { step: 0.064 })
  for (const [idx, ch] of [...'MIAMI'].entries()) {
    s.neonText(ch, [-1.82, 1.66 - idx * 0.145, -2.19], [1, 0, 0], [0, 1, 0], [0, 0, 1], { charW: 0.11, charH: 0.11, gap: 0.02, tubeRadius: 0.014, step: 0.026, color: 0xff5ec4, emissive: 1.3 })
  }
  s.block([1.82, 1.42, -2.42], [0.28, 0.74, 0.08], [0x091926, 0x16384d], { step: 0.064 })
  for (const [idx, ch] of [...'VICE'].entries()) {
    s.neonText(ch, [1.82, 1.64 - idx * 0.15, -2.36], [1, 0, 0], [0, 1, 0], [0, 0, 1], { charW: 0.11, charH: 0.115, gap: 0.02, tubeRadius: 0.014, step: 0.026, color: 0x3cf8ff, emissive: 1.3 })
  }

  // DATA SLIP Gantry Arch + cables
  const archZ = -3.35
  for (const side of [-1, 1]) {
    s.block([side * 1.88, 1.55, archZ], [0.44, 3.05, 0.4], RAMPS.decoWallLeft, { step: 0.092 })
    s.rod([side * 1.64, 0.14, archZ + 0.21], [side * 1.64, 2.95, archZ + 0.21], 0.024, side < 0 ? 0x2ff6ff : 0xff42ae, { step: 0.064, emissive: 1.15 })
  }
  s.block([0, 2.96, archZ], [4.25, 0.34, 0.42], [0x14172b, 0x2d3557], { step: 0.092 })
  for (const rz of [-3.05, -3.62]) {
    s.tube(
      (t) => {
        const a = Math.PI * (0.12 + 0.76 * t)
        return [-Math.cos(a) * 2.04, 2.38 + Math.sin(a) * 0.9, rz]
      },
      0.038,
      (t) => (t > 0.35 && t < 0.65 ? 0x52f8ff : 0x2d3b5c),
      { step: 0.068, emissive: 0.85 },
    )
  }
  s.neonText('DATA SLIP', [0, 2.97, archZ + 0.24], [1, 0, 0], [0, 1, 0], [0, 0, 1], { charW: 0.12, charH: 0.155, gap: 0.036, tubeRadius: 0.016, step: 0.025, color: 0x62fcff, glowColor: 0x2eeaff, emissive: 1.4 })

  for (let c = 0; c < 6; c++) {
    const cz = -3.1 + c * 0.36
    const h0 = 2.48 + (c % 2) * 0.24
    const sag = 0.22 + 0.1 * Math.sin(c * 2.1)
    s.tube((t) => [-2.5 + 5.0 * t, h0 - sag * Math.sin(t * Math.PI), cz + Math.sin(t * Math.PI) * 0.14 * (c % 2 ? 1 : -1)], 0.013, 0x141826, { step: 0.072 })
  }

  // Skyline towers + restored Synthwave Sunset Disc
  const towers = [
    { x: -1.85, z: -3.95, w: 0.85, h: 3.75, accent: 0x2df4ff },
    { x: -1.05, z: -4.25, w: 0.82, h: 4.15, accent: 0xff45ae },
    { x: 0.0, z: -4.42, w: 1.15, h: 4.55, accent: 0x3ef8ff },
    { x: 1.05, z: -4.25, w: 0.82, h: 4.05, accent: 0xffb347 },
    { x: 1.85, z: -3.95, w: 0.85, h: 3.65, accent: 0xff45ae },
  ]
  for (const tw of towers) {
    const baseY = Math.abs(tw.x) < 1.2 ? 1.15 : 0.08
    s.panel(
      [tw.x - tw.w * 0.5, baseY, tw.z],
      [tw.x + tw.w * 0.5, baseY, tw.z],
      [tw.x + tw.w * 0.5, tw.h, tw.z],
      [tw.x - tw.w * 0.5, tw.h, tw.z],
      [0, 0, 1],
      (u, v) => {
        const gridOn = (u * 10) % 1 > 0.28 && (u * 10) % 1 < 0.72 && (v * 24) % 1 > 0.3 && (v * 24) % 1 < 0.72
        const hash = Math.sin(Math.floor(u * 10) * 17.3 + Math.floor(v * 24) * 41.7 + tw.x * 13.1)
        if (gridOn && v > 0.25 && hash > 0.12) return hash > 0.72 ? 0xffe094 : tw.accent
        return pigment(RAMPS.skyline, 0.15 + 0.35 * v)
      },
      { step: 0.11 },
    )
    s.rod([tw.x - tw.w * 0.48, tw.h, tw.z + 0.02], [tw.x + tw.w * 0.48, tw.h, tw.z + 0.02], 0.022, tw.accent, { step: 0.072, emissive: 1.0 })
  }

  const sunCenter: Vec3 = [0, 1.56, -4.32]
  const sunR = 0.98
  for (let i = 0; i < 190; i++) {
    const a = i * 2.399963
    const r = Math.sqrt(i / 190) * sunR
    const sx = sunCenter[0] + Math.cos(a) * r
    const sy = sunCenter[1] + Math.sin(a) * r
    if (sy < 0.58) continue
    const relY = (sy - (sunCenter[1] - sunR)) / (sunR * 2)
    if (relY < 0.48 && Math.sin(relY * 54) < -0.15) continue
    s.dot([sx, sy, sunCenter[2]], [0, 0, 1], 0.066, mixColor(0xff2a85, 0xffd15c, clamp((relY - 0.12) * 1.25, 0, 1)), { thickness: 0.14, shape: 1, emissive: 1.3 })
  }

  // 6) ART DECO NEON STREETLAMPS LINING BOTH SIDES OF THE AVENUE (controlled live by Dev "Katuvalot" slider!)
  for (const side of [-1, 1]) {
    const lampColor = side < 0 ? 0x4df9ff : 0xff5ec4
    const lampGlow = side < 0 ? 0x2aefff : 0xff3ca8
    for (const [lxAbs, lz] of [[2.22, -0.68], [2.42, 0.55]] as const) {
      const lx = side * lxAbs
      if (!insideKittOval(lx, lz, 0.94)) continue
      s.block([lx, 0.08, lz], [0.16, 0.18, 0.16], RAMPS.metalDark, { step: 0.06 })
      s.rod([lx, 0.15, lz], [lx, 1.88, lz], 0.028, 0x353e59, { step: 0.06 })
      s.rod([lx - side * 0.028, 0.35, lz], [lx - side * 0.028, 1.68, lz], 0.012, lampColor, { step: 0.064, emissive: 0.95, group: KITT_GROUPS.STREET_LAMP })
      s.tube((t) => [lx - side * (0.48 * t), 1.88 + 0.16 * Math.sin(t * Math.PI * 0.85), lz], 0.022, 0x485476, { step: 0.048 })
      const headX = lx - side * 0.48
      const headY = 1.94
      s.block([headX, headY + 0.035, lz], [0.22, 0.045, 0.12], RAMPS.metalDark, { step: 0.045 })
      s.block([headX, headY - 0.005, lz], [0.18, 0.042, 0.095], [lampColor, 0xfff4d6], { step: 0.038, emissive: 1.48, group: KITT_GROUPS.STREET_LAMP })
      s.glow([headX, headY - 0.04, lz], [0.42, 0.36, 0.42], lampGlow, 0.38, { group: KITT_GROUPS.STREET_LAMP })
      s.glow([headX, headY - 0.48, lz], [0.48, 0.56, 0.48], 0xffe0a6, 0.11, { group: KITT_GROUPS.STREET_LAMP })
    }
  }

  // Flanking beacons at exact Varjolukki seaBuoyPositions (also linked to Katuvalot!)
  for (const [i, [bx, bz]] of seaBuoyPositions.entries()) {
    const lampCol = i === 0 ? 0x3ef8ff : 0xff4cb4
    s.block([bx, 0.11, bz], [0.46, 0.16, 0.46], RAMPS.metalDark, { step: 0.074 })
    s.block([bx, 0.35, bz], [0.24, 0.34, 0.24], RAMPS.decoWallLeft, { step: 0.068 })
    s.oval([bx, 0.65, bz], [0.13, 0.17, 0.13], lampCol, { step: 0.046, emissive: 1.45, shape: 0, group: KITT_GROUPS.STREET_LAMP })
    for (const dx of [-0.13, 0.13]) for (const dz of [-0.13, 0.13]) s.rod([bx + dx, 0.48, bz + dz], [bx + dx, 0.82, bz + dz], 0.02, 0x5c6684, { step: 0.052 })
    s.block([bx, 0.85, bz], [0.32, 0.07, 0.32], RAMPS.metalDark, { step: 0.058 })
    s.glow([bx, 0.65, bz], [0.52, 0.52, 0.52], lampCol, 0.42, { group: KITT_GROUPS.STREET_LAMP })
  }
}

function buildPalm(s: KittSurface, rand: () => number, x: number, baseY: number, z: number, height: number, leanX: number, leanZ: number) {
  s.defaultGroup = KITT_GROUPS.STATIC
  const trunkPath = (t: number): Vec3 => [x + leanX * Math.pow(t, 1.45), baseY + height * t, z + leanZ * Math.pow(t, 1.45)]
  s.tube(trunkPath, (t) => 0.088 * (1 - 0.45 * t) * (1 + 0.08 * Math.sin(t * 48)), (t) => pigment(RAMPS.palmTrunk, 0.25 + 0.55 * (Math.sin(t * 48) * 0.5 + 0.5)), { step: 0.062, shape: 0 })
  const crown = trunkPath(1)
  const rimCol = x < 0 ? 0x2df5ff : 0xff4ab2
  for (let f = 0; f < 7; f++) {
    const yaw = (TAU * f) / 7 + (rand() - 0.5) * 0.25
    const frondLen = 0.62 + 0.24 * rand()
    const lift = 0.22 + 0.2 * (f % 2)
    const droop = 0.4 + 0.15 * rand()
    const [dx, dz] = [Math.cos(yaw), Math.sin(yaw)]
    const [px, pz] = [-dz, dx]
    const spine = (t: number): Vec3 => [crown[0] + dx * frondLen * t, crown[1] + lift * Math.sin(t * Math.PI * 0.72) - droop * t * t, crown[2] + dz * frondLen * t]
    s.tube(spine, (t) => 0.019 * (1 - 0.7 * t), 0x164a4c, { step: 0.056, shape: 0 })
    for (let k = 1; k <= 7; k++) {
      const u = k / 8
      const origin = spine(u)
      const leafSpan = (0.15 + 0.12 * Math.sin(u * Math.PI)) * (1 - 0.2 * u)
      for (const side of [-1, 1]) {
        for (let m = 1; m <= 3; m++) {
          const v = m / 3
          const lp: Vec3 = [origin[0] + px * side * leafSpan * v + dx * 0.04 * v, origin[1] - 0.075 * v * v, origin[2] + pz * side * leafSpan * v + dz * 0.04 * v]
          const baseLeaf = pigment(RAMPS.palmLeaf, 0.28 + 0.5 * u + 0.18 * rand())
          s.dot(lp, [px * side * 0.35, 0.88, pz * side * 0.35], 0.032 * (1.1 - 0.35 * v), v > 0.62 ? mixColor(baseLeaf, rimCol, 0.48) : baseLeaf, { thickness: 0.22, shape: 0, emissive: v > 0.68 ? 0.28 : 0 })
        }
      }
    }
  }
}

function buildDrone(s: KittSurface) {
  s.defaultGroup = KITT_GROUPS.DRONE
  const c: Vec3 = [0, 0, 0]
  s.block(c, [0.28, 0.095, 0.3], [0x0f1422, 0x35405c], { step: 0.038 })
  s.block([0, -0.06, 0], [0.12, 0.04, 0.12], [0x1c2233, 0x4b5675], { step: 0.036 })
  s.oval([0, -0.025, 0.14], [0.044, 0.036, 0.036], 0x52fbff, { step: 0.028, emissive: 1.5, shape: 0 })
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tip: Vec3 = [sx * 0.29, 0.025, sz * 0.24]
      s.rod(c, tip, 0.018, 0x2b334a, { step: 0.038 })
      for (let i = 0; i < 10; i++) {
        const a = (TAU * i) / 10
        s.dot([tip[0] + Math.cos(a) * 0.095, tip[1] + 0.015, tip[2] + Math.sin(a) * 0.095], [0, 1, 0], 0.024, 0x8aa8d0, { thickness: 0.18, shape: 0, emissive: 0.25 })
      }
      s.dot([tip[0], tip[1] - 0.018, tip[2]], [0, -1, 0], 0.026, sz > 0 ? 0x38f7ff : 0xff2b40, { thickness: 0.7, shape: 0, emissive: 1.5 })
    }
  }
  s.glow([0, -0.03, 0.15], [0.22, 0.18, 0.22], 0x3cf7ff, 0.42, { group: KITT_GROUPS.DRONE })
}

function buildGlows(s: KittSurface, rand: () => number) {
  s.defaultGroup = KITT_GROUPS.STATIC
  const shaftStart: Vec3 = [1.55, 4.35, -2.25]
  const shaftEnd: Vec3 = [-0.04, 0.44, KITT_BASE_Z + 0.35]
  for (let i = 0; i < 42; i++) {
    const t = i / 41
    const p = lerpVec(shaftStart, shaftEnd, t)
    const r = 0.2 + 0.36 * t
    const env = Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.85 + 0.15)
    s.glow(p, [r * 1.3, r * 1.4, r * 1.1], 0xff9f38, 0.072 * env, { group: KITT_GROUPS.PUDDLE_GLOW })
    s.glow(p, [r * 0.58, r * 0.75, r * 0.55], 0xffe49c, 0.11 * env, { group: KITT_GROUPS.PUDDLE_GLOW })
  }
  for (let i = 0; i < 40; i++) {
    const t = 0.12 + 0.82 * rand()
    const base = lerpVec(shaftStart, shaftEnd, t)
    const spread = 0.22 + 0.32 * t
    s.glow([base[0] + (rand() - 0.5) * spread, base[1] + (rand() - 0.5) * spread, base[2] + (rand() - 0.5) * spread], 0.036 + 0.022 * rand(), 0xffe9ad, 0.28 + 0.22 * rand(), { group: KITT_GROUPS.PUDDLE_GLOW })
  }
  s.glow([-2.08, 1.72, -0.95], [0.95, 0.55, 0.48], 0x26ecff, 0.18)
  s.glow([-2.08, 1.82, -0.92], [0.72, 0.32, 0.38], 0xff364a, 0.15)
  s.glow([2.38, 1.66, -1.78], [0.55, 0.65, 1.05], 0xff36a3, 0.22, { group: KITT_GROUPS.SIGN_FLICKER })
  s.glow([0, 2.95, -3.05], [0.95, 0.42, 0.42], 0x3ef6ff, 0.16)
  s.glow([0, 1.65, -4.12], [1.45, 0.95, 0.55], 0xff4d7a, 0.18)
  s.glow([0, 1.95, -4.12], [1.15, 0.72, 0.48], 0xffb347, 0.14)
}
