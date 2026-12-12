// WoW Player Meme ("Sotamestari / Ei Elämää") Basement Gamer Raid Arena procedural Gaussian splat builder
// Matches Pirstale Varjolukki oval tabletop (seaRadii = [3.7238, 4.6764], exponent = 2)
// - Dark cluttered gamer basement floor (concrete/carpet tiles + chair mat + smooth neon-RGB oval rim)
// - Coiled power cables, stacks of cardboard pizza boxes, glowing neon-green energy drink cans
// - 2 RGB LED tower/desk side lamps (`SIDE_LIGHT_POSITIONS`, driven by `streetLights`!)
// - Rear cluttered computer desk (`z ≈ -2.65`) with:
//     * Large glowing CRT / Gaming Monitor (`MONITOR` group, shows raid-frame bars -> switches to BSOD on death!)
//     * RGB PC Tower (`PC_TOWER` group) on the right with glowing spinning fans
//     * Glowing RGB Mechanical Keyboard (`KEYBOARD` group) & mouse pad
// - Classic "Make Love, Not Warcraft" basement MMORPG legend sitting/hunched in a black-and-red swivel gaming chair
//   with stained graphic tee, balding crown + messy ponytail, glowing cyan rectangular glasses, scruffy beard,
//   gaming headset + glowing boom mic, and right carpal-tunnel wrist brace!

import { WOW_PLAYER_BASE_Z } from '../../cards/wowPlayerCombat.mjs'
import { seaRadii } from '../ikiTurso/SeaFloatMotion'
import { KittSurface, TAU, clamp, mixColor, pigment, type KittDioramaCloud, type Vec3 } from '../kitt/kittSurface'

export const WOW_PLAYER_GROUPS = {
  STATIC: 0,
  CHAIR: 1,
  BODY: 2,
  HEAD: 3,
  ARM_L: 4,
  ARM_R: 5,
  MONITOR: 6,
  SIDE_LIGHTS: 7,
  PC_TOWER: 8,
  KEYBOARD: 9,
  WINDOW_GLOW: 10,
  CURTAIN_L: 11,
  CURTAIN_R: 12,
} as const

export const TABLE_RX = seaRadii[0]
export const TABLE_RZ = seaRadii[1]
export { WOW_PLAYER_BASE_Z }

export const WOW_PLAYER_PIVOTS = {
  CHAIR: [0, 0.0, 0] as Vec3,
  BODY: [0, 0.56, 0.02] as Vec3,
  HEAD: [0, 1.38, 0.14] as Vec3,
  ARM_L: [0.40, 1.24, 0.08] as Vec3,
  ARM_R: [-0.40, 1.24, 0.08] as Vec3,
  MIC_LOCAL: [-0.10, 1.46, 0.36] as Vec3,
}

export const SIDE_LIGHT_POSITIONS: Vec3[] = [
  [-2.62, 1.18, 0.08],
  [2.62, 1.18, 0.08],
]

export const DESK_CENTER: Vec3 = [0, 0.44, -2.70]
export const DESK_TOP_Y = 0.86
export const MONITOR_POS: Vec3 = [-0.18, 1.56, -2.84]
export const PC_TOWER_POS: Vec3 = [1.08, 1.32, -2.66]
export const KEYBOARD_POS: Vec3 = [-0.08, 0.90, -2.38]

export const REAR_WALL_Z = -3.40
export const REAR_WALL_HEIGHT = 3.20
export const WINDOW_POSITIONS: Vec3[] = [
  [-1.56, 2.00, REAR_WALL_Z + 0.06],
  [1.56, 2.00, REAR_WALL_Z + 0.06],
]

export type PizzaStackDef = {
  pos: Vec3
  count: number
  yaw: number
}

export const PIZZA_STACKS: PizzaStackDef[] = [
  { pos: [-2.12, 0, -1.68], count: 4, yaw: 0.22 },
  { pos: [-2.42, 0, -0.78], count: 2, yaw: -0.35 },
  { pos: [2.18, 0, -1.52], count: 3, yaw: -0.28 },
  { pos: [2.36, 0, -0.68], count: 2, yaw: 0.42 },
]

export const ENERGY_CANS: { pos: Vec3; tipped?: boolean; yaw?: number }[] = [
  { pos: [-1.72, 0, -1.24] },
  { pos: [-1.85, 0, -1.04], tipped: true, yaw: 0.6 },
  { pos: [-2.04, 0, -0.22] },
  { pos: [-1.88, 0, 0.42] },
  { pos: [1.74, 0, -1.16] },
  { pos: [1.92, 0, -0.96] },
  { pos: [2.02, 0, -0.18], tipped: true, yaw: -0.8 },
  { pos: [1.86, 0, 0.48] },
  // Desk energy cans right beside the monitor & keyboard!
  { pos: [-1.18, DESK_TOP_Y, -2.42] },
  { pos: [-1.02, DESK_TOP_Y, -2.54] },
  { pos: [0.62, DESK_TOP_Y, -2.44] },
]

const RAMPS = {
  carpetDark: [0x141722, 0x24293b],
  concreteTile: [0x1b1f2a, 0x2f3545],
  chairMat: [0x10131a, 0x1e2430],
  rimBase: [0x12151f, 0x252b3c],
  deskWood: [0x1c181a, 0x362d30],
  deskMetal: [0x222630, 0x454d5c],
  monitorPlastic: [0x2a2e38, 0x4a505e],
  pcCase: [0x161922, 0x2c3242],
  pizzaBox: [0x9c7648, 0xd4aa72],
  pizzaLogo: [0xb8221e, 0xe84238],
  canBlack: [0x101418, 0x222a30],
  energyGreen: [0x24e638, 0x9cff42],
  chairBlack: [0x14161c, 0x292d38],
  chairRed: [0x8c1218, 0xe6242c],
  shirtGrey: [0x3d424c, 0x626978],
  shirtStain: [0x6e4f28, 0xa87a34],
  sweatpants: [0x232836, 0x3b4256],
  skinPale: [0xcfa58c, 0xf0cbb2],
  hairBrown: [0x2b1d14, 0x523928],
  beardBrown: [0x342419, 0x5d4230],
  braceBlack: [0x151820, 0x2e3442],
  braceStrap: [0x586274, 0x8e99ad],
  glassesFrame: [0x12141a, 0x2a2e38],
  glassesCyan: [0x38e2ff, 0xb8fbff],
  headsetRed: [0x9e1620, 0xff2c3a],
  cableBlack: [0x101218, 0x222632],
  wallDark: [0x181c29, 0x283044],
  wallTrim: [0x10131c, 0x222838],
  curtainFabric: [0x33182b, 0x5d2c4a],
  windowNight: [0x0c162c, 0x1e3058],
  corkBoard: [0x744d2d, 0xa87446],
} as const

export function insideBasementOval(x: number, z: number, scale = 1.0) {
  const rx = TABLE_RX * scale
  const rz = TABLE_RZ * scale
  return (x * x) / (rx * rx) + (z * z) / (rz * rz) <= 1.0
}

export function basementFloorHeight(x: number, z: number) {
  // Flat dark gamer basement floor with subtle tile/carpet ripple
  const tileRip = Math.sin(x * 5.0) * Math.sin(z * 5.0) * 0.0025
  return -0.045 + tileRip
}

let cachedCloud: KittDioramaCloud | undefined

export function getWowPlayerDioramaCloud(): KittDioramaCloud {
  if (cachedCloud) return cachedCloud
  cachedCloud = buildWowPlayerDioramaCloud(2006)
  return cachedCloud
}

function buildWowPlayerDioramaCloud(seed: number): KittDioramaCloud {
  const s = new KittSurface(seed)
  const rand = s.rand

  // 1. Dark cluttered basement floor, chair mat & smooth neon-RGB oval rim
  buildBasementTabletop(s, rand)

  // 1b. Indoor house/bedroom walls wrapping behind the desk + 2 framed windows with curtains
  buildIndoorRoomWalls(s, rand)

  // 2. Rear cluttered computer desk, CRT/Gaming Monitor, RGB PC Tower & Mechanical Keyboard
  buildGamerDeskStation(s, rand)

  // 3. Basement clutter: pizza box stacks, glowing energy drink cans, coiled cables & 2 RGB LED side lamps
  buildBasementClutter(s, rand)

  // 4. Classic WoW Player Meme Boss sitting in oversized black-and-red swivel gaming chair
  buildSwivelGamingChair(s)
  buildWowPlayerBoss(s)

  // 5. Soft additive glow halos (monitor glow, PC fans, energy cans, RGB side lamps)
  buildBasementGlows(s)

  return s.finish(
    new Set([
      WOW_PLAYER_GROUPS.CHAIR,
      WOW_PLAYER_GROUPS.BODY,
      WOW_PLAYER_GROUPS.HEAD,
      WOW_PLAYER_GROUPS.ARM_L,
      WOW_PLAYER_GROUPS.ARM_R,
    ]),
  )
}

function buildBasementTabletop(s: KittSurface, rand: () => number) {
  s.defaultGroup = WOW_PLAYER_GROUPS.STATIC
  const STEP = 0.094

  for (let row = -Math.ceil(TABLE_RZ / STEP); row <= Math.ceil(TABLE_RZ / STEP); row++) {
    for (let col = -Math.ceil(TABLE_RX / STEP); col <= Math.ceil(TABLE_RX / STEP); col++) {
      const x = col * STEP + (rand() - 0.5) * 0.01
      const z = row * STEP + (rand() - 0.5) * 0.01
      const r2 = (x * x) / (TABLE_RX * TABLE_RX) + (z * z) / (TABLE_RZ * TABLE_RZ)
      if (r2 > 0.994) continue

      const y = basementFloorHeight(x, z)
      // Square basement carpet/concrete tiles
      const tileX = Math.floor((x + 8) / 0.65)
      const tileZ = Math.floor((z + 8) / 0.65)
      const isTileSeam = Math.abs(((x + 8) % 0.65) - 0.325) > 0.295 || Math.abs(((z + 8) % 0.65) - 0.325) > 0.295
      const checker = (tileX + tileZ) % 2 === 0

      // Translucent-dark plastic rolling chair mat under the boss & desk
      const onChairMat = Math.abs(x) < 1.15 && z > -2.55 && z < -0.78

      let colHex = onChairMat
        ? pigment(RAMPS.chairMat, 0.35 + 0.25 * rand())
        : checker
          ? pigment(RAMPS.carpetDark, 0.35 + 0.35 * rand())
          : pigment(RAMPS.concreteTile, 0.30 + 0.35 * rand())

      if (isTileSeam && !onChairMat) {
        colHex = mixColor(colHex, 0x0a0c12, 0.55)
      }

      // Subtle spilled energy-drink neon stain near the left/right clutter
      const dStain1 = Math.hypot(x + 1.82, z + 1.06)
      const dStain2 = Math.hypot(x - 1.98, z + 0.22)
      let emissive = 0
      if (dStain1 < 0.24 || dStain2 < 0.20) {
        colHex = mixColor(colHex, 0x38ff42, 0.62)
        emissive = 0.42
      }

      if (r2 > 0.88) {
        colHex = mixColor(colHex, pigment(RAMPS.rimBase, 0.4), clamp((r2 - 0.88) / 0.12, 0, 1) * 0.7)
      }

      s.dot([x, y, z], [0, 1, 0], STEP * 0.96, colHex, { thickness: 0.16, shape: 0, emissive })
    }
  }

  // Smooth round-splat dark base rim + glowing neon-RGB LED trim strip around the Varjolukki oval!
  const rimSegs = 168
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * TAU
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const rx = TABLE_RX * 0.986
    const rz = TABLE_RZ * 0.986
    const x = cos * rx
    const z = sin * rz
    const topY = basementFloorHeight(x * 0.97, z * 0.97)
    const outN: Vec3 = [cos / rx, -0.16, sin / rz]

    // Glowing smooth RGB LED trim ring right along the top bevel
    const hue = (i / rimSegs) * TAU
    const r = Math.round((0.5 + 0.5 * Math.cos(hue)) * 255)
    const g = Math.round((0.5 + 0.5 * Math.cos(hue + 2.094)) * 255)
    const b = Math.round((0.5 + 0.5 * Math.cos(hue + 4.188)) * 255)
    const rgbHex = (r << 16) | (g << 8) | b
    s.dot([x * 0.996, topY + 0.015, z * 0.996], [cos / rx, 0.65, sin / rz], 0.072, rgbHex, {
      thickness: 0.42,
      shape: 0,
      emissive: 1.15,
      group: WOW_PLAYER_GROUPS.SIDE_LIGHTS,
    })

    // Dark rubberized foundation skirt layers below the RGB trim
    for (let layer = 0; layer < 4; layer++) {
      const ly = topY - 0.03 - layer * 0.085
      const inset = 1 - layer * 0.011
      const c = pigment(RAMPS.rimBase, 0.55 - layer * 0.12 + 0.08 * rand())
      s.dot([x * inset, ly, z * inset], outN, 0.118 - layer * 0.01, c, {
        thickness: 0.44,
        shape: 0,
        group: WOW_PLAYER_GROUPS.STATIC,
      })
    }
  }
}

function buildIndoorRoomWalls(s: KittSurface, rand: () => number) {
  s.defaultGroup = WOW_PLAYER_GROUPS.STATIC
  const floorY = basementFloorHeight(0, REAR_WALL_Z)
  const wallTopY = floorY + REAR_WALL_HEIGHT
  const wallZ = REAR_WALL_Z
  const halfBackW = 2.36
  const wallThick = 0.16
  const winW = 0.94
  const winH = 1.12
  const winHalfW = winW * 0.5
  const winHalfH = winH * 0.5

  const inWindowCutout = (x: number, y: number) => {
    for (const wp of WINDOW_POSITIONS) {
      if (Math.abs(x - wp[0]) < winHalfW - 0.02 && Math.abs(y - wp[1]) < winHalfH - 0.02) {
        return true
      }
    }
    return false
  }

  // --- REAR CENTER BEDROOM/GAMER WALL (with clean window cutouts!) ---
  const stepX = 0.088
  const stepY = 0.088
  for (let x = -halfBackW; x <= halfBackW + 0.001; x += stepX) {
    const stripe = Math.floor((x + 6) / 0.24) % 2 === 0
    for (let y = floorY + 0.04; y <= wallTopY; y += stepY) {
      if (inWindowCutout(x, y)) continue
      const hFrac = clamp((y - floorY) / REAR_WALL_HEIGHT, 0, 1)
      const grad = 0.22 + hFrac * 0.45 + (stripe ? 0.09 : -0.04) + (rand() - 0.5) * 0.06
      const col = pigment(RAMPS.wallDark, clamp(grad, 0, 1))
      // Front interior face
      s.dot([x, y, wallZ + wallThick * 0.5], [0, 0, 1], 0.064, col, {
        shape: 1,
        thickness: 0.22,
      })
      // Rear exterior face
      s.dot([x, y, wallZ - wallThick * 0.5], [0, 0, -1], 0.064, pigment(RAMPS.wallTrim, 0.35), {
        shape: 1,
        thickness: 0.22,
      })
    }
    // Wall top cap
    s.dot([x, wallTopY + 0.02, wallZ], [0, 1, 0], 0.085, pigment(RAMPS.wallTrim, 0.48), {
      shape: 1,
      thickness: 0.32,
    })
  }

  // Baseboard & crown molding along rear center wall
  s.block([0, floorY + 0.095, wallZ + wallThick * 0.5 + 0.028], [halfBackW * 2, 0.19, 0.055], RAMPS.wallTrim, {
    step: 0.068,
    shape: 1,
  })
  s.block([0, wallTopY - 0.055, wallZ + wallThick * 0.5 + 0.028], [halfBackW * 2 + 0.06, 0.11, 0.06], RAMPS.wallTrim, {
    step: 0.068,
    shape: 1,
  })

  // --- ANGLED SIDE WALL WINGS (left & right, cleanly inside the Varjolukki oval!) ---
  const wingSides: (-1 | 1)[] = [-1, 1]
  for (const side of wingSides) {
    const p0x = side * (halfBackW - 0.03)
    const p0z = wallZ
    const p1x = side * 2.90
    const p1z = -2.14
    const dx = p1x - p0x
    const dz = p1z - p0z
    const wingLen = Math.hypot(dx, dz)
    const tx = dx / wingLen
    const tz = dz / wingLen
    // Inward normal pointing toward center of room
    const nx = -side * Math.abs(tz)
    const nz = Math.abs(tx)
    const wingYaw = Math.atan2(nx, nz)

    const uSteps = Math.ceil(wingLen / 0.088)
    for (let ui = 0; ui <= uSteps; ui++) {
      const u = ui / uSteps
      const wx = p0x + dx * u
      const wz = p0z + dz * u
      const stripe = Math.floor(u * 6) % 2 === 0
      for (let y = floorY + 0.04; y <= wallTopY; y += stepY) {
        const hFrac = clamp((y - floorY) / REAR_WALL_HEIGHT, 0, 1)
        const grad = 0.20 + hFrac * 0.42 + (stripe ? 0.08 : -0.04) + (rand() - 0.5) * 0.06
        const col = pigment(RAMPS.wallDark, clamp(grad, 0, 1))
        s.dot([wx + nx * wallThick * 0.5, y, wz + nz * wallThick * 0.5], [nx, 0, nz], 0.064, col, {
          shape: 1,
          thickness: 0.22,
        })
        s.dot([wx - nx * wallThick * 0.5, y, wz - nz * wallThick * 0.5], [-nx, 0, -nz], 0.064, pigment(RAMPS.wallTrim, 0.32), {
          shape: 1,
          thickness: 0.22,
        })
      }
      // Top cap
      s.dot([wx, wallTopY + 0.02, wz], [0, 1, 0], 0.085, pigment(RAMPS.wallTrim, 0.45), {
        shape: 1,
        thickness: 0.32,
      })
    }
    // Front vertical end-cap of angled wing
    for (let y = floorY + 0.04; y <= wallTopY; y += 0.08) {
      s.dot([p1x, y, p1z], [tx, 0, tz], 0.082, pigment(RAMPS.wallTrim, 0.45), {
        shape: 1,
        thickness: 0.32,
      })
    }
    // Wing baseboard & crown molding
    const midX = (p0x + p1x) * 0.5 + nx * (wallThick * 0.5 + 0.024)
    const midZ = (p0z + p1z) * 0.5 + nz * (wallThick * 0.5 + 0.024)
    s.block([midX, floorY + 0.095, midZ], [wingLen, 0.19, 0.055], RAMPS.wallTrim, {
      step: 0.068,
      yaw: wingYaw,
      shape: 1,
    })
    s.block([midX, wallTopY - 0.055, midZ], [wingLen + 0.04, 0.11, 0.06], RAMPS.wallTrim, {
      step: 0.068,
      yaw: wingYaw,
      shape: 1,
    })

    // --- WALL DECOR ON ANGLED SIDE WINGS ---
    const decX = (p0x + p1x) * 0.5 + nx * (wallThick * 0.5 + 0.036)
    const decZ = (p0z + p1z) * 0.5 + nz * (wallThick * 0.5 + 0.036)
    const wingLocal = (lu: number, ly: number, ln: number): Vec3 => [
      decX + tx * lu + nx * ln,
      ly,
      decZ + tz * lu + nz * ln,
    ]

    if (side === -1) {
      // Left angled wing: RAID STRATEGY CORKBOARD with colorful pinned sticky notes!
      s.block(wingLocal(0, 1.84, 0.01), [0.84, 0.62, 0.038], RAMPS.wallTrim, {
        step: 0.055,
        yaw: wingYaw,
        shape: 1,
      })
      s.block(wingLocal(0, 1.84, 0.024), [0.74, 0.52, 0.022], RAMPS.corkBoard, {
        step: 0.052,
        yaw: wingYaw,
        shape: 1,
      })
      const notes: { u: number; y: number; col: number }[] = [
        { u: -0.22, y: 1.96, col: 0xffe454 },
        { u: 0.02, y: 1.94, col: 0xff6b9d },
        { u: 0.22, y: 1.97, col: 0x56f0ff },
        { u: -0.18, y: 1.72, col: 0x7cff6b },
        { u: 0.08, y: 1.70, col: 0xffe454 },
        { u: 0.24, y: 1.74, col: 0xf4f0e8 },
      ]
      for (const note of notes) {
        s.dot(wingLocal(note.u, note.y, 0.042), [nx, 0, nz], 0.068, note.col, {
          shape: 1,
          thickness: 0.18,
        })
        // Red pushpin dot at top of each sticky note
        s.dot(wingLocal(note.u, note.y + 0.045, 0.052), [nx, 0, nz], 0.018, 0xe8242c, {
          shape: 0,
          thickness: 0.55,
        })
      }
    } else {
      // Right angled wing: FRAMED RETRO MMO GUILD POSTER + acoustic foam squares
      s.block(wingLocal(0, 1.98, 0.01), [0.76, 0.92, 0.036], RAMPS.wallTrim, {
        step: 0.055,
        yaw: wingYaw,
        shape: 1,
      })
      for (let py = 0; py < 12; py++) {
        for (let pu = 0; pu < 10; pu++) {
          const uFrac = (pu + 0.5) / 10
          const vFrac = (py + 0.5) / 12
          const lu = (uFrac - 0.5) * 0.64
          const ly = 1.98 + (vFrac - 0.5) * 0.80
          let pCol = vFrac > 0.55 ? 0x261844 : 0x162442
          // Neon synth-sun + stylized shield emblem
          const dSun = Math.hypot((uFrac - 0.5) * 1.4, (vFrac - 0.62) * 1.4)
          if (dSun < 0.34) pCol = vFrac > 0.62 ? 0xffa628 : 0xff3c78
          else if (Math.abs(uFrac - 0.5) < 0.16 && vFrac > 0.18 && vFrac < 0.45) pCol = 0x38e8ff
          s.dot(wingLocal(lu, ly, 0.035), [nx, 0, nz], 0.042, pCol, {
            shape: 1,
            thickness: 0.2,
            emissive: dSun < 0.34 ? 0.32 : 0.12,
          })
        }
      }
      // Dark acoustic foam tiles underneath the poster
      for (const fu of [-0.20, 0.20]) {
        s.block(wingLocal(fu, 1.24, 0.02), [0.30, 0.30, 0.04], [0x141720, 0x222634], {
          step: 0.058,
          yaw: wingYaw,
          shape: 1,
        })
      }
    }
  }

  // --- FRAMED FANTASY RAID POSTER ON REAR WALL ABOVE THE MONITOR ---
  const postX = 0.0
  const postY = 2.46
  const postZ = wallZ + wallThick * 0.5 + 0.025
  s.block([postX, postY, postZ], [0.84, 0.92, 0.035], RAMPS.wallTrim, { step: 0.055, shape: 1 })
  for (let py = 0; py < 12; py++) {
    for (let px = 0; px < 10; px++) {
      const u = (px + 0.5) / 10
      const v = (py + 0.5) / 12
      const lx = postX + (u - 0.5) * 0.72
      const ly = postY + (v - 0.5) * 0.80
      let pCol = mixColor(0x14102c, 0x381c58, v)
      // Glowing golden portal / dragon eye in center + crimson emblem
      const d = Math.hypot((u - 0.5) * 1.4, (v - 0.56) * 1.4)
      if (d < 0.30) pCol = mixColor(0xffd238, 0xff4c24, d / 0.30)
      else if (v < 0.24 && Math.abs(u - 0.5) < 0.35) pCol = 0xc8242e
      else if (Math.abs(u - 0.5) < 0.07 && v > 0.24 && v < 0.78) pCol = 0xdceeff
      s.dot([lx, ly, postZ + 0.024], [0, 0, 1], 0.044, pCol, {
        shape: 1,
        thickness: 0.2,
        emissive: d < 0.30 ? 0.35 : 0.08,
      })
    }
  }

  // --- TWO FRAMED WINDOWS (LEFT & RIGHT OF DESK/MONITOR) WITH GLASS PANES & ARTICULATED CURTAINS ---
  for (const wp of WINDOW_POSITIONS) {
    const wx = wp[0]
    const wy = wp[1]
    const fz = wallZ + wallThick * 0.5 + 0.022

    // Outer wooden window frame (top, bottom sill, left & right jambs)
    s.defaultGroup = WOW_PLAYER_GROUPS.STATIC
    s.block([wx, wy + winHalfH + 0.04, fz], [winW + 0.14, 0.09, 0.12], RAMPS.wallTrim, { step: 0.052, shape: 1 })
    s.block([wx, wy - winHalfH - 0.045, fz + 0.035], [winW + 0.20, 0.095, 0.18], RAMPS.wallTrim, { step: 0.052, shape: 1 })
    s.block([wx - winHalfW - 0.035, wy, fz], [0.085, winH + 0.06, 0.12], RAMPS.wallTrim, { step: 0.052, shape: 1 })
    s.block([wx + winHalfW + 0.035, wy, fz], [0.085, winH + 0.06, 0.12], RAMPS.wallTrim, { step: 0.052, shape: 1 })

    // Classic 4-pane window cross mullions (in front of glass)
    s.block([wx, wy, fz + 0.01], [0.045, winH - 0.02, 0.045], RAMPS.wallTrim, { step: 0.042, shape: 1 })
    s.block([wx, wy, fz + 0.01], [winW - 0.02, 0.045, 0.045], RAMPS.wallTrim, { step: 0.042, shape: 1 })

    // Curtain rod & end finials mounted above the window frame (wide enough for curtains to slide 100% clear of glass!)
    const rodY = wy + winHalfH + 0.14
    const rodZ = fz + 0.085
    s.rod([wx - winHalfW - 0.56, rodY, rodZ], [wx + winHalfW + 0.56, rodY, rodZ], 0.024, 0x2c3242, {
      step: 0.035,
      shape: 0,
    })
    for (const endX of [wx - winHalfW - 0.58, wx + winHalfW + 0.58]) {
      s.oval([endX, rodY, rodZ], [0.042, 0.042, 0.042], 0x4a5266, { step: 0.024, shape: 0 })
    }

    // Window Glass Panes (`WINDOW_GLOW` group — dark night glass -> blazing golden-sky daylight when curtains open!)
    s.defaultGroup = WOW_PLAYER_GROUPS.WINDOW_GLOW
    const gStep = 0.064
    for (let gx = wx - winHalfW + 0.03; gx <= wx + winHalfW - 0.03; gx += gStep) {
      for (let gy = wy - winHalfH + 0.03; gy <= wy + winHalfH - 0.03; gy += gStep) {
        const vFrac = clamp((gy - (wy - winHalfH)) / winH, 0, 1)
        const glassCol = pigment(RAMPS.windowNight, 0.25 + (1 - vFrac) * 0.65)
        s.dot([gx, gy, wallZ + 0.01], [0, 0, 1], 0.048, glassCol, {
          shape: 1,
          thickness: 0.18,
          emissive: 0.26,
          group: WOW_PLAYER_GROUPS.WINDOW_GLOW,
        })
      }
    }

    // Articulated Pleated Blackout Curtains (`CURTAIN_L` & `CURTAIN_R`)
    const curtainTop = rodY - 0.02
    const curtainBot = wy - winHalfH - 0.22
    const buildCurtainPanel = (groupId: number, xStart: number, xEnd: number) => {
      s.defaultGroup = groupId
      const cStepX = 0.056
      const cStepY = 0.068
      const width = xEnd - xStart
      for (let cx = xStart; cx <= xEnd + 0.001; cx += cStepX) {
        const u = clamp((cx - xStart) / Math.max(0.01, width), 0, 1)
        const pleatWave = Math.sin(u * Math.PI * 5.0)
        const cz = rodZ + 0.012 + pleatWave * 0.026
        const nxPleat = Math.cos(u * Math.PI * 5.0) * 0.34
        for (let cy = curtainBot; cy <= curtainTop; cy += cStepY) {
          const v = clamp((cy - curtainBot) / (curtainTop - curtainBot), 0, 1)
          const foldShade = clamp(0.45 + pleatWave * 0.28 + v * 0.14, 0.1, 0.95)
          const cCol = pigment(RAMPS.curtainFabric, foldShade)
          s.dot([cx, cy, cz], [nxPleat, 0.04, 1], 0.046, cCol, {
            shape: 1,
            thickness: 0.30,
            group: groupId,
          })
        }
        // Subtle metallic curtain rod grommet/ring along top edge
        if (Math.abs(pleatWave) > 0.65) {
          s.dot([cx, rodY + 0.005, rodZ + 0.016], [0, 0, 1], 0.026, 0x626b80, {
            shape: 0,
            thickness: 0.45,
            group: groupId,
          })
        }
      }
    }

    buildCurtainPanel(WOW_PLAYER_GROUPS.CURTAIN_L, wx - winHalfW - 0.04, wx + 0.01)
    buildCurtainPanel(WOW_PLAYER_GROUPS.CURTAIN_R, wx - 0.01, wx + winHalfW + 0.04)
  }

  s.defaultGroup = WOW_PLAYER_GROUPS.STATIC
}

function buildGamerDeskStation(s: KittSurface, rand: () => number) {
  const floorY = basementFloorHeight(0, DESK_CENTER[2])

  // --- REAR CLUTTERED COMPUTER DESK (STATIC) ---
  s.defaultGroup = WOW_PLAYER_GROUPS.STATIC
  // Thick dark gamer desktop slab
  s.block([0, DESK_TOP_Y - 0.035, DESK_CENTER[2]], [2.94, 0.07, 0.94], RAMPS.deskWood, {
    step: 0.072,
    shape: 1,
    skipBottom: false,
  })
  // RGB LED strip running along the front edge of the desk
  for (let i = -24; i <= 24; i++) {
    const lx = i * 0.06
    const u = (i + 24) / 48
    const rgbCol = mixColor(0x28f2ff, 0xff2ee6, u)
    s.dot([lx, DESK_TOP_Y - 0.035, DESK_CENTER[2] + 0.485], [0, 0, 1], 0.034, rgbCol, {
      shape: 1,
      thickness: 0.45,
      emissive: 1.1,
      group: WOW_PLAYER_GROUPS.SIDE_LIGHTS,
    })
  }

  // Sturdy steel desk legs & modesty panel
  for (const sx of [-1.34, 1.34]) {
    s.block([sx, (floorY + DESK_TOP_Y - 0.07) * 0.5, DESK_CENTER[2] - 0.34], [0.09, DESK_TOP_Y - floorY - 0.07, 0.09], RAMPS.deskMetal, {
      step: 0.06,
      shape: 1,
    })
    s.block([sx, (floorY + DESK_TOP_Y - 0.07) * 0.5, DESK_CENTER[2] + 0.34], [0.09, DESK_TOP_Y - floorY - 0.07, 0.09], RAMPS.deskMetal, {
      step: 0.06,
      shape: 1,
    })
    // Lower side brace
    s.block([sx, floorY + 0.14, DESK_CENTER[2]], [0.07, 0.07, 0.72], RAMPS.deskMetal, { step: 0.06, shape: 1 })
  }
  // Rear cross-brace under desk
  s.block([0, DESK_TOP_Y - 0.32, DESK_CENTER[2] - 0.38], [2.62, 0.36, 0.05], RAMPS.deskWood, { step: 0.085, shape: 1 })

  // Oversized black RGB gaming mouse pad + gaming mouse
  s.block([0.02, DESK_TOP_Y + 0.008, DESK_CENTER[2] + 0.24], [1.18, 0.016, 0.42], [0x111520, 0x1b2130], {
    step: 0.058,
    shape: 1,
  })
  // Glowing gaming mouse to the right of keyboard
  s.oval([0.44, DESK_TOP_Y + 0.035, DESK_CENTER[2] + 0.28], [0.055, 0.028, 0.085], 0x1a1e28, {
    step: 0.024,
    shape: 0,
  })
  s.dot([0.44, DESK_TOP_Y + 0.062, DESK_CENTER[2] + 0.25], [0, 1, 0.2], 0.022, 0x38f4ff, {
    emissive: 1.2,
    group: WOW_PLAYER_GROUPS.SIDE_LIGHTS,
  })

  // Stack of dusty manuals/books acting as a DIY monitor riser
  s.block([MONITOR_POS[0], DESK_TOP_Y + 0.08, MONITOR_POS[2]], [0.68, 0.16, 0.46], [0x3d2a24, 0x62463a], {
    step: 0.058,
    shape: 1,
    yaw: 0.10,
  })

  // --- LARGE GLOWING CRT / GAMING MONITOR (`MONITOR` group) ---
  s.defaultGroup = WOW_PLAYER_GROUPS.MONITOR
  const monYaw = 0.10
  const cosM = Math.cos(monYaw)
  const sinM = Math.sin(monYaw)
  const monLocal = (lx: number, ly: number, lz: number): Vec3 => [
    MONITOR_POS[0] + lx * cosM + lz * sinM,
    MONITOR_POS[1] + ly,
    MONITOR_POS[2] - lx * sinM + lz * cosM,
  ]

  // Swivel monitor stand neck
  s.block(monLocal(0, -0.44, -0.04), [0.28, 0.24, 0.22], RAMPS.monitorPlastic, {
    step: 0.055,
    yaw: monYaw,
    shape: 1,
    group: WOW_PLAYER_GROUPS.MONITOR,
  })
  // Bulky classic CRT/Gaming monitor rear housing & thick bezel
  s.block(monLocal(0, 0.02, -0.14), [1.18, 0.92, 0.34], RAMPS.monitorPlastic, {
    step: 0.072,
    yaw: monYaw,
    shape: 1,
    group: WOW_PLAYER_GROUPS.MONITOR,
  })
  s.block(monLocal(0, 0.02, -0.36), [0.84, 0.66, 0.22], [0x21252e, 0x353b48], {
    step: 0.072,
    yaw: monYaw,
    shape: 1,
    group: WOW_PLAYER_GROUPS.MONITOR,
  })

  // Glowing pixel MMORPG Raid-Frame Screen (`emissive: 1.15` — shader turns this into BSOD when `uBsod > 0`!)
  const scrW = 1.02
  const scrH = 0.76
  const scrCols = 24
  const scrRows = 18
  const scrN: Vec3 = [sinM, 0, cosM]
  for (let r = 0; r < scrRows; r++) {
    for (let c = 0; c < scrCols; c++) {
      const u = (c + 0.5) / scrCols
      const v = (r + 0.5) / scrRows
      const lx = (u - 0.5) * scrW
      const ly = (v - 0.5) * scrH + 0.02
      let col = 0x163858 // Deep MMORPG dungeon UI backdrop

      // Bottom action hotbar (colorful spell icons)
      if (v < 0.16 && u > 0.14 && u < 0.86) {
        const slot = Math.floor(u * 14) % 5
        col = [0xffa824, 0x2ce8ff, 0xff3b52, 0x4cff5a, 0xc858ff][slot]
      }
      // Left-side 20-man Raid Frames (bright green & blue HP/mana bars!)
      else if (u < 0.36 && v > 0.22 && v < 0.88) {
        const isBar = (r % 2 === 0)
        const damaged = (c + r * 3) % 7 === 0
        col = isBar ? (damaged ? 0xffcc28 : 0x26e85c) : 0x1e589c
      }
      // Top-right circular minimap glow
      else if (u > 0.76 && v > 0.68) {
        col = 0x38d8c8
      }
      // Center boss health bar + glowing raid combat particles
      else if (v > 0.84 && u > 0.38 && u < 0.74) {
        col = 0xff3438
      } else if (u > 0.42 && u < 0.74 && v > 0.30 && v < 0.72) {
        col = ((c + r) % 3 === 0) ? 0x48e8ff : 0x226498
      }

      s.dot(monLocal(lx, ly, 0.045), scrN, 0.036, col, {
        shape: 1,
        thickness: 0.22,
        emissive: 1.15,
        group: WOW_PLAYER_GROUPS.MONITOR,
      })
    }
  }

  // --- RGB GAMING PC TOWER ON RIGHT SIDE OF DESK (`PC_TOWER` group) ---
  s.defaultGroup = WOW_PLAYER_GROUPS.PC_TOWER
  const pcYaw = -0.22
  const cosP = Math.cos(pcYaw)
  const sinP = Math.sin(pcYaw)
  const pcLocal = (lx: number, ly: number, lz: number): Vec3 => [
    PC_TOWER_POS[0] + lx * cosP + lz * sinP,
    PC_TOWER_POS[1] + ly,
    PC_TOWER_POS[2] - lx * sinP + lz * cosP,
  ]
  s.block(PC_TOWER_POS, [0.42, 0.90, 0.62], RAMPS.pcCase, {
    step: 0.068,
    yaw: pcYaw,
    shape: 1,
    group: WOW_PLAYER_GROUPS.PC_TOWER,
  })
  // 3 Glowing RGB Front Intake Fan Rings on the PC Tower!
  for (const fy of [-0.24, 0.04, 0.30]) {
    const fanSegs = 12
    for (let k = 0; k < fanSegs; k++) {
      const ang = (k / fanSegs) * TAU
      const fx = Math.cos(ang) * 0.11
      const fz = 0.325
      const rgbFan = mixColor(0x22f0ff, 0xff28e4, (k / fanSegs))
      s.dot(pcLocal(fx, fy + Math.sin(ang) * 0.11, fz), [sinP, 0, cosP], 0.030, rgbFan, {
        shape: 0,
        thickness: 0.45,
        emissive: 1.25,
        group: WOW_PLAYER_GROUPS.PC_TOWER,
      })
    }
  }
  // Glowing left tempered-glass interior strip (GPU + RAM RGB!)
  for (let k = 0; k < 7; k++) {
    s.dot(pcLocal(-0.225, -0.18 + k * 0.075, -0.05 + (k % 2) * 0.12), [-cosP, 0, sinP], 0.036, k % 2 === 0 ? 0x38ff72 : 0x38d8ff, {
      shape: 1,
      thickness: 0.4,
      emissive: 1.15,
      group: WOW_PLAYER_GROUPS.PC_TOWER,
    })
  }

  // --- GLOWING RGB MECHANICAL KEYBOARD (`KEYBOARD` group) ---
  s.defaultGroup = WOW_PLAYER_GROUPS.KEYBOARD
  s.block(KEYBOARD_POS, [0.74, 0.042, 0.25], [0x141720, 0x222836], {
    step: 0.042,
    shape: 1,
    group: WOW_PLAYER_GROUPS.KEYBOARD,
  })
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 13; col++) {
      const kx = KEYBOARD_POS[0] - 0.31 + col * 0.051
      const kz = KEYBOARD_POS[2] - 0.08 + row * 0.052
      const u = col / 12
      const keyCol = u < 0.33
        ? mixColor(0xff2a6d, 0xffe62a, u * 3)
        : u < 0.66
          ? mixColor(0xffe62a, 0x26ff8a, (u - 0.33) * 3)
          : mixColor(0x26ff8a, 0x28d8ff, (u - 0.66) * 3)
      s.dot([kx, KEYBOARD_POS[1] + 0.032, kz], [0, 1, 0], 0.024, keyCol, {
        shape: 1,
        thickness: 0.55,
        emissive: 1.20,
        group: WOW_PLAYER_GROUPS.KEYBOARD,
      })
    }
  }
  void rand
}

function buildBasementClutter(s: KittSurface, rand: () => number) {
  s.defaultGroup = WOW_PLAYER_GROUPS.STATIC

  // --- STACKS OF CARDBOARD PIZZA BOXES ---
  for (const st of PIZZA_STACKS) {
    const floorY = basementFloorHeight(st.pos[0], st.pos[2])
    for (let b = 0; b < st.count; b++) {
      const boxH = 0.085
      const by = floorY + boxH * 0.5 + b * (boxH + 0.004)
      const jitterYaw = st.yaw + (rand() - 0.5) * 0.32
      const jx = st.pos[0] + (rand() - 0.5) * 0.05
      const jz = st.pos[2] + (rand() - 0.5) * 0.05
      s.block([jx, by, jz], [0.52, boxH, 0.52], RAMPS.pizzaBox, {
        step: 0.068,
        yaw: jitterYaw,
        shape: 1,
        skipBottom: b === 0,
      })
      // Iconic red pizzeria stripe & lid decal on the top pizza box of every stack
      if (b === st.count - 1) {
        s.block([jx, by + boxH * 0.5 + 0.008, jz], [0.28, 0.014, 0.14], RAMPS.pizzaLogo, {
          step: 0.048,
          yaw: jitterYaw,
          shape: 1,
          skipBottom: true,
        })
      }
    }
  }

  // --- SCATTERED GLOWING NEON-GREEN ENERGY DRINK CANS ---
  for (const can of ENERGY_CANS) {
    const baseY = can.pos[1] > 0.2 ? can.pos[1] : basementFloorHeight(can.pos[0], can.pos[2])
    if (can.tipped) {
      const yaw = can.yaw ?? 0.4
      const dx = Math.cos(yaw) * 0.11
      const dz = Math.sin(yaw) * 0.11
      s.rod(
        [can.pos[0] - dx, baseY + 0.048, can.pos[2] - dz],
        [can.pos[0] + dx, baseY + 0.048, can.pos[2] + dz],
        0.045,
        0x161b20,
        { step: 0.032, shape: 0 },
      )
      s.dot([can.pos[0], baseY + 0.095, can.pos[2]], [0, 1, 0], 0.036, 0x4dff38, {
        shape: 0,
        thickness: 0.4,
        emissive: 1.25,
      })
    } else {
      const p0: Vec3 = [can.pos[0], baseY + 0.02, can.pos[2]]
      const p1: Vec3 = [can.pos[0], baseY + 0.22, can.pos[2]]
      s.tube(
        (u) => [p0[0], p0[1] + (p1[1] - p0[1]) * u, p0[2]],
        0.046,
        (u, a) => {
          if (u > 0.85) return 0xa8b4c0
          const clawStripe = Math.sin(a * 3) > 0.38 && u > 0.18 && u < 0.80
          return clawStripe ? pigment(RAMPS.energyGreen, 0.72) : pigment(RAMPS.canBlack, 0.45)
        },
        { step: 0.032, shape: 0 },
      )
      // Bright glowing green ring around can rim
      s.dot([can.pos[0], baseY + 0.225, can.pos[2]], [0, 1, 0], 0.044, 0x52ff38, {
        shape: 0,
        thickness: 0.35,
        emissive: 1.35,
      })
    }
  }

  // --- COILED BLACK POWER CABLES SNAKING ACROSS THE BASEMENT FLOOR ---
  const cablePaths: ((t: number) => Vec3)[] = [
    (t) => [
      -1.35 - t * 1.15 + Math.sin(t * 9.0) * 0.16,
      basementFloorHeight(-1.4, -2.2 + t * 2.2) + 0.024,
      -2.25 + t * 2.28,
    ],
    (t) => [
      1.32 + t * 1.18 + Math.cos(t * 8.5) * 0.15,
      basementFloorHeight(1.4, -2.2 + t * 2.2) + 0.024,
      -2.22 + t * 2.25,
    ],
    (t) => [
      -0.85 + Math.sin(t * TAU) * 0.32,
      basementFloorHeight(-0.85, -1.25) + 0.024,
      -2.25 + t * 0.82,
    ],
  ]
  for (const path of cablePaths) {
    s.tube(path, 0.022, pigment(RAMPS.cableBlack, 0.5), { step: 0.045, shape: 0 })
  }

  // --- 2 RGB LED TOWER / DESK SIDE LAMPS (`SIDE_LIGHTS` group -> reacts to `streetLights`!) ---
  SIDE_LIGHT_POSITIONS.forEach((pos, idx) => {
    const baseY = basementFloorHeight(pos[0], pos[2])
    const side = idx === 0 ? -1 : 1
    // Weighted matte-black lamp base & vertical aluminum spine
    s.defaultGroup = WOW_PLAYER_GROUPS.STATIC
    s.block([pos[0], baseY + 0.045, pos[2]], [0.34, 0.09, 0.34], RAMPS.deskMetal, { step: 0.055, shape: 1 })
    s.block([pos[0] + side * 0.05, baseY + 0.68, pos[2]], [0.08, 1.24, 0.11], RAMPS.pcCase, { step: 0.058, shape: 1 })
    s.block([pos[0], baseY + 1.32, pos[2]], [0.22, 0.08, 0.22], RAMPS.deskMetal, { step: 0.05, shape: 1 })

    // Glowing vertical RGB LED diffuser strip facing inward toward the arena!
    s.defaultGroup = WOW_PLAYER_GROUPS.SIDE_LIGHTS
    const steps = 18
    for (let k = 0; k < steps; k++) {
      const u = k / (steps - 1)
      const ly = baseY + 0.14 + u * 1.12
      const col = idx === 0 ? mixColor(0x1ef0ff, 0xb836ff, u) : mixColor(0xff28c8, 0x24f5ff, u)
      s.dot([pos[0] - side * 0.03, ly, pos[2]], [-side, 0, 0.25], 0.058, col, {
        shape: 1,
        thickness: 0.45,
        emissive: 1.45,
        group: WOW_PLAYER_GROUPS.SIDE_LIGHTS,
      })
    }
  })
}

function buildSwivelGamingChair(s: KittSurface) {
  s.defaultGroup = WOW_PLAYER_GROUPS.CHAIR

  // 5-star rolling caster wheel base
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * TAU + 0.3
    const endX = Math.cos(ang) * 0.46
    const endZ = Math.sin(ang) * 0.46
    s.rod([0, 0.11, 0], [endX, 0.08, endZ], 0.036, 0x1a1e26, { step: 0.036, shape: 1 })
    s.oval([endX, 0.045, endZ], [0.042, 0.042, 0.042], 0x282d38, { step: 0.028, shape: 0 })
  }
  // Hydraulic gas lift cylinder
  s.rod([0, 0.11, 0], [0, 0.46, 0], 0.055, 0x2a303c, { step: 0.038, shape: 0 })

  // Racing bucket seat base (black leatherette + crimson side bolsters)
  s.block([0, 0.50, 0.04], [0.74, 0.14, 0.70], RAMPS.chairBlack, { step: 0.058, shape: 1, skipBottom: false })
  for (const sx of [-0.39, 0.39]) {
    s.block([sx, 0.54, 0.05], [0.11, 0.16, 0.66], RAMPS.chairRed, { step: 0.052, shape: 1, skipBottom: false })
    // Armrest support post & padded armrest
    s.block([sx * 1.15, 0.68, 0.02], [0.06, 0.26, 0.08], RAMPS.deskMetal, { step: 0.048, shape: 1 })
    s.block([sx * 1.15, 0.82, 0.10], [0.11, 0.06, 0.42], RAMPS.chairBlack, { step: 0.046, shape: 1 })
  }

  // Tall winged esports racing backrest (`z = -0.32`)
  s.block([0, 1.16, -0.32], [0.64, 1.18, 0.14], RAMPS.chairBlack, { step: 0.062, shape: 1, skipBottom: false })
  // Bold red racing bolsters flanking the backrest
  for (const sx of [-0.35, 0.35]) {
    s.block([sx, 1.12, -0.26], [0.13, 1.06, 0.18], RAMPS.chairRed, { step: 0.056, shape: 1, skipBottom: false })
  }
  // Red gaming headrest pillow & lumbar pillow
  s.oval([0, 1.62, -0.22], [0.22, 0.10, 0.08], pigment(RAMPS.chairRed, 0.72), { step: 0.038, shape: 0 })
  s.oval([0, 0.74, -0.22], [0.26, 0.11, 0.08], pigment(RAMPS.chairRed, 0.62), { step: 0.042, shape: 0 })
}

function buildWowPlayerBoss(s: KittSurface) {
  // --- SEATED SLUMPED GAMER TORSO & LEGS (`BODY` group) ---
  s.defaultGroup = WOW_PLAYER_GROUPS.BODY

  // Thick sweatpants thighs resting on gaming chair seat + lower legs + slippers
  for (const sx of [-0.20, 0.20]) {
    // Thigh extending forward
    s.tube(
      (t) => [sx * (1 + t * 0.18), 0.61 - t * 0.04, 0.06 + t * 0.44],
      (t) => 0.155 - t * 0.025,
      () => pigment(RAMPS.sweatpants, 0.48),
      { step: 0.046, shape: 0 },
    )
    // Lower leg down toward floor
    s.tube(
      (t) => [sx * 1.18, 0.56 - t * 0.44, 0.50 + t * 0.08],
      (t) => 0.115 - t * 0.02,
      () => pigment(RAMPS.sweatpants, 0.42),
      { step: 0.044, shape: 0 },
    )
    // Scruffy dark socks / basement slippers
    s.oval([sx * 1.18, 0.09, 0.64], [0.09, 0.055, 0.15], 0x20242e, { step: 0.036, shape: 0 })
  }

  // Prominent slumped round belly & broad slumped chest in stained grey graphic tee
  s.oval([0, 0.86, 0.14], [0.40, 0.30, 0.34], pigment(RAMPS.shirtGrey, 0.45), { step: 0.046, shape: 0 })
  s.oval([0, 1.14, 0.06], [0.41, 0.26, 0.28], pigment(RAMPS.shirtGrey, 0.55), { step: 0.046, shape: 0 })
  // Slumped upper back/shoulders hunch
  s.oval([0, 1.24, -0.02], [0.38, 0.18, 0.22], pigment(RAMPS.shirtGrey, 0.42), { step: 0.046, shape: 0 })

  // Faded MMORPG emblem graphic + funny Cheeto/pizza grease stains on the front of the t-shirt!
  s.block([0, 1.04, 0.35], [0.22, 0.22, 0.04], [0x8c1e22, 0xc83a28], { step: 0.036, shape: 1 })
  s.block([0, 1.05, 0.375], [0.06, 0.18, 0.03], [0xc8d2de, 0xe8f0f8], { step: 0.032, shape: 1 })
  s.oval([0.14, 0.82, 0.45], [0.075, 0.045, 0.025], pigment(RAMPS.shirtStain, 0.65), { step: 0.026, shape: 0 })
  s.oval([-0.11, 0.90, 0.44], [0.055, 0.035, 0.025], pigment(RAMPS.shirtStain, 0.52), { step: 0.026, shape: 0 })

  // Thick hunched neck
  s.oval([0, 1.35, 0.10], [0.14, 0.10, 0.13], pigment(RAMPS.skinPale, 0.52), { step: 0.036, shape: 0 })

  // --- ICONIC BASEMENT GAMER HEAD (`HEAD` group) ---
  s.defaultGroup = WOW_PLAYER_GROUPS.HEAD
  // Round pale head + double chin
  s.oval([0, 1.56, 0.14], [0.20, 0.23, 0.21], pigment(RAMPS.skinPale, 0.62), { step: 0.034, shape: 0 })
  s.oval([0, 1.38, 0.21], [0.15, 0.085, 0.12], pigment(RAMPS.skinPale, 0.48), { step: 0.032, shape: 0 })
  // Shiny balding crown highlight on top
  s.oval([0, 1.74, 0.15], [0.13, 0.055, 0.13], 0xf6d8c4, { step: 0.032, shape: 0 })

  // Messy dark-brown side/back hair (balding fringe) + classic nerd ponytail!
  for (const sx of [-0.18, 0.18]) {
    s.oval([sx, 1.56, 0.08], [0.06, 0.12, 0.12], pigment(RAMPS.hairBrown, 0.5), { step: 0.030, shape: 0 })
  }
  s.oval([0, 1.54, -0.04], [0.18, 0.15, 0.09], pigment(RAMPS.hairBrown, 0.46), { step: 0.032, shape: 0 })
  // Messy back ponytail hanging behind head
  s.tube(
    (t) => [0, 1.46 - t * 0.24, -0.09 - t * 0.08],
    (t) => 0.052 - t * 0.018,
    () => pigment(RAMPS.hairBrown, 0.55),
    { step: 0.026, shape: 0 },
  )

  // Scruffy neckbeard & mustache
  s.oval([0, 1.43, 0.27], [0.15, 0.095, 0.085], pigment(RAMPS.beardBrown, 0.52), { step: 0.028, shape: 0 })
  s.block([0, 1.50, 0.34], [0.12, 0.035, 0.04], RAMPS.beardBrown, { step: 0.024, shape: 1 })
  // Nose
  s.oval([0, 1.55, 0.35], [0.035, 0.042, 0.042], pigment(RAMPS.skinPale, 0.42), { step: 0.022, shape: 0 })

  // THICK RECTANGULAR GLASSES WITH GLOWING BLUE-CYAN MONITOR REFLECTION!
  for (const sx of [-0.085, 0.085]) {
    // Thick dark rectangular frame
    s.block([sx, 1.60, 0.335], [0.125, 0.082, 0.032], RAMPS.glassesFrame, { step: 0.024, shape: 1 })
    // Bright glowing cyan lens reflection (`emissive: 1.25` — flashes extra bright via `uGlassesFlash`!)
    s.block([sx, 1.60, 0.352], [0.098, 0.056, 0.018], RAMPS.glassesCyan, {
      step: 0.020,
      shape: 1,
      emissive: 1.25,
      group: WOW_PLAYER_GROUPS.HEAD,
    })
  }
  // Glasses bridge & temples
  s.block([0, 1.61, 0.34], [0.05, 0.022, 0.025], RAMPS.glassesFrame, { step: 0.02, shape: 1 })

  // CHUNKY GAMING HEADSET WITH GLOWING RGB EARCUPS & GLOWING BOOM MIC!
  // Arch headband curving over the balding crown
  s.tube(
    (t) => {
      const a = Math.PI * (0.06 + t * 0.88)
      return [Math.cos(a) * 0.225, 1.59 + Math.sin(a) * 0.225, 0.13]
    },
    0.030,
    () => pigment(RAMPS.headsetRed, 0.65),
    { step: 0.026, shape: 0 },
  )
  // Left & Right chunky gaming earcups + glowing RGB rings
  for (const sx of [-0.225, 0.225]) {
    s.oval([sx, 1.56, 0.13], [0.055, 0.095, 0.090], 0x161922, { step: 0.026, shape: 0 })
    s.dot([sx + (sx > 0 ? 0.052 : -0.052), 1.56, 0.13], [sx > 0 ? 1 : -1, 0, 0], 0.055, 0x28f2ff, {
      shape: 0,
      thickness: 0.35,
      emissive: 1.30,
      group: WOW_PLAYER_GROUPS.HEAD,
    })
  }
  // Curving headset boom microphone extending from right earcup (`-X`) to mouth + glowing red/cyan mic tip!
  s.tube(
    (t) => [-0.22 + t * 0.14, 1.51 - Math.sin(t * Math.PI) * 0.05 - t * 0.04, 0.15 + t * 0.22],
    0.015,
    0x1c202a,
    { step: 0.020, shape: 0 },
  )
  s.dot(WOW_PLAYER_PIVOTS.MIC_LOCAL, [0, 0, 1], 0.032, 0xff2848, {
    shape: 0,
    thickness: 0.6,
    emissive: 1.45,
    group: WOW_PLAYER_GROUPS.HEAD,
  })

  // --- ARTICULATED LEFT ARM (`ARM_L`, `+X` side) WITH SCULPTED WRIST, PALM, THUMB & 4 FINGERS ---
  s.defaultGroup = WOW_PLAYER_GROUPS.ARM_L
  // Short grey tee sleeve
  s.tube(
    (t) => [0.40 + t * 0.10, 1.24 - t * 0.20, 0.08 + t * 0.06],
    0.115,
    () => pigment(RAMPS.shirtGrey, 0.5),
    { step: 0.040, shape: 0 },
  )
  // Pale forearm bending forward to resting/typing pose
  s.tube(
    (t) => [0.50 - t * 0.08, 1.02 - t * 0.14, 0.14 + t * 0.34],
    (t) => 0.086 - t * 0.024,
    () => pigment(RAMPS.skinPale, 0.56),
    { step: 0.034, shape: 0 },
  )
  // Sculpted left wrist & hand (palm + thumb + 4 distinct fingers!)
  buildGamerHand(s, 1, [0.42, 0.88, 0.49], false)

  // --- ARTICULATED RIGHT ARM (`ARM_R`, `-X` side) WITH CARPAL-TUNNEL WRIST BRACE + SCULPTED HAND ---
  s.defaultGroup = WOW_PLAYER_GROUPS.ARM_R
  // Short grey tee sleeve
  s.tube(
    (t) => [-0.40 - t * 0.10, 1.24 - t * 0.20, 0.08 + t * 0.06],
    0.115,
    () => pigment(RAMPS.shirtGrey, 0.5),
    { step: 0.040, shape: 0 },
  )
  // Pale upper forearm
  s.tube(
    (t) => [-0.50 + t * 0.04, 1.02 - t * 0.07, 0.14 + t * 0.16],
    0.084,
    () => pigment(RAMPS.skinPale, 0.56),
    { step: 0.034, shape: 0 },
  )
  // Iconic black orthopedic CARPAL-TUNNEL WRIST BRACE with grey velcro straps on right wrist!
  s.tube(
    (t) => [-0.46 + t * 0.04, 0.95 - t * 0.07, 0.30 + t * 0.19],
    (t) => 0.086 - t * 0.012,
    (t) => (t > 0.18 && t < 0.32) || (t > 0.58 && t < 0.72) ? pigment(RAMPS.braceStrap, 0.74) : pigment(RAMPS.braceBlack, 0.52),
    { step: 0.028, shape: 1 },
  )
  // Visible pale skin palm, thumb & 4 distinct fingers extending past the carpal-tunnel wrist brace!
  buildGamerHand(s, -1, [-0.42, 0.88, 0.49], true)
}

function buildGamerHand(s: KittSurface, side: 1 | -1, wristPos: Vec3, hasBrace: boolean) {
  const [wx, wy, wz] = wristPos
  // Sculpted wrist transition into palm (or brace cuff overlap on right hand)
  if (!hasBrace) {
    s.tube(
      (t) => [wx - side * 0.006 * t, wy - 0.004 * t, wz - 0.02 + t * 0.055],
      (t) => 0.056 - t * 0.004,
      () => pigment(RAMPS.skinPale, 0.54),
      { step: 0.022, shape: 0 },
    )
  } else {
    // Palmar brace tongue extending slightly onto the lower back/palm before skin emerges
    s.oval([wx, wy - 0.008, wz + 0.018], [0.056, 0.034, 0.028], pigment(RAMPS.braceBlack, 0.55), {
      step: 0.020,
      shape: 1,
    })
  }

  // Broad, slightly flattened sculpted palm + knuckle ridge
  s.oval([wx, wy - 0.006, wz + 0.058], [0.062, 0.032, 0.062], pigment(RAMPS.skinPale, 0.62), {
    step: 0.020,
    shape: 0,
  })
  // Knuckle bar across the front of the palm for crisp finger roots
  s.rod(
    [wx - side * 0.044, wy + 0.004, wz + 0.104],
    [wx + side * 0.044, wy + 0.002, wz + 0.098],
    0.021,
    pigment(RAMPS.skinPale, 0.52),
    { step: 0.016, shape: 0 },
  )

  // Distinct medial Thumb angled inward & forward (`-side` is toward body centerline)
  s.tube(
    (t) => [
      wx - side * (0.046 + t * 0.048 + Math.sin(t * Math.PI) * 0.010),
      wy - 0.010 - t * 0.024,
      wz + 0.040 + t * 0.088,
    ],
    (t) => 0.021 - t * 0.005,
    (t) => pigment(RAMPS.skinPale, 0.56 + t * 0.12),
    { step: 0.015, shape: 0 },
  )
  s.oval([wx - side * 0.094, wy - 0.034, wz + 0.130], [0.017, 0.016, 0.018], pigment(RAMPS.skinPale, 0.68), {
    step: 0.014,
    shape: 0,
  })

  // 4 Distinct Sculpted Fingers (Index, Middle, Ring, Pinky) with natural semi-curled gamer claw grip!
  const fingers = [
    { offset: -0.043, len: 0.096, rad: 0.0165, curl: 0.042, zStart: 0.104 }, // Index (inner)
    { offset: -0.015, len: 0.106, rad: 0.0170, curl: 0.046, zStart: 0.106 }, // Middle
    { offset: 0.014, len: 0.096, rad: 0.0160, curl: 0.044, zStart: 0.103 },  // Ring
    { offset: 0.042, len: 0.076, rad: 0.0140, curl: 0.038, zStart: 0.096 },  // Pinky (outer)
  ]
  for (const f of fingers) {
    const fx0 = wx + side * f.offset
    const fz0 = wz + f.zStart
    s.tube(
      (t) => [
        fx0 + side * f.offset * 0.18 * t,
        wy + 0.002 + Math.sin(t * Math.PI * 0.65) * 0.008 - f.curl * t * t,
        fz0 + f.len * t,
      ],
      (t) => f.rad * (1.0 - 0.24 * t),
      (t) => pigment(RAMPS.skinPale, 0.58 + t * 0.14),
      { step: 0.014, shape: 0 },
    )
    // Rounded fingertip
    s.oval(
      [fx0 + side * f.offset * 0.18, wy + 0.004 - f.curl, fz0 + f.len],
      [f.rad * 0.82, f.rad * 0.78, f.rad * 0.88],
      pigment(RAMPS.skinPale, 0.70),
      { step: 0.013, shape: 0 },
    )
  }
}

function buildBasementGlows(s: KittSurface) {
  // Monitor cyan screen ambient spill
  s.glow([MONITOR_POS[0], MONITOR_POS[1], MONITOR_POS[2] + 0.18], [0.95, 0.72, 0.55], 0x28d4ff, 0.26, {
    group: WOW_PLAYER_GROUPS.MONITOR,
    additive: 1,
  })
  // PC tower RGB glow
  s.glow([PC_TOWER_POS[0], PC_TOWER_POS[1], PC_TOWER_POS[2] + 0.26], [0.42, 0.62, 0.42], 0x38e8ff, 0.22, {
    group: WOW_PLAYER_GROUPS.PC_TOWER,
    additive: 1,
  })
  // Mechanical keyboard RGB halo
  s.glow([KEYBOARD_POS[0], KEYBOARD_POS[1] + 0.08, KEYBOARD_POS[2]], [0.58, 0.18, 0.28], 0x48f2ff, 0.18, {
    group: WOW_PLAYER_GROUPS.KEYBOARD,
    additive: 1,
  })
  // 2 RGB LED side lamps glow halos
  SIDE_LIGHT_POSITIONS.forEach((pos, idx) => {
    s.glow([pos[0], pos[1] - 0.35, pos[2]], [0.55, 0.95, 0.55], idx === 0 ? 0x24e8ff : 0xff2ed8, 0.28, {
      group: WOW_PLAYER_GROUPS.SIDE_LIGHTS,
      additive: 1,
    })
  })
  // Neon-green glow halos around energy drink cans
  for (let i = 0; i < 6; i++) {
    const c = ENERGY_CANS[i]
    const by = c.pos[1] > 0.2 ? c.pos[1] : basementFloorHeight(c.pos[0], c.pos[2])
    s.glow([c.pos[0], by + 0.14, c.pos[2]], [0.22, 0.20, 0.22], 0x44ff38, 0.14, {
      group: WOW_PLAYER_GROUPS.STATIC,
      additive: 1,
    })
  }
  // Warm golden-white sunlight bloom halos at both rear windows (modulated by uSunlight in shader!)
  for (const wp of WINDOW_POSITIONS) {
    s.glow([wp[0], wp[1], wp[2] + 0.18], [0.95, 1.05, 0.65], 0xffe9a6, 0.46, {
      group: WOW_PLAYER_GROUPS.WINDOW_GLOW,
      additive: 1,
    })
  }
}
