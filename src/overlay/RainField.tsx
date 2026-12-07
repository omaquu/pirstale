import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { AdditiveBlending } from 'three'

// One static vertex buffer. Height, wind and fade are evaluated on the GPU.
export function RainField() {
  const vertices = useMemo(() => {
    const data = new Float32Array(208 * 6)
    for (let i = 0; i < 208; i++) {
      const a = i * 2.39996323
      const r = Math.sqrt((i + .5) / 208)
      const x = Math.cos(a) * r * 3.48, z = Math.sin(a) * r * 4.45
      const seed = (i * .61803399) % 1
      data.set([x, seed, z, x, seed + 2, z], i * 6)
    }
    return data
  }, [])
  const uniforms = useMemo(() => ({ time: { value: 0 } }), [])
  useFrame(({ clock }) => { uniforms.time.value = clock.elapsedTime })
  return <lineSegments frustumCulled={false} renderOrder={4}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[vertices, 3]} /></bufferGeometry>
    <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} uniforms={uniforms}
      vertexShader={`
        uniform float time;
        varying float opacity;
        void main() {
          float tip = step(1., position.y);
          float seed = position.y - 2. * tip;
          float y = fract(seed - time * (.75 + .25 * seed)) * 3.9 + .09 * tip;
          opacity = .28 * smoothstep(.08, .42, y) * (1.-smoothstep(3.,3.9,y));
          vec3 p = vec3(position.x + y * .065, y, position.z + y * .04);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }`}
      fragmentShader={`
        varying float opacity;
        void main() { gl_FragColor = vec4(.53, .72, .87, opacity); }
      `} />
  </lineSegments>
}
