// The roulette dealer as a Gaussian splat built from a Depth Studio photo and its depth map.
// Every opaque pixel becomes a splat; the face is sampled at full resolution with small splats so it
// stays sharp, the rest of the body at half resolution. Depth steps get "curtain" splats so the
// figure stays closed when she turns toward the pointer.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import {
  Color, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Mesh, RawShaderMaterial, Vector2, Vector3, Vector4,
  type Group,
} from 'three'
import { DEALER_VIEW } from './CasinoDealer'

export type DealerPortrait = {
  /** Image and depth map in public/cards/market/. */
  image: string
  depth: string
  /** Face box in source pixels (0..1 of width and height), sampled at full resolution. */
  face: [number, number, number, number]
}

/** The short-haired goth dealer: Depth V2 Base map made with Depth Studio's own model (scripts/dealer-depth). */
export const GOTH_DEALER: DealerPortrait = { image: 'casino-dealer.webp', depth: 'casino-dealer-depth.webp', face: [0.37, 0, 0.63, 0.18] }

type Cloud = { count: number; pos: Float32Array; color: Float32Array; size: Float32Array; normal: Float32Array }

function pixels(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, image.width, image.height).data
}

/** Separable box blur of a W x H field. */
function boxBlur(field: Float32Array, W: number, H: number, r: number) {
  if (r < 1) return field.slice()
  const tmp = new Float32Array(W * H)
  const out = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    let sum = 0
    for (let x = -r; x <= r; x++) sum += field[y * W + Math.min(W - 1, Math.max(0, x))]
    for (let x = 0; x < W; x++) {
      tmp[y * W + x] = sum / (2 * r + 1)
      sum += field[y * W + Math.min(W - 1, x + r + 1)] - field[y * W + Math.max(0, x - r)]
    }
  }
  for (let x = 0; x < W; x++) {
    let sum = 0
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(H - 1, Math.max(0, y)) * W + x]
    for (let y = 0; y < H; y++) {
      out[y * W + x] = sum / (2 * r + 1)
      sum += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]
    }
  }
  return out
}

const srgbToLinear = (c: number) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4

export function buildPortraitCloud(image: HTMLImageElement, depthImage: HTMLImageElement, portrait: DealerPortrait, height: number, intensity: number): Cloud {
  const W = image.width
  const H = image.height
  const rgba = pixels(image)
  const depthCanvas = document.createElement('canvas')
  depthCanvas.width = W
  depthCanvas.height = H
  const dctx = depthCanvas.getContext('2d', { willReadFrequently: true })!
  dctx.drawImage(depthImage, 0, 0, W, H)
  const depthData = dctx.getImageData(0, 0, W, H).data
  const unit = height / H
  const width = W * unit
  // Edge softening, as in Depth Studio: near the silhouette the depth blends into a blurred copy,
  // so the outline stays smooth instead of growing spikes toward the viewer.
  const raw = new Float32Array(W * H)
  const alpha = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const d = depthData[i * 4] / 255
    raw[i] = DEALER_VIEW.invertDepth ? 1 - d : d
    alpha[i] = rgba[i * 4 + 3] / 255
  }
  const radius = Math.round(10 * DEALER_VIEW.edgeSoftening)
  // Alpha-weighted, so the background never pulls the outline back or forward.
  const blurredDepth = boxBlur(raw.map((d, i) => d * alpha[i]), W, H, radius)
  const blurredAlpha = boxBlur(alpha, W, H, radius)
  const soft = new Float32Array(W * H)
  const edge = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const t = DEALER_VIEW.edgeSoftening > 0 ? MathUtils.smoothstep(blurredAlpha[i], 0.55, 0.97) : 1
    edge[i] = t
    soft[i] = blurredDepth[i] / Math.max(0.05, blurredAlpha[i]) * (1 - t) + raw[i] * t
  }
  const depthAt = (x: number, y: number) => {
    const i = Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))
    return (soft[i] - 0.5) * intensity * width
  }
  const [fx0, fy0, fx1, fy1] = portrait.face
  const face = (x: number, y: number) => x >= fx0 * W && x <= fx1 * W && y >= fy0 * H && y <= fy1 * H

  const pos: number[] = []
  const color: number[] = []
  const size: number[] = []
  const normal: number[] = []
  const push = (x: number, y: number, z: number, r: number, g: number, b: number, s: number, n: [number, number, number]) => {
    pos.push(x, y, z)
    color.push(r, g, b)
    size.push(s)
    normal.push(...n)
  }
  const sample = (px: number, py: number, step: number) => {
    const i = (py * W + px) * 4
    if (rgba[i + 3] < 128) return
    const r = srgbToLinear(rgba[i] / 255)
    const g = srgbToLinear(rgba[i + 1] / 255)
    const b = srgbToLinear(rgba[i + 2] / 255)
    const z = depthAt(px, py)
    const dzdx = (depthAt(px + step, py) - depthAt(px - step, py)) / (2 * step * unit)
    const dzdy = (depthAt(px, py - step) - depthAt(px, py + step)) / (2 * step * unit)
    const n = new Vector3(-dzdx, -dzdy, 1).normalize()
    const x = (px + 0.5) * unit - width / 2
    const y = height / 2 - (py + 0.5) * unit
    push(x, y, z, r, g, b, step * unit * 0.72, [n.x, n.y, n.z])
    // Curtain: close the gap down to a deeper neighbour so turning never shows holes.
    const neighbours = [depthAt(px + step, py), depthAt(px - step, py), depthAt(px, py + step), depthAt(px, py - step)]
    const drop = z - Math.min(...neighbours)
    if (edge[py * W + px] > 0.9 && drop > step * unit * 1.2) {
      const layers = Math.min(10, Math.ceil(drop / (step * unit)))
      for (let k = 1; k <= layers; k++) push(x, y, z - (drop * k) / (layers + 1), r * 0.7, g * 0.7, b * 0.7, step * unit * 0.72, [n.x, n.y, n.z])
    }
  }
  for (let py = 0; py < H; py += 2) {
    for (let px = 0; px < W; px += 2) if (!face(px, py)) sample(px, py, 2)
  }
  for (let py = Math.floor(fy0 * H); py < fy1 * H; py++) {
    for (let px = Math.floor(fx0 * W); px < fx1 * W; px++) sample(px, py, 1)
  }
  return {
    count: size.length,
    pos: Float32Array.from(pos),
    color: Float32Array.from(color),
    size: Float32Array.from(size),
    normal: Float32Array.from(normal),
  }
}

/** Chamfer distance (in pixels) from every inside pixel to the nearest outside pixel. */
function insideDistance(mask: Uint8Array, W: number, H: number) {
  const far = 1e6
  const d = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) d[i] = mask[i] ? far : 0
  const a = 1, b = Math.SQRT2
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (!d[i]) continue
      let v = d[i]
      if (x > 0) v = Math.min(v, d[i - 1] + a)
      else v = Math.min(v, a)
      if (y > 0) {
        v = Math.min(v, d[i - W] + a)
        if (x > 0) v = Math.min(v, d[i - W - 1] + b)
        if (x < W - 1) v = Math.min(v, d[i - W + 1] + b)
      } else v = Math.min(v, a)
      d[i] = v
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x
      if (!d[i]) continue
      let v = d[i]
      if (x < W - 1) v = Math.min(v, d[i + 1] + a)
      else v = Math.min(v, a)
      if (y < H - 1) {
        v = Math.min(v, d[i + W] + a)
        if (x < W - 1) v = Math.min(v, d[i + W + 1] + b)
        if (x > 0) v = Math.min(v, d[i + W - 1] + b)
      } else v = Math.min(v, a)
      d[i] = v
    }
  }
  return d
}

/** Running maximum over a (2r+1) window along one axis (van Herk / Gil-Werman). */
function maxLine(src: Float32Array, dst: Float32Array, start: number, stride: number, n: number, r: number, left: Float32Array, right: Float32Array) {
  const w = 2 * r + 1
  for (let i = 0; i < n; i++) {
    const v = src[start + i * stride]
    left[i] = i % w === 0 ? v : Math.max(left[i - 1], v)
  }
  for (let i = n - 1; i >= 0; i--) {
    const v = src[start + i * stride]
    right[i] = i === n - 1 || (i + 1) % w === 0 ? v : Math.max(right[i + 1], v)
  }
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - r), hi = Math.min(n - 1, i + r)
    dst[start + i * stride] = Math.max(right[lo], left[hi])
  }
}

function maxFilter(field: Float32Array, W: number, H: number, r: number) {
  const tmp = new Float32Array(W * H)
  const out = new Float32Array(W * H)
  const left = new Float32Array(Math.max(W, H))
  const right = new Float32Array(Math.max(W, H))
  for (let y = 0; y < H; y++) maxLine(field, tmp, y * W, 1, W, r, left, right)
  for (let x = 0; x < W; x++) maxLine(tmp, out, x, W, H, r, left, right)
  return out
}

/**
 * A full 3D figure from one photo: the depth map gives the front relief, and each body part gets a
 * rounded cross-section from its width in the silhouette (elliptic, a little shallower than wide).
 * Front and back surfaces meet at the outline, with side splats closing the seam, so the dealer can
 * be seen from the side and the back. The back of the head is hair.
 */
export function buildVolumeCloud(image: HTMLImageElement, depthImage: HTMLImageElement, portrait: DealerPortrait, height: number, intensity: number): Cloud {
  const W = image.width
  const H = image.height
  const rgba = pixels(image)
  const depthCanvas = document.createElement('canvas')
  depthCanvas.width = W
  depthCanvas.height = H
  const dctx = depthCanvas.getContext('2d', { willReadFrequently: true })!
  dctx.drawImage(depthImage, 0, 0, W, H)
  const depthData = dctx.getImageData(0, 0, W, H).data
  const unit = height / H
  const width = W * unit
  const mask = new Uint8Array(W * H)
  const alpha = new Float32Array(W * H)
  const raw = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    alpha[i] = rgba[i * 4 + 3] / 255
    mask[i] = alpha[i] >= 0.5 ? 1 : 0
    raw[i] = depthData[i * 4] / 255
  }
  // Rounded cross-sections: d is the distance to the outline, R the half width of the part it is in.
  const dist = insideDistance(mask, W, H)
  const reach = maxFilter(dist, W, H, 36)
  const halfDepth = new Float32Array(W * H)
  const aspect = 0.66
  for (let i = 0; i < W * H; i++) {
    if (!mask[i]) continue
    const R = Math.max(1, reach[i])
    const d = Math.min(dist[i], R)
    halfDepth[i] = aspect * Math.sqrt(Math.max(0, d * (2 * R - d))) * unit
  }
  // The depth map, split into a smooth body placement and fine relief (face, chest, folds).
  const r = Math.round(10 * DEALER_VIEW.edgeSoftening)
  const weighted = boxBlur(raw.map((d, i) => d * alpha[i]), W, H, r)
  const cover = boxBlur(alpha, W, H, r)
  const broadW = boxBlur(raw.map((d, i) => d * alpha[i]), W, H, 48)
  const broadA = boxBlur(alpha, W, H, 48)
  const relief = new Float32Array(W * H)
  const centre = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    if (!mask[i]) continue
    const edge = MathUtils.smoothstep(cover[i], 0.55, 0.97)
    const soft = weighted[i] / Math.max(0.05, cover[i]) * (1 - edge) + raw[i] * edge
    const broad = broadW[i] / Math.max(0.05, broadA[i])
    centre[i] = (broad - 0.5) * intensity * width * 0.7
    // Relief fades out at the outline so the rim stays smooth.
    relief[i] = (soft - broad) * intensity * width * 1.1 * MathUtils.smoothstep(dist[i], 0, 10)
  }
  const at = (field: Float32Array, x: number, y: number) => field[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]
  const front = (x: number, y: number) => at(centre, x, y) + at(halfDepth, x, y) + at(relief, x, y)
  const back = (x: number, y: number) => at(centre, x, y) - at(halfDepth, x, y) * 0.92

  const [fx0, fy0, fx1, fy1] = portrait.face
  const inFace = (x: number, y: number) => x >= fx0 * W && x <= fx1 * W && y >= fy0 * H && y <= fy1 * H
  // Hair colour for the back of the head: the mean of the darkest pixels around the face.
  let hr = 0, hg = 0, hb = 0, hn = 0
  for (let y = Math.floor(fy0 * H); y < fy1 * H; y += 2) {
    for (let x = Math.floor((fx0 - 0.06) * W); x < (fx1 + 0.06) * W; x += 2) {
      const i = (y * W + x) * 4
      if (rgba[i + 3] < 200) continue
      const l = rgba[i] + rgba[i + 1] + rgba[i + 2]
      if (l > 150) continue
      hr += rgba[i]; hg += rgba[i + 1]; hb += rgba[i + 2]; hn++
    }
  }
  const hair = hn ? [srgbToLinear(hr / hn / 255), srgbToLinear(hg / hn / 255), srgbToLinear(hb / hn / 255)] : [0.01, 0.01, 0.012]
  const headBottom = fy1 * H + 0.02 * H

  const pos: number[] = []
  const color: number[] = []
  const size: number[] = []
  const normal: number[] = []
  const push = (x: number, y: number, z: number, c: number[], s: number, n: Vector3) => {
    pos.push(x, y, z)
    color.push(c[0], c[1], c[2])
    size.push(s)
    normal.push(n.x, n.y, n.z)
  }
  const n = new Vector3()
  const side = new Vector3()
  const surface = (px: number, py: number, step: number, facing: 1 | -1) => {
    const i = py * W + px
    if (!mask[i]) return
    const fn = facing > 0 ? front : back
    const z = fn(px, py)
    const dzdx = (fn(px + step, py) - fn(px - step, py)) / (2 * step * unit)
    const dzdy = (fn(px, py - step) - fn(px, py + step)) / (2 * step * unit)
    n.set(-dzdx * facing, -dzdy * facing, 1).normalize().multiplyScalar(facing)
    if (facing < 0) n.z = -Math.abs(n.z)
    const x = (px + 0.5) * unit - width / 2
    const y = height / 2 - (py + 0.5) * unit
    const k = i * 4
    let c = [srgbToLinear(rgba[k] / 255), srgbToLinear(rgba[k + 1] / 255), srgbToLinear(rgba[k + 2] / 255)]
    if (facing < 0) c = py < headBottom ? hair : c.map(v => v * 0.82)
    const radius = step * unit * 0.72
    push(x, y, z, c, radius, n)
    // Close the surface where it falls away steeply (the sides of limbs and the outline seam).
    const neighbours = [fn(px + step, py), fn(px - step, py), fn(px, py + step), fn(px, py - step)]
    const gap = facing > 0 ? z - Math.min(...neighbours) : Math.max(...neighbours) - z
    const spacing = step * unit * 0.9
    if (gap > spacing) {
      const layers = Math.min(24, Math.ceil(gap / spacing))
      for (let l = 1; l < layers; l++) push(x, y, z - facing * gap * l / layers, c.map(v => v * 0.85), radius, n)
    }
    // At the outline, wall the seam between front and back.
    if (facing > 0 && dist[i] <= step * 1.5) {
      const zb = back(px, py)
      const wall = z - zb
      const ox = at(dist, px + step, py) - at(dist, px - step, py)
      const oy = at(dist, px, py - step) - at(dist, px, py + step)
      side.set(-ox, -oy, 0).normalize()
      if (wall > spacing) {
        const layers = Math.min(40, Math.ceil(wall / spacing))
        const cc = py < headBottom && !inFace(px, py) ? hair : c.map(v => v * 0.9)
        for (let l = 1; l < layers; l++) push(x, y, z - wall * l / layers, cc, radius, side)
      }
    }
  }
  for (let py = 0; py < H; py += 2) {
    for (let px = 0; px < W; px += 2) {
      if (!inFace(px, py)) surface(px, py, 2, 1)
      surface(px, py, 2, -1)
    }
  }
  for (let py = Math.floor(fy0 * H); py < fy1 * H; py++) {
    for (let px = Math.floor(fx0 * W); px < fx1 * W; px++) surface(px, py, 1, 1)
  }
  return {
    count: size.length,
    pos: Float32Array.from(pos),
    color: Float32Array.from(color),
    size: Float32Array.from(size),
    normal: Float32Array.from(normal),
  }
}

const vertexShader = /* glsl */ `
precision highp float;
in vec2 corner;
in vec3 iPos;
in vec3 iColor;
in float iSize;
in vec3 iNormal;
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec2 uBuffer;
uniform vec3 uAmbient;
uniform vec3 uDirectional;
uniform vec3 uLightDir;
uniform float uTime;
uniform vec2 uSize;
out vec2 vOffset;
out vec3 vColor;

// Idle life: breathing chest and shoulders, a slow sway from the ankles, a small head tilt and
// gently floating arms. Weights come from the splat's height on the figure (0 feet, 1 head).
vec3 idle(vec3 p) {
  float up = clamp((p.y + uSize.y * 0.5) / uSize.y, 0.0, 1.0);
  float across = abs(p.x) / (uSize.x * 0.5);
  float breath = sin(uTime * 1.6);
  float chest = smoothstep(0.55, 0.66, up) * (1.0 - smoothstep(0.76, 0.84, up)) * (1.0 - smoothstep(0.18, 0.4, across));
  p.z += breath * 0.014 * chest;
  p.y += breath * 0.006 * smoothstep(0.6, 0.85, up);
  float sway = sin(uTime * 0.55) * 0.02 + sin(uTime * 0.93 + 1.3) * 0.006;
  p.x += sway * up * up;
  float head = smoothstep(0.82, 0.9, up);
  p.x += head * sin(uTime * 0.7) * 0.01;
  p.y += head * sin(uTime * 0.7 + 0.8) * 0.004;
  float arm = smoothstep(0.3, 0.55, across) * smoothstep(0.35, 0.5, up);
  p.y += arm * sin(uTime * 1.1 + sign(p.x) * 1.7) * 0.02 * across;
  return p;
}

void main() {
  vec3 local = idle(iPos);
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(local, 1.0);
  // Splat radius in buffer pixels, at least one pixel so the figure never breaks up.
  float px = max(0.75, iSize * projectionMatrix[1][1] * uBuffer.y * 0.5 / clip.w);
  vec2 offset = corner * (px + 0.5);
  gl_Position = clip + vec4(offset / (uBuffer * 0.5) * clip.w, 0.0, 0.0);
  vec3 n = normalize(mat3(modelMatrix) * iNormal);
  float ndl = max(dot(n, normalize(uLightDir)), 0.0);
  vColor = iColor * (uAmbient + uDirectional * ndl);
  vOffset = corner * (px + 0.5) / px;
}
`

const fragmentShader = /* glsl */ `
precision highp float;
uniform int uSquare;
in vec2 vOffset;
in vec3 vColor;
out vec4 outColor;
void main() {
  if (uSquare == 0 && dot(vOffset, vOffset) > 1.45) discard;
  outColor = vec4(vColor, 1.0);
}
`

function createCloudMesh(cloud: Cloud, width: number, height: number) {
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('corner', new Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.setAttribute('iPos', new InstancedBufferAttribute(cloud.pos, 3))
  geometry.setAttribute('iColor', new InstancedBufferAttribute(cloud.color, 3))
  geometry.setAttribute('iSize', new InstancedBufferAttribute(cloud.size, 1))
  geometry.setAttribute('iNormal', new InstancedBufferAttribute(cloud.normal, 3))
  geometry.instanceCount = cloud.count
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader,
    uniforms: {
      uBuffer: { value: new Vector2(640, 480) },
      uAmbient: { value: new Color('#ffffff').multiplyScalar(DEALER_VIEW.ambient) },
      uDirectional: { value: new Color('#ffffff').multiplyScalar(DEALER_VIEW.directional) },
      uLightDir: { value: new Vector3(-0.35, 0.55, 1).normalize() },
      uSquare: { value: 0 },
      uTime: { value: 0 },
      uSize: { value: new Vector2(1, 1) },
    },
  })
  material.uniforms.uSize.value.set(width, height)
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  const viewport = new Vector4()
  mesh.onBeforeRender = renderer => {
    renderer.getCurrentViewport(viewport)
    material.uniforms.uBuffer.value.set(Math.max(1, viewport.z), Math.max(1, viewport.w))
  }
  return mesh
}

export function CasinoDealerSplat({ position, height = 2.45, portrait = GOTH_DEALER, square = false, volume = false }: {
  position: [number, number, number]; height?: number; portrait?: DealerPortrait; square?: boolean
  /** A full 3D figure with rounded body parts and a back, instead of the depth relief alone. */
  volume?: boolean
}) {
  const art = `${import.meta.env.BASE_URL}cards/market/`
  const [image, depth] = useTexture([art + portrait.image, art + portrait.depth])
  const mesh = useMemo(() => {
    const source = image.image as HTMLImageElement
    const build = volume ? buildVolumeCloud : buildPortraitCloud
    return createCloudMesh(build(source, depth.image as HTMLImageElement, portrait, height, DEALER_VIEW.depthIntensity),
      height * source.width / source.height, height)
  }, [image, depth, portrait, height, volume])
  useEffect(() => () => {
    mesh.geometry.dispose()
    ;(mesh.material as RawShaderMaterial).dispose()
  }, [mesh])
  useEffect(() => { (mesh.material as RawShaderMaterial).uniforms.uSquare.value = square ? 1 : 0 }, [mesh, square])

  const pivot = useRef<Group>(null)
  const turn = useRef({ yaw: 0, pitch: 0 })
  useFrame(({ pointer, clock }, delta) => {
    if (!pivot.current) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const follow = DEALER_VIEW.followPointer && !still
    const yaw = follow ? pointer.x * 0.3 * DEALER_VIEW.rotationSensitivity : 0
    const pitch = follow ? -pointer.y * 0.12 * DEALER_VIEW.rotationSensitivity : 0
    turn.current.yaw = MathUtils.damp(turn.current.yaw, yaw, 4, Math.min(delta, 0.05))
    turn.current.pitch = MathUtils.damp(turn.current.pitch, pitch, 4, Math.min(delta, 0.05))
    pivot.current.rotation.set(turn.current.pitch, turn.current.yaw, 0)
    pivot.current.position.y = position[1]
    ;(mesh.material as RawShaderMaterial).uniforms.uTime.value = still ? 0 : clock.elapsedTime
  })
  return <group ref={pivot} position={position}><primitive object={mesh} /></group>
}
