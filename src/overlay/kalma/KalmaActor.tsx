import { useCallback, useMemo, useRef } from 'react'
import { Matrix4, Quaternion, Vector3, type Group } from 'three'
import { GaussianActor } from '../GaussianActor'
import { getDevRenderSettings } from '../devRenderSettings'
import { buildScene } from './kalma.js'
import { arms } from './kalma-skeleton.js'
import { KALMA_ORIGIN, KALMA_SCALE, moveDuration, type KalmaTrial } from './kalmaTrial'

let model: ReturnType<typeof buildScene> | undefined

export const getKalmaRig = () => model ??= buildScene()

const shadows = [
  { joint: 1, position: [0, 1.57, .07], size: [.49, 1.41, .32] },
  { joint: 5, position: [0, 2.72, .08], size: [.78, .87, .43] },
  { joint: 4, position: [-.03, 4.17, .26], size: [.51, .85, .49] },
  { joint: 7, position: [-1.65, 3.55, .67], size: [.28, .12, .21] },
  { joint: 8, position: [1.93, 2.93, 1.24], size: [.27, .16, .21] },
] as const

const armSegments = arms.flatMap(({ shoulder, elbow, wrist }, index) =>
  [[shoulder, elbow], [elbow, wrist]].map(([from, to]) => {
    const a = new Vector3().fromArray(from), b = new Vector3().fromArray(to)
    return {
      joint: index + 2, center: a.clone().lerp(b, .5), length: a.distanceTo(b),
      rotation: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.sub(a).normalize()),
    }
  }),
)
const proxyJoints = [...shadows.map(shape => shape.joint), ...armSegments.map(segment => segment.joint)]
const dither = () => getDevRenderSettings().dither

export function KalmaActor({ trial, hitAt, reducedMotion }: { trial?: KalmaTrial; hitAt: number; reducedMotion: boolean }) {
  const rig = useMemo(getKalmaRig, [])
  const proxy = useRef<Group>(null)
  const matrix = useMemo(() => new Matrix4(), [])
  const sample = useCallback((pose: Float32Array, clock: number) => {
    const age = trial ? (performance.now() - trial.at) / 1000 : 0
    const active = trial && age >= 0 && age < moveDuration[trial.move] / 1000
    const clip = !active ? 'intro' : ({
      intro: 'intro', skulls: 'bite', vortex: 'attack', shield: 'sweep', scratch: 'sweep',
    } as const)[trial.move]
    const hitAge = (performance.now() - hitAt) / 1000
    const impact = hitAge >= 0 && hitAge < .72
      ? Math.sin(Math.min(1, hitAge / .11) * Math.PI / 2) * Math.exp(-5.4*hitAge) * Math.cos(9*hitAge) : 0
    rig.animate(active ? age : 4.2 + (reducedMotion ? 0 : clock), pose, 0, undefined, clip,
      impact*(reducedMotion ? .38 : 1), reducedMotion ? 0 : 1)
    proxy.current?.children.forEach((shape, index) => {
      matrix.fromArray(pose, proxyJoints[index] * 16)
      shape.matrix.copy(matrix)
      shape.matrixWorldNeedsUpdate = true
    })
  }, [hitAt, matrix, reducedMotion, rig, trial])

  return <>
    <GaussianActor data={rig} position={KALMA_ORIGIN} scale={KALMA_SCALE} sample={sample}
      dither={dither} name="Kalma" />
    <group ref={proxy} position={KALMA_ORIGIN} scale={KALMA_SCALE} name="Kalman varjoverkko">
      {shadows.map(({ joint, position, size }) => <group key={joint} matrixAutoUpdate={false}>
        <mesh position={position} scale={size} castShadow>
          <sphereGeometry args={[1, 9, 7]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      </group>)}
      {armSegments.map(({ joint, center, length, rotation }, index) => (
        <group key={`${joint}-${index}`} matrixAutoUpdate={false}>
          <mesh position={center} quaternion={rotation} castShadow>
            <cylinderGeometry args={[.099, .109, length, 8]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  </>
}
