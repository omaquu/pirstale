import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { FileLoader, MathUtils, Vector3, type Group, type Mesh, type MeshBasicMaterial } from 'three'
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
import { KittSurface, mixColor, type KittDioramaCloud } from '../overlay/kitt/kittSurface'
import { PlayerGaussian } from '../overlay/PlayerGaussian'
import type { PlayerPlayback } from '../overlay/PlayerWeapon'
import { raidSplatUrl } from '../overlay/playerWeaponParts'
import { SplatFxList } from '../overlay/SplatFx'
import { describeOpenWorldChunk, pendingAfkMiningYield, WORLD_BIOMES } from './hideout.mjs'

type HeroEntry = {
  hero: { id: string; name: string; tier: number }
  draft: Draft
  condition: typeof freshCondition
}

type Props = {
  hideout: HideoutState
  heroes: HeroEntry[]
  activeHeroId?: string | null
  onMobKill: (cx: number, cy: number, elite: boolean) => void
  onMineHit: (cx: number, cy: number, nodeKind: 'shards' | 'ore' | 'dust') => void
  onStartAfkMining: (cx: number, cy: number, nodeKind: 'shards' | 'ore' | 'dust') => Promise<void> | void
  onCollectAfkMining: (stop: boolean) => Promise<void> | void
  onReturnToBase: () => void
  busy?: boolean
  now: number
}

type UpgradeId =
  | 'multishot'
  | 'orbitals'
  | 'lightning'
  | 'nova'
  | 'fireball'
  | 'haste'
  | 'might'
  | 'magnet'

type UpgradeDef = {
  id: UpgradeId
  icon: string
  name: string
  maxLvl: number
  desc: (nextLvl: number) => string
}

const ROGUE_UPGRADES: UpgradeDef[] = [
  { id: 'multishot', icon: '🔮', name: 'Multilaukaus', maxLvl: 5, desc: (l) => `Automaattiase ampuu ${l + 1} hakeutuvaa riimusalamaa kerralla!` },
  { id: 'orbitals', icon: '🌀', name: 'Teräkehä', maxLvl: 5, desc: (l) => `${l} pyörivää 3D-energiaterää kiertää hahmoasi ja silppuaa laumat!` },
  { id: 'lightning', icon: '⚡', name: 'Ketjusalama', maxLvl: 4, desc: (l) => `Automaattinen salama iskee ${l + 1} viholliseen joka 2,4 s!` },
  { id: 'nova', icon: '❄️', name: 'Pakkasnova', maxLvl: 4, desc: (l) => `Jäärengas räjähtää ympärilläsi (${(2.2 + l * 0.45).toFixed(1)} m) ja hidastaa laumat!` },
  { id: 'fireball', icon: '🔥', name: 'Liekkipallo', maxLvl: 4, desc: (l) => `Laukaisee räjähtävän tulipallon viholliskasaan (${l * 100}% alueteho)!` },
  { id: 'haste', icon: '💨', name: 'Tulinopeus & Vauhti', maxLvl: 5, desc: (l) => `+${l * 16}% ampumisnopeus & +${l * 10}% liikenopeus.` },
  { id: 'might', icon: '⚔️', name: 'Pirstalevoima', maxLvl: 5, desc: (l) => `+${l * 26}% kaikkien aseiden vahinko & +${l * 7}% kriittinen.` },
  { id: 'magnet', icon: '🧲', name: 'Magneetti & Vampirismi', maxLvl: 5, desc: (l) => `Isompi XP-magneetti, +${l * 25} Max HP & parantaa +${l * 2} HP/tappo!` },
]

type UpgradeState = Record<UpgradeId, number>

function freshUpgrades(): UpgradeState {
  return { multishot: 0, orbitals: 0, lightning: 0, nova: 0, fireball: 0, haste: 0, might: 0, magnet: 0 }
}

type WorldMob = {
  active: boolean
  breed: Exclude<Breed, 'boss'>
  elite: boolean
  x: number
  z: number
  yaw: number
  hp: number
  maxHp: number
  slowUntil: number
  orbHitAt: number
  phase: number
  age: number
}

type XpGem = {
  active: boolean
  x: number
  z: number
  value: number
  gold: boolean
}

type WorldFxEntry = {
  spec: PatchFxSpec
  expiresAt: number
}

type WorldSim = {
  px: number
  pz: number
  tx: number
  tz: number
  moving: boolean
  yaw: number
  walkAge: number
  attackAt: number
  hurtAt: number
  aim: [number, number, number]
  hp: number
  maxHp: number
  iFrames: number
  xp: number
  xpNext: number
  level: number
  runKills: number
  runSeconds: number
  dead: boolean
  paused: boolean
  upgrades: UpgradeState
  mobs: WorldMob[]
  gems: XpGem[]
  fxQueue: WorldFxEntry[]
  fxSeq: number
  fxDirty: boolean
  keys: Record<string, boolean>
  spawnCd: number
  autoFireCd: number
  lightningCd: number
  novaCd: number
  fireballCd: number
  cdElem: number
  cdUlt: number
  mineSwingCd: number
  afkAnimCd: number
  chunkTransitionLock: number
  lastServerKillAt: number
  orbitalAngle: number
}

const MAX_WORLD_MOBS = 12
const MAX_XP_GEMS = 26
const MAX_WORLD_FX = 22
const MAX_ORBITALS = 5

function pushWorldFx(sim: WorldSim, spec: Omit<PatchFxSpec, 'id' | 'seed'>, ttlMs = 700, usePlayerAtlas = false) {
  const seq = ++sim.fxSeq
  const id = usePlayerAtlas ? `fx-ow-${seq}` : `ow-splat-${seq}`
  sim.fxQueue.push({
    spec: { ...spec, id, seed: (seq * 7919) & 0xffff },
    expiresAt: performance.now() + ttlMs,
  })
  if (sim.fxQueue.length > MAX_WORLD_FX) sim.fxQueue.splice(0, sim.fxQueue.length - MAX_WORLD_FX)
  sim.fxDirty = true
}

function worldElementSpell(elementLabel?: string): { bolt: string; aoe: string; palette: PatchFxSpec['palette'] } {
  const key = (elementLabel ?? '').toLowerCase()
  if (key.includes('tuli') || key.includes('fire')) return { bolt: 'fire/fireball', aoe: 'fire/meteor', palette: 'fire' }
  if (key.includes('jää') || key.includes('jaa') || key.includes('ice')) return { bolt: 'ice/ice-lance', aoe: 'ice/frost-nova', palette: 'ice' }
  if (key.includes('vesi') || key.includes('water')) return { bolt: 'water/splash', aoe: 'water/geyser', palette: 'water' }
  if (key.includes('salama') || key.includes('sähkö') || key.includes('lightning')) return { bolt: 'lightning/ball-lightning', aoe: 'lightning/lightning-strike', palette: 'lightning' }
  if (key.includes('varjo') || key.includes('shadow')) return { bolt: 'shadow/eclipse', aoe: 'shadow/dark-explosion', palette: 'shadow' }
  if (key.includes('luonto') || key.includes('myrkky') || key.includes('nature')) return { bolt: 'nature/thorn-bolt', aoe: 'arcane/star-nova', palette: 'poison' }
  if (key.includes('valo') || key.includes('holy')) return { bolt: 'holy/light-beam', aoe: 'holy/holy-pillar', palette: 'gold' }
  return { bolt: 'arcane/arcane-orb', aoe: 'arcane/star-fall', palette: 'arcane' }
}
const TMP_LIGHT = new Vector3()
const CHUNK_CLOUD_CACHE = new Map<string, KittDioramaCloud>()

class WorldErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? (this.props.fallback ?? null) : this.props.children }
}

function getProceduralChunkCloud(cx: number, cy: number): KittDioramaCloud {
  const key = `${cx},${cy}`
  const existing = CHUNK_CLOUD_CACHE.get(key)
  if (existing) return existing

  const chunk = describeOpenWorldChunk(cx, cy)
  const biome = chunk.biome
  const s = new KittSurface(((cx * 73856093) ^ (cy * 19349663) ^ 4201) >>> 0)
  s.defaultGroup = JACKPOT_GROUPS.STATIC

  // 1. Procedural terrain plateau with winding trails & rocky rim
  s.panel(
    [-6.5, 0, -5.2], [6.5, 0, -5.2], [6.5, 0, 5.2], [-6.5, 0, 5.2],
    [0, 1, 0],
    (u, v) => {
      const x = -6.5 + u * 13.0
      const z = -5.2 + v * 10.4
      const n = (Math.sin(x * 0.9 + cx) * Math.cos(z * 0.9 + cy) + 1) * 0.5
      const onTrail = Math.abs(x + Math.sin(z * 0.5 + cy) * 1.1) < 0.65 || Math.abs(z + Math.cos(x * 0.5 + cx) * 1.0) < 0.65
      if (onTrail) return mixColor(biome.floorA, 0x455360, 0.45)
      return mixColor(biome.floorA, biome.floorB, n)
    },
    { step: 0.21, radiusMul: 1.06 },
  )

  s.block([0, -0.42, 5.22], [13.1, 0.84, 0.32], [0x131920, 0x202b36], { step: 0.24 })
  s.block([-6.52, -0.42, 0], [0.32, 0.84, 10.5], [0x131920, 0x202b36], { step: 0.24 })
  s.block([6.52, -0.42, 0], [0.32, 0.84, 10.5], [0x131920, 0x202b36], { step: 0.24 })

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (s.rand() - 0.5) * 0.25
    const rx = Math.cos(a) * (5.2 + s.rand() * 0.7)
    const rz = Math.sin(a) * (4.1 + s.rand() * 0.6)
    if (Math.abs(rx) < 1.3 || Math.abs(rz) < 1.2) continue
    if (chunk.biomeId === 'quarry' || chunk.biomeId === 'peaks') {
      s.oval([rx, 0.75, rz], [0.68, 1.1 + s.rand() * 0.6, 0.62], chunk.biomeId === 'peaks' ? 0x436278 : 0x4a3830, { step: 0.14 })
    } else {
      const h = 1.9 + s.rand() * 0.9
      s.rod([rx, 0, rz], [rx, h * 0.45, rz], 0.12, 0x463022, { step: 0.09 })
      s.oval([rx, h * 0.62, rz], [0.65, 0.42, 0.65], chunk.biomeId === 'marsh' ? 0x26284a : 0x16382e, { step: 0.13 })
      s.oval([rx, h * 0.88, rz], [0.42, 0.34, 0.42], chunk.biomeId === 'marsh' ? 0x3b366e : 0x204d3e, { step: 0.12 })
    }
  }

  for (const node of chunk.nodes) {
    const col = node.kind === 'shards' ? 0x4ef7dc : node.kind === 'ore' ? 0xffa642 : 0xc982ff
    s.oval([node.x, 0.35, node.z], [0.58, 0.44, 0.52], 0x36424d, { step: 0.085 })
    for (let k = 0; k < 3; k++) {
      const ox = (k - 1) * 0.22
      const oz = (k % 2 === 0 ? 0.14 : -0.14)
      s.rod([node.x + ox, 0.35, node.z + oz], [node.x + ox * 1.35, 1.05 + (k % 2) * 0.25, node.z + oz], 0.11, col, {
        step: 0.06,
        emissive: 1.35,
        group: JACKPOT_GROUPS.SIGN,
      })
    }
    s.glow([node.x, 0.72, node.z], [0.85, 0.72, 0.85], col, 0.28, { group: JACKPOT_GROUPS.SIGN })
  }

  for (const [gx, gz] of [[0, -4.95], [0, 4.95], [-6.25, 0], [6.25, 0]]) {
    s.dot([gx, 0.26, gz], [0, 1, 0], 0.16, 0x7efce4, { emissive: 1.4, group: JACKPOT_GROUPS.BULBS })
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN]))
  if (CHUNK_CLOUD_CACHE.size >= 12) {
    const oldest = CHUNK_CLOUD_CACHE.keys().next().value
    if (oldest) CHUNK_CLOUD_CACHE.delete(oldest)
  }
  CHUNK_CLOUD_CACHE.set(key, built)
  return built
}

function ProceduralChunkMesh({ cx, cy, accent }: { cx: number; cy: number; accent: string }) {
  const cloud = useMemo(() => getProceduralChunkCloud(cx, cy), [cx, cy])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const cfg = getDevRenderSettings()
    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = (cfg.lightElevation * Math.PI) / 180
    TMP_LIGHT.set(Math.cos(el) * Math.sin(az), Math.max(0.35, Math.sin(el)), Math.cos(el) * Math.cos(az)).normalize()
    for (const part of [objs.table, objs.boss]) {
      const u = part.mat.uniforms
      u.uShapeMode.value = SHAPE_INDEX.square
      u.uTime.value = t
      u.uSideLight.value = 1
      u.uKeyDir.value.copy(TMP_LIGHT)
      u.uLightLevels.value.set(1.22, 1.12, 1.05)
      u.uLocalPos.value[0].set(0, 3.0, 0)
      u.uLocalColor.value[0].set(accent).multiplyScalar(1.15)
      u.uLocalPos.value[1].set(2.5, 2.2, -2.0)
      u.uLocalColor.value[1].set('#ffe2a8').multiplyScalar(0.9)
      u.uLocalRange.value = [12, 10]
      u.uBulbOn.value = 1
      u.uBulbChase.value = 4
      u.uBulbRainbow.value = 0
      u.uSignLevel.value = 1.25
      u.uWin.value = 0
      u.uSad.value = 0
      u.uHitFlash.value = 0
      u.uReelGlow.value = 0
      u.uPulsePower.value = 0
    }
    const soft = objs.soft.mat.uniforms
    soft.uTime.value = t
    soft.uSideLight.value = 1
    soft.uBulbOn.value = 1
    soft.uSignLevel.value = 1.25
    soft.uSad.value = 0
  })

  return (
    <group>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
    </group>
  )
}

function WorldHeroActor({ draft, simRef }: { draft: Draft; simRef: React.RefObject<WorldSim> }) {
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const root = useRef<Group>(null)
  const slot = useMemo<ActorSlot>(() => ({
    id: 'openworld-hero',
    draft,
    position: [0, 0.08, 0],
    yaw: 0,
    scale: 0.94,
  }), [draft])

  const playback = useMemo<PlayerPlayback>(() => ({
    ms: 0,
    attackAt: -Infinity,
    hurtAt: -Infinity,
    danceAt: -Infinity,
    walkAge: -1,
    aim: [0, 0.7, -2],
  }), [])

  useFrame(({ clock }) => {
    const sim = simRef.current
    playback.ms = clock.getElapsedTime() * 1000
    playback.attackAt = sim.attackAt
    playback.hurtAt = sim.hurtAt
    playback.aim = sim.aim
    playback.walkAge = sim.moving ? sim.walkAge : -1
    slot.yaw = sim.yaw
    if (root.current) {
      root.current.position.set(sim.px, 0.06, sim.pz)
    }
  })

  return (
    <group ref={root}>
      <PlayerGaussian slot={slot} reducedMotion={reduced} playback={playback} />
    </group>
  )
}

function WorldMobActor({ index, breed, simRef }: { index: number; breed: Exclude<Breed, 'boss'>; simRef: React.RefObject<WorldSim> }) {
  const root = useRef<Group>(null)
  const buffer = useLoader(FileLoader, raidSplatUrl, (loader) => loader.setResponseType('arraybuffer')) as ArrayBuffer
  const data = useMemo(() => broodModel(breed, buffer, 'forest'), [breed, buffer])
  const animate = useMemo(() => rigSampler(breed, 'forest'), [breed])

  useFrame(() => {
    const m = simRef.current.mobs[index]
    const node = root.current
    if (!node || !m) return
    node.visible = m.active
    if (!m.active) return
    const lift = m.breed === 'bat' ? 0.52 + Math.sin(m.phase * 2) * 0.12 : 0.05
    node.position.set(m.x, lift, m.z)
    node.rotation.y = m.yaw
    node.scale.setScalar(m.elite ? 1.52 : 1.0)
  })

  return (
    <group ref={root} visible={false}>
      <GaussianActor
        name={`WorldMob-${breed}-${index}`}
        data={data}
        position={[0, 0, 0]}
        scale={breed === 'swarm' ? 0.74 : breed === 'bat' ? 0.85 : 0.94}
        solidSurface
        frost={() => {
          const m = simRef.current.mobs[index]
          return m && m.active && performance.now() < m.slowUntil ? 0.85 : 0
        }}
        sample={(pose) => {
          const m = simRef.current.mobs[index]
          if (m && m.active) animate(pose, m.phase, 0, 0, m.age)
        }}
      />
    </group>
  )
}

/** Floating 3D billboarded HP bar right above the player's hero in Open World. */
function WorldHeroHpBar({ simRef }: { simRef: React.RefObject<WorldSim> }) {
  const barGroup = useRef<Group>(null)
  const fillRef = useRef<Mesh>(null)
  const fillMat = useRef<MeshBasicMaterial>(null)

  useFrame(({ camera }) => {
    const sim = simRef.current
    const g = barGroup.current
    if (!g) return
    g.visible = !sim.dead
    if (sim.dead) return
    g.position.set(sim.px, 2.08, sim.pz)
    g.quaternion.copy(camera.quaternion)
    const ratio = MathUtils.clamp(sim.hp / Math.max(1, sim.maxHp), 0, 1)
    if (fillRef.current) {
      fillRef.current.scale.x = Math.max(0.001, ratio)
      fillRef.current.position.x = -0.52 * (1 - ratio)
      fillRef.current.visible = ratio > 0
    }
    if (fillMat.current) {
      fillMat.current.color.set(ratio > 0.55 ? '#48f09c' : ratio > 0.28 ? '#ffc94a' : '#ff475a')
    }
  })

  return (
    <group ref={barGroup} renderOrder={25}>
      <mesh position={[0, 0, -0.004]}>
        <planeGeometry args={[1.14, 0.17]} />
        <meshBasicMaterial color="#061018" transparent opacity={0.86} depthTest={false} toneMapped={false} />
      </mesh>
      <mesh ref={fillRef} position={[0, 0, 0.002]}>
        <planeGeometry args={[1.04, 0.1]} />
        <meshBasicMaterial ref={fillMat} color="#48f09c" depthTest={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Real SplatFx skill effects + spinning Orbital Blades & magnetic XP Gems! */
function WorldFxPool({ simRef }: { simRef: React.RefObject<WorldSim> }) {
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const [effects, setEffects] = useState<PatchFxSpec[]>([])
  const lastSyncRef = useRef(0)
  const gemRefs = useRef<(Mesh | null)[]>([])
  const orbitalRefs = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const now = performance.now()
    const sim = simRef.current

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

    for (let i = 0; i < MAX_XP_GEMS; i++) {
      const mesh = gemRefs.current[i]
      const g = sim.gems[i]
      if (!mesh || !g) continue
      mesh.visible = g.active
      if (!g.active) continue
      mesh.position.set(g.x, 0.32 + Math.sin(t * 5 + i) * 0.08, g.z)
      mesh.rotation.y = t * 3.2 + i
      mesh.scale.setScalar(g.gold ? 1.45 : 1.0)
      ;(mesh.material as MeshBasicMaterial).color.set(g.gold ? '#ffe24a' : '#58f7ff')
    }

    const orbCount = sim.upgrades.orbitals
    for (let i = 0; i < MAX_ORBITALS; i++) {
      const mesh = orbitalRefs.current[i]
      if (!mesh) continue
      mesh.visible = i < orbCount && !sim.dead
      if (!mesh.visible) continue
      const angle = sim.orbitalAngle + (i / Math.max(1, orbCount)) * Math.PI * 2
      const radius = 1.55
      mesh.position.set(sim.px + Math.cos(angle) * radius, 0.65, sim.pz + Math.sin(angle) * radius)
      mesh.rotation.y = -angle
      mesh.rotation.x = Math.PI / 2
    }
  })

  return (
    <group>
      {effects.length > 0 && <SplatFxList effects={effects} reducedMotion={reduced} />}
      {Array.from({ length: MAX_XP_GEMS }, (_, i) => (
        <mesh key={`xg-${i}`} ref={(el) => { gemRefs.current[i] = el }} visible={false}>
          <octahedronGeometry args={[0.13, 0]} />
          <meshBasicMaterial color="#58f7ff" toneMapped={false} />
        </mesh>
      ))}
      {Array.from({ length: MAX_ORBITALS }, (_, i) => (
        <mesh key={`ob-${i}`} ref={(el) => { orbitalRefs.current[i] = el }} visible={false}>
          <torusGeometry args={[0.2, 0.055, 6, 12]} />
          <meshBasicMaterial color="#ffe05c" toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function WorldCameraFollow({ simRef, zoom }: { simRef: React.RefObject<WorldSim>; zoom: number }) {
  const { camera } = useThree()
  const lookAtTarget = useMemo(() => new Vector3(), [])
  useFrame((_, dt) => {
    const sim = simRef.current
    const dist = 12.2 / Math.max(0.65, Math.min(1.8, zoom))
    const ex = sim.px * 0.55
    const ey = dist * 0.72
    const ez = sim.pz * 0.55 + dist * 0.76
    const step = 1 - Math.exp(-dt * 8)
    camera.position.x = MathUtils.lerp(camera.position.x, ex, step)
    camera.position.y = MathUtils.lerp(camera.position.y, ey, step)
    camera.position.z = MathUtils.lerp(camera.position.z, ez, step)
    lookAtTarget.set(sim.px * 0.55, 0.4, sim.pz * 0.55)
    camera.lookAt(lookAtTarget)
  })
  return null
}

function OpenWorldSimLoop({
  simRef,
  afkNodePos,
  danger,
  baseAtk,
  baseCrit,
  heroElement,
  onMobReward,
  onLevelUp,
  onCrossBorder,
  onSyncHud,
}: {
  simRef: React.RefObject<WorldSim>
  afkNodePos: [number, number] | null
  danger: number
  baseAtk: number
  baseCrit: number
  heroElement?: string
  onMobReward: (elite: boolean, breed: string) => void
  onLevelUp: (newLevel: number) => void
  onCrossBorder: (dx: number, dy: number) => void
  onSyncHud: (snap: {
    cdElem: number
    cdUlt: number
    hp: number
    maxHp: number
    xp: number
    xpNext: number
    level: number
    runKills: number
    runSeconds: number
    dead: boolean
  }) => void
}) {
  const syncTimer = useRef(0)

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDt))
    const clockMs = clock.getElapsedTime() * 1000
    const msNow = performance.now()
    const sim = simRef.current

    if (sim.paused || sim.dead) return

    const pushHudNow = () => {
      syncTimer.current = 0
      onSyncHud({
        cdElem: sim.cdElem,
        cdUlt: sim.cdUlt,
        hp: Math.round(sim.hp),
        maxHp: sim.maxHp,
        xp: sim.xp,
        xpNext: sim.xpNext,
        level: sim.level,
        runKills: sim.runKills,
        runSeconds: Math.floor(sim.runSeconds),
        dead: sim.dead,
      })
    }

    sim.cdElem = Math.max(0, sim.cdElem - dt)
    sim.cdUlt = Math.max(0, sim.cdUlt - dt)
    sim.mineSwingCd = Math.max(0, sim.mineSwingCd - dt)
    sim.chunkTransitionLock = Math.max(0, sim.chunkTransitionLock - dt)
    sim.iFrames = Math.max(0, sim.iFrames - dt)

    const spell = worldElementSpell(heroElement)

    const spawnXpGem = (x: number, z: number, elite: boolean) => {
      const g = sim.gems.find((x) => !x.active)
      if (!g) return
      g.active = true
      g.x = x
      g.z = z
      g.value = elite ? 18 : 6
      g.gold = elite
    }

    const damageMob = (m: WorldMob, dmg: number, palette: PatchFxSpec['palette'], slow = false) => {
      if (!m.active) return
      m.hp -= dmg
      if (slow) m.slowUntil = msNow + 3000
      if (m.hp <= 0) {
        m.active = false
        sim.runKills += 1
        spawnXpGem(m.x, m.z, m.elite)
        pushWorldFx(sim, {
          effect: m.elite ? 'explosions/plasma-explosion' : palette === 'fire' ? 'explosions/small-explosion' : 'arcane/star-nova',
          palette: m.elite ? 'gold' : palette,
          position: [m.x, 0.42, m.z],
          size: m.elite ? 'medium' : 'small',
        }, m.elite ? 950 : 620, true)
        // Vampirism heal from Magnet/Vampirism upgrade
        if (sim.upgrades.magnet > 0) {
          sim.hp = Math.min(sim.maxHp, sim.hp + sim.upgrades.magnet * 2)
        }
        // Respect server 2.5s cooldown cleanly while granting continuous coin/material loot!
        if (msNow - sim.lastServerKillAt >= 2650) {
          sim.lastServerKillAt = msNow
          onMobReward(m.elite, m.breed)
        }
      }
    }

    // =========================================================================
    // MODE A: CALM AFK MINING (No auto-shooter, no hostile horde swarming!)
    // =========================================================================
    if (afkNodePos) {
      const [nx, nz] = afkNodePos
      const standX = nx + 0.75
      const standZ = nz + 0.35
      const dx = standX - sim.px
      const dz = standZ - sim.pz
      const d = Math.hypot(dx, dz)
      if (d > 0.15) {
        sim.px += (dx / d) * 3.4 * dt
        sim.pz += (dz / d) * 3.4 * dt
        sim.yaw = Math.atan2(dx, dz)
        sim.moving = true
        sim.walkAge += dt
      } else {
        sim.moving = false
        sim.yaw = Math.atan2(nx - sim.px, nz - sim.pz)
        sim.afkAnimCd -= dt
        if (sim.afkAnimCd <= 0) {
          sim.attackAt = clockMs
          sim.aim = [nx, 0.55, nz]
          pushWorldFx(sim, {
            effect: 'arcane/star-nova',
            palette: 'own',
            position: [nx, 0.55, nz],
            size: 'small',
          }, 550, true)
          sim.afkAnimCd = 1.65
        }
      }
      // Keep clearing peaceful while AFK mining
      for (const m of sim.mobs) m.active = false
    } else {
      // =======================================================================
      // MODE B: VAMPIRE SURVIVORS BULLET-HEAVEN AUTO-SHOOTER ROGUELIKE!
      // =======================================================================
      sim.runSeconds += dt
      const moveSpeed = 3.85 * (1 + sim.upgrades.haste * 0.10)
      const mightMul = 1 + sim.upgrades.might * 0.26
      const hasteMul = 1 + sim.upgrades.haste * 0.16
      const critChance = baseCrit + sim.upgrades.might * 7

      // 1. Hero WASD / Arrow / Click-to-Move
      let vx = 0
      let vz = 0
      if (sim.keys.KeyW || sim.keys.ArrowUp) vz -= 1
      if (sim.keys.KeyS || sim.keys.ArrowDown) vz += 1
      if (sim.keys.KeyA || sim.keys.ArrowLeft) vx -= 1
      if (sim.keys.KeyD || sim.keys.ArrowRight) vx += 1

      if (vx !== 0 || vz !== 0) {
        const len = Math.hypot(vx, vz)
        sim.px += (vx / len) * moveSpeed * dt
        sim.pz += (vz / len) * moveSpeed * dt
        sim.tx = sim.px
        sim.tz = sim.pz
        sim.yaw = Math.atan2(vx, vz)
        sim.moving = true
        sim.walkAge += dt
      } else {
        const dx = sim.tx - sim.px
        const dz = sim.tz - sim.pz
        const dist = Math.hypot(dx, dz)
        if (dist > 0.14) {
          const step = Math.min(dist, moveSpeed * dt)
          sim.px += (dx / dist) * step
          sim.pz += (dz / dist) * step
          sim.yaw = Math.atan2(dx, dz)
          sim.moving = true
          sim.walkAge += dt
        } else {
          sim.moving = false
        }
      }

      // Cross procedural chunk border seamlessly!
      if (sim.chunkTransitionLock <= 0) {
        if (sim.px < -6.0) { sim.px = 5.2; sim.tx = 4.6; sim.chunkTransitionLock = 0.5; onCrossBorder(-1, 0) }
        else if (sim.px > 6.0) { sim.px = -5.2; sim.tx = -4.6; sim.chunkTransitionLock = 0.5; onCrossBorder(1, 0) }
        else if (sim.pz < -4.75) { sim.pz = 4.1; sim.tz = 3.5; sim.chunkTransitionLock = 0.5; onCrossBorder(0, -1) }
        else if (sim.pz > 4.75) { sim.pz = -4.1; sim.tz = -3.5; sim.chunkTransitionLock = 0.5; onCrossBorder(0, 1) }
      }

      // 2. Continuous Horde Spawner from perimeter edges (scales smoothly with survival time!)
      const intensity = 1 + Math.min(2.5, sim.runSeconds / 60)
      const targetActive = Math.min(MAX_WORLD_MOBS, Math.floor(5 + intensity * 3))
      const activeCount = sim.mobs.filter((m) => m.active).length
      sim.spawnCd -= dt
      if (sim.spawnCd <= 0 && activeCount < targetActive) {
        const slot = sim.mobs.find((m) => !m.active)
        if (slot) {
          const edge = Math.floor(Math.random() * 4)
          const sx = edge === 0 ? -5.8 : edge === 1 ? 5.8 : (Math.random() * 10 - 5)
          const sz = edge === 2 ? -4.5 : edge === 3 ? 4.5 : (Math.random() * 8 - 4)
          const isElite = sim.runKills > 0 && (sim.runKills % 15 === 0) && !sim.mobs.some((x) => x.active && x.elite)
          const hp = Math.round((24 + (danger - 1) * 14 + sim.runSeconds * 0.45) * (isElite ? 3.2 : 1.0))
          slot.active = true
          slot.elite = isElite
          slot.x = sx
          slot.z = sz
          slot.hp = hp
          slot.maxHp = hp
          slot.slowUntil = 0
          slot.orbHitAt = 0
          slot.age = 0
        }
        sim.spawnCd = Math.max(0.32, 1.05 / intensity)
      }

      // 3. Auto-Shooter Primary Weapon (Multishot Rune Bolts!)
      sim.autoFireCd -= dt * hasteMul
      if (sim.autoFireCd <= 0) {
        const targets = sim.mobs
          .filter((m) => m.active)
          .sort((a, b) => Math.hypot(a.x - sim.px, a.z - sim.pz) - Math.hypot(b.x - sim.px, b.z - sim.pz))
        if (targets.length > 0) {
          const shots = 1 + sim.upgrades.multishot
          const lead = targets[0]
          sim.yaw = Math.atan2(lead.x - sim.px, lead.z - sim.pz)
          sim.aim = [lead.x, 0.5, lead.z]
          sim.attackAt = clockMs
          for (let i = 0; i < shots; i++) {
            const target = targets[i % targets.length]
            const crit = Math.random() * 100 < critChance
            const dmg = Math.round(baseAtk * mightMul * (crit ? 1.65 : 1.0))
            pushWorldFx(sim, {
              effect: spell.bolt,
              palette: crit ? 'gold' : spell.palette,
              from: [sim.px, 0.92, sim.pz],
              to: [target.x, 0.45, target.z],
              size: crit ? 'medium' : 'small',
              travelDuration: 0.32,
            }, 380)
            damageMob(target, dmg, crit ? 'gold' : spell.palette, false)
          }
          sim.autoFireCd = 0.62
        }
      }

      // 4. Orbital Blades (3D spinning blades slicing any enemy they touch!)
      if (sim.upgrades.orbitals > 0) {
        sim.orbitalAngle += dt * (2.8 + sim.upgrades.orbitals * 0.35)
        const orbCount = sim.upgrades.orbitals
        const orbDmg = Math.round(baseAtk * 0.72 * mightMul)
        for (let i = 0; i < orbCount; i++) {
          const a = sim.orbitalAngle + (i / orbCount) * Math.PI * 2
          const ox = sim.px + Math.cos(a) * 1.55
          const oz = sim.pz + Math.sin(a) * 1.55
          for (const m of sim.mobs) {
            if (!m.active || msNow - m.orbHitAt < 420) continue
            if (Math.hypot(m.x - ox, m.z - oz) < 0.75) {
              m.orbHitAt = msNow
              damageMob(m, orbDmg, 'gold', false)
            }
          }
        }
      }

      // 5. Auto Chain Lightning
      if (sim.upgrades.lightning > 0) {
        sim.lightningCd -= dt * hasteMul
        if (sim.lightningCd <= 0) {
          const hits = sim.mobs
            .filter((m) => m.active)
            .sort((a, b) => Math.hypot(a.x - sim.px, a.z - sim.pz) - Math.hypot(b.x - sim.px, b.z - sim.pz))
            .slice(0, sim.upgrades.lightning + 1)
          if (hits.length > 0) {
            let prevX = sim.px
            let prevZ = sim.pz
            const dmg = Math.round(baseAtk * 1.35 * mightMul)
            for (const m of hits) {
              pushWorldFx(sim, {
                effect: 'lightning/ball-lightning',
                palette: 'lightning',
                beam: true,
                from: [prevX, 0.85, prevZ],
                to: [m.x, 0.5, m.z],
                size: 'small',
                travelDuration: 0.36,
              }, 420)
              pushWorldFx(sim, {
                effect: 'lightning/lightning-strike',
                palette: 'lightning',
                position: [m.x, 0.45, m.z],
                size: 'small',
              }, 720, true)
              damageMob(m, dmg, 'lightning', false)
              prevX = m.x
              prevZ = m.z
            }
            sim.lightningCd = 2.4
          }
        }
      }

      // 6. Auto Frost Nova AoE
      if (sim.upgrades.nova > 0) {
        sim.novaCd -= dt * hasteMul
        if (sim.novaCd <= 0) {
          const radius = 2.2 + sim.upgrades.nova * 0.45
          const dmg = Math.round(baseAtk * (0.95 + sim.upgrades.nova * 0.25) * mightMul)
          pushWorldFx(sim, {
            effect: 'ice/frost-nova',
            palette: 'ice',
            position: [sim.px, 0.25, sim.pz],
            groundPlane: true,
            size: 'large',
          }, 950, true)
          for (const m of sim.mobs) {
            if (m.active && Math.hypot(m.x - sim.px, m.z - sim.pz) <= radius) {
              damageMob(m, dmg, 'ice', true)
            }
          }
          sim.novaCd = 3.4
        }
      }

      // 7. Auto Explosive Fireball Barrage
      if (sim.upgrades.fireball > 0) {
        sim.fireballCd -= dt * hasteMul
        if (sim.fireballCd <= 0) {
          const target = sim.mobs.find((m) => m.active)
          if (target) {
            const splash = 1.65 + sim.upgrades.fireball * 0.25
            const dmg = Math.round(baseAtk * (1.25 + sim.upgrades.fireball * 0.35) * mightMul)
            pushWorldFx(sim, {
              effect: 'fire/fireball',
              palette: 'fire',
              from: [sim.px, 0.95, sim.pz],
              to: [target.x, 0.45, target.z],
              size: 'medium',
              travelDuration: 0.35,
            }, 420)
            pushWorldFx(sim, {
              effect: 'explosions/small-explosion',
              palette: 'fire',
              position: [target.x, 0.4, target.z],
              size: 'large',
            }, 860, true)
            for (const m of sim.mobs) {
              if (m.active && Math.hypot(m.x - target.x, m.z - target.z) <= splash) {
                damageMob(m, dmg, 'fire', false)
              }
            }
            sim.fireballCd = 2.8
          }
        }
      }

      // 8. Swarming enemies chase the player & deal contact damage!
      for (const m of sim.mobs) {
        if (!m.active) continue
        m.age += dt
        const slowed = msNow < m.slowUntil ? 0.48 : 1.0
        m.phase += dt * 4.8 * slowed
        const dx = sim.px - m.x
        const dz = sim.pz - m.z
        const dist = Math.hypot(dx, dz)
        if (dist > 0.01) {
          const spd = (m.breed === 'bat' ? 1.45 : m.breed === 'swarm' ? 1.18 : 0.96) * (m.elite ? 0.88 : 1.0) * slowed
          m.x += (dx / dist) * spd * dt
          m.z += (dz / dist) * spd * dt
          m.yaw = Math.atan2(dx, dz)
        }
        if (dist < 0.72 && sim.iFrames <= 0) {
          const hitDmg = m.elite ? 16 : 7 + danger
          sim.hp = Math.max(0, sim.hp - hitDmg)
          sim.iFrames = 0.45
          sim.hurtAt = clockMs
          pushWorldFx(sim, {
            effect: 'explosions/small-explosion',
            palette: 'fire',
            position: [sim.px, 0.65, sim.pz],
            size: 'small',
          }, 560, true)
          if (sim.hp <= 0) {
            sim.dead = true
            pushHudNow()
            break
          }
          pushHudNow()
        }
      }

      // 9. Magnetic XP Gems fly into the player -> Level Up!
      const magnetRadius = 1.9 + sim.upgrades.magnet * 0.85
      for (const g of sim.gems) {
        if (!g.active) continue
        const dx = sim.px - g.x
        const dz = sim.pz - g.z
        const dist = Math.hypot(dx, dz)
        if (dist < magnetRadius && dist > 0.01) {
          const pull = Math.min(dist, (5.5 + sim.upgrades.magnet * 1.4) * dt)
          g.x += (dx / dist) * pull
          g.z += (dz / dist) * pull
        }
        if (dist < 0.55) {
          g.active = false
          sim.xp += g.value
          if (sim.xp >= sim.xpNext) {
            sim.xp -= sim.xpNext
            sim.level += 1
            sim.xpNext = Math.round(sim.xpNext * 1.38 + 10)
            sim.paused = true
            pushWorldFx(sim, {
              effect: 'holy/sunburst',
              palette: 'gold',
              position: [sim.px, 0.3, sim.pz],
              groundPlane: true,
              size: 'large',
            }, 1050, true)
            pushHudNow()
            onLevelUp(sim.level)
            break
          }
        }
      }

      // Gentle HP regen while alive
      if (sim.hp > 0 && sim.hp < sim.maxHp) {
        sim.hp = Math.min(sim.maxHp, sim.hp + dt * 1.2)
      }
    }

    syncTimer.current += dt
    if (syncTimer.current >= 0.2) {
      pushHudNow()
    }
  })

  return null
}

function fmtAfkTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h} h ${m} min`
  if (m > 0) return `${m} min ${sec} s`
  return `${sec} s`
}

function fmtRunTime(sec: number) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function OpenWorldScene3D({
  hideout,
  heroes,
  activeHeroId,
  onMobKill,
  onMineHit,
  onStartAfkMining,
  onCollectAfkMining,
  onReturnToBase,
  busy,
  now,
}: Props) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [chunkX, setChunkX] = useState(() => hideout.worldMining?.chunkX ?? 0)
  const [chunkY, setChunkY] = useState(() => hideout.worldMining?.chunkY ?? 0)
  const [zoom, setZoom] = useState(1.02)
  const [pixelMode, setPixelMode] = useState<'retro' | 'crisp' | 'hd'>('retro')
  const activeHeroRow = useMemo(() => heroes.find((r) => r.hero.id === activeHeroId) ?? heroes[0] ?? null, [heroes, activeHeroId])
  const heroDraft = activeHeroRow?.draft ?? starterDraft
  const assembled = useMemo(() => assembleCard(heroDraft), [heroDraft])
  const baseMaxHp = Math.max(85, assembled.stats.vitality)
  const baseAtk = Math.max(14, assembled.stats.attack)
  const heroSpell = useMemo(() => worldElementSpell(assembled.element?.label), [assembled.element?.label])

  const [hud, setHud] = useState(() => ({
    cdElem: 0,
    cdUlt: 0,
    hp: baseMaxHp,
    maxHp: baseMaxHp,
    xp: 0,
    xpNext: 24,
    level: 1,
    runKills: 0,
    runSeconds: 0,
    dead: false,
  }))
  const [levelChoices, setLevelChoices] = useState<UpgradeDef[] | null>(null)
  const [upgradeSnap, setUpgradeSnap] = useState<UpgradeState>(() => freshUpgrades())
  const [selectedNodeKind, setSelectedNodeKind] = useState<'shards' | 'ore' | 'dust'>('shards')
  const [combatLog, setCombatLog] = useState('🔫 Autoshooter aktiivinen! Liiku WASD/klikkaamalla, kerää XP-kristallit & valitse roguelike-päivitykset!')

  const chunk = useMemo(() => describeOpenWorldChunk(chunkX, chunkY), [chunkX, chunkY])
  const biome = WORLD_BIOMES[chunk.biomeId as keyof typeof WORLD_BIOMES] ?? WORLD_BIOMES.forest
  const afkPending = useMemo(() => pendingAfkMiningYield(hideout, now), [hideout, now])
  const isAfkHere = Boolean(
    hideout.worldMining &&
    hideout.worldMining.chunkX === chunkX &&
    hideout.worldMining.chunkY === chunkY,
  )
  const afkNodePos = useMemo<[number, number] | null>(() => {
    if (!isAfkHere || !hideout.worldMining) return null
    const found = chunk.nodes.find((n) => n.kind === hideout.worldMining?.nodeKind) ?? chunk.nodes[0]
    return found ? [found.x, found.z] : null
  }, [isAfkHere, hideout.worldMining, chunk.nodes])

  const simRef = useRef<WorldSim>({
    px: 0, pz: 1.2, tx: 0, tz: 1.2, moving: false, yaw: Math.PI, walkAge: 0,
    attackAt: -Infinity, hurtAt: -Infinity, aim: [0, 0.6, -2],
    hp: baseMaxHp, maxHp: baseMaxHp, iFrames: 0,
    xp: 0, xpNext: 24, level: 1, runKills: 0, runSeconds: 0,
    dead: false, paused: false,
    upgrades: freshUpgrades(),
    mobs: Array.from({ length: MAX_WORLD_MOBS }, (_, i) => ({
      active: false, breed: (['mite', 'swarm', 'bat'] as const)[i % 3], elite: false,
      x: 0, z: 0, yaw: 0, hp: 30, maxHp: 30, slowUntil: 0, orbHitAt: 0, phase: 0, age: 0,
    })),
    gems: Array.from({ length: MAX_XP_GEMS }, () => ({ active: false, x: 0, z: 0, value: 6, gold: false })),
    fxQueue: [],
    fxSeq: 0,
    fxDirty: false,
    keys: {},
    spawnCd: 0.4, autoFireCd: 0.35, lightningCd: 1.2, novaCd: 2.0, fireballCd: 1.6,
    cdElem: 0, cdUlt: 0, mineSwingCd: 0, afkAnimCd: 0.4, chunkTransitionLock: 0,
    lastServerKillAt: 0, orbitalAngle: 0,
  })

  // Reset active mobs on chunk change (keep player's roguelike level, upgrades & survival run!)
  useEffect(() => {
    const sim = simRef.current
    for (const m of sim.mobs) m.active = false
    for (const g of sim.gems) g.active = false
    sim.spawnCd = 0.25
  }, [chunkX, chunkY])

  // Pause combat if AFK mining starts; resume when AFK stops
  useEffect(() => {
    if (afkNodePos) {
      setLevelChoices(null)
      simRef.current.paused = false
    }
  }, [afkNodePos])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setZoom((z) => MathUtils.clamp(z + (e.deltaY < 0 ? 0.1 : -0.1), 0.65, 1.8))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  function openLevelUpPicker(newLevel: number) {
    const cur = simRef.current.upgrades
    const pool = ROGUE_UPGRADES.filter((u) => (cur[u.id] ?? 0) < u.maxLvl)
    const shuffled = [...pool].sort(() => Math.random() - 0.5)
    const picks = shuffled.slice(0, 3)
    if (picks.length === 0) {
      simRef.current.hp = Math.min(simRef.current.maxHp, simRef.current.hp + 30)
      simRef.current.paused = false
      setCombatLog(`✨ Taso ${newLevel}! Kaikki taidot tapissa (+30 HP).`)
      return
    }
    setLevelChoices(picks)
    setCombatLog(`🌟 TASO ${newLevel}! Valitse yksi Roguelike-päivitys!`)
  }

  function pickUpgrade(up: UpgradeDef) {
    const sim = simRef.current
    const nextLvl = Math.min(up.maxLvl, (sim.upgrades[up.id] ?? 0) + 1)
    sim.upgrades[up.id] = nextLvl
    if (up.id === 'magnet') {
      sim.maxHp += 25
      sim.hp = Math.min(sim.maxHp, sim.hp + 25)
    }
    sim.paused = false
    setUpgradeSnap({ ...sim.upgrades })
    setLevelChoices(null)
    setCombatLog(`${up.icon} ${up.name} Lv.${nextLvl} aktivoitu!`)
  }

  function restartRun() {
    const sim = simRef.current
    sim.maxHp = baseMaxHp
    sim.hp = baseMaxHp
    sim.xp = 0
    sim.xpNext = 24
    sim.level = 1
    sim.runKills = 0
    sim.runSeconds = 0
    sim.dead = false
    sim.paused = false
    sim.px = 0
    sim.pz = 1.2
    sim.tx = 0
    sim.tz = 1.2
    sim.upgrades = freshUpgrades()
    for (const m of sim.mobs) m.active = false
    for (const g of sim.gems) g.active = false
    setUpgradeSnap(freshUpgrades())
    setLevelChoices(null)
    setHud((h) => ({ ...h, hp: baseMaxHp, maxHp: baseMaxHp, xp: 0, xpNext: 24, level: 1, runKills: 0, runSeconds: 0, dead: false }))
    setCombatLog('🔄 Uusi Bullet Heaven -juoksu alkoi! Väistele laumoja ja kerää XP-kristallit!')
  }

  function spawnManualFx(x: number, z: number, effect: string, palette: PatchFxSpec['palette'], size: PatchFxSpec['size'] = 'medium', groundPlane = false) {
    pushWorldFx(simRef.current, { effect, palette, position: [x, groundPlane ? 0.28 : 0.48, z], size, groundPlane }, 950, true)
  }

  function castCardSkill(slotIndex: 2 | 3) {
    const sim = simRef.current
    if (afkNodePos || sim.dead || sim.paused) return
    if (slotIndex === 2 && sim.cdElem > 0) return
    if (slotIndex === 3 && sim.cdUlt > 0) return

    const activeMobs = sim.mobs.filter((m) => m.active)
    if (activeMobs.length === 0) return
    const mightMul = 1 + sim.upgrades.might * 0.26
    const nearest = activeMobs.reduce((a, b) =>
      Math.hypot(a.x - sim.px, a.z - sim.pz) < Math.hypot(b.x - sim.px, b.z - sim.pz) ? a : b,
    )
    sim.attackAt = performance.now()
    sim.aim = [nearest.x, 0.5, nearest.z]

    if (slotIndex === 2) {
      sim.cdElem = 4.0
      const dmg = Math.round(baseAtk * 1.85 * mightMul)
      spawnManualFx(nearest.x, nearest.z, heroSpell.aoe, heroSpell.palette, 'large', heroSpell.aoe === 'ice/frost-nova')
      for (const m of activeMobs) {
        if (Math.hypot(m.x - nearest.x, m.z - nearest.z) <= 2.6) {
          m.hp -= dmg
          m.slowUntil = performance.now() + 3000
          if (m.hp <= 0) {
            m.active = false
            sim.runKills += 1
            const g = sim.gems.find((x) => !x.active)
            if (g) { g.active = true; g.x = m.x; g.z = m.z; g.value = m.elite ? 18 : 6; g.gold = m.elite }
          }
        }
      }
      setCombatLog(`✨ ${assembled.element?.label ?? 'Elementti'}-aalto (-${dmg} vah.)!`)
    } else {
      sim.cdUlt = 9.0
      const dmg = Math.round(baseAtk * 2.9 * mightMul)
      spawnManualFx(sim.px, sim.pz, 'holy/heal-aoe', 'gold', 'large', false)
      spawnManualFx(sim.px, sim.pz, 'holy/heal', 'heal', 'medium', false)
      sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.28))
      setHud((h) => ({ ...h, hp: Math.round(sim.hp), maxHp: sim.maxHp }))
      for (const m of activeMobs) {
        if (Math.hypot(m.x - sim.px, m.z - sim.pz) <= 5.6) {
          m.hp -= dmg
          m.slowUntil = performance.now() + 3000
          if (m.hp <= 0) {
            m.active = false
            sim.runKills += 1
            const g = sim.gems.find((x) => !x.active)
            if (g) { g.active = true; g.x = m.x; g.z = m.z; g.value = m.elite ? 18 : 6; g.gold = m.elite }
          }
        }
      }
      setCombatLog(`🌟 ${assembled.ultimateName || 'Usvapurkaus'} laukaistu (-${dmg} aluevah. & +28% HP)!`)
    }
  }

  function mineNode(node: { kind: string; name: string; x: number; z: number }) {
    const sim = simRef.current
    const kind = node.kind as 'shards' | 'ore' | 'dust'
    setSelectedNodeKind(kind)
    sim.tx = node.x + 0.65
    sim.tz = node.z + 0.35
    sim.yaw = Math.atan2(node.x - sim.px, node.z - sim.pz)
    if (sim.mineSwingCd > 0) return
    sim.mineSwingCd = 2.6
    sim.attackAt = performance.now()
    sim.aim = [node.x, 0.55, node.z]
    const pal: PatchFxSpec['palette'] = kind === 'shards' ? 'own' : kind === 'ore' ? 'gold' : 'arcane'
    spawnManualFx(node.x, node.z, 'arcane/star-nova', pal, 'small', false)
    setCombatLog(`⛏️ Louhit kohdetta ${node.name}!`)
    onMineHit(chunkX, chunkY, kind)
  }

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return
      simRef.current.keys[e.code] = true
      if (e.key === '2') castCardSkill(2)
      if (e.key === '3') castCardSkill(3)
    }
    const onUp = (e: KeyboardEvent) => { simRef.current.keys[e.code] = false }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunkX, chunkY, assembled, afkNodePos])

  const canvasDpr = pixelMode === 'retro' ? 0.56 : pixelMode === 'crisp' ? 0.82 : 1.15
  const xpPct = Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpNext)) * 100))
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)))
  const activeUpgrades = ROGUE_UPGRADES.filter((u) => (upgradeSnap[u.id] ?? 0) > 0)

  return (
    <div className="openworld-wrap">
      {hideout.worldMining && (
        <div className="hideout-quest-banner is-ready">
          <div className="hideout-quest-main">
            <span className="hideout-quest-badge">⛏️ AFK-LOUHINTA KÄYNNISSÄ (Rauhallinen tila)</span>
            <div>
              <strong>
                {hideout.worldMining.heroName} louhii kohdetta {hideout.worldMining.nodeName} ruudussa ({hideout.worldMining.chunkX}, {hideout.worldMining.chunkY})
              </strong>
              <p>
                Auto-ampuja on tauolla louhinnan ajan! Kertynyt ({fmtAfkTime(afkPending.elapsedMs)}): +{afkPending.shards}💎 · +{afkPending.ore}🪨 · +{afkPending.dust}✨ · +{(afkPending.goldCents / 100).toFixed(2).replace('.', ',')} 🪙
              </p>
            </div>
          </div>
          <div className="hideout-quest-actions">
            {!isAfkHere && (
              <button
                type="button"
                className="hideout-action-btn"
                onClick={() => { setChunkX(hideout.worldMining!.chunkX); setChunkY(hideout.worldMining!.chunkY) }}
              >
                📍 Siirry hahmon luo
              </button>
            )}
            <button type="button" className="hideout-action-btn is-highlight" disabled={busy} onClick={() => void onCollectAfkMining(false)}>
              🎒 Kerää & jatka
            </button>
            <button type="button" className="hideout-action-btn" disabled={busy} onClick={() => void onCollectAfkMining(true)}>
              ⏹️ Lopeta louhinta (Taistelutila)
            </button>
          </div>
        </div>
      )}

      <div ref={stageRef} className="hideout-stage-wrap hideout-stage-3d">
        {/* Vampire Survivors top XP Bar + Prominent Player HP Bar */}
        {!afkNodePos && (
          <div className="survivor-xp-bar" aria-label={`Taso ${hud.level}, XP ${hud.xp}/${hud.xpNext}`}>
            <div className="survivor-xp-fill" style={{ width: `${xpPct}%` }} />
            <span className="survivor-xp-label">
              LV.{hud.level} · XP {hud.xp}/{hud.xpNext} · ⏱️ {fmtRunTime(hud.runSeconds)} · 💀 {hud.runKills}
            </span>
          </div>
        )}
        <div
          className={`survivor-hp-bar${hpPct <= 35 ? ' is-low' : ''}`}
          style={{ top: afkNodePos ? 0 : 22 }}
          aria-label={`Pelaajan elämä ${hud.hp} / ${hud.maxHp} HP`}
        >
          <div
            className="survivor-hp-fill"
            style={{
              width: `${hpPct}%`,
              background: hpPct > 55
                ? 'linear-gradient(90deg, #1ea85c, #4ff29b)'
                : hpPct > 28
                  ? 'linear-gradient(90deg, #c97a16, #ffd24c)'
                  : 'linear-gradient(90deg, #a81c2c, #ff4d61)',
            }}
          />
          <span className="survivor-hp-label">
            ❤️ {assembled.name} · {hud.hp} / {hud.maxHp} HP ({hpPct}%)
          </span>
        </div>

        <WorldErrorBoundary fallback={<div className="hideout-webgl-fallback">Avoimen maailman 3D-näkymä ei käynnistynyt (tarkista WebGL2).</div>}>
          <Canvas
            className="hideout-canvas-3d"
            style={{ imageRendering: pixelMode === 'hd' ? 'auto' : 'pixelated' }}
            dpr={canvasDpr}
            camera={{ position: [0, 9, 10], fov: 38, near: 0.2, far: 80 }}
            gl={{ antialias: false, powerPreference: 'high-performance' }}
          >
            <color attach="background" args={[biome.sky]} />
            <fog attach="fog" args={[biome.sky, 16, 34]} />
            <ambientLight intensity={1.15} />
            <directionalLight position={[4, 10, 6]} intensity={1.68} color="#ffe7c4" />

            <WorldCameraFollow simRef={simRef} zoom={zoom} />
            <OpenWorldSimLoop
              simRef={simRef}
              afkNodePos={afkNodePos}
              danger={chunk.danger}
              baseAtk={baseAtk}
              baseCrit={assembled.stats.critical}
              heroElement={assembled.element?.label}
              onMobReward={(elite, breed) => {
                setCombatLog(`⚔️ ${elite ? 'Eliitti-' : ''}${breed === 'swarm' ? 'Varjolukki' : breed === 'bat' ? 'Yölepakko' : 'Usvasieni'} kaatui! (+${elite ? '0,02' : '0,01'} 🪙 & materiaaleja)`)
                onMobKill(chunkX, chunkY, elite)
              }}
              onLevelUp={openLevelUpPicker}
              onCrossBorder={(dx, dy) => { setChunkX((v) => v + dx); setChunkY((v) => v + dy) }}
              onSyncHud={setHud}
            />

            <ArenaArtLayer kind="table" renderOrder={1} solidSurface>
              <ProceduralChunkMesh cx={chunkX} cy={chunkY} accent={biome.accent} />
            </ArenaArtLayer>

            <ArenaArtLayer kind="actors" renderOrder={2} solidSurface>
              <Suspense fallback={null}>
                <WorldErrorBoundary>
                  <WorldHeroActor draft={heroDraft} simRef={simRef} />
                </WorldErrorBoundary>
              </Suspense>
              <Suspense fallback={null}>
                <WorldErrorBoundary>
                  {Array.from({ length: MAX_WORLD_MOBS }, (_, idx) => (
                    <WorldMobActor key={`wm-${idx}`} index={idx} breed={(['mite', 'swarm', 'bat'] as const)[idx % 3]} simRef={simRef} />
                  ))}
                </WorldErrorBoundary>
              </Suspense>
            </ArenaArtLayer>

            <WorldHeroHpBar simRef={simRef} />
            <WorldFxPool simRef={simRef} />

            {/* Clickable mineable resource nodes */}
            {chunk.nodes.map((node) => {
              const col = node.kind === 'shards' ? '#4ef7dc' : node.kind === 'ore' ? '#ffaa4c' : '#c98aff'
              return (
                <group key={node.id} position={[node.x, 0.22, node.z]}>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={(e) => { e.stopPropagation(); mineNode(node) }}>
                    <ringGeometry args={[0.52, 0.72, 16]} />
                    <meshBasicMaterial color={col} transparent opacity={0.75} depthWrite={false} toneMapped={false} />
                  </mesh>
                  <mesh position={[0, 0.55, 0]} onClick={(e) => { e.stopPropagation(); mineNode(node) }}>
                    <cylinderGeometry args={[0.72, 0.72, 1.3, 8]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                  </mesh>
                </group>
              )
            })}

            {/* Click ground to steer hero (Vampire Survivors kite/move!) */}
            <mesh
              position={[0, 0.05, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              onClick={(e) => {
                if (afkNodePos || simRef.current.dead || simRef.current.paused) return
                const pt = e.point
                const sim = simRef.current
                sim.tx = MathUtils.clamp(pt.x, -6.2, 6.2)
                sim.tz = MathUtils.clamp(pt.z, -4.9, 4.9)
                spawnManualFx(sim.tx, sim.tz, 'arcane/star-nova', 'own', 'small', false)
              }}
            >
              <planeGeometry args={[13.2, 10.6]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </Canvas>
        </WorldErrorBoundary>

        {/* Roguelike Level-Up Upgrade Modal (pauses action cleanly while picking!) */}
        {levelChoices && !afkNodePos && (
          <div className="survivor-modal-backdrop" role="dialog" aria-label="Tasonnousu — valitse päivitys">
            <div className="survivor-modal">
              <h3>🌟 TASO {hud.level} — VALITSE PÄIVITYS</h3>
              <div className="survivor-cards">
                {levelChoices.map((up) => {
                  const nextLvl = (upgradeSnap[up.id] ?? 0) + 1
                  return (
                    <button key={up.id} type="button" className="survivor-card" onClick={() => pickUpgrade(up)}>
                      <span className="survivor-card-icon">{up.icon}</span>
                      <strong>{up.name}</strong>
                      <small className="survivor-card-lvl">Lv.{nextLvl}/{up.maxLvl}</small>
                      <p>{up.desc(nextLvl)}</p>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Game Over Run Summary */}
        {hud.dead && !afkNodePos && (
          <div className="survivor-modal-backdrop" role="dialog" aria-label="Juoksu päättyi">
            <div className="survivor-modal">
              <h3>💀 Kaaduit taistelussa!</h3>
              <p className="survivor-dead-meta">
                Selviytymisaika: <strong>{fmtRunTime(hud.runSeconds)}</strong> · Taso <strong>{hud.level}</strong> · Tapot <strong>{hud.runKills}</strong>
              </p>
              <p className="survivor-dead-sub">Kaikki keräämäsi kolikot, sirpaleet, malmit ja pölyt säilyivät tallessa!</p>
              <button type="button" className="hideout-action-btn is-highlight" onClick={restartRun}>
                🔄 Aloita uusi Bullet Heaven -juoksu
              </button>
            </div>
          </div>
        )}

        {/* Top HUD: Biome, Coordinates, Active Roguelike Arsenal & Return */}
        <div className="hideout-stage-hud-top" style={{ top: afkNodePos ? 30 : 52 }}>
          <button type="button" className="hideout-mini-btn" onClick={onReturnToBase}>
            ← Takaisin Kätköön
          </button>
          <span className="hideout-chip">
            {biome.icon} {biome.name} ({chunkX}, {chunkY}) · Vaara Lv.{chunk.danger}
          </span>
          <span className={`hideout-chip ${hud.hp < hud.maxHp * 0.35 ? 'is-warn' : ''}`}>
            ❤️ {assembled.name}: {hud.hp}/{hud.maxHp} HP
          </span>
          <span className="hideout-chip">
            {afkNodePos ? '⛏️ Louhintatila (ei ammu)' : '🔫 Auto-ampuja ON'}
          </span>
          {activeUpgrades.length > 0 && !afkNodePos && (
            <span className="hideout-chip">
              {activeUpgrades.map((u) => `${u.icon}${upgradeSnap[u.id]}`).join(' ')}
            </span>
          )}
          <div className="hideout-cam-controls">
            <button
              type="button"
              className="hideout-mini-btn"
              onClick={() => setPixelMode((m) => (m === 'retro' ? 'crisp' : m === 'crisp' ? 'hd' : 'retro'))}
            >
              Pix: {pixelMode === 'retro' ? 'Retro' : pixelMode === 'crisp' ? 'Terävä' : 'HD'}
            </button>
            <button type="button" className="hideout-mini-btn" onClick={() => setZoom((z) => Math.min(1.8, z + 0.14))}>+</button>
            <button type="button" className="hideout-mini-btn" onClick={() => setZoom((z) => Math.max(0.65, z - 0.14))}>−</button>
          </div>
        </div>

        {/* Cardinal Chunk Compass */}
        <div className="openworld-compass" aria-label="Siirry seuraavaan alueeseen">
          <button type="button" className="hideout-mini-btn" onClick={() => setChunkY((y) => y - 1)}>▲ P</button>
          <div className="openworld-compass-mid">
            <button type="button" className="hideout-mini-btn" onClick={() => setChunkX((x) => x - 1)}>◀ L</button>
            <button type="button" className="hideout-mini-btn" onClick={() => { setChunkX(0); setChunkY(0) }}>0,0</button>
            <button type="button" className="hideout-mini-btn" onClick={() => setChunkX((x) => x + 1)}>I ▶</button>
          </div>
          <button type="button" className="hideout-mini-btn" onClick={() => setChunkY((y) => y + 1)}>▼ E</button>
        </div>

        {/* Bottom Skill Bar: Auto-Shooter indicator + Bonus Card Skills [2][3] + AFK Mining toggle */}
        <div className="openworld-skillbar">
          <button type="button" className="openworld-skill-btn" disabled={Boolean(afkNodePos) || hud.cdElem > 0.05} onClick={() => castCardSkill(2)}>
            <strong>[2] ✨ {assembled.element?.label ?? 'Elementti'}</strong>
            <small>{hud.cdElem > 0.05 ? `${hud.cdElem.toFixed(1)} s` : 'Alue + hidastus'}</small>
          </button>
          <button type="button" className="openworld-skill-btn is-ult" disabled={Boolean(afkNodePos) || hud.cdUlt > 0.05} onClick={() => castCardSkill(3)}>
            <strong>[3] 🌟 {assembled.ultimateName || 'Usvapurkaus'}</strong>
            <small>{hud.cdUlt > 0.05 ? `${hud.cdUlt.toFixed(1)} s` : 'Iso alue + parannus'}</small>
          </button>
          <button
            type="button"
            className="openworld-skill-btn is-afk"
            disabled={busy}
            onClick={() => void onStartAfkMining(chunkX, chunkY, selectedNodeKind)}
          >
            <strong>⛏️ Jätä louhimaan (AFK)</strong>
            <small>
              {selectedNodeKind === 'shards' ? '💎 Sirpalekivi' : selectedNodeKind === 'ore' ? '🪨 Malmisuoni' : '✨ Riimukristalli'} · pysäyttää taistelun!
            </small>
          </button>
        </div>
      </div>

      <div className="hideout-passive-bar">
        <span>{combatLog}</span>
        <div className="hideout-ship-actions">
          {chunk.nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              className={`hideout-mini-btn ${selectedNodeKind === node.kind ? 'is-active' : ''}`}
              onClick={() => mineNode(node)}
            >
              ⛏️ {node.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
