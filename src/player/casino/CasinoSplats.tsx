// Gaussian-splat Casino: the hall, the Onnenpotti slot machine with real reel hold, and the roulette
// table. All three reuse the Onnenpotti splat shader with their own group matrices.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useCursor } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Euler, MathUtils, Matrix4, Quaternion, SRGBColorSpace, Vector3, type Group, type Mesh } from 'three'
import { SHAPE_INDEX, type SplatShapeMode } from '../../overlay/devRenderSettings'
import { createJackpotCloudObjects } from '../../overlay/jackpot/jackpotSplatMaterial'
import { getJackpotMachineCloud, JACKPOT_GROUPS, JACKPOT_PIVOTS, REEL_STEP, REEL_SYMBOLS } from '../../overlay/jackpot/jackpotSceneData'
import type { KittDioramaCloud } from '../../overlay/kitt/kittSurface'
import { rouletteWheelOrder } from '../roulette.mjs'
import type { SlotSymbol } from '../slotMachine.mjs'
import { getCasinoHallCloud, getRouletteTableCloud, HALL_LIGHTS, ROULETTE_GROUPS, ROULETTE_WHEEL } from './casinoHallSceneData'

type CloudObjects = ReturnType<typeof createJackpotCloudObjects>
const KEY_DIR = new Vector3(-0.3, 0.82, 0.5).normalize()
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function useCloud(cloud: () => KittDioramaCloud) {
  const objs = useMemo(() => createJackpotCloudObjects(cloud()), [cloud])
  useEffect(() => () => objs.dispose(), [objs])
  return objs
}

type Look = { shape: SplatShapeMode; bulbs?: number; chase?: number; rainbow?: number; sign?: number; win?: number; sad?: number; flash?: number }

function applyLook(objs: CloudObjects, time: number, look: Look) {
  for (const part of [objs.table, objs.boss]) {
    const u = part.mat.uniforms
    u.uShapeMode.value = SHAPE_INDEX[look.shape] ?? 0
    u.uTime.value = time
    u.uSideLight.value = 1
    u.uKeyDir.value.copy(KEY_DIR)
    u.uLightLevels.value.set(1.05, 0.95, 0.7)
    HALL_LIGHTS.forEach((light, i) => {
      u.uLocalPos.value[i].set(...light.position)
      u.uLocalColor.value[i].set(light.color).multiplyScalar(1.15)
    })
    u.uLocalRange.value = HALL_LIGHTS.map(light => light.range)
    u.uBulbOn.value = look.bulbs ?? 1
    u.uBulbChase.value = look.chase ?? 7
    u.uBulbRainbow.value = look.rainbow ?? 0
    u.uSignLevel.value = look.sign ?? 1
    u.uWin.value = look.win ?? 0
    u.uSad.value = look.sad ?? 0
    u.uHitFlash.value = look.flash ?? 0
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

function holdLabel(held: boolean, enabled: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 72
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = held ? '#d61f4f' : enabled ? '#3a1640' : '#1a0c1e'
  ctx.strokeStyle = held ? '#ffe2a8' : enabled ? '#d2a14a' : '#4a2a40'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(4, 4, 248, 64, 14)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = held ? '#fff6dc' : enabled ? '#ffd98a' : '#6a4a5a'
  ctx.font = 'bold 34px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(held ? 'LUKITTU' : 'LUKITSE', 128, 38)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export type SlotMachineProps = {
  symbols: SlotSymbol[]
  spinning: boolean
  holds: boolean[]
  canHold: boolean
  toggleHold?: (reel: number) => void
  onLever?: () => void
  leverDisabled: boolean
  result?: { prize: string; at: number }
  shape: SplatShapeMode
}

function HoldButton({ reel, held, enabled, onToggle }: { reel: number; held: boolean; enabled: boolean; onToggle?: () => void }) {
  const textures = useMemo(() => ({ on: holdLabel(true, true), off: holdLabel(false, true), idle: holdLabel(false, false) }), [])
  useEffect(() => () => Object.values(textures).forEach(texture => texture.dispose()), [textures])
  const [hovered, setHovered] = useState(false)
  useCursor(Boolean(onToggle && enabled && hovered))
  const x = JACKPOT_PIVOTS.REEL_X[reel]
  const interactive = enabled && onToggle
  const events = interactive ? {
    onPointerOver: (event: { stopPropagation: () => void }) => { event.stopPropagation(); setHovered(true) },
    onPointerOut: () => setHovered(false),
    onClick: (event: { stopPropagation: () => void }) => { event.stopPropagation(); onToggle() },
  } : {}
  return <group>
    {/* Clicking the reel itself also locks it, like the hold buttons under real reels. */}
    <mesh position={[x, JACKPOT_PIVOTS.REEL_Y, 0.47]} {...events}>
      <planeGeometry args={[0.3, 0.5]} />
      <meshBasicMaterial visible={false} />
    </mesh>
    {held && <mesh position={[x, JACKPOT_PIVOTS.REEL_Y, 0.455]}>
      <planeGeometry args={[0.31, 0.5]} />
      <meshBasicMaterial color="#ff3f6a" transparent opacity={0.16} depthWrite={false} toneMapped={false} />
    </mesh>}
    <mesh position={[x, 1.3, 0.432]} scale={hovered && interactive ? 1.08 : 1} {...events}>
      <planeGeometry args={[0.29, 0.082]} />
      <meshBasicMaterial map={held ? textures.on : enabled ? textures.off : textures.idle} toneMapped={false} />
    </mesh>
  </group>
}

export function SplatSlotMachine({ symbols, spinning, holds, canHold, toggleHold, onLever, leverDisabled, result, shape }: SlotMachineProps) {
  const objs = useCloud(getJackpotMachineCloud)
  const reels = useRef(symbols.map(symbol => ({ pos: symbolIndex(symbol), target: undefined as number | undefined, spun: false })))
  const lever = useRef({ pull: 0, wasSpinning: false })
  const local = useMemo(() => new Matrix4(), [])
  const cabinet = useMemo(() => new Matrix4().makeScale(SPLAT_MACHINE_SCALE, SPLAT_MACHINE_SCALE, SPLAT_MACHINE_SCALE), [])
  const [leverHover, setLeverHover] = useState(false)
  useCursor(Boolean(onLever && !leverDisabled && leverHover))

  useFrame(({ clock, invalidate }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()
    const still = reduced()
    let moving = false
    reels.current.forEach((reel, index) => {
      const target = symbolIndex(symbols[index] ?? 'cherry')
      if (spinning && !holds[index]) {
        reel.spun = true
        reel.target = undefined
        reel.pos += dt * (still ? 0 : 15 + index * 1.5)
        moving = true
        return
      }
      if (reel.target === undefined && mod(Math.round(reel.pos), REEL_SYMBOLS.length) !== target) reel.spun = true
      if (reel.spun && reel.target === undefined) {
        // Later reels travel further, so they stop one after another as on a real machine.
        const extra = still ? 0 : REEL_SYMBOLS.length * (index + 1)
        reel.target = Math.ceil(reel.pos) + mod(target - Math.ceil(reel.pos), REEL_SYMBOLS.length) + extra
        reel.spun = false
      }
      if (reel.target !== undefined) {
        const remaining = reel.target - reel.pos
        if (still || remaining < 0.002) {
          reel.pos = reel.target
          reel.target = undefined
        } else {
          reel.pos += Math.min(remaining, dt * Math.max(1.6, Math.min(15 + index * 1.5, remaining * 5)))
          moving = true
        }
      }
    })

    const state = lever.current
    if (spinning && !state.wasSpinning) state.pull = 1
    state.wasSpinning = spinning
    state.pull = still ? 0 : MathUtils.damp(state.pull, 0, 4, dt)

    const age = result ? (performance.now() - result.at) / 1000 : Infinity
    const won = result && result.prize !== 'loss' && age < 2.6
    const rainbow = won ? 1 - MathUtils.smoothstep(age, 1.8, 2.6) : 0
    const mats = objs.groupMats
    mats[JACKPOT_GROUPS.STATIC].identity()
    mats[JACKPOT_GROUPS.TABLE_LIGHTS].identity()
    mats[JACKPOT_GROUPS.CABINET].copy(cabinet)
    mats[JACKPOT_GROUPS.BULBS].copy(cabinet)
    mats[JACKPOT_GROUPS.SIGN].copy(cabinet)
    reels.current.forEach((reel, index) => {
      pivotRotation([0, JACKPOT_PIVOTS.REEL_Y, JACKPOT_PIVOTS.REEL_Z], reel.pos * REEL_STEP, 0, local)
      mats[JACKPOT_GROUPS.REEL_0 + index].copy(cabinet).multiply(local)
    })
    pivotRotation(JACKPOT_PIVOTS.LEVER, state.pull * 1.05, 0, local)
    mats[JACKPOT_GROUPS.LEVER].copy(cabinet).multiply(local)
    applyLook(objs, t, {
      shape, chase: spinning ? 26 : 8, rainbow, win: rainbow,
      sign: rainbow > 0 ? 1.2 + 0.4 * Math.sin(t * 16) : 1, sad: result?.prize === 'loss' && age < 1.6 ? 0.25 * (1 - age / 1.6) : 0,
    })
    if (moving || state.pull > 0.01 || rainbow > 0) invalidate()
  })

  const [px, py, pz] = JACKPOT_PIVOTS.LEVER
  return <group>
    <CloudMeshes objs={objs} />
    <group scale={SPLAT_MACHINE_SCALE}>
      {[0, 1, 2].map(reel => <HoldButton key={reel} reel={reel} held={holds[reel] ?? false} enabled={canHold}
        onToggle={toggleHold && (() => toggleHold(reel))} />)}
      <mesh position={[px + 0.06, py + 0.38, pz]}
        onPointerOver={onLever && (event => { event.stopPropagation(); setLeverHover(true) })}
        onPointerOut={onLever && (() => setLeverHover(false))}
        onClick={onLever && (event => { event.stopPropagation(); if (!leverDisabled) onLever() })}>
        <boxGeometry args={[0.26, 0.86, 0.26]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  </group>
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
  number?: number; rolling: boolean; onSpin?: () => void; felt: ReactNode; shape: SplatShapeMode
}) {
  const objs = useCloud(getRouletteTableCloud)
  const labels = useMemo(pocketLabels, [])
  useEffect(() => () => labels.dispose(), [labels])
  const rotor = useRef<Group>(null)
  const ball = useRef<Mesh>(null)
  const flight = useRef({ rotation: 0, angle: Math.PI / 2, radius: ROULETTE_WHEEL.pocketsOut - 0.1, height: 0.04 })
  const [hovered, setHovered] = useState(false)
  useCursor(Boolean(onSpin && hovered))
  const local = useMemo(() => new Matrix4(), [])
  const rest = ROULETTE_WHEEL.pocketsOut - 0.11
  const track = ROULETTE_WHEEL.bowl - 0.06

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
    if (rotor.current) rotor.current.rotation.y = position.rotation
    if (ball.current) ball.current.position.set(position.radius * Math.cos(position.angle), position.height, position.radius * Math.sin(position.angle))
    applyLook(objs, clock.getElapsedTime(), { shape })
  })

  const [cx, cy, cz] = ROULETTE_WHEEL.center
  return <group>
    <CloudMeshes objs={objs} />
    {felt}
    <group position={[cx, cy, cz]}
      onPointerOver={onSpin ? event => { event.stopPropagation(); setHovered(true) } : undefined}
      onPointerOut={onSpin ? () => setHovered(false) : undefined}
      onClick={onSpin ? event => { event.stopPropagation(); onSpin() } : undefined}>
      <group ref={rotor}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[ROULETTE_WHEEL.bowl * 2.04, ROULETTE_WHEEL.bowl * 2.04]} />
          <meshBasicMaterial map={labels} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={ball}><sphereGeometry args={[0.034, 16, 12]} /><meshBasicMaterial color="#fff4dd" toneMapped={false} /></mesh>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[ROULETTE_WHEEL.bowl, ROULETTE_WHEEL.bowl, 0.2, 32]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  </group>
}
