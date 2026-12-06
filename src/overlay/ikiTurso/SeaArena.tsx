import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { TABLE_SLOT_COUNT } from '../formation'
import { SEA_DECK, seaActorTransform, seaHeave } from './rig'

const buoySides = [-1, 1]
const berthPositions = Array.from({ length: TABLE_SLOT_COUNT }, (_, index) => seaActorTransform(index))

const vertex = /* glsl */ `
varying vec2 vWorld;
void main() {
  vWorld = (modelMatrix*vec4(position,1.)).xz;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const fragment = /* glsl */ `
uniform float uTime;
varying vec2 vWorld;
float foam(vec2 p) {
  float waves=sin(dot(p,vec2(4.4,6.3))-uTime*2.7)+.42*sin(dot(p,vec2(-7.3,4.2))+uTime*3.1)
    +.31*sin(dot(p,vec2(10.3,9.3))-uTime*3.8);
  return smoothstep(1.14,1.56,waves);
}
void main() {
  vec2 p=vWorld;
  float swell=sin(dot(p,vec2(2.4,3.8))-uTime*1.6)+.36*cos(dot(p,vec2(-5.3,3.5))+uTime);
  vec3 color=mix(vec3(.012,.029,.052),vec3(.035,.107,.150),smoothstep(-1.5,1.3,swell));
  float crests=foam(p);
  color+=vec3(.064,.12,.143)*crests;
  for (int i=0;i<2;++i) {
    vec2 d=p-vec2(i==0?-3.12:3.12,-.78);
    vec2 spec=d*vec2(2.0,.90);
    color+=vec3(.42,.20,.045)*exp(-dot(spec,spec)*2.1)*(.35+crests*.9);
  }
  float tower=length((p-vec2(0.,-3.15))*vec2(1.,1.16));
  color+=vec3(.14,.28,.35)*exp(-pow((tower-.9)*6.,2.))*(.2+.65*crests);
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function SeaSurface({ dimensions, reducedMotion }: { dimensions: [number, number]; reducedMotion: boolean }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  useFrame(({ clock }) => { uniforms.uTime.value = reducedMotion ? 0 : clock.elapsedTime })
  return (
    <mesh position-y={.008} rotation-x={-Math.PI / 2} scale={[dimensions[0], dimensions[1], 1]}>
      <circleGeometry args={[4.22, 96]} />
      <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} />
    </mesh>
  )
}

export function SeaRafts({ reducedMotion }: { reducedMotion: boolean }) {
  const rafts = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!rafts.current) return
    rafts.current.children.forEach((raft, index) => {
      const { position: [x, , z] } = berthPositions[index]
      raft.position.y = reducedMotion ? 0 : seaHeave(x, z, clock.elapsedTime)
    })
  }, -2)
  return (
    <group ref={rafts}>
      {berthPositions.map(({ position: [x, , z], yaw }, index) => (
        <group name={`Pelaajalautta ${index + 1}`} key={index} position={[x, 0, z]} rotation-y={yaw}>
          <mesh position-y={SEA_DECK - .049}>
            <boxGeometry args={[.372, .056, .482]} />
            <meshStandardMaterial color="#4d3425" roughness={.95} />
          </mesh>
          {Array.from({ length: 5 }, (_, plank) => (
            <mesh key={plank} position={[0, SEA_DECK - .013, (plank - 2) * .096]}>
              <boxGeometry args={[.402, .026, .093]} />
              <meshStandardMaterial color={['#9b7955', '#74543d', '#876749'][plank % 3]} roughness={.89} />
            </mesh>
          ))}
          {[-1, 1].map(side => (
            <mesh key={side} position={[side * .14, SEA_DECK + .001, 0]}>
              <boxGeometry args={[.019, .011, .49]} />
              <meshStandardMaterial color="#c0a376" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

export function SeaBuoys({ reducedMotion }: { reducedMotion: boolean }) {
  const lamps = useRef<Group>(null)
  useFrame(({ clock }) => {
    lamps.current?.children.forEach((lamp, i) => {
      lamp.position.y = reducedMotion ? 0 : seaHeave(buoySides[i] * 3.12, -.78, clock.elapsedTime) * 1.8
    })
  }, -2)
  return (
    <group ref={lamps}>
      {buoySides.map((side, i) => (
        <group key={side} name={`Valopoiju ${i + 1}`} position={[side * 3.12, 0, -.78]}>
          <mesh position-y={.07}><cylinderGeometry args={[.14, .20, .14, 14]} />
            <meshStandardMaterial color={i ? '#397b84' : '#9a422b'} roughness={.65} />
          </mesh>
          <mesh position-y={.12}><cylinderGeometry args={[.147, .16, .025, 14]} />
            <meshStandardMaterial color="#c3bb98" roughness={.7} />
          </mesh>
          <mesh position-y={.197}><cylinderGeometry args={[.075, .082, .096, 10]} />
            <meshBasicMaterial color={[4.1, 2.45, .73]} toneMapped={false} />
          </mesh>
          <mesh position-y={.251}><coneGeometry args={[.105, .055, 12]} />
            <meshStandardMaterial color="#23383c" roughness={.74} />
          </mesh>
          <pointLight position-y={.22} color="#ffbb65" intensity={2.2} distance={1.4} />
        </group>
      ))}
    </group>
  )
}
