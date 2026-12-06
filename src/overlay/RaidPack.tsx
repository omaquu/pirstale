import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import { Color, Group } from 'three'
import type { PackReveal } from '../cards/card'
import { awardedItems, broadcastHeroCards, PackRewardCards } from '../viewer/PackRewardCards'

export function RaidPack({ opening, reducedMotion }: { opening: PackReveal; reducedMotion: boolean }) {
  const start = useRef(performance.now())
  const wrap = useRef<Group>(null)
  const burst = useRef<Group>(null)
  const [revealed, setRevealed] = useState(false)
  const heroes = useMemo(() => broadcastHeroCards(opening.heroDrafts, opening.character, opening.characterTier), [opening])
  const items = useMemo(() => awardedItems(opening.items ?? opening.rare), [opening])
  const glow = useMemo(() => new Color(opening.rare.length ? '#ffc155' : '#bc83ff').multiplyScalar(3), [opening])

  useFrame(() => {
    if (!wrap.current || !burst.current) return
    const elapsed = (performance.now() - start.current) / 1000
    const crack = reducedMotion ? 0.3 : 0.85
    wrap.current.visible = elapsed < crack
    const rise = reducedMotion ? 1 : Math.min(1, elapsed / crack)
    wrap.current.rotation.y = reducedMotion ? 0 : elapsed * 10
    wrap.current.scale.setScalar(0.5 + rise * 0.65)
    wrap.current.position.y = -0.55 + rise * 0.65
    burst.current.visible = elapsed >= crack && elapsed < crack + 0.78
    burst.current.scale.setScalar(reducedMotion ? 1 : Math.max(0.1, (elapsed - crack) * 2.4))
    if (!revealed && elapsed >= crack) setRevealed(true)
  })

  return <group position={[0.07, 2.47, 2]}>
    <group ref={wrap}>
      <mesh rotation-x={-0.14}>
        <boxGeometry args={[0.83, 1.13, 0.13]} />
        <meshStandardMaterial color="#9b69af" emissive="#471d56" emissiveIntensity={1.4} metalness={0.47} roughness={0.34} />
      </mesh>
      {[-0.51, 0.51].map((y) => <mesh position={[0, y, 0]} key={y}>
        <boxGeometry args={[0.87, 0.12, 0.15]} /><meshBasicMaterial color="#edc492" />
      </mesh>)}
      <mesh position-z={0.078}><octahedronGeometry args={[0.19]} /><meshBasicMaterial color={glow} toneMapped={false} /></mesh>
    </group>
    <group ref={burst} visible={false}>
      <mesh><torusGeometry args={[0.75, 0.025, 12, 64]} /><meshBasicMaterial color={glow} toneMapped={false} /></mesh>
      {Array.from({ length: 10 }, (_, index) => {
        const angle = index * Math.PI / 5
        return <mesh key={index} position={[Math.cos(angle) * 1.02, Math.sin(angle) * 0.88, 0.05]}>
          <octahedronGeometry args={[0.068]} /><meshBasicMaterial color={glow} toneMapped={false} />
        </mesh>
      })}
    </group>
    {revealed && <Html center zIndexRange={[32, 30]} style={{ pointerEvents: 'none' }}>
      <div className="pack-broadcast-rewards"><PackRewardCards heroes={heroes} items={items} /></div>
    </Html>}
  </group>
}
