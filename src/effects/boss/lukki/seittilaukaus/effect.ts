import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group,
  Matrix4, Mesh, MeshBasicMaterial, Points, ShaderMaterial, TubeGeometry, Vector3, Vector4,
} from 'three'
import type { Vector3Tuple } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const WEB_SHOT_ID = 'pirstale/lukki-web-shot'
export const WEB_SHOT_LAUNCH_MS = 420
export const WEB_SHOT_HIT_MS = 900
export const WEB_SHOT_FX_MS = 2250

const TAU = Math.PI * 2
const STRANDS = 3
const SPOKES = 8
const THREAD_RADIUS = 0.0085
const SILK = new Color('#e5dfff')
const PALE_SILK = new Color('#d9f5ff')
const UP = new Vector3(0, 1, 0)
const RIGHT = new Vector3(1, 0, 0)

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (a: number, b: number, value: number) => {
  const t = clamp((value - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function tube(points: Vector3[], radius: number, segments: number, closed = false) {
  return new TubeGeometry(new CatmullRomCurve3(points, closed), segments, radius, 5, closed)
}

function joinThreads(threads: TubeGeometry[]) {
  const result = mergeGeometries(threads)
  for (const thread of threads) thread.dispose()
  return result
}

// Reuse the shot's silk and strand shape for the net that stays on the victim.
export function makeSilkBinding() {
  const rows = [.91, 1.07, 1.23, 1.37]
  const fit = [.89, .93, 1.06, 1.15]
  const node = (angle: number, row: number) => new Vector3(
    Math.cos(angle) * .32 * fit[row],
    rows[row] + .026 * Math.sin(2 * angle + row * .72),
    -.018 + Math.sin(angle) * .216 * fit[row],
  )
  const threads = rows.map((_, row) =>
    tube(Array.from({ length: 18 }, (_, i) => node(i * TAU / 18, row)), THREAD_RADIUS * 1.75, 38, true))
  for (let i = 0; i < SPOKES; i++) {
    const angle = i * TAU / SPOKES
    const points = rows.map((_, row) => node(angle + (i % 2 ? .11 : -.11) * row, row))
    threads.push(tube(points, THREAD_RADIUS * 1.55, 10))
  }
  const net = new Mesh(joinThreads(threads), new MeshBasicMaterial({
    color: PALE_SILK, depthWrite: false, transparent: true, toneMapped: false,
  }))
  // The actor composite writes depth first, so only the front strands cover skin.
  net.renderOrder = 46
  return net
}

function bundleGeometry() {
  const braid = []
  for (let i = 0; i < 7; i++) {
    const phase = i * 0.83
    const points = Array.from({ length: 16 }, (_, j) => {
      const a = TAU * j / 16
      const r = 0.13 + 0.024 * Math.sin(3 * a + phase)
      const vertex = new Vector3(r * Math.cos(a), r * Math.sin(a), 0.035 * Math.sin(2 * a + phase))
      return vertex.applyAxisAngle(RIGHT, 0.75 + phase).applyAxisAngle(UP, phase)
    })
    braid.push(tube(points, 0.0105, 23, true))
  }
  return joinThreads(braid)
}

function netGeometry() {
  const threads = []
  const node = (index: number, radius: number) => {
    const n = index % SPOKES
    const a = TAU * n / SPOKES + 0.065 * Math.sin(n * 2.71)
    const r = radius * (0.90 + 0.10 * Math.cos(n * 3.2))
    return new Vector3(Math.cos(a) * r, Math.sin(a) * r, r ** 2 * (0.50 + 0.22 * Math.sin(a * 2)))
  }
  for (let i = 0; i < SPOKES; i++) {
    const spine = [0, 0.28, 0.48, 0.66].map((r) => node(i, r))
    threads.push(tube(spine, THREAD_RADIUS * 1.12, 6))
    for (const radius of [0.18, 0.30, 0.42, 0.54]) {
      const a = node(i, radius)
      const b = node(i + 1, radius)
      const bow = a.clone().lerp(b, 0.5).multiplyScalar(0.86)
      bow.z -= radius * 0.13
      threads.push(tube([a, bow, b], THREAD_RADIUS, 6))
    }
  }
  return joinThreads(threads)
}

function trailGeometry() {
  return joinThreads(Array.from({ length: STRANDS }, (_, lane) => {
    const x = lane - 1
    return tube([new Vector3(x, 0, 0), new Vector3(x, 0, 1)], 0.007, 25)
  }))
}

const trailVertex = /* glsl */ `
uniform float uTravel;
uniform float uLength;
uniform float uArc;
uniform float uFlow;
varying float vTail;

void main() {
  float lane = floor(position.x + 0.5);
  float phase = lane * 2.0944;
  float z = clamp(position.z, 0.0, 1.0);
  float tail = clamp(0.75 / max(uLength, 0.10), 0.13, 0.51);
  float travel = mix(max(0.0, uTravel - tail), uTravel, z);
  float spread = (0.096 - z * 0.061) * (0.50 + 0.50 * smoothstep(0.0, 0.23, travel));
  float wave = travel * 20.0 + phase - uFlow * 5.0;
  vec3 center = vec3(cos(wave) * spread, sin(wave) * spread + sin(travel * 3.14159265) * uArc, travel * uLength);
  center.xy += vec2(position.x - lane, position.y);
  vTail = smoothstep(0.0, 0.30, z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(center, 1.0);
}
`

const trailFragment = /* glsl */ `
uniform float uOpacity;
uniform vec3 uSilk;
varying float vTail;
void main() {
  gl_FragColor = vec4(uSilk, vTail * uOpacity);
  #include <colorspace_fragment>
}
`

const speckVertex = /* glsl */ `
attribute vec2 aSeed;
uniform float uAge;
uniform float uViewport;
varying float vAlpha;
void main() {
  float speed = aSeed.y;
  float reach = (1.3 + speed) * uAge;
  vec3 local = vec3(cos(aSeed.x) * reach, sin(aSeed.x) * reach + uAge * (0.30 - uAge * 1.7), -0.035 - speed * uAge * 0.7);
  vec4 view = modelViewMatrix * vec4(local, 1.0);
  vec4 clip = projectionMatrix * view;
  gl_Position = clip;
  float size = (0.022 + speed * 0.032) * (1.0 - 0.57 * smoothstep(0.0, 0.38, uAge));
  gl_PointSize = clamp(size * abs(projectionMatrix[1][1]) * uViewport / max(0.001, clip.w), 2.0, 32.0);
  vAlpha = (0.40 + speed * 0.34) * smoothstep(0.0, 0.045, uAge) * (1.0 - smoothstep(0.12, 0.46, uAge));
}
`

const speckFragment = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float d = dot(p, p);
  float alpha = exp(-d * 4.7) * vAlpha;
  if (d > 1.0 || alpha < 0.008) discard;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
`

function speckGeometry(seed: number) {
  const count = 18
  const seeds = new Float32Array(count * 2)
  const offset = (seed % 19) * 0.59
  for (let i = 0; i < count; i++) {
    seeds.set([i * 2.399963 + offset, (Math.sin(i * 7.19 + offset) + 1) * 0.5], i * 2)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('aSeed', new Float32BufferAttribute(seeds, 2))
  return geometry
}

export class WebShot extends Group {
  private readonly axis = new Group()
  private readonly catchPoint = new Group()
  private readonly direction = new Vector3()
  private readonly right = new Vector3()
  private readonly axisUp = new Vector3()
  private readonly start = new Vector3()
  private readonly target = new Vector3()
  private readonly basis = new Matrix4()
  private readonly viewport = new Vector4()
  private readonly bundle = new Mesh(bundleGeometry(), new MeshBasicMaterial({ color: PALE_SILK, toneMapped: false }))
  private readonly net = new Mesh(netGeometry(), new MeshBasicMaterial({
    color: SILK, transparent: true, depthWrite: false, toneMapped: false,
  }))
  private readonly trail = new Mesh(trailGeometry(), new ShaderMaterial({
    vertexShader: trailVertex, fragmentShader: trailFragment, transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {
      uTravel: { value: 0 }, uLength: { value: 1 }, uArc: { value: 0 },
      uFlow: { value: 0 }, uOpacity: { value: 0 }, uSilk: { value: SILK.clone() },
    },
  }))
  private readonly specks: Points<BufferGeometry, ShaderMaterial>
  private length = -1

  constructor(seed = 0) {
    super()
    this.specks = new Points(speckGeometry(seed), new ShaderMaterial({
      vertexShader: speckVertex, fragmentShader: speckFragment, transparent: true,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
      uniforms: { uAge: { value: 0 }, uViewport: { value: 1 }, uColor: { value: PALE_SILK.clone() } },
    }))
    this.trail.frustumCulled = false
    this.specks.frustumCulled = false
    this.specks.onBeforeRender = (renderer) => {
      renderer.getCurrentViewport(this.viewport)
      this.specks.material.uniforms.uViewport.value = Math.max(1, this.viewport.w)
    }
    this.trail.renderOrder = 43
    this.net.renderOrder = 44
    this.specks.renderOrder = 45
    this.net.rotation.set(-0.2, 0.12, -0.15)
    this.catchPoint.add(this.net, this.specks)
    this.axis.add(this.trail, this.bundle, this.catchPoint)
    this.add(this.axis)
    this.setPath([-1.5, 1.24, -1.28], [0.68, 0.64, 0.56])
    this.visible = false
  }

  setPath(from: Vector3Tuple, to: Vector3Tuple) {
    if (this.length >= 0 &&
      this.start.x === from[0] && this.start.y === from[1] && this.start.z === from[2] &&
      this.target.x === to[0] && this.target.y === to[1] && this.target.z === to[2]) return
    this.start.fromArray(from)
    this.target.fromArray(to)
    this.axis.position.copy(this.start)
    this.direction.subVectors(this.target, this.start)
    this.length = this.direction.length()
    if (this.length > 0.0001) this.direction.divideScalar(this.length)
    else this.direction.set(0, 0, 1)
    this.right.crossVectors(Math.abs(this.direction.y) > 0.98 ? RIGHT : UP, this.direction).normalize()
    this.axisUp.crossVectors(this.direction, this.right)
    this.axis.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.right, this.axisUp, this.direction))
    this.catchPoint.position.z = this.length
    this.trail.material.uniforms.uLength.value = this.length
  }

  seek(time: number, brightness = 1, reducedMotion = false) {
    const launch = WEB_SHOT_LAUNCH_MS / 1000
    const hit = WEB_SHOT_HIT_MS / 1000
    const end = WEB_SHOT_FX_MS / 1000
    const age = time - hit
    const t = clamp((time - launch) / (hit - launch))
    const arc = reducedMotion ? 0.13 : 0.28
    const rotation = reducedMotion ? 0.65 : 2.9
    this.visible = time >= launch && time < end
    this.bundle.visible = t < 1
    this.bundle.position.set(0, Math.sin(t * Math.PI) * arc, this.length * t)
    this.bundle.rotation.set(t * rotation, t * rotation * 0.8, t * rotation * 0.62)
    this.bundle.scale.setScalar(0.82 + smooth(0, 0.21, t) * 0.44)
    this.bundle.material.color.copy(PALE_SILK).multiplyScalar(brightness)

    this.trail.visible = this.length > 0.04 && time < hit + 0.14
    const trail = this.trail.material.uniforms
    trail.uTravel.value = t
    trail.uFlow.value = time
    trail.uArc.value = arc
    trail.uOpacity.value = 0.92 * smooth(0, 0.14, t) * (1 - smooth(0, 0.14, age))
    trail.uSilk.value.copy(SILK).multiplyScalar(brightness)

    const unfold = smooth(0, reducedMotion ? 0.10 : 0.21, age)
    this.net.visible = age >= 0
    this.net.scale.setScalar(0.16 + unfold * 0.84)
    this.net.material.opacity = (0.48 + 0.48 * unfold) * (1 - smooth(0.78, end - hit, age))
    this.net.material.color.copy(SILK).multiplyScalar(brightness)
    this.specks.visible = age >= 0 && age < 0.46
    this.specks.material.uniforms.uAge.value = age
    this.specks.material.uniforms.uColor.value.copy(PALE_SILK).multiplyScalar(brightness * (reducedMotion ? 0.7 : 1))
  }

  dispose() {
    for (const shape of [this.bundle, this.net, this.trail, this.specks]) {
      shape.geometry.dispose()
      shape.material.dispose()
    }
  }
}
