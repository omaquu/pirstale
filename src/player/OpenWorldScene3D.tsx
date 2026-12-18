import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { FileLoader, MathUtils, Vector3, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { assembleCard, type Draft, type HideoutState } from '../cards/card'
import { freshCondition, starterDraft } from '../cards/equipment.mjs'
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

type WorldMob = {
  active: boolean
  respawnIn: number
  breed: Exclude<Breed, 'boss'>
  elite: boolean
  homeX: number
  homeZ: number
  x: number
  z: number
  yaw: number
  hp: number
  maxHp: number
  slowUntil: number
  phase: number
  age: number
}

type FxBolt = {
  active: boolean
  sx: number
  sy: number
  sz: number
  tx: number
  ty: number
  tz: number
  progress: number
  color: string
  scale: number
}

type FxRing = {
  active: boolean
  x: number
  y: number
  z: number
  age: number
  color: string
  maxRadius: number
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
  aim: [number, number, number]
  hp: number
  maxHp: number
  mobs: WorldMob[]
  bolts: FxBolt[]
  rings: FxRing[]
  keys: Record<string, boolean>
  cdBasic: number
  cdElem: number
  cdUlt: number
  mineSwingCd: number
  afkAnimCd: number
  chunkTransitionLock: number
}

const MAX_WORLD_MOBS = 6
const FX_BOLTS = 12
const FX_RINGS = 8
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

  // Floating chunk rock edge thickness
  s.block([0, -0.42, 5.22], [13.1, 0.84, 0.32], [0x131920, 0x202b36], { step: 0.24 })
  s.block([-6.52, -0.42, 0], [0.32, 0.84, 10.5], [0x131920, 0x202b36], { step: 0.24 })
  s.block([6.52, -0.42, 0], [0.32, 0.84, 10.5], [0x131920, 0x202b36], { step: 0.24 })

  // 2. Procedural Nordic pine trees / rock outcrops around perimeter
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (s.rand() - 0.5) * 0.25
    const rx = Math.cos(a) * (5.2 + s.rand() * 0.7)
    const rz = Math.sin(a) * (4.1 + s.rand() * 0.6)
    // Keep cardinal exit gaps clear so players see chunk transitions!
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

  // 3. 4 Glowing Mineable Resource Nodes!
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

  // Cardinal exit beacons
  for (const [gx, gz] of [[0, -4.95], [0, 4.95], [-6.25, 0], [6.25, 0]]) {
    s.dot([gx, 0.26, gz], [0, 1, 0], 0.16, 0x7efce4, { emissive: 1.4, group: JACKPOT_GROUPS.BULBS })
  }

  const built = s.finish(new Set([JACKPOT_GROUPS.BULBS, JACKPOT_GROUPS.SIGN]))
  if (CHUNK_CLOUD_CACHE.size >= 12) {
    const oldest = CHUNK_CLOUD_CACHE.keys().next().value
    if (oldest) { CHUNK_CLOUD_CACHE.delete(oldest) }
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
    node.scale.setScalar(m.elite ? 1.48 : 1.0)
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

function WorldFxPool({ simRef }: { simRef: React.RefObject<WorldSim> }) {
  const boltRefs = useRef<(Mesh | null)[]>([])
  const ringRefs = useRef<(Mesh | null)[]>([])

  useFrame(() => {
    const sim = simRef.current
    for (let i = 0; i < FX_BOLTS; i++) {
      const mesh = boltRefs.current[i]
      const b = sim.bolts[i]
      if (!mesh || !b) continue
      mesh.visible = b.active
      if (!b.active) continue
      mesh.position.set(
        MathUtils.lerp(b.sx, b.tx, b.progress),
        MathUtils.lerp(b.sy, b.ty, b.progress) + Math.sin(b.progress * Math.PI) * 0.4,
        MathUtils.lerp(b.sz, b.tz, b.progress),
      )
      mesh.scale.setScalar(b.scale)
      ;(mesh.material as MeshBasicMaterial).color.set(b.color)
    }
    for (let i = 0; i < FX_RINGS; i++) {
      const mesh = ringRefs.current[i]
      const r = sim.rings[i]
      if (!mesh || !r) continue
      mesh.visible = r.active
      if (!r.active) continue
      const p = r.age / 0.5
      mesh.position.set(r.x, r.y, r.z)
      mesh.scale.setScalar(Math.max(0.1, p * r.maxRadius))
      const mat = mesh.material as MeshBasicMaterial
      mat.color.set(r.color)
      mat.opacity = Math.max(0, (1 - p) * 0.82)
    }
  })

  return (
    <group>
      {Array.from({ length: FX_BOLTS }, (_, i) => (
        <mesh key={`wb-${i}`} ref={(el) => { boltRefs.current[i] = el }} visible={false}>
          <octahedronGeometry args={[0.15, 0]} />
          <meshBasicMaterial color="#6effe4" toneMapped={false} />
        </mesh>
      ))}
      {Array.from({ length: FX_RINGS }, (_, i) => (
        <mesh key={`wr-${i}`} ref={(el) => { ringRefs.current[i] = el }} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.45, 1, 24]} />
          <meshBasicMaterial color="#6effe4" transparent opacity={0.8} depthWrite={false} toneMapped={false} />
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
  onCrossBorder,
  onSyncCooldowns,
}: {
  simRef: React.RefObject<WorldSim>
  afkNodePos: [number, number] | null
  onCrossBorder: (dx: number, dy: number) => void
  onSyncCooldowns: (cdElem: number, cdUlt: number, hp: number, maxHp: number) => void
}) {
  const syncTimer = useRef(0)

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDt))
    const clockMs = clock.getElapsedTime() * 1000
    const msNow = performance.now()
    const sim = simRef.current

    sim.cdBasic = Math.max(0, sim.cdBasic - dt)
    sim.cdElem = Math.max(0, sim.cdElem - dt)
    sim.cdUlt = Math.max(0, sim.cdUlt - dt)
    sim.mineSwingCd = Math.max(0, sim.mineSwingCd - dt)
    sim.chunkTransitionLock = Math.max(0, sim.chunkTransitionLock - dt)

    // AFK Mining visual loop: hero stands next to crystal vein and swings rhythmically!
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
          const r = sim.rings.find((x) => !x.active)
          if (r) { r.active = true; r.x = nx; r.y = 0.4; r.z = nz; r.age = 0; r.color = '#7efce4'; r.maxRadius = 0.9 }
          sim.afkAnimCd = 1.65
        }
      }
    } else {
      // WASD / Arrow keys OR click-to-move!
      let vx = 0
      let vz = 0
      if (sim.keys.KeyW || sim.keys.ArrowUp) vz -= 1
      if (sim.keys.KeyS || sim.keys.ArrowDown) vz += 1
      if (sim.keys.KeyA || sim.keys.ArrowLeft) vx -= 1
      if (sim.keys.KeyD || sim.keys.ArrowRight) vx += 1

      if (vx !== 0 || vz !== 0) {
        const len = Math.hypot(vx, vz)
        sim.px += (vx / len) * 3.8 * dt
        sim.pz += (vz / len) * 3.8 * dt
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
          const step = Math.min(dist, 3.8 * dt)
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
    }

    // Gentle HP regen while exploring
    if (sim.hp < sim.maxHp) sim.hp = Math.min(sim.maxHp, sim.hp + dt * 3.5)

    // Roaming mobs patrol & gently chase when player gets near
    for (const m of sim.mobs) {
      if (!m.active) {
        m.respawnIn -= dt
        if (m.respawnIn <= 0) {
          m.active = true
          m.hp = m.maxHp
          m.x = m.homeX
          m.z = m.homeZ
        }
        continue
      }
      m.age += dt
      const slowed = msNow < m.slowUntil ? 0.5 : 1.0
      m.phase += dt * 4.2 * slowed
      const toPlayerDist = Math.hypot(sim.px - m.x, sim.pz - m.z)
      if (!afkNodePos && toPlayerDist < 3.4 && toPlayerDist > 0.85) {
        const spd = (m.breed === 'bat' ? 1.15 : 0.82) * slowed
        const dx = sim.px - m.x
        const dz = sim.pz - m.z
        m.x += (dx / toPlayerDist) * spd * dt
        m.z += (dz / toPlayerDist) * spd * dt
        m.yaw = Math.atan2(dx, dz)
      } else {
        // Gentle idle wander near home spot
        const wx = m.homeX + Math.cos(m.age * 0.6) * 0.75
        const wz = m.homeZ + Math.sin(m.age * 0.5) * 0.75
        const dx = wx - m.x
        const dz = wz - m.z
        const d = Math.hypot(dx, dz)
        if (d > 0.1) {
          m.x += (dx / d) * 0.45 * dt
          m.z += (dz / d) * 0.45 * dt
          m.yaw = Math.atan2(dx, dz)
        }
      }
    }

    for (const b of sim.bolts) {
      if (!b.active) continue
      b.progress += dt * 4.8
      if (b.progress >= 1) b.active = false
    }
    for (const r of sim.rings) {
      if (!r.active) continue
      r.age += dt
      if (r.age >= 0.5) r.active = false
    }

    syncTimer.current += dt
    if (syncTimer.current >= 0.25) {
      syncTimer.current = 0
      onSyncCooldowns(sim.cdElem, sim.cdUlt, Math.round(sim.hp), sim.maxHp)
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
  const [zoom, setZoom] = useState(1.05)
  const [pixelMode, setPixelMode] = useState<'retro' | 'crisp' | 'hd'>('retro')
  const [cdElem, setCdElem] = useState(0)
  const [cdUlt, setCdUlt] = useState(0)
  const [heroHp, setHeroHp] = useState(100)
  const [heroMaxHp, setHeroMaxHp] = useState(100)
  const [selectedNodeKind, setSelectedNodeKind] = useState<'shards' | 'ore' | 'dust'>('shards')
  const [combatLog, setCombatLog] = useState('Liiku WASD / klikkaamalla. Klikkaa mobeja tai käytä korttisi skillejä [1][2][3]!')

  const activeHeroRow = useMemo(() => heroes.find((r) => r.hero.id === activeHeroId) ?? heroes[0] ?? null, [heroes, activeHeroId])
  const heroDraft = activeHeroRow?.draft ?? starterDraft
  const assembled = useMemo(() => assembleCard(heroDraft), [heroDraft])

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
    attackAt: -Infinity, aim: [0, 0.6, -2], hp: assembled.stats.vitality, maxHp: assembled.stats.vitality,
    mobs: Array.from({ length: MAX_WORLD_MOBS }, (_, i) => ({
      active: false, respawnIn: 0, breed: (['mite', 'swarm', 'bat'] as const)[i % 3], elite: false,
      homeX: 0, homeZ: 0, x: 0, z: 0, yaw: 0, hp: 40, maxHp: 40, slowUntil: 0, phase: 0, age: 0,
    })),
    bolts: Array.from({ length: FX_BOLTS }, () => ({
      active: false, sx: 0, sy: 0, sz: 0, tx: 0, ty: 0, tz: 0, progress: 0, color: '#6effe4', scale: 1,
    })),
    rings: Array.from({ length: FX_RINGS }, () => ({
      active: false, x: 0, y: 0, z: 0, age: 0, color: '#6effe4', maxRadius: 1,
    })),
    keys: {},
    cdBasic: 0, cdElem: 0, cdUlt: 0, mineSwingCd: 0, afkAnimCd: 0.4, chunkTransitionLock: 0,
  })

  // Populate chunk mobs whenever (chunkX, chunkY) changes
  useEffect(() => {
    const sim = simRef.current
    sim.maxHp = assembled.stats.vitality
    sim.hp = assembled.stats.vitality
    for (let i = 0; i < MAX_WORLD_MOBS; i++) {
      const def = chunk.mobs[i]
      const slot = sim.mobs[i]
      if (def) {
        slot.active = true
        slot.respawnIn = 0
        slot.breed = def.breed as Exclude<Breed, 'boss'>
        slot.elite = def.elite
        slot.homeX = def.x
        slot.homeZ = def.z
        slot.x = def.x
        slot.z = def.z
        slot.hp = def.maxHp
        slot.maxHp = def.maxHp
        slot.slowUntil = 0
      } else {
        slot.active = false
        slot.respawnIn = 999
      }
    }
  }, [chunk, assembled.stats.vitality])

  // Mouse wheel zoom + keyboard WASD / [1][2][3] skills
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

  function fireBolt(tx: number, tz: number, color: string, scale = 1.1) {
    const sim = simRef.current
    const b = sim.bolts.find((x) => !x.active)
    if (!b) return
    b.active = true
    b.sx = sim.px; b.sy = 0.95; b.sz = sim.pz
    b.tx = tx; b.ty = 0.45; b.tz = tz
    b.progress = 0; b.color = color; b.scale = scale
  }

  function fireRing(x: number, z: number, color: string, maxRadius = 1.5) {
    const sim = simRef.current
    const r = sim.rings.find((x) => !x.active)
    if (!r) return
    r.active = true; r.x = x; r.y = 0.3; r.z = z; r.age = 0; r.color = color; r.maxRadius = maxRadius
  }

  function hitMob(m: WorldMob, dmg: number, color: string, slow = false) {
    m.hp -= dmg
    if (slow) m.slowUntil = performance.now() + 3000
    if (m.hp <= 0) {
      m.active = false
      m.respawnIn = 8.5
      fireRing(m.x, m.z, m.elite ? '#ffe066' : color, m.elite ? 2.1 : 1.35)
      setCombatLog(`⚔️ Kaadoit ${m.elite ? 'Eliitti-' : ''}${m.breed === 'swarm' ? 'Varjolukin' : m.breed === 'bat' ? 'Yölepakon' : 'Usvasienen'}! (+${m.elite ? '0,02' : '0,01'} 🪙 & materiaaleja)`)
      onMobKill(chunkX, chunkY, m.elite)
    }
  }

  function castSkill(slotIndex: 1 | 2 | 3, forcedTarget?: WorldMob) {
    const sim = simRef.current
    if (slotIndex === 1 && sim.cdBasic > 0) return
    if (slotIndex === 2 && sim.cdElem > 0) return
    if (slotIndex === 3 && sim.cdUlt > 0) return

    const activeMobs = sim.mobs.filter((m) => m.active)
    if (activeMobs.length === 0) {
      setCombatLog('Alueella ei ole juuri nyt eläviä mobeja — odota hetki tai siirry uuteen ruutuun!')
      return
    }
    let target = forcedTarget && forcedTarget.active ? forcedTarget : activeMobs[0]
    if (!forcedTarget) {
      let bestD = Infinity
      for (const m of activeMobs) {
        const d = Math.hypot(m.x - sim.px, m.z - sim.pz)
        if (d < bestD) { bestD = d; target = m }
      }
    }

    sim.yaw = Math.atan2(target.x - sim.px, target.z - sim.pz)
    sim.aim = [target.x, 0.5, target.z]
    sim.attackAt = performance.now()
    const baseAtk = Math.max(14, assembled.stats.attack)
    const elemColor = assembled.element?.color ?? '#6effe4'

    if (slotIndex === 1) {
      sim.cdBasic = 0.65
      const crit = Math.random() * 100 < assembled.stats.critical
      const dmg = Math.round(baseAtk * (crit ? 1.6 : 1.0))
      fireBolt(target.x, target.z, crit ? '#ffe26b' : elemColor, crit ? 1.35 : 1.0)
      hitMob(target, dmg, elemColor, false)
    } else if (slotIndex === 2) {
      sim.cdElem = 4.2
      const dmg = Math.round(baseAtk * 1.75)
      fireBolt(target.x, target.z, elemColor, 1.55)
      fireRing(target.x, target.z, elemColor, 2.2)
      for (const m of activeMobs) {
        if (Math.hypot(m.x - target.x, m.z - target.z) <= 2.4) hitMob(m, dmg, elemColor, true)
      }
      setCombatLog(`✨ ${assembled.element?.label ?? 'Elementti'}-isku osui (-${dmg} vahinkoa & hidastus)!`)
    } else {
      sim.cdUlt = 9.5
      const dmg = Math.round(baseAtk * 2.65)
      fireRing(sim.px, sim.pz, '#ffe066', 4.6)
      sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * 0.25))
      for (const m of activeMobs) {
        if (Math.hypot(m.x - sim.px, m.z - sim.pz) <= 5.5) hitMob(m, dmg, '#ffe066', true)
      }
      setCombatLog(`🌟 ${assembled.ultimateName || 'Usvapurkaus'} laukaistu! (-${dmg} aluevahinkoa)`)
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
    const col = kind === 'shards' ? '#4ef7dc' : kind === 'ore' ? '#ffaa4c' : '#c98aff'
    fireRing(node.x, node.z, col, 1.35)
    setCombatLog(`⛏️ Louhit kohdetta ${node.name}!`)
    onMineHit(chunkX, chunkY, kind)
  }

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return
      simRef.current.keys[e.code] = true
      if (e.key === '1') castSkill(1)
      if (e.key === '2') castSkill(2)
      if (e.key === '3') castSkill(3)
    }
    const onUp = (e: KeyboardEvent) => { simRef.current.keys[e.code] = false }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunkX, chunkY, assembled])

  const canvasDpr = pixelMode === 'retro' ? 0.56 : pixelMode === 'crisp' ? 0.82 : 1.15

  return (
    <div className="openworld-wrap">
      {hideout.worldMining && (
        <div className="hideout-quest-banner is-ready">
          <div className="hideout-quest-main">
            <span className="hideout-quest-badge">⛏️ AFK-LOUHINTA KÄYNNISSÄ</span>
            <div>
              <strong>
                {hideout.worldMining.heroName} louhii kohdetta {hideout.worldMining.nodeName} ruudussa ({hideout.worldMining.chunkX}, {hideout.worldMining.chunkY})
              </strong>
              <p>
                Voit sulkea selaimen! Kertynyt ({fmtAfkTime(afkPending.elapsedMs)}): +{afkPending.shards}💎 · +{afkPending.ore}🪨 · +{afkPending.dust}✨ · +{(afkPending.goldCents / 100).toFixed(2).replace('.', ',')} 🪙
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
            <button
              type="button"
              className="hideout-action-btn is-highlight"
              disabled={busy}
              onClick={() => void onCollectAfkMining(false)}
            >
              🎒 Kerää & jatka
            </button>
            <button
              type="button"
              className="hideout-action-btn"
              disabled={busy}
              onClick={() => void onCollectAfkMining(true)}
            >
              ⏹️ Kerää & lopeta
            </button>
          </div>
        </div>
      )}

      <div ref={stageRef} className="hideout-stage-wrap hideout-stage-3d">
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
              onCrossBorder={(dx, dy) => { setChunkX((v) => v + dx); setChunkY((v) => v + dy) }}
              onSyncCooldowns={(eCd, uCd, hp, mhp) => { setCdElem(eCd); setCdUlt(uCd); setHeroHp(hp); setHeroMaxHp(mhp) }}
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

            {/* Click ground to move OR click near a mob to attack it! */}
            <mesh
              position={[0, 0.05, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              onClick={(e) => {
                const pt = e.point
                const sim = simRef.current
                let clickedMob: WorldMob | undefined
                let best = 1.45
                for (const m of sim.mobs) {
                  if (!m.active) continue
                  const d = Math.hypot(m.x - pt.x, m.z - pt.z)
                  if (d < best) { best = d; clickedMob = m }
                }
                if (clickedMob) {
                  castSkill(1, clickedMob)
                } else if (!afkNodePos) {
                  sim.tx = MathUtils.clamp(pt.x, -6.2, 6.2)
                  sim.tz = MathUtils.clamp(pt.z, -4.9, 4.9)
                  fireRing(sim.tx, sim.tz, '#7efce4', 0.65)
                }
              }}
            >
              <planeGeometry args={[13.2, 10.6]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </Canvas>
        </WorldErrorBoundary>

        {/* Top HUD: Biome, Coordinates, Danger, Hero HP & Return to Base */}
        <div className="hideout-stage-hud-top">
          <button type="button" className="hideout-mini-btn" onClick={onReturnToBase}>
            ← Takaisin Kätköön
          </button>
          <span className="hideout-chip">
            {biome.icon} {biome.name} ({chunkX}, {chunkY}) · Vaara Lv.{chunk.danger}
          </span>
          <span className="hideout-chip">
            ❤️ {assembled.name}: {heroHp}/{heroMaxHp} HP · ⚔️ {assembled.stats.attack}
          </span>
          <span className="hideout-chip">💀 Tapot: {hideout.worldKills ?? 0}</span>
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

        {/* Cardinal Chunk Compass on bottom-right */}
        <div className="openworld-compass" aria-label="Siirry seuraavaan alueeseen">
          <button type="button" className="hideout-mini-btn" onClick={() => setChunkY((y) => y - 1)}>▲ P</button>
          <div className="openworld-compass-mid">
            <button type="button" className="hideout-mini-btn" onClick={() => setChunkX((x) => x - 1)}>◀ L</button>
            <button type="button" className="hideout-mini-btn" onClick={() => { setChunkX(0); setChunkY(0) }}>0,0</button>
            <button type="button" className="hideout-mini-btn" onClick={() => setChunkX((x) => x + 1)}>I ▶</button>
          </div>
          <button type="button" className="hideout-mini-btn" onClick={() => setChunkY((y) => y + 1)}>▼ E</button>
        </div>

        {/* Bottom ARPG Card Skill Bar + Leave Hero AFK Mining button */}
        <div className="openworld-skillbar">
          <button type="button" className="openworld-skill-btn" onClick={() => castSkill(1)}>
            <strong>[1] ⚔️ Perusisku</strong>
            <small>{assembled.stats.attack} vah.</small>
          </button>
          <button type="button" className="openworld-skill-btn" disabled={cdElem > 0.05} onClick={() => castSkill(2)}>
            <strong>[2] ✨ {assembled.element?.label ?? 'Elementti'}</strong>
            <small>{cdElem > 0.05 ? `${cdElem.toFixed(1)} s` : 'Alue + hidastus'}</small>
          </button>
          <button type="button" className="openworld-skill-btn is-ult" disabled={cdUlt > 0.05} onClick={() => castSkill(3)}>
            <strong>[3] 🌟 {assembled.ultimateName || 'Usvapurkaus'}</strong>
            <small>{cdUlt > 0.05 ? `${cdUlt.toFixed(1)} s` : 'Iso alue + parannus'}</small>
          </button>
          <button
            type="button"
            className="openworld-skill-btn is-afk"
            disabled={busy}
            onClick={() => void onStartAfkMining(chunkX, chunkY, selectedNodeKind)}
          >
            <strong>⛏️ Jätä louhimaan (AFK)</strong>
            <small>
              {selectedNodeKind === 'shards' ? '💎 Sirpalekivi' : selectedNodeKind === 'ore' ? '🪨 Malmisuoni' : '✨ Riimukristalli'} · toimii sivun sulkemisen jälkeen!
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
