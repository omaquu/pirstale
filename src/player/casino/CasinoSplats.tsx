// Gaussian-splat Casino: the hall, the Onnenpotti slot machine with real reel hold, and the roulette
// table. All three reuse the Onnenpotti splat shader with their own group matrices.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useCursor } from '@react-three/drei'
import { createPortal, useFrame } from '@react-three/fiber'
import { useArtHostScene } from '../../overlay/ArenaArtLayer'
import { CanvasTexture, Euler, MathUtils, Matrix4, Quaternion, SRGBColorSpace, Vector3, type Group, type Mesh } from 'three'
import { getDevRenderSettings, useRenderSetting, SHAPE_INDEX, type DevRenderSettings, type SplatShapeMode } from '../../overlay/devRenderSettings'
import { createJackpotCloudObjects } from '../../overlay/jackpot/jackpotSplatMaterial'
import {
  DOUBLE_REEL_FACES, getCasinoMachineCloud, JACKPOT_GROUPS, JACKPOT_PIVOTS, REEL_STEP, REEL_SYMBOLS, type DoubleReelFace,
} from '../../overlay/jackpot/jackpotSceneData'
import type { KittDioramaCloud } from '../../overlay/kitt/kittSurface'
import { rouletteWheelOrder } from '../roulette.mjs'
import { goldMatches, type SlotSymbol } from '../slotMachine.mjs'
import { SharpReels } from './SharpReels'
import { playDoubleResult, playPrize, playReelStop, playWin, setDoubleRunning, setReelsTurning, setRouletteRolling } from './casinoSounds'
import { getCasinoHallCloud, getRouletteTableCloud, HALL_LIGHTS, ROULETTE_GROUPS, ROULETTE_WHEEL } from './casinoHallSceneData'

type CloudObjects = ReturnType<typeof createJackpotCloudObjects>
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function useCloud(cloud: () => KittDioramaCloud) {
  const objs = useMemo(() => createJackpotCloudObjects(cloud()), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  return objs
}

type Look = { lights?: { position: [number, number, number]; color: string; range: number }[]; shape: SplatShapeMode; bulbs?: number; chase?: number; rainbow?: number; sign?: number; win?: number; sad?: number; flash?: number; reelGlow?: number }

const lightDir = new Vector3()
/** The Dev settings' key light, relative to the profile defaults so the default look is unchanged. */
export function casinoKeyLight(cfg: DevRenderSettings) {
  const azimuth = cfg.lightAzimuth * Math.PI / 180
  const elevation = cfg.lightElevation * Math.PI / 180
  const spread = Math.cos(elevation)
  return {
    dir: lightDir.set(spread * Math.sin(azimuth), Math.max(0.2, Math.sin(elevation)), spread * Math.cos(azimuth)).normalize(),
    key: cfg.keyIntensity, ambient: cfg.ambientFill, rim: cfg.rimIntensity,
  }
}

function applyLook(objs: CloudObjects, time: number, look: Look) {
  const cfg = getDevRenderSettings()
  const light = casinoKeyLight(cfg)
  for (const part of [objs.table, objs.boss]) {
    const u = part.mat.uniforms
    u.uShapeMode.value = SHAPE_INDEX[look.shape] ?? 0
    u.uTime.value = time
    u.uSideLight.value = 1
    u.uKeyDir.value.copy(light.dir)
    u.uLightLevels.value.set(light.key, light.ambient, light.rim)
    const lights = look.lights ?? HALL_LIGHTS
    lights.forEach((light, i) => {
      u.uLocalPos.value[i].set(...light.position)
      // The Dev settings' side lights (Sivuvalot) scale the hall's coloured wall lights.
      u.uLocalColor.value[i].set(light.color).multiplyScalar(1.15 * cfg.streetLights)
    })
    u.uLocalRange.value = lights.map(light => light.range)
    u.uBulbOn.value = look.bulbs ?? 1
    u.uBulbChase.value = look.chase ?? 7
    u.uBulbRainbow.value = look.rainbow ?? 0
    u.uSignLevel.value = look.sign ?? 1
    u.uWin.value = look.win ?? 0
    u.uSad.value = look.sad ?? 0
    u.uHitFlash.value = look.flash ?? 0
    u.uReelGlow.value = look.reelGlow ?? 0
    u.uPulsePower.value = 0
  }
  const soft = objs.soft.mat.uniforms
  soft.uTime.value = time
  soft.uSideLight.value = 1
  soft.uBulbOn.value = look.bulbs ?? 1
  soft.uSignLevel.value = look.sign ?? 1
  soft.uSad.value = look.sad ?? 0
}

function CloudMeshes({ objs }: { objs: CloudObjects }) {
  return <>
    <primitive object={objs.table.mesh} />
    <primitive object={objs.boss.mesh} />
    <primitive object={objs.soft.mesh} />
  </>
}

/* -------------------------------------------------------------------- hall */

export function SplatHall({ shape }: { shape: SplatShapeMode }) {
  const objs = useCloud(getCasinoHallCloud)
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    objs.groupMats.forEach(matrix => matrix.identity())
    applyLook(objs, t, { shape, chase: 5, sign: 1.05 + 0.08 * Math.sin(t * 2.3) })
  })
  return <CloudMeshes objs={objs} />
}

/** Any static splat room (the auction house) drawn with the same shader and its own accent lights. */
export function SplatRoom({ cloud, lights, animate }: {
  cloud: () => KittDioramaCloud; lights: NonNullable<Look['lights']>
  /** Move splat groups each frame (the lobby's floating crystal); the matrices start as identity. */
  animate?: (groupMats: Matrix4[], time: number) => void
}) {
  const objs = useCloud(cloud)
  const shape = useRenderSetting('splatShape')
  useFrame(({ clock }) => {
    objs.groupMats.forEach(matrix => matrix.identity())
    animate?.(objs.groupMats, clock.getElapsedTime())
    applyLook(objs, clock.getElapsedTime(), { shape, lights, chase: 3 })
  })
  return <CloudMeshes objs={objs} />
}

/* ------------------------------------------------------------ slot machine */

export const SPLAT_MACHINE_SCALE = 0.85
const TMP_A = new Matrix4()
const TMP_B = new Matrix4()
const TMP_Q = new Quaternion()
const TMP_E = new Euler()

function pivotRotation(pivot: readonly [number, number, number], rx: number, ry: number, out: Matrix4) {
  TMP_A.makeTranslation(pivot[0], pivot[1], pivot[2])
  TMP_B.makeRotationFromQuaternion(TMP_Q.setFromEuler(TMP_E.set(rx, ry, 0, 'YXZ')))
  out.copy(TMP_A).multiply(TMP_B)
  TMP_A.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
  return out.multiply(TMP_A)
}

const symbolIndex = (symbol: SlotSymbol) => Math.max(0, REEL_SYMBOLS.indexOf(symbol as (typeof REEL_SYMBOLS)[number]))
const mod = (value: number, size: number) => ((value % size) + size) % size

const DOUBLE_FACE_COUNT = DOUBLE_REEL_FACES.length
/** The nearest step of the tuplaus reel that shows the given face. */
function doubleIndex(face: DoubleReelFace, from: number) {
  const base = mod(Math.round(from), DOUBLE_FACE_COUNT)
  for (let step = 0; step < DOUBLE_FACE_COUNT; step++) if (DOUBLE_REEL_FACES[(base + step) % DOUBLE_FACE_COUNT] === face) return (base + step) % DOUBLE_FACE_COUNT
  return 0
}

/** How bright the win light over the reels is, from the last result. 0 when there is nothing to show. */
export function winGlow(result: SlotMachineProps['result'], now = performance.now()) {
  if (!result || result.prize === 'loss') return 0
  const age = (now - result.at) / 1000
  return age < 0 || age > 3.2 ? 0 : 1 - MathUtils.smoothstep(age, 2.2, 3.2)
}

export type SlotMachineProps = {
  symbols: SlotSymbol[]
  spinning: boolean
  holds: boolean[]
  /** The tuplaus reel spins while a gamble is resolved, then shows its face. */
  doubling?: boolean
  doubleReel?: DoubleReelFace
  result?: { prize: string; at: number }
  shape: SplatShapeMode
}

/** The Casino's Onnenpotti: three fruit reels, the tuplaus reel, lever and lights. Controls are separate. */
export function SplatSlotMachine({ symbols, spinning, holds, doubling = false, doubleReel, result, shape }: SlotMachineProps) {
  const objs = useCloud(getCasinoMachineCloud)
  const reels = useRef([0, 1, 2, 3].map(index => ({
    pos: index < 3 ? symbolIndex(symbols[index] ?? 'cherry') : doubleIndex(doubleReel ?? 'miss', 0),
    target: undefined as number | undefined, spun: false,
  })))
  const lever = useRef({ pull: 0, wasSpinning: false })
  const local = useMemo(() => new Matrix4(), [])
  const cabinet = useMemo(() => new Matrix4().makeScale(SPLAT_MACHINE_SCALE, SPLAT_MACHINE_SCALE, SPLAT_MACHINE_SCALE), [])
  const anchor = useRef<Group>(null)
  const sound = useRef({ resultAt: result?.at })
  useEffect(() => () => { setReelsTurning(false); setDoubleRunning(false) }, [])
  const sharpRoot = useRef<Group>(null)
  const sharpReels = useRef<(Group | null)[]>([])

  useFrame(({ clock, invalidate }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()
    const still = reduced()
    let moving = false
    let fruitMoving = false
    reels.current.forEach((reel, index) => {
      const gamble = index === 3
      const size = gamble ? DOUBLE_FACE_COUNT : REEL_SYMBOLS.length
      const target = gamble ? doubleIndex(doubleReel ?? 'miss', reel.pos) : symbolIndex(symbols[index] ?? 'cherry')
      const turning = gamble ? doubling : spinning && !holds[index]
      if (turning) {
        reel.spun = true
        reel.target = undefined
        reel.pos += dt * (still ? 0 : 15 + index * 1.5)
        moving = true
        if (!gamble) fruitMoving = true
        return
      }
      if (gamble && !doubleReel) return
      if (reel.target === undefined && mod(Math.round(reel.pos), size) !== target) reel.spun = true
      if (reel.spun && reel.target === undefined) {
        // Later reels travel further, so they stop one after another as on a real machine.
        const extra = still ? 0 : size * (gamble ? 1 : index + 1)
        reel.target = Math.ceil(reel.pos) + mod(target - Math.ceil(reel.pos), size) + extra
        reel.spun = false
      }
      if (reel.target !== undefined) {
        const remaining = reel.target - reel.pos
        if (still || remaining < 0.002) {
          reel.pos = reel.target
          reel.target = undefined
          if (gamble) playDoubleResult(doubleReel === 'x2')
          else playReelStop(index)
        } else {
          reel.pos += Math.min(remaining, dt * Math.max(1.6, Math.min(15 + index * 1.5, remaining * 5)))
          moving = true
          if (!gamble) fruitMoving = true
        }
      }
    })

    // Sounds: the reel clatter while the fruit reels turn, the tuplaus beep while the gamble runs,
    // and the win jingle once the reels have landed on a winning spin (a gamble plays its own result).
    setReelsTurning(fruitMoving && !still)
    setDoubleRunning(doubling)
    const heard = sound.current
    if (result && result.at !== heard.resultAt && !fruitMoving && !spinning) {
      heard.resultAt = result.at
      if (!doubleReel && result.prize === 'gold') playWin((goldMatches.find(match => match.symbol === symbols[0])?.cents ?? 100) / 100)
      else if (!doubleReel && result.prize !== 'loss') playPrize()
    }

    const state = lever.current
    if (spinning && !state.wasSpinning) state.pull = 1
    state.wasSpinning = spinning
    state.pull = still ? 0 : MathUtils.damp(state.pull, 0, 4, dt)

    const glow = moving ? 0 : winGlow(result)
    const age = result ? (performance.now() - result.at) / 1000 : Infinity
    const rainbow = glow > 0 ? Math.min(1, glow * 1.4) : 0
    const mats = objs.groupMats
    mats[JACKPOT_GROUPS.STATIC].identity()
    mats[JACKPOT_GROUPS.TABLE_LIGHTS].identity()
    mats[JACKPOT_GROUPS.CABINET].copy(cabinet)
    mats[JACKPOT_GROUPS.BULBS].copy(cabinet)
    mats[JACKPOT_GROUPS.SIGN].copy(cabinet)
    reels.current.forEach((reel, index) => {
      const step = index === 3 ? Math.PI * 2 / DOUBLE_FACE_COUNT : REEL_STEP
      pivotRotation([0, JACKPOT_PIVOTS.REEL_Y, JACKPOT_PIVOTS.REEL_Z], reel.pos * step, 0, local)
      const matrix = mats[index === 3 ? JACKPOT_GROUPS.REEL_3 : JACKPOT_GROUPS.REEL_0 + index].copy(cabinet).multiply(local)
      const drum = sharpReels.current[index]
      if (drum) {
        drum.matrix.copy(matrix)
        drum.matrixWorldNeedsUpdate = true
      }
    })
    if (anchor.current && sharpRoot.current) {
      anchor.current.updateWorldMatrix(true, false)
      sharpRoot.current.matrix.copy(anchor.current.matrixWorld)
      sharpRoot.current.matrixWorldNeedsUpdate = true
    }
    pivotRotation(JACKPOT_PIVOTS.LEVER, state.pull * 1.05, 0, local)
    mats[JACKPOT_GROUPS.LEVER].copy(cabinet).multiply(local)
    applyLook(objs, t, {
      shape, chase: spinning || doubling ? 26 : 8, rainbow, win: rainbow, reelGlow: glow,
      sign: rainbow > 0 ? 1.2 + 0.4 * Math.sin(t * 16) : 1,
      sad: !moving && result?.prize === 'loss' && age < 1.6 ? 0.25 * (1 - age / 1.6) : 0,
    })
    if (moving || state.pull > 0.01 || glow > 0) invalidate()
  })

  return <>
    <group ref={anchor} />
    <CloudMeshes objs={objs} />
    <SharpReels root={sharpRoot} reels={sharpReels} scale={SPLAT_MACHINE_SCALE} />
  </>
}

/* ---------------------------------------------------------------- roulette */

const sectorAngle = (2 * Math.PI) / rouletteWheelOrder.length

function pocketLabels() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff2d5'
  ctx.font = 'bold 15px Georgia'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const radius = ((ROULETTE_WHEEL.pocketsIn + ROULETTE_WHEEL.pocketsOut) / 2 + 0.07) / (ROULETTE_WHEEL.bowl * 1.02) * 256
  rouletteWheelOrder.forEach((number, index) => {
    const angle = (index + 0.5) * sectorAngle
    ctx.save()
    ctx.translate(256 + Math.cos(angle) * radius, 256 + Math.sin(angle) * radius)
    ctx.rotate(angle + Math.PI / 2)
    ctx.fillText(String(number), 0, 0)
    ctx.restore()
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function SplatRouletteTable({ number, rolling, onSpin, felt, shape }: {
  number?: number; rolling: boolean; onSpin?: () => void; felt?: ReactNode; shape: SplatShapeMode
}) {
  const objs = useCloud(getRouletteTableCloud)
  const labels = useMemo(pocketLabels, [])
  useEffect(() => () => labels.dispose(), [labels])
  const rotor = useRef<Group>(null)
  const sharp = useRef<Group>(null)
  const host = useArtHostScene()
  const ball = useRef<Mesh>(null)
  const flight = useRef({ rotation: 0, angle: Math.PI / 2, radius: ROULETTE_WHEEL.pocketsOut - 0.1, height: 0.04 })
  const [hovered, setHovered] = useState(false)
  useCursor(Boolean(onSpin && hovered))
  const local = useMemo(() => new Matrix4(), [])
  const rest = ROULETTE_WHEEL.pocketsOut - 0.11
  const track = ROULETTE_WHEEL.bowl - 0.06
  const heard = useRef(false)
  useEffect(() => {
    // Only a spin seen here makes the landing sound; the first render may already show a settled ball.
    if (rolling) heard.current = true
    if (rolling || heard.current) setRouletteRolling(rolling)
  }, [rolling])

  useFrame(({ clock, invalidate }, elapsed) => {
    const dt = Math.min(elapsed, 0.05)
    const still = reduced()
    const position = flight.current
    if (rolling && !still) {
      position.rotation += dt * 2.5
      position.angle -= dt * 6
      position.radius = MathUtils.damp(position.radius, track, 5, dt)
      position.height = MathUtils.damp(position.height, 0.1, 5, dt)
      invalidate()
    } else if (number !== undefined) {
      const pocket = (rouletteWheelOrder.indexOf(number) + 0.5) * sectorAngle
      const delta = pocket - Math.PI / 2 - position.rotation
      const wheelTurn = Math.atan2(Math.sin(delta), Math.cos(delta))
      const follow = still ? 1 : 1 - Math.exp(-dt * 5)
      position.rotation += wheelTurn * follow
      const difference = pocket - position.rotation - position.angle
      const ballTurn = Math.atan2(Math.sin(difference), Math.cos(difference))
      position.angle += ballTurn * follow
      position.radius = MathUtils.lerp(position.radius, rest, follow)
      position.height = MathUtils.lerp(position.height, 0.04, follow)
      if (!still && Math.abs(wheelTurn) + Math.abs(ballTurn) + Math.abs(position.radius - rest) > 0.003) invalidate()
    }
    pivotRotation(ROULETTE_WHEEL.center, 0, position.rotation, local)
    objs.groupMats.forEach(matrix => matrix.identity())
    objs.groupMats[ROULETTE_GROUPS.ROTOR].copy(local)
    if (rotor.current) {
      rotor.current.rotation.y = position.rotation
      rotor.current.updateWorldMatrix(true, false)
      if (sharp.current) {
        sharp.current.matrix.copy(rotor.current.matrixWorld)
        sharp.current.matrixWorldNeedsUpdate = true
      }
    }
    if (ball.current) ball.current.position.set(position.radius * Math.cos(position.angle), position.height, position.radius * Math.sin(position.angle))
    applyLook(objs, clock.getElapsedTime(), { shape })
  })

  const [cx, cy, cz] = ROULETTE_WHEEL.center
  return <group>
    {/* The pocket numbers are drawn in the main scene, outside the pixel layer, so they stay sharp. The wheel splats write a coarse depth, so the ring skips the depth test; nothing stands between the player camera and the wheel. */}
    {createPortal(<group ref={sharp} matrixAutoUpdate={false}>
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
        <planeGeometry args={[ROULETTE_WHEEL.bowl * 2.04, ROULETTE_WHEEL.bowl * 2.04]} />
        <meshBasicMaterial map={labels} transparent depthWrite={false} depthTest={false} toneMapped={false} />
      </mesh>
    </group>, host)}
    <CloudMeshes objs={objs} />
    {felt}
    <group position={[cx, cy, cz]}
      onPointerOver={onSpin ? event => { event.stopPropagation(); setHovered(true) } : undefined}
      onPointerOut={onSpin ? () => setHovered(false) : undefined}
      onClick={onSpin ? event => { event.stopPropagation(); onSpin() } : undefined}>
      <group ref={rotor} />
      <mesh ref={ball}><sphereGeometry args={[0.034, 16, 12]} /><meshBasicMaterial color="#fff4dd" toneMapped={false} /></mesh>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[ROULETTE_WHEEL.bowl, ROULETTE_WHEEL.bowl, 0.2, 32]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  </group>
}
