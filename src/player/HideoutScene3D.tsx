import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { FileLoader, MathUtils, Matrix4, Quaternion, Vector3, type Group, type Mesh } from 'three'
import { assembleCard, type Draft, type HideoutState } from '../cards/card'
import { freshCondition, starterDraft } from '../cards/equipment.mjs'
import type { PatchFxSpec } from '../cards/skillEffects'
import { broodModel, rigSampler, type Breed } from '../dungeon/brood'
import { ArenaArtLayer } from '../overlay/ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../overlay/devRenderSettings'
import { GaussianActor } from '../overlay/GaussianActor'
import type { ActorSlot } from '../overlay/InkActors'
import { createJackpotCloudObjects } from '../overlay/jackpot/jackpotSplatMaterial'
import { JACKPOT_GROUPS } from '../overlay/jackpot/jackpotSceneData'
import type { KittDioramaCloud } from '../overlay/kitt/kittSurface'
import { PlayerGaussian } from '../overlay/PlayerGaussian'
import type { PlayerPlayback } from '../overlay/PlayerWeapon'
import { raidSplatUrl } from '../overlay/playerWeaponParts'
import { SplatFxList } from '../overlay/SplatFx'
import {
  fortressMaxHp,
  heroExpeditionPower,
  powerGridStats,
  SECTOR_DEFS,
  SECTOR_IDS,
  TOWER_DEFS,
  WAVE_CLAIM_COOLDOWN_MS,
} from './hideout.mjs'
import {
  BUILDING_COORDS,
  ENEMY_LANES,
  FACTORY_COORDS,
  getCampfireFortressCloud,
  getConveyorBeltCloud,
  getCoreBuildingCloud,
  getFactoryMachineCloud,
  getGathererWorkerCloud,
  getHideoutTowerCloud,
  getHideoutWorldCloud,
  getSectorBuildingCloud,
  getSectorWorldCloud,
  HIDEOUT_LIGHTS,
  SECTOR_BUILDING_SLOTS,
  SECTOR_LIGHTS,
  TOWER_PAD_COORDS,
  type FactoryMachineId,
  type HideoutBuildingId,
  type SectorId,
  type TowerType,
  type WorkerId,
} from './hideoutSplatData'

export type HideoutSelection =
  | { kind: 'building'; id: HideoutBuildingId }
  | { kind: 'factory'; id: FactoryMachineId }
  | { kind: 'tower'; padIndex: number }
  | { kind: 'sector_building'; sectorId: Exclude<SectorId, 'camp'>; id: string }

type HeroEntry = {
  hero: { id: string; name: string; tier: number }
  draft: Draft
  condition: typeof freshCondition
}

type Props = {
  hideout: HideoutState
  heroes: HeroEntry[]
  activeHeroId?: string | null
  activeSector: SectorId
  onSelectSector: (sector: SectorId) => void
  selection: HideoutSelection
  onSelect: (sel: HideoutSelection, anchor?: { x: number; y: number }) => void
  onDismissPopover?: () => void
  popover?: ReactNode
  onClaimWave: () => Promise<void> | void
  onAutoRepairPulse?: (shards: number) => void
  onTowerHpSnapshot?: (hp: number[]) => void
  manualRepairPad?: { padIndex: number; seq: number } | null
  waveBusy?: boolean
  now: number
}

type EnemySlot = {
  active: boolean
  breed: Exclude<Breed, 'boss'>
  elite: boolean
  lane: number
  waypoint: number
  x: number
  z: number
  yaw: number
  hp: number
  maxHp: number
  slowUntil: number
  hitAt: number
  phase: number
  fold: number
  age: number
}

type LiveFxEntry = {
  spec: PatchFxSpec
  expiresAt: number
}

type SimState = {
  enemies: EnemySlot[]
  fxQueue: LiveFxEntry[]
  fxSeq: number
  fxDirty: boolean
  towerCooldowns: number[]
  towerHp: number[]
  coreHp: number
  coreMaxHp: number
  autoRepairTimer: number
  heroCooldown: number
  spawnTimer: number
  kills: number
  heroAttackAt: number
  heroAim: [number, number, number]
  heroYaw: number
}

const MAX_HIDEOUT_FX = 18

function pushHideoutFx(sim: SimState, spec: Omit<PatchFxSpec, 'id' | 'seed'>, ttlMs = 700, usePlayerAtlas = false) {
  const seq = ++sim.fxSeq
  const id = usePlayerAtlas ? `fx-hd-${seq}` : `hd-splat-${seq}`
  sim.fxQueue.push({
    spec: { ...spec, id, seed: (seq * 7919) & 0xffff },
    expiresAt: performance.now() + ttlMs,
  })
  if (sim.fxQueue.length > MAX_HIDEOUT_FX) sim.fxQueue.splice(0, sim.fxQueue.length - MAX_HIDEOUT_FX)
  sim.fxDirty = true
}

function elementToSpell(elementLabel?: string): { effect: string; palette: PatchFxSpec['palette'] } {
  const key = (elementLabel ?? '').toLowerCase()
  if (key.includes('tuli') || key.includes('fire')) return { effect: 'fire/fireball', palette: 'fire' }
  if (key.includes('jää') || key.includes('jaa') || key.includes('ice')) return { effect: 'ice/ice-lance', palette: 'ice' }
  if (key.includes('vesi') || key.includes('water')) return { effect: 'water/splash', palette: 'water' }
  if (key.includes('salama') || key.includes('sähkö') || key.includes('lightning')) return { effect: 'lightning/ball-lightning', palette: 'lightning' }
  if (key.includes('varjo') || key.includes('shadow')) return { effect: 'shadow/eclipse', palette: 'shadow' }
  if (key.includes('luonto') || key.includes('myrkky') || key.includes('nature')) return { effect: 'nature/thorn-bolt', palette: 'poison' }
  if (key.includes('valo') || key.includes('holy')) return { effect: 'holy/light-beam', palette: 'gold' }
  return { effect: 'arcane/arcane-orb', palette: 'arcane' }
}

const ENEMY_BREEDS: Exclude<Breed, 'boss'>[] = ['swarm', 'mite', 'bat', 'swarm', 'mite', 'bat', 'swarm', 'mite', 'bat']
const CORE_HOUSE_IDS: Exclude<HideoutBuildingId, 'campfire'>[] = ['mine', 'forge', 'patrol', 'vault']
const VISUAL_FACTORY_IDS: FactoryMachineId[] = ['depot', 'generator', 'extractor', 'smelter', 'assembler', 'packager', 'mint', 'repair_hub']
const TMP_LIGHT = new Vector3()
const TMP_MAT = new Matrix4()
const HIDDEN_CARGO_MAT = new Matrix4().makeScale(0, 0, 0).setPosition(0, -10, 0)
const UP_VEC = new Vector3(0, 1, 0)

class SplatErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? (this.props.fallback ?? null) : this.props.children }
}

function applyHideoutSplatLook(
  objs: ReturnType<typeof createJackpotCloudObjects>,
  time: number,
  signLevel = 1.15,
  lights = HIDEOUT_LIGHTS,
) {
  const cfg = getDevRenderSettings()
  const azimuth = cfg.lightAzimuth * Math.PI / 180
  const elevation = cfg.lightElevation * Math.PI / 180
  const spread = Math.cos(elevation)
  TMP_LIGHT.set(spread * Math.sin(azimuth), Math.max(0.35, Math.sin(elevation)), spread * Math.cos(azimuth)).normalize()
  const shapeIdx = SHAPE_INDEX.square
  for (const part of [objs.table, objs.boss]) {
    const u = part.mat.uniforms
    u.uShapeMode.value = shapeIdx
    u.uTime.value = time
    u.uSideLight.value = 1
    u.uKeyDir.value.copy(TMP_LIGHT)
    u.uLightLevels.value.set(1.22, 1.12, 1.05)
    const localSlots = u.uLocalPos.value.length
    const ranges: number[] = []
    for (let i = 0; i < localSlots; i++) {
      const light = lights[i] ?? lights[0]
      u.uLocalPos.value[i].set(...light.position)
      u.uLocalColor.value[i].set(light.color).multiplyScalar(1.15)
      ranges.push(light.range)
    }
    u.uLocalRange.value = ranges
    u.uBulbOn.value = 1
    u.uBulbChase.value = 5
    u.uBulbRainbow.value = 0
    u.uSignLevel.value = signLevel
    u.uWin.value = 0
    u.uSad.value = 0
    u.uHitFlash.value = 0
    u.uReelGlow.value = 0
    u.uPulsePower.value = 0
  }
  const soft = objs.soft.mat.uniforms
  soft.uTime.value = time
  soft.uSideLight.value = 1
  soft.uBulbOn.value = 1
  soft.uSignLevel.value = signLevel
  soft.uSad.value = 0
}

function StaticSplatWorld({ sector }: { sector: SectorId }) {
  const cloud = useMemo(
    () => (sector === 'camp' ? getHideoutWorldCloud() : getSectorWorldCloud(sector)),
    [sector],
  )
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  const lights = SECTOR_LIGHTS[sector]
  useFrame(({ clock }) => {
    applyHideoutSplatLook(objs, clock.getElapsedTime(), 1.2, lights)
  })
  return (
    <group>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

/** Evolving Central Campfire -> Stone Keep -> Gilded Fortress Castle (Lv.1..5, hidden at Lv.0)! */
function SplatCampfireFortress({ level, damaged }: { level: number; damaged: boolean }) {
  const safeLvl = Math.max(1, level)
  const cloud = useMemo(() => getCampfireFortressCloud(safeLvl), [safeLvl])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    applyHideoutSplatLook(objs, t, damaged ? 0.55 : 1.3, HIDEOUT_LIGHTS)
    if (level >= 3) {
      TMP_MAT.makeRotationY(t * 0.9)
      objs.boss.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
      objs.soft.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
    }
  })
  if (level <= 0) return null
  return (
    <group position={[0, 0.08, 0]}>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

/** Dynamic 3D Gaussian-Splat Core House (Mine, Forge, Patrol, Vault) — renders ONLY when built (Lv.1+)! */
function SplatCoreBuilding({ id, level }: { id: Exclude<HideoutBuildingId, 'campfire'>; level: number }) {
  const cloud = useMemo(() => getCoreBuildingCloud(id), [id])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  useFrame(({ clock }) => {
    applyHideoutSplatLook(objs, clock.getElapsedTime(), 1.25, HIDEOUT_LIGHTS)
  })
  if (level <= 0) return null
  const [x, y, z] = BUILDING_COORDS[id]
  const scale = 0.92 + (level - 1) * 0.05
  return (
    <group position={[x, y, z]} scale={[scale, scale, scale]}>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

/** Dynamic 3D Gaussian-Splat Conveyor Belt (shard_belt or main_belt) — renders ONLY when built (Lv.1+)! */
function SplatConveyorBelt({ kind, level, efficiency }: { kind: 'shard_belt' | 'main_belt'; level: number; efficiency: number }) {
  const cloud = useMemo(() => getConveyorBeltCloud(kind), [kind])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  useFrame(({ clock }) => {
    applyHideoutSplatLook(objs, clock.getElapsedTime(), 1.15 * efficiency, HIDEOUT_LIGHTS)
  })
  if (level <= 0) return null
  return (
    <group>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

function SplatDefenseTower({
  type,
  level,
  position,
  powered,
  padIndex,
  simRef,
}: {
  type: TowerType
  level: number
  position: [number, number, number]
  powered: boolean
  padIndex: number
  simRef: React.RefObject<SimState>
}) {
  const cloud = useMemo<KittDioramaCloud>(() => getHideoutTowerCloud(type), [type])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const hp = simRef.current.towerHp[padIndex] ?? 100
    const broken = hp <= 0
    applyHideoutSplatLook(objs, t, broken ? 0.25 : powered ? 1.25 : 0.45)
    const speed = broken ? 0 : powered ? (type === 'rune' ? 1.6 : type === 'frost' ? 1.1 : 0.9) : 0.2
    TMP_MAT.makeRotationY(t * speed)
    objs.boss.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
    objs.table.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
    objs.soft.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
  })

  const scale = 0.88 + (level - 1) * 0.14
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

function SplatFactoryMachine({
  id,
  level,
  position,
  efficiency,
}: {
  id: FactoryMachineId
  level: number
  position: [number, number, number]
  efficiency: number
}) {
  const cloud = useMemo<KittDioramaCloud>(() => getFactoryMachineCloud(id), [id])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    applyHideoutSplatLook(objs, t, level > 0 ? 1.2 * efficiency : 0.35)
    if (level > 0) {
      const speed = (1.2 + level * 0.35) * efficiency
      TMP_MAT.makeRotationY(t * speed)
      if (id === 'extractor') {
        TMP_MAT.makeTranslation(0, Math.sin(t * 7 * efficiency) * 0.09, 0)
      }
      objs.boss.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
      objs.table.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
      objs.soft.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
    }
  })

  if (level <= 0) return null
  const scale = 0.86 + (level - 1) * 0.06
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

function SplatSectorBuilding({
  buildingId,
  level,
  position,
  sector,
  efficiency,
}: {
  buildingId: string
  level: number
  position: [number, number, number]
  sector: SectorId
  efficiency: number
}) {
  const cloud = useMemo(() => getSectorBuildingCloud(buildingId), [buildingId])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  const lights = SECTOR_LIGHTS[sector]

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    applyHideoutSplatLook(objs, t, 1.2 * efficiency, lights)
    TMP_MAT.makeRotationY(t * (0.9 + level * 0.25) * efficiency)
    objs.boss.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
    objs.table.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
    objs.soft.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
  })

  if (level <= 0) return null
  const scale = 0.85 + (level - 1) * 0.1
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

/**
 * Animated 3D Gaussian-Splat Gatherer:
 * 1) Walks EMPTY-BACKED from drop-off/belt -> resource vein/mine
 * 2) Pauses briefly to mine/dig
 * 3) Carries a BRIGHT YELLOW glowing bundle on their back -> delivers onto their dedicated conveyor belt / depot!
 */
function SplatGathererWorker({
  role,
  index,
  sector,
  shardBeltBuilt,
  mainBeltBuilt,
}: {
  role: WorkerId
  index: number
  sector: SectorId
  shardBeltBuilt: boolean
  mainBeltBuilt: boolean
}) {
  const groupRef = useRef<Group>(null)
  const cloud = useMemo(() => getGathererWorkerCloud(role), [role])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  const lights = SECTOR_LIGHTS[sector]

  // [dropX, dropZ, sourceX, sourceZ]: walks EMPTY from drop -> source, mines, walks FULL (yellow pack!) source -> drop!
  const route = useMemo<[number, number, number, number]>(() => {
    const jitter = ((index % 3) - 1) * 0.32
    if (role === 'shard_miner') {
      // Drop onto Sirpalelinjasto intake (if built) or carry all the way to Keräysasema / center!
      const dropX = shardBeltBuilt ? -4.35 + jitter * 0.35 : -3.55 + jitter * 0.45
      const dropZ = shardBeltBuilt ? -1.85 + jitter * 0.25 : 1.95 + jitter * 0.35
      return [dropX, dropZ, -5.05 + jitter * 0.3, -3.55 + jitter * 0.25]
    }
    if (role === 'ore_hauler') {
      // Fetches from front-left amber ore boulder -> delivers to Malmilinjasto / Malmikaivuri / Keräysasema!
      const dropX = mainBeltBuilt ? -2.65 + jitter * 0.4 : -3.45 + jitter * 0.4
      const dropZ = mainBeltBuilt ? 3.15 + jitter * 0.2 : 2.35 + jitter * 0.25
      return [dropX, dropZ, -5.0 + jitter * 0.25, 3.65 + jitter * 0.25]
    }
    // Rune collector gathers from eastern clearing -> delivers to Kätköpaja / Aarrekomero!
    return [4.0 + jitter * 0.3, -2.5 + jitter * 0.3, 1.45 + jitter * 0.5, -0.55 + jitter * 0.5]
  }, [role, index, shardBeltBuilt, mainBeltBuilt])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    applyHideoutSplatLook(objs, t, 1.25, lights)
    if (!groupRef.current) return

    const speed = 0.26 + (index % 3) * 0.035
    const cycle = (t * speed + index * 0.53) % 2.45
    const [dx0, dz0, sx, sz] = route
    let x = dx0
    let z = dz0
    let faceDx = sx - dx0
    let faceDz = sz - dz0
    let carrying = false
    let mining = false

    if (cycle < 1.0) {
      // Stage 1: Heading OUT to mine/gather (EMPTY BACKPACK!)
      const u = cycle
      x = MathUtils.lerp(dx0, sx, u)
      z = MathUtils.lerp(dz0, sz, u)
      faceDx = sx - dx0
      faceDz = sz - dz0
      carrying = false
    } else if (cycle < 1.3) {
      // Stage 2: Mining / picking up resource at the vein!
      x = sx
      z = sz
      faceDx = sx - dx0
      faceDz = sz - dz0
      mining = true
      carrying = cycle > 1.18
    } else if (cycle < 2.3) {
      // Stage 3: Delivering back to belt / depot (BRIGHT YELLOW CARGO ON BACK!)
      const u = cycle - 1.3
      x = MathUtils.lerp(sx, dx0, u)
      z = MathUtils.lerp(sz, dz0, u)
      faceDx = dx0 - sx
      faceDz = dz0 - sz
      carrying = true
    } else {
      // Stage 4: Drop-off onto conveyor belt / depot!
      x = dx0
      z = dz0
      faceDx = dx0 - sx
      faceDz = dz0 - sz
      carrying = cycle < 2.36
    }

    const bob = mining
      ? Math.abs(Math.sin(t * 16 + index)) * 0.06
      : Math.abs(Math.sin(t * 9 + index)) * 0.09
    groupRef.current.position.set(x, 0.08 + bob, z)
    groupRef.current.rotation.y = Math.atan2(faceDx, faceDz)
    groupRef.current.rotation.x = mining ? Math.sin(t * 16 + index) * 0.22 : 0

    // Toggle the bright yellow backpack cargo in REEL_0!
    if (carrying) {
      TMP_MAT.makeTranslation(0, bob * 0.25, 0)
    } else {
      TMP_MAT.copy(HIDDEN_CARGO_MAT)
    }
    objs.table.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
    objs.boss.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
    objs.soft.mat.uniforms.uGroupMat.value[JACKPOT_GROUPS.REEL_0].copy(TMP_MAT)
  })

  return (
    <group ref={groupRef}>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

/**
 * Animated glowing cargo riding along BOTH separate player-built conveyor belts:
 * 1) Sirpalelinjasto (shard_belt): Sirpalekaivos -> Keräysasema (golden-yellow & cyan shard nuggets!)
 * 2) Malmilinjasto (main_belt): Keräysasema & Malmikaivuri -> Sulatto -> Kokoaja -> Pakkaamo!
 */
function BeltCargoItems({ hideout, efficiency }: { hideout: HideoutState; efficiency: number }) {
  const machines = hideout.factory.machines
  const shardRefs = useRef<(Mesh | null)[]>([])
  const depotRefs = useRef<(Mesh | null)[]>([])
  const oreRefs = useRef<(Mesh | null)[]>([])
  const ingotRefs = useRef<(Mesh | null)[]>([])
  const crystalRefs = useRef<(Mesh | null)[]>([])
  const coinRefs = useRef<(Mesh | null)[]>([])

  const shardBeltLvl = machines.shard_belt ?? 0
  const mainBeltLvl = machines.main_belt ?? 0
  const shardBeltBoost = 1 + shardBeltLvl * 0.25
  const mainBeltBoost = 1 + mainBeltLvl * 0.25

  useFrame(({ clock }) => {
    const baseT = clock.getElapsedTime() * 0.42 * efficiency
    const tShard = baseT * shardBeltBoost
    const tMain = baseT * mainBeltBoost
    const beltZ = 3.35

    // Line 1: Sirpalelinjasto (Sirpalekaivos -> Keräysasema)
    const shardActive = shardBeltLvl > 0 && ((hideout.buildings.mine ?? 0) > 0 || (hideout.workers?.shard_miner ?? 0) > 0)
    for (let i = 0; i < 4; i++) {
      const m = shardRefs.current[i]
      if (!m) continue
      m.visible = shardActive
      if (!m.visible) continue
      const p = (tShard + i * 0.25) % 1
      m.position.set(MathUtils.lerp(-4.45, -4.05, p), 0.35, MathUtils.lerp(-2.35, 1.75, p))
      m.rotation.y = tShard * 2.4 + i
    }

    // Line 2: Malmilinjasto (Depot feeder + Extractor -> Smelter -> Assembler -> Packager)
    for (let i = 0; i < 2; i++) {
      const m = depotRefs.current[i]
      if (!m) continue
      m.visible = (machines.depot ?? 0) > 0 && mainBeltLvl > 0
      if (!m.visible) continue
      const p = (tMain + i * 0.5) % 1
      m.position.set(MathUtils.lerp(-3.75, -2.55, p), 0.34, MathUtils.lerp(2.25, beltZ, p))
    }
    for (let i = 0; i < 3; i++) {
      const m = oreRefs.current[i]
      if (!m) continue
      m.visible = mainBeltLvl > 0 && (machines.extractor > 0 || (hideout.workers?.ore_hauler ?? 0) > 0)
      if (!m.visible) continue
      const p = (tMain + i / 3) % 1
      m.position.set(-2.4 + p * 1.4, 0.34, beltZ)
      m.rotation.y = tMain * 2 + i
    }
    for (let i = 0; i < 3; i++) {
      const m = ingotRefs.current[i]
      if (!m) continue
      m.visible = mainBeltLvl > 0 && machines.smelter > 0
      if (!m.visible) continue
      const p = (tMain + i / 3) % 1
      m.position.set(-0.7 + p * 1.4, 0.33, beltZ)
    }
    for (let i = 0; i < 3; i++) {
      const m = crystalRefs.current[i]
      if (!m) continue
      m.visible = mainBeltLvl > 0 && machines.assembler > 0
      if (!m.visible) continue
      const p = (tMain + i / 3) % 1
      m.position.set(1.0 + p * 1.4, 0.36 + Math.sin(tMain * 6 + i) * 0.04, beltZ)
      m.rotation.y = tMain * 3 + i
    }
    // Line 3: Kultalinjasto (Sulatto -> Rahapaja -> Linnoitus)
    const mintActive = (machines.mint ?? 0) > 0 && machines.smelter > 0
    for (let i = 0; i < 3; i++) {
      const m = coinRefs.current[i]
      if (!m) continue
      m.visible = mintActive
      if (!m.visible) continue
      const p = (tMain + i / 3) % 1
      if (p < 0.5) {
        const u = p * 2
        m.position.set(MathUtils.lerp(-0.85, 0.85, u), 0.35, MathUtils.lerp(beltZ, 2.05, u))
      } else {
        const u = (p - 0.5) * 2
        m.position.set(MathUtils.lerp(0.85, 0.15, u), 0.38, MathUtils.lerp(2.05, 0.55, u))
      }
      m.rotation.y = tMain * 4.5 + i
    }
  })

  return (
    <group>
      {/* Glowing Depot -> Main Belt connector track ONLY when both Depot & Malmilinjasto are built */}
      {(machines.depot ?? 0) > 0 && mainBeltLvl > 0 && (
        <mesh position={[-3.15, 0.2, 2.8]} rotation={[0, -0.74, 0]}>
          <boxGeometry args={[0.38, 0.09, 1.72]} />
          <meshStandardMaterial color="#253542" emissive="#d99a2b" emissiveIntensity={0.65} />
        </mesh>
      )}
      {/* Glowing Power Conduit Campfire -> Generator -> Factory ONLY when Generator is built! */}
      {(hideout.buildings.campfire ?? 0) > 0 && (machines.generator ?? 0) > 0 && (
        <group>
          <mesh position={[-1.4, 0.14, 1.15]} rotation={[0, -0.26, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 2.9, 6]} />
            <meshBasicMaterial color="#56f5dc" transparent opacity={0.72} toneMapped={false} />
          </mesh>
          <mesh position={[-2.65, 0.14, 2.4]} rotation={[Math.PI / 2, 0, -0.1]}>
            <cylinderGeometry args={[0.04, 0.04, 1.9, 6]} />
            <meshBasicMaterial color="#56f5dc" transparent opacity={0.72} toneMapped={false} />
          </mesh>
        </group>
      )}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={`shd-${i}`} ref={(el) => { shardRefs.current[i] = el }} visible={false}>
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial color="#ffe248" emissive="#ffc424" emissiveIntensity={1.25} />
        </mesh>
      ))}
      {[0, 1].map((i) => (
        <mesh key={`dep-${i}`} ref={(el) => { depotRefs.current[i] = el }} visible={false}>
          <dodecahedronGeometry args={[0.1, 0]} />
          <meshStandardMaterial color="#ffe248" emissive="#ffbe26" emissiveIntensity={1.2} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={`ore-${i}`} ref={(el) => { oreRefs.current[i] = el }} visible={false}>
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial color="#ffe248" emissive="#d99b1c" emissiveIntensity={0.95} roughness={0.45} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={`ing-${i}`} ref={(el) => { ingotRefs.current[i] = el }} visible={false}>
          <boxGeometry args={[0.18, 0.09, 0.12]} />
          <meshStandardMaterial color="#ff9d42" emissive="#d94e14" emissiveIntensity={1.1} metalness={0.5} roughness={0.3} />
        </mesh>
      ))}
      {/* Glowing Gold Conveyor Belt: Sulatto -> Rahapaja -> Linnoitus ONLY when Mint is built */}
      {(machines.mint ?? 0) > 0 && (
        <group>
          <mesh position={[0, 0.2, 2.7]} rotation={[0, -0.65, 0]}>
            <boxGeometry args={[0.32, 0.09, 2.15]} />
            <meshStandardMaterial color="#362c18" emissive="#ffd242" emissiveIntensity={0.85} metalness={0.5} />
          </mesh>
          <mesh position={[0.48, 0.2, 1.3]} rotation={[0, 0.44, 0]}>
            <boxGeometry args={[0.32, 0.09, 1.72]} />
            <meshStandardMaterial color="#362c18" emissive="#ffd242" emissiveIntensity={0.95} metalness={0.5} />
          </mesh>
        </group>
      )}
      {[0, 1, 2].map((i) => (
        <mesh key={`cry-${i}`} ref={(el) => { crystalRefs.current[i] = el }} visible={false}>
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color="#7cfaff" emissive="#2ae8ff" emissiveIntensity={1.4} roughness={0.2} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={`coin-${i}`} ref={(el) => { coinRefs.current[i] = el }} visible={false}>
          <cylinderGeometry args={[0.13, 0.13, 0.05, 12]} />
          <meshStandardMaterial color="#ffe45c" emissive="#ffbe26" emissiveIntensity={1.55} metalness={0.75} roughness={0.2} />
        </mesh>
      ))}
    </group>
  )
}

/** Glowing 3D Repair Conduits connecting the Repair House to every built Defense Tower! */
function RepairConduitLines({ hideout }: { hideout: HideoutState }) {
  const active = (hideout.factory.machines.repair_hub ?? 0) > 0 && (hideout.factory.machines.repair_conduit ?? 0) > 0
  const segments = useMemo(() => {
    if (!active) return []
    const [hx, , hz] = FACTORY_COORDS.repair_hub
    const start = new Vector3(hx, 0.58, hz)
    return TOWER_PAD_COORDS.map(([tx, , tz], idx) => {
      if (!hideout.towers[idx]) return null
      const end = new Vector3(tx, 0.58, tz)
      const mid = start.clone().add(end).multiplyScalar(0.5)
      const dir = end.clone().sub(start)
      const len = dir.length()
      const quat = new Quaternion().setFromUnitVectors(UP_VEC, dir.normalize())
      return { idx, mid, len, quat }
    }).filter((x): x is { idx: number; mid: Vector3; len: number; quat: Quaternion } => Boolean(x))
  }, [active, hideout.towers])

  if (!active || segments.length === 0) return null
  return (
    <group>
      {segments.map((seg) => (
        <mesh key={`rc-${seg.idx}`} position={seg.mid} quaternion={seg.quat}>
          <cylinderGeometry args={[0.045, 0.045, seg.len, 6]} />
          <meshBasicMaterial color="#42ffb8" transparent opacity={0.68} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/** Export Conveyor Belt carrying loot off an Expansion Square toward the Main Base! */
function SectorExportBelt({ active, color }: { active: boolean; color: string }) {
  const crates = useRef<(Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * 0.5
    for (let i = 0; i < 4; i++) {
      const m = crates.current[i]
      if (!m) continue
      m.visible = active
      if (!active) continue
      const p = (t + i * 0.25) % 1
      m.position.set(0, 0.36, MathUtils.lerp(0.5, 4.9, p))
    }
  })
  if (!active) return null
  return (
    <group>
      <mesh position={[0, 0.2, 2.7]}>
        <boxGeometry args={[0.58, 0.14, 4.4]} />
        <meshStandardMaterial color="#1f2c36" emissive={color} emissiveIntensity={0.45} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={`sc-${i}`} ref={(el) => { crates.current[i] = el }}>
          <boxGeometry args={[0.24, 0.18, 0.24]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.1} />
        </mesh>
      ))}
    </group>
  )
}

/** Articulated 3D Gaussian-Splat mini-enemy (spider / woodland mushroom / shadow bat / Elite Mini-Boss)! */
function BroodEnemyActor({ index, breed, simRef }: { index: number; breed: Exclude<Breed, 'boss'>; simRef: React.RefObject<SimState> }) {
  const root = useRef<Group>(null)
  const buffer = useLoader(FileLoader, raidSplatUrl, (loader) => loader.setResponseType('arraybuffer')) as ArrayBuffer
  const data = useMemo(() => broodModel(breed, buffer, 'forest'), [breed, buffer])
  const animate = useMemo(() => rigSampler(breed, 'forest'), [breed])

  useFrame(() => {
    const slot = simRef.current.enemies[index]
    const node = root.current
    if (!node || !slot) return
    node.visible = slot.active
    if (!slot.active) return
    const lift = breed === 'bat' ? 0.55 + Math.sin(slot.phase * 2) * 0.14 : 0.06
    node.position.set(slot.x, lift, slot.z)
    node.rotation.y = slot.yaw
    const eliteScale = slot.elite ? 1.52 : 1.0
    node.scale.setScalar(eliteScale)
  })

  return (
    <group ref={root} visible={false}>
      <GaussianActor
        name={`Hideout-${breed}-${index}`}
        data={data}
        position={[0, 0, 0]}
        scale={breed === 'swarm' ? 0.72 : breed === 'bat' ? 0.85 : 0.92}
        solidSurface
        frost={() => {
          const slot = simRef.current.enemies[index]
          return slot && slot.active && performance.now() < slot.slowUntil ? 0.85 : 0
        }}
        sample={(pose) => {
          const slot = simRef.current.enemies[index]
          if (slot && slot.active) animate(pose, slot.phase, slot.fold, 0, slot.age)
        }}
      />
    </group>
  )
}

function HideoutHeroDefender({
  draft,
  position,
  simRef,
  isPrimary,
}: {
  draft: Draft
  position: [number, number, number]
  simRef: React.RefObject<SimState>
  isPrimary: boolean
}) {
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const slot = useMemo<ActorSlot>(() => ({
    id: isPrimary ? 'hideout-hero-main' : 'hideout-hero-guard',
    draft,
    position,
    yaw: 0,
    scale: 0.92,
  }), [draft, position, isPrimary])

  const playback = useMemo<PlayerPlayback>(() => ({
    ms: 0,
    attackAt: -Infinity,
    hurtAt: -Infinity,
    danceAt: -Infinity,
    walkAge: -1,
    aim: [0, 0.7, -2],
  }), [])

  useFrame(({ clock }) => {
    const ms = clock.getElapsedTime() * 1000
    playback.ms = ms
    if (isPrimary) {
      slot.yaw = simRef.current.heroYaw
      playback.attackAt = simRef.current.heroAttackAt
      playback.aim = simRef.current.heroAim
    } else {
      slot.yaw = Math.sin(clock.getElapsedTime() * 0.45) * 0.65
    }
  })

  return <PlayerGaussian slot={slot} reducedMotion={reduced} playback={playback} />
}

function CombatFxPool({ simRef }: { simRef: React.RefObject<SimState> }) {
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const [effects, setEffects] = useState<PatchFxSpec[]>([])
  const lastSyncRef = useRef(0)

  useFrame(() => {
    const sim = simRef.current
    const now = performance.now()
    let pruned = false
    for (let i = sim.fxQueue.length - 1; i >= 0; i--) {
      if (sim.fxQueue[i].expiresAt <= now) {
        sim.fxQueue.splice(i, 1)
        pruned = true
      }
    }
    if ((sim.fxDirty || pruned) && now - lastSyncRef.current >= 45) {
      sim.fxDirty = false
      lastSyncRef.current = now
      setEffects(sim.fxQueue.map((entry) => entry.spec))
    }
  })

  if (effects.length === 0) return null
  return <SplatFxList effects={effects} reducedMotion={reduced} />
}

function HideoutCameraRig({ yaw, pitch, zoom }: { yaw: number; pitch: number; zoom: number }) {
  const { camera } = useThree()
  const target = useMemo(() => new Vector3(0, 0.5, 0.35), [])
  useFrame((_, dt) => {
    const dist = 14.5 / Math.max(0.58, Math.min(1.9, zoom))
    const p = MathUtils.degToRad(MathUtils.clamp(pitch, 24, 64))
    const y = MathUtils.degToRad(yaw)
    const ex = Math.sin(y) * Math.cos(p) * dist
    const ey = Math.sin(p) * dist
    const ez = Math.cos(y) * Math.cos(p) * dist + 0.35
    const step = 1 - Math.exp(-dt * 9)
    camera.position.x = MathUtils.lerp(camera.position.x, ex, step)
    camera.position.y = MathUtils.lerp(camera.position.y, ey, step)
    camera.position.z = MathUtils.lerp(camera.position.z, ez, step)
    camera.lookAt(target)
  })
  return null
}

/** Core simulation: Campfire-scaled waves, Elite mini-bosses, Fortress HP damage, Tower wear & Auto-Repair Conduits! */
function HideoutSimulation({
  hideout,
  heroPower,
  heroElement,
  simRef,
  onSyncHud,
  onAutoRepairPulse,
}: {
  hideout: HideoutState
  heroPower: number
  heroElement?: string
  simRef: React.RefObject<SimState>
  onSyncHud: (kills: number, coreHp: number, coreMaxHp: number, towerHp: number[]) => void
  onAutoRepairPulse?: (shards: number) => void
}) {
  const hideoutRef = useRef(hideout)
  hideoutRef.current = hideout
  const powerRef = useRef(heroPower)
  powerRef.current = heroPower
  const elemRef = useRef(heroElement)
  elemRef.current = heroElement
  const hudTimerRef = useRef(0)

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDt))
    const msNow = performance.now()
    const clockMs = clock.getElapsedTime() * 1000
    const sim = simRef.current
    const h = hideoutRef.current
    const grid = powerGridStats(h)
    const campLvl = h.buildings.campfire ?? 0
    const maxCore = fortressMaxHp(campLvl, h)
    if (sim.coreMaxHp !== maxCore) {
      const ratio = sim.coreMaxHp > 0 ? sim.coreHp / sim.coreMaxHp : 1
      sim.coreMaxHp = maxCore
      sim.coreHp = Math.min(maxCore, Math.round(maxCore * ratio))
    }

    // Campfire level scales enemy count, speed, HP, and Elite Mini-Bosses (gentle on empty Lv.0 clearing!)
    const maxConcurrent = Math.min(ENEMY_BREEDS.length, Math.max(2, 2 + campLvl * 2))
    const activeCount = sim.enemies.filter((e) => e.active).length
    sim.spawnTimer -= dt
    if (sim.spawnTimer <= 0 && activeCount < maxConcurrent) {
      const freeIdx = sim.enemies.findIndex((e) => !e.active)
      if (freeIdx >= 0) {
        const lane = Math.floor(Math.random() * ENEMY_LANES.length)
        const start = ENEMY_LANES[lane][0]
        const e = sim.enemies[freeIdx]
        const elite = campLvl >= 2 && (sim.kills > 0 && (sim.kills + freeIdx) % 7 === 0)
        const baseHp = (campLvl <= 0 ? 24 : 34 + (campLvl - 1) * 18) * (e.breed === 'swarm' ? 1.15 : e.breed === 'bat' ? 0.85 : 1.0)
        const maxHp = Math.round(baseHp * (elite ? 2.3 : 1.0))
        e.active = true
        e.elite = elite
        e.lane = lane
        e.waypoint = 1
        e.x = start[0]
        e.z = start[2]
        e.yaw = 0
        e.hp = maxHp
        e.maxHp = maxHp
        e.slowUntil = 0
        e.hitAt = 0
        e.phase = 0
        e.fold = 0
        e.age = 0
      }
      sim.spawnTimer = Math.max(0.65, 2.05 - campLvl * 0.25 + Math.random() * 0.65)
    }

    const damageEnemy = (target: EnemySlot, dmg: number, palette: PatchFxSpec['palette'], slow = false) => {
      target.hp -= dmg
      target.hitAt = msNow
      if (slow) target.slowUntil = msNow + 2500
      if (target.hp <= 0) {
        target.active = false
        sim.kills += 1
        pushHideoutFx(sim, {
          effect: target.elite ? 'explosions/plasma-explosion' : palette === 'fire' ? 'explosions/small-explosion' : 'arcane/star-nova',
          palette: target.elite ? 'gold' : palette,
          position: [target.x, 0.42, target.z],
          size: target.elite ? 'medium' : 'small',
        }, target.elite ? 950 : 620, true)
      }
    }

    // Move enemies along lanes; they wear down nearby towers & attack your Fortress Core if they reach the center!
    for (const e of sim.enemies) {
      if (!e.active) continue
      const lanePts = ENEMY_LANES[e.lane]
      const wp = lanePts[Math.min(e.waypoint, lanePts.length - 1)]
      const dx = wp[0] - e.x
      const dz = wp[2] - e.z
      const dist = Math.hypot(dx, dz)
      const slowed = msNow < e.slowUntil ? 0.55 : 1.0
      const baseSpeed = (e.breed === 'bat' ? 1.2 : e.breed === 'swarm' ? 0.92 : 0.76) * (e.elite ? 0.8 : 1.0)
      e.age += dt
      e.phase += dt * 4.5 * slowed

      // Passing enemies nibble nearby built towers (tower wear!)
      for (let pIdx = 0; pIdx < TOWER_PAD_COORDS.length; pIdx++) {
        if (!h.towers[pIdx] || sim.towerHp[pIdx] <= 0) continue
        const [tx, , tz] = TOWER_PAD_COORDS[pIdx]
        if (Math.hypot(e.x - tx, e.z - tz) < 2.25) {
          sim.towerHp[pIdx] = Math.max(0, sim.towerHp[pIdx] - dt * (e.elite ? 6.5 : 2.8))
        }
      }

      if (dist < 0.16) {
        if (e.waypoint < lanePts.length - 1) {
          e.waypoint += 1
        } else {
          // Enemy strikes the Central Campfire / Fortress Core!
          const strikeDmg = e.elite ? 22 : 8 + campLvl * 2
          sim.coreHp = Math.max(0, sim.coreHp - strikeDmg)
          pushHideoutFx(sim, {
            effect: 'explosions/small-explosion',
            palette: 'fire',
            position: [0, 0.65, 0],
            size: e.elite ? 'medium' : 'small',
          }, 750, true)
          e.active = false
        }
      } else {
        const step = baseSpeed * slowed * dt
        e.x += (dx / dist) * step
        e.z += (dz / dist) * step
        e.yaw = Math.atan2(dx, dz)
      }
    }

    // Built Defense Towers fire (only while HP > 0!) and incur slight firing wear
    const wardMul = 1 + (h.sectors?.buildings?.grove_ward ?? 0) * 0.18
    for (let padIdx = 0; padIdx < TOWER_PAD_COORDS.length; padIdx++) {
      const tower = h.towers[padIdx]
      if (!tower || (sim.towerHp[padIdx] ?? 100) <= 0) continue
      sim.towerCooldowns[padIdx] = Math.max(0, (sim.towerCooldowns[padIdx] ?? 0) - dt * grid.efficiency)
      if (sim.towerCooldowns[padIdx] > 0) continue

      const def = TOWER_DEFS[tower.type]
      const [tx, , tz] = TOWER_PAD_COORDS[padIdx]
      let target: EnemySlot | null = null
      let bestDist = def.range
      for (const e of sim.enemies) {
        if (!e.active) continue
        const d = Math.hypot(e.x - tx, e.z - tz)
        if (d < bestDist) { bestDist = d; target = e }
      }
      if (!target) continue

      const dmg = Math.round(def.baseDamage * (1 + (tower.level - 1) * 0.45) * wardMul)
      const towerFx: { effect: string; palette: PatchFxSpec['palette']; size: PatchFxSpec['size'] } =
        tower.type === 'flame'
          ? { effect: 'fire/fireball', palette: 'fire', size: 'medium' }
          : tower.type === 'frost'
            ? { effect: 'ice/ice-lance', palette: 'ice', size: 'small' }
            : { effect: 'arcane/arcane-orb', palette: 'arcane', size: 'small' }
      pushHideoutFx(sim, {
        effect: towerFx.effect,
        palette: towerFx.palette,
        from: [tx, 1.75, tz],
        to: [target.x, 0.45, target.z],
        size: towerFx.size,
        travelDuration: 0.36,
      }, 420)
      sim.towerHp[padIdx] = Math.max(0, sim.towerHp[padIdx] - 1.4)
      if (def.splash > 0) {
        pushHideoutFx(sim, {
          effect: tower.type === 'frost' ? 'ice/frost-nova' : 'explosions/small-explosion',
          palette: towerFx.palette,
          position: [target.x, 0.32, target.z],
          groundPlane: tower.type === 'frost',
          size: 'medium',
        }, 780, true)
        for (const other of sim.enemies) {
          if (!other.active) continue
          if (Math.hypot(other.x - target.x, other.z - target.z) <= def.splash) {
            damageEnemy(other, dmg, towerFx.palette, def.slow > 0)
          }
        }
      } else {
        damageEnemy(target, dmg, towerFx.palette, false)
      }
      sim.towerCooldowns[padIdx] = 1 / def.fireRate
    }

    // Automated Repair House + Repair Conduits send green repair pulses when towers < 75% HP AND player has shards!
    const conduitLvl = h.factory.machines.repair_conduit ?? 0
    const hubLvl = h.factory.machines.repair_hub ?? 0
    if (hubLvl > 0 && conduitLvl > 0 && h.shards >= 1) {
      sim.autoRepairTimer -= dt
      if (sim.autoRepairTimer <= 0) {
        let worstPad = -1
        let lowestHp = 75
        for (let i = 0; i < TOWER_PAD_COORDS.length; i++) {
          if (h.towers[i] && sim.towerHp[i] < lowestHp) {
            lowestHp = sim.towerHp[i]
            worstPad = i
          }
        }
        if (worstPad >= 0) {
          const [hx, , hz] = FACTORY_COORDS.repair_hub
          const [tx, , tz] = TOWER_PAD_COORDS[worstPad]
          const heal = Math.round((18 * conduitLvl) * (1 + hubLvl * 0.25))
          sim.towerHp[worstPad] = Math.min(100, sim.towerHp[worstPad] + heal)
          pushHideoutFx(sim, {
            effect: 'holy/light-beam',
            palette: 'heal',
            beam: true,
            from: [hx, 0.9, hz],
            to: [tx, 0.9, tz],
            size: 'small',
            travelDuration: 0.45,
          }, 500)
          pushHideoutFx(sim, {
            effect: 'holy/heal',
            palette: 'heal',
            position: [tx, 0.65, tz],
            size: 'small',
          }, 900, true)
          onAutoRepairPulse?.(1)
          sim.autoRepairTimer = 4.6
        } else {
          sim.autoRepairTimer = 1.5
        }
      }
    }

    // Player's Gaussian Splat Hero auto-attacks nearest threat!
    sim.heroCooldown = Math.max(0, sim.heroCooldown - dt)
    if (sim.heroCooldown <= 0) {
      let nearest: EnemySlot | null = null
      let bestD = 5.4
      for (const e of sim.enemies) {
        if (!e.active) continue
        const d = Math.hypot(e.x - 0.1, e.z - 0.9)
        if (d < bestD) { bestD = d; nearest = e }
      }
      if (nearest) {
        sim.heroYaw = Math.atan2(nearest.x - 0.1, nearest.z - 0.9)
        sim.heroAim = [nearest.x, 0.55, nearest.z]
        sim.heroAttackAt = clockMs
        const dmg = Math.max(12, Math.round(powerRef.current * 0.85 + h.buildings.forge * 4))
        const spell = elementToSpell(elemRef.current)
        pushHideoutFx(sim, {
          effect: spell.effect,
          palette: spell.palette,
          from: [0.15, 1.05, 1.15],
          to: [nearest.x, 0.45, nearest.z],
          size: 'small',
          travelDuration: 0.34,
        }, 420)
        damageEnemy(nearest, dmg, spell.palette, false)
        sim.heroCooldown = 1.05
      }
    }

    // Sync HUD gently 3x per second (zero per-frame React overhead!)
    hudTimerRef.current += dt
    if (hudTimerRef.current >= 0.35) {
      hudTimerRef.current = 0
      onSyncHud(sim.kills, Math.round(sim.coreHp), sim.coreMaxHp, sim.towerHp.map((v) => Math.round(v)))
    }
  })

  return null
}

function InteractivePads({
  hideout,
  selection,
  onSelect,
  onDismissPopover,
  simRef,
  towerHpSnap,
  onManualRepair,
  getAnchor,
}: {
  hideout: HideoutState
  selection: HideoutSelection
  onSelect: (sel: HideoutSelection, anchor?: { x: number; y: number }) => void
  onDismissPopover?: () => void
  simRef: React.RefObject<SimState>
  towerHpSnap: number[]
  onManualRepair: (padIndex: number) => void
  getAnchor: (clientX: number, clientY: number) => { x: number; y: number }
}) {
  return (
    <group>
      {/* 6 Tower Defense pads — click to open build/upgrade/repair menu right on the pad! */}
      {TOWER_PAD_COORDS.map(([x, , z], idx) => {
        const built = hideout.towers[idx]
        const hp = towerHpSnap[idx] ?? 100
        const damaged = Boolean(built && hp < 85)
        const broken = Boolean(built && hp <= 0)
        const selected = selection.kind === 'tower' && selection.padIndex === idx
        const ringColor = broken ? '#ff4055' : damaged ? '#ffae38' : selected ? '#ffe066' : built ? TOWER_DEFS[built.type].color : '#5ef2d8'
        const handlePadClick = (e: { stopPropagation: () => void; clientX: number; clientY: number }) => {
          e.stopPropagation()
          if (damaged) onManualRepair(idx)
          onSelect({ kind: 'tower', padIndex: idx }, getAnchor(e.clientX, e.clientY))
        }
        return (
          <group key={`pad-${idx}`} position={[x, 0.25, z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={handlePadClick}>
              <ringGeometry args={[0.42, 0.60, 16]} />
              <meshBasicMaterial color={ringColor} transparent opacity={damaged || selected ? 0.95 : built ? 0.55 : 0.42} depthWrite={false} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.55, 0]} onClick={handlePadClick}>
              <cylinderGeometry args={[0.62, 0.62, 1.35, 8]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        )
      })}

      {/* Clickable 3D Conveyor Belt 1: Sirpalelinjasto (Sirpalekaivos -> Keräysasema) */}
      <group position={[-4.25, 0.22, -0.3]} rotation={[0, -0.09, 0]}>
        {(hideout.factory.machines.shard_belt ?? 0) <= 0 && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
            <planeGeometry args={[0.52, 4.35]} />
            <meshBasicMaterial
              color={selection.kind === 'factory' && selection.id === 'shard_belt' ? '#ffe066' : '#52f7dc'}
              transparent
              opacity={selection.kind === 'factory' && selection.id === 'shard_belt' ? 0.42 : 0.22}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        )}
        <mesh
          onClick={(e) => {
            e.stopPropagation()
            onSelect({ kind: 'factory', id: 'shard_belt' }, getAnchor(e.clientX, e.clientY))
          }}
        >
          <boxGeometry args={[0.72, 0.36, 4.5]} />
          <meshBasicMaterial
            color="#ffe066"
            transparent
            opacity={selection.kind === 'factory' && selection.id === 'shard_belt' ? 0.22 : 0}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Clickable 3D Conveyor Belt 2: Malmilinjasto (Extractor -> Smelter -> Assembler -> Packager) */}
      <group position={[0, 0.22, 3.35]}>
        {(hideout.factory.machines.main_belt ?? 0) <= 0 && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
            <planeGeometry args={[5.4, 0.54]} />
            <meshBasicMaterial
              color={selection.kind === 'factory' && selection.id === 'main_belt' ? '#ffe066' : '#ffc84a'}
              transparent
              opacity={selection.kind === 'factory' && selection.id === 'main_belt' ? 0.42 : 0.22}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        )}
        <mesh
          onClick={(e) => {
            e.stopPropagation()
            onSelect({ kind: 'factory', id: 'main_belt' }, getAnchor(e.clientX, e.clientY))
          }}
        >
          <boxGeometry args={[5.6, 0.36, 0.72]} />
          <meshBasicMaterial
            color="#ffe066"
            transparent
            opacity={selection.kind === 'factory' && selection.id === 'main_belt' ? 0.22 : 0}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Factory & Logistics machine build-spot pads (clear glowing frames just like Tower pads!) */}
      {VISUAL_FACTORY_IDS.map((mid) => {
        const [x, , z] = FACTORY_COORDS[mid]
        const built = (hideout.factory.machines[mid] ?? 0) > 0
        const selected = selection.kind === 'factory' && selection.id === mid
        const handleFacClick = (e: { stopPropagation: () => void; clientX: number; clientY: number }) => {
          e.stopPropagation()
          onSelect({ kind: 'factory', id: mid }, getAnchor(e.clientX, e.clientY))
        }
        const padColor = selected
          ? '#ffe066'
          : mid === 'repair_hub'
            ? '#45ffb8'
            : mid === 'depot' || mid === 'generator'
              ? '#5ef2d8'
              : '#ffbe4a'
        return (
          <group key={`fac-${mid}`} position={[x, 0.24, z]}>
            <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} onClick={handleFacClick}>
              <ringGeometry args={[0.52, 0.72, 4]} />
              <meshBasicMaterial
                color={padColor}
                transparent
                opacity={selected ? 0.96 : built ? 0.46 : 0.68}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            {!built && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={handleFacClick}>
                <ringGeometry args={[0.16, 0.26, 12]} />
                <meshBasicMaterial color={padColor} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
              </mesh>
            )}
            <mesh position={[0, 0.55, 0]} onClick={handleFacClick}>
              <boxGeometry args={[1.18, 1.25, 1.18]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        )
      })}

      {/* 5 Core Hideout building build-spot pads (bright glowing frames when unbuilt, matching Tower Defense pads!) */}
      {(Object.entries(BUILDING_COORDS) as [HideoutBuildingId, [number, number, number]][]).map(([bid, [x, , z]]) => {
        const lvl = hideout.buildings[bid] ?? 0
        const built = lvl > 0
        const selected = selection.kind === 'building' && selection.id === bid
        const handleBldClick = (e: { stopPropagation: () => void; clientX: number; clientY: number }) => {
          e.stopPropagation()
          onSelect({ kind: 'building', id: bid }, getAnchor(e.clientX, e.clientY))
        }
        const spotColor = selected
          ? '#ffe066'
          : bid === 'campfire'
            ? '#ffb347'
            : bid === 'forge'
              ? '#ff8842'
              : bid === 'vault'
                ? '#ffd85e'
                : '#5ef2d8'
        return (
          <group key={`bld-${bid}`} position={[x, 0.25, z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={handleBldClick}>
              <ringGeometry args={[0.74, 0.98, 24]} />
              <meshBasicMaterial
                color={spotColor}
                transparent
                opacity={selected ? 0.96 : built ? 0.34 : bid === 'campfire' ? 0.88 : 0.72}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            {!built && (
              <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} onClick={handleBldClick}>
                <ringGeometry args={[0.26, 0.42, 4]} />
                <meshBasicMaterial color={spotColor} transparent opacity={0.62} depthWrite={false} toneMapped={false} />
              </mesh>
            )}
            <mesh position={[0, built ? 0.85 : 0.45, 0]} onClick={handleBldClick}>
              <cylinderGeometry args={[0.96, 0.96, built ? 1.8 : 1.0, 10]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        )
      })}

      {/* Clicking empty clearing ground zaps nearest enemy or dismisses popover */}
      <mesh
        position={[0, 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e) => {
          onDismissPopover?.()
          const pt = e.point
          const sim = simRef.current
          let hit: EnemySlot | null = null
          let best = 1.75
          for (const en of sim.enemies) {
            if (!en.active) continue
            const d = Math.hypot(en.x - pt.x, en.z - pt.z)
            if (d < best) { best = d; hit = en }
          }
          if (hit) {
            hit.hp -= 22
            pushHideoutFx(sim, {
              effect: 'impacts/crit-hit',
              palette: 'gold',
              position: [hit.x, 0.45, hit.z],
              size: 'small',
            }, 520, true)
            if (hit.hp <= 0) {
              hit.active = false
              sim.kills += 1
            }
          }
        }}
      >
        <planeGeometry args={[14, 11.5]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

export function HideoutScene3D({
  hideout,
  heroes,
  activeHeroId,
  activeSector,
  onSelectSector,
  selection,
  onSelect,
  onDismissPopover,
  popover,
  onClaimWave,
  onAutoRepairPulse,
  onTowerHpSnapshot,
  manualRepairPad,
  waveBusy,
  now,
}: Props) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [kills, setKills] = useState(0)
  const [coreHp, setCoreHp] = useState(() => fortressMaxHp(hideout.buildings.campfire, hideout))
  const [coreMaxHp, setCoreMaxHp] = useState(() => fortressMaxHp(hideout.buildings.campfire, hideout))
  const [towerHpSnap, setTowerHpSnap] = useState<number[]>(() => TOWER_PAD_COORDS.map(() => 100))
  const [yaw, setYaw] = useState(0)
  const [pitch, setPitch] = useState(39)
  const [zoom, setZoom] = useState(1.08)
  const [pixelMode, setPixelMode] = useState<'retro' | 'crisp' | 'hd'>('retro')
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 })

  const simRef = useRef<SimState>({
    enemies: ENEMY_BREEDS.map((breed) => ({
      active: false, breed, elite: false, lane: 0, waypoint: 1, x: 0, z: -5, yaw: 0,
      hp: 40, maxHp: 40, slowUntil: 0, hitAt: 0, phase: 0, fold: 0, age: 0,
    })),
    fxQueue: [],
    fxSeq: 0,
    fxDirty: false,
    towerCooldowns: TOWER_PAD_COORDS.map(() => 0),
    towerHp: TOWER_PAD_COORDS.map(() => 100),
    coreHp: fortressMaxHp(hideout.buildings.campfire, hideout),
    coreMaxHp: fortressMaxHp(hideout.buildings.campfire, hideout),
    autoRepairTimer: 2.0,
    heroCooldown: 0.4,
    spawnTimer: 0.8,
    kills: 0,
    heroAttackAt: -Infinity,
    heroAim: [0, 0.6, -2],
    heroYaw: Math.PI,
  })

  // Mouse-wheel zoom directly on the 3D Hideout stage (non-passive so page doesn't scroll while zooming!)
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const step = e.deltaY < 0 ? 0.1 : -0.1
      setZoom((z) => MathUtils.clamp(z + step, 0.62, 1.85))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // Handle manual repair triggered from UI panel
  useEffect(() => {
    if (!manualRepairPad) return
    handleManualTowerRepair(manualRepairPad.padIndex)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualRepairPad?.seq])

  function handleManualTowerRepair(padIndex: number) {
    const sim = simRef.current
    const hubLvl = hideout.factory.machines.repair_hub ?? 0
    const heal = Math.round(35 * (1 + hubLvl * 0.25))
    sim.towerHp[padIndex] = Math.min(100, (sim.towerHp[padIndex] ?? 100) + heal)
    const [tx, , tz] = TOWER_PAD_COORDS[padIndex]
    pushHideoutFx(sim, {
      effect: 'holy/heal',
      palette: 'heal',
      position: [tx, 0.6, tz],
      size: 'small',
    }, 950, true)
    const nextSnap = sim.towerHp.map((v) => Math.round(v))
    setTowerHpSnap(nextSnap)
    onTowerHpSnapshot?.(nextSnap)
  }

  function handleRebuildCore() {
    const sim = simRef.current
    sim.coreHp = sim.coreMaxHp
    pushHideoutFx(sim, {
      effect: 'holy/sunburst',
      palette: 'gold',
      position: [0, 0.35, 0],
      groundPlane: true,
      size: 'large',
    }, 1150, true)
    for (const e of sim.enemies) e.active = false
    setCoreHp(sim.coreMaxHp)
  }

  const grid = useMemo(() => powerGridStats(hideout), [hideout])
  const primaryHero = useMemo(() => heroes.find((r) => r.hero.id === activeHeroId) ?? heroes[0] ?? null, [heroes, activeHeroId])
  const primaryElement = useMemo(() => assembleCard(primaryHero?.draft ?? starterDraft).element?.label, [primaryHero])
  const secondaryHero = useMemo(() => (heroes.length < 2 ? null : heroes.find((r) => r.hero.id !== primaryHero?.hero.id) ?? null), [heroes, primaryHero])
  const heroPower = primaryHero ? heroExpeditionPower(primaryHero) : 16
  const waveCooldownLeftMs = Math.max(0, WAVE_CLAIM_COOLDOWN_MS - (now - (hideout.lastWaveClaimAt || 0)))
  const waveReady = waveCooldownLeftMs <= 0 && !waveBusy

  async function triggerShockwave() {
    if (!waveReady) return
    const sim = simRef.current
    pushHideoutFx(sim, {
      effect: 'holy/sunburst',
      palette: 'gold',
      position: [0, 0.35, 0],
      groundPlane: true,
      size: 'large',
    }, 1250, true)
    pushHideoutFx(sim, {
      effect: 'arcane/star-fall',
      palette: 'arcane',
      position: [0, 0.5, 0],
      size: 'large',
    }, 1100, true)
    for (const e of sim.enemies) {
      if (e.active) { e.active = false; sim.kills += 1 }
    }
    // Slight heal to core on wave surge
    sim.coreHp = Math.min(sim.coreMaxHp, sim.coreHp + 15)
    setKills(sim.kills)
    setCoreHp(Math.round(sim.coreHp))
    await onClaimWave()
  }

  const visibleWorkers = useMemo<{ role: WorkerId; idx: number }[]>(() => {
    const out: { role: WorkerId; idx: number }[] = []
    for (let i = 0; i < Math.min(3, hideout.workers?.shard_miner ?? 0); i++) out.push({ role: 'shard_miner', idx: i })
    for (let i = 0; i < Math.min(3, hideout.workers?.ore_hauler ?? 0); i++) out.push({ role: 'ore_hauler', idx: i })
    for (let i = 0; i < Math.min(3, hideout.workers?.rune_collector ?? 0); i++) out.push({ role: 'rune_collector', idx: i })
    return out
  }, [hideout.workers])

  const isCamp = activeSector === 'camp'
  const sectorSlots = !isCamp ? SECTOR_BUILDING_SLOTS[activeSector] : []
  const sectorBeltBuilt = !isCamp && (hideout.sectors?.buildings?.[`${activeSector}_belt`] ?? 0) > 0
  const bgColor = activeSector === 'quarry' ? '#161113' : activeSector === 'grove' ? '#081814' : activeSector === 'citadel' ? '#100c1a' : '#09141d'
  const damagedTowerCount = hideout.towers.filter((t, idx) => Boolean(t && (towerHpSnap[idx] ?? 100) < 75)).length
  const coreBreached = coreHp <= 0
  const canvasDpr = pixelMode === 'retro' ? 0.56 : pixelMode === 'crisp' ? 0.82 : 1.15

  const getAnchor = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect) return { x: 240, y: 180 }
    return {
      x: MathUtils.clamp(clientX - rect.left, 175, Math.max(185, rect.width - 175)),
      y: MathUtils.clamp(clientY - rect.top, 64, Math.max(80, rect.height - 235)),
    }
  }

  return (
    <div
      ref={stageRef}
      className="hideout-stage-wrap hideout-stage-3d"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button, .hideout-world-popover')) return
        dragRef.current = { active: true, x: e.clientX, y: e.clientY }
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return
        const dx = e.clientX - dragRef.current.x
        const dy = e.clientY - dragRef.current.y
        dragRef.current = { active: true, x: e.clientX, y: e.clientY }
        setYaw((v) => MathUtils.clamp(v - dx * 0.25, -52, 52))
        setPitch((v) => MathUtils.clamp(v + dy * 0.18, 24, 62))
      }}
      onPointerUp={() => { dragRef.current.active = false }}
      onPointerLeave={() => { dragRef.current.active = false }}
    >
      <SplatErrorBoundary fallback={<div className="hideout-webgl-fallback">3D Gaussian Splat -näkymä ei käynnistynyt (tarkista WebGL2).</div>}>
        <Canvas
          className="hideout-canvas-3d"
          style={{ imageRendering: pixelMode === 'hd' ? 'auto' : 'pixelated' }}
          dpr={canvasDpr}
          camera={{ position: [0, 9.6, 11.4], fov: 37, near: 0.2, far: 80 }}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={[bgColor]} />
          <fog attach="fog" args={[bgColor, 18, 38]} />
          <ambientLight intensity={1.12} />
          <directionalLight position={[4, 10, 6]} intensity={1.72} color="#ffe7c4" />
          <pointLight position={[0, 2.6, 0]} color={SECTOR_LIGHTS[activeSector][0].color} intensity={10} distance={12} />
          <pointLight position={[-2.9, 2.2, 1.5]} color={SECTOR_LIGHTS[activeSector][1].color} intensity={6} distance={9} />

          <HideoutCameraRig yaw={yaw} pitch={pitch} zoom={zoom} />
          {isCamp && (
            <HideoutSimulation
              hideout={hideout}
              heroPower={heroPower}
              heroElement={primaryElement}
              simRef={simRef}
              onAutoRepairPulse={onAutoRepairPulse}
              onSyncHud={(k, chp, cmax, thp) => {
                setKills(k)
                setCoreHp(chp)
                setCoreMaxHp(cmax)
                setTowerHpSnap(thp)
                onTowerHpSnapshot?.(thp)
              }}
            />
          )}

          {/* World, Evolving Castle/Campfire, Core Houses, Dual Belts, Factory, Repair House, Towers & Workers */}
          <ArenaArtLayer kind="table" renderOrder={1} solidSurface>
            <StaticSplatWorld sector={activeSector} />
            {isCamp && <SplatCampfireFortress level={hideout.buildings.campfire} damaged={coreHp < coreMaxHp * 0.4} />}
            {isCamp && CORE_HOUSE_IDS.map((bid) => (
              <SplatCoreBuilding key={`ch-${bid}`} id={bid} level={hideout.buildings[bid] ?? 0} />
            ))}
            {isCamp && (
              <SplatConveyorBelt kind="shard_belt" level={hideout.factory.machines.shard_belt ?? 0} efficiency={grid.efficiency} />
            )}
            {isCamp && (
              <SplatConveyorBelt kind="main_belt" level={hideout.factory.machines.main_belt ?? 0} efficiency={grid.efficiency} />
            )}
            {isCamp && TOWER_PAD_COORDS.map((pos, idx) => {
              const t = hideout.towers[idx]
              return t ? (
                <SplatDefenseTower
                  key={`tw-${idx}-${t.type}`}
                  type={t.type}
                  level={t.level}
                  position={[pos[0], 0.18, pos[2]]}
                  powered={!grid.overloaded}
                  padIndex={idx}
                  simRef={simRef}
                />
              ) : null
            })}
            {isCamp && VISUAL_FACTORY_IDS.map((mid) => (
              <SplatFactoryMachine
                key={`fm-${mid}`}
                id={mid}
                level={hideout.factory.machines[mid] ?? 0}
                position={FACTORY_COORDS[mid]}
                efficiency={grid.efficiency}
              />
            ))}
            {isCamp && <BeltCargoItems hideout={hideout} efficiency={grid.efficiency} />}
            {!isCamp && sectorSlots.map((slot) => (
              <SplatSectorBuilding
                key={`sb-${slot.id}`}
                buildingId={slot.id}
                level={hideout.sectors?.buildings?.[slot.id] ?? 0}
                position={[slot.pos[0], 0.2, slot.pos[2]]}
                sector={activeSector}
                efficiency={grid.efficiency}
              />
            ))}
            {!isCamp && <SectorExportBelt active={sectorBeltBuilt} color={SECTOR_DEFS[activeSector].themeColor} />}
            {visibleWorkers.map((w) => (
              <SplatGathererWorker
                key={`wk-${w.role}-${w.idx}`}
                role={w.role}
                index={w.idx}
                sector={activeSector}
                shardBeltBuilt={(hideout.factory.machines.shard_belt ?? 0) > 0}
                mainBeltBuilt={(hideout.factory.machines.main_belt ?? 0) > 0}
              />
            ))}
          </ArenaArtLayer>

          {/* Real 3D Gaussian Splat Player Heroes & Articulated Brood Mini-Enemies */}
          <ArenaArtLayer kind="actors" renderOrder={2} solidSurface>
            <Suspense fallback={null}>
              <SplatErrorBoundary>
                <HideoutHeroDefender
                  draft={primaryHero?.draft ?? starterDraft}
                  position={isCamp ? [0.15, 0.12, 1.15] : [0, 0.14, 1.35]}
                  simRef={simRef}
                  isPrimary={isCamp}
                />
                {isCamp && secondaryHero && (
                  <HideoutHeroDefender
                    draft={secondaryHero.draft}
                    position={[-1.05, 0.12, 0.95]}
                    simRef={simRef}
                    isPrimary={false}
                  />
                )}
              </SplatErrorBoundary>
            </Suspense>
            {isCamp && (
              <Suspense fallback={null}>
                <SplatErrorBoundary>
                  {ENEMY_BREEDS.map((breed, idx) => (
                    <BroodEnemyActor key={`en-${idx}`} index={idx} breed={breed} simRef={simRef} />
                  ))}
                </SplatErrorBoundary>
              </Suspense>
            )}
          </ArenaArtLayer>

          {isCamp && <RepairConduitLines hideout={hideout} />}
          {isCamp && <CombatFxPool simRef={simRef} />}
          {isCamp ? (
            <InteractivePads
              hideout={hideout}
              selection={selection}
              onSelect={onSelect}
              onDismissPopover={onDismissPopover}
              simRef={simRef}
              towerHpSnap={towerHpSnap}
              onManualRepair={handleManualTowerRepair}
              getAnchor={getAnchor}
            />
          ) : (
            <group>
              {sectorSlots.map((slot) => {
                const lvl = hideout.sectors?.buildings?.[slot.id] ?? 0
                const sel = selection.kind === 'sector_building' && selection.id === slot.id
                const handleSlotClick = (e: { stopPropagation: () => void; clientX: number; clientY: number }) => {
                  e.stopPropagation()
                  onSelect({ kind: 'sector_building', sectorId: activeSector, id: slot.id }, getAnchor(e.clientX, e.clientY))
                }
                return (
                  <group key={`spad-${slot.id}`} position={[slot.pos[0], 0.26, slot.pos[2]]}>
                    <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={handleSlotClick}>
                      <ringGeometry args={[0.68, 0.88, 4]} />
                      <meshBasicMaterial color={sel ? '#ffe066' : lvl > 0 ? '#6effdc' : '#7898ab'} transparent opacity={sel ? 0.95 : 0.55} depthWrite={false} toneMapped={false} />
                    </mesh>
                    <mesh position={[0, 0.65, 0]} onClick={handleSlotClick}>
                      <boxGeometry args={[1.6, 1.5, 1.6]} />
                      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                    </mesh>
                  </group>
                )
              })}
              <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={() => onDismissPopover?.()}>
                <planeGeometry args={[14, 11.5]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            </group>
          )}
        </Canvas>
      </SplatErrorBoundary>

      {popover}

      <div className="hideout-stage-hud-top">
        <span className="hideout-chip">
          {SECTOR_DEFS[activeSector].icon} Neliö {SECTOR_DEFS[activeSector].index}: {SECTOR_DEFS[activeSector].name}
        </span>
        {isCamp && (
          <span className={`hideout-chip ${coreHp < coreMaxHp * 0.45 ? 'is-warn' : ''}`}>
            {hideout.buildings.campfire <= 0
              ? `🏗️ Keskustontti (Lv.0): ${coreHp}/${coreMaxHp} HP`
              : `🏰 Linnoitus Lv.${hideout.buildings.campfire}: ${coreHp}/${coreMaxHp} HP`}
          </span>
        )}
        {isCamp && <span className="hideout-chip">🛡️ Torjutut: {kills}</span>}
        {isCamp && damagedTowerCount > 0 && (
          <span className="hideout-chip is-warn">
            🔧 {damagedTowerCount} torni vaatii korjausta! (Klikkaa 3D:ssä)
          </span>
        )}
        <span className={`hideout-chip ${grid.overloaded ? 'is-warn' : ''}`}>
          ⚡ {grid.usedMW}/{grid.capacityMW} MW
        </span>
        <div className="hideout-cam-controls">
          <button
            type="button"
            className="hideout-mini-btn"
            onClick={() => setPixelMode((m) => (m === 'retro' ? 'crisp' : m === 'crisp' ? 'hd' : 'retro'))}
            title="Vaihda pikselöintitasoa"
          >
            Pix: {pixelMode === 'retro' ? 'Retro' : pixelMode === 'crisp' ? 'Terävä' : 'HD'}
          </button>
          <button type="button" className="hideout-mini-btn" onClick={() => setZoom((z) => Math.min(1.85, z + 0.14))} aria-label="Lähennä">+</button>
          <button type="button" className="hideout-mini-btn" onClick={() => setZoom((z) => Math.max(0.62, z - 0.14))} aria-label="Loitonna">−</button>
          <button type="button" className="hideout-mini-btn" onClick={() => { setYaw(0); setPitch(39); setZoom(1.08) }} aria-label="Keskitä kamera">⟳</button>
        </div>
      </div>

      {/* 2x2 Neliökartta switcher */}
      <div className="hideout-sector-minimap" aria-label="Neliökartta">
        {SECTOR_IDS.map((sid) => {
          const id = sid as SectorId
          const def = SECTOR_DEFS[id]
          const unlocked = hideout.sectors?.unlocked?.includes(id) ?? id === 'camp'
          const active = activeSector === id
          return (
            <button
              key={id}
              type="button"
              className={`hideout-minimap-tile ${active ? 'is-active' : ''} ${!unlocked ? 'is-locked' : ''}`}
              onClick={() => onSelectSector(id)}
              title={`${def.name} (${unlocked ? 'Avattu' : 'Lukittu'})`}
            >
              <span>{def.icon}</span>
              <small>{unlocked ? `N${def.index}` : '🔒'}</small>
            </button>
          )
        })}
      </div>

      <div className="hideout-stage-hud-bottom">
        {coreBreached && isCamp && (
          <button type="button" className="hideout-burst-btn is-danger" onClick={handleRebuildCore}>
            ⚠️ Linnoitus murtui! 🛡️ Korjaa linnoitus
          </button>
        )}
        <button
          type="button"
          className={`hideout-burst-btn ${waveReady ? 'is-ready' : ''}`}
          disabled={!waveReady}
          onClick={() => void triggerShockwave()}
        >
          {waveBusy
            ? '⚡ Lunastetaan aaltoa…'
            : waveReady
              ? '⚡ Käytä Usvapurkaus & kerää aaltosaalis'
              : `⏳ Usvapurkaus valmis ${Math.ceil(waveCooldownLeftMs / 1000)} s`}
        </button>
      </div>
    </div>
  )
}
