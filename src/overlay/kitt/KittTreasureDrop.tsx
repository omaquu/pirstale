// K.I.T.T. Reward Chest Drop — reuses Varjolukki's IkiTreasureChest!
// Launches upward out of K.I.T.T.'s exploding chassis at detonation (t = 1.15s),
// arcs down onto the burning hood (t = 2.45s) with a damped bounce, and opens its lid (2.68s -> 3.22s).

import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils, type Group, type MeshBasicMaterial } from 'three'
import { KITT_BASE_Z } from '../../cards/kittCombat.mjs'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'

export const kittChestTiming = {
  launch: 1.15,
  land: 2.45,
  openStart: 2.68,
  openEnd: 3.22,
} as const

export const kittHoodChestPos: [number, number, number] = [0, 0.39, KITT_BASE_Z + 0.78]
export const kittLootOrigin: [number, number, number] = [0, 0.78, KITT_BASE_Z + 0.78]

const launchOrigin = [0, 0.44, KITT_BASE_Z + 0.14] as const
const chestScale = 0.84
const hoodPitch = 0.055
const hoodYaw = 0.16
const hoodRoll = -0.095

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

export function KittTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const lidAngle = useRef(0)

  useFrame(() => {
    if (!chest.current) return
    const age = (performance.now() - startedAt) / 1000
    const visible = age >= kittChestTiming.launch
    chest.current.visible = visible
    if (!visible) return

    const u = MathUtils.clamp((age - kittChestTiming.launch) / (kittChestTiming.land - kittChestTiming.launch), 0, 1)
    const landAge = age - kittChestTiming.land
    const rebound = landAge > 0 ? Math.max(0, landAge * (1.42 - landAge * 5.8)) : 0

    if (reducedMotion) {
      chest.current.position.set(kittHoodChestPos[0], kittHoodChestPos[1], kittHoodChestPos[2])
      chest.current.rotation.set(hoodPitch, hoodYaw, hoodRoll)
      lidAngle.current = age >= kittChestTiming.openEnd ? 1.78 : 0
    } else {
      const arcY = 4 * 3.15 * u * (1 - u)
      const x = MathUtils.lerp(launchOrigin[0], kittHoodChestPos[0], u)
      const y = MathUtils.lerp(launchOrigin[1], kittHoodChestPos[1], u) + arcY + rebound
      const z = MathUtils.lerp(launchOrigin[2], kittHoodChestPos[2], u)
      chest.current.position.set(x, y, z)

      // Spin dramatically through the air, then settle snugly onto the tilted burning hood!
      const flightEnv = Math.sin(Math.PI * u)
      const rx = u < 1 ? u * Math.PI * 2 + hoodPitch * u : hoodPitch + rebound * 1.15
      const ry = MathUtils.lerp(-0.95, hoodYaw, u)
      const rz = hoodRoll * u - 0.34 * flightEnv
      chest.current.rotation.set(rx, ry, rz)

      lidAngle.current = 1.78 * smoothstep(kittChestTiming.openStart, kittChestTiming.openEnd, age)
    }

    if (shine.current) {
      shine.current.opacity = 0.62 * smoothstep(0, 0.25, landAge)
    }
  }, -2)

  return (
    <group ref={chest} name="K.I.T.T.-konepellille laskeutuva aarrearkku" position={kittHoodChestPos} visible={false}>
      <IkiTreasureChest position={[0, -1.132 * chestScale, -0.18 * chestScale]} scale={chestScale} lidAngle={() => lidAngle.current} />
      <mesh position-y={0.074}>
        <boxGeometry args={[1.06, 0.032, 0.58]} />
        <meshStandardMaterial color="#39241a" roughness={0.94} />
      </mesh>
      <mesh position-y={0.28} castShadow>
        <boxGeometry args={[1.06, 0.5, 0.56]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.024} renderOrder={9}>
        <ringGeometry args={[0.56, 0.61, 32]} />
        <meshBasicMaterial ref={shine} color="#ffcf72" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
