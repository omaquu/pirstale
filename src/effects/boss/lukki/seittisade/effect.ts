import {
  CatmullRomCurve3, Color, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, TubeGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const WEB_RAIN_ID = 'pirstale/lukki-web-rain'
export const WEB_RAIN_HIT_MS = 520
export const WEB_RAIN_FX_MS = 1680

const COUNT = 8
const SPOKES = 7
const TAU = Math.PI * 2
const SILK = new Color('#e0deff')
const EDGE = new Color('#9691cf')

const vertexShader = /* glsl */ `
attribute vec4 aDrop;
attribute vec4 aShape;
uniform float uTime;
uniform float uReducedMotion;
varying float vOpacity;
varying float vSilk;

vec3 tilt(vec3 v, float aroundX, float aroundZ) {
  float sx = sin(aroundX);
  float cx = cos(aroundX);
  float sz = sin(aroundZ);
  float cz = cos(aroundZ);
  v.yz = mat2(cx, sx, -sx, cx) * v.yz;
  v.xy = mat2(cz, sz, -sz, cz) * v.xy;
  return v;
}

void main() {
  float start = aDrop.z;
  float stop = aDrop.w;
  float life = uTime - start;
  float fall = clamp(life / (stop - start), 0.0, 1.0);
  float land = smoothstep(0.74, 1.0, fall);
  float wind = 1.0 - fall;
  float phase = aShape.x;
  float motion = mix(1.0, 0.28, uReducedMotion);
  float radius = aShape.y;
  float bounce = sin(clamp((uTime - stop) / 0.13, 0.0, 1.0) * 3.14159) * 0.050 * motion;
  vec3 center = vec3(
    aDrop.x + wind * (0.32 * cos(phase) + 0.12 * sin(fall * 5.0 + phase)) * motion,
    aShape.z * (1.0 - pow(fall, 1.3)) + radius * 0.13 + bounce,
    aDrop.y + wind * 0.27 * sin(phase) * motion
  );
  float lean = (0.98 + 0.45 * sin(phase)) * motion;
  float tip = mix(lean * cos(fall * (3.4 + aShape.w) + phase), 0.10, land);
  float roll = mix(0.72 * motion * sin(fall * (4.8 + aShape.w) + phase), 0.08, land);
  float turn = phase + fall * (1.4 + aShape.w) * motion;
  vec3 p = tilt(position * radius, tip, roll);
  p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
  vOpacity = smoothstep(0.0, 0.07, life) * (1.0 - smoothstep(stop + 0.26, stop + 0.64, uTime));
  vSilk = 1.0 - smoothstep(0.15, 1.0, length(position.xz));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(center + p, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform float uBrightness;
uniform vec3 uSilk;
uniform vec3 uEdge;
varying float vOpacity;
varying float vSilk;

float bayer2(vec2 cell) {
  return mod(2.0 * cell.x + 3.0 * cell.y, 4.0);
}

void main() {
  // Keep the silk opaque where it draws, including when OBS captures a transparent canvas.
  vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
  float coverage = (4.0 * bayer2(mod(cell, 2.0)) + bayer2(floor(cell * 0.5)) + 0.5) / 16.0;
  if (vOpacity <= coverage) discard;
  gl_FragColor = vec4(mix(uEdge, uSilk, 0.27 + 0.73 * vSilk) * uBrightness, 1.0);
  #include <colorspace_fragment>
}
`

function anchor(spoke: number, radius: number) {
  const index = spoke % SPOKES
  const angle = TAU * index / SPOKES + 0.065 * Math.sin(index * 2.3)
  const reach = radius * (0.89 + 0.105 * Math.sin(index * 2.7 + 0.7))
  return new Vector3(
    Math.cos(angle) * reach,
    radius * radius * (0.085 + 0.08 * Math.cos(angle * 2)),
    Math.sin(angle) * reach,
  )
}

function makeSilkGeometry() {
  const threads: TubeGeometry[] = []
  for (let spoke = 0; spoke < SPOKES; spoke++) {
    const anchors = [0, 0.36, 0.71, 1].map((radius) => anchor(spoke, radius))
    threads.push(new TubeGeometry(new CatmullRomCurve3(anchors), 4, 0.033, 4))
    for (const ring of [0.35, 0.61, 0.87]) {
      const start = anchor(spoke, ring)
      const end = anchor(spoke + 1, ring)
      const sag = start.clone().lerp(end, 0.5).multiplyScalar(0.86)
      sag.y -= ring * 0.12
      threads.push(new TubeGeometry(new CatmullRomCurve3([start, sag, end]), 5, 0.025, 4))
    }
  }
  const merged = mergeGeometries(threads)
  for (const thread of threads) thread.dispose()
  const geometry = new InstancedBufferGeometry()
  geometry.setIndex(merged.getIndex())
  geometry.setAttribute('position', merged.getAttribute('position'))
  merged.dispose()
  return geometry
}

function seedDrops(seed: number, geometry: InstancedBufferGeometry) {
  const drops = new Float32Array(COUNT * 4)
  const forms = new Float32Array(COUNT * 4)
  let state = 0xacfdae21 ^ Math.imul(seed + 1, 0x9e3779b9)
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  for (let index = 0; index < COUNT; index++) {
    const direction = index * 2.399963 + seed * 1.4
    const spread = 0.22 + 0.42 * Math.sqrt((index + 0.5) / COUNT)
    const stop = WEB_RAIN_HIT_MS / 1000 + (index ? index * 0.047 + random() * 0.045 : 0)
    const start = Math.max(0, stop - (0.47 + random() * 0.14))
    drops.set([Math.cos(direction) * spread, Math.sin(direction) * spread, start, stop], index * 4)
    forms.set([random() * TAU, 0.19 + random() * 0.15, 2.44 + random() * 0.68, random() * 1.8], index * 4)
  }
  geometry.setAttribute('aDrop', new InstancedBufferAttribute(drops, 4))
  geometry.setAttribute('aShape', new InstancedBufferAttribute(forms, 4))
  geometry.instanceCount = COUNT
}

export class WebRain extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  constructor(seed = 0) {
    const geometry = makeSilkGeometry()
    seedDrops(seed, geometry)
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, toneMapped: false,
      uniforms: {
        uTime: { value: 0 }, uReducedMotion: { value: 0 }, uBrightness: { value: 1 },
        uSilk: { value: SILK }, uEdge: { value: EDGE },
      },
    })
    super(geometry, material)
    this.frustumCulled = false
    this.visible = false
  }

  seek(time: number, brightness = 1, reducedMotion = false) {
    this.visible = time > 0 && time < WEB_RAIN_FX_MS / 1000
    this.material.uniforms.uTime.value = time
    this.material.uniforms.uBrightness.value = brightness
    this.material.uniforms.uReducedMotion.value = Number(reducedMotion)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
