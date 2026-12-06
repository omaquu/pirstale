import { BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial, Vector4 } from 'three'

const vertexShader = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uForce;
uniform float uSpin;
uniform float uViewport;
varying float vOpacity;
varying float vLight;
void main() {
  float drift = uTime * (0.25 + 0.30 * aSeed.w);
  float height = pow(fract(aSeed.y + drift), 1.65);
  float phase = aSeed.x + uTime * uSpin * (1.14 - height * 0.19);
  float radius = (0.35 + height * 0.62 + (aSeed.z - 0.35) * 0.42) * (0.48 + 0.52 * uForce);
  radius += sin(phase * 2.0 + aSeed.y * 19.0) * 0.074;
  float y = 0.055 + (height * 1.93 + 0.075 * aSeed.z * sin(phase * 1.7)) * uForce;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(cos(phase)*radius, max(0.022,y), sin(phase)*radius, 1.0);
  gl_Position = clip;
  float cloud = smoothstep(0.34, 0.87, aSeed.w);
  float size = mix(0.019 + 0.028 * aSeed.z, 0.21 + 0.42 * aSeed.z, cloud);
  gl_PointSize = clamp(size * abs(projectionMatrix[1][1]) * uViewport / max(0.001, clip.w), 2.0, 112.0);
  vOpacity = uForce * (1.0 - smoothstep(0.46, 1.0, height)) *
    mix(0.53, 0.21, cloud) * (0.72 + 0.28 * sin(phase * 2.0 + aSeed.z * 11.0));
  vLight = aSeed.z;
}
`

const fragmentShader = /* glsl */ `
uniform vec3 uSand;
uniform vec3 uShadow;
varying float vOpacity;
varying float vLight;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float radius = dot(p * vec2(0.86, 1.17), p);
  float alpha = exp(-radius * 4.1) * (1.0 - smoothstep(0.62, 1.0, radius)) * vOpacity;
  if (alpha < 0.009) discard;
  gl_FragColor = vec4(mix(uShadow, uSand, vLight), alpha);
  #include <colorspace_fragment>
}
`

export class VortexDust extends Points<BufferGeometry, ShaderMaterial> {
  constructor() {
    const count = 245
    const seeds = new Float32Array(count * 4)
    let state = 0xc07db539
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    for (let i = 0; i < count; i++) seeds.set([i * 2.399963, random(), random(), random()], i * 4)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3))
    geometry.setAttribute('aSeed', new Float32BufferAttribute(seeds, 4))
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        uTime: { value: 0 }, uForce: { value: 0 }, uSpin: { value: 0 }, uViewport: { value: 1 },
        uSand: { value: new Color('#e1c49b') }, uShadow: { value: new Color('#917453') },
      },
    })
    super(geometry, material)
    this.frustumCulled = false
    this.renderOrder = 45
    const viewport = new Vector4()
    this.onBeforeRender = renderer => {
      renderer.getCurrentViewport(viewport)
      material.uniforms.uViewport.value = Math.max(1, viewport.w)
    }
  }

  seek(time: number, force: number, spin: number) {
    this.material.uniforms.uTime.value = time
    this.material.uniforms.uForce.value = force
    this.material.uniforms.uSpin.value = spin
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
