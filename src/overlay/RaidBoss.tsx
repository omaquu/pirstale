import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import { Color, Group, Quaternion, Vector3 } from 'three'

type Point = [number, number, number]
const ruby = new Color('#ff416c').multiplyScalar(4)
const rose = new Color('#fa6be1').multiplyScalar(2.2)
const armor = '#382331'
const iron = '#522d3c'
const trim = '#9b5b54'
const dark = '#190f1d'
const up = new Vector3(0, 1, 0)

function Taper({ from, to, start, end, color }: {
  from: Point; to: Point; start: number; end: number; color: string
}) {
  const origin = new Vector3(...from)
  const direction = new Vector3(...to).sub(origin)
  const mid = origin.addScaledVector(direction, 0.5)
  const rotation = new Quaternion().setFromUnitVectors(up, direction.clone().normalize())
  return (
    <mesh position={mid} quaternion={rotation}>
      <cylinderGeometry args={[end, start, direction.length(), 5]} />
      <meshStandardMaterial color={color} metalness={0.46} roughness={0.44} flatShading />
    </mesh>
  )
}

export function RaidBoss({ reducedMotion, health, strikeClock }: { reducedMotion: boolean; health: number; strikeClock: RefObject<number> }) {
  const body = useRef<Group>(null)
  const heart = useRef<Group>(null)
  const seal = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!body.current || !heart.current || !seal.current || reducedMotion) return
    const t = clock.elapsedTime
    body.current.position.y = Math.sin(t * 1.3) * 0.032
    const age = (performance.now() - strikeClock.current) / 1000 - .64
    const recoil = age >= 0 && age < .5 ? Math.sin(age * 21) * (1 - age * 2) : 0
    body.current.rotation.z = (health === 0 ? -.22 : 0) + Math.sin(t * 0.86) * .013 + recoil * .15
    body.current.rotation.x = recoil * -.21
    heart.current.rotation.y = t * 1.05
    seal.current.rotation.z = t * 0.11
  })

  return (
    <group position={[0.89, 0.06, -1.51]} rotation-y={-0.13}>
      <mesh position-y={0.041}>
        <cylinderGeometry args={[0.91, 1.03, 0.12, 8]} />
        <meshStandardMaterial color={dark} metalness={0.5} roughness={0.46} />
      </mesh>
      <mesh position-y={0.11} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.79, 0.83, 8]} />
        <meshBasicMaterial color={ruby} toneMapped={false} />
      </mesh>
      <group position={[0, 2.16, -0.39]} ref={seal}>
        <mesh>
          <torusGeometry args={[1.0, 0.012, 6, 48]} />
          <meshBasicMaterial color={rose} toneMapped={false} />
        </mesh>
        <mesh rotation-z={Math.PI / 6}>
          <torusGeometry args={[1.11, 0.008, 5, 6]} />
          <meshBasicMaterial color="#72336d" />
        </mesh>
        {Array.from({ length: 8 }, (_, index) => {
          const angle = index * Math.PI / 4
          return (
            <mesh key={index} position={[Math.cos(angle) * 1.11, Math.sin(angle) * 1.11, 0]} rotation-z={angle}>
              <octahedronGeometry args={[0.045]} />
              <meshBasicMaterial color={rose} toneMapped={false} />
            </mesh>
          )
        })}
      </group>
      <group ref={body}>
        <mesh position-y={0.63} scale={[1, 1, 0.82]}>
          <cylinderGeometry args={[0.39, 0.79, 0.95, 6]} />
          <meshStandardMaterial color={dark} metalness={0.3} roughness={0.61} flatShading />
        </mesh>
        <mesh position-y={1.18} scale={[0.97, 0.92, 0.51]} rotation-y={Math.PI / 4}>
          <octahedronGeometry />
          <meshStandardMaterial color={armor} metalness={0.54} roughness={0.42} flatShading />
        </mesh>
        <mesh position={[0, 1.26, 0.32]} scale={[0.44, 0.59, 0.19]}>
          <octahedronGeometry />
          <meshStandardMaterial color={iron} metalness={0.53} roughness={0.46} flatShading />
        </mesh>
        <mesh position={[0, 1.32, 0.512]} rotation-z={Math.PI / 4}>
          <torusGeometry args={[0.22, 0.029, 6, 4]} />
          <meshStandardMaterial color={trim} metalness={0.55} roughness={0.39} />
        </mesh>
        <group ref={heart} position={[0, 1.32, 0.56]}>
          <mesh scale={[0.128, 0.19, 0.12]}>
            <octahedronGeometry />
            <meshBasicMaterial color={ruby} toneMapped={false} />
          </mesh>
        </group>
        <mesh position={[0, 2.06, 0.1]} scale={[0.43, 0.58, 0.39]} rotation-y={0.25}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={dark} metalness={0.27} roughness={0.49} flatShading />
        </mesh>
        <mesh position={[0, 2.06, 0.305]} scale={[0.285, 0.42, 0.235]}>
          <octahedronGeometry />
          <meshStandardMaterial color="#77515c" metalness={0.47} roughness={0.52} flatShading />
        </mesh>
        <mesh position={[0, 2.39, 0.295]} scale={[0.15, 0.34, 0.115]}>
          <octahedronGeometry />
          <meshStandardMaterial color={iron} metalness={0.6} roughness={0.44} flatShading />
        </mesh>
        <mesh position={[0, 2.36, 0.409]} scale={[0.052, 0.083, 0.031]}>
          <octahedronGeometry />
          <meshBasicMaterial color={rose} toneMapped={false} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 0.107, 2.13, 0.463]} scale={[0.104, 0.026, 0.026]} rotation-z={side * 0.32}>
              <octahedronGeometry />
              <meshBasicMaterial color={ruby} toneMapped={false} />
            </mesh>
            <mesh position={[side * 0.58, 1.53, 0.05]} scale={[0.48, 0.31, 0.44]} rotation-z={side * 0.19}>
              <icosahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={iron} metalness={0.6} roughness={0.39} flatShading />
            </mesh>
            <Taper from={[side * 0.62, 1.58, 0.06]} to={[side * 1.11, 1.93, 0.02]} start={0.23} end={0.016} color={trim} />
            <Taper from={[side * 0.7, 1.38, 0.04]} to={[side * 0.96, 0.92, 0.44]} start={0.24} end={0.19} color={armor} />
            <Taper from={[side * 0.97, 0.95, 0.42]} to={[side * 0.91, 0.27, 0.63]} start={0.2} end={0.12} color={iron} />
            <Taper from={[side * 0.22, 2.36, 0.07]} to={[side * 0.43, 2.61, 0.04]} start={0.155} end={0.109} color={iron} />
            <Taper from={[side * 0.43, 2.61, 0.04]} to={[side * 0.46, 2.83, 0.009]} start={0.109} end={0.065} color={trim} />
            <Taper from={[side * 0.46, 2.83, 0.009]} to={[side * 0.34, 3.04, 0.04]} start={0.065} end={0} color={trim} />
            <mesh position={[side * 0.59, 1.52, 0.454]} scale={[0.15, 0.028, 0.025]} rotation-z={side * 0.17}>
              <octahedronGeometry />
              <meshBasicMaterial color={ruby} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
