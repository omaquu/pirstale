import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BufferGeometry, DataTexture, Float32BufferAttribute, FloatType,
  NearestFilter, RGBAFormat, Vector2, type Group, type Mesh, type MeshBasicMaterial,
} from 'three'
import { getIkiRig, ikiDiveHits, IKI_ORIGIN, IKI_SCALE, sampleIkiPose, type IkiTrial } from './rig'

const vertexShader = /* glsl */ `
attribute vec4 splatColor;
attribute float splatRadius;
attribute float joint;
uniform sampler2D uPose;
uniform float uViewport;
varying vec4 vPigment;
vec3 column(float i, float j) {
  return texture2D(uPose, vec2((i+.5)/4.,(j+.5)/float(textureSize(uPose,0).y))).xyz;
}
vec3 pose(vec3 p,float j) {
  return mat3(column(0.,j),column(1.,j),column(2.,j))*p+column(3.,j);
}
void main() {
  float j=floor(joint);
  vec3 p=position;
  if (j>0.) p=mix(pose(p,j),pose(p,min(j+1.,float(textureSize(uPose,0).y)-1.)),fract(joint));
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(splatRadius*uViewport*abs(projectionMatrix[1][1])*.37/max(.15,-eye.z),1.8,38.);
  vPigment=vec4(pow(splatColor.rgb,vec3(2.2)),splatColor.a*smoothstep(-.30,-.025,p.y));
}
`
const fragmentShader = /* glsl */ `
varying vec4 vPigment;
void main() {
  vec2 p=gl_PointCoord*2.-1.;
  float density=vPigment.a*exp(-2.8*dot(p,p));
  if (density<.15) discard;
  gl_FragColor=vec4(vPigment.rgb*mix(.81,1.12,density),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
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
  const buffers = useMemo(() => {
    const positions: number[] = [], colors: number[] = [], sizes: number[] = [], bones: number[] = []
    for (let i = 0; i < rig.skin.length; i++) {
      if (rig.modes[i] !== 0 || i % 5 === 3) continue
      const p = i * 10
      positions.push(rig.points[p], rig.points[p + 1], rig.points[p + 2])
      colors.push(...rig.points.subarray(p + 6, p + 10))
      sizes.push(Math.max(...rig.points.subarray(p + 3, p + 6)) * 5.2)
      bones.push(rig.skin[i])
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('splatColor', new Float32BufferAttribute(colors, 4))
    geometry.setAttribute('splatRadius', new Float32BufferAttribute(sizes, 1))
    geometry.setAttribute('joint', new Float32BufferAttribute(bones, 1))
    const pose = new Float32Array(rig.jointCount * 16)
    const texture = new DataTexture(pose, 4, rig.jointCount, RGBAFormat, FloatType)
    texture.minFilter = texture.magFilter = NearestFilter
    return { geometry, pose, texture, uniforms: { uPose: { value: texture }, uViewport: { value: 720 } } }
  }, [rig])
  const beam = useRef<Group>(null)
  const beamGeometry = useMemo(makeBeam, [])
  const viewport = useMemo(() => new Vector2(), [])
  useFrame(({ gl, clock }) => {
    gl.getDrawingBufferSize(viewport)
    buffers.uniforms.uViewport.value = viewport.y
    const age = trial ? (performance.now() - trial.at) / 1000 : reducedMotion ? 0 : clock.elapsedTime
    sampleIkiPose(rig, buffers.pose, trial?.move, age)
    buffers.texture.needsUpdate = true
    if (beam.current) beam.current.rotation.y = reducedMotion ? .6 : clock.elapsedTime * .48 + .6
  })
  useEffect(() => () => {
    buffers.geometry.dispose()
    buffers.texture.dispose()
    beamGeometry.dispose()
  }, [buffers, beamGeometry])
  return <>
    <group name="Iki-Turso ja majakka" position={IKI_ORIGIN} scale={IKI_SCALE}>
      <points geometry={buffers.geometry} frustumCulled={false}>
        <shaderMaterial vertexShader={vertexShader} fragmentShader={fragmentShader} uniforms={buffers.uniforms} />
      </points>
      <group ref={beam} position={[0, 5.65, 0]}>
        <points geometry={beamGeometry}>
          <shaderMaterial vertexShader={beamVertex} fragmentShader={beamFragment}
            uniforms={{ uViewport: buffers.uniforms.uViewport }} transparent depthWrite={false} blending={AdditiveBlending} />
        </points>
      </group>
    </group>
    {trial?.move === 'dive' && <ReturnSplashes started={trial.at} />}
  </>
}

function ReturnSplashes({ started }: { started: number }) {
  const marks = useRef<Group>(null)
  const hits = useMemo(ikiDiveHits, [])
  useFrame(() => {
    marks.current?.children.forEach((object, index) => {
      const { ms } = hits[index]
      const ring = object as Mesh<BufferGeometry, MeshBasicMaterial>
      const life = (performance.now() - started - ms) / 570
      ring.visible = life >= 0 && life < 1
      if (ring.visible) {
        ring.scale.setScalar(.28 + life * .75)
        ring.material.opacity = .85 * (1 - life) ** 2
      }
    })
  })
  return (
    <group ref={marks}>
      {hits.map(({ index, position: [x, , z] }) =>
        <mesh key={index} visible={false} position={[x, .045, z]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[.45, .54, 30]} />
          <meshBasicMaterial color="#a4edf2" transparent depthWrite={false} blending={AdditiveBlending} />
        </mesh>)}
    </group>
  )
}
