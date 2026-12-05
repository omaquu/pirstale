import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useCursor } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, type Mesh, type MeshBasicMaterial } from 'three'
import { slotSymbols, type SlotSymbol } from './slotMachine.mjs'

type Point = [number, number, number]
export type Station = 'machine' | 'roulette'
export type Bet = 'red' | 'black'
export type CasinoGame = {
  station: Station | null
  select: (station: Station | null) => void
  symbols: SlotSymbol[]
  spinning: boolean
  rolling: boolean
  disabled: boolean
  spin: () => void
  bet: (color: Bet) => void
}

function plaqueTexture(text: string, tint: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 144
  const context = canvas.getContext('2d')!
  const gradient = context.createLinearGradient(0, 0, 0, 144)
  gradient.addColorStop(0, tint)
  gradient.addColorStop(1, '#171120')
  context.beginPath()
  context.roundRect(4, 4, 504, 136, 25)
  context.fillStyle = gradient
  context.fill()
  context.strokeStyle = '#d7ad72'
  context.lineWidth = 6
  context.stroke()
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#ffedca'
  context.font = 'bold 47px Georgia, serif'
  context.fillText(text, 256, 74, 466)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function CasinoPlaque({ text, position, width, tint = '#573749', disabled = false, onPick }: {
  text: string; position: Point; width: number; tint?: string; disabled?: boolean; onPick: () => void
}) {
  const [hovered, setHovered] = useState(false)
  const texture = useMemo(() => plaqueTexture(text, tint), [text, tint])
  useCursor(hovered && !disabled)
  useEffect(() => () => texture.dispose(), [texture])

  return <mesh position={position} scale={hovered && !disabled ? 1.07 : 1}
    onPointerOver={event => { event.stopPropagation(); setHovered(true) }}
    onPointerOut={() => setHovered(false)}
    onClick={event => { event.stopPropagation(); if (!disabled) onPick() }}>
    <planeGeometry args={[width, width * .28125]} />
    <meshBasicMaterial map={texture} transparent alphaTest={.06} toneMapped={false}
      color={disabled ? '#9a939e' : hovered ? '#fff1c0' : '#ffffff'} />
  </mesh>
}

export function CasinoStation({ position, rotation, label, active, onPick, children }: {
  position: Point; rotation: Point; label: string; active: boolean; onPick: () => void; children: ReactNode
}) {
  const [hovered, setHovered] = useState(false)
  useCursor(hovered && !active)
  return <group position={position} rotation={rotation}
    onPointerOver={event => { if (!active) event.stopPropagation(); setHovered(true) }}
    onPointerOut={() => setHovered(false)}
    onClick={event => { event.stopPropagation(); onPick() }}>
    {children}
    <pointLight color="#ffbd53" intensity={hovered ? 28 : active ? 13 : 0} position={[0, 1.65, 1]} distance={3.8} />
    {!active && <CasinoPlaque text={label} position={[0, .38, 1.01]} width={1.43}
      tint={hovered ? '#9b601f' : '#4d3448'} onPick={onPick} />}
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
  return <group position={[0, 1.265, .479]}>
    {symbols.map((symbol, index) => <mesh key={index} position={[(index - 1) * .324, 0, 0]}>
      <planeGeometry args={[.31, .46]} />
      <meshBasicMaterial ref={material => { materials.current[index] = material }} map={textures[keys.indexOf(symbol)]}
        transparent alphaTest={.06} toneMapped={false} />
    </mesh>)}
  </group>
}

export function CasinoLever({ spinning, disabled, onPick }: { spinning: boolean; disabled: boolean; onPick: () => void }) {
  const handle = useRef<Mesh>(null)
  const [hovered, setHovered] = useState(false)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  useCursor(hovered && !disabled)
  useFrame(({ clock, invalidate }) => {
    if (spinning && !reduced) invalidate()
    if (handle.current) handle.current.rotation.x = spinning && !reduced ? .55 + Math.sin(clock.elapsedTime * 10) * .22 : 0
  })
  return <group position={[.83, .05, .13]}
    onPointerOver={event => { event.stopPropagation(); setHovered(true) }}
    onPointerOut={() => setHovered(false)}
    onClick={event => { event.stopPropagation(); if (!disabled) onPick() }}>
    <mesh ref={handle}>
      <cylinderGeometry args={[.034,.038,.52,16]}/>
      <meshStandardMaterial color="#c69659" metalness={.5} roughness={.34}/>
      <mesh position={[0,.277,0]}>
        <sphereGeometry args={[.092,20,16]}/>
        <meshStandardMaterial color="#a7374f" emissive="#a7374f" emissiveIntensity={hovered && !disabled ? .75 : .09}/>
      </mesh>
    </mesh>
    <mesh position={[0,.07,0]}><boxGeometry args={[.24,.70,.25]}/><meshBasicMaterial visible={false}/></mesh>
  </group>
}
