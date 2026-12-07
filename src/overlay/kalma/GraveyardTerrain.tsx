import { useMemo } from 'react'
import { GaussianActor, type GaussianModel } from '../GaussianActor'
import { TABLE_SLOT_COUNT, tableSlotTransform } from '../formation'
import { buildScene } from './kalma.js'

const slotPads = Array.from({ length: TABLE_SLOT_COUNT }, (_, index) => tableSlotTransform(index))
const footprints = slotPads.map(({ position, rotation, scale }) => ({
  x: position[0], z: position[2], cosine: Math.cos(rotation[2]), sine: Math.sin(rotation[2]),
  halfWidth: .875 * scale, halfLength: 1.215 * scale,
}))
const radii = [4.33 * .86, 4.33 * 1.08] as const
export const cemeteryScale = .42
export const cemeteryOrigin = [0, -.076, -.35] as const
const staticPose = () => {}
let cemetery: GaussianModel | undefined

function cemeteryModel(): GaussianModel {
  if (cemetery) return cemetery
  // Use Kalma.html's exact arena pass. Crop only at the common raid tabletop boundary.
  const source = buildScene('terrain')
  const shapes: number[] = [], points: number[] = [], normals: number[] = [], rotations: number[] = []
  for (let i = 0; i < source.skin.length; i++) {
    const p = i * 10
    const x = source.points[p] * cemeteryScale
    const z = source.points[p + 2] * cemeteryScale + cemeteryOrigin[2]
    const radial = Math.hypot(x / radii[0], z / radii[1])
    // First two source passes lay down broad ground and gravel. The rest are authored
    // figures and props: fit their outer branches inside the lip without cutting them apart.
    const backdrop = source.points[p + 9] < .09 && source.points[p + 2] < -10
    const crop = i < 22850 || backdrop
    if (crop && radial > .995) continue
    const fit = !crop && radial > .90 ? (.90 + .095 * (1 - Math.exp(-10 * (radial - .90)))) / radial : 1
    const extent = 2.75 * cemeteryScale * Math.max(...source.points.subarray(p+3,p+6))
    if (footprints.some(pad => {
      const dx=x*fit-pad.x, dz=z*fit-pad.z
      return Math.abs(dx*pad.cosine-dz*pad.sine) < pad.halfWidth+.075+extent &&
        Math.abs(dx*pad.sine+dz*pad.cosine) < pad.halfLength+.075+extent
    })) continue
    shapes.push(source.shapes[i])
    points.push(x * fit / cemeteryScale, source.points[p + 1], (z * fit - cemeteryOrigin[2]) / cemeteryScale,
      ...source.points.subarray(p + 3, p + 10))
    normals.push(...source.normals.subarray(i * 3, i * 3 + 3))
    rotations.push(...source.rotations.subarray(i * 4, i * 4 + 4))
  }
  cemetery = { shapes: Uint8Array.from(shapes), points: Float32Array.from(points), normals: Float32Array.from(normals),
    rotations: Float32Array.from(rotations), skin: new Float32Array(points.length / 10), jointCount: 1 }
  return cemetery
}

export function GraveyardTerrain() {
  const data = useMemo(cemeteryModel, [])
  return <group name="Kalman hautausmaa">
    <mesh position-y={-.45} scale={[.86, 1, 1.08]} receiveShadow>
      <cylinderGeometry args={[4.30, 4.19, .628, 96]} />
      <meshStandardMaterial color="#252e2d" roughness={.95} />
    </mesh>
    <GaussianActor name="Kalma.html · hautausmaan splatit" data={data} position={cemeteryOrigin}
      scale={cemeteryScale} sample={staticPose} artLayer="table" />
    <mesh position-y={.001} rotation-x={-Math.PI / 2} scale={[radii[0], radii[1], 1]} receiveShadow renderOrder={2}>
      <circleGeometry args={[1, 96]} />
      <shadowMaterial transparent opacity={.45} depthWrite={false} />
    </mesh>
    {slotPads.map(({ position: [x, , z], rotation, scale }, index) => (
      <group key={index} name={`Kalman korttipaikka ${index + 1}`} position={[x, .011, z]} rotation={rotation}>
        <mesh position-z={-.015} renderOrder={2} receiveShadow>
          <boxGeometry args={[1.75 * scale, 2.43 * scale, .028]} />
          <meshStandardMaterial color="#303830" roughness={.78} />
        </mesh>
        <mesh position-z={.002} renderOrder={2}>
          <planeGeometry args={[1.72 * scale, 2.39 * scale]} />
          <meshStandardMaterial color="#566d5e" emissive="#2e523d" emissiveIntensity={.40} roughness={.82} />
        </mesh>
        <mesh position-z={.004} renderOrder={2}>
          <planeGeometry args={[1.65 * scale, 2.32 * scale]} />
          <meshStandardMaterial color="#26362f" roughness={.86} />
        </mesh>
      </group>
    ))}
  </group>
}
