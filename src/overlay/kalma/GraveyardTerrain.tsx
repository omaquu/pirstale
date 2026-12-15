import { useMemo } from 'react'
import { ArenaArtLayer } from '../ArenaArtLayer'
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
  // Compact in place: the unsized source is private to this build.
  const source = buildScene('terrain')
  const { points, shapes, normals, rotations, skin } = source
  let count = 0
  for (let i = 0; i < source.skin.length; i++) {
    const p = i * 10
    const x = source.points[p] * cemeteryScale
    const z = source.points[p + 2] * cemeteryScale + cemeteryOrigin[2]
    const radial = Math.hypot(x / radii[0], z / radii[1])
    const soil = i < 22850
    if (soil && radial > .995) continue
    const extent = 2.75 * cemeteryScale * Math.max(points[p+3],points[p+4],points[p+5])
    const underCard = z > -.25 - extent && footprints.some(pad => {
      const dx=x-pad.x, dz=z-pad.z
      return Math.abs(dx*pad.cosine-dz*pad.sine) < pad.halfWidth+.075+extent &&
        Math.abs(dx*pad.sine+dz*pad.cosine) < pad.halfLength+.075+extent
    })
    // Retain the original soil and gravel under the cards; cull raised props only.
    if (underCard && !soil && points[p+1] > .13) continue
    if (underCard) points[p+1] = Math.min(points[p+1],.045)
    if (count !== i) {
      shapes[count] = shapes[i]
      points.copyWithin(count*10,p,p+10)
      normals.copyWithin(count*3,i*3,i*3+3)
      rotations.copyWithin(count*4,i*4,i*4+4)
    }
    count++
  }
  cemetery = { shapes:shapes.subarray(0,count), points:points.subarray(0,count*10), normals:normals.subarray(0,count*3),
    rotations:rotations.subarray(0,count*4), skin:skin.subarray(0,count), jointCount:1 }
  return cemetery
}

export function GraveyardTerrain() {
  const data = useMemo(cemeteryModel, [])
  return <group name="Kalman hautausmaa">
    <mesh position-y={-.45} scale={[.86, 1, 1.08]} receiveShadow>
      <cylinderGeometry args={[4.30, 4.19, .628, 96]} />
      <meshStandardMaterial color="#252e2d" roughness={.95} />
    </mesh>
    <ArenaArtLayer kind="table" solidSurface renderOrder={1}>
      <GaussianActor name="Kalma · kalmisto" data={data} position={cemeteryOrigin}
        scale={cemeteryScale} sample={staticPose} artLayer="table" solidSurface />
    </ArenaArtLayer>
    <mesh position-y={.001} rotation-x={-Math.PI / 2} scale={[radii[0], radii[1], 1]} receiveShadow renderOrder={2}>
      <circleGeometry args={[1, 96]} />
      <shadowMaterial transparent opacity={.45} depthWrite={false} />
    </mesh>
  </group>
}
