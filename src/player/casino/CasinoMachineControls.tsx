// The Casino Onnenpotti's buttons, labels and win light. They are drawn in the main scene, outside
// the pixel-art layer, so the text stays sharp. Buttons 1–3 lock the fruit reels, button 4 plays the
// tuplaus reel and button 5 spins (as does the lever).
import { useMemo, useRef, useState } from 'react'
import { useCursor } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, type MeshBasicMaterial } from 'three'
import { CASINO_MACHINE, JACKPOT_PIVOTS } from '../../overlay/jackpot/jackpotSceneData'
import type { CasinoGame } from '../CasinoControls'
import { SPLAT_MACHINE_SCALE, winGlow } from './CasinoSplats'
import { playLock, playPress } from './casinoSounds'
import { sharpTexture } from './sharpTexture'
import { useRenderSetting } from '../../overlay/devRenderSettings'

type LabelState = 'on' | 'ready' | 'idle'
const labels = new Map<string, CanvasTexture>()

function label(text: string, state: LabelState, sub = '', width = 256, pixelSize = 1) {
  const key = `${text}|${state}|${sub}|${width}|${pixelSize}`
  const cached = labels.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = state === 'on' ? '#d61f4f' : state === 'ready' ? '#3a1640' : '#1a0c1e'
  ctx.strokeStyle = state === 'on' ? '#ffe2a8' : state === 'ready' ? '#d2a14a' : '#4a2a40'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(4, 4, width - 8, 88, 16)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = state === 'on' ? '#fff6dc' : state === 'ready' ? '#ffd98a' : '#6a4a5a'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold ${sub ? 36 : 42}px Georgia, serif`
  ctx.fillText(text, width / 2, sub ? 36 : 50, width - 20)
  if (sub) {
    ctx.font = 'bold 24px Georgia, serif'
    ctx.fillText(sub, width / 2, 70, width - 20)
  }
  const texture = sharpTexture(canvas, pixelSize, 0.5)
  texture.anisotropy = 4
  labels.set(key, texture)
  return texture
}

const stop = (event: ThreeEvent<MouseEvent | PointerEvent>) => event.stopPropagation()
const goldText = (value: number) => value.toLocaleString('fi-FI', { maximumFractionDigits: 2 })

function MachineButton({ x, text, sub, state, onPress, labelAt }: {
  x: number; text: string; sub?: string; state: LabelState; onPress?: () => void
  /** Where the label sits: on the bar under the reels, or on the cabinet's right pillar above the last button. */
  labelAt: 'bar' | 'pillar'
}) {
  const [hovered, setHovered] = useState(false)
  const pixelSize = useRenderSetting('feltLabelPixelSize')
  const live = Boolean(onPress) && state !== 'idle'
  useCursor(live && hovered)
  const events = live ? {
    onPointerOver: (event: ThreeEvent<PointerEvent>) => { stop(event); setHovered(true) },
    onPointerOut: () => setHovered(false),
    onClick: (event: ThreeEvent<MouseEvent>) => { stop(event); onPress?.() },
  } : {}
  const { BUTTON_Y: y, BUTTON_Z: z } = CASINO_MACHINE
  const bar = labelAt === 'bar'
  return <group>
    <mesh position={[x, y + 0.01, z]} {...events}>
      <boxGeometry args={[0.15, 0.08, 0.15]} />
      <meshBasicMaterial visible={false} />
    </mesh>
    {state === 'on' && <mesh position={[x, y + 0.026, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.052, 24]} />
      <meshBasicMaterial color="#ff4a70" toneMapped={false} />
    </mesh>}
    <mesh position={bar ? [x, 1.3, 0.432] : [0.552, 1.3, 0.434]} scale={live && hovered ? 1.06 : 1} {...events}>
      <planeGeometry args={bar ? [0.23, 0.086] : [0.104, 0.086]} />
      <meshBasicMaterial map={label(text, state, sub, bar ? 256 : 116, pixelSize)} toneMapped={false} />
    </mesh>
  </group>
}

/** Warm additive light over the reel window after a win, and over a held reel. */
function ReelLights({ game }: { game: CasinoGame }) {
  const glow = useRef<MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (!glow.current) return
    const level = game.spinning || game.doubling ? 0 : winGlow(game.result)
    glow.current.opacity = level * (0.42 + 0.18 * Math.sin(clock.getElapsedTime() * 14))
    glow.current.visible = level > 0
  })
  return <>
    <mesh position={[0, JACKPOT_PIVOTS.REEL_Y, 0.47]} renderOrder={11}>
      <planeGeometry args={[1.02, 0.5]} />
      <meshBasicMaterial ref={glow} color="#ffcf6a" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
    {CASINO_MACHINE.REEL_X.slice(0, 3).map((x, reel) => game.holds?.[reel] && <HeldReelLight key={reel} x={x} spinning={game.spinning} />)}
  </>
}

/** The price plate above the reels: one pull costs one gold. */
const PACK_WINS: Record<string, string> = { hero: 'HAHMOPAKKA!', weapons: 'ASEPAKKA!', equipment: 'VARUSTEPAKKA!' }

/** The plate above the reels: the price of a pull, or the latest win and the stake on offer for the tuplaus. */
function PricePlate({ game }: { game: CasinoGame }) {
  const pixelSize = useRenderSetting('feltLabelPixelSize')
  const busy = game.spinning || game.doubling
  const pack = !busy && game.result ? PACK_WINS[game.result.prize] : undefined
  const won = !busy && game.doubleStake ? `VOITTO ${goldText(game.doubleStake)} KULTAA` : undefined
  const text = won ?? pack ?? '1 KIERROS = 1 KULTA'
  return <mesh position={[0, JACKPOT_PIVOTS.REEL_Y + 0.3, 0.44]} renderOrder={10}>
    <planeGeometry args={[0.54, 0.093]} />
    <meshBasicMaterial map={label(text, won || pack ? 'on' : 'ready', '', 560, pixelSize)} toneMapped={false} />
  </mesh>
}

/** A held reel lights up, and pulses brighter while the other reels spin past it. */
function HeldReelLight({ x, spinning }: { x: number; spinning: boolean }) {
  const light = useRef<MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (!light.current) return
    const t = clock.getElapsedTime()
    light.current.opacity = spinning ? 0.34 + 0.16 * Math.sin(t * 9) : 0.2
  })
  return <>
    <mesh position={[x, JACKPOT_PIVOTS.REEL_Y, 0.465]} renderOrder={10}>
      <planeGeometry args={[0.23, 0.5]} />
      <meshBasicMaterial ref={light} color="#ff5a7a" transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
    <mesh position={[x, JACKPOT_PIVOTS.REEL_Y, 0.462]} renderOrder={10}>
      <planeGeometry args={[0.26, 0.54]} />
      <meshBasicMaterial color="#ffd36a" transparent opacity={spinning ? 0.32 : 0.16} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  </>
}

export function CasinoMachineControls({ game, active }: { game: CasinoGame; active: boolean }) {
  const holds = game.holds ?? [false, false, false]
  const canHold = active && Boolean(game.canHold) && !game.spinning
  const canDouble = active && Boolean(game.canDouble) && !game.spinning && !game.doubling
  const canSpin = active && !game.disabled && !game.spinning && !game.doubling
  const [leverHover, setLeverHover] = useState(false)
  useCursor(canSpin && leverHover)
  const [px, py, pz] = JACKPOT_PIVOTS.LEVER
  const x = CASINO_MACHINE.BUTTON_X
  const reelHits = useMemo(() => CASINO_MACHINE.REEL_X.slice(0, 3), [])
  return <group scale={SPLAT_MACHINE_SCALE}>
    {[0, 1, 2].map(reel => <MachineButton key={reel} x={x[reel]} labelAt="bar"
      text={holds[reel] ? 'LUKITTU' : 'LUKITSE'} state={holds[reel] ? 'on' : canHold ? 'ready' : 'idle'}
      onPress={canHold ? () => { playLock(!holds[reel]); game.toggleHold?.(reel) } : undefined} />)}
    {/* Clicking a reel also locks it, like the hold buttons under real reels. */}
    {canHold && reelHits.map((rx, reel) => <mesh key={reel} position={[rx, JACKPOT_PIVOTS.REEL_Y, 0.47]}
      onClick={event => { stop(event); playLock(!holds[reel]); game.toggleHold?.(reel) }}>
      <planeGeometry args={[0.22, 0.5]} />
      <meshBasicMaterial visible={false} />
    </mesh>)}
    <MachineButton x={x[3]} labelAt="bar" text="TUPLAA" sub={canDouble && game.doubleStake ? `${goldText(game.doubleStake)} kultaa` : undefined}
      state={game.doubling ? 'on' : canDouble ? 'ready' : 'idle'} onPress={canDouble ? () => { playPress(); game.double?.() } : undefined} />
    <MachineButton x={x[4]} labelAt="pillar" text="PELAA" state={canSpin ? 'ready' : 'idle'} onPress={canSpin ? () => { playPress(); game.spin() } : undefined} />
    <mesh position={[px + 0.06, py + 0.38, pz]}
      onPointerOver={canSpin ? event => { stop(event); setLeverHover(true) } : undefined}
      onPointerOut={() => setLeverHover(false)}
      onClick={canSpin ? event => { stop(event); playPress(); game.spin() } : undefined}>
      <boxGeometry args={[0.26, 0.86, 0.26]} />
      <meshBasicMaterial visible={false} />
    </mesh>
    <PricePlate game={game} />
    <ReelLights game={game} />
  </group>
}
