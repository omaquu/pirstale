import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { ease } from './spray'

const vertexShader = /* glsl */ `
varying vec2 vUV;
void main() {
  vUV = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uAlpha;
uniform float uLayer;
uniform vec3 uColor;
varying vec2 vUV;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
    mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
void main() {
  vec2 p = vUV * vec2(2.6, 3.2) + vec2(uTime * 0.41, -uTime * 0.31) + uLayer;
  float billows = 0.68 * noise(p) + 0.32 * noise(p * 2.7 + 4.0);
  float edge = 1.0 - smoothstep(0.20, 0.99, length(vUV) + (0.50 - billows) * 0.31);
  float alpha = uAlpha * edge * smoothstep(0.19, 0.73, billows);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
`

export function makeGroundHaze(seed: number) {
  const geometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const sheets = [0.025, 0.073, 0.125, 0.19].map((height, index) => {
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false,
      side: DoubleSide, forceSinglePass: true, toneMapped: false,
      uniforms: {
        uTime: { value: 0 }, uAlpha: { value: 0 }, uLayer: { value: seed + index * 3.7 },
        uColor: { value: new Color('#aebdaf') },
      },
    })
    const sheet = new Mesh(geometry, material)
    sheet.position.set(0, height, 0)
    sheet.rotation.y = index * 0.64
    sheet.renderOrder = 42 + index
    return sheet
  })

  return {
    sheets,
    seek(time: number) {
      const density = ease(0.04, 0.35, time) * (1 - ease(1.13, 1.98, time))
      const spread = ease(0.04, 1.45, time)
      for (const [index, sheet] of sheets.entries()) {
        sheet.visible = density > 0
        sheet.scale.set(0.61 + spread * 0.63 - 0.046 * index, 1, 0.60 + spread * 0.52 - 0.04 * index)
        sheet.material.uniforms.uAlpha.value = density * (0.65 - index * 0.09)
        sheet.material.uniforms.uTime.value = time
      }
    },
    dispose() {
      geometry.dispose()
      for (const sheet of sheets) sheet.material.dispose()
    },
  }
}
