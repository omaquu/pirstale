// Shadows for the Casino. The hall and the games are Gaussian splats in pixel-art layers, which do not
// take part in three.js shadow maps, so invisible proxy meshes cast the shadows (roulette table,
// Onnenpotti, columns and a rigged dealer's limbs) onto a shadow-only floor. The key light follows the
// Dev settings' light direction.
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Vector3, type DirectionalLight } from 'three'
import { getDevRenderSettings } from '../../overlay/devRenderSettings'
import { CASINO_STATIONS } from './casinoStations'
import { SPLAT_MACHINE_SCALE } from './CasinoSplats'

const COLUMNS: [number, number][] = [[-4.05, -1.7], [-4.05, 1.45], [4.05, -1.7], [4.05, 1.45]]

// Dealer limb capsules in rest metres with their joint: [from, to, radius].
type JointPoint = readonly [number, number, number, number]
const LIMBS: readonly (readonly [JointPoint, JointPoint, number])[] = [
  [[0, 0.94, -0.02, 1], [0, 1.36, -0.03, 2], 0.16],
  [[0, 1.42, -0.04, 2], [0, 1.76, -0.05, 3], 0.11],
  [[0.16, 1.357, -0.057, 5], [0.232, 1.151, -0.025, 6], 0.06],
  [[0.232, 1.151, -0.025, 6], [0.332, 0.884, 0.058, 7], 0.05],
  [[-0.16, 1.357, -0.06, 9], [-0.222, 1.148, -0.026, 10], 0.06],
  [[-0.222, 1.148, -0.026, 10], [-0.332, 0.884, 0.044, 11], 0.05],
  [[0.085, 0.942, -0.031, 13], [0.098, 0.507, -0.02, 14], 0.08],
  [[0.098, 0.507, -0.02, 14], [0.116, 0.065, -0.021, 15], 0.055],
  [[-0.085, 0.942, -0.031, 17], [-0.098, 0.507, -0.02, 18], 0.08],
  [[-0.098, 0.507, -0.02, 18], [-0.116, 0.065, -0.021, 19], 0.055],
]
const up = new Vector3(0, 1, 0)

function DealerCaster({ pose, material, position, scale }: {
  pose: MutableRefObject<Float32Array | undefined>; material: MeshBasicMaterial; position: [number, number, number]; scale: number
}) {
  const mesh = useRef<InstancedMesh>(null)
  const scratch = useMemo(() => ({ joint: new Matrix4(), a: new Vector3(), b: new Vector3(), d: new Vector3(), shape: new Object3D() }), [])
  useFrame(() => {
    const caster = mesh.current, bones = pose.current
    if (!caster || !bones) return
    const { joint, a, b, d, shape } = scratch
    LIMBS.forEach(([from, to, radius], i) => {
      a.set(from[0], from[1], from[2]).applyMatrix4(joint.fromArray(bones, from[3] * 16))
      b.set(to[0], to[1], to[2]).applyMatrix4(joint.fromArray(bones, to[3] * 16))
      const length = d.subVectors(b, a).length()
      shape.position.copy(a).lerp(b, 0.5)
      shape.quaternion.setFromUnitVectors(up, d.normalize())
      shape.scale.set(radius, length * 0.55, radius)
      shape.updateMatrix()
      caster.setMatrixAt(i, shape.matrix)
    })
    caster.instanceMatrix.needsUpdate = true
  })
  return <group position={position} scale={scale}>
    <instancedMesh ref={mesh} args={[undefined, undefined, LIMBS.length]} material={material} castShadow frustumCulled={false}>
      <capsuleGeometry args={[1, 1.4, 4, 8]} />
    </instancedMesh>
  </group>
}

export function CasinoShadows({ dealerPose, dealer }: {
  /** The rigged dealer's bones, for her limb capsules. The photo dealers cast their own shadow. */
  dealerPose?: MutableRefObject<Float32Array | undefined>
  /** Where the rigged dealer stands, in the roulette station's frame. */
  dealer?: { position: [number, number, number]; scale: number }
}) {
  const caster = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])
  useEffect(() => () => caster.dispose(), [caster])
  const light = useRef<DirectionalLight>(null)
  useFrame(() => {
    if (!light.current) return
    const cfg = getDevRenderSettings()
    const azimuth = cfg.lightAzimuth * Math.PI / 180
    const elevation = Math.max(0.35, cfg.lightElevation * Math.PI / 180)
    light.current.position.set(Math.cos(elevation) * Math.sin(azimuth) * 8, Math.sin(elevation) * 8, Math.cos(elevation) * Math.cos(azimuth) * 8)
    light.current.target.position.set(0, 0, 0)
    light.current.target.updateMatrixWorld()
    light.current.shadow.intensity = Math.min(1, 0.55 + 0.3 * cfg.keyIntensity)
  })
  const { machine, roulette } = CASINO_STATIONS
  return <>
    {/* Casts the shadows only: it adds no light to the few lit meshes in the main scene. */}
    <directionalLight ref={light} intensity={0.0001} castShadow shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6}
      shadow-camera-near={0.5} shadow-camera-far={20} shadow-bias={-0.0006} shadow-normalBias={0.03} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} receiveShadow renderOrder={2}>
      <planeGeometry args={[16, 12]} />
      <shadowMaterial transparent opacity={0.8} depthWrite={false} polygonOffset polygonOffsetFactor={-8} polygonOffsetUnits={-8} />
    </mesh>
    <group position={roulette.position} rotation={roulette.rotation}>
      <mesh position={[-0.37, 1.1, 0]} material={caster} castShadow>
        <boxGeometry args={[3.7, 0.16, 1.75]} />
      </mesh>
      <mesh position={[1.47, 1.1, 0]} material={caster} castShadow>
        <cylinderGeometry args={[0.9, 0.9, 0.16, 24]} />
      </mesh>
      {[-1.5, 0.9].map(x => <mesh key={x} position={[x, 0.55, 0]} material={caster} castShadow>
        <boxGeometry args={[0.4, 1.05, 0.7]} />
      </mesh>)}
      {dealer && dealerPose && <DealerCaster pose={dealerPose} material={caster} position={dealer.position} scale={dealer.scale} />}
    </group>
    <group position={machine.position} rotation={machine.rotation} scale={SPLAT_MACHINE_SCALE}>
      <mesh position={[0, 1.4, 0]} material={caster} castShadow>
        <boxGeometry args={[1.4, 2.8, 0.95]} />
      </mesh>
    </group>
    {COLUMNS.map(([x, z]) => <mesh key={`${x}${z}`} position={[x, 2.4, z]} material={caster} castShadow>
      <cylinderGeometry args={[0.32, 0.36, 4.8, 16]} />
    </mesh>)}
  </>
}
