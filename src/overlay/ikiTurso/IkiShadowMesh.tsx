import { useEffect, useMemo, useRef } from 'react'
import { MeshBasicMaterial, Vector3, Vector4, type Mesh } from 'three'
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

export function useIkiShadowMesh() {
  const rig = useMemo(getIkiRig, [])
  const beamBlockers=useMemo(() => [...rig.shadowBody,...rig.shadowHead].map(point=>new Vector4(0,-100,0,point.radius)), [rig])
  const bodyMeshes = useRef<(Mesh | null)[]>([])
  const headMeshes = useRef<(Mesh | null)[]>([])
  const shadowOnly = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])
  useEffect(() => () => shadowOnly.dispose(), [shadowOnly])
  const scratch = useMemo(() => ({ a: new Vector3(), b: new Vector3(), delta: new Vector3() }), [])
  const update = (pose: Float32Array) => {
    const { a, b, delta } = scratch
    for (let i = 0; i < bodyMeshes.current.length; i++) {
      const mesh = bodyMeshes.current[i]
      if (!mesh) continue
      applyPose(rig.shadowBody[i], pose, a)
      applyPose(rig.shadowBody[i + 1], pose, b)
      mesh.visible = Math.max(a.y, b.y) > -.09
      beamBlockers[i].set(a.x,a.y,a.z,rig.shadowBody[i].radius*.92)
      beamBlockers[i+1].set(b.x,b.y,b.z,rig.shadowBody[i+1].radius*.92)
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
      beamBlockers[rig.shadowBody.length+i].set(mesh.position.x,mesh.position.y,mesh.position.z,rig.shadowHead[i].radius)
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
  return { element, update, beamBlockers }
}
