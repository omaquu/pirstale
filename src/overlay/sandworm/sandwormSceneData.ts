// Hiekkamato (Sandworm) Desert Dunes Raid Arena procedural Gaussian splat builder
// Matches Pirstale Varjolukki oval tabletop (seaRadii = [3.7238, 4.6764], exponent = 2)
// Splits into separate 'table' and 'boss' ArenaArtLayer buckets with 6 articulated Sandworm body/jaw groups!

import { SANDWORM_BASE_Z } from '../../cards/sandwormCombat.mjs'
import { seaBuoyPositions, seaRadii } from '../ikiTurso/SeaFloatMotion'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../kitt/kittSurface'

export const SANDWORM_GROUPS = {
  STATIC: 0,
  WORM_LOWER: 1,
  WORM_MID: 2,
  WORM_HEAD: 3,
  WORM_MAW_OUTER: 4,
  WORM_MAW_INNER: 5,
  BRAZIER_FLAME: 7,
} as const

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]
export { SANDWORM_BASE_Z }

// Pivots for articulated Dune Sandworm spine & concentric circular maw (in worm-local coordinates)
export const WORM_PIVOTS = {
  MID: [0, 0.72, 0.08] as Vec3,
  HEAD: [0, 1.72, 0.24] as Vec3,
  MAW: [0, 2.04, 0.62] as Vec3,
}

const RAMPS = {
  sandBright: [0xc46b31, 0xf2b96d],
  sandShadow: [0x6e3116, 0xb85a28],
  sandstone: [0x4c2113, 0xa8552d],
  mesaRock: [0x3d1c14, 0x874427],
  bone: [0x8c7760, 0xe8d9be],
  wormArmor: [0x3a281b, 0xa68562],
  wormDust: [0x8f7353, 0xd9c29e],
  wormCrease: [0x1c120c, 0x3f2c1e],
  wormBelly: [0x4b3423, 0x9c7b58],
  mawAbyss: [0x060404, 0x1a120d],
  baleenOuter: [0x786248, 0xd9c7a6],
  baleenTooth: [0xb09c7e, 0xf7eed8],
  spiceGlow: [0xd96e1c, 0xffd275],
} as const

export function insideDesertOval(x: number, z: number, scale = 1.0) {
  const rx = TABLE_RX * scale
  const rz = TABLE_RZ * scale
  return (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1.0
}

/**
 * Windswept desert sand dune heightfield:
 * - Sweeping S-curved dunes & crater rim in the rear/flanks
 * - Smoothly flattened around the front 12-card & player arc (z > 0.15) so all cards (y=0.036)
 *   and 3D player heroes (y=0.03) sit cleanly on top of the desert floor without clipping!
 */
export function duneHeight(x: number, z: number) {
  // Keep front card/player arena cleanly below card height (y = 0.036)
  const frontFlat = clamp((0.35 - z) / 1.45, 0, 1)
  const flatCurve = frontFlat * frontFlat * (3 - 2 * frontFlat)

  // Sweeping diagonal desert dunes + wind ripples
  const ridge1 = Math.sin(x * 1.12 + z * 0.85 + Math.sin(z * 0.7) * 0.9) * 0.22
  const ridge2 = Math.cos(x * 0.68 - z * 1.18) * 0.14
  const ripple = Math.sin(x * 8.2 + z * 4.4) * 0.011

  // Rear dune rise framing the worm & desert horizon
  const rearRise = clamp((-z - 1.65) / 2.6, 0, 1)
  const backDune = rearRise * rearRise * (0.58 + 0.18 * Math.cos(x * 1.35))

  // Circular sand-eruption crater mound around the Sandworm's emergence point
  const cd = Math.hypot(x, z - SANDWORM_BASE_Z)
  const craterRim = Math.exp(-Math.pow((cd - 1.02) / 0.42, 2)) * 0.34
  const craterPit = Math.exp(-Math.pow(cd / 0.62, 2)) * -0.18

  const baseY = -0.055 + ripple
  return baseY + (ridge1 + ridge2 + backDune) * flatCurve + craterRim + craterPit
}

let cachedCloud: KittDioramaCloud | undefined

export function getSandwormDioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildSandwormDioramaCloud(2026)
  return cachedCloud
}

function buildSandwormDioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  const rand = s.rand

  // 1. VARJOLUKKI-OVAL DESERT DUNES FLOOR + LAYERED SANDSTONE RIM
  buildDesertTabletop(s, rand)

  // 2. DESERT ROCK SPIRES, SUN-BLEACHED FOSSIL RIBS, BRAZIERS & SUN
  buildDesertProps(s, rand)

  // 3. COLOSSAL ARTICULATED SANDWORM (LOCAL SPACE AT ORIGIN)
  buildSandwormBoss(s, rand)

  // 4. WARM DESERT ATMOSPHERIC GLOWS
  buildDesertGlows(s)

  return s.finish(
    new Set([
      SANDWORM_GROUPS.WORM_LOWER,
      SANDWORM_GROUPS.WORM_MID,
      SANDWORM_GROUPS.WORM_HEAD,
      SANDWORM_GROUPS.WORM_MAW_OUTER,
      SANDWORM_GROUPS.WORM_MAW_INNER,
    ]),
  )
}

function buildDesertTabletop(s: KittSurface, rand: () => number) {
  s.defaultGroup = SANDWORM_GROUPS.STATIC
  const STEP = 0.088

  for (let row = -Math.ceil(TABLE_RZ / STEP); row <= Math.ceil(TABLE_RZ / STEP); row++) {
    for (let col = -Math.ceil(TABLE_RX / STEP); col <= Math.ceil(TABLE_RX / STEP); col++) {
      const x = (col + (row & 1) * 0.5) * STEP
      const z = row * STEP
      if (!insideDesertOval(x, z)) continue

      const y = duneHeight(x, z)
      const eps = 0.08
      const gx = (duneHeight(x + eps, z) - duneHeight(x - eps, z)) / (2 * eps)
      const gz = (duneHeight(x, z + eps) - duneHeight(x, z - eps)) / (2 * eps)
      const inv = 1 / Math.hypot(-gx, 1, -gz)
      const nx = -gx * inv
      const ny = inv
      const nz = -gz * inv

      // Sunlit golden slope vs burnt-terracotta leeward dune shadow
      const sunFace = clamp(nx * -0.58 + ny * 0.72 + nz * 0.35, 0, 1)
      const rippleTone = 0.5 + 0.5 * Math.sin(x * 9.5 + z * 5.2)
      const cd = Math.hypot(x, z - SANDWORM_BASE_Z)
      const craterDark = Math.exp(-Math.pow(cd / 0.78, 2))
      const normR = Math.hypot(x / TABLE_RX, z / TABLE_RZ)

      let colHex: number
      let emissive = 0
      if (normR > 0.962 && normR < 0.988) {
        // Subtle warm desert-amber tabletop rim trim
        colHex = pigment(RAMPS.spiceGlow, 0.45 + 0.25 * rippleTone)
        emissive = 0.22
      } else {
        const bright = pigment(RAMPS.sandBright, clamp(0.28 + 0.48 * sunFace + 0.14 * rippleTone + 0.08 * rand(), 0, 1))
        const shadow = pigment(RAMPS.sandShadow, clamp(0.25 + 0.55 * sunFace + 0.1 * rand(), 0, 1))
        colHex = mixColor(shadow, bright, clamp(0.32 + 0.65 * sunFace, 0, 1))
        if (craterDark > 0.15) {
          colHex = mixColor(colHex, 0x3b180c, craterDark * 0.62)
        }
      }

      s.dot([x, y, z], [nx, ny, nz], STEP * 0.89, colHex, { thickness: 0.14, shape: 1, emissive })
    }
  }

  // Layered desert sandstone cut cliff rim around the oval tabletop
  const edgeStep = 0.074
  const edgeDepth = 0.42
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
      const topY = duneHeight(x, z)
      const nx = x / (TABLE_RX * TABLE_RX)
      const nz = z / (TABLE_RZ * TABLE_RZ)
      for (let j = 0; j <= beds; j++) {
        const f = j / beds
        const tuck = 1 - 0.025 * f
        const y = topY - (edgeDepth + Math.max(0, topY)) * f
        const band = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(j * 1.9 + x * 1.8 + z * 1.4)) + 0.15 * rand()
        const isSpiceVein = j === Math.floor(beds * 0.55) && Math.sin(x * 2.6 - z * 2.1) > 0.35
        const col = isSpiceVein ? 0xffae42 : pigment(RAMPS.sandstone, clamp(band, 0, 1))
        s.dot([x * tuck, y, z * tuck], [nx, 0.05, nz], edgeStep * 0.94, col, {
          thickness: 0.18,
          shape: 1,
          emissive: isSpiceVein ? 0.55 : 0,
        })
      }
    }
  }
}

export const DESERT_ROCKS = [
  { x: -2.45, z: -2.72, h: 1.85, r: 0.52, tiltX: 0.18 },
  { x: -1.78, z: -3.42, h: 2.15, r: 0.58, tiltX: 0.12 },
  { x: 1.86, z: -3.35, h: 2.05, r: 0.56, tiltX: -0.14 },
  { x: 2.52, z: -2.62, h: 1.65, r: 0.48, tiltX: -0.18 },
  { x: -2.92, z: -1.35, h: 1.12, r: 0.38, tiltX: 0.12 },
  { x: 2.94, z: -1.28, h: 1.04, r: 0.36, tiltX: -0.12 },
] as const

function buildDesertProps(s: KittSurface, rand: () => number) {
  s.defaultGroup = SANDWORM_GROUPS.STATIC

  // Sculpted weathered sandstone rock spires framing the rear dunes
  const rocks = DESERT_ROCKS
  for (const rk of rocks) {
    if (!insideDesertOval(rk.x, rk.z, 0.96)) continue
    const baseY = duneHeight(rk.x, rk.z) - 0.12
    const layers = 6
    const faces = 7
    const rings: Vec3[][] = []
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1)
      const taper = 1 - t * 0.62
      const ring: Vec3[] = []
      for (let j = 0; j < faces; j++) {
        const a = (TAU * j) / faces + rk.x * 0.7
        const rad = rk.r * taper * (0.82 + 0.28 * rand())
        ring.push([rk.x + Math.cos(a) * rad + rk.tiltX * t, baseY + rk.h * t, rk.z + Math.sin(a) * rad - 0.12 * t])
      }
      rings.push(ring)
    }
    for (let i = 0; i < layers - 1; i++) {
      for (let j = 0; j < faces; j++) {
        const k = (j + 1) % faces
        const a = ((j + 0.5) * TAU) / faces
        const lit = 0.25 + 0.5 * clamp(-Math.cos(a) * 0.5 + 0.5, 0, 1)
        s.panel(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], [Math.cos(a), 0.25, Math.sin(a)], () => pigment(RAMPS.mesaRock, clamp(lit + 0.18 * rand(), 0, 1)), { step: 0.088 })
      }
    }
  }

  // Sun-bleached ancient leviathan rib bones emerging from the dunes on both sides
  for (const side of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      const rx = side * (2.05 + r * 0.26)
      const rz = -1.75 + r * 0.55
      if (!insideDesertOval(rx, rz, 0.92)) continue
      const by = duneHeight(rx, rz) - 0.05
      const ribH = 0.75 + (2 - r) * 0.18
      s.tube(
        (t) => [
          rx - side * Math.sin(t * Math.PI * 0.78) * 0.34,
          by + Math.sin(t * Math.PI * 0.72) * ribH,
          rz + t * 0.12,
        ],
        (t) => 0.055 * (1 - 0.65 * t),
        (t) => pigment(RAMPS.bone, 0.35 + 0.55 * t),
        { step: 0.048, shape: 0 },
      )
    }
  }

  // Subtle wind-carved sandstone outcrops around the outer dune flanks
  for (let i = 0; i < 12; i++) {
    const a = rand() * TAU
    const dist = 1.55 + rand() * 1.45
    const bx = Math.cos(a) * dist * 1.15
    const bz = SANDWORM_BASE_Z + Math.sin(a) * dist * 0.85
    if (bz > -0.35 || !insideDesertOval(bx, bz, 0.90)) continue
    const sz = 0.07 + rand() * 0.11
    s.oval([bx, duneHeight(bx, bz) + sz * 0.16, bz], [sz * 1.35, sz * 0.42, sz * 1.05], pigment(RAMPS.sandstone, 0.42 + 0.42 * rand()), { step: 0.056 })
  }

  // Flanking desert sandstone fire-braziers at exact Varjolukki seaBuoyPositions
  for (const [bx, bz] of seaBuoyPositions) {
    const by = duneHeight(bx, bz)
    s.block([bx, by + 0.1, bz], [0.46, 0.18, 0.46], RAMPS.mesaRock, { step: 0.072 })
    s.block([bx, by + 0.34, bz], [0.26, 0.32, 0.26], RAMPS.sandstone, { step: 0.068 })
    s.block([bx, by + 0.55, bz], [0.38, 0.08, 0.38], RAMPS.mesaRock, { step: 0.06 })
    s.oval([bx, by + 0.68, bz], [0.12, 0.16, 0.12], 0xffae42, { step: 0.046, emissive: 1.4, shape: 0, group: SANDWORM_GROUPS.BRAZIER_FLAME })
    s.glow([bx, by + 0.72, bz], [0.54, 0.54, 0.54], 0xff9a34, 0.34, { group: SANDWORM_GROUPS.BRAZIER_FLAME })
  }

  // Warm hazy desert sun disc hovering to the upper-left behind the dune spires (framing, not blocking, the worm's maw!)
  const sunCenter: Vec3 = [-2.95, 2.02, -3.55]
  const sunR = 0.66
  for (let i = 0; i < 120; i++) {
    const a = i * 2.399963
    const r = Math.sqrt(i / 120) * sunR
    const sx = sunCenter[0] + Math.cos(a) * r
    const sy = sunCenter[1] + Math.sin(a) * r
    s.dot([sx, sy, sunCenter[2]], [0, 0, 1], 0.062, mixColor(0xff9d4a, 0xffe8b0, 1 - r / sunR), { thickness: 0.14, shape: 0, emissive: 1.18 })
  }
}

/**
 * Colossal Dune (Shai-Hulud) Sandworm matching user's circular radial-tooth reference image:
 * - 100% solid, closed 360-degree armored ring-segmented body (ZERO back holes from any angle!)
 * - Dusty sandstone-tan & weathered dark-brown overlapping carapace bands + dense inner dark core
 * - Massive circular flared hood curving cleanly from the dorsal neck into the forward-facing maw
 * - Concentric radial baleen-like crysknife teeth (outer, middle dense bristles, inner deep ring)
 *   pointing inward toward a pitch-black closed abyssal gullet!
 */
function buildSandwormBoss(s: KittSurface, rand: () => number) {
  // Continuous arching spine: deep buried tail (-1.95) -> rising & curving forward toward players -> head hood (2.04)
  const spinePoint = (t: number): Vec3 => {
    const y = -1.95 + t * 3.92
    const archForward = Math.pow(clamp(t, 0, 1), 1.65) * 0.78
    const z = -0.34 + archForward - Math.sin(t * Math.PI) * 0.14
    const x = Math.sin(t * Math.PI * 0.9) * 0.06
    return [x, y, z]
  }

  const spineRadius = (t: number) => {
    const baseThick = 0.84 - 0.08 * Math.sin(t * Math.PI * 0.7)
    const collarFlare = Math.pow(clamp((t - 0.68) / 0.32, 0, 1), 1.45) * 0.28
    return baseThick + collarFlare
  }

  // 1) 100% CLOSED 360-DEGREE SEGMENTED ARMORED TRUNK (buried base -> flared circular neck hood)
  const rings = 46
  for (let r = 0; r <= rings; r++) {
    const t = r / rings
    const center = spinePoint(t)
    const nextC = spinePoint(Math.min(1, t + 0.02))
    const prevC = spinePoint(Math.max(0, t - 0.02))
    const ty = nextC[1] - prevC[1]
    const tz = nextC[2] - prevC[2]
    const tLen = Math.hypot(ty, tz) || 1
    // Local orthonormal cross-section frame (right = +X, front = perpendicular to tangent in YZ plane)
    const fwdY = -tz / tLen
    const fwdZ = ty / tLen

    // Heavy overlapping Dune carapace ring bands
    const segFreq = 19.0
    const segPhase = (t * segFreq) % 1.0
    const ridgeBulge = 1.0 + 0.075 * Math.sin(segPhase * Math.PI)
    const isCrease = segPhase < 0.14 || segPhase > 0.90
    const rad = spineRadius(t) * ridgeBulge

    const group = center[1] < WORM_PIVOTS.MID[1]
      ? SANDWORM_GROUPS.WORM_LOWER
      : center[1] < WORM_PIVOTS.HEAD[1]
        ? SANDWORM_GROUPS.WORM_MID
        : SANDWORM_GROUPS.WORM_HEAD
    s.defaultGroup = group

    const around = 38
    for (let j = 0; j < around; j++) {
      const a = (TAU * j) / around
      const sinA = Math.sin(a)
      const cosA = Math.cos(a)
      // Subtle organic armor plating undulation around circumference
      const plateRib = 1.0 + 0.025 * Math.cos(a * 12 + Math.floor(t * segFreq) * 0.7)
      const rr = rad * plateRib
      const px = center[0] + sinA * rr * 1.04
      const py = center[1] + cosA * rr * fwdY
      const pz = center[2] + cosA * rr * fwdZ

      // Sunlit dusty ochre upper/dorsal armor, weathered bronze sides, darker grooves & belly plates
      const sunTop = clamp(-cosA * 0.45 + 0.55 - sinA * 0.28, 0, 1)
      let colHex: number
      if (isCrease) {
        colHex = pigment(RAMPS.wormCrease, 0.25 + 0.45 * rand())
      } else if (segPhase > 0.55 && sunTop > 0.52) {
        // Sand-dusted upper ridge highlight matching Dune reference
        colHex = pigment(RAMPS.wormDust, 0.35 + 0.48 * sunTop + 0.1 * rand())
      } else if (cosA > 0.38) {
        // Armored belly plates (for Belly Slam!)
        colHex = pigment(RAMPS.wormBelly, 0.32 + 0.44 * Math.sin(segPhase * Math.PI) + 0.12 * rand())
      } else {
        colHex = pigment(RAMPS.wormArmor, 0.24 + 0.54 * sunTop + 0.12 * rand())
      }

      const nx = sinA
      const ny = cosA * fwdY + 0.18
      const nz = cosA * fwdZ
      s.dot([px, py, pz], [nx, ny, nz], 0.096, colHex, { thickness: 0.34, shape: 1 })
    }

    // Inner opaque dark core cylinder inside every 2nd ring so NO ray can ever see a gap through the back!
    if (r % 2 === 0 && t > 0.12) {
      const coreR = rad * 0.80
      const coreCount = 20
      for (let j = 0; j < coreCount; j++) {
        const a = (TAU * j) / coreCount
        const px = center[0] + Math.sin(a) * coreR
        const py = center[1] + Math.cos(a) * coreR * fwdY
        const pz = center[2] + Math.cos(a) * coreR * fwdZ
        s.dot([px, py, pz], [Math.sin(a), Math.cos(a) * fwdY, Math.cos(a) * fwdZ], 0.135, 0x160f0b, { thickness: 0.48, shape: 0 })
      }
    }
  }

  // 2) SOLID CLOSED CIRCULAR DUNE HOOD & BACK DOME (WORM_HEAD) — 100% sealed behind the maw!
  s.defaultGroup = SANDWORM_GROUPS.WORM_HEAD
  const mawCenter: Vec3 = [WORM_PIVOTS.MAW[0], WORM_PIVOTS.MAW[1], WORM_PIVOTS.MAW[2]]
  // Maw faces forward (+Z) and slightly upward (+Y) so players see straight into the colossal circular tooth funnel!
  const fwdLen = Math.hypot(0.24, 0.97)
  const mFwd: Vec3 = [0, 0.24 / fwdLen, 0.97 / fwdLen]
  const mUp: Vec3 = [0, 0.97 / fwdLen, -0.24 / fwdLen]
  const mRight: Vec3 = [1, 0, 0]

  const mawPt = (r: number, ang: number, depth: number): Vec3 => {
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    return [
      mawCenter[0] + mRight[0] * (sa * r) + mUp[0] * (ca * r) - mFwd[0] * depth,
      mawCenter[1] + mRight[1] * (sa * r) + mUp[1] * (ca * r) - mFwd[1] * depth,
      mawCenter[2] + mRight[2] * (sa * r) + mUp[2] * (ca * r) - mFwd[2] * depth,
    ]
  }

  // Closed domed rear armor shell behind the circular mouth collar (seals back & top 100%!)
  const domeRings = 11
  for (let i = 0; i <= domeRings; i++) {
    const u = i / domeRings // 0 = front lip, 1 = deep rear crown sealing seamlessly into neck
    const angle = u * Math.PI * 0.56
    const depth = Math.sin(angle) * 1.18
    const outerR = 1.14 * Math.cos(angle * 0.88)
    const segs = Math.max(12, Math.round(36 * Math.max(0.32, outerR / 1.14)))
    const isBand = i % 2 === 0
    for (let j = 0; j < segs; j++) {
      const a = (TAU * j) / segs
      const p = mawPt(outerR, a, depth)
      const nX = Math.sin(a) * Math.cos(angle)
      const nY = Math.cos(a) * mUp[1] * Math.cos(angle) - mFwd[1] * Math.sin(angle)
      const nZ = Math.cos(a) * mUp[2] * Math.cos(angle) - mFwd[2] * Math.sin(angle)
      const dustTone = clamp(0.45 + 0.42 * Math.cos(a) - 0.18 * u, 0, 1)
      const col = isBand
        ? pigment(RAMPS.wormDust, dustTone * 0.85 + 0.1 * rand())
        : pigment(RAMPS.wormArmor, 0.26 + 0.50 * dustTone + 0.1 * rand())
      s.dot(p, [nX, nY, nZ], 0.105, col, { thickness: 0.36, shape: 1 })
    }
  }
  // Solid dark rear throat plug behind the inner funnel (guarantees ZERO see-through pinhole!)
  for (let i = 0; i < 18; i++) {
    const a = (TAU * i) / 18
    const r = (i % 3) * 0.18
    s.dot(mawPt(r, a, 0.96), [mFwd[0], mFwd[1], mFwd[2]], 0.16, 0x070505, { thickness: 0.5, shape: 0 })
  }

  // Deep conical black gullet lining inside the circular maw (depth 0.08 -> 1.02)
  const funnelRings = 10
  for (let i = 0; i <= funnelRings; i++) {
    const f = i / funnelRings // 0 = near outer lip, 1 = deep center abyss
    const r = 0.96 * (1 - f * 0.86)
    const depth = 0.06 + f * 0.94
    const segs = Math.max(12, Math.round(34 * (1 - f * 0.55)))
    for (let j = 0; j < segs; j++) {
      const a = (TAU * j) / segs
      const p = mawPt(r, a, depth)
      const col = pigment(RAMPS.mawAbyss, clamp((1 - f) * 0.65 + 0.12 * rand(), 0, 1))
      s.dot(p, [mFwd[0], mFwd[1], mFwd[2]], 0.095, col, { thickness: 0.32, shape: 0 })
    }
  }

  // 3) CONCENTRIC THICK ARMORED OUTER LIP + OUTER RADIAL TEETH (WORM_MAW_OUTER)
  s.defaultGroup = SANDWORM_GROUPS.WORM_MAW_OUTER
  // Thick fleshy-armored outer rim collar framing all 360 degrees of the circular mouth
  const lipCount = 44
  for (let j = 0; j < lipCount; j++) {
    const a = (TAU * j) / lipCount
    const ridge = 1.0 + 0.045 * Math.sin(a * 16)
    const dustLight = clamp(0.42 + 0.48 * Math.cos(a), 0, 1)
    // Outer thick sandstone-tan lip ring
    const pOuter = mawPt(1.08 * ridge, a, 0.02)
    s.dot(pOuter, [Math.sin(a) * 0.55, Math.cos(a) * 0.55 + 0.25, 0.65], 0.105, pigment(RAMPS.wormDust, 0.34 + 0.52 * dustLight + 0.08 * rand()), { thickness: 0.38, shape: 1 })
    // Inner beveled rim wall leading into the teeth
    const pBevel = mawPt(0.95 * ridge, a, 0.07)
    s.dot(pBevel, [-Math.sin(a) * 0.3, -Math.cos(a) * 0.3, 0.88], 0.088, pigment(RAMPS.wormArmor, 0.22 + 0.42 * dustLight + 0.1 * rand()), { thickness: 0.34, shape: 1 })
  }

  // Outer Radial Crysknife Baleen Teeth Ring (42 sharp inward-pointing teeth all around 360 deg!)
  const outerTeeth = 42
  for (let j = 0; j < outerTeeth; j++) {
    const a = (TAU * j) / outerTeeth + (rand() - 0.5) * 0.03
    const len = 0.34 + (j % 3) * 0.055 + rand() * 0.04
    const rootR = 0.96
    const tipR = rootR - len
    const steps = 6
    for (let k = 0; k <= steps; k++) {
      const u = k / steps // 0 = rim root, 1 = razor-sharp inward tip
      const r = rootR + (tipR - rootR) * u
      const depth = 0.05 + u * 0.18 + u * u * 0.05
      const p = mawPt(r, a, depth)
      const radSize = 0.034 * (1 - 0.68 * u)
      const col = pigment(RAMPS.baleenOuter, 0.28 + 0.68 * u + 0.06 * rand())
      s.dot(p, [mFwd[0], mFwd[1], mFwd[2]], radSize, col, { thickness: 0.72, shape: 0, emissive: 0.06 * u })
    }
  }

  // 4) INNER ULTRA-DENSE RADIAL BALEEN BRISTLE TEETH (WORM_MAW_INNER — pulses/constricts!)
  s.defaultGroup = SANDWORM_GROUPS.WORM_MAW_INNER
  // Dense middle concentric iris of pale ivory baleen spikes (signature Dune silhouette!)
  const midTeeth = 56
  for (let j = 0; j < midTeeth; j++) {
    const a = (TAU * (j + 0.5)) / midTeeth + (rand() - 0.5) * 0.02
    const len = 0.42 + (j % 2) * 0.065 + rand() * 0.04
    const rootR = 0.86
    const tipR = Math.max(0.24, rootR - len)
    const steps = 7
    for (let k = 0; k <= steps; k++) {
      const u = k / steps
      const r = rootR + (tipR - rootR) * u
      const depth = 0.16 + u * 0.24
      const p = mawPt(r, a, depth)
      const radSize = 0.025 * (1 - 0.62 * u)
      const col = pigment(RAMPS.baleenTooth, 0.32 + 0.64 * u + 0.05 * rand())
      s.dot(p, [mFwd[0], mFwd[1], mFwd[2]], radSize, col, { thickness: 0.78, shape: 0, emissive: 0.10 * u })
    }
  }

  // Deep shadowy inner ring of fine teeth framing the black abyssal center!
  const innerTeeth = 34
  for (let j = 0; j < innerTeeth; j++) {
    const a = (TAU * j) / innerTeeth
    const rootR = 0.62
    const tipR = 0.22
    for (let k = 0; k <= 5; k++) {
      const u = k / 5
      const r = rootR + (tipR - rootR) * u
      const depth = 0.34 + u * 0.22
      const p = mawPt(r, a, depth)
      s.dot(p, [mFwd[0], mFwd[1], mFwd[2]], 0.020 * (1 - 0.55 * u), pigment(RAMPS.baleenOuter, 0.12 + 0.48 * u), { thickness: 0.72, shape: 0 })
    }
  }

  s.defaultGroup = SANDWORM_GROUPS.STATIC
}

function buildDesertGlows(s: KittSurface) {
  s.defaultGroup = SANDWORM_GROUPS.STATIC
  // Warm golden desert sun halo & hazy horizon backlight (aligned with upper-left sun disc!)
  s.glow([-2.95, 2.02, -3.45], [1.65, 1.35, 0.65], 0xffcc7a, 0.16)
  s.glow([0, 1.35, -3.55], [2.4, 1.1, 0.85], 0xe89652, 0.08)
  // Warm spice-amber dust glow around worm emergence crater
  s.glow([0, 0.48, SANDWORM_BASE_Z + 0.2], [1.45, 0.85, 1.25], 0xd97d36, 0.11)
}
