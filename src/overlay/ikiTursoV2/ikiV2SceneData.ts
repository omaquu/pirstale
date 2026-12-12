// Iki-Turso V2 (Nordic Stormy Sea & Lighthouse) Raid Arena procedural Gaussian splat builder
// Matches Pirstale Varjolukki oval tabletop (seaRadii = [3.7238, 4.6764], exponent = 2)
// - Stormy Nordic sea surface with animated wave crests & white foam streaks (round splats)
// - Smooth round-splat granite seawall rim around the oval tabletop (zero sawtooth edges!)
// - Rocky crag at back-left topped with a towering red-and-white banded Nordic stone Lighthouse + amber lantern room
// - 2 floating outer-edge iron lantern buoys at `seaBuoyPositions`
// - Razor-sharp sculpted articulated Nordic Sea-Dragon Iki-Turso (`BODY`, `NECK`, `HEAD`, `JAW`, `TAIL`)
//   with dark-teal/slate armored scales, jagged dorsal ridge spines, curved sea-horns, glowing amber-cyan eyes & gill slits!

import { seaBuoyPositions, seaRadii } from '../ikiTurso/SeaFloatMotion'
import { KittSurface, TAU, clamp, lerpVec, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../kitt/kittSurface'

export const IKI_V2_GROUPS = {
  STATIC: 0,
  SEA_SURFACE: 1,
  BODY: 2,
  NECK: 3,
  HEAD: 4,
  JAW: 5,
  TAIL: 6,
  LIGHTHOUSE_LANTERN: 7,
  BUOY_L: 8,
  BUOY_R: 9,
  SHORE_ROCKS: 10,
} as const

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]
export const IKI_V2_BASE_Z = -1.78

// Rocky Nordic crag & towering stone lighthouse at back-left (clear of players & cards!)
export const LIGHTHOUSE_POS: Vec3 = [-2.28, 0, -2.58]
export const LIGHTHOUSE_LANTERN_POS: Vec3 = [-2.28, 2.48, -2.58]

// Complementary rugged Nordic sea-stack skerry on back-right
export const SKERRY_ROCK_POS: Vec3 = [2.42, 0, -2.52]

// 2 outer-edge lantern buoys anchored at official `seaBuoyPositions`
export const BUOY_BASE_POSITIONS: [Vec3, Vec3] = [
  [seaBuoyPositions[0][0], 0, seaBuoyPositions[0][1]],
  [seaBuoyPositions[1][0], 0, seaBuoyPositions[1][1]],
]
export const BUOY_LIGHT_POSITIONS: [Vec3, Vec3] = [
  [seaBuoyPositions[0][0], 0.58, seaBuoyPositions[0][1]],
  [seaBuoyPositions[1][0], 0.58, seaBuoyPositions[1][1]],
]

// Articulation pivots in Iki-Turso's local boss space
export const IKI_V2_PIVOTS = {
  NECK: [0, 0.90, 0.08] as Vec3,
  HEAD: [0, 1.98, 0.42] as Vec3,
  JAW: [0, 1.90, 0.55] as Vec3,
  MOUTH_LOCAL: [0, 1.92, 0.96] as Vec3,
  TAIL: [0, 0.34, -0.24] as Vec3,
}

const RAMPS = {
  seaDeep: [0x071624, 0x113248],
  seaMid: [0x0e2a3f, 0x20526d],
  seaFoam: [0x9cd8eb, 0xf0fbff],
  graniteDark: [0x1b2128, 0x3b444f],
  graniteLight: [0x3c454f, 0x74808c],
  cragMoss: [0x1c2b29, 0x3f5750],
  towerWhite: [0xb4bcc2, 0xe8eef2],
  towerRed: [0x7e1c1a, 0xc9352b],
  ironDark: [0x161b20, 0x38414a],
  copperRoof: [0x1f4542, 0x457d76],
  lanternAmber: [0xff9624, 0xfff09a],
  buoyRed: [0x8b201c, 0xd43e2d],
  buoyAmber: [0xff881c, 0xffe27a],
  // Iki-Turso sculpted sea-dragon armor & bioluminescence
  dragonDark: [0x0d212b, 0x1e4352],
  dragonScale: [0x143542, 0x2c6475],
  dragonBelly: [0x3d5c66, 0x7da0a8],
  finMembrane: [0x164a59, 0x3894a6],
  spineDark: [0x122b36, 0x2f5f70],
  bioCyan: [0x26d4eb, 0x9efaff],
  hornIvory: [0x3c454a, 0xa8b5b2],
  fangIvory: [0xc4c0b0, 0xf6f3e6],
  eyeAmber: [0xffa61c, 0xfff28a],
} as const

export function insideSeaOval(x: number, z: number, scale = 1.0) {
  const rx = TABLE_RX * scale
  const rz = TABLE_RZ * scale
  return (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1.0
}

export function seaSurfaceHeight(x: number, z: number) {
  // Subtle calm baseline height matching modern Pirstale arenas (-0.045) so players & shadow catcher align cleanly
  const ripple = Math.sin(x * 2.1 + z * 1.7) * 0.005 + Math.cos(x * 1.4 - z * 2.3) * 0.004
  return -0.045 + ripple
}

let cachedCloud: KittDioramaCloud | undefined

export function getIkiV2DioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildIkiV2DioramaCloud(1777)
  return cachedCloud
}

function buildIkiV2DioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  const rand = s.rand

  // 1. Stormy Nordic sea surface & smooth round-splat granite seawall rim
  buildSeaTabletop(s, rand)

  // 2. Back-left rocky crag & towering red/white stone Lighthouse + back-right skerry reef
  buildLighthouseAndCrags(s, rand)

  // 3. 2 outer-edge floating iron lantern buoys
  buildLanternBuoys(s)

  // 4. Razor-sharp sculpted articulated Nordic Sea-Dragon Iki-Turso
  buildIkiTursoBoss(s)

  // 5. Atmospheric lantern, buoy & Nordic sea-mist soft glow halos
  buildSeaGlows(s)

  return s.finish(
    new Set([
      IKI_V2_GROUPS.BODY,
      IKI_V2_GROUPS.NECK,
      IKI_V2_GROUPS.HEAD,
      IKI_V2_GROUPS.JAW,
      IKI_V2_GROUPS.TAIL,
    ]),
  )
}

function buildSeaTabletop(s: KittSurface, rand: () => number) {
  // Stormy Nordic sea surface (group = SEA_SURFACE -> animated waves + whitecap foam in vertex shader!)
  s.defaultGroup = IKI_V2_GROUPS.SEA_SURFACE
  const STEP = 0.090

  for (let row = -Math.ceil(TABLE_RZ / STEP); row <= Math.ceil(TABLE_RZ / STEP); row++) {
    for (let col = -Math.ceil(TABLE_RX / STEP); col <= Math.ceil(TABLE_RX / STEP); col++) {
      const x = col * STEP + (rand() - 0.5) * 0.014
      const z = row * STEP + (rand() - 0.5) * 0.014
      const r2 = (x * x) / (TABLE_RX * TABLE_RX) + (z * z) / (TABLE_RZ * TABLE_RZ)
      if (r2 > 0.992) continue

      const y = seaSurfaceHeight(x, z)
      const distLh = Math.hypot(x - LIGHTHOUSE_POS[0], z - LIGHTHOUSE_POS[2])
      const distSkerry = Math.hypot(x - SKERRY_ROCK_POS[0], z - SKERRY_ROCK_POS[2])
      const distBoss = Math.hypot(x, z - IKI_V2_BASE_Z)

      // Deep trench near center-back, lighter choppy swells across playfield
      const waveStreak = 0.5 + 0.5 * Math.sin(x * 1.9 + z * 2.6 + Math.sin(x * 0.9 - z * 1.1) * 1.4)
      let colHex = mixColor(
        pigment(RAMPS.seaDeep, 0.25 + 0.55 * waveStreak + 0.12 * rand()),
        pigment(RAMPS.seaMid, 0.35 + 0.45 * waveStreak),
        clamp(0.32 + 0.48 * waveStreak, 0, 1),
      )

      // White foam halos churning around the lighthouse crag, skerry rock, seawall & boss lair
      const rimFoam = clamp((r2 - 0.88) / 0.11, 0, 1) * (0.45 + 0.55 * Math.sin(x * 5.2 - z * 4.4))
      const cragFoam = distLh < 1.15 ? clamp(1 - Math.abs(distLh - 0.84) / 0.24, 0, 1) : 0
      const skerryFoam = distSkerry < 0.95 ? clamp(1 - Math.abs(distSkerry - 0.68) / 0.22, 0, 1) : 0
      const lairFoam = distBoss < 1.05 ? clamp(1 - Math.abs(distBoss - 0.72) / 0.26, 0, 1) * 0.48 : 0
      const foamAmt = clamp(Math.max(rimFoam * 0.52, cragFoam * 0.72, skerryFoam * 0.64, lairFoam), 0, 0.85)

      let emissive = 0
      if (foamAmt > 0.05) {
        colHex = mixColor(colHex, pigment(RAMPS.seaFoam, 0.62 + 0.35 * rand()), foamAmt)
        emissive = foamAmt * 0.18
      }

      s.dot([x, y, z], [0, 1, 0], STEP * 0.98, colHex, {
        thickness: 0.16,
        shape: 0,
        emissive,
        group: IKI_V2_GROUPS.SEA_SURFACE,
      })
    }
  }

  // Smooth round-splat Nordic granite seawall rim around the oval tabletop (ZERO sawtooth edges!)
  s.defaultGroup = IKI_V2_GROUPS.STATIC
  const rimSegs = 168
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * TAU
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const rx = TABLE_RX * 0.988
    const rz = TABLE_RZ * 0.988
    const x = cos * rx
    const z = sin * rz
    const topY = seaSurfaceHeight(x * 0.96, z * 0.96) + 0.055
    const outN: Vec3 = [cos / rx, -0.14, sin / rz]

    // Top rounded granite seawall coping stone
    const copingCol = pigment(RAMPS.graniteLight, 0.42 + 0.22 * Math.sin(i * 0.8) + 0.16 * rand())
    s.dot([x * 0.994, topY, z * 0.994], [cos * 0.25, 0.94, sin * 0.25], 0.118, copingCol, {
      thickness: 0.38,
      shape: 0,
      group: IKI_V2_GROUPS.STATIC,
    })

    // 4 stepped seawall exterior courses descending cleanly below the waterline
    for (let layer = 0; layer < 4; layer++) {
      const ly = topY - 0.055 - layer * 0.088
      const inset = 1.0 - layer * 0.009
      const wetShade = clamp(0.62 - layer * 0.14 + 0.10 * rand(), 0.08, 0.92)
      const c = layer === 0 ? pigment(RAMPS.graniteLight, wetShade) : pigment(RAMPS.graniteDark, wetShade)
      s.dot([x * inset, ly, z * inset], outN, 0.122 - layer * 0.008, c, {
        thickness: 0.44,
        shape: 0,
        group: IKI_V2_GROUPS.STATIC,
      })
    }
  }
}

function buildLighthouseAndCrags(s: KittSurface, rand: () => number) {
  s.defaultGroup = IKI_V2_GROUPS.STATIC
  const [lx, , lz] = LIGHTHOUSE_POS

  // === 1. JAGGED GRANITE CRAG ISLAND UNDER LIGHTHOUSE ===
  const cragSlabs: { off: Vec3; dims: Vec3; yaw: number; ramp: readonly number[] }[] = [
    { off: [0.0, 0.22, 0.0], dims: [1.18, 0.62, 1.12], yaw: 0.22, ramp: RAMPS.graniteDark },
    { off: [0.36, 0.16, 0.28], dims: [0.68, 0.46, 0.64], yaw: 0.72, ramp: RAMPS.graniteLight },
    { off: [-0.38, 0.18, 0.22], dims: [0.64, 0.50, 0.68], yaw: -0.45, ramp: RAMPS.graniteDark },
    { off: [0.16, 0.14, -0.42], dims: [0.76, 0.42, 0.58], yaw: 0.38, ramp: RAMPS.cragMoss },
    { off: [-0.24, 0.34, -0.14], dims: [0.78, 0.36, 0.74], yaw: -0.20, ramp: RAMPS.graniteLight },
    { off: [0.56, 0.05, 0.02], dims: [0.44, 0.26, 0.52], yaw: 0.55, ramp: RAMPS.graniteDark },
  ]
  for (const slab of cragSlabs) {
    s.block(
      [lx + slab.off[0], slab.off[1], lz + slab.off[2]],
      slab.dims,
      slab.ramp,
      { step: 0.058, yaw: slab.yaw, shape: 1, skipBottom: true, group: IKI_V2_GROUPS.STATIC },
    )
  }

  // === 2. TOWERING NORDIC STONE LIGHTHOUSE (RED & WHITE BANDS + GALLERY + AMBER LANTERN) ===
  const towerBaseY = 0.48
  const towerTopY = 2.22
  const towerHeight = towerTopY - towerBaseY
  const rings = 30
  for (let i = 0; i <= rings; i++) {
    const u = i / rings
    const y = towerBaseY + u * towerHeight
    const r = 0.36 * (1 - u * 0.36)
    // Classic 5 alternating red & white horizontal maritime bands
    const band = Math.floor(u * 5.0)
    const isRed = band === 1 || band === 3
    const ringRamp = isRed ? RAMPS.towerRed : RAMPS.towerWhite
    const segs = Math.max(12, Math.ceil((TAU * r) / 0.064))
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      // Slit watch-windows facing the sea
      const isWindow = (band === 2 && Math.abs(u - 0.50) < 0.045 && Math.abs(a - 0.85) < 0.28)
      const col = isWindow
        ? pigment(RAMPS.lanternAmber, 0.78)
        : pigment(ringRamp, 0.48 + 0.26 * ca + 0.14 * rand())
      s.dot([lx + ca * r, y, lz + sa * r], [ca, 0.04, sa], 0.056, col, {
        thickness: 0.24,
        shape: 1,
        emissive: isWindow ? 1.15 : 0,
        group: IKI_V2_GROUPS.STATIC,
      })
    }
  }

  // Recessed iron doorway facing front-right toward the ocean
  s.block([lx + 0.24, towerBaseY + 0.22, lz + 0.24], [0.16, 0.34, 0.14], RAMPS.ironDark, {
    step: 0.036,
    yaw: -0.78,
    shape: 1,
    skipBottom: true,
    group: IKI_V2_GROUPS.STATIC,
  })

  // Stone corbel ring & cantilevered black iron gallery catwalk at y = 2.22
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    s.dot([lx + ca * 0.31, towerTopY, lz + sa * 0.31], [ca * 0.4, 0.9, sa * 0.4], 0.058, pigment(RAMPS.ironDark, 0.55), {
      thickness: 0.36,
      shape: 1,
      group: IKI_V2_GROUPS.STATIC,
    })
    // Iron gallery railing posts & top handrail
    if (i % 3 === 0) {
      s.rod([lx + ca * 0.32, towerTopY, lz + sa * 0.32], [lx + ca * 0.32, towerTopY + 0.16, lz + sa * 0.32], 0.016, pigment(RAMPS.ironDark, 0.65), {
        step: 0.028,
        shape: 1,
        group: IKI_V2_GROUPS.STATIC,
      })
    }
    const aNext = ((i + 1) / 24) * TAU
    s.rod(
      [lx + ca * 0.32, towerTopY + 0.15, lz + sa * 0.32],
      [lx + Math.cos(aNext) * 0.32, towerTopY + 0.15, lz + Math.sin(aNext) * 0.32],
      0.014,
      pigment(RAMPS.ironDark, 0.72),
      { step: 0.028, shape: 1, group: IKI_V2_GROUPS.STATIC },
    )
  }

  // === 3. GLOWING AMBER LANTERN ROOM (group = LIGHTHOUSE_LANTERN -> scaled by cfg.beacon!) ===
  s.defaultGroup = IKI_V2_GROUPS.LIGHTHOUSE_LANTERN
  for (let row = 0; row < 5; row++) {
    const ly = towerTopY + 0.08 + row * 0.072
    const r = 0.21
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * TAU
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      s.dot([lx + ca * r, ly, lz + sa * r], [ca, 0, sa], 0.054, pigment(RAMPS.lanternAmber, 0.68 + 0.28 * Math.sin(row * 1.1)), {
        thickness: 0.34,
        shape: 1,
        emissive: 1.75,
        group: IKI_V2_GROUPS.LIGHTHOUSE_LANTERN,
      })
    }
  }
  // Vertical iron window mullions framing the glowing lantern room
  s.defaultGroup = IKI_V2_GROUPS.STATIC
  for (let m = 0; m < 6; m++) {
    const a = (m / 6) * TAU
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    s.rod(
      [lx + ca * 0.23, towerTopY + 0.04, lz + sa * 0.23],
      [lx + ca * 0.23, towerTopY + 0.42, lz + sa * 0.23],
      0.016,
      pigment(RAMPS.ironDark, 0.55),
      { step: 0.028, shape: 1, group: IKI_V2_GROUPS.STATIC },
    )
  }

  // Conical dark patina-copper cupola roof + lightning finial spire
  const roofBaseY = towerTopY + 0.42
  for (let row = 0; row < 8; row++) {
    const u = row / 7
    const ry = roofBaseY + u * 0.28
    const r = 0.27 * (1 - u * 0.90)
    const segs = Math.max(6, Math.ceil((TAU * r) / 0.052))
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      s.dot([lx + ca * r, ry, lz + sa * r], [ca * 0.72, 0.69, sa * 0.72], 0.048, pigment(RAMPS.copperRoof, 0.35 + 0.45 * u), {
        thickness: 0.28,
        shape: 1,
        group: IKI_V2_GROUPS.STATIC,
      })
    }
  }
  s.rod([lx, roofBaseY + 0.26, lz], [lx, roofBaseY + 0.52, lz], 0.018, pigment(RAMPS.ironDark, 0.75), {
    step: 0.025,
    shape: 1,
    group: IKI_V2_GROUPS.STATIC,
  })

  // === 4. COMPLEMENTARY BACK-RIGHT JAGGED SEA-STACK SKERRY REEF ===
  s.defaultGroup = IKI_V2_GROUPS.SHORE_ROCKS
  const [rx, , rz] = SKERRY_ROCK_POS
  const skerrySlabs: { off: Vec3; dims: Vec3; yaw: number; ramp: readonly number[] }[] = [
    { off: [0.0, 0.24, 0.0], dims: [0.88, 0.64, 0.82], yaw: -0.35, ramp: RAMPS.graniteDark },
    { off: [-0.26, 0.44, -0.10], dims: [0.48, 0.58, 0.46], yaw: 0.24, ramp: RAMPS.graniteLight },
    { off: [0.28, 0.14, 0.22], dims: [0.56, 0.38, 0.52], yaw: -0.62, ramp: RAMPS.cragMoss },
    { off: [-0.46, 0.08, 0.18], dims: [0.38, 0.26, 0.40], yaw: 0.40, ramp: RAMPS.graniteDark },
  ]
  for (const slab of skerrySlabs) {
    s.block([rx + slab.off[0], slab.off[1], rz + slab.off[2]], slab.dims, slab.ramp, {
      step: 0.056,
      yaw: slab.yaw,
      shape: 1,
      skipBottom: true,
      group: IKI_V2_GROUPS.SHORE_ROCKS,
    })
  }
  s.defaultGroup = IKI_V2_GROUPS.STATIC
}

function buildLanternBuoys(s: KittSurface) {
  const groups = [IKI_V2_GROUPS.BUOY_L, IKI_V2_GROUPS.BUOY_R] as const

  BUOY_BASE_POSITIONS.forEach(([bx, , bz], idx) => {
    const grp = groups[idx]
    s.defaultGroup = grp

    // Dark iron waterline ring & buoyant red-steel conical float drum
    for (let row = 0; row < 5; row++) {
      const u = row / 4
      const y = -0.02 + u * 0.22
      const r = 0.23 - u * 0.06
      const colRamp = row === 0 ? RAMPS.ironDark : RAMPS.buoyRed
      const segs = 12
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * TAU
        const ca = Math.cos(a)
        const sa = Math.sin(a)
        s.dot([bx + ca * r, y, bz + sa * r], [ca, 0.25, sa], 0.048, pigment(colRamp, 0.45 + 0.35 * ca), {
          thickness: 0.34,
          shape: 1,
          group: grp,
        })
      }
    }

    // 4 tapered iron lattice struts rising to lantern platform at y = 0.52
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI * 0.25
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      s.rod(
        [bx + ca * 0.15, 0.18, bz + sa * 0.15],
        [bx + ca * 0.075, 0.52, bz + sa * 0.075],
        0.016,
        pigment(RAMPS.ironDark, 0.62),
        { step: 0.026, shape: 1, group: grp },
      )
    }

    // Lantern collar & top cap
    s.block([bx, 0.52, bz], [0.16, 0.036, 0.16], RAMPS.ironDark, { step: 0.032, shape: 1, skipBottom: false, group: grp })
    s.block([bx, 0.66, bz], [0.15, 0.038, 0.15], RAMPS.ironDark, { step: 0.032, shape: 1, skipBottom: false, group: grp })

    // Glowing amber nautical beacon lens (emissive > 0.85 -> dynamically scaled by uBuoyLight in shader!)
    s.block([bx, 0.59, bz], [0.115, 0.115, 0.115], RAMPS.buoyAmber, {
      step: 0.028,
      shape: 1,
      emissive: 1.65,
      skipBottom: false,
      group: grp,
    })
  })
  s.defaultGroup = IKI_V2_GROUPS.STATIC
}

function buildIkiTursoBoss(s: KittSurface) {
  // Sculpted Nordic Sea-Dragon / Leviathan Iki-Turso in local boss space
  // Razor-sharp armored scales (`shape: 1`), jagged dorsal spines, curved sea-horns, glowing amber-cyan eyes & gill slits!

  // === 1. COILED ARMORED LOWER BODY & CHEST (BODY) ===
  s.defaultGroup = IKI_V2_GROUPS.BODY
  // Thick emerging serpentine lower coil surging up from below the ocean surface (y: -0.45 -> 0.96)
  s.tube(
    (t) => [
      Math.sin(t * Math.PI * 0.85) * 0.22,
      -0.42 + t * 1.38,
      -0.28 + Math.sin(t * Math.PI * 0.72) * 0.44,
    ],
    (t) => 0.44 - 0.12 * t + 0.06 * Math.sin(t * Math.PI),
    (t, a) => {
      const belly = Math.cos(a) > 0.42
      const scaleBand = 0.10 * Math.sin(t * 28.0 + a * 2.0)
      return belly
        ? pigment(RAMPS.dragonBelly, 0.46 + 0.28 * Math.cos(a) + scaleBand)
        : pigment(RAMPS.dragonScale, 0.28 + 0.42 * t + scaleBand)
    },
    { step: 0.042, shape: 1, group: IKI_V2_GROUPS.BODY },
  )

  // Chiseled overlapping breastplate & armored pectoral collar plates
  for (let i = 0; i < 5; i++) {
    const ty = 0.14 + i * 0.165
    const tz = 0.26 + Math.sin((i / 4) * Math.PI) * 0.14
    const tw = 0.44 - i * 0.028
    s.block([0, ty, tz], [tw, 0.11, 0.10], RAMPS.dragonBelly, {
      step: 0.034,
      shape: 1,
      skipBottom: false,
      group: IKI_V2_GROUPS.BODY,
    })
  }

  // Sweeping angular pectoral sea-fins flaring from both sides of the armored torso
  for (const side of [-1, 1] as const) {
    // Heavy armored fin spine strut
    s.tube(
      (t) => [side * (0.36 + t * 0.62), 0.76 - t * 0.22 + Math.sin(t * Math.PI) * 0.12, 0.08 - t * 0.36],
      (t) => 0.095 * (1 - 0.62 * t),
      (t) => pigment(RAMPS.dragonDark, 0.38 + 0.38 * t),
      { step: 0.032, shape: 1, group: IKI_V2_GROUPS.BODY },
    )
    // Jagged ribbed fin membrane blades
    for (let k = 0; k < 4; k++) {
      const u = (k + 0.5) / 4
      const fx = side * (0.44 + u * 0.48)
      const fy = 0.62 - u * 0.24
      const fz = -0.02 - u * 0.34
      s.block([fx, fy, fz], [0.22, 0.055, 0.34 - u * 0.08], RAMPS.finMembrane, {
        step: 0.032,
        yaw: side * (0.42 + u * 0.18),
        shape: 1,
        emissive: k >= 2 ? 0.36 : 0.12,
        skipBottom: false,
        group: IKI_V2_GROUPS.BODY,
      })
    }
  }

  // Jagged dorsal ridge spines along upper back (BODY)
  for (let i = 0; i < 4; i++) {
    const u = i / 3
    const sy = 0.18 + u * 0.68
    const sz = -0.26 + u * 0.12
    const sh = 0.24 + u * 0.08
    s.block([0, sy, sz - sh * 0.38], [0.08, sh * 0.68, sh * 0.72], RAMPS.spineDark, {
      step: 0.032,
      shape: 1,
      skipBottom: false,
      group: IKI_V2_GROUPS.BODY,
    })
    s.block([0, sy + 0.04, sz - sh * 0.78], [0.048, sh * 0.45, sh * 0.46], RAMPS.bioCyan, {
      step: 0.026,
      shape: 1,
      emissive: 0.48,
      skipBottom: false,
      group: IKI_V2_GROUPS.BODY,
    })
  }

  // === 2. ARTICULATED SINUOUS SERPENTINE NECK + BIOLUMINESCENT GILLS + DORSAL CREST (NECK) ===
  s.defaultGroup = IKI_V2_GROUPS.NECK
  const neckPath = (t: number): Vec3 => [
    0,
    0.88 + t * 1.12,
    0.08 - Math.sin(t * Math.PI * 0.85) * 0.24 + t * 0.34,
  ]
  s.tube(
    neckPath,
    (t) => 0.31 * (1 - 0.34 * t) + 0.03 * Math.sin(t * Math.PI),
    (t, a) => {
      const belly = Math.cos(a) > 0.44
      const ring = 0.10 * Math.sin(t * 32.0)
      return belly
        ? pigment(RAMPS.dragonBelly, 0.48 + 0.28 * Math.cos(a) + ring)
        : pigment(RAMPS.dragonScale, 0.30 + 0.40 * t + ring)
    },
    { step: 0.038, shape: 1, group: IKI_V2_GROUPS.NECK },
  )

  // Stepped armored throat scutes down front of neck
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.5) / 6
    const np = neckPath(u)
    const r = 0.27 * (1 - 0.30 * u)
    s.block([0, np[1], np[2] + r * 0.82], [r * 1.15, 0.085, 0.075], RAMPS.dragonBelly, {
      step: 0.030,
      shape: 1,
      skipBottom: false,
      group: IKI_V2_GROUPS.NECK,
    })
  }

  // 4 pairs of glowing cyan-turquoise bioluminescent GILL SLITS along both sides of the neck!
  for (let i = 0; i < 4; i++) {
    const u = 0.20 + i * 0.19
    const np = neckPath(u)
    const r = 0.28 * (1 - 0.30 * u)
    for (const side of [-1, 1] as const) {
      // Dark armored gill cowling ridge
      s.block([side * (r * 0.94), np[1] + 0.02, np[2] + 0.02], [0.065, 0.095, 0.14], RAMPS.dragonDark, {
        step: 0.026,
        yaw: side * 0.28,
        shape: 1,
        skipBottom: false,
        group: IKI_V2_GROUPS.NECK,
      })
      // Glowing bioluminescent cyan gill slit core (emissive: 0.62 -> flares bright cyan-white with uWaterCharge!)
      s.block([side * (r * 1.02), np[1], np[2] + 0.05], [0.042, 0.055, 0.11], RAMPS.bioCyan, {
        step: 0.022,
        yaw: side * 0.28,
        shape: 1,
        emissive: 0.62,
        skipBottom: false,
        group: IKI_V2_GROUPS.NECK,
      })
    }
  }

  // Tall serrated jagged dorsal spine ridge running up the back of the neck
  for (let i = 0; i < 7; i++) {
    const u = i / 6
    const np = neckPath(u)
    const sh = 0.26 + Math.sin(u * Math.PI) * 0.14
    s.block([0, np[1] + 0.03, np[2] - 0.26 - sh * 0.30], [0.068, sh * 0.56, sh * 0.64], RAMPS.spineDark, {
      step: 0.028,
      shape: 1,
      skipBottom: false,
      group: IKI_V2_GROUPS.NECK,
    })
    s.block([0, np[1] + 0.07, np[2] - 0.26 - sh * 0.74], [0.042, sh * 0.40, sh * 0.44], RAMPS.bioCyan, {
      step: 0.024,
      shape: 1,
      emissive: 0.52,
      skipBottom: false,
      group: IKI_V2_GROUPS.NECK,
    })
  }

  // === 3. SCULPTED NORDIC SEA-DRAGON HEAD, CURVED SEA-HORNS & GLOWING EYES (HEAD) ===
  s.defaultGroup = IKI_V2_GROUPS.HEAD
  // Armored wedge dragon cranium
  s.block([0, 2.08, 0.44], [0.40, 0.28, 0.44], RAMPS.dragonDark, {
    step: 0.030,
    shape: 1,
    skipBottom: false,
    group: IKI_V2_GROUPS.HEAD,
  })
  // Tapered angular sea-serpent upper snout + flared nostril bridge
  s.block([0, 2.04, 0.80], [0.29, 0.18, 0.42], RAMPS.dragonScale, {
    step: 0.028,
    shape: 1,
    skipBottom: false,
    group: IKI_V2_GROUPS.HEAD,
  })
  s.block([0, 2.02, 1.04], [0.21, 0.14, 0.18], RAMPS.dragonDark, {
    step: 0.024,
    shape: 1,
    skipBottom: false,
    group: IKI_V2_GROUPS.HEAD,
  })
  // Central cranial ridge crest
  s.block([0, 2.22, 0.54], [0.09, 0.09, 0.44], RAMPS.spineDark, {
    step: 0.024,
    shape: 1,
    skipBottom: false,
    group: IKI_V2_GROUPS.HEAD,
  })

  // Heavy scowling brow armor plates, blazing amber-cyan eyes, twin sweeping SEA-HORNS & cheek frills!
  for (const side of [-1, 1] as const) {
    // Scowling brow ridge
    s.block([side * 0.17, 2.18, 0.60], [0.10, 0.075, 0.34], RAMPS.dragonDark, {
      step: 0.024,
      yaw: side * -0.14,
      shape: 1,
      skipBottom: false,
      group: IKI_V2_GROUPS.HEAD,
    })
    // Fierce glowing amber-cyan eye (amber core + cyan inner glint!)
    s.dot([side * 0.175, 2.11, 0.66], [side * 0.48, 0.12, 0.86], 0.044, pigment(RAMPS.eyeAmber, 0.92), {
      thickness: 0.72,
      shape: 1,
      emissive: 1.72,
      group: IKI_V2_GROUPS.HEAD,
    })
    s.dot([side * 0.185, 2.115, 0.69], [side * 0.42, 0.12, 0.90], 0.022, pigment(RAMPS.bioCyan, 0.95), {
      thickness: 0.75,
      shape: 1,
      emissive: 1.85,
      group: IKI_V2_GROUPS.HEAD,
    })

    // Twin dramatic sweeping curved Nordic SEA-HORNS arching up & back from crown
    s.tube(
      (t) => [
        side * (0.16 + t * 0.34 + Math.sin(t * Math.PI) * 0.08),
        2.18 + t * 0.56 - t * t * 0.14,
        0.36 - t * 0.58 + t * t * 0.16,
      ],
      (t) => 0.072 * (1 - 0.78 * t),
      (t) => pigment(RAMPS.hornIvory, 0.25 + 0.72 * t),
      { step: 0.026, shape: 1, group: IKI_V2_GROUPS.HEAD },
    )

    // Secondary swept lateral cheek-frill sea-spikes
    s.tube(
      (t) => [side * (0.21 + t * 0.28), 2.02 - t * 0.06, 0.44 - t * 0.34],
      (t) => 0.048 * (1 - 0.75 * t),
      (t) => (t > 0.62 ? pigment(RAMPS.bioCyan, 0.75) : pigment(RAMPS.spineDark, 0.45 + 0.4 * t)),
      { step: 0.024, shape: 1, emissive: 0.30, group: IKI_V2_GROUPS.HEAD },
    )
  }

  // Razor-sharp curved upper ivory sea-dragon fangs
  for (const fx of [-0.11, -0.055, 0, 0.055, 0.11]) {
    const fz = 1.04 - Math.abs(fx) * 1.45
    const fh = Math.abs(fx) > 0.08 ? 0.095 : 0.068
    s.block([fx, 1.94 - fh * 0.25, fz], [0.026, fh, 0.026], RAMPS.fangIvory, {
      step: 0.018,
      shape: 1,
      skipBottom: false,
      group: IKI_V2_GROUPS.HEAD,
    })
  }

  // Glowing bioluminescent sea-fire throat core inside mouth (ignites intensely during Water Jet!)
  s.block([0, 1.93, 0.68], [0.18, 0.11, 0.26], RAMPS.bioCyan, {
    step: 0.026,
    shape: 1,
    emissive: 0.58,
    skipBottom: false,
    group: IKI_V2_GROUPS.HEAD,
  })

  // === 4. ARTICULATED HINGED LOWER JAW + FANGS + CHIN SPIKES (JAW) ===
  s.defaultGroup = IKI_V2_GROUPS.JAW
  s.block([0, 1.85, 0.78], [0.26, 0.11, 0.50], RAMPS.dragonBelly, {
    step: 0.028,
    shape: 1,
    skipBottom: false,
    group: IKI_V2_GROUPS.JAW,
  })
  // Armored chin barbels / keel spikes
  s.block([0, 1.76, 0.94], [0.10, 0.09, 0.18], RAMPS.dragonDark, {
    step: 0.022,
    shape: 1,
    skipBottom: false,
    group: IKI_V2_GROUPS.JAW,
  })
  for (const fx of [-0.095, -0.045, 0.045, 0.095]) {
    s.block([fx, 1.92, 0.99 - Math.abs(fx) * 1.35], [0.024, 0.072, 0.024], RAMPS.fangIvory, {
      step: 0.018,
      shape: 1,
      skipBottom: false,
      group: IKI_V2_GROUPS.JAW,
    })
  }

  // === 5. MASSIVE COILED SERPENTINE TAIL + DORSAL FINS + SPLIT FLUKE (TAIL) ===
  s.defaultGroup = IKI_V2_GROUPS.TAIL
  // Sweeping serpentine tail coiling out to the right-rear flank (ready to whip across the entire player formation!)
  const tailPath = (t: number): Vec3 => [
    Math.sin(t * Math.PI * 1.15) * 1.35 + t * 0.45,
    0.34 + Math.sin(t * Math.PI * 1.35) * 0.28 - t * 0.12,
    -0.24 - Math.sin(t * Math.PI * 0.85) * 0.95 - t * 0.55,
  ]
  s.tube(
    tailPath,
    (t) => 0.34 * (1 - 0.76 * t),
    (t, a) => {
      const belly = Math.cos(a) > 0.50
      const band = 0.09 * Math.sin(t * 36.0)
      return belly
        ? pigment(RAMPS.dragonBelly, 0.44 + 0.25 * (1 - t) + band)
        : pigment(RAMPS.dragonScale, 0.26 + 0.42 * (1 - t) + band)
    },
    { step: 0.040, shape: 1, group: IKI_V2_GROUPS.TAIL },
  )

  // Jagged dorsal ridge spines running down the armored tail
  for (let i = 0; i < 8; i++) {
    const u = 0.08 + (i / 7) * 0.78
    const tp = tailPath(u)
    const sh = (0.28 - u * 0.14) * (0.85 + 0.25 * Math.sin(u * Math.PI))
    s.block([tp[0], tp[1] + 0.14 + sh * 0.42, tp[2]], [0.062, sh * 0.72, 0.12], RAMPS.spineDark, {
      step: 0.028,
      yaw: 0.45 - u * 0.95,
      shape: 1,
      skipBottom: false,
      group: IKI_V2_GROUPS.TAIL,
    })
    s.block([tp[0], tp[1] + 0.18 + sh * 0.76, tp[2]], [0.038, sh * 0.42, 0.08], RAMPS.bioCyan, {
      step: 0.024,
      yaw: 0.45 - u * 0.95,
      shape: 1,
      emissive: 0.46,
      skipBottom: false,
      group: IKI_V2_GROUPS.TAIL,
    })
  }

  // Wide blade-like split sea-dragon tail fluke fin at tail tip!
  const tip = tailPath(1.0)
  for (const sgn of [-1, 1] as const) {
    const lobeEnd: Vec3 = [tip[0] + 0.36 + sgn * 0.16, tip[1] + sgn * 0.22, tip[2] - 0.18 + sgn * 0.26]
    s.tube(
      (t) => lerpVec(tip, lobeEnd, t),
      (t) => 0.065 * (1 - 0.65 * t),
      (t) => pigment(RAMPS.finMembrane, 0.45 + 0.45 * t),
      { step: 0.026, shape: 1, emissive: 0.34, group: IKI_V2_GROUPS.TAIL },
    )
    const midLobe = lerpVec(tip, lobeEnd, 0.56)
    s.block(midLobe, [0.34, 0.052, 0.24], RAMPS.finMembrane, {
      step: 0.028,
      yaw: sgn * 0.48,
      shape: 1,
      emissive: 0.38,
      skipBottom: false,
      group: IKI_V2_GROUPS.TAIL,
    })
  }

  s.defaultGroup = IKI_V2_GROUPS.STATIC
}

function buildSeaGlows(s: KittSurface) {
  // Warm golden-amber lantern bloom around the Lighthouse lantern room (scaled by uBeacon!)
  s.glow(LIGHTHOUSE_LANTERN_POS, [0.58, 0.52, 0.58], 0xffa634, 0.52, {
    group: IKI_V2_GROUPS.LIGHTHOUSE_LANTERN,
    additive: 1,
  })
  s.glow(LIGHTHOUSE_LANTERN_POS, [1.15, 0.72, 1.15], 0xff8220, 0.22, {
    group: IKI_V2_GROUPS.LIGHTHOUSE_LANTERN,
    additive: 1,
  })

  // Warm amber halos around left & right floating outer-edge lantern buoys (scaled by uBuoyLight!)
  s.glow(BUOY_LIGHT_POSITIONS[0], [0.48, 0.48, 0.48], 0xff9228, 0.42, {
    group: IKI_V2_GROUPS.BUOY_L,
    additive: 1,
  })
  s.glow(BUOY_LIGHT_POSITIONS[1], [0.48, 0.48, 0.48], 0xff9228, 0.42, {
    group: IKI_V2_GROUPS.BUOY_R,
    additive: 1,
  })

  // Cold Nordic stormy sea-mist horizon glow behind Iki-Turso
  s.glow([0, 0.92, -3.55], [3.05, 1.05, 1.05], 0x2284a8, 0.16, {
    group: IKI_V2_GROUPS.STATIC,
    additive: 1,
  })
}
