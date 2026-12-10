// The roulette dealer as a Gaussian splat built from a Depth Studio photo and its depth map.
// Every opaque pixel becomes a splat; the face is sampled at full resolution with small splats so it
// stays sharp, the rest of the body at half resolution. Depth steps get "curtain" splats so the
// figure stays closed from the side. The arms and hair move in the vertex shader.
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
  /** Which dark pixels are hair, as fractions of the image: they sway. */
  hair?: { box: [number, number, number, number]; luminance: number }
}

/** The short-haired goth dealer: Depth V2 Base map made with Depth Studio's own model (scripts/dealer-depth). */
export const GOTH_DEALER: DealerPortrait = {
  image: 'casino-dealer.webp', depth: 'casino-dealer-depth.webp', face: [0.37, 0, 0.63, 0.18], hair: { box: [0.36, 0, 0.64, 0.166], luminance: 0.25 },
}

/** The Vampire dealer, holding a chip, with long dark hair. */
export const VAMPIRE_DEALER: DealerPortrait = {
  image: 'casino-dealer-vampire.webp', depth: 'casino-dealer-vampire-depth.webp', face: [0.36, 0.05, 0.62, 0.2],
  hair: { box: [0.36, 0, 0.72, 0.36], luminance: 0.3 },
}

type Cloud = { count: number; pos: Float32Array; color: Float32Array; size: Float32Array; normal: Float32Array; hair: Float32Array }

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
  const hair: number[] = []
  let hairy = 0
  const push = (x: number, y: number, z: number, r: number, g: number, b: number, s: number, n: [number, number, number]) => {
    pos.push(x, y, z)
    color.push(r, g, b)
    size.push(s)
    normal.push(...n)
    hair.push(hairy)
  }
  const [hx0, hy0, hx1, hy1] = portrait.hair?.box ?? [0, 0, 0, 0]
  const faceMid = [(portrait.face[0] + portrait.face[2]) / 2 * W, (portrait.face[1] + portrait.face[3]) / 2 * H]
  const faceRadius = [(portrait.face[2] - portrait.face[0]) * 0.36 * W, (portrait.face[3] - portrait.face[1]) * 0.42 * H]
  const sample = (px: number, py: number, step: number) => {
    const i = (py * W + px) * 4
    if (rgba[i + 3] < 128) return
    const r = srgbToLinear(rgba[i] / 255)
    const g = srgbToLinear(rgba[i + 1] / 255)
    const b = srgbToLinear(rgba[i + 2] / 255)
    const inFace = ((px - faceMid[0]) / faceRadius[0]) ** 2 + ((py - faceMid[1]) / faceRadius[1]) ** 2 < 1
    hairy = portrait.hair && px >= hx0 * W && px <= hx1 * W && py >= hy0 * H && py <= hy1 * H && !inFace
      && 0.3 * rgba[i] + 0.59 * rgba[i + 1] + 0.11 * rgba[i + 2] < portrait.hair.luminance * 255 ? 1 : 0
    const z = depthAt(px, py)
    const dzdx = (depthAt(px + step, py) - depthAt(px - step, py)) / (2 * step * unit)
    const dzdy = (depthAt(px, py - step) - depthAt(px, py + step)) / (2 * step * unit)
    const n = new Vector3(-dzdx, -dzdy, 1).normalize()
    const x = (px + 0.5) * unit - width / 2
    const y = height / 2 - (py + 0.5) * unit
    push(x, y, z, r, g, b, step * unit * 1.05, [n.x, n.y, n.z])
    // Curtain: close the gap down to a deeper neighbour so turning never shows holes.
    const neighbours = [depthAt(px + step, py), depthAt(px - step, py), depthAt(px, py + step), depthAt(px, py - step)]
    const drop = z - Math.min(...neighbours)
    if (edge[py * W + px] > 0.9 && drop > step * unit * 1.2) {
      // Same colour as the surface: darker curtains showed as black seams in close-ups.
      const layers = Math.min(14, Math.ceil(drop / (step * unit * 0.6)))
      for (let k = 1; k <= layers; k++) push(x, y, z - (drop * k) / (layers + 1), r, g, b, step * unit * 1.05, [n.x, n.y, n.z])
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
    hair: Float32Array.from(hair),
  }
}

const vertexShader = /* glsl */ `
precision highp float;
in vec2 corner;
in vec3 iPos;
in vec3 iColor;
in float iSize;
in vec3 iNormal;
in float iHair;
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec2 uBuffer;
uniform vec3 uAmbient;
uniform vec3 uDirectional;
uniform vec3 uLightDir;
uniform float uTime;
uniform float uSpin;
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
  // Arms swing from the shoulders: an idle sway, and while the wheel spins her right arm (screen
  // left) sweeps out and back as if she sent the ball round.
  float side = p.x < 0.0 ? -1.0 : 1.0;
  float arm = smoothstep(0.24, 0.4, across) * smoothstep(0.2, 0.36, up) * (1.0 - smoothstep(0.7, 0.78, up));
  vec2 shoulder = vec2(side * uSize.x * 0.17, uSize.y * 0.24);
  float spinArm = side < 0.0 ? uSpin : uSpin * 0.25;
  float angle = arm * side * (0.07 * sin(uTime * 1.1 + side * 1.7) + spinArm * (0.22 + 0.16 * sin(uTime * 4.2)));
  vec2 rel = p.xy - shoulder;
  float c = cos(angle), s = sin(angle);
  p.xy = shoulder + vec2(c * rel.x - s * rel.y, s * rel.x + c * rel.y);
  p.z += arm * (0.03 * sin(uTime * 0.8 + side) + spinArm * 0.12);
  // Hair swings from the crown: the further down a strand, the more it moves.
  float below = clamp((0.97 - up) / 0.35, 0.0, 1.0);
  p.x += iHair * (0.004 + 0.03 * below) * sin(uTime * 1.3 - below * 2.0);
  p.z += iHair * 0.015 * below * sin(uTime * 0.9 + 0.7);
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
  geometry.setAttribute('iHair', new InstancedBufferAttribute(cloud.hair, 1))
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
      uSpin: { value: 0 },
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

export function CasinoDealerSplat({ position, height = 2.45, portrait = GOTH_DEALER, square = false, spinning = false }: {
  position: [number, number, number]; height?: number; portrait?: DealerPortrait; square?: boolean
  /** The wheel is turning: she swings her arm as if she spun it. */
  spinning?: boolean
}) {
  const art = `${import.meta.env.BASE_URL}cards/market/`
  const [image, depth] = useTexture([art + portrait.image, art + portrait.depth])
  const mesh = useMemo(() => {
    const source = image.image as HTMLImageElement
    return createCloudMesh(buildPortraitCloud(source, depth.image as HTMLImageElement, portrait, height, DEALER_VIEW.depthIntensity),
      height * source.width / source.height, height)
  }, [image, depth, portrait, height])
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
    const uniforms = (mesh.material as RawShaderMaterial).uniforms
    uniforms.uTime.value = still ? 0 : clock.elapsedTime
    uniforms.uSpin.value = MathUtils.damp(uniforms.uSpin.value, spinning && !still ? 1 : 0, 3, Math.min(delta, 0.05))
  })
  return <group ref={pivot} position={position}><primitive object={mesh} /></group>
}
