/**
 * Procedural 3D Gaussian-Splat clouds for the 2.5D Usvakätkö Hideout world:
 * - Mossy Nordic clearing, defensive stone roads, pine forest & glowing rune altar
 * - Core Hideout buildings (Mine, Forge, Watchtower, Vault)
 * - Mini-Satisfactory Factory machines (Generator, Extractor, Smelter, Assembler, Packager) & Conveyor Belts
 * - 3 Distinct Defense Towers (Rune Spire, Frost Obelisk, Flame Mortar)
 */
import { JACKPOT_GROUPS } from '../overlay/jackpot/jackpotSceneData'
import { KittSurface, TAU, mixColor, type KittDioramaCloud, type Vec3 } from '../overlay/kitt/kittSurface'

export type HideoutBuildingId = 'campfire' | 'mine' | 'forge' | 'patrol' | 'vault'
export type FactoryMachineId =
  | 'depot'
  | 'shard_belt'
  | 'main_belt'
  | 'generator'
  | 'extractor'
  | 'smelter'
  | 'assembler'
  | 'packager'
  | 'mint'
  | 'repair_hub'
  | 'repair_conduit'
export type TowerType = 'rune' | 'frost' | 'flame'
export type WorkerId = 'shard_miner' | 'ore_hauler' | 'rune_collector'
export type SectorId = 'camp' | 'quarry' | 'grove' | 'citadel'

export const HIDEOUT_LIGHTS: { position: Vec3; color: string; range: number }[] = [
  { position: [0, 2.8, 0], color: '#ffad54', range: 11.5 },       // Central Campfire / Altar warm glow
  { position: [-1.2, 2.4, 2.8], color: '#58f3dc', range: 10.5 },  // Factory & Rune Generator aurora glow
]

export const BUILDING_COORDS: Record<HideoutBuildingId, Vec3> = {
  campfire: [0, 0, 0],
  mine: [-4.4, 0, -3.4],
  forge: [4.4, 0, -3.4],
  patrol: [-4.7, 0, 2.9],
  vault: [4.7, 0, 2.9],
}

export const FACTORY_COORDS: Record<FactoryMachineId, Vec3> = {
  depot: [-3.75, 0, 2.25],
  shard_belt: [-4.22, 0, -0.35],
  main_belt: [0, 0, 3.35],
  generator: [-2.75, 0, 1.45],
  extractor: [-2.55, 0, 3.35],
  smelter: [-0.85, 0, 3.35],
  assembler: [0.85, 0, 3.35],
  packager: [2.55, 0, 3.35],
  mint: [0.85, 0, 2.05],
  repair_hub: [2.85, 0, 1.85],
  repair_conduit: [2.15, 0, 1.35],
}

/** 6 perimeter Tower Defense pads positioned directly alongside enemy lanes. */
export const TOWER_PAD_COORDS: Vec3[] = [
  [-3.35, 0, -1.55],
  [3.35, 0, -1.55],
  [-1.65, 0, -3.0],
  [1.65, 0, -3.0],
  [-3.25, 0, 0.55],
  [3.25, 0, 0.55],
]

/** 3 enemy lanes entering from the misty forest toward the central Campfire Altar. */
export const ENEMY_LANES: Vec3[][] = [
  [[-6.4, 0, -0.5], [-4.1, 0, -0.55], [-2.1, 0, -0.4], [-0.95, 0, -0.15]],
  [[0, 0, -5.4], [0, 0, -3.4], [0, 0, -1.8], [0, 0, -0.95]],
  [[6.4, 0, -0.5], [4.1, 0, -0.55], [2.1, 0, -0.4], [0.95, 0, -0.15]],
]

const RAMPS = {
  moss: [0x142622, 0x1b332c, 0x244238, 0x2d5043],
  cliff: [0x131a21, 0x1d2730, 0x2a3744],
  stone: [0x313d48, 0x43515f, 0x576778, 0x6f8194],
  road: [0x26313a, 0x34424d, 0x455664],
  wood: [0x3b281c, 0x523827, 0x6b4a34],
  pine: [0x0f2520, 0x17372f, 0x204a3e],
  steel: [0x333e4c, 0x4c5b6e, 0x6c7e94, 0x95a8bf],
  belt: [0x191f28, 0x242c38, 0x2e3948],
  gold: [0x8c6318, 0xc9962c, 0xf2c85b, 0xfff0a8],
  forgeRoof: [0x4c2420, 0x6b322b, 0x8a4238],
  crystal: [0x1b8e84, 0x3be0cc, 0x8efce8],
  frost: [0x286fa8, 0x54b5f5, 0xb8ecff],
  flame: [0x9e2a14, 0xe85a1c, 0xffa638, 0xfff08a],
}

let cachedWorld: KittDioramaCloud | undefined
const cachedCoreBuildings: Partial<Record<Exclude<HideoutBuildingId, 'campfire'>, KittDioramaCloud>> = {}
const cachedBelts: Partial<Record<'shard_belt' | 'main_belt', KittDioramaCloud>> = {}
const cachedTowers: Partial<Record<TowerType, KittDioramaCloud>> = {}
const cachedMachines: Partial<Record<FactoryMachineId, KittDioramaCloud>> = {}

function addPineTree(s: KittSurface, x: number, z: number, height: number) {
  s.rod([x, 0, z], [x, height * 0.42, z], 0.13, 0x463022, { step: 0.08 })
  for (let layer = 0; layer < 3; layer++) {
    const y = height * (0.36 + layer * 0.24)
    const r = (0.72 - layer * 0.18) * (height / 2.2)
    s.oval([x, y, z], [r, 0.36, r], RAMPS.pine[layer % RAMPS.pine.length], { step: 0.12 })
  }
}

/** Main 3D Gaussian-Splat terrain, roads, forest ring, core buildings & conveyor belt rails. */
export function getHideoutWorldCloud(): KittDioramaCloud {
  if (cachedWorld) return cachedWorld
  const s = new KittSurface(4242)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  // 1. Thick rocky clearing plateau + mossy ground surface
  s.panel(
    [-6.9, 0, -5.7], [6.9, 0, -5.7], [6.9, 0, 5.1], [-6.9, 0, 5.1],
    [0, 1, 0],
    (u, v) => {
      const x = -6.9 + u * 13.8
      const z = -5.7 + v * 10.8
      const distCenter = Math.hypot(x, z)
      // Stone enemy roads (North, West, East) + central plaza
      const onNorthRoad = Math.abs(x) < 0.78 && z < 0.2 && z > -5.5
      const onSideRoad = Math.abs(z + 0.5) < 0.72 && Math.abs(x) < 6.6
      const onCenter = distCenter < 1.55
      const onFactoryPad = z > 2.4 && z < 4.2 && Math.abs(x) < 3.6
      if (onCenter) return mixColor(0x2d3b46, 0x466368, 0.45)
      if (onFactoryPad) return mixColor(0x222c36, 0x33414f, (Math.sin(x * 3) + 1) * 0.35)
      if (onNorthRoad || onSideRoad) return mixColor(0x283540, 0x3d4f5e, 0.4)
      const edge = Math.min(1, distCenter / 7.5)
      return mixColor(0x1f3d34, 0x11221e, edge)
    },
    { step: 0.19, radiusMul: 1.05 },
  )

  // Floating island rocky cliff rim along the front & sides (gives real 3D diorama thickness!)
  s.block([0, -0.45, 5.15], [13.9, 0.9, 0.35], RAMPS.cliff, { step: 0.22 })
  s.block([-6.95, -0.45, -0.3], [0.35, 0.9, 10.9], RAMPS.cliff, { step: 0.22 })
  s.block([6.95, -0.45, -0.3], [0.35, 0.9, 10.9], RAMPS.cliff, { step: 0.22 })

  // 2. Central Fortress Foundation Pad (empty stone plot with beacon dots until Campfire Lv.1 is built!)
  s.block([0, 0.11, 0], [1.68, 0.22, 1.68], RAMPS.stone, { step: 0.095 })
  s.block([0, 0.23, 0], [1.26, 0.05, 1.26], [0x263a44], { step: 0.09 })
  s.dot([0, 0.27, 0], [0, 1, 0], 0.11, 0xffb84d, { emissive: 1.25, group: JACKPOT_GROUPS.BULBS })
  for (const [cx, cz] of [[-0.66, -0.66], [0.66, -0.66], [-0.66, 0.66], [0.66, 0.66]]) {
    s.dot([cx, 0.25, cz], [0, 1, 0], 0.06, 0xffd670, { emissive: 1.1, group: JACKPOT_GROUPS.BULBS })
  }

  // 3. Empty Stone Build-Spot Pads for the 4 Corner Houses (rendered dynamically when built Lv.1+!)
  const houseDotColor: Record<'mine' | 'forge' | 'patrol' | 'vault', number> = {
    mine: 0x52f7dc,
    forge: 0xff8c42,
    patrol: 0x7ef5dc,
    vault: 0xffd85e,
  }
  for (const bid of ['mine', 'forge', 'patrol', 'vault'] as const) {
    const [bx, , bz] = BUILDING_COORDS[bid]
    s.block([bx, 0.09, bz], [1.66, 0.18, 1.52], RAMPS.stone, { step: 0.095 })
    s.block([bx, 0.19, bz], [1.26, 0.06, 1.14], [0x243842], { step: 0.09 })
    s.dot([bx, 0.25, bz], [0, 1, 0], 0.10, houseDotColor[bid], { emissive: 1.2, group: JACKPOT_GROUPS.BULBS })
    for (const [ox, oz] of [[-0.68, -0.6], [0.68, -0.6], [-0.68, 0.6], [0.68, 0.6]]) {
      s.dot([bx + ox, 0.22, bz + oz], [0, 1, 0], 0.05, houseDotColor[bid], { emissive: 0.95, group: JACKPOT_GROUPS.BULBS })
    }
  }

  // 3b. Empty Steel/Stone Build-Spot Pads for all 7 Factory & Logistics Machines!
  const factorySpotPads: { id: FactoryMachineId; dot: number }[] = [
    { id: 'depot', dot: 0x5efce0 },
    { id: 'generator', dot: 0x62ffe4 },
    { id: 'extractor', dot: 0xffbe4a },
    { id: 'smelter', dot: 0xff8838 },
    { id: 'assembler', dot: 0x52f2ff },
    { id: 'packager', dot: 0xffe066 },
    { id: 'mint', dot: 0xffd740 },
    { id: 'repair_hub', dot: 0x45ffb8 },
  ]
  for (const spot of factorySpotPads) {
    const [fx, , fz] = FACTORY_COORDS[spot.id]
    s.block([fx, 0.08, fz], [1.12, 0.16, 1.04], RAMPS.steel, { step: 0.09 })
    s.block([fx, 0.17, fz], [0.82, 0.05, 0.76], [0x1f303a], { step: 0.085 })
    s.dot([fx, 0.22, fz], [0, 1, 0], 0.08, spot.dot, { emissive: 1.15, group: JACKPOT_GROUPS.BULBS })
  }

  // Subtle recessed ground guide dots for BOTH buildable conveyor lines (Sirpalelinjasto & Malmilinjasto)
  for (let i = 0; i <= 7; i++) {
    const u = i / 7
    const sx = -4.45 + 0.4 * u
    const sz = -2.35 + 4.1 * u
    s.dot([sx, 0.06, sz], [0, 1, 0], 0.045, 0x3ec8b8, { emissive: 0.75, group: JACKPOT_GROUPS.BULBS })
  }
  for (let bx = -2.2; bx <= 2.2; bx += 0.73) {
    s.dot([bx, 0.06, 3.35], [0, 1, 0], 0.045, 0xd8a63c, { emissive: 0.75, group: JACKPOT_GROUPS.BULBS })
  }

  // Natural raw resource outcrops near clearing edges so Gatherers physically mine & carry yellow loads back!
  // a) Raw Shard Crystal Vein behind the Sirpalekaivos plot
  {
    const [rx, rz] = [-5.35, -3.9]
    s.oval([rx, 0.42, rz], [0.68, 0.56, 0.62], RAMPS.cliff[1], { step: 0.095 })
    s.rod([rx - 0.15, 0.45, rz], [rx - 0.25, 1.12, rz], 0.09, 0xffe248, { step: 0.055, emissive: 1.3, group: JACKPOT_GROUPS.SIGN })
    s.rod([rx + 0.18, 0.4, rz + 0.12], [rx + 0.26, 0.98, rz + 0.15], 0.08, 0x56f7dc, { step: 0.055, emissive: 1.2, group: JACKPOT_GROUPS.SIGN })
  }
  // b) Golden-Amber Raw Ore Vein at front-left edge for Malminkantajat
  {
    const [ox, oz] = [-5.35, 3.85]
    s.oval([ox, 0.44, oz], [0.76, 0.56, 0.66], RAMPS.cliff[2], { step: 0.095 })
    s.oval([ox + 0.12, 0.68, oz - 0.05], [0.3, 0.26, 0.28], 0xffcf38, { step: 0.06, emissive: 1.25, group: JACKPOT_GROUPS.SIGN })
    s.glow([ox + 0.1, 0.66, oz], [0.65, 0.55, 0.65], 0xffcf38, 0.22, { group: JACKPOT_GROUPS.SIGN })
  }

  // 4. 6 Stone Tower Defense Foundation Pads (clickable in 3D!)
  for (const [tx, , tz] of TOWER_PAD_COORDS) {
    s.block([tx, 0.09, tz], [1.05, 0.18, 1.05], RAMPS.stone, { step: 0.085 })
    s.block([tx, 0.19, tz], [0.76, 0.06, 0.76], [0x263a44], { step: 0.08 })
    s.dot([tx, 0.24, tz], [0, 1, 0], 0.07, 0x62ebd0, { emissive: 1.0, group: JACKPOT_GROUPS.BULBS })
  }

  // (Conveyor belts shard_belt & main_belt are NOT pre-built — they render dynamically via getConveyorBeltCloud once built!)

  // 9. Nordic Gaussian Splat Pine Forest perimeter & mist gate arches
  const trees: [number, number, number][] = [
    [-6.1, -4.6, 2.5], [-5.4, -5.0, 2.1], [-2.7, -5.0, 2.4], [-1.7, -4.9, 2.0],
    [1.7, -4.9, 2.2], [2.8, -5.0, 2.5], [5.4, -4.9, 2.3], [6.1, -4.4, 2.0],
    [-6.2, -2.5, 2.1], [6.2, -2.5, 2.2], [-6.1, 1.4, 2.3], [6.1, 1.4, 2.2],
    [-6.0, 4.1, 1.9], [6.0, 4.1, 2.0],
  ]
  for (const [tx, tz, th] of trees) addPineTree(s, tx, tz, th)

  // Glowing forest mist portals at the 3 enemy entry gates
  for (const [gx, gz] of [[-6.35, -0.5], [0, -5.2], [6.35, -0.5]]) {
    s.oval([gx, 0.55, gz], [0.42, 0.65, 0.42], 0x7b4bff, { step: 0.09, emissive: 1.25, group: JACKPOT_GROUPS.SIGN })
    s.glow([gx, 0.65, gz], [0.85, 0.85, 0.85], 0x8f5eff, 0.25, { group: JACKPOT_GROUPS.SIGN })
  }

  cachedWorld = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN]))
  return cachedWorld
}

/** Dynamic 3D Gaussian-Splat models for the 4 buildable Core Houses (rendered ONLY when level >= 1!). */
export function getCoreBuildingCloud(id: Exclude<HideoutBuildingId, 'campfire'>): KittDioramaCloud {
  if (cachedCoreBuildings[id]) return cachedCoreBuildings[id]!
  const s = new KittSurface(id === 'mine' ? 7101 : id === 'forge' ? 7202 : id === 'patrol' ? 7303 : 7404)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  if (id === 'mine') {
    s.oval([0, 0.65, 0], [1.25, 0.95, 1.05], RAMPS.cliff[1], { step: 0.105 })
    s.block([0.1, 0.45, 0.72], [0.78, 0.82, 0.42], [0x090e14], { step: 0.08 })
    s.rod([-0.34, 0, 0.88], [-0.34, 0.9, 0.88], 0.07, 0x5c3f2a, { step: 0.05 })
    s.rod([0.52, 0, 0.88], [0.52, 0.9, 0.88], 0.07, 0x5c3f2a, { step: 0.05 })
    s.rod([-0.4, 0.92, 0.88], [0.58, 0.92, 0.88], 0.08, 0x6b4a32, { step: 0.05 })
    for (const [cx, cy, cz, h] of [[-0.5, 1.2, -0.1, 0.72], [0.15, 1.35, -0.25, 0.92], [0.62, 1.05, 0.1, 0.65]]) {
      s.rod([cx, cy - 0.2, cz], [cx * 1.15, cy + h, cz], 0.11, 0x4ef7dc, { step: 0.06, emissive: 1.25, group: JACKPOT_GROUPS.SIGN })
    }
    s.glow([0, 1.25, 0], [0.95, 0.75, 0.95], 0x4ef7dc, 0.22, { group: JACKPOT_GROUPS.SIGN })
  } else if (id === 'forge') {
    s.block([0, 0.56, 0], [1.45, 1.12, 1.25], RAMPS.stone, { step: 0.095 })
    s.block([0, 1.28, 0], [1.72, 0.26, 1.48], RAMPS.forgeRoof, { step: 0.095 })
    s.block([0, 1.52, 0], [1.15, 0.24, 1.02], RAMPS.forgeRoof, { step: 0.09 })
    s.block([0.48, 1.75, -0.3], [0.34, 0.95, 0.34], RAMPS.cliff, { step: 0.08 })
    s.block([-0.15, 0.42, 0.64], [0.55, 0.68, 0.14], RAMPS.flame, { step: 0.06, emissive: 1.35, group: JACKPOT_GROUPS.SIGN })
    s.glow([-0.15, 0.52, 0.76], [0.65, 0.55, 0.55], 0xff7c2e, 0.24, { group: JACKPOT_GROUPS.SIGN })
  } else if (id === 'patrol') {
    s.block([0, 0.95, 0], [0.92, 1.9, 0.92], RAMPS.wood, { step: 0.09 })
    s.block([0, 1.98, 0], [1.26, 0.22, 1.26], RAMPS.wood, { step: 0.085 })
    s.block([0, 2.38, 0], [1.12, 0.28, 1.12], RAMPS.stone, { step: 0.09 })
    s.oval([0, 2.2, 0], [0.22, 0.22, 0.22], 0x7ef5dc, { step: 0.055, emissive: 1.5, group: JACKPOT_GROUPS.BULBS })
    s.glow([0, 2.25, 0], [0.65, 0.65, 0.65], 0x7ef5dc, 0.22, { group: JACKPOT_GROUPS.SIGN })
  } else {
    s.block([0, 0.58, 0], [1.38, 1.16, 1.18], RAMPS.stone, { step: 0.09 })
    s.block([0, 1.18, 0], [1.46, 0.16, 1.26], RAMPS.gold, { step: 0.085 })
    s.oval([0, 1.46, 0], [0.64, 0.42, 0.56], RAMPS.gold[1], { step: 0.085 })
    s.oval([-0.12, 0.52, 0.62], [0.28, 0.28, 0.12], 0xf7cf60, { step: 0.055, emissive: 0.85, group: JACKPOT_GROUPS.SIGN })
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN]))
  cachedCoreBuildings[id] = built
  return built
}

/** Dynamic 3D Gaussian-Splat Conveyor Belts — BOTH lines are built separately by the player (Lv.1+)! */
export function getConveyorBeltCloud(kind: 'shard_belt' | 'main_belt'): KittDioramaCloud {
  if (cachedBelts[kind]) return cachedBelts[kind]!
  const s = new KittSurface(kind === 'shard_belt' ? 8401 : 8402)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  if (kind === 'main_belt') {
    const beltZ = 3.35
    s.block([0, 0.14, beltZ], [5.4, 0.16, 0.46], RAMPS.belt, { step: 0.085 })
    s.rod([-2.7, 0.24, beltZ - 0.23], [2.7, 0.24, beltZ - 0.23], 0.038, 0xe8b542, { step: 0.06 })
    s.rod([-2.7, 0.24, beltZ + 0.23], [2.7, 0.24, beltZ + 0.23], 0.038, 0xe8b542, { step: 0.06 })
    for (let bx = -2.3; bx <= 2.3; bx += 0.52) {
      s.dot([bx, 0.25, beltZ], [0, 1, 0], 0.055, 0xffc84a, { emissive: 1.15, group: JACKPOT_GROUPS.BULBS })
    }
  } else {
    // Dedicated Shard Conveyor Line running along left edge from Sirpalekaivos -> Keräysasema!
    const ax = -4.45
    const az = -2.45
    const bx = -4.05
    const bz = 1.85
    const steps = 16
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const px = ax + (bx - ax) * u
      const pz = az + (bz - az) * u
      s.block([px, 0.14, pz], [0.44, 0.16, 0.34], RAMPS.belt, { step: 0.085 })
      if (i % 2 === 0) {
        s.dot([px, 0.25, pz], [0, 1, 0], 0.055, 0x52f7ff, { emissive: 1.2, group: JACKPOT_GROUPS.BULBS })
      }
    }
    s.rod([ax - 0.22, 0.24, az], [bx - 0.22, 0.24, bz], 0.038, 0x52f7dc, { step: 0.065 })
    s.rod([ax + 0.22, 0.24, az], [bx + 0.22, 0.24, bz], 0.038, 0x52f7dc, { step: 0.065 })
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN]))
  cachedBelts[kind] = built
  return built
}

/** 3D Gaussian-Splat Defense Tower models (Rune Spire, Frost Obelisk, Flame Mortar). */
export function getHideoutTowerCloud(type: TowerType): KittDioramaCloud {
  if (cachedTowers[type]) return cachedTowers[type]!
  const s = new KittSurface(type === 'rune' ? 9101 : type === 'frost' ? 9202 : 9303)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  // Shared armored stone tower base
  s.block([0, 0.34, 0], [0.66, 0.68, 0.66], RAMPS.stone, { step: 0.06 })
  s.block([0, 0.72, 0], [0.78, 0.14, 0.78], RAMPS.steel, { step: 0.055 })

  if (type === 'rune') {
    // Arcane pillar + floating rotating cyan rune crystal in REEL_0 group!
    s.block([0, 1.05, 0], [0.42, 0.58, 0.42], RAMPS.stone, { step: 0.055 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.rod([0, 1.38, 0], [0, 2.15, 0], 0.16, 0x45f7dc, { step: 0.048, emissive: 1.45 })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      s.dot([Math.cos(a) * 0.34, 1.72, Math.sin(a) * 0.34], [0, 1, 0], 0.055, 0x9cfef0, { emissive: 1.5, group: JACKPOT_GROUPS.REEL_0 })
    }
    s.glow([0, 1.75, 0], [0.55, 0.55, 0.55], 0x45f7dc, 0.25, { group: JACKPOT_GROUPS.REEL_0 })
  } else if (type === 'frost') {
    // Jagged ice obelisk + rotating icy ring
    s.rod([0, 0.78, 0], [0, 1.75, 0], 0.24, 0x52b6f5, { step: 0.055, emissive: 0.95 })
    s.rod([-0.24, 0.78, 0.14], [-0.36, 1.38, 0.22], 0.11, 0x9fe6ff, { step: 0.05, emissive: 1.15 })
    s.rod([0.24, 0.78, -0.14], [0.36, 1.42, -0.22], 0.11, 0x9fe6ff, { step: 0.05, emissive: 1.15 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU
      s.oval([Math.cos(a) * 0.42, 1.42, Math.sin(a) * 0.42], [0.06, 0.1, 0.06], 0xc8f4ff, { step: 0.04, emissive: 1.35 })
    }
    s.glow([0, 1.45, 0], [0.65, 0.65, 0.65], 0x62ccff, 0.25, { group: JACKPOT_GROUPS.REEL_0 })
  } else {
    // Heavy bronze/iron fire mortar cauldron + blazing molten fire core
    s.block([0, 1.06, 0], [0.72, 0.56, 0.72], [0x3d2420, 0x59342c], { step: 0.058 })
    s.block([0, 1.36, 0], [0.82, 0.14, 0.82], RAMPS.gold, { step: 0.055 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 1.56, 0], [0.32, 0.34, 0.32], 0xff6e24, { step: 0.05, emissive: 1.45 })
    s.oval([0, 1.82, 0], [0.18, 0.24, 0.18], 0xffe46e, { step: 0.045, emissive: 1.65 })
    s.glow([0, 1.65, 0], [0.68, 0.62, 0.68], 0xff842b, 0.28, { group: JACKPOT_GROUPS.REEL_0 })
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN, JACKPOT_GROUPS.REEL_0]))
  cachedTowers[type] = built
  return built
}

/** 3D Gaussian-Splat Mini-Satisfactory Factory Machines. */
export function getFactoryMachineCloud(id: FactoryMachineId): KittDioramaCloud {
  if (cachedMachines[id]) return cachedMachines[id]!
  const s = new KittSurface(id.charCodeAt(0) * 137 + id.length * 31)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  // Industrial steel platform base
  s.block([0, 0.16, 0], [1.05, 0.32, 0.96], RAMPS.steel, { step: 0.068 })

  if (id === 'depot') {
    // Collector Depot hopper & glowing pickup crane
    s.block([0, 0.52, 0], [0.92, 0.68, 0.86], RAMPS.wood, { step: 0.065 })
    s.block([0, 0.94, 0], [1.04, 0.16, 0.96], RAMPS.gold, { step: 0.062 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 1.24, 0], [0.28, 0.26, 0.28], 0x66ffe4, { step: 0.052, emissive: 1.35 })
    s.glow([0, 1.24, 0], [0.58, 0.55, 0.58], 0x66ffe4, 0.24)
  } else if (id === 'repair_hub') {
    // Automated Repair House with glowing emerald-cyan workshop roof & repair beacon
    s.block([0, 0.58, 0], [1.04, 0.82, 0.94], RAMPS.stone, { step: 0.065 })
    s.block([0, 1.08, 0], [1.18, 0.22, 1.08], [0x1c594e, 0x2a8270], { step: 0.065 })
    s.block([0, 0.45, 0.49], [0.42, 0.52, 0.12], [0x3ef7c8, 0x7effdf], { step: 0.05, emissive: 1.35, group: JACKPOT_GROUPS.SIGN })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 1.46, 0], [0.24, 0.24, 0.24], 0x52ffbf, { step: 0.05, emissive: 1.6 })
    s.glow([0, 1.46, 0], [0.65, 0.65, 0.65], 0x52ffbf, 0.28)
  } else if (id === 'generator') {
    s.block([0, 0.52, 0], [0.74, 0.56, 0.74], RAMPS.steel, { step: 0.06 })
    s.rod([0, 0.75, 0], [0, 1.85, 0], 0.12, 0x7a90a8, { step: 0.055 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    for (const cy of [1.1, 1.42, 1.72]) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU
        s.dot([Math.cos(a) * 0.32, cy, Math.sin(a) * 0.32], [0, 1, 0], 0.055, 0x62ffe4, { emissive: 1.55 })
      }
    }
    s.oval([0, 1.94, 0], [0.22, 0.22, 0.22], 0x8efce8, { step: 0.05, emissive: 1.7 })
  } else if (id === 'extractor') {
    // Industrial drill frame + ore hopper
    s.block([0, 0.72, -0.22], [0.84, 0.85, 0.42], [0x3d4b59, 0x526478], { step: 0.065 })
    s.block([0, 1.18, 0], [0.92, 0.18, 0.86], RAMPS.gold, { step: 0.065 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.rod([0, 0.32, 0.14], [0, 1.08, 0.14], 0.16, 0x9fb2c8, { step: 0.052 })
    s.oval([0, 0.42, 0.14], [0.26, 0.14, 0.26], 0x52f2d8, { step: 0.05, emissive: 1.15 })
  } else if (id === 'smelter') {
    // Glowing orange smelter furnace + industrial chimney
    s.block([0, 0.68, 0], [0.86, 0.88, 0.82], [0x38282b, 0x52393c], { step: 0.065 })
    s.block([0.24, 1.38, -0.18], [0.28, 0.82, 0.28], RAMPS.steel, { step: 0.06 })
    s.block([-0.08, 0.62, 0.43], [0.46, 0.44, 0.12], RAMPS.flame, { step: 0.05, emissive: 1.5, group: JACKPOT_GROUPS.SIGN })
    s.glow([0, 0.66, 0.55], [0.55, 0.45, 0.45], 0xff822c, 0.26, { group: JACKPOT_GROUPS.SIGN })
  } else if (id === 'assembler') {
    // Precision teal runic assembler frame + rotating crystal press
    s.block([0, 0.66, -0.25], [0.92, 0.82, 0.36], RAMPS.steel, { step: 0.065 })
    s.block([0, 1.12, 0], [0.96, 0.16, 0.88], [0x2a4f5e, 0x3b6e82], { step: 0.062 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 0.72, 0.12], [0.24, 0.24, 0.24], 0x4ef7ff, { step: 0.052, emissive: 1.45 })
    s.glow([0, 0.72, 0.12], [0.55, 0.55, 0.55], 0x4ef7ff, 0.24)
  } else if (id === 'mint') {
    // Gilded Gold Mint coin-stamping press + spinning golden coin emblem
    s.block([0, 0.58, 0], [0.94, 0.72, 0.86], RAMPS.gold, { step: 0.064 })
    s.block([-0.34, 1.06, 0], [0.18, 0.42, 0.74], RAMPS.steel, { step: 0.06 })
    s.block([0.34, 1.06, 0], [0.18, 0.42, 0.74], RAMPS.steel, { step: 0.06 })
    s.block([0, 1.24, 0], [0.92, 0.16, 0.82], RAMPS.gold, { step: 0.06 })
    s.block([0, 0.54, 0.44], [0.46, 0.34, 0.1], RAMPS.flame, { step: 0.05, emissive: 1.4, group: JACKPOT_GROUPS.SIGN })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 1.56, 0], [0.28, 0.28, 0.1], 0xffe65c, { step: 0.048, emissive: 1.65 })
    s.glow([0, 1.56, 0], [0.64, 0.64, 0.52], 0xffd54a, 0.3)
  } else {
    // Packager / Export pad with gilded crate chute & chest aura
    s.block([0, 0.62, 0], [0.88, 0.76, 0.82], RAMPS.gold, { step: 0.065 })
    s.block([0, 1.06, 0], [0.96, 0.14, 0.9], [0x314a56], { step: 0.06 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 1.32, 0], [0.26, 0.2, 0.22], 0xffe26b, { step: 0.05, emissive: 1.4 })
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN, JACKPOT_GROUPS.REEL_0]))
  cachedMachines[id] = built
  return built
}

/* ============================================ HIREABLE GAUSSIAN-SPLAT WORKERS */

const cachedWorkers: Partial<Record<WorkerId, KittDioramaCloud>> = {}

export function getGathererWorkerCloud(role: WorkerId): KittDioramaCloud {
  if (cachedWorkers[role]) return cachedWorkers[role]!
  const s = new KittSurface(role === 'shard_miner' ? 6101 : role === 'ore_hauler' ? 6202 : 6303)
  s.defaultGroup = JACKPOT_GROUPS.STATIC
  const cloakRamp = role === 'shard_miner'
    ? [0x1c4a52, 0x2a6c78, 0x3e96a3]
    : role === 'ore_hauler'
      ? [0x593620, 0x7d4c2c, 0xa8683b]
      : [0x3d225c, 0x5d358a, 0x834ec2]

  // Cute hooded Nordic gatherer body & cloak
  s.oval([0, 0.24, 0], [0.22, 0.28, 0.20], cloakRamp[1], { step: 0.048 })
  s.oval([0, 0.56, 0], [0.16, 0.16, 0.16], cloakRamp[2], { step: 0.045 })
  // Empty leather backpack frame strapped on back (visible while walking empty-handed to gather!)
  s.block([0, 0.34, -0.17], [0.20, 0.22, 0.08], RAMPS.wood, { step: 0.045 })
  // Glowing eyes under hood
  s.dot([-0.05, 0.56, 0.14], [0, 0, 1], 0.032, 0xfff2a8, { emissive: 1.5, group: JACKPOT_GROUPS.BULBS })
  s.dot([0.05, 0.56, 0.14], [0, 0, 1], 0.032, 0xfff2a8, { emissive: 1.5, group: JACKPOT_GROUPS.BULBS })
  // Bright GOLDEN-YELLOW resource bundle carried on back during delivery trip (hidden when walking out empty!)
  s.defaultGroup = JACKPOT_GROUPS.REEL_0
  s.oval([0, 0.44, -0.24], [0.20, 0.23, 0.17], 0xffe248, { step: 0.042, emissive: 1.45 })
  s.oval([0.05, 0.56, -0.23], [0.11, 0.12, 0.11], 0xfff59e, { step: 0.038, emissive: 1.65 })
  s.glow([0, 0.46, -0.25], [0.42, 0.42, 0.42], 0xffd230, 0.30)

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.REEL_0]))
  cachedWorkers[role] = built
  return built
}

/* ========================================== EXPANSION SQUARES (NELIÖT 2, 3, 4) */

export const SECTOR_LIGHTS: Record<SectorId, { position: Vec3; color: string; range: number }[]> = {
  camp: HIDEOUT_LIGHTS,
  quarry: [
    { position: [0, 2.8, 0], color: '#ff9d42', range: 11.5 },
    { position: [-2.8, 2.4, -1.6], color: '#58f3dc', range: 10.5 },
  ],
  grove: [
    { position: [0, 3.0, 0], color: '#74ffba', range: 12.0 },
    { position: [2.5, 2.4, -1.5], color: '#9c7cff', range: 10.5 },
  ],
  citadel: [
    { position: [0, 3.2, 0], color: '#ffd562', range: 12.5 },
    { position: [-2.6, 2.6, 2.2], color: '#58f5ff', range: 11.0 },
  ],
}

export const SECTOR_BUILDING_SLOTS: Record<Exclude<SectorId, 'camp'>, { id: string; pos: Vec3 }[]> = {
  quarry: [
    { id: 'quarry_belt', pos: [0, 0, 2.8] },
    { id: 'crystal_drill', pos: [-3.2, 0, -2.0] },
    { id: 'deep_mine', pos: [3.2, 0, -2.0] },
    { id: 'hydro_turbine', pos: [-3.2, 0, 1.8] },
  ],
  grove: [
    { id: 'grove_belt', pos: [0, 0, 2.8] },
    { id: 'rune_tree', pos: [-3.2, 0, -2.0] },
    { id: 'owl_shrine', pos: [3.2, 0, -2.0] },
    { id: 'grove_ward', pos: [-3.2, 0, 1.8] },
  ],
  citadel: [
    { id: 'citadel_belt', pos: [0, 0, 2.8] },
    { id: 'mega_refinery', pos: [-3.2, 0, -2.0] },
    { id: 'grand_treasury', pos: [3.2, 0, -2.0] },
    { id: 'shard_reactor', pos: [-3.2, 0, 1.8] },
  ],
}

const cachedSectorWorlds: Partial<Record<Exclude<SectorId, 'camp'>, KittDioramaCloud>> = {}
const cachedSectorBuildings: Record<string, KittDioramaCloud> = {}

export function getSectorWorldCloud(sectorId: Exclude<SectorId, 'camp'>): KittDioramaCloud {
  if (cachedSectorWorlds[sectorId]) return cachedSectorWorlds[sectorId]!
  const s = new KittSurface(sectorId === 'quarry' ? 5101 : sectorId === 'grove' ? 5202 : 5303)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  // Biome plateau floor
  s.panel(
    [-6.6, 0, -5.2], [6.6, 0, -5.2], [6.6, 0, 5.0], [-6.6, 0, 5.0],
    [0, 1, 0],
    (u, v) => {
      const x = -6.6 + u * 13.2
      const z = -5.2 + v * 10.2
      const r = Math.hypot(x, z)
      if (sectorId === 'quarry') {
        if (Math.abs(z) < 0.65) return mixColor(0x234c5e, 0x3ef0d8, 0.45) // Crystal canyon stream
        if (Math.abs(x) < 0.72) return mixColor(0x3a322d, 0x574a42, 0.5)  // Minecart track bed
        return mixColor(0x3b2c25, 0x211b19, Math.min(1, r / 7.5))
      }
      if (sectorId === 'grove') {
        if (r < 1.8) return mixColor(0x1f6e62, 0x62ffd2, 0.5) // Bioluminescent aurora pond
        return mixColor(0x153b2e, 0x0b1f1c, Math.min(1, r / 7.2))
      }
      // Citadel: obsidian stone & gilded rune floor
      if (r < 1.7 || Math.abs(x) < 0.55 || Math.abs(z) < 0.55) return mixColor(0x30293d, 0xd4a43b, r < 1.3 ? 0.45 : 0.2)
      return mixColor(0x1b1826, 0x0f0d17, Math.min(1, r / 7.5))
    },
    { step: 0.20, radiusMul: 1.05 },
  )

  // Floating square island cliff edges
  const cliffRamp = sectorId === 'quarry' ? [0x2a1f1c, 0x3e2d28] : sectorId === 'grove' ? [0x102420, 0x1a3830] : [0x14111f, 0x252038]
  s.block([0, -0.45, 5.05], [13.3, 0.9, 0.35], cliffRamp, { step: 0.22 })
  s.block([-6.65, -0.45, -0.1], [0.35, 0.9, 10.3], cliffRamp, { step: 0.22 })
  s.block([6.65, -0.45, -0.1], [0.35, 0.9, 10.3], cliffRamp, { step: 0.22 })

  // Central landmark per square
  if (sectorId === 'quarry') {
    s.block([0, 0.35, 0], [1.6, 0.7, 1.4], RAMPS.stone, { step: 0.09 })
    s.rod([-5.8, 0.14, 0], [5.8, 0.14, 0], 0.06, 0x8ea2b8, { step: 0.09 })
    for (const [rx, rz] of [[-5.6, -4.1], [5.6, -4.1], [-5.6, 4.0], [5.6, 4.0], [0, -4.4]]) {
      s.oval([rx, 1.0, rz], [1.0, 1.4, 0.9], 0x45352d, { step: 0.14 })
      s.rod([rx, 1.2, rz], [rx + 0.15, 2.3, rz], 0.14, 0x4ef7dc, { step: 0.08, emissive: 1.25, group: JACKPOT_GROUPS.SIGN })
    }
  } else if (sectorId === 'grove') {
    s.oval([0, 0.22, 0], [1.45, 0.24, 1.45], 0x4ef7c8, { step: 0.11, emissive: 0.85, group: JACKPOT_GROUPS.SIGN })
    s.glow([0, 0.65, 0], [1.6, 0.8, 1.6], 0x58ffd4, 0.24, { group: JACKPOT_GROUPS.SIGN })
    for (const [tx, tz, th] of [[-5.6, -4.0, 2.8], [5.6, -4.0, 2.8], [-5.8, 0, 2.5], [5.8, 0, 2.5], [-5.4, 3.9, 2.4], [5.4, 3.9, 2.4], [0, -4.4, 3.0]] as [number, number, number][]) {
      addPineTree(s, tx, tz, th)
      s.dot([tx, th * 0.72, tz + 0.45], [0, 0, 1], 0.10, 0x8cffdf, { emissive: 1.45, group: JACKPOT_GROUPS.BULBS })
    }
  } else {
    // Citadel central gilded obelisk & obsidian battlements
    s.block([0, 0.3, 0], [1.8, 0.6, 1.8], [0x262138, 0x3b3354], { step: 0.09 })
    s.rod([0, 0.6, 0], [0, 2.4, 0], 0.24, 0xf2c652, { step: 0.075, emissive: 1.35, group: JACKPOT_GROUPS.SIGN })
    s.glow([0, 1.6, 0], [1.2, 1.2, 1.2], 0xffd562, 0.28, { group: JACKPOT_GROUPS.SIGN })
    for (const [cx, cz] of [[-5.6, -4.1], [5.6, -4.1], [-5.6, 4.0], [5.6, 4.0]]) {
      s.block([cx, 1.2, cz], [0.95, 2.4, 0.95], [0x221d33, 0x362f4d], { step: 0.11 })
      s.oval([cx, 2.55, cz], [0.32, 0.36, 0.32], 0xffb342, { step: 0.07, emissive: 1.5, group: JACKPOT_GROUPS.BULBS })
    }
  }

  // 4 buildable foundation pads in every expansion square
  for (const slot of SECTOR_BUILDING_SLOTS[sectorId]) {
    const [px, , pz] = slot.pos
    s.block([px, 0.12, pz], [1.65, 0.24, 1.65], RAMPS.stone, { step: 0.095 })
    s.dot([px, 0.27, pz], [0, 1, 0], 0.11, sectorId === 'citadel' ? 0xffd662 : 0x5ef5dc, { emissive: 1.25, group: JACKPOT_GROUPS.BULBS })
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN]))
  cachedSectorWorlds[sectorId] = built
  return built
}

export function getSectorBuildingCloud(buildingId: string): KittDioramaCloud {
  if (cachedSectorBuildings[buildingId]) return cachedSectorBuildings[buildingId]
  let hash = 700
  for (let i = 0; i < buildingId.length; i++) hash = hash * 31 + buildingId.charCodeAt(i)
  const s = new KittSurface(hash)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  // Base plinth
  s.block([0, 0.22, 0], [1.32, 0.44, 1.32], RAMPS.stone, { step: 0.072 })

  const isPower = buildingId === 'hydro_turbine' || buildingId === 'shard_reactor'
  const isGold = buildingId === 'grand_treasury' || buildingId === 'star_beacon' || buildingId === 'owl_shrine'
  const isNature = buildingId === 'rune_tree' || buildingId === 'herb_garden' || buildingId === 'grove_ward'

  if (isNature) {
    s.rod([0, 0.4, 0], [0, 1.45, 0], 0.22, 0x543928, { step: 0.065 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 1.75, 0], [0.76, 0.62, 0.76], buildingId === 'rune_tree' ? 0x45f2c4 : 0x32b86d, { step: 0.075, emissive: 0.95 })
    s.glow([0, 1.75, 0], [1.1, 0.9, 1.1], 0x6cffd8, 0.26)
  } else if (isPower) {
    s.block([0, 0.78, 0], [0.92, 0.86, 0.92], RAMPS.steel, { step: 0.07 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.rod([0, 1.15, 0], [0, 2.45, 0], 0.22, 0x52f7ff, { step: 0.06, emissive: 1.55 })
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU
      s.oval([Math.cos(a) * 0.54, 1.85, Math.sin(a) * 0.54], [0.09, 0.09, 0.09], 0x8efeff, { step: 0.045, emissive: 1.5 })
    }
    s.glow([0, 1.9, 0], [1.0, 1.0, 1.0], 0x52f7ff, 0.3)
  } else if (isGold) {
    s.block([0, 0.85, 0], [1.12, 0.96, 1.12], RAMPS.gold, { step: 0.075 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 1.65, 0], [0.46, 0.46, 0.46], 0xffe478, { step: 0.062, emissive: 1.45 })
    s.glow([0, 1.65, 0], [0.95, 0.95, 0.95], 0xffd55c, 0.28)
  } else {
    // Heavy industrial drill / deep mine / tram / mega refinery
    s.block([0, 0.84, 0], [1.08, 0.92, 1.02], RAMPS.steel, { step: 0.072 })
    s.block([0, 1.38, 0], [1.18, 0.22, 1.12], RAMPS.gold, { step: 0.07 })
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.rod([0, 0.72, 0], [0, 2.15, 0], 0.18, buildingId === 'mega_refinery' ? 0xff9b3d : 0x56f7dc, { step: 0.06, emissive: 1.35 })
    s.glow([0, 1.72, 0], [0.85, 0.85, 0.85], buildingId === 'mega_refinery' ? 0xff9b3d : 0x56f7dc, 0.25)
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN, JACKPOT_GROUPS.REEL_0]))
  cachedSectorBuildings[buildingId] = built
  return built
}

/* =========================== EVOLVING CAMPFIRE -> CASTLE / FORTRESS (LV. 1..5) */

const cachedFortress: Partial<Record<number, KittDioramaCloud>> = {}

export function getCampfireFortressCloud(level: number): KittDioramaCloud {
  const lvl = Math.max(1, Math.min(5, Math.floor(level) || 1))
  if (cachedFortress[lvl]) return cachedFortress[lvl]!
  const s = new KittSurface(8000 + lvl * 97)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  if (lvl === 1) {
    // Lv.1: Warm glowing Campfire + 4 carved rune stones
    s.block([0, 0.22, 0], [1.22, 0.28, 1.22], RAMPS.stone, { step: 0.075 })
    for (const [ox, oz] of [[-0.68, -0.68], [0.68, -0.68], [-0.68, 0.68], [0.68, 0.68]]) {
      s.block([ox, 0.48, oz], [0.2, 0.85, 0.2], RAMPS.stone, { step: 0.065 })
      s.dot([ox, 0.94, oz], [0, 1, 0], 0.08, 0x6efce4, { emissive: 1.4, group: JACKPOT_GROUPS.BULBS })
    }
    s.defaultGroup = JACKPOT_GROUPS.SIGN
    s.oval([0, 0.62, 0], [0.34, 0.42, 0.34], 0xff7b24, { step: 0.055, emissive: 1.35 })
    s.oval([0, 0.88, 0], [0.2, 0.3, 0.2], 0xffe47a, { step: 0.05, emissive: 1.65 })
    s.glow([0, 0.78, 0], [0.9, 0.85, 0.9], 0xff9a3c, 0.28)
  } else if (lvl === 2) {
    // Lv.2: Stone Watch-Keep base rising around the eternal flame
    s.block([0, 0.45, 0], [1.48, 0.9, 1.48], RAMPS.stone, { step: 0.078 })
    for (const [ox, oz] of [[-0.72, -0.72], [0.72, -0.72], [-0.72, 0.72], [0.72, 0.72]]) {
      s.block([ox, 0.78, oz], [0.32, 1.5, 0.32], RAMPS.stone, { step: 0.07 })
      s.dot([ox, 1.58, oz], [0, 1, 0], 0.09, 0x76ffea, { emissive: 1.45, group: JACKPOT_GROUPS.BULBS })
    }
    s.defaultGroup = JACKPOT_GROUPS.SIGN
    s.oval([0, 1.15, 0], [0.38, 0.48, 0.38], 0xff8c2b, { step: 0.058, emissive: 1.45 })
    s.oval([0, 1.45, 0], [0.24, 0.34, 0.24], 0xfff094, { step: 0.052, emissive: 1.7 })
  } else if (lvl === 3) {
    // Lv.3: Fortified Keep with crenellated battlements & twin banner spires
    s.block([0, 0.56, 0], [1.68, 1.12, 1.68], RAMPS.stone, { step: 0.082 })
    s.block([0, 1.25, 0], [1.22, 0.65, 1.22], RAMPS.steel, { step: 0.075 })
    for (const [ox, oz] of [[-0.82, -0.82], [0.82, -0.82], [-0.82, 0.82], [0.82, 0.82]]) {
      s.block([ox, 0.98, oz], [0.38, 1.9, 0.38], RAMPS.stone, { step: 0.075 })
      s.block([ox, 1.98, oz], [0.46, 0.16, 0.46], RAMPS.gold, { step: 0.065 })
    }
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 1.88, 0], [0.42, 0.52, 0.42], 0xff9a38, { step: 0.06, emissive: 1.5 })
    s.glow([0, 1.88, 0], [1.1, 1.0, 1.1], 0xffb84d, 0.3)
  } else {
    // Lv.4 & Lv.5: Grand Gilded Pirstale Castle Citadel with aurora crown!
    const hBonus = lvl === 5 ? 0.55 : 0
    s.block([0, 0.65, 0], [1.85, 1.3, 1.85], RAMPS.stone, { step: 0.085 })
    s.block([0, 1.38 + hBonus * 0.3, 0], [1.4, 0.9 + hBonus * 0.6, 1.4], RAMPS.gold, { step: 0.08 })
    s.block([0, 2.0 + hBonus * 0.65, 0], [0.95, 0.65 + hBonus * 0.4, 0.95], RAMPS.steel, { step: 0.075 })
    for (const [ox, oz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
      s.block([ox, 1.15 + hBonus * 0.3, oz], [0.42, 2.25 + hBonus * 0.6, 0.42], RAMPS.stone, { step: 0.078 })
      s.block([ox, 2.32 + hBonus * 0.6, oz], [0.5, 0.2, 0.5], RAMPS.gold, { step: 0.068 })
      s.oval([ox, 2.6 + hBonus * 0.6, oz], [0.16, 0.22, 0.16], 0x6efce4, { step: 0.05, emissive: 1.55, group: JACKPOT_GROUPS.BULBS })
    }
    s.defaultGroup = JACKPOT_GROUPS.REEL_0
    s.oval([0, 2.62 + hBonus, 0], [0.46, 0.56, 0.46], lvl === 5 ? 0x72ffe6 : 0xffcf54, { step: 0.06, emissive: 1.65 })
    s.glow([0, 2.62 + hBonus, 0], [1.35, 1.25, 1.35], lvl === 5 ? 0x72ffe6 : 0xffcf54, 0.34)
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN, JACKPOT_GROUPS.REEL_0]))
  cachedFortress[lvl] = built
  return built
}
