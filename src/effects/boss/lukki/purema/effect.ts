import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute,
  Group, Mesh, MeshBasicMaterial, Points, ShaderMaterial, TubeGeometry, Vector3, Vector4,
} from 'three'

export const SPIDER_BITE_ID = 'pirstale/lukki-bite'
export const SPIDER_BITE_HIT_MS = 480
export const SPIDER_BITE_FX_MS = 1380

const ROOT = new Color('#594482')
const TIP = new Color('#fff1dc')
const VENOM = new Color('#52dc36')
const GLINT = new Color('#ceff8c')
const TAU = Math.PI * 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const venomVertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uAge;
uniform float uViewport;
uniform float uMotion;
uniform vec3 uVenom;
uniform vec3 uPale;
varying vec3 vColor;
varying float vOpacity;
varying float vMist;

void main() {
  float phase = aSeed.x;
  float strength = aSeed.y;
  float kind = aSeed.z;
  float age = uAge - aSeed.w;
  float time = max(0.0, age);
  vec3 radial = vec3(cos(phase), 0.0, sin(phase));
  float size;
  vec3 center;
  vMist = kind;
  if (kind < 0.5) {
    float reach = (0.63 + strength * 1.75) * time * uMotion;
    center = radial * reach;
    center.y = (0.85 + strength * 1.4) * time - 3.2 * time * time;
    size = 0.038 + strength * 0.055;
    vOpacity = 0.78 * smoothstep(0.0, 0.028, age) * (1.0 - smoothstep(0.11, 0.42 + strength * 0.16, age));
    vColor = mix(uVenom, uPale, 0.16 + 0.48 * strength);
  } else if (kind < 1.5) {
    center = radial * (0.13 + time * (0.18 + strength * 0.27));
    center.y = 0.02 + (0.18 + strength * 0.26) * time;
    size = 0.15 + time * (0.18 + strength * 0.33);
    vOpacity = 0.20 * smoothstep(0.0, 0.085, age) * (1.0 - smoothstep(0.19, 0.79, age));
    vColor = mix(uVenom, uPale, 0.14);
  } else {
    center = radial * (0.10 + time * 1.68 * uMotion);
    center.y = 0.035 + time * (0.20 + strength * 1.3);
    size = mix(0.12, 0.051, smoothstep(0.0, 0.12, age));
    vOpacity = 0.55 * smoothstep(-0.002, 0.014, age) * (1.0 - smoothstep(0.043, 0.125, age));
    vColor = mix(uPale, uVenom, strength * 0.4);
  }
  vec4 view = modelViewMatrix * vec4(center, 1.0);
  vec4 clip = projectionMatrix * view;
  gl_PointSize = clamp(size * abs(projectionMatrix[1][1]) * uViewport / max(0.001, clip.w), 2.0, 120.0);
  gl_Position = clip;
}
`

const venomFragment = /* glsl */ `
uniform float uBrightness;
varying vec3 vColor;
varying float vOpacity;
varying float vMist;

void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float distanceSquared = dot(p, p);
  float profile = exp(-distanceSquared * 4.8);
  if (vMist < 0.5) profile = max(profile * 0.75, (1.0 - smoothstep(0.08, 0.22, distanceSquared)) * 0.95);
  float alpha = profile * vOpacity;
  if (distanceSquared > 1.0 || alpha < 0.008) discard;
  gl_FragColor = vec4(vColor * uBrightness, alpha);
  #include <colorspace_fragment>
}
`

function fangGeometry() {
  const curve = new CatmullRomCurve3([
    new Vector3(0.08, 0.61, -0.10),
    new Vector3(0.22, 0.42, 0.02),
    new Vector3(0.18, 0.20, 0.12),
    new Vector3(0.04, 0.05, 0.15),
    new Vector3(-0.11, -0.05, 0.11),
  ])
  const segments = 17
  const sides = 8
  const geometry = new TubeGeometry(curve, segments, 0.097, sides)
  const positions = geometry.getAttribute('position')
  const colors = []
  const vertex = new Vector3()
  for (let ring = 0; ring <= segments; ring++) {
    const t = ring / segments
    const center = curve.getPointAt(t)
    const taper = Math.max(0.017, smooth(-0.02, 0.16, t) * (1 - t) ** 0.84)
    for (let side = 0; side <= sides; side++) {
      const index = ring * (sides + 1) + side
      vertex.fromBufferAttribute(positions, index).sub(center).multiplyScalar(taper).add(center)
      positions.setXYZ(index, vertex.x, vertex.y, vertex.z)
      const light = 0.69 + 0.29 * (0.5 + 0.5 * Math.cos(TAU * side / sides + 0.8))
      const color = ROOT.clone().lerp(TIP, smooth(0.08, 0.87, t)).multiplyScalar(light)
      colors.push(color.r, color.g, color.b)
    }
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeBoundingSphere()
  return geometry
}

function venomGeometry(seed: number) {
  const geometry = new BufferGeometry()
  const count = 52
  const seeds = new Float32Array(count * 4)
  let state = 0x6c251f5a ^ seed
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  for (let i = 0; i < count; i++) {
    const kind = i < 29 ? 0 : i < 45 ? 1 : 2
    const delay = kind === 0 ? 0.055 : kind === 1 ? 0.12 : 0.014
    seeds.set([TAU * random(), random(), kind, random() * delay], i * 4)
  }
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('aSeed', new Float32BufferAttribute(seeds, 4))
  return geometry
}

export class SpiderBite extends Group {
  private readonly jaws = new Group()
  private readonly fangMesh = fangGeometry()
  private readonly fangMaterial = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  private readonly fangs = [-1, 1].map(() => new Mesh(this.fangMesh, this.fangMaterial))
  private readonly viewport = new Vector4()
  private readonly venom: Points<BufferGeometry, ShaderMaterial>

  constructor(seed = 0) {
    super()
    this.fangs[0].scale.x = -1
    this.jaws.add(...this.fangs)
    const material = new ShaderMaterial({
      vertexShader: venomVertex, fragmentShader: venomFragment,
      transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
      uniforms: {
        uAge: { value: -1 }, uViewport: { value: 1 }, uMotion: { value: 1 },
        uBrightness: { value: 1 }, uVenom: { value: VENOM }, uPale: { value: GLINT },
      },
    })
    this.venom = new Points(venomGeometry(seed), material)
    this.venom.frustumCulled = false
    this.venom.onBeforeRender = (renderer) => {
      renderer.getCurrentViewport(this.viewport)
      material.uniforms.uViewport.value = Math.max(1, this.viewport.w)
    }
    this.venom.renderOrder = 45
    this.add(this.jaws, this.venom)
    this.visible = false
  }

  seek(time: number, brightness = 1, reducedMotion = false) {
    const hit = SPIDER_BITE_HIT_MS / 1000
    const motion = reducedMotion ? 0.58 : 1
    const close = smooth(0.30, hit, time) * (1 - 0.31 * smooth(0.55, 0.76, time))
    const recoil = smooth(hit + 0.055, 0.75, time)
    const opacity = smooth(0.15, 0.31, time) * (1 - smooth(0.56, 0.77, time))
    this.visible = time > 0 && time < SPIDER_BITE_FX_MS / 1000
    this.jaws.visible = opacity > 0.01
    this.jaws.position.y = (mix(0.26, 0.02, close) + recoil * 0.23) * motion
    this.fangMaterial.opacity = opacity
    this.fangMaterial.color.setScalar(brightness)
    for (const [index, fang] of this.fangs.entries()) {
      const side = index === 0 ? -1 : 1
      fang.position.set(side * mix(0.48, 0.16, close), 0, 0)
      fang.rotation.z = side * mix(-0.45, 0.13, close) * motion
      fang.rotation.y = side * (0.16 + recoil * 0.25) * motion
    }
    this.venom.visible = time >= hit && time < hit + 0.91
    this.venom.material.uniforms.uAge.value = time - hit
    this.venom.material.uniforms.uBrightness.value = brightness
    this.venom.material.uniforms.uMotion.value = motion
  }

  dispose() {
    this.fangMesh.dispose()
    this.fangMaterial.dispose()
    this.venom.geometry.dispose()
    this.venom.material.dispose()
  }
}
