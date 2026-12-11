// The player lobby (Aula): the Gothic splat hall, the floating crystal and the seven gates. Each gate
// has an invisible hit area; the one under the pointer (or chosen from the menu) glows in its colour.
import { useMemo, useRef, useState } from 'react'
import { useCursor } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, Matrix4, type Mesh, type MeshBasicMaterial } from 'three'
import { SplatInterior } from '../rooms/SplatInterior'
import { getLobbyHallCloud, LOBBY_CRYSTAL, LOBBY_GATES, LOBBY_GROUPS, LOBBY_LIGHTS, type LobbyGate } from './lobbyHallSceneData'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const toCenter = new Matrix4()
const spin = new Matrix4()
const back = new Matrix4()

/** The crystal turns slowly and bobs above its plinth. */
function floatCrystal(mats: Matrix4[], time: number) {
  if (reduced()) return
  const [x, y, z] = LOBBY_CRYSTAL
  const bob = Math.sin(time * 0.9) * 0.06
  toCenter.makeTranslation(x, y + bob, z)
  spin.makeRotationY(time * 0.22)
  back.makeTranslation(-x, -y, -z)
  mats[LOBBY_GROUPS.CRYSTAL].copy(toCenter).multiply(spin).multiply(back)
}

function GateArea({ gate, lit, onHover, onSelect }: {
  gate: LobbyGate; lit: boolean; onHover?: (gate: LobbyGate | undefined) => void; onSelect?: (gate: LobbyGate) => void
}) {
  const { center, normal, width, height, color } = LOBBY_GATES[gate]
  const glow = useRef<Mesh>(null)
  const level = useRef(0)
  const yaw = Math.atan2(normal[0], normal[2])
  const inset = 0.06
  const position: [number, number, number] = [center[0] + normal[0] * inset, height / 2, center[2] + normal[2] * inset]
  const tint = useMemo(() => new Color(color), [color])
  useFrame((_, dt) => {
    level.current += ((lit ? 1 : 0) - level.current) * Math.min(1, dt * 7)
    const material = glow.current?.material as MeshBasicMaterial | undefined
    if (material) material.opacity = level.current * (0.2 + 0.05 * Math.sin(performance.now() / 260))
  })
  return <group position={position} rotation={[0, yaw, 0]}>
    <mesh onPointerOver={event => { event.stopPropagation(); onHover?.(gate) }} onPointerOut={() => onHover?.(undefined)}
      onClick={event => { event.stopPropagation(); onSelect?.(gate) }}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
    <mesh ref={glow} position={[0, -height * 0.08, 0.02]} renderOrder={8}>
      <planeGeometry args={[width * 1.05, height * 0.92]} />
      <meshBasicMaterial color={tint} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  </group>
}

export function LobbyHall({ highlight, onHover, onSelect }: {
  highlight?: LobbyGate; onHover?: (gate: LobbyGate | undefined) => void; onSelect?: (gate: LobbyGate) => void
}) {
  const [hovered, setHovered] = useState<LobbyGate>()
  useCursor(!!hovered && !!onSelect)
  const hover = (gate: LobbyGate | undefined) => { setHovered(gate); onHover?.(gate) }
  return <SplatInterior profile="lobby" cloud={getLobbyHallCloud} lights={LOBBY_LIGHTS} background="#06050b" animate={floatCrystal}>
    {(Object.keys(LOBBY_GATES) as LobbyGate[]).map(gate => <GateArea key={gate} gate={gate} lit={gate === (hovered ?? highlight)}
      onHover={onSelect ? hover : undefined} onSelect={onSelect} />)}
  </SplatInterior>
}
