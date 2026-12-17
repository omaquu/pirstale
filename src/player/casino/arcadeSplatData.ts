// Procedural 3D Gaussian-splat models for Kourakone (Claw Machine) and Onnenpyörä (Wheel of Fortune).
// Both reuse Pirstale's Onnenpotti splat shader and articulated GPU group matrices so they render
// seamlessly in BOTH the Casino room (pixel-art ArenaArtLayer) and standalone OBS Overlay widgets.
import { JACKPOT_GROUPS } from '../../overlay/jackpot/jackpotSceneData'
import { KittSurface, TAU, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../../overlay/kitt/kittSurface'
import { WHEEL_SECTORS } from '../arcadeMachines.mjs'

export const CLAW_GROUPS = {
  CABINET: JACKPOT_GROUPS.STATIC,
  BULBS: JACKPOT_GROUPS.BULBS,
  SIGN: JACKPOT_GROUPS.SIGN,
  GANTRY: JACKPOT_GROUPS.REEL_0,
  CABLE: JACKPOT_GROUPS.REEL_1,
  CLAW_HEAD: JACKPOT_GROUPS.REEL_2,
  PRIZE: JACKPOT_GROUPS.REEL_3,
} as const

export const CLAW_PIVOTS = {
  GANTRY_Y: 2.18,
  CLAW_HOME_Y: 1.96,
  PIT_Y: 1.12,
  PRIZE_Y: 1.72,
} as const

export const WHEEL_GROUPS = {
  STAND: JACKPOT_GROUPS.STATIC,
  BULBS: JACKPOT_GROUPS.BULBS,
  SIGN: JACKPOT_GROUPS.SIGN,
  ROTOR: JACKPOT_GROUPS.REEL_0,
  POINTER: JACKPOT_GROUPS.LEVER,
} as const

export const WHEEL_PIVOTS = {
  CENTER: [0, 1.58, 0.14] as Vec3,
  RADIUS: 0.86,
  POINTER: [0, 2.48, 0.24] as Vec3,
} as const

const RAMPS = {
  cabinetDark: [0x170826, 0x26103d, 0x38195a, 0x4d237a],
  cabinetTrim: [0x7e4f12, 0xb87e24, 0xe8b94f, 0xfff0b2],
  cabinetNeonPink: [0xb81a6a, 0xff3b9b, 0xff8ed0],
  cabinetNeonCyan: [0x0f8fa8, 0x3be8ff, 0xa8f8ff],
  steel: [0x4c5468, 0x7c869e, 0xb6c2db, 0xe8f0ff],
  mahogany: [0x260b10, 0x3e131b, 0x5c1f28, 0x7a2b34],
  chuteDark: [0x09040e, 0x12081b, 0x1b0d28],
}

let cachedClaw: KittDioramaCloud | undefined
let cachedWheel: KittDioramaCloud | undefined

function hexFromCss(css: string): number {
  return parseInt(css.replace('#', ''), 16) || 0xffffff
}

/* ================================================================ KOURAKONE */

export function getClawMachineCloud(): KittDioramaCloud {
  if (cachedClaw) return cachedClaw
  const s = new KittSurface(7711)

  // Lower cabinet plinth & base (y: 0..0.96)
  s.defaultGroup = CLAW_GROUPS.CABINET
  s.block([0, 0.48, 0], [1.26, 0.96, 1.06], RAMPS.cabinetDark, { step: 0.052 })
  // Brass trim bands around base
  s.block([0, 0.05, 0], [1.32, 0.1, 1.12], RAMPS.cabinetTrim, { step: 0.05 })
  s.block([0, 0.94, 0], [1.32, 0.09, 1.12], RAMPS.cabinetTrim, { step: 0.05 })
  // Prize chute recess on front-left of lower cabinet
  s.block([-0.34, 0.38, 0.52], [0.42, 0.42, 0.12], RAMPS.chuteDark, { step: 0.044 })
  s.rod([-0.55, 0.59, 0.56], [-0.13, 0.59, 0.56], 0.024, 0xf2cf82, { step: 0.028 })
  s.rod([-0.55, 0.17, 0.56], [-0.13, 0.17, 0.56], 0.024, 0xf2cf82, { step: 0.028 })
  // Front control console shelf + arcade joystick & push button
  s.block([0.24, 0.84, 0.62], [0.58, 0.14, 0.24], RAMPS.cabinetDark, { step: 0.042 })
  s.rod([0.1, 0.91, 0.64], [0.1, 1.05, 0.67], 0.016, 0xc8d2e8, { step: 0.02 })
  s.oval([0.1, 1.07, 0.68], [0.055, 0.055, 0.055], 0xff3b9b, { step: 0.022, emissive: 0.7 })
  s.oval([0.36, 0.93, 0.64], [0.055, 0.026, 0.055], 0x3be8ff, { step: 0.022, emissive: 0.9 })

  // Four slim glass-case corner pillars (y: 0.96..2.32) — keeps the glass bay wide open so you see the claw & prizes!
  const corners: [number, number][] = [[-0.59, -0.49], [0.59, -0.49], [-0.59, 0.49], [0.59, 0.49]]
  for (const [cx, cz] of corners) {
    s.block([cx, 1.64, cz], [0.09, 1.36, 0.09], RAMPS.cabinetTrim, { step: 0.04 })
    // Vertical neon accent strip on front pillars
    if (cz > 0) {
      s.rod([cx, 1.02, cz + 0.048], [cx, 2.26, cz + 0.048], 0.016, cx < 0 ? 0xff49a8 : 0x45ebff, {
        step: 0.028,
        emissive: 1.15,
        group: CLAW_GROUPS.SIGN,
      })
      s.glow([cx, 1.64, cz + 0.06], [0.14, 0.62, 0.14], cx < 0 ? 0xff49a8 : 0x45ebff, 0.18, { group: CLAW_GROUPS.SIGN })
    }
  }
  // Subtle translucent glass sheen panels on back wall so prizes pop against a rich neon backdrop
  s.panel([-0.55, 0.98, -0.47], [0.55, 0.98, -0.47], [0.55, 2.30, -0.47], [-0.55, 2.30, -0.47], [0, 0, 1],
    (u, v) => {
      const grid = Math.abs(Math.sin(u * Math.PI * 6)) < 0.07 || Math.abs(Math.sin(v * Math.PI * 6)) < 0.07
      return grid ? 0x3d1c63 : mixColor(0x130720, 0x260d42, v)
    },
    { step: 0.056 },
  )

  // Top marquee canopy (y: 2.32..2.72)
  s.block([0, 2.50, 0], [1.34, 0.36, 1.14], RAMPS.cabinetDark, { step: 0.052 })
  s.block([0, 2.33, 0], [1.38, 0.07, 1.18], RAMPS.cabinetTrim, { step: 0.048 })
  s.block([0, 2.68, 0], [1.38, 0.07, 1.18], RAMPS.cabinetTrim, { step: 0.048 })
  // Glowing marquee neon front bar + bulbs
  s.panel([-0.54, 2.39, 0.58], [0.54, 2.39, 0.58], [0.54, 2.62, 0.58], [-0.54, 2.62, 0.58], [0, 0, 1],
    (u, v) => mixColor(0x521268, 0xff52b2, 0.25 + 0.55 * Math.sin(u * Math.PI) * (1 - Math.abs(v - 0.5))),
    { step: 0.044, emissive: 0.65, group: CLAW_GROUPS.SIGN },
  )
  for (let i = 0; i < 11; i++) {
    const x = -0.58 + (i / 10) * 1.16
    s.dot([x, 2.66, 0.59], [0, 0, 1], 0.036, 0xffe484, { thickness: 0.65, shape: 0, emissive: 1.5, group: CLAW_GROUPS.BULBS })
    s.dot([x, 2.35, 0.59], [0, 0, 1], 0.036, 0x62f4ff, { thickness: 0.65, shape: 0, emissive: 1.4, group: CLAW_GROUPS.BULBS })
  }

  // Interior prize pit floor + colorful Gaussian-splat prize capsules, gold coins & packs
  const prizePalette = [0xff4fa8, 0x3be8ff, 0xffd24c, 0xa86bff, 0x45f2a2, 0xff7b45]
  for (let i = 0; i < 26; i++) {
    const px = -0.44 + s.rand() * 0.88
    const pz = -0.34 + s.rand() * 0.68
    // Leave front-left drop chute corner clear
    if (px < -0.24 && pz > 0.16) continue
    const py = 1.03 + s.rand() * 0.14
    const col = prizePalette[i % prizePalette.length]
    const isPack = i % 3 === 0
    if (isPack) {
      s.block([px, py, pz], [0.13, 0.16, 0.05], [mixColor(col, 0x160a22, 0.35), col, 0xfff2c2], {
        step: 0.034,
        yaw: (s.rand() - 0.5) * 1.4,
        emissive: 0.25,
      })
    } else {
      s.oval([px, py, pz], [0.085, 0.085, 0.085], col, { step: 0.028, emissive: 0.32 })
    }
  }
  // Drop chute rim inside the bay (front-left)
  s.block([-0.39, 1.06, 0.30], [0.28, 0.22, 0.26], RAMPS.chuteDark, { step: 0.042 })

  // --- Articulated GANTRY (moves in X, Z at y = CLAW_PIVOTS.GANTRY_Y) ---
  s.defaultGroup = CLAW_GROUPS.GANTRY
  s.rod([-0.55, CLAW_PIVOTS.GANTRY_Y, 0], [0.55, CLAW_PIVOTS.GANTRY_Y, 0], 0.024, 0xb8c4de, { step: 0.028 })
  s.block([0, CLAW_PIVOTS.GANTRY_Y - 0.03, 0], [0.22, 0.12, 0.22], RAMPS.steel, { step: 0.034 })
  s.dot([0, CLAW_PIVOTS.GANTRY_Y - 0.02, 0.12], [0, 0, 1], 0.032, 0x45f2ff, { emissive: 1.4, shape: 0 })

  // --- Articulated CABLE (unit segment y = 0..-1 anchored at GANTRY_Y, scaled by drop length) ---
  s.defaultGroup = CLAW_GROUPS.CABLE
  s.rod([0, CLAW_PIVOTS.GANTRY_Y - 0.06, 0], [0, CLAW_PIVOTS.GANTRY_Y - 0.56, 0], 0.015, 0xd8e2f5, { step: 0.022 })

  // --- Articulated CLAW_HEAD (hub + 3 curved metallic prongs around CLAW_HOME_Y) ---
  s.defaultGroup = CLAW_GROUPS.CLAW_HEAD
  const hy = CLAW_PIVOTS.CLAW_HOME_Y
  s.oval([0, hy, 0], [0.075, 0.06, 0.075], 0xe8b94f, { step: 0.022, emissive: 0.35 })
  for (let p = 0; p < 3; p++) {
    const ang = (p / 3) * TAU + Math.PI / 6
    const ca = Math.cos(ang), sa = Math.sin(ang)
    s.tube(
      (t) => {
        const spread = Math.sin(t * Math.PI * 0.88) * 0.14 + 0.03
        const y = hy - 0.02 - t * 0.24
        return [ca * spread, y, sa * spread]
      },
      0.016,
      (t) => (t > 0.78 ? 0xffd966 : 0xcbd6ec),
      { step: 0.018, emissive: 0.25 },
    )
  }

  // --- Articulated PRIZE (radiant glowing prize orb/pack held in the claw at PRIZE_Y) ---
  s.defaultGroup = CLAW_GROUPS.PRIZE
  s.oval([0, CLAW_PIVOTS.PRIZE_Y, 0], [0.105, 0.115, 0.105], 0xffd24c, { step: 0.024, emissive: 0.95 })
  s.glow([0, CLAW_PIVOTS.PRIZE_Y, 0], [0.26, 0.26, 0.26], 0xffe478, 0.45)

  cachedClaw = s.finish(new Set([
    CLAW_GROUPS.BULBS,
    CLAW_GROUPS.SIGN,
    CLAW_GROUPS.GANTRY,
    CLAW_GROUPS.CABLE,
    CLAW_GROUPS.CLAW_HEAD,
    CLAW_GROUPS.PRIZE,
  ]))
  return cachedClaw
}

/* =============================================================== ONNENPYÖRÄ */

export function getWheelOfFortuneCloud(): KittDioramaCloud {
  if (cachedWheel) return cachedWheel
  const s = new KittSurface(8844)
  const [cx, cy, cz] = WHEEL_PIVOTS.CENTER
  const R = WHEEL_PIVOTS.RADIUS

  // --- STAND (pedestal, legs, outer golden ring) ---
  s.defaultGroup = WHEEL_GROUPS.STAND
  // Heavy tiered casino base
  s.block([0, 0.12, 0], [1.22, 0.24, 0.72], RAMPS.mahogany, { step: 0.05 })
  s.block([0, 0.26, 0], [0.96, 0.12, 0.56], RAMPS.cabinetTrim, { step: 0.048 })
  // Dual angled A-frame pillars supporting the wheel axle
  s.rod([-0.34, 0.26, -0.06], [-0.08, cy, -0.05], 0.062, 0x5c1f28, { step: 0.036 })
  s.rod([0.34, 0.26, -0.06], [0.08, cy, -0.05], 0.062, 0x5c1f28, { step: 0.036 })
  s.rod([0, 0.26, -0.14], [0, cy + 0.04, -0.08], 0.075, 0x3e131b, { step: 0.04 })
  // Outer brass bezel halo behind the spinning wheel
  const outerRingR = R + 0.085
  const ringSteps = 64
  for (let i = 0; i < ringSteps; i++) {
    const a = (i / ringSteps) * TAU
    const x = cx + Math.cos(a) * outerRingR
    const y = cy + Math.sin(a) * outerRingR
    s.dot([x, y, cz - 0.04], [Math.cos(a), Math.sin(a), 0.45], 0.056, pigment(RAMPS.cabinetTrim, 0.45 + 0.35 * Math.sin(a * 3)), {
      thickness: 0.45,
      shape: 1,
    })
  }
  // Chasing carnival bulbs around outer rim
  const bulbCount = 24
  for (let i = 0; i < bulbCount; i++) {
    const a = (i / bulbCount) * TAU
    const bx = cx + Math.cos(a) * (outerRingR + 0.02)
    const by = cy + Math.sin(a) * (outerRingR + 0.02)
    const col = i % 2 === 0 ? 0xffe484 : 0xff5eb8
    s.dot([bx, by, cz + 0.02], [0, 0, 1], 0.038, col, { thickness: 0.7, shape: 0, emissive: 1.55, group: WHEEL_GROUPS.BULBS })
    s.glow([bx, by, cz + 0.03], [0.09, 0.09, 0.09], col, 0.22, { group: WHEEL_GROUPS.BULBS })
  }
  // Top neon crown sign plate above the pointer
  s.block([0, cy + R + 0.24, cz - 0.06], [0.76, 0.20, 0.14], RAMPS.cabinetDark, { step: 0.044 })
  s.rod([-0.34, cy + R + 0.34, cz + 0.02], [0.34, cy + R + 0.34, cz + 0.02], 0.022, 0xffd95e, {
    step: 0.024,
    emissive: 1.35,
    group: WHEEL_GROUPS.SIGN,
  })

  // --- ROTOR (12 Gaussian-splat sectors around WHEEL_PIVOTS.CENTER, rotating around Z) ---
  // Sector i is centered at angle = Math.PI/2 - i * (TAU / 12) so sector 0 sits directly at 12 o'clock when rotZ = 0!
  s.defaultGroup = WHEEL_GROUPS.ROTOR
  const sectorCount = WHEEL_SECTORS.length
  const sectorArc = TAU / sectorCount
  const rings = 14
  for (let ri = 1; ri <= rings; ri++) {
    const frac = ri / rings
    const rad = 0.12 + frac * (R - 0.14)
    const circum = TAU * rad
    const count = Math.max(12, Math.round(circum / 0.056))
    for (let k = 0; k < count; k++) {
      // Measure clockwise from 12 o'clock (Math.PI / 2)
      const cwAngle = (k / count) * TAU
      const sectorIdx = Math.floor(((cwAngle + sectorArc * 0.5) % TAU) / sectorArc) % sectorCount
      const sector = WHEEL_SECTORS[sectorIdx]
      const mathAngle = Math.PI / 2 - cwAngle
      const x = cx + Math.cos(mathAngle) * rad
      const y = cy + Math.sin(mathAngle) * rad
      const baseHex = hexFromCss(sector.color)
      const accHex = hexFromCss(sector.accent)
      const rimGlow = frac > 0.86 ? 0.55 : frac < 0.22 ? 0.3 : 0.08 * Math.sin(k * 0.7)
      const col = mixColor(baseHex, accHex, rimGlow)
      const emissive = sector.jackpot ? (frac > 0.75 ? 1.15 : 0.65) : (sector.multiplier > 0 && frac > 0.85 ? 0.55 : 0.12)
      s.dot([x, y, cz], [0, 0, 1], 0.044, col, { thickness: 0.28, shape: 1, emissive })
      // Back face so wheel is solid 360° in Kasino
      s.dot([x, y, cz - 0.06], [0, 0, -1], 0.044, mixColor(baseHex, 0x16091c, 0.5), { thickness: 0.28, shape: 1 })
    }
  }
  // Brass divider spokes & 12 gleaming rim pegs between sectors
  for (let i = 0; i < sectorCount; i++) {
    const boundaryCw = (i + 0.5) * sectorArc
    const a = Math.PI / 2 - boundaryCw
    const dx = Math.cos(a), dy = Math.sin(a)
    s.rod([cx + dx * 0.14, cy + dy * 0.14, cz + 0.02], [cx + dx * (R - 0.02), cy + dy * (R - 0.02), cz + 0.02], 0.013, 0xe8c062, {
      step: 0.026,
      emissive: 0.35,
    })
    // Rim peg protruding toward +Z
    s.oval([cx + dx * (R - 0.03), cy + dy * (R - 0.03), cz + 0.055], [0.028, 0.028, 0.042], 0xfff0b2, {
      step: 0.018,
      emissive: 0.75,
    })
  }
  // Golden center hub medallion
  s.oval([cx, cy, cz + 0.04], [0.15, 0.15, 0.07], 0xf2cf82, { step: 0.024, emissive: 0.55 })
  s.dot([cx, cy, cz + 0.105], [0, 0, 1], 0.07, 0xff52b2, { thickness: 0.4, shape: 0, emissive: 1.25 })

  // --- POINTER (pivoted at WHEEL_PIVOTS.POINTER, ticks when pegs pass) ---
  s.defaultGroup = WHEEL_GROUPS.POINTER
  const [px, py, pz] = WHEEL_PIVOTS.POINTER
  s.oval([px, py, pz], [0.055, 0.055, 0.045], 0xffe484, { step: 0.02, emissive: 0.65 })
  s.tube(
    (t) => [px, py - t * 0.22, pz + 0.01],
    (t) => 0.052 * (1 - t * 0.78),
    (t) => (t > 0.45 ? 0xff3b5c : 0xffd95e),
    { step: 0.018, emissive: 1.1 },
  )

  cachedWheel = s.finish(new Set([
    WHEEL_GROUPS.BULBS,
    WHEEL_GROUPS.SIGN,
    WHEEL_GROUPS.ROTOR,
    WHEEL_GROUPS.POINTER,
  ]))
  return cachedWheel
}
