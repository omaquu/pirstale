import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useCursor } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, type Mesh, type MeshBasicMaterial } from 'three'
import { slotSymbols, type SlotSymbol } from './slotMachine.mjs'
import type { RouletteWager } from './roulette.mjs'
import type { ClawAttemptVisual, WheelSpinVisual } from './casino/ArcadeSplats'

type Point = [number, number, number]
export type Station = 'machine' | 'roulette' | 'claw' | 'wheel'
export type CasinoGame = {
  station: Station | null
  select: (station: Station | null) => void
  symbols: SlotSymbol[]
  spinning: boolean
  /** Brake the drums, but keep the controls busy until they land. */
  onReelsStopped?: () => void
  rolling: boolean
  disabled: boolean
  spin: () => void
  wagers: RouletteWager[]
  placeRouletteBet?: (id: string) => void
  spinRoulette?: () => void
  /** Reels locked for the next spin; only offered right after a losing spin. */
  holds?: boolean[]
  canHold?: boolean
  toggleHold?: (reel: number) => void
  /** Latest slot result and when it arrived (performance.now()). */
  result?: { prize: string; goldWon?: number; at: number }
  /** Tuplaus: stake the last gold win on the fourth reel. Casino only. */
  canDouble?: boolean
  doubleStake?: number
  double?: () => void
  doubling?: boolean
  doubleReel?: 'x2' | 'miss'
  /** The player's gold, stacked as coins beside the roulette table. */
  balance?: number
  /** The latest roulette payout and when it arrived (performance.now()): its coins fly to the stacks. */
  rouletteWin?: { gold: number; at: number }
  /** Active Kourakone grab animation in Kasino. */
  clawAttempt?: ClawAttemptVisual | null
  /** Click handler to trigger a Kourakone grab directly from the 3D machine. */
  playClaw?: () => void
  /** Active Onnenpyörä spin animation in Kasino. */
  wheelSpin?: WheelSpinVisual | null
  /** Click handler to spin Onnenpyörä directly from the 3D wheel. */
  spinWheel?: () => void
  /** Active casino boost multiplier (applies to Onnenpotti, Onnenpyörä, Kourakone — never Roulette). */
  boostMultiplier?: number
}

export function CasinoStation({ position, rotation, active, onPick, children, hit }: {
  position: Point; rotation: Point; active: boolean; onPick: () => void; children: ReactNode
  /** A generous invisible box around the station, so it is easy to pick from the hall: size, then centre. */
  hit?: [Point, Point]
}) {
  const [hovered, setHovered] = useState(false)
  useCursor(hovered && !active)
  return <group position={position} rotation={rotation}
    onPointerOver={event => { if (!active) event.stopPropagation(); setHovered(true) }}
    onPointerOut={() => setHovered(false)}
    onClick={event => { event.stopPropagation(); if (!active) onPick() }}>
    {children}
    {hit && !active && <mesh position={hit[1]}>
      <boxGeometry args={hit[0]} />
      <meshBasicMaterial visible={false} />
    </mesh>}
    <pointLight color="#ffbd53" intensity={hovered ? 28 : active ? 13 : 0} position={[0, 1.65, 1]} distance={3.8} />
  </group>
}

const keys = Object.keys(slotSymbols) as SlotSymbol[]
function reelTexture(icon: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 160
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#1c1724'
  ctx.strokeStyle = '#d6a86e'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(5, 5, 150, 150, 13)
  ctx.fill()
  ctx.stroke()
  ctx.font = '76px "Segoe UI Emoji", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(icon, 80, 84)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

export function CabinetReels({ symbols, spinning }: Pick<CasinoGame, 'symbols' | 'spinning'>) {
  const canAnimate = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const materials = useRef<(MeshBasicMaterial | null)[]>([])
  const textures = useMemo(() => keys.map(key => reelTexture(slotSymbols[key].icon)), [])
  useEffect(() => () => textures.forEach(texture => texture.dispose()), [textures])
  useFrame(({ clock, invalidate }) => {
    if (spinning && canAnimate) invalidate()
    materials.current.forEach((material, index) => {
      if (!material) return
      const slot = spinning && canAnimate
        ? (Math.floor(clock.elapsedTime * (14 + index * 3)) + index) % keys.length
        : keys.indexOf(symbols[index])
      material.map = textures[slot] ?? textures[0]
    })
  })
  return <group position={[0, 1.35, .575]}>
    {symbols.map((symbol, index) => <mesh key={index} position={[(index - 1) * .324, 0, 0]}>
      <planeGeometry args={[.31, .46]} />
      <meshBasicMaterial ref={material => { materials.current[index] = material }} map={textures[keys.indexOf(symbol)]}
        transparent alphaTest={.06} toneMapped={false} />
    </mesh>)}
  </group>
}

export function CasinoLever({ spinning, disabled, onPick }: { spinning: boolean; disabled: boolean; onPick?: () => void }) {
  const handle = useRef<Mesh>(null)
  const [hovered, setHovered] = useState(false)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  useCursor(Boolean(onPick) && hovered && !disabled)
  useFrame(({ clock, invalidate }) => {
    if (spinning && !reduced) invalidate()
    if (handle.current) handle.current.rotation.x = spinning && !reduced ? .55 + Math.sin(clock.elapsedTime * 10) * .22 : 0
  })
  return <group position={[.83, .05, .13]}
    onPointerOver={onPick && (event => { event.stopPropagation(); setHovered(true) })}
    onPointerOut={onPick && (() => setHovered(false))}
    onClick={onPick && (event => { event.stopPropagation(); if (!disabled) onPick() })}>
    <mesh ref={handle}>
      <cylinderGeometry args={[.034,.038,.52,16]}/>
      <meshStandardMaterial color="#c69659" metalness={.5} roughness={.34}/>
      <mesh position={[0,.277,0]}>
        <sphereGeometry args={[.092,20,16]}/>
        <meshStandardMaterial color="#a7374f" emissive="#a7374f" emissiveIntensity={onPick && hovered && !disabled ? .75 : .09}/>
      </mesh>
    </mesh>
    <mesh position={[0,.07,0]}><boxGeometry args={[.24,.70,.25]}/><meshBasicMaterial visible={false}/></mesh>
  </group>
}
