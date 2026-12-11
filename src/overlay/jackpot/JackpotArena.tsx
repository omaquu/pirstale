// Onnenpotti surprise raid arena: a Gaussian-splat casino table with a slot machine as the
// "boss". Heroes take turns: each strikes the machine, pulls the lever and wins (or loses)
// alone. All timings come from src/cards/jackpotRaid.mjs; the server decided every result.
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, RepeatWrapping, SRGBColorSpace, type Texture, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Object3D, Quaternion, Vector3,
} from 'three'
import { JACKPOT_BASE_Z, JACKPOT_MACHINE_SCALE, jackpotResultText, jackpotSymbols } from '../../cards/jackpotRaid.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import {
  cue, currentTurn, easeOutBack, isWin, playbackAges, reelOrder, reelPosition, reelsSpinning, reelState, type JackpotShow, type JackpotTurn,
} from './jackpotPlayback'
import { getJackpotDioramaCloud, JACKPOT_GROUPS, JACKPOT_PIVOTS, REEL_STEP, TABLE_RX, TABLE_RZ } from './jackpotSceneData'
import { createJackpotCloudObjects } from './jackpotSplatMaterial'

import { mimicPose, type MimicShow } from '../mimic/mimicPlayback'

export type { JackpotShow, JackpotTurn } from './jackpotPlayback'

const MimicEffects = lazy(() => import('../mimic/MimicEffects'))

type Seat = { id: string; position: [number, number, number] }

const S = JACKPOT_MACHINE_SCALE
const TRAY_WORLD: [number, number, number] = [0, 0.47 * S, JACKPOT_BASE_Z + 0.6 * S]
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function useDisposable<T extends { dispose: () => void }>(make: () => T) {
  const value = useMemo(make, [])
  useEffect(() => () => value.dispose(), [value])
  return value
}

const TMP_A = new Matrix4()
const TMP_B = new Matrix4()
const TMP_Q = new Quaternion()
const TMP_E = new Euler()
const TMP_V = new Vector3()
const TMP_S = new Vector3()

function pivotRotation(pivot: readonly [number, number, number], rx: number, ry: number, rz: number, out: Matrix4) {
  TMP_A.makeTranslation(pivot[0], pivot[1], pivot[2])
  TMP_Q.setFromEuler(TMP_E.set(rx, ry, rz, 'YXZ'))
  TMP_B.makeRotationFromQuaternion(TMP_Q)
  out.copy(TMP_A).multiply(TMP_B)
  TMP_A.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
  return out.multiply(TMP_A)
}

/** Scale about the hidden point inside the body: 0 collapses the Mimic-only parts out of sight. */
function hideAbout(amount: number, out: Matrix4) {
  const [hx, hy, hz] = JACKPOT_PIVOTS.HIDE
  const k = Math.max(0.0001, amount)
  return out.makeTranslation(hx, hy, hz).multiply(TMP_B.makeScale(k, k, k)).multiply(TMP_A.makeTranslation(-hx, -hy, -hz))
}

/** Recent turn result (seconds since it landed), for machine reactions. */
function lastResult(show: JackpotShow, now: number) {
  let found: { turn: JackpotTurn; age: number } | undefined
  for (const turn of show.turns ?? []) if (now >= turn.resultAt) found = { turn, age: (now - turn.resultAt) / 1000 }
  return found
}

/* ---------------------------------------------------------------- machine */

function SplatCasino({ show, hitAt, reducedMotion, mimic, seats }: { show: JackpotShow; hitAt: number; reducedMotion: boolean; mimic?: MimicShow; seats: Seat[] }) {
  const isMimic = Boolean(mimic)
  const cloud = useMemo(() => getJackpotDioramaCloud(isMimic), [isMimic])
  const objs = useMemo(() => createJackpotCloudObjects(cloud), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  const proxy = useRef<Group>(null)
  const cabinet = useMemo(() => new Matrix4(), [])
  const local = useMemo(() => new Matrix4(), [])
  const lid = useMemo(() => new Matrix4(), [])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const now = performance.now()
    const cfg = getDevRenderSettings()
    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = (cfg.lightElevation * Math.PI) / 180
    const side = cfg.streetLights
    const { introAge, hitAge, spinAge, finaleAge } = playbackAges(show, now)
    const recent = lastResult(show, now)
    const won = recent && isWin(recent.turn.prize) ? recent : undefined
    const lost = recent && !isWin(recent.turn.prize) ? recent : undefined
    const finaleLost = show.finaleAt !== undefined && show.finaleWon === false && finaleAge > 0
    const finaleWon = show.finaleAt !== undefined && show.finaleWon === true && finaleAge > 0

    // Cabinet: rises out of the felt spinning, wobbles when struck, hops on a win, slumps when sad.
    const rise = reducedMotion ? 1 : easeOutBack(clamp01((introAge - 0.9) / 1.7))
    const y = (1 - Math.min(1, rise)) * -3.2 + (rise > 1 ? (rise - 1) * 0.6 : 0)
    const yaw = reducedMotion ? 0 : (1 - cue(introAge, 0.9, 2.6)) * Math.PI * 2.5
    const struck = Math.min((now - hitAt) / 1000, hitAge >= 0 ? hitAge : Infinity)
    const wobble = struck >= 0 && struck < 0.45 && !reducedMotion ? Math.sin(struck * 42) * 0.05 * (1 - struck / 0.45) : 0
    const squash = struck >= 0 && struck < 0.3 ? 1 - 0.06 * Math.sin((struck / 0.3) * Math.PI) : 1
    const hop = won && won.age < 1.6 && !reducedMotion ? Math.abs(Math.sin(won.age * 9)) * 0.1 * (1 - won.age / 1.6) : 0
    const sigh = lost && lost.age < 2.2 ? Math.sin(clamp01(lost.age / 2.2) * Math.PI) : 0
    const slump = Math.max(sigh * 0.5, finaleLost ? cue(finaleAge, 0.4, 1.8) : 0)
    const idle = reducedMotion ? 0 : Math.sin(t * 1.7) * 0.006
    // Mimic: the same cabinet, posed by its moves once the disguise drops.
    const mp = mimicPose(mimic, now, (id) => seatOf(seats, id))
    const rattle = reducedMotion ? 0 : mp.shake * (Math.sin(t * 61) * 0.035 + Math.sin(t * 37) * 0.02)
    const swell = 1 + mp.swell
    TMP_S.set(S * (1 + (1 - squash) * 0.6) * swell, S * (squash - 0.04 * slump) * swell, S * swell)
    TMP_Q.setFromEuler(TMP_E.set(-0.12 * slump - mp.tilt, yaw + mp.yaw + rattle * 0.6, wobble + 0.05 * slump + rattle, 'YXZ'))
    cabinet.compose(TMP_V.set(mp.dx, y + hop + idle - 0.06 * slump + mp.lift * S - mp.sink, JACKPOT_BASE_Z + mp.dz), TMP_Q, TMP_S)
    // The lid (upper jaw) hinges back from the body's rear edge.
    pivotRotation(JACKPOT_PIVOTS.HINGE, -mp.open * 0.95, 0, 0, local)
    lid.copy(cabinet).multiply(local)

    const mats = objs.groupMats
    mats[JACKPOT_GROUPS.STATIC].identity()
    mats[JACKPOT_GROUPS.TABLE_LIGHTS].identity()
    mats[JACKPOT_GROUPS.CABINET].copy(lid)
    mats[JACKPOT_GROUPS.BULBS].copy(lid)
    mats[JACKPOT_GROUPS.JAW].copy(cabinet)
    mats[JACKPOT_GROUPS.JAW_BULBS].copy(cabinet)
    hideAbout(mp.appear, local)
    mats[JACKPOT_GROUPS.UPPER_FLESH].copy(lid).multiply(local)
    mats[JACKPOT_GROUPS.LOWER_FLESH].copy(cabinet).multiply(local)
    // Tongue: rotate about its root, then stretch along +z.
    const [rx, ry, rz] = JACKPOT_PIVOTS.TONGUE_ROOT
    TMP_Q.setFromEuler(TMP_E.set(mp.tonguePitch, mp.tongueYaw, 0, 'YXZ'))
    local.compose(TMP_V.set(rx, ry, rz), TMP_Q, TMP_S.set(mp.appear, mp.appear, Math.max(0.001, mp.appear * mp.tongue)))
    mats[JACKPOT_GROUPS.TONGUE].copy(cabinet).multiply(local).multiply(TMP_A.makeTranslation(-rx, -ry, -rz))
    // Legs unfold from the plinth and stretch so the feet stay on the felt while the body is lifted.
    const hip = 0.42
    const legY = mp.legs > 0.001 ? (hip + mp.lift) / (hip - 0.02) : 0.001
    local.compose(TMP_V.set(0, hip, 0), TMP_Q.identity(), TMP_S.set(Math.max(0.001, mp.legs), Math.max(0.001, legY * mp.legs), Math.max(0.001, mp.legs)))
    mats[JACKPOT_GROUPS.LEGS].copy(cabinet).multiply(local).multiply(TMP_A.makeTranslation(0, -hip, 0))
    for (let reel = 0; reel < 3; reel++) {
      const angle = (reelPosition(reel, show, now) + mp.reelSpin * t * (9 + reel * 3)) * REEL_STEP
      pivotRotation([0, JACKPOT_PIVOTS.REEL_Y, JACKPOT_PIVOTS.REEL_Z], angle, 0, 0, local)
      mats[JACKPOT_GROUPS.REEL_0 + reel].copy(lid).multiply(local)
    }
    const pull = spinAge > -0.45 && spinAge < 0.9
      ? spinAge < 0 ? cue(spinAge, -0.45, -0.03) : 1 - easeOutBack(clamp01(spinAge / 0.9))
      : 0
    pivotRotation(JACKPOT_PIVOTS.LEVER, pull * 1.05, 0, 0, local)
    mats[JACKPOT_GROUPS.LEVER].copy(lid).multiply(local)
    const droop = finaleLost ? -0.14 * cue(finaleAge, 1.2, 1.8) : 0
    pivotRotation([JACKPOT_PIVOTS.SIGN[0] + 0.7, JACKPOT_PIVOTS.SIGN[1], JACKPOT_PIVOTS.SIGN[2]], 0, 0, droop, local)
    mats[JACKPOT_GROUPS.SIGN].copy(lid).multiply(local)

    // Lights: bulbs chase faster while the reels spin, go rainbow on a win and die out when sad.
    const lit = introAge < 2.7 ? 0 : introAge < 3.6 ? (introAge - 2.7) / 0.9 : 1
    const spinning = reelsSpinning(show, now)
    let bulbOn = lit
    let sad = Math.max(lost && lost.age < 2.6 ? cue(lost.age, 0.1, 0.5) * (1 - cue(lost.age, 1.8, 2.6)) * 0.7 : 0, finaleLost ? cue(finaleAge, 0.2, 1.4) : 0)
    if (finaleLost && finaleAge > 0.6) bulbOn *= rand(Math.floor(t * 8)) > 0.9 ? 0.6 : 0.12
    const rainbow = Math.max(won && won.age < 2.4 ? 1 - cue(won.age, 1.8, 2.4) : 0, finaleWon ? 1 - cue(finaleAge, 4, 5) : 0)
    let sign = introAge < 2.9 ? 0.1 : introAge < 3.3 ? (rand(Math.floor(t * 30)) > 0.5 ? 1 : 0.1) : 1
    if (rainbow > 0) sign = 1.2 + 0.4 * Math.sin(t * 16)
    if (finaleLost) sign = finaleAge < 1.4 ? (rand(Math.floor(t * 22)) > 0.55 ? 0.7 : 0.08) : 0.18
    sad = Math.max(sad, mp.sad)
    if (mp.sad > 0) bulbOn *= 1 - mp.sad * 0.85
    if (reducedMotion) sad = Math.min(sad, 0.6)
    const hitFlash = struck >= 0 && struck < 0.18 ? 1 - struck / 0.18 : 0
    const shape = SHAPE_INDEX[cfg.splatShape] ?? 0
    for (const part of [objs.table, objs.boss]) {
      const u = part.mat.uniforms
      u.uShapeMode.value = shape
      u.uTime.value = t
      u.uSideLight.value = side
      u.uKeyDir.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize()
      u.uLightLevels.value.set(cfg.keyIntensity, cfg.ambientFill, cfg.rimIntensity)
      u.uLocalColor.value[0].set('#ff3fa4').multiplyScalar(1.3 * side)
      u.uLocalColor.value[1].set('#38e8ff').multiplyScalar(1.3 * side)
      u.uBulbOn.value = bulbOn
      u.uBulbChase.value = spinning ? 26 : 8
      u.uBulbRainbow.value = rainbow
      u.uSignLevel.value = sign
      u.uSad.value = sad
      u.uWin.value = rainbow
      u.uHitFlash.value = hitFlash
      u.uRage.value = mp.rage
      u.uPulsePower.value = won ? (1 - cue(won.age, 0, 1.4)) * 1.2 : 0
      u.uPulseRadius.value = won ? 0.6 + won.age * 3.2 : 0
      u.uPulseColor.value.set(won?.turn.prize === 'hero' ? '#ffe36a' : '#ffc23a')
    }
    const softU = objs.soft.mat.uniforms
    softU.uTime.value = t
    softU.uSideLight.value = side
    softU.uBulbOn.value = bulbOn
    softU.uSignLevel.value = sign
    softU.uSad.value = sad
    softU.uRage.value = mp.rage

    if (proxy.current) {
      proxy.current.matrix.copy(cabinet)
      proxy.current.visible = introAge > 1.2
    }
  })

  return <>
    <ArenaArtLayer kind="table" solidSurface renderOrder={1}>
      <primitive object={objs.table.mesh} />
    </ArenaArtLayer>
    <ArenaArtLayer kind="boss" solidSurface renderOrder={4}>
      <primitive object={objs.boss.mesh} />
    </ArenaArtLayer>
    <primitive object={objs.soft.mesh} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[TABLE_RX, TABLE_RZ, 1]} position={[0, 0.006, 0]} receiveShadow renderOrder={2}>
      <circleGeometry args={[0.98, 72]} />
      <shadowMaterial transparent opacity={0.34} depthWrite={false} />
    </mesh>
    {/* Shadow proxy that follows the cabinet transform. */}
    <group ref={proxy} matrixAutoUpdate={false} visible={false}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[1.3, 1.9, 0.84]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, 2.35, 0]} castShadow>
        <boxGeometry args={[1.42, 0.7, 0.5]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
    </group>
    {[-3.05, 3.05].map((x) => <mesh key={x} position={[x, 0.95, -1.35]} castShadow>
      <boxGeometry args={[0.14, 1.8, 0.14]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>)}
  </>
}

/* --------------------------------------------------------------- effects */

function seatOf(seats: Seat[], id: string) {
  return seats.find((seat) => seat.id === id)?.position
}

/** Golden ring and light shaft on the hero whose turn it is. */
function ActiveSeat({ show, seats }: { show: JackpotShow; seats: Seat[] }) {
  const ring = useRef<Mesh>(null)
  const beam = useRef<Mesh>(null)
  const ringMat = useDisposable(() => new MeshBasicMaterial({ color: '#ffd45a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
  const beamMat = useDisposable(() => new MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide }))
  useFrame(() => {
    const now = performance.now()
    const { turn } = currentTurn(show, now)
    const pos = turn ? seatOf(seats, turn.slotId) : undefined
    const until = turn ? (now - turn.resultAt) / 1000 : 0
    const env = pos && turn ? cue((now - turn.hitAt) / 1000, -0.25, 0.15) * (1 - cue(until, 0.9, 1.5)) : 0
    for (const mesh of [ring.current, beam.current]) if (mesh) mesh.visible = env > 0.001
    if (!pos || env <= 0.001) return
    const t = now / 1000
    ring.current?.position.set(pos[0], 0.03, pos[2])
    ring.current?.scale.setScalar(1 + Math.sin(t * 7) * 0.06)
    beam.current?.position.set(pos[0], 1.2, pos[2])
    ringMat.opacity = env * (0.75 + 0.25 * Math.sin(t * 7))
    beamMat.opacity = env * 0.14
  })
  return <>
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} renderOrder={8} visible={false} material={ringMat}>
      <ringGeometry args={[0.42, 0.52, 48]} />
    </mesh>
    <mesh ref={beam} renderOrder={8} visible={false} material={beamMat}>
      <cylinderGeometry args={[0.16, 0.5, 2.4, 28, 1, true]} />
    </mesh>
  </>
}

/** Coins arc from the tray to each winner; the coin rain combo showers every seat. */
function CoinFlights({ show, seats, reducedMotion }: { show: JackpotShow; seats: Seat[]; reducedMotion: boolean }) {
  const count = 160
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const now = performance.now()
    let used = 0
    if (!reducedMotion) {
      for (const turn of show.turns ?? []) {
        if (!isWin(turn.prize)) continue
        const age = (now - turn.resultAt) / 1000
        if (age < 0 || age > 2.4) continue
        const targets = turn.prize === 'coinRain' ? seats.map((seat) => seat.position) : [seatOf(seats, turn.slotId)].filter(Boolean) as [number, number, number][]
        const perTarget = turn.prize === 'coinRain' ? 8 : turn.prize === 'gold' ? 12 : 16
        targets.forEach((to, ti) => {
          for (let k = 0; k < perTarget && used < count; k++) {
            const u = clamp01((age - k * 0.05 - ti * 0.04) / 1.05)
            if (u <= 0 || u >= 1) continue
            const spread = (rand(k + ti * 31) - 0.5) * 0.35
            const x = TRAY_WORLD[0] + (to[0] - TRAY_WORLD[0]) * u + spread * Math.sin(u * Math.PI)
            const z = TRAY_WORLD[2] + (to[2] - TRAY_WORLD[2]) * u
            const yy = TRAY_WORLD[1] + (to[1] + 0.6 - TRAY_WORLD[1]) * u + Math.sin(u * Math.PI) * (1.6 + rand(k) * 0.5)
            dummy.position.set(x, yy, z)
            dummy.rotation.set(u * 14 + k, u * 9, 0)
            dummy.scale.setScalar(1 - cue(u, 0.85, 1))
            dummy.updateMatrix()
            m.setMatrixAt(used++, dummy.matrix)
          }
        })
      }
    }
    m.count = used
    m.visible = used > 0
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} renderOrder={9} frustumCulled={false} visible={false}>
    <cylinderGeometry args={[0.06, 0.06, 0.016, 16]} />
    <meshStandardMaterial color="#ffc93c" emissive="#a86a00" emissiveIntensity={0.9} metalness={0.85} roughness={0.25} />
  </instancedMesh>
}

/** Sparkle ring on a winner's seat, grey drizzle on a loser's seat. */
function SeatReactions({ show, seats, reducedMotion }: { show: JackpotShow; seats: Seat[]; reducedMotion: boolean }) {
  const drops = 14
  const sparkleRefs = useRef<(Mesh | null)[]>([])
  const cloudRefs = useRef<(Group | null)[]>([])
  const rainRef = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const sparkleMats = useMemo(() => seats.map(() => new MeshBasicMaterial({ color: '#ffd45a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false })), [seats.length])
  useEffect(() => () => sparkleMats.forEach((mat) => mat.dispose()), [sparkleMats])
  useFrame(() => {
    const now = performance.now()
    const t = now / 1000
    const rain = rainRef.current
    let used = 0
    seats.forEach((seat, i) => {
      const turn = show.turns?.find((row) => row.slotId === seat.id)
      const age = turn ? (now - turn.resultAt) / 1000 : -1
      const sparkle = sparkleRefs.current[i]
      const winEnv = turn && isWin(turn.prize) && age > 0 ? 1 - cue(age, 1.4, 2.2) : 0
      if (sparkle) {
        sparkle.visible = winEnv > 0.001
        sparkle.position.set(seat.position[0], 0.04, seat.position[2])
        sparkle.scale.setScalar(0.4 + clamp01(age / 0.8) * 1.1)
        sparkleMats[i].color.set(turn?.prize === 'hero' ? '#fff1a6' : '#ffc23a')
        sparkleMats[i].opacity = winEnv * 0.9
      }
      const cloud = cloudRefs.current[i]
      const lossEnv = turn && !isWin(turn.prize) && age > 0 ? cue(age, 0, 0.4) * (1 - cue(age, 3.2, 4)) : 0
      if (cloud) {
        cloud.visible = lossEnv > 0.001
        cloud.position.set(seat.position[0] + Math.sin(t * 0.9 + i) * 0.04, seat.position[1] + 1.55, seat.position[2])
        cloud.scale.setScalar(0.5 + 0.5 * lossEnv)
      }
      if (rain && lossEnv > 0.05 && !reducedMotion) {
        for (let k = 0; k < drops; k++) {
          const period = 0.55 + rand(k + i) * 0.25
          const u = ((age + rand(k * 3 + i) * period) % period) / period
          dummy.position.set(seat.position[0] + (rand(k + 7 + i) - 0.5) * 0.42, seat.position[1] + 1.45 - u * 1.1, seat.position[2] + (rand(k + 11 + i) - 0.5) * 0.25)
          dummy.scale.setScalar(1)
          dummy.updateMatrix()
          rain.setMatrixAt(used++, dummy.matrix)
        }
      }
    })
    if (rain) {
      rain.count = used
      rain.visible = used > 0
      rain.instanceMatrix.needsUpdate = true
    }
  })
  return <>
    {seats.map((seat, i) => <group key={seat.id}>
      <mesh ref={(el) => { sparkleRefs.current[i] = el }} rotation={[-Math.PI / 2, 0, 0]} renderOrder={8} visible={false} material={sparkleMats[i]}>
        <ringGeometry args={[0.32, 0.4, 40]} />
      </mesh>
      <group ref={(el) => { cloudRefs.current[i] = el }} visible={false}>
        {[[-0.14, 0, 0, 0.12], [0, 0.05, 0, 0.16], [0.14, 0, 0, 0.12], [0, -0.04, 0.06, 0.11]].map(([x, y, z, r], k) =>
          <mesh key={k} position={[x, y, z]} renderOrder={8}>
            <sphereGeometry args={[r, 14, 10]} />
            <meshStandardMaterial color="#5f6676" roughness={1} transparent opacity={0.94} depthWrite={false} />
          </mesh>)}
      </group>
    </group>)}
    <instancedMesh ref={rainRef} args={[undefined, undefined, drops * Math.max(1, seats.length)]} renderOrder={9} frustumCulled={false} visible={false}>
      <boxGeometry args={[0.01, 0.1, 0.01]} />
      <meshBasicMaterial color="#8fb8ff" transparent opacity={0.8} depthWrite={false} />
    </instancedMesh>
  </>
}

const confettiColors = ['#ff4fa3', '#ffe36a', '#38e8ff', '#7cff6b', '#b27cff', '#ff8a3c']

/** Confetti on the reveal, on each big win (hero or gear) and on a winning finale. */
function Confetti({ show, reducedMotion }: { show: JackpotShow; reducedMotion: boolean }) {
  const count = 220
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useEffect(() => {
    const m = mesh.current
    if (!m) return
    const color = new Color()
    for (let i = 0; i < count; i++) m.setColorAt(i, color.set(confettiColors[i % confettiColors.length]))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [])
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const now = performance.now()
    const { introAge, finaleAge } = playbackAges(show, now)
    let burstAge = introAge - 2.75
    let amount = 120
    const big = lastResult(show, now)
    if (big && (big.turn.prize === 'hero' || big.turn.prize === 'gear' || big.turn.prize === 'coinRain') && big.age < 5) {
      burstAge = big.age
      amount = big.turn.prize === 'hero' ? count : 110
    }
    if (show.finaleWon && finaleAge > 0) {
      burstAge = finaleAge
      amount = count
    }
    const active = burstAge > 0 && burstAge < 5.2 && !reducedMotion
    m.visible = active
    if (!active) return
    const origin = [0, 3.4 * S, JACKPOT_BASE_Z + 0.2]
    for (let i = 0; i < count; i++) {
      const age = burstAge - rand(i + 3) * 0.25
      if (i >= amount || age < 0) dummy.scale.setScalar(0)
      else {
        const a = rand(i) * Math.PI * 2
        const spread = 1.2 + rand(i + 1) * 2.6
        const drag = 1 - Math.exp(-age * 2.2)
        dummy.position.set(
          origin[0] + Math.cos(a) * spread * drag + Math.sin(age * 3 + i) * 0.12,
          Math.max(0.04, origin[1] + 2.2 * drag - 0.31 * age * age - age * 0.35),
          origin[2] + Math.sin(a) * spread * drag * 0.9 + 1.1 * drag,
        )
        dummy.rotation.set(age * (4 + rand(i + 5) * 6), age * 3 + i, age * 5)
        dummy.scale.setScalar(1 - cue(age, 4.2, 5))
      }
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} renderOrder={9} frustumCulled={false} visible={false}>
    <planeGeometry args={[0.06, 0.1]} />
    <meshBasicMaterial side={DoubleSide} toneMapped={false} depthWrite={false} />
  </instancedMesh>
}

function GodRays({ show }: { show: JackpotShow }) {
  const group = useRef<Group>(null)
  const material = useDisposable(() => new MeshBasicMaterial({
    color: '#ffd86a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide,
  }))
  useFrame(() => {
    const now = performance.now()
    const { introAge, finaleAge } = playbackAges(show, now)
    const recent = lastResult(show, now)
    const jackpot = recent?.turn.prize === 'hero' ? cue(recent.age, 0, 0.5) * (1 - cue(recent.age, 2.6, 3.6)) * 0.55 : 0
    const finale = show.finaleWon && finaleAge > 0 ? cue(finaleAge, 0, 0.5) * (1 - cue(finaleAge, 3.5, 5)) * 0.4 : 0
    const reveal = introAge > 2.4 && introAge < 5.2 ? cue(introAge, 2.4, 2.9) * (1 - cue(introAge, 4.2, 5.2)) * 0.32 : 0
    const env = Math.max(jackpot, finale, reveal)
    if (group.current) {
      group.current.visible = env > 0.001
      group.current.rotation.z = now / 1000 * 0.5
    }
    material.opacity = env
  })
  return <group position={[0, 1.8 * S, JACKPOT_BASE_Z - 0.7]}>
    <group ref={group} visible={false}>
      {Array.from({ length: 14 }, (_, i) => <mesh key={i} rotation={[0, 0, (i / 14) * Math.PI * 2]} material={material} renderOrder={8}>
        <planeGeometry args={[0.32, 7]} />
      </mesh>)}
    </group>
  </group>
}

function TrapdoorGlow({ show }: { show: JackpotShow }) {
  const ring = useRef<Mesh>(null)
  const material = useDisposable(() => new MeshBasicMaterial({ color: '#ffcf4a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
  useFrame(() => {
    const { introAge } = playbackAges(show, performance.now())
    const env = cue(introAge, 0.2, 0.8) * (1 - cue(introAge, 2.6, 3.4))
    if (ring.current) {
      ring.current.visible = env > 0.001
      ring.current.scale.setScalar(1 + Math.sin(introAge * 8) * 0.04)
    }
    material.opacity = env * 0.85
  })
  return <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, JACKPOT_BASE_Z]} renderOrder={8} visible={false} material={material}>
    <ringGeometry args={[0.95, 1.25, 64]} />
  </mesh>
}

function Spotlights({ show, reducedMotion }: { show: JackpotShow; reducedMotion: boolean }) {
  const beams = useRef<(Group | null)[]>([])
  const materials = useRef<(MeshBasicMaterial | null)[]>([])
  useFrame(() => {
    const { introAge } = playbackAges(show, performance.now())
    const env = cue(introAge, 0, 0.4) * (1 - cue(introAge, 4.4, 5.6))
    beams.current.forEach((beam, i) => {
      if (!beam) return
      const side = i === 0 ? -1 : 1
      const sweep = reducedMotion ? 0 : Math.sin(introAge * 2.3 + i * 1.7) * (1 - cue(introAge, 1.6, 2.8))
      beam.visible = env > 0.001
      beam.rotation.set(-0.42 + sweep * 0.25, 0, side * (0.5 - cue(introAge, 1.6, 2.8) * 0.18) + sweep * 0.5)
      const material = materials.current[i]
      if (material) material.opacity = env * 0.16
    })
  })
  return <>
    {[-1, 1].map((side, i) => <group key={side} ref={(el) => { beams.current[i] = el }} position={[side * 3.3, 5.2, JACKPOT_BASE_Z + 1.4]} visible={false}>
      <mesh position={[0, -2.6, 0]} renderOrder={8}>
        <coneGeometry args={[0.9, 5.2, 32, 1, true]} />
        <meshBasicMaterial ref={(el) => { materials.current[i] = el }} color={side < 0 ? '#ff9bd2' : '#9be8ff'} transparent opacity={0}
          blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>)}
  </>
}

/** Big rain cloud over the machine when nobody won. */
function SadCloud({ show, reducedMotion }: { show: JackpotShow; reducedMotion: boolean }) {
  const cloud = useRef<Group>(null)
  const drops = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const count = 70
  const base: [number, number, number] = [0, 3.05 * S, JACKPOT_BASE_Z + 0.85]
  useFrame(() => {
    const { finaleAge } = playbackAges(show, performance.now())
    const env = show.finaleWon === false ? cue(finaleAge, 0.5, 1.2) * (1 - cue(finaleAge, 5.6, 6.6)) : 0
    if (cloud.current) {
      cloud.current.visible = env > 0.001
      cloud.current.scale.setScalar(0.4 + 0.6 * env)
      cloud.current.position.x = Math.sin(finaleAge * 0.9) * 0.08
    }
    const m = drops.current
    if (!m) return
    m.visible = env > 0.05 && !reducedMotion
    if (!m.visible) return
    for (let i = 0; i < count; i++) {
      const period = 0.7 + rand(i) * 0.3
      const age = ((finaleAge - 1 + rand(i + 2) * period) % period) / period
      dummy.position.set(base[0] + (rand(i + 7) - 0.5) * 1.5, base[1] - 0.2 - age * 2.6, base[2] + (rand(i + 11) - 0.5) * 0.7)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <>
    <group ref={cloud} position={base} visible={false}>
      {[[-0.42, 0, 0, 0.34], [0, 0.12, 0, 0.44], [0.42, 0, 0, 0.34], [-0.2, -0.12, 0.1, 0.3], [0.22, -0.1, 0.1, 0.3]].map(([x, y, z, r], i) =>
        <mesh key={i} position={[x, y, z]} renderOrder={8}>
          <sphereGeometry args={[r, 18, 14]} />
          <meshStandardMaterial color="#59606e" roughness={1} transparent opacity={0.92} depthWrite={false} />
        </mesh>)}
    </group>
    <instancedMesh ref={drops} args={[undefined, undefined, count]} renderOrder={9} frustumCulled={false} visible={false}>
      <boxGeometry args={[0.012, 0.16, 0.012]} />
      <meshBasicMaterial color="#8fb8ff" transparent opacity={0.75} depthWrite={false} />
    </instancedMesh>
  </>
}

/* ------------------------------------------------------ table reel panel */

const PANEL_POS: [number, number, number] = [0, 0.21, -0.75]
const PANEL_VISIBLE = 1.55

function canvasTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function reelStripTexture() {
  const cell = 192
  return canvasTexture(cell, cell * reelOrder.length, (ctx) => {
    reelOrder.forEach((key, i) => {
      const y = i * cell
      const g = ctx.createLinearGradient(0, y, 0, y + cell)
      g.addColorStop(0, '#f3e3c4')
      g.addColorStop(0.5, '#fffaf0')
      g.addColorStop(1, '#f3e3c4')
      ctx.fillStyle = g
      ctx.fillRect(0, y, cell, cell)
      ctx.fillStyle = '#c99a4b'
      ctx.fillRect(0, y, cell, 4)
      ctx.font = '120px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(jackpotSymbols[key].icon, cell / 2, y + cell / 2 + 8)
    })
  })
}

function shadeTexture() {
  return canvasTexture(8, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, 'rgba(14,4,22,.9)')
    g.addColorStop(0.28, 'rgba(14,4,22,0)')
    g.addColorStop(0.72, 'rgba(14,4,22,0)')
    g.addColorStop(1, 'rgba(14,4,22,.9)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 8, 128)
  })
}

/**
 * The same three reels, big and flat on the felt between the machine and the heroes, so the
 * result can be followed from a top-down camera too.
 */
function TableReels({ show, mimic }: { show: JackpotShow; mimic?: MimicShow }) {
  const root = useRef<Group>(null)
  const strip = useDisposable(reelStripTexture)
  const shade = useDisposable(shadeTexture)
  const maps = useMemo(() => [0, 1, 2].map(() => {
    const map = strip.clone()
    map.wrapT = RepeatWrapping
    map.repeat.set(1, PANEL_VISIBLE / reelOrder.length)
    map.needsUpdate = true
    return map
  }), [strip])
  useEffect(() => () => maps.forEach((map: Texture) => map.dispose()), [maps])
  const frameMats = useMemo(() => [0, 1, 2].map(() => new MeshBasicMaterial({ color: '#c99a4b', toneMapped: false })), [])
  useEffect(() => () => frameMats.forEach((mat) => mat.dispose()), [frameMats])
  const glowMat = useDisposable(() => new MeshBasicMaterial({ color: '#ffd45a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
  const payline = useDisposable(() => new MeshBasicMaterial({ color: '#ff3f6a', toneMapped: false }))
  useFrame(() => {
    const now = performance.now()
    const t = now / 1000
    // The Mimic's reveal ends the slot game: the reel stand folds into the felt and the HP plaque takes its place.
    const fold = mimic?.revealAt === undefined ? 1 : 1 - cue((now - mimic.revealAt) / 1000, 0.2, 0.8)
    if (root.current) {
      root.current.visible = fold > 0.001
      root.current.scale.set(1, Math.max(0.001, fold), 1)
    }
    if (fold <= 0.001) return
    maps.forEach((map, reel) => {
      const p = reelPosition(reel, show, now)
      map.offset.y = 1 - (p + 0.5 + PANEL_VISIBLE / 2) / reelOrder.length
    })
    const { turn } = currentTurn(show, now)
    const { stopped, tease } = reelState(show, now)
    const resultAge = turn ? (now - turn.resultAt) / 1000 : -1
    const won = turn && resultAge >= 0 && isWin(turn.prize)
    const lost = turn && resultAge >= 0 && !isWin(turn.prize)
    frameMats.forEach((mat, reel) => {
      if (won) mat.color.setHSL(turn.prize === 'hero' ? (t * 1.4 + reel / 3) % 1 : 0.12, 1, Math.sin(t * 18 + reel) > 0 ? 0.62 : 0.42)
      else if (lost) mat.color.set('#56607a')
      else if (tease && reel === 2) mat.color.set(Math.sin(t * 16) > 0 ? '#ff3f6a' : '#ffd45a')
      else mat.color.set(stopped > reel ? '#ffd45a' : '#c99a4b')
    })
    payline.color.set(won ? '#ffe36a' : tease ? '#ff3f6a' : '#ff6f8f').multiplyScalar(won ? 1.4 + 0.5 * Math.sin(t * 18) : 1)
    glowMat.color.set(won ? '#ffd45a' : lost ? '#4c78c8' : tease ? '#ff3f6a' : '#ff9bd2')
    glowMat.opacity = won ? 0.55 * (1 - cue(resultAge, 1.6, 2.6)) + 0.15 : lost ? 0.22 * (1 - cue(resultAge, 1.6, 2.6)) : tease ? 0.25 + 0.15 * Math.sin(t * 16) : 0.1
  })
  const reelW = 0.72
  const reelH = 0.72
  const gap = 0.12
  // A low display stand leaning back towards the machine: readable from the front and from above.
  return <group ref={root} position={PANEL_POS} rotation={[-Math.PI / 2 + 0.42, 0, 0]}>
    <mesh position={[0, 0, -0.02]} material={glowMat} renderOrder={7}>
      <planeGeometry args={[3.1, 1.3]} />
    </mesh>
    <mesh position={[0, 0, -0.012]} renderOrder={7}>
      <boxGeometry args={[2.68, 0.98, 0.02]} />
      <meshStandardMaterial color="#2b0f3e" metalness={0.4} roughness={0.5} />
    </mesh>
    {maps.map((map, reel) => {
      const x = (reel - 1) * (reelW + gap)
      return <group key={reel} position={[x, 0, 0]}>
        <mesh position={[0, 0, -0.001]} material={frameMats[reel]} renderOrder={7}>
          <planeGeometry args={[reelW + 0.05, reelH + 0.05]} />
        </mesh>
        <mesh renderOrder={7}>
          <planeGeometry args={[reelW, reelH]} />
          <meshBasicMaterial map={map} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.001]} renderOrder={7}>
          <planeGeometry args={[reelW, reelH]} />
          <meshBasicMaterial map={shade} transparent depthWrite={false} />
        </mesh>
      </group>
    })}
    <mesh position={[0, 0, 0.002]} material={payline} renderOrder={7}>
      <planeGeometry args={[2.6, 0.018]} />
    </mesh>
  </group>
}

/* ---------------------------------------------------------------- labels */

type SeatLabel = { id: string; kind: 'turn' | 'win' | 'loss'; text: string; fresh: boolean }

function shortResult(turn: JackpotTurn) {
  if (turn.prize === 'gold') return `🪙 +${turn.gold.toLocaleString('fi-FI')}`
  return { hero: '🃏', gear: '⚔️', coinRain: '🌧️🪙', loss: '💔' }[turn.prize]
}

function seatLabels(show: JackpotShow, now: number): SeatLabel[] {
  const labels: SeatLabel[] = []
  const finaleAge = show.finaleAt === undefined ? -Infinity : (now - show.finaleAt) / 1000
  if (finaleAge > 5) return labels
  for (const turn of show.turns ?? []) {
    if (now < turn.hitAt - 250) continue
    if (now < turn.resultAt) labels.push({ id: turn.slotId, kind: 'turn', text: '🎰 VUOROSSA', fresh: true })
    else {
      // Fresh results show the full line; older ones shrink to an icon so a full table stays readable.
      const fresh = now - turn.resultAt < 2600
      labels.push({ id: turn.slotId, kind: isWin(turn.prize) ? 'win' : 'loss', text: fresh ? jackpotResultText(turn.prize, turn.gold, show.rewards) : shortResult(turn), fresh })
    }
  }
  return labels
}

function SeatBadges({ show, seats, mimic }: { show: JackpotShow; seats: Seat[]; mimic?: MimicShow }) {
  // The Mimic's reveal ends the slot game: the result badges clear off the table.
  const labelsAt = (now: number) => mimic?.revealAt !== undefined && now >= mimic.revealAt + 2000 ? [] : seatLabels(show, now)
  const [labels, setLabels] = useState<SeatLabel[]>(() => labelsAt(performance.now()))
  const key = useRef('')
  useFrame(() => {
    const next = labelsAt(performance.now())
    const nextKey = next.map((row) => `${row.id}:${row.kind}:${row.fresh}`).join('|')
    if (nextKey !== key.current) {
      key.current = nextKey
      setLabels(next)
    }
  })
  return <>
    {labels.map((label) => {
      const pos = seatOf(seats, label.id)
      if (!pos) return null
      return <Html key={label.id} center position={[pos[0], pos[1] + (label.fresh ? 1.95 : 1.75), pos[2]]} zIndexRange={[16, 12]} style={{ pointerEvents: 'none' }}>
        <div className={`jackpot-seat ${label.kind}${label.fresh ? ' fresh' : ''}`}>{label.text}</div>
      </Html>
    })}
  </>
}

type BannerKind = 'intro' | 'finale-win' | 'finale-loss' | 'hero' | 'gear' | 'coinRain'

function bannerKind(show: JackpotShow, now: number): { kind: BannerKind; name?: string } | null {
  const { introAge, finaleAge } = playbackAges(show, now)
  if (show.finaleAt !== undefined && finaleAge > 0 && finaleAge < 4.2) return { kind: show.finaleWon ? 'finale-win' : 'finale-loss' }
  const recent = lastResult(show, now)
  if (recent && recent.age < 2.4 && (recent.turn.prize === 'hero' || recent.turn.prize === 'gear' || recent.turn.prize === 'coinRain')) {
    return { kind: recent.turn.prize, name: recent.turn.name }
  }
  if (introAge > 2.9 && introAge < 5.9) return { kind: 'intro' }
  return null
}

const bannerText: Record<BannerKind, { title: string; text: (name?: string) => string; css: string }> = {
  intro: { title: 'YLLÄTYS!', text: () => '🎰 Onnenpotti saapui · jokainen pyöräyttää vuorollaan', css: '' },
  hero: { title: 'JACKPOT!', text: (name) => `🃏 ${name} voitti hahmokorttipaketin!`, css: 'hero' },
  gear: { title: 'KOLME MIEKKAA!', text: (name) => `⚔️ ${name} voitti ase- ja varustekortin!`, css: '' },
  coinRain: { title: 'KOLIKKOSADE!', text: (name) => `🪙 ${name} laukaisi kolikkosateen · kaikille kultaa!`, css: '' },
  'finale-win': { title: 'ONNENPOTTI MAKSOI!', text: () => '🎉 Voitot lentävät voittajille', css: 'hero' },
  'finale-loss': { title: 'Ei voittoa tällä kertaa…', text: () => '💔 Onnenpotti jäi kaikilta tyhjäksi', css: 'loss' },
}

function Banners({ show, mimic }: { show: JackpotShow; mimic?: MimicShow }) {
  const kindAt = (now: number) => mimic?.revealAt !== undefined && now >= mimic.revealAt ? null : bannerKind(show, now)
  const [state, setState] = useState(() => kindAt(performance.now()))
  useFrame(() => {
    const next = kindAt(performance.now())
    if (next?.kind !== state?.kind || next?.name !== state?.name) setState(next)
  })
  if (!state) return null
  const content = bannerText[state.kind]
  return <Html center position={state.kind === 'finale-loss' ? [-2.35, 2.5, JACKPOT_BASE_Z + 0.9] : [0, 3.45 * S, JACKPOT_BASE_Z + 0.4]} zIndexRange={[18, 14]} style={{ pointerEvents: 'none' }}>
    <div key={state.kind + (state.name ?? '')} className={`jackpot-banner ${content.css}`}>
      <strong>{content.title}</strong>
      <span>{content.text(state.name)}</span>
    </div>
  </Html>
}

export default function JackpotArena({ show, seats = [], hitAt = -Infinity, reducedMotion, mimic }: {
  show: JackpotShow
  seats?: Seat[]
  hitAt?: number
  reducedMotion: boolean
  /** Mimic raid: the same casino, until the disguise drops. */
  mimic?: MimicShow
}) {
  return <>
    <SplatCasino show={show} hitAt={hitAt} reducedMotion={reducedMotion} mimic={mimic} seats={seats} />
    {mimic && <Suspense fallback={null}><MimicEffects show={mimic} seats={seats} reducedMotion={reducedMotion} /></Suspense>}
    <TrapdoorGlow show={show} />
    <Spotlights show={show} reducedMotion={reducedMotion} />
    <GodRays show={show} />
    <TableReels show={show} mimic={mimic} />
    <ActiveSeat show={show} seats={seats} />
    <CoinFlights show={show} seats={seats} reducedMotion={reducedMotion} />
    <SeatReactions show={show} seats={seats} reducedMotion={reducedMotion} />
    <Confetti show={show} reducedMotion={reducedMotion} />
    <SadCloud show={show} reducedMotion={reducedMotion} />
    <SeatBadges show={show} seats={seats} mimic={mimic} />
    <Banners show={show} mimic={mimic} />
  </>
}
