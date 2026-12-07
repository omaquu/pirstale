import { useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, MeshBasicMaterial, Vector3, type Mesh } from 'three'
import { IKI_ORIGIN, IKI_SCALE, getIkiRig } from './rig'

type RestPoint = { p: number[]; joint: number; radius: number }
const up = new Vector3(0, 1, 0)
function applyPose(point: RestPoint, pose: Float32Array, out: Vector3) {
  const joint = Math.floor(point.joint)
  const weight = point.joint - joint
  const at = joint * 16
  const [x, y, z] = point.p
  const axis = (i: number) => pose[i] * x + pose[i + 4] * y + pose[i + 8] * z + pose[i + 12]
  const value = (i: number) => axis(at + i) * (1 - weight) + (weight ? axis(at + i + 16) * weight : 0)
  return out.set(value(0), value(1), value(2))
}

// A closed under-skin in the boss colour/depth pass fills stretched scale seams.
function makeSerpentHull(rings: ReturnType<typeof getIkiRig>['hullRings']) {
  const sides = 12
  const rest = new Float32Array(rings.length * sides * 3)
  const indices: number[] = [], colors: number[] = []
  const flank = new Color('#315e70'), belly = new Color('#567781'), shade = new Color()
  for (const [row, ring] of rings.entries()) {
    for (let col = 0; col < sides; col++) {
      const angle = 2 * Math.PI * col / sides, c = Math.cos(angle), s = Math.sin(angle)
      const idx = row * sides + col
      for (let axis = 0; axis < 3; axis++)
        rest[idx * 3 + axis] = ring.p[axis] + ring.side[axis] * c + ring.up[axis] * s
      shade.copy(flank).lerp(belly, Math.max(0, -s)).toArray(colors, idx * 3)
      if (row === 0) continue
      const next = row * sides + (col + 1) % sides
      indices.push(idx - sides, idx, next, idx - sides, next, next - sides)
    }
  }
  const geom = new BufferGeometry()
  const positions = new Float32BufferAttribute(rest.slice(), 3).setUsage(DynamicDrawUsage)
  geom.setAttribute('position', positions)
  geom.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geom.setIndex(indices)
  function poseHull(pose: Float32Array) {
    for (let row = 0; row < rings.length; row++) {
      const m = Math.round(rings[row].joint) * 16
      for (let col = 0; col < sides; col++) {
        const i = (row * sides + col) * 3, x = rest[i], y = rest[i+1], z = rest[i+2]
        positions.setXYZ(i/3, pose[m]*x + pose[m+4]*y + pose[m+8]*z + pose[m+12],
          pose[m+1]*x + pose[m+5]*y + pose[m+9]*z + pose[m+13],
          pose[m+2]*x + pose[m+6]*y + pose[m+10]*z + pose[m+14])
      }
    }
    positions.needsUpdate = true
  }
  return { geom, poseHull }
}

export function useIkiShadowMesh() {
  const rig = useMemo(getIkiRig, [])
  const hull = useMemo(() => makeSerpentHull(rig.hullRings), [rig])
  useEffect(() => () => hull.geom.dispose(), [hull])
  const bodyMeshes = useRef<(Mesh | null)[]>([])
  const headMeshes = useRef<(Mesh | null)[]>([])
  const shadowOnly = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])
  useEffect(() => () => shadowOnly.dispose(), [shadowOnly])
  const scratch = useMemo(() => ({ a: new Vector3(), b: new Vector3(), delta: new Vector3() }), [])
  const update = (pose: Float32Array) => {
    hull.poseHull(pose)
    const { a, b, delta } = scratch
    for (let i = 0; i < bodyMeshes.current.length; i++) {
      const mesh = bodyMeshes.current[i]
      if (!mesh) continue
      applyPose(rig.shadowBody[i], pose, a)
      applyPose(rig.shadowBody[i + 1], pose, b)
      mesh.visible = Math.max(a.y, b.y) > -.09
      const length = delta.subVectors(b, a).length()
      if (length < .0001) continue
      mesh.position.copy(a).lerp(b, .5)
      mesh.quaternion.setFromUnitVectors(up, delta.multiplyScalar(1 / length))
      mesh.scale.y = length * 1.05
    }
    for (let i = 0; i < headMeshes.current.length; i++) {
      const mesh = headMeshes.current[i]
      if (!mesh) continue
      applyPose(rig.shadowHead[i], pose, mesh.position)
      mesh.visible = mesh.position.y > -.14
    }
  }
  const element = <group name="Iki-Turson animoitu varjoverkko" position={IKI_ORIGIN} scale={IKI_SCALE}>
    {rig.shadowBody.slice(0, -1).map(({ radius }, i) => <mesh
      key={i} ref={ref => { bodyMeshes.current[i] = ref }} castShadow material={shadowOnly} visible={false}>
      <cylinderGeometry args={[rig.shadowBody[i + 1].radius * .94, radius * .94, 1, 8]} />
    </mesh>)}
    {rig.shadowHead.map(({ radius }, i) => <mesh key={i}
      ref={ref => { headMeshes.current[i] = ref }} castShadow material={shadowOnly} visible={false}>
      <sphereGeometry args={[radius, 8, 6]} />
    </mesh>)}
  </group>
  const skin = <mesh name="Suomujen alainen iho" geometry={hull.geom} position={IKI_ORIGIN}
    scale={IKI_SCALE} frustumCulled={false}><meshBasicMaterial vertexColors /></mesh>
  return { element, skin, update }
}
