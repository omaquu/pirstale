// Hiekkamato (Sandworm) Underground Rising Reward Chest — reuses Varjolukki's exact IkiTreasureChest & grounding!
// After the Sandworm falls backward (0 -> 1.45s) and slowly drains back down into its sand hole (1.20 -> 2.95s),
// the treasure chest rises SLOWLY straight UP out of the sand (2.75s -> 4.35s) to rest 100% FLUSH ON the dunes
// (matching SpiderCinematic's exact -1.132 * chestScale grounding offset — ZERO floating!),
// casts its own shadow onto the sand, and opens its lid (4.55s -> 5.15s) right before loot & gold fly out!

import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { DoubleSide, MathUtils, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { SANDWORM_BASE_Z } from '../../cards/sandwormCombat.mjs'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { duneHeight } from './sandwormSceneData'

export const sandwormChestTiming = {
  riseStart: 2.75,
  riseEnd: 4.35,
  launch: 2.75,
  land: 4.35,
  openStart: 4.55,
  openEnd: 5.15,
} as const

const chestScale = 0.87
const chestZ = SANDWORM_BASE_Z + 0.58
export const sandwormCraterChestPos: [number, number, number] = [0, duneHeight(0, chestZ) + 0.02, chestZ]
export const sandwormLootOrigin: [number, number, number] = [0, sandwormCraterChestPos[1] + 0.28, chestZ]

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

export function SandwormTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const breachRing = useRef<Mesh>(null)
  const breachMat = useRef<MeshBasicMaterial>(null)
  const lidAngle = useRef(0)

  useFrame(() => {
    if (!chest.current) return
    const age = (performance.now() - startedAt) / 1000
    const visible = age >= sandwormChestTiming.riseStart
    chest.current.visible = visible
    if (!visible) {
      if (breachRing.current) breachRing.current.visible = false
      return
    }

    const riseU = smoothstep(sandwormChestTiming.riseStart, sandwormChestTiming.riseEnd, age)
    const settleAge = age - sandwormChestTiming.riseEnd
    const settleBob = settleAge > 0 && settleAge < 0.65
      ? Math.sin(settleAge * 14) * Math.exp(-settleAge * 6.5) * 0.022
      : 0

    if (reducedMotion) {
      chest.current.position.set(sandwormCraterChestPos[0], sandwormCraterChestPos[1], sandwormCraterChestPos[2])
      chest.current.rotation.set(0, 0, 0)
      lidAngle.current = 1.72
    } else {
      // Rises slowly and steadily from deep beneath the sand until resting 100% FLUSH on the desert surface!
      const emergeTremor = (1 - riseU) * Math.sin(age * 24) * 0.02
      const y = MathUtils.lerp(sandwormCraterChestPos[1] - 0.96, sandwormCraterChestPos[1], riseU) + settleBob
      chest.current.position.set(
        sandwormCraterChestPos[0] + emergeTremor,
        y,
        sandwormCraterChestPos[2],
      )
      chest.current.rotation.set(
        (1 - riseU) * 0.10,
        (1 - riseU) * 0.14 * Math.sin(age * 4.5),
        emergeTremor * 1.4,
      )

      const openU = smoothstep(sandwormChestTiming.openStart, sandwormChestTiming.openEnd, age)
      lidAngle.current = openU * 1.72
    }

    if (breachRing.current && breachMat.current) {
      const ringAge = age - sandwormChestTiming.riseStart
      const showRing = !reducedMotion && ringAge >= 0 && ringAge < 2.1
      breachRing.current.visible = showRing
      if (showRing) {
        const u = MathUtils.clamp(ringAge / 2.1, 0, 1)
        const s = 0.48 + u * 1.45
        breachRing.current.scale.set(s, s, 1)
        breachMat.current.opacity = Math.sin(u * Math.PI) * 0.52
      }
    }

    if (shine.current) {
      const openU = reducedMotion ? 1 : smoothstep(sandwormChestTiming.riseEnd - 0.15, sandwormChestTiming.openStart + 0.15, age)
      shine.current.opacity = openU * 0.55
    }
  })

  return (
    <group>
      <group ref={chest} name="Hiekasta nouseva aarrearkku" position={sandwormCraterChestPos} visible={false} renderOrder={9}>
        <IkiTreasureChest position={[0, -1.132 * chestScale, -0.18 * chestScale]} scale={chestScale} lidAngle={() => lidAngle.current} />
        <mesh position-y={0.076}>
          <boxGeometry args={[1.10, 0.032, 0.62]} />
          <meshStandardMaterial color="#39241a" roughness={0.94} />
        </mesh>
        {/* Invisible shadow-casting proxy for the chest itself */}
        <mesh position-y={0.29} castShadow>
          <boxGeometry args={[1.1, 0.53, 0.59]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        {/* Subtle Varjolukki-style golden aura ring flush around the grounded chest */}
        <mesh rotation-x={-Math.PI / 2} position-y={0.025}>
          <ringGeometry args={[0.62, 0.648, 32]} />
          <meshBasicMaterial ref={shine} color="#f0bb73" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      {/* Swirling golden sand breach ring flush on the dune surface as the chest rises */}
      <mesh
        ref={breachRing}
        visible={false}
        position={[sandwormCraterChestPos[0], sandwormCraterChestPos[1] + 0.03, sandwormCraterChestPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={8}
      >
        <ringGeometry args={[0.42, 0.85, 36]} />
        <meshBasicMaterial ref={breachMat} color="#e8ad62" transparent opacity={0} side={DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  )
}
