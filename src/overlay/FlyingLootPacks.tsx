import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Group, MathUtils } from 'three'
import type { ChestDrop } from '../cards/card'
import type { spiderGoldFlights } from '../cards/raidResults.mjs'
import { BOSS_POS } from './formation'

const defaultOrigin: [number, number, number] = [BOSS_POS[0], BOSS_POS[1] + .92, BOSS_POS[2] + .15]
export type GoldFlight = ReturnType<typeof spiderGoldFlights>[number]

function FlyingPackItem({
  drop,
  startedAt,
  targetPos,
  origin,
  riseFromChest,
  onLand,
}: {
  drop: ChestDrop
  startedAt: number
  targetPos: [number, number, number]
  origin: [number, number, number]
  riseFromChest: boolean
  onLand: (drop: ChestDrop) => void
}) {
  const grp = useRef<Group>(null)
  const landed = useRef(false)
  const isHero = drop.kind === 'hero'

  useFrame(({ clock }) => {
    if (!grp.current) return
    const ageMs = performance.now() - startedAt
    if (ageMs < drop.launchAtMs) {
      grp.current.visible = false
      return
    }
    const dur = Math.max(300, drop.landAtMs - drop.launchAtMs)
    const u = (ageMs - drop.launchAtMs) / dur
    if (u >= 1) {
      grp.current.visible = false
      if (!landed.current) {
        landed.current = true
        onLand(drop)
      }
      return
    }
    grp.current.visible = true
    const ease = riseFromChest ? MathUtils.smoothstep(u, .07, 1) : 1 - (1 - u) ** 2
    const [sx, sy, sz] = origin
    const arc = Math.sin(u * Math.PI) * 2.15
    grp.current.position.set(
      sx + (targetPos[0] - sx) * ease,
      sy + (targetPos[1] + 0.72 - sy) * ease + arc,
      sz + (targetPos[2] - sz) * ease,
    )
    const t = clock.elapsedTime
    grp.current.rotation.set(u * Math.PI * 3.2, t * 7.5, Math.sin(u * Math.PI) * 0.4)
    const sc = 0.55 + Math.sin(u * Math.PI) * 0.45
    grp.current.scale.setScalar(sc)
  })

  return (
    <group ref={grp} visible={false}>
      {/* Gleaming 3D foil booster pack flying from chest to winning hero! */}
      <mesh>
        <boxGeometry args={[0.34, 0.52, 0.055]} />
        <meshStandardMaterial
          color={isHero ? '#7ef6e8' : '#f4c05c'}
          emissive={isHero ? '#5ee8ff' : '#ff9824'}
          emissiveIntensity={1.6}
          metalness={0.65}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <boxGeometry args={[0.35, 0.05, 0.06]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.27, 0]}>
        <boxGeometry args={[0.35, 0.05, 0.06]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  )
}

export function FlyingLootPacks({
  drops,
  startedAt,
  slotPositions,
  origin = defaultOrigin,
  riseFromChest = false,
  onDropLand,
}: {
  drops: ChestDrop[]
  startedAt: number
  slotPositions: Map<string, [number, number, number]>
  origin?: [number, number, number]
  riseFromChest?: boolean
  onDropLand: (drop: ChestDrop) => void
}) {
  if (!drops.length || !Number.isFinite(startedAt)) return null
  return (
    <group>
      {drops.map((drop) => {
        const target = slotPositions.get(drop.slotId) ?? [0, 0.03, 0.8]
        return (
          <FlyingPackItem
            key={drop.id}
            drop={drop}
            startedAt={startedAt}
            targetPos={target}
            origin={origin}
            riseFromChest={riseFromChest}
            onLand={onDropLand}
          />
        )
      })}
    </group>
  )
}

function FlyingGoldCoin({ flight, startedAt, origin, target, reducedMotion }: {
  flight: GoldFlight
  startedAt: number
  origin: [number, number, number]
  target: [number, number, number]
  reducedMotion: boolean
}) {
  const coin = useRef<Group>(null)
  useFrame(() => {
    if (!coin.current) return
    const age = performance.now() - startedAt
    const u = (age - flight.launchAtMs) / (flight.landAtMs - flight.launchAtMs)
    coin.current.visible = u >= 0 && u < 1
    if (!coin.current.visible) return
    const travel = MathUtils.smoothstep(u, .06, 1)
    coin.current.position.set(MathUtils.lerp(origin[0], target[0], travel),
      MathUtils.lerp(origin[1], target[1] + .68, travel) + Math.sin(u * Math.PI) * .71,
      MathUtils.lerp(origin[2], target[2], travel))
    coin.current.rotation.set(reducedMotion ? .90 : .90 + u * Math.PI * 2, u * .8, -.23)
  })

  return <group ref={coin} visible={false} name="Jaettu kultakolikko">
    <mesh>
      <cylinderGeometry args={[.092, .092, .031, 12]} />
      <meshStandardMaterial color="#eeac42" metalness={.44} roughness={.4} />
    </mesh>
    <mesh>
      <cylinderGeometry args={[.069, .069, .035, 12]} />
      <meshStandardMaterial color="#ffd775" metalness={.35} roughness={.44} />
    </mesh>
  </group>
}

export function FlyingGoldCoins({ flights, startedAt, slotPositions, origin, reducedMotion }: {
  flights: GoldFlight[]
  startedAt: number
  slotPositions: Map<string, [number, number, number]>
  origin: [number, number, number]
  reducedMotion: boolean
}) {
  if (!Number.isFinite(startedAt)) return null
  return <group>
    {flights.map(flight => {
      const target = slotPositions.get(flight.slotId)
      return target && <FlyingGoldCoin key={flight.slotId} flight={flight} startedAt={startedAt}
        origin={origin} target={target} reducedMotion={reducedMotion} />
    })}
  </group>
}
