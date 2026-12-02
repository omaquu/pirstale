import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, Group } from 'three'
import { drawTexture, tableInlay } from './textures'

const neon = new Color('#a95eea').multiplyScalar(2.4)
const cyan = new Color('#8ee4ff').multiplyScalar(2.4)
const indigo = '#322443'
const metal = '#6f5276'
const shadow = '#20192c'
const tableWidth = 0.86
const tableLength = 1.08
const tableSegments = 24

function TableBand({ y, upper, lower, thickness, color }: {
  y: number; upper: number; lower: number; thickness: number; color: string
}) {
  return (
    <mesh position-y={y} scale={[tableWidth, 1, tableLength]}>
      <cylinderGeometry args={[upper, lower, thickness, tableSegments]} />
      <meshStandardMaterial color={color} metalness={0.45} roughness={0.51} />
    </mesh>
  )
}

function CardSlotPad({ x, z }: { x: number; z: number }) {
  const w = 0.78
  const h = 1.08
  const t = 0.028
  return (
    <group position={[x, 0.022, z]} rotation-x={-Math.PI / 2}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color="#170f24" transparent opacity={0.62} depthWrite={false} />
      </mesh>
      <mesh position={[0, h / 2 - t / 2, 0.002]}>
        <planeGeometry args={[w, t]} />
        <meshBasicMaterial color="#b480f2" transparent opacity={0.78} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, -h / 2 + t / 2, 0.002]}>
        <planeGeometry args={[w, t]} />
        <meshBasicMaterial color="#b480f2" transparent opacity={0.78} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[-w / 2 + t / 2, 0, 0.002]}>
        <planeGeometry args={[t, h]} />
        <meshBasicMaterial color="#b480f2" transparent opacity={0.78} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[w / 2 - t / 2, 0, 0.002]}>
        <planeGeometry args={[t, h]} />
        <meshBasicMaterial color="#b480f2" transparent opacity={0.78} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  )
}

function CrystalLamp({ x, z, reducedMotion }: { x: number; z: number; reducedMotion: boolean }) {
  const crystal = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!crystal.current || reducedMotion) return
    crystal.current.rotation.y = clock.elapsedTime * (x < 0 ? 0.65 : -0.65)
    crystal.current.position.y = 0.52 + Math.sin(clock.elapsedTime * 1.8 + x) * 0.036
  })
  return (
    <group position={[x, 0.04, z]}>
      <mesh position-y={0.06}>
        <cylinderGeometry args={[0.26, 0.31, 0.12, 8]} />
        <meshStandardMaterial color={shadow} metalness={0.54} roughness={0.43} />
      </mesh>
      <mesh position-y={0.14}>
        <cylinderGeometry args={[0.21, 0.25, 0.05, 8]} />
        <meshStandardMaterial color={metal} metalness={0.48} roughness={0.44} />
      </mesh>
      <mesh position-y={0.171} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.127, 0.17, 8]} />
        <meshBasicMaterial color={cyan} toneMapped={false} />
      </mesh>
      <group ref={crystal} position-y={0.52}>
        <mesh scale={[0.13, 0.3, 0.13]} rotation-z={0.19}>
          <octahedronGeometry />
          <meshStandardMaterial color="#a6e5ff" emissive="#577de9" emissiveIntensity={2.2}
            metalness={0.18} roughness={0.29} flatShading />
        </mesh>
        <mesh rotation-x={Math.PI / 2.4}>
          <torusGeometry args={[0.23, 0.006, 5, 28]} />
          <meshBasicMaterial color={cyan} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

export function RitualTable({ reducedMotion }: { reducedMotion: boolean }) {
  const inlay = useMemo(tableInlay, [])
  const top = useMemo(() => drawTexture(1024, 1024, (ctx) => {
    const stone = ctx.createRadialGradient(512, 470, 120, 512, 512, 630)
    stone.addColorStop(0, '#40324f')
    stone.addColorStop(1, '#20192b')
    ctx.fillStyle = stone
    ctx.fillRect(0, 0, 1024, 1024)
    for (let index = 0; index < 130; index++) {
      const offset = (index * 91) % 1024
      ctx.strokeStyle = index % 8 === 0 ? '#110c1c47' : '#9a7cb317'
      ctx.beginPath()
      ctx.moveTo(0, offset)
      ctx.bezierCurveTo(340, offset - 30, 620, offset + 30, 1024, offset - 15)
      ctx.stroke()
    }
    for (const offset of [197, 415, 610, 817]) {
      ctx.strokeStyle = '#171020'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, offset)
      ctx.lineTo(1024, offset)
      ctx.stroke()
    }
  }), [])
  useEffect(() => () => {
    inlay.dispose()
    top.dispose()
  }, [inlay, top])

  return (
    <group>
      <TableBand y={-0.64} upper={3.3} lower={3.16} thickness={0.28} color={shadow} />
      <TableBand y={-0.46} upper={3.77} lower={3.38} thickness={0.22} color={indigo} />
      <TableBand y={-0.32} upper={4.08} lower={3.82} thickness={0.10} color={metal} />
      <TableBand y={-0.19} upper={4.21} lower={4.05} thickness={0.19} color={shadow} />
      <mesh position-y={-0.091} scale={[tableWidth, 1, tableLength]}>
        <cylinderGeometry args={[4.24, 4.2, 0.025, tableSegments, 1, true]} />
        <meshBasicMaterial color={neon} toneMapped={false} />
      </mesh>
      <TableBand y={-0.04} upper={4.31} lower={4.19} thickness={0.085} color={indigo} />
      <mesh position-y={0.007} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]}>
        <circleGeometry args={[4.19, tableSegments]} />
        <meshStandardMaterial color="#d9bce3" map={top} metalness={0.2} roughness={0.78} />
      </mesh>
      <mesh position-y={0.012} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]}>
        <ringGeometry args={[4.09, 4.13, tableSegments]} />
        <meshBasicMaterial color="#a17bb7" />
      </mesh>
      <mesh position={[0, 0.019, 0.05]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4.6, 5.6]} />
        <meshBasicMaterial map={inlay} transparent depthWrite={false} opacity={0.85} />
      </mesh>
      {[-2, -1, 0, 1, 2].map((slot) => (
        <CardSlotPad key={slot} x={slot * 0.95} z={2.95 - Math.abs(slot / 2) * 0.14} />
      ))}
      {[-1, 1].map((side) => (
        <CrystalLamp key={side} x={side * 2.82} z={-0.55} reducedMotion={reducedMotion} />
      ))}
    </group>
  )
}
