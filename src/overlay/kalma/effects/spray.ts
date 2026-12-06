import {
  BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial, Vector4,
} from 'three'

export const saturate = (x: number) => Math.min(1, Math.max(0, x))
export const ease = (lo: number, hi: number, x: number) => {
  const u = saturate((x - lo) / (hi - lo))
  return u * u * (3 - 2 * u)
}

export const WATER = new Color('#2596ba')
export const FOAM = new Color('#c5f6ef')

const particleVertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uViewport;
uniform vec2 uTravel;
uniform vec2 uVelocity;
uniform float uLife;
uniform float uDelay;
uniform float uSize;
uniform float uGround;
varying float vAlpha;
varying float vBright;
void main() {
  float age = uTime - aSeed.w * uDelay;
  float t = max(0.0, age);
  vec2 heading = vec2(cos(aSeed.x), sin(aSeed.x));
  float reach = uTravel.x + t * (uTravel.y * mix(0.30, 1.0, aSeed.y));
  vec3 p = vec3(heading.x * reach,
    t * uVelocity.x * (0.25 + 0.75 * aSeed.z) - uVelocity.y * t * t,
    heading.y * reach);
  float life = uLife * mix(0.43, 1.0, aSeed.y);
  vAlpha = smoothstep(0.0, 0.022, age) * (1.0 - smoothstep(life * 0.45, life, t));
  if (uGround > 0.5 && p.y < -0.035) vAlpha = 0.0;
  vBright = 0.25 + aSeed.z * 0.75;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  gl_Position = clip;
  float size = uSize * mix(0.28, 1.0, aSeed.z);
  gl_PointSize = clamp(size * abs(projectionMatrix[1][1]) * uViewport / max(0.001, clip.w), 2.0, 82.0);
}
`
const particleFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uLight;
varying float vAlpha;
varying float vBright;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float radius = dot(p, p);
  float alpha = exp(-radius * 4.7) * vAlpha * 0.83;
  if (radius > 1.0 || alpha < 0.012) discard;
  gl_FragColor = vec4(mix(uColor, uLight, vBright), alpha);
  #include <colorspace_fragment>
}
`

export type SprayConfig = {
  count: number
  radius: number
  speed: number
  lift: number
  gravity: number
  life: number
  delay: number
  size: number
  ground?: boolean
  color?: Color
  light?: Color
}

export class Spray extends Points<BufferGeometry, ShaderMaterial> {
  private readonly viewport = new Vector4()

  constructor(config: SprayConfig, seed = 0) {
    const geometry = new BufferGeometry()
    const values = new Float32Array(config.count * 4)
    let state = 0x3c391ab5 ^ seed
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    for (let i = 0; i < config.count; i++) {
      values.set([i * 2.399963, random(), random(), random()], i * 4)
    }
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(config.count * 3), 3))
    geometry.setAttribute('aSeed', new Float32BufferAttribute(values, 4))
    const material = new ShaderMaterial({
      vertexShader: particleVertex, fragmentShader: particleFragment, transparent: true,
      depthWrite: false, toneMapped: false,
      uniforms: {
        uTime: { value: -1 }, uViewport: { value: 1 },
        uTravel: { value: [config.radius, config.speed] }, uVelocity: { value: [config.lift, config.gravity] },
        uLife: { value: config.life }, uDelay: { value: config.delay }, uSize: { value: config.size },
        uGround: { value: Number(config.ground ?? false) }, uColor: { value: config.color ?? WATER },
        uLight: { value: config.light ?? FOAM },
      },
    })
    super(geometry, material)
    this.frustumCulled = false
    this.renderOrder = 49
    this.onBeforeRender = (renderer) => {
      renderer.getCurrentViewport(this.viewport)
      material.uniforms.uViewport.value = Math.max(1, this.viewport.w)
    }
  }

  seek(time: number) {
    this.visible = time >= 0 && time < this.material.uniforms.uLife.value + this.material.uniforms.uDelay.value
    this.material.uniforms.uTime.value = time
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
