import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { DoubleSide } from 'three'
import type { KalmaTrial } from './kalmaTrial'

const vertex = /* glsl */ `
varying vec2 worldXZ;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  worldXZ = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const fragment = /* glsl */ `
uniform float uTime;
uniform float uBand;
uniform float uRise;
varying vec2 worldXZ;

float hash(vec2 p) {
  vec3 v = fract(vec3(p.xyx) * .1031);
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 u = fract(p);
  u = u * u * (3. - 2. * u);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
    mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), u.x), u.y);
}
float bank(vec2 p, vec2 center, vec2 size) {
  vec2 q = (p - center) / size;
  return 1. - smoothstep(.16, 1., dot(q, q));
}
void main() {
  vec2 p = worldXZ;
  float drift = uTime * .13;
  float field = noise(vec2(p.x * 2.7 + drift, p.y * 3.2 - drift * .55) + uBand * .42);
  float filaments = noise(vec2(p.x * 5.7 + drift * 1.5, p.y * 10.1 + field * .65));
  float banks = max(bank(p, vec2(-1.78 + sin(drift * .53) * .45, -.74 - uBand * .08), vec2(1.42, .55)),
    bank(p, vec2(1.82 - sin(drift * .61) * .36, -1.32 + .09 * uBand), vec2(1.56, .62)));
  banks = max(banks, bank(p, vec2(.15, -3.32), vec2(2.42, .63)) * .74);
  float awakening = bank(p, vec2(0., -2.29), vec2(1.17, .72)) * uRise;
  float edge = 1. - smoothstep(.84, .99, length(p / vec2(3.69, 4.65)));
  float alpha = edge * (banks + awakening) * pow(field * .73 + filaments * .27, 1.3);
  alpha *= .23 - .032 * uBand;
  if (alpha < .008) discard;
  gl_FragColor = vec4(mix(vec3(.24, .38, .37), vec3(.51, .60, .57), field), alpha);
}
`

const heights = [.060, .13, .235, .345]

export function GraveyardMist({ trial, reducedMotion }: { trial?: KalmaTrial; reducedMotion: boolean }) {
  const uniforms = useMemo(() => heights.map((_, band) => ({
    uTime: { value: 0 }, uBand: { value: band }, uRise: { value: 0 },
  })), [])
  useFrame(({ clock }) => {
    const age = trial?.move === 'intro' ? (performance.now() - trial.at) / 1000 : Infinity
    const rise = age >= 0 && age < 4.2 ? Math.sin(Math.PI * age / 4.2) : 0
    for (const layer of uniforms) {
      layer.uTime.value = reducedMotion ? 0 : clock.elapsedTime
      layer.uRise.value = rise
    }
  })
  return <group name="Kalman hautausmaan usva">
    {heights.map((height, band) =>
      <mesh key={band} position-y={height} rotation-x={-Math.PI / 2} renderOrder={3}>
        <planeGeometry args={[7.45, 9.24]} />
        <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms[band]}
          side={DoubleSide} depthWrite={false} transparent toneMapped={false} />
      </mesh>)}
  </group>
}
