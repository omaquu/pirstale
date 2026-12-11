// Mimic effects around the splat cabinet: reveal shockwave, mirror shards, coin spit, reel storm
// fruit, tongue and bite impacts, the buff-steal beam, the death coin burst, banners and the chest.
// Every impact lands on the server event time (mimicCombat impactMs).
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AdditiveBlending, Color, DoubleSide, type Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three'
import { JACKPOT_BASE_Z } from '../../cards/jackpotRaid.mjs'
import { mimicCombat } from '../../cards/mimicCombat.mjs'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { cue } from '../jackpot/jackpotPlayback'
import { currentAction, deathAge, impactOf, mimicChestPos, mimicDeath, MIMIC_MOUTH, revealAge, type MimicAction, type MimicShow } from './mimicPlayback'

type Seat = { id: string; position: [number, number, number] }

const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const seatOf = (seats: Seat[], id: string) => seats.find((seat) => seat.id === id)?.position

function useDisposable<T extends { dispose: () => void }>(make: () => T) {
  const value = useMemo(make, [])
  useEffect(() => () => value.dispose(), [value])
  return value
}

/** Arrival time (s after the move starts) of the projectile aimed at target i. */
function arrivalOf(action: MimicAction, i: number) {
  const base = impactOf(action.move)
  if (action.move === 'mirror') return base + i * (mimicCombat.mirror.staggerMs / 1000)
  if (action.move === 'coin_spit') return base + i * 0.16
  return base
}

const FLIGHT = { mirror: 0.75, coin_spit: 0.6, reel_storm: 0.8 } as const

/** Mirror shards, spat coins and storm fruit fly from the mouth and land on the impact time. */
function Projectiles({ show, seats, reducedMotion }: { show: MimicShow; seats: Seat[]; reducedMotion: boolean }) {
  const shards = useRef<InstancedMesh>(null)
  const coins = useRef<InstancedMesh>(null)
  const fruit = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const fruitColors = useMemo(() => ['#d81b3a', '#ffd43a', '#7a2fa8', '#3fae4a', '#f2b21b', '#ffffff'], [])
  useEffect(() => {
    const m = fruit.current
    if (!m) return
    const color = new Color()
    for (let i = 0; i < 160; i++) m.setColorAt(i, color.set(fruitColors[i % fruitColors.length]))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [fruitColors])
  useFrame(() => {
    const now = performance.now()
    const current = currentAction(show, now)
    const used = { shard: 0, coin: 0, fruit: 0 }
    const capacity = { shard: 64, coin: 160, fruit: 160 }
    const place = (mesh: InstancedMesh | null, key: keyof typeof used, from: readonly number[], to: readonly number[], u: number, arc: number, spin: number, size: number) => {
      if (!mesh || used[key] >= capacity[key]) return
      dummy.position.set(
        MathUtils.lerp(from[0], to[0], u),
        MathUtils.lerp(from[1], to[1], u) + Math.sin(u * Math.PI) * arc,
        MathUtils.lerp(from[2], to[2], u),
      )
      dummy.rotation.set(u * spin, u * spin * 0.7, u * 3)
      dummy.scale.setScalar(size)
      dummy.updateMatrix()
      mesh.setMatrixAt(used[key]++, dummy.matrix)
    }
    if (current && !reducedMotion) {
      const { action, age } = current
      if (action.move === 'mirror' || action.move === 'coin_spit') {
        action.targetIds.forEach((id, i) => {
          const to = seatOf(seats, id)
          if (!to) return
          const end = arrivalOf(action, i)
          const flight = action.move === 'mirror' ? FLIGHT.mirror : FLIGHT.coin_spit
          const per = action.move === 'mirror' ? 3 : 5
          for (let k = 0; k < per; k++) {
            const u = (age - (end - flight) - k * 0.05) / flight
            if (u <= 0 || u >= 1) continue
            const spread = (rand(i * 9 + k) - 0.5) * 0.3
            const target = [to[0] + spread, to[1] + 0.55, to[2] + spread * 0.5]
            if (action.move === 'mirror') place(shards.current, 'shard', MIMIC_MOUTH, target, u, 0.5, 12, 1)
            else place(coins.current, 'coin', MIMIC_MOUTH, target, u, 0.9 + rand(k) * 0.4, 16, 1)
          }
        })
      } else if (action.move === 'reel_storm') {
        const end = impactOf('reel_storm')
        const flight = FLIGHT.reel_storm
        action.targetIds.forEach((id, i) => {
          const to = seatOf(seats, id)
          if (!to) return
          for (let k = 0; k < 6; k++) {
            const u = (age - (end - flight) - k * 0.06) / flight
            if (u <= 0 || u >= 1) continue
            const swirl = Math.sin(u * Math.PI) * (0.6 + rand(i + k) * 0.5)
            const a = u * 6 + k
            const target = [to[0] + Math.cos(a) * 0.2, to[1] + 0.5, to[2] + Math.sin(a) * 0.2]
            const from = [MIMIC_MOUTH[0] + Math.cos(a) * swirl, MIMIC_MOUTH[1] + 0.3, MIMIC_MOUTH[2] + Math.sin(a) * swirl * 0.5]
            place(fruit.current, 'fruit', from, target, u, 1.2, 10, 1)
          }
        })
      }
    }
    // Death: the cabinet bursts and spills its coins.
    const d = deathAge(show, now)
    if (!reducedMotion && d >= mimicDeath.burst && d < mimicDeath.burst + 2.2) {
      const age = d - mimicDeath.burst
      for (let k = 0; k < 90; k++) {
        const t = age - rand(k) * 0.4
        if (t <= 0 || used.coin >= capacity.coin) continue
        const a = rand(k + 3) * Math.PI * 2
        const v = 1.2 + rand(k + 5) * 1.8
        const y = MIMIC_MOUTH[1] + (2.4 + rand(k + 7) * 1.5) * t - 4.9 * t * t
        if (y < 0.03) continue
        dummy.position.set(MIMIC_MOUTH[0] + Math.cos(a) * v * t, y, MIMIC_MOUTH[2] + Math.sin(a) * v * t * 0.8 + 0.3 * t)
        dummy.rotation.set(t * 9 + k, t * 7, 0)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        coins.current?.setMatrixAt(used.coin++, dummy.matrix)
      }
    }
    for (const [mesh, n] of [[shards.current, used.shard], [coins.current, used.coin], [fruit.current, used.fruit]] as const) {
      if (!mesh) continue
      mesh.count = n
      mesh.visible = n > 0
      mesh.instanceMatrix.needsUpdate = true
    }
  })
  return <>
    <instancedMesh ref={shards} args={[undefined, undefined, 64]} renderOrder={9} frustumCulled={false} visible={false}>
      <octahedronGeometry args={[0.09, 0]} />
      <meshStandardMaterial color="#d9c8ff" emissive="#9a5cff" emissiveIntensity={1.4} metalness={0.9} roughness={0.12} />
    </instancedMesh>
    <instancedMesh ref={coins} args={[undefined, undefined, 160]} renderOrder={9} frustumCulled={false} visible={false}>
      <cylinderGeometry args={[0.06, 0.06, 0.016, 14]} />
      <meshStandardMaterial color="#ffc93c" emissive="#a86a00" emissiveIntensity={0.9} metalness={0.85} roughness={0.25} />
    </instancedMesh>
    <instancedMesh ref={fruit} args={[undefined, undefined, 160]} renderOrder={9} frustumCulled={false} visible={false}>
      <sphereGeometry args={[0.07, 10, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  </>
}

const IMPACT_COLORS: Record<string, string> = {
  mirror: '#b98cff', tongue_lash: '#ff4f9a', chomp: '#ff2a3a', coin_spit: '#ffc93c', reel_storm: '#ff6a3c',
}

/** A flash ring under every hero when the Mimic's move lands on them. */
function ImpactRings({ show, seats }: { show: MimicShow; seats: Seat[] }) {
  const refs = useRef<(Mesh | null)[]>([])
  const mats = useMemo(() => seats.map(() => new MeshBasicMaterial({ transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false })), [seats.length])
  useEffect(() => () => mats.forEach((mat) => mat.dispose()), [mats])
  useFrame(() => {
    const now = performance.now()
    const current = currentAction(show, now)
    seats.forEach((seat, i) => {
      const ring = refs.current[i]
      if (!ring) return
      const index = current ? current.action.targetIds.indexOf(seat.id) : -1
      const age = current && index >= 0 ? current.age - arrivalOf(current.action, index) : -1
      const env = age >= 0 && age < 0.9 ? 1 - age / 0.9 : 0
      ring.visible = env > 0.001
      if (!ring.visible || !current) return
      ring.position.set(seat.position[0], 0.05, seat.position[2])
      ring.scale.setScalar(0.4 + age * 1.6)
      mats[i].color.set(IMPACT_COLORS[current.action.move] ?? '#ffffff')
      mats[i].opacity = env * 0.9
    })
  })
  return <>{seats.map((seat, i) => <mesh key={seat.id} ref={(el) => { refs.current[i] = el }} rotation={[-Math.PI / 2, 0, 0]} renderOrder={8} visible={false} material={mats[i]}>
    <ringGeometry args={[0.3, 0.42, 40]} />
  </mesh>)}</>
}

/** The buff flows from the caster into the Mimic's mouth. */
function StealBeam({ show, seats }: { show: MimicShow; seats: Seat[] }) {
  const beam = useRef<Mesh>(null)
  const orbs = useRef<Group>(null)
  const mat = useDisposable(() => new MeshBasicMaterial({ color: '#ffe36a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide }))
  const from = useMemo(() => new Vector3(), [])
  const to = useMemo(() => new Vector3(...MIMIC_MOUTH), [])
  const q = useMemo(() => new Quaternion(), [])
  const up = useMemo(() => new Vector3(0, 1, 0), [])
  useFrame(() => {
    const current = currentAction(show, performance.now())
    const caster = current?.action.move === 'steal' && current.action.fromId ? seatOf(seats, current.action.fromId) : undefined
    const env = caster && current ? cue(current.age, 0.1, 0.4) * (1 - cue(current.age, 1.1, 1.6)) : 0
    if (beam.current) beam.current.visible = env > 0.001
    if (orbs.current) orbs.current.visible = env > 0.001
    if (!caster || !current || env <= 0.001) return
    from.set(caster[0], caster[1] + 0.9, caster[2])
    const dir = to.clone().sub(from)
    const length = dir.length()
    q.setFromUnitVectors(up, dir.normalize())
    beam.current?.position.copy(from).lerp(to, 0.5)
    beam.current?.quaternion.copy(q)
    beam.current?.scale.set(1, length, 1)
    mat.opacity = env * 0.55
    orbs.current?.children.forEach((child, k) => {
      const u = (current.age * 1.6 + k / 6) % 1
      child.position.copy(from).lerp(to, u)
    })
  })
  return <>
    <mesh ref={beam} renderOrder={9} visible={false} material={mat}>
      <cylinderGeometry args={[0.05, 0.12, 1, 16, 1, true]} />
    </mesh>
    <group ref={orbs} visible={false}>
      {Array.from({ length: 6 }, (_, k) => <mesh key={k} renderOrder={9}>
        <sphereGeometry args={[0.07, 12, 10]} />
        <meshBasicMaterial color="#fff2a0" toneMapped={false} />
      </mesh>)}
    </group>
  </>
}

/** Red shockwave and god rays when the disguise drops; purple ones for the mirror strike. */
function RevealWave({ show }: { show: MimicShow }) {
  const ring = useRef<Mesh>(null)
  const rays = useRef<Group>(null)
  const ringMat = useDisposable(() => new MeshBasicMaterial({ color: '#ff2a4a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
  const rayMat = useDisposable(() => new MeshBasicMaterial({ color: '#ff3050', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide }))
  useFrame(() => {
    const now = performance.now()
    const r = revealAge(show, now) - impactOf('reveal')
    const current = currentAction(show, now)
    const m = current?.action.move === 'mirror' ? current.age - impactOf('mirror') + 0.3 : -1
    const age = r >= 0 && r < 1.6 ? r : m >= 0 && m < 1.6 ? m : -1
    const env = age >= 0 ? 1 - age / 1.6 : 0
    const purple = age === m && m >= 0
    if (ring.current) {
      ring.current.visible = env > 0.001
      ring.current.scale.setScalar(0.6 + age * 4.5)
    }
    ringMat.color.set(purple ? '#b98cff' : '#ff2a4a')
    ringMat.opacity = env * 0.85
    const rayEnv = revealAge(show, now) > 2.2 ? cue(revealAge(show, now), 2.2, 2.8) * (1 - cue(revealAge(show, now), 4.6, 5.8)) : 0
    if (rays.current) {
      rays.current.visible = rayEnv > 0.001
      rays.current.rotation.z = now / 1000 * 0.6
    }
    rayMat.opacity = rayEnv * 0.3
  })
  return <>
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, JACKPOT_BASE_Z + 0.4]} renderOrder={8} visible={false} material={ringMat}>
      <ringGeometry args={[0.8, 1.0, 64]} />
    </mesh>
    <group position={[0, 1.6, JACKPOT_BASE_Z - 0.8]}>
      <group ref={rays} visible={false}>
        {Array.from({ length: 12 }, (_, i) => <mesh key={i} rotation={[0, 0, (i / 12) * Math.PI * 2]} material={rayMat} renderOrder={8}>
          <planeGeometry args={[0.36, 7]} />
        </mesh>)}
      </group>
    </group>
  </>
}

type BannerState = { title: string; text: string; css: string } | null

function bannerFor(show: MimicShow, now: number): BannerState {
  const d = deathAge(show, now)
  if (d >= 0) return d < 4.6 ? { title: 'MIMIC KUKISTETTU!', text: '💀 Oikea aarre löytyi sen sisältä', css: 'hero' } : null
  const current = currentAction(show, now)
  if (current?.action.move === 'steal' && current.age < 2.2) return { title: 'BUFFIVARKAUS!', text: '✨ Mimic nielaisi buffin · pelaajat saavat debuffin', css: 'rage' }
  if (current?.action.move === 'mirror' && current.age < 3.2) return { title: 'PEILIKOSTO!', text: '🪞 Jokainen saa oman iskunsa takaisin', css: 'rage' }
  const r = revealAge(show, now)
  if (r > 2.4 && r < 6.2) return { title: 'SE OLIKIN MIMIC!', text: '😱 Onnenpotti oli ansa · kukaan ei voittanut mitään', css: 'rage' }
  return null
}

function MimicBanner({ show }: { show: MimicShow }) {
  const [state, setState] = useState<BannerState>(() => bannerFor(show, performance.now()))
  useFrame(() => {
    const next = bannerFor(show, performance.now())
    if (next?.title !== state?.title) setState(next)
  })
  if (!state) return null
  return <Html center position={[0, 3.6, JACKPOT_BASE_Z + 0.4]} zIndexRange={[18, 14]} style={{ pointerEvents: 'none' }}>
    <div key={state.title} className={`jackpot-banner ${state.css === 'rage' ? 'mimic' : state.css}`}>
      <strong>{state.title}</strong>
      <span>{state.text}</span>
    </div>
  </Html>
}

const CHEST_SCALE = 0.87

/** The real treasure climbs out of the trapdoor where the Mimic sank, then opens. */
export function MimicTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const glow = useRef<Mesh>(null)
  const lidAngle = useRef(0)
  const glowMat = useDisposable(() => new MeshBasicMaterial({ color: '#ffcf4a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
  useFrame(() => {
    const age = (performance.now() - startedAt) / 1000
    const D = mimicDeath
    const visible = age >= D.chestRise
    if (chest.current) chest.current.visible = visible
    const env = cue(age, D.collapse, D.chestRise) * (1 - cue(age, D.chestOpenEnd + 1.5, D.chestOpenEnd + 2.5))
    if (glow.current) glow.current.visible = env > 0.001
    glowMat.opacity = env * 0.8
    if (!visible || !chest.current) return
    const u = reducedMotion ? 1 : cue(age, D.chestRise, D.chestLand)
    const bounce = age > D.chestLand && age < D.chestLand + 0.4 ? Math.sin((age - D.chestLand) * 16) * 0.03 * (1 - (age - D.chestLand) / 0.4) : 0
    chest.current.position.set(mimicChestPos[0], MathUtils.lerp(-0.9, mimicChestPos[1], u) + bounce, mimicChestPos[2])
    chest.current.rotation.z = (1 - u) * 0.12 * Math.sin(age * 30)
    lidAngle.current = cue(age, D.chestOpen, D.chestOpenEnd) * 1.72
  })
  return <>
    <group ref={chest} position={mimicChestPos} visible={false} renderOrder={9}>
      <IkiTreasureChest position={[0, -1.132 * CHEST_SCALE, -0.18 * CHEST_SCALE]} scale={CHEST_SCALE} lidAngle={() => lidAngle.current} />
      <mesh position-y={0.076}>
        <boxGeometry args={[1.1, 0.032, 0.62]} />
        <meshStandardMaterial color="#39241a" roughness={0.94} />
      </mesh>
      <mesh position-y={0.29} castShadow>
        <boxGeometry args={[1.1, 0.53, 0.59]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
    </group>
    <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[mimicChestPos[0], 0.03, mimicChestPos[2]]} renderOrder={8} visible={false} material={glowMat}>
      <ringGeometry args={[0.7, 1.05, 56]} />
    </mesh>
  </>
}

export default function MimicEffects({ show, seats, reducedMotion }: { show: MimicShow; seats: Seat[]; reducedMotion: boolean }) {
  return <>
    <RevealWave show={show} />
    <Projectiles show={show} seats={seats} reducedMotion={reducedMotion} />
    <ImpactRings show={show} seats={seats} />
    <StealBeam show={show} seats={seats} />
    <MimicBanner show={show} />
    {show.deathAt !== undefined && <MimicTreasureDrop startedAt={show.deathAt} reducedMotion={reducedMotion} />}
  </>
}
