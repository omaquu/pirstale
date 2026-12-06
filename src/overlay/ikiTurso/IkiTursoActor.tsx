import { useFrame } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Vector2, type Group,
} from 'three'
import { GaussianActor } from '../GaussianActor'
import { getDevRenderSettings } from '../devRenderSettings'
import { useIkiShadowMesh } from './IkiShadowMesh'
import { IkiWaterEffects } from './IkiWaterEffects'
import { getIkiRig, IKI_ORIGIN, IKI_SCALE, sampleIkiPose, type IkiTrial } from './rig'

const beamVertex = /* glsl */ `
attribute vec2 glow;
uniform float uViewport;
varying float vGlow;
void main() {
  vGlow=glow.y;
  gl_PointSize=clamp(glow.x*uViewport*abs(projectionMatrix[1][1])*.37,2.,130.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const beamFragment = /* glsl */ `
varying float vGlow;
void main() {
  vec2 p=gl_PointCoord*2.-1.;
  float density=vGlow*exp(-4.4*dot(p,p));
  if (density<.001) discard;
  gl_FragColor=vec4(.71,.42,.13,density);
}
`

function makeBeam() {
  const positions: number[] = [], glows: number[] = []
  for (let i = 0; i < 128; i++) {
    const r = .72 + i * .058
    for (let j = 0; j < 5; j++) {
      positions.push(r, r * .032 + Math.sin(i * 7.1 + j * 2.43) * r * .042,
        Math.sin(i * 3.93 + j * 2.97) * r * .053)
      glows.push(.27 + r * .104, Math.max(.004, .017 - r * .0016))
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('glow', new Float32BufferAttribute(glows, 2))
  return geometry
}

export default function IkiTursoActor({ trial, reducedMotion }: { trial?: IkiTrial; reducedMotion: boolean }) {
  const rig = useMemo(getIkiRig, [])
  const shadow = useIkiShadowMesh()
  const data = useMemo(() => {
    const points: number[] = [], bones: number[] = [], normals: number[] = []
    for (let i = 0; i < rig.skin.length; i++) {
      if (rig.modes[i] !== 0) continue
      const p = i * 10
      points.push(...rig.points.subarray(p, p + 10))
      bones.push(rig.skin[i])
      normals.push(...rig.normals.subarray(i * 3, i * 3 + 3))
    }
    return { points: Float32Array.from(points), normals: Float32Array.from(normals), skin: Float32Array.from(bones), jointCount: rig.jointCount }
  }, [rig])
  const beam = useRef<Group>(null)
  const beamGeometry = useMemo(makeBeam, [])
  const beamUniforms = useMemo(() => ({ uViewport: { value: 720 } }), [])
  const viewport = useMemo(() => new Vector2(), [])
  const sample = useCallback((pose: Float32Array, time: number) => {
    const age = trial ? (performance.now() - trial.at) / 1000 : reducedMotion ? 0 : time
    sampleIkiPose(rig, pose, trial?.move, age, trial?.targetIndex)
    shadow.update(pose)
  }, [rig, trial, reducedMotion, shadow])
  useFrame(({ gl, clock }) => {
    gl.getDrawingBufferSize(viewport)
    beamUniforms.uViewport.value = viewport.y
    if (beam.current) beam.current.rotation.y = reducedMotion ? .6 : clock.elapsedTime * .48 + .6
  })
  useEffect(() => () => beamGeometry.dispose(), [beamGeometry])
  return <>
    <GaussianActor name="Iki-Turso ja majakka" data={data} position={IKI_ORIGIN}
      scale={IKI_SCALE} sample={sample} sea dither={() => getDevRenderSettings().stormDither} />
    {shadow.element}
    <group position={IKI_ORIGIN} scale={IKI_SCALE}>
      <group ref={beam} position={[0, 5.65, 0]}>
        <points geometry={beamGeometry}>
          <shaderMaterial vertexShader={beamVertex} fragmentShader={beamFragment}
            uniforms={beamUniforms} transparent depthWrite={false} blending={AdditiveBlending} />
        </points>
      </group>
    </group>
    {trial && <IkiWaterEffects trial={trial} />}
  </>
}

