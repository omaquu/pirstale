// The roulette dealer as a plain photo on a relief mesh (no Gaussian splats): the depth map pushes
// a dense grid forward, the Dev settings set the relief depth, its edge softening and her own light,
// and the vertex shader adds breathing and a little life (sway, a nod, a slight arm drift, a lean
// while the wheel spins). The mesh is continuous, so moving parts stretch the photo but never tear
// it. A copy of the relief in the main scene casts her shadow, cut out by the photo's alpha.
import { useEffect, useMemo, useRef } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import {
  BufferAttribute, DoubleSide, SRGBColorSpace, MathUtils, MeshBasicMaterial, MeshDepthMaterial, PlaneGeometry, ShaderMaterial, Vector2, Vector3,
  type Group, type Texture,
} from 'three'
import { useArtHostScene } from '../../overlay/ArenaArtLayer'
import { getDevRenderSettings, useRenderSetting } from '../../overlay/devRenderSettings'
import type { DealerPortrait } from './CasinoDealerSplat'

const COLUMNS = 256
const ROWS = 384

type Field = { W: number; H: number; depth: Float32Array; alpha: Float32Array }

function readField(image: HTMLImageElement, depthImage: HTMLImageElement): Field {
  const W = image.width, H = image.height
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const rgba = ctx.getImageData(0, 0, W, H).data
  ctx.clearRect(0, 0, W, H)
  ctx.drawImage(depthImage, 0, 0, W, H)
  const d = ctx.getImageData(0, 0, W, H).data
  const depth = new Float32Array(W * H), alpha = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    depth[i] = d[i * 4] / 255
    alpha[i] = rgba[i * 4 + 3] / 255
  }
  return { W, H, depth, alpha }
}

/** Separable box blur. */
function boxBlur(field: Float32Array, W: number, H: number, r: number) {
  if (r < 1) return field.slice()
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H)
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

/**
 * Depth Studio's edge softening: near the outline the depth blends into an alpha-weighted blur, so
 * the rim curves back smoothly instead of standing as a wall; outside the figure the blur carries the
 * edge depth on, so the cut-out border never jumps to the background.
 */
function softenedDepth(field: Field, softening: number) {
  const { W, H, depth, alpha } = field
  const radius = Math.round(4 + 20 * softening)
  const weighted = boxBlur(depth.map((d, i) => d * alpha[i]), W, H, radius)
  const cover = boxBlur(alpha, W, H, radius)
  const wide = boxBlur(depth.map((d, i) => d * alpha[i]), W, H, 60)
  const wideCover = boxBlur(alpha, W, H, 60)
  const out = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const blurred = cover[i] > 0.02 ? weighted[i] / cover[i] : wideCover[i] > 0.01 ? wide[i] / wideCover[i] : 0.5
    const inside = softening > 0 ? MathUtils.smoothstep(cover[i], 0.5 + 0.1 * softening, 0.97) : 1
    out[i] = alpha[i] > 0.5 ? depth[i] * inside + blurred * (1 - inside) : blurred
  }
  return out
}

/** Displace the grid: z from the softened depth, normals from its slope. */
function applyRelief(geometry: PlaneGeometry, field: Field, soft: Float32Array, width: number, height: number, amount: number) {
  const position = geometry.getAttribute('position') as BufferAttribute
  const normal = geometry.getAttribute('normal') as BufferAttribute
  const { W, H } = field
  const sample = (u: number, v: number) => {
    const x = Math.min(W - 1, Math.max(0, Math.round(u * (W - 1))))
    const y = Math.min(H - 1, Math.max(0, Math.round(v * (H - 1))))
    return (soft[y * W + x] - 0.5) * amount * width
  }
  const n = new Vector3()
  const du = 1 / COLUMNS, dv = 1 / ROWS
  for (let row = 0; row <= ROWS; row++) {
    for (let col = 0; col <= COLUMNS; col++) {
      const i = row * (COLUMNS + 1) + col
      const u = col / COLUMNS, v = row / ROWS
      position.setZ(i, sample(u, v))
      const dzdx = (sample(u + du, v) - sample(u - du, v)) / (2 * du * width)
      const dzdy = (sample(u, v - dv) - sample(u, v + dv)) / (2 * dv * height)
      n.set(-dzdx, -dzdy, 1).normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
  }
  position.needsUpdate = true
  normal.needsUpdate = true
  geometry.computeBoundingSphere()
}

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uBreath;
uniform float uSpin;
uniform vec2 uSize;
varying vec2 vUv;
varying vec3 vNormal;

// Weights from the height on the figure (0 feet, 1 crown) and the distance from her centre line.
vec3 life(vec3 p) {
  float up = clamp(p.y / uSize.y + 0.5, 0.0, 1.0);
  float across = abs(p.x) / (uSize.x * 0.5);
  // Breathing, about every five seconds: the chest fills forward and a little wider, and the upper
  // body with its arms rises.
  float breath = sin(uTime * 1.25) * uBreath;
  float chest = smoothstep(0.5, 0.64, up) * (1.0 - smoothstep(0.78, 0.86, up)) * (1.0 - smoothstep(0.25, 0.6, across));
  p.z += breath * 0.03 * chest;
  p.x += p.x * breath * 0.018 * chest;
  p.y += breath * 0.012 * smoothstep(0.42, 0.78, up);
  // A slow sway from the ankles and a small nod.
  p.x += (sin(uTime * 0.55) * 0.01 + sin(uTime * 0.93 + 1.3) * 0.004) * up * up;
  float head = smoothstep(0.82, 0.9, up) * (1.0 - smoothstep(0.2, 0.34, across));
  p.y += head * sin(uTime * 0.7 + 0.8) * 0.004;
  p.z += head * sin(uTime * 0.7) * 0.008;
  // The arms drift a little, out of step with each other.
  float side = p.x < 0.0 ? -1.0 : 1.0;
  float arm = smoothstep(0.3, 0.5, across) * smoothstep(0.25, 0.4, up) * (1.0 - smoothstep(0.66, 0.76, up));
  p.x += arm * side * 0.008 * sin(uTime * 0.9 + side * 1.4);
  p.z += arm * 0.012 * sin(uTime * 0.8 + side);
  // While the wheel spins she leans into it.
  p.x -= uSpin * 0.03 * smoothstep(0.35, 0.8, up) * (0.6 + 0.4 * sin(uTime * 3.0));
  return p;
}

void main() {
  vUv = uv;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(life(position), 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uLightDir;
uniform float uKey;
uniform float uAmbient;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;
  // The photo has its own lighting; her light only shades the relief on top of it.
  float ndl = max(dot(normalize(vNormal), normalize(uLightDir)), 0.0);
  gl_FragColor = vec4(c.rgb * (uAmbient + uKey * ndl), 1.0);
}
`

export function CasinoDepthDealer({ portrait, position, height = 2.45, spinning = false }: {
  portrait: DealerPortrait
  /** Centre of the photo, in the roulette station's frame. */
  position: [number, number, number]
  height?: number
  spinning?: boolean
}) {
  const art = `${import.meta.env.BASE_URL}cards/market/`
  const [image, depthImage] = useTexture([art + portrait.image, art + portrait.depth]) as Texture[]
  const field = useMemo(() => readField(image.image as HTMLImageElement, depthImage.image as HTMLImageElement), [image, depthImage])
  const width = height * field.W / field.H
  const geometry = useMemo(() => new PlaneGeometry(width, height, COLUMNS, ROWS), [width, height])
  useEffect(() => () => geometry.dispose(), [geometry])

  const softening = Math.round(useRenderSetting('dealerSoftening') * 20) / 20
  const amount = useRenderSetting('dealerDepth')
  const soft = useMemo(() => softenedDepth(field, softening), [field, softening])
  useEffect(() => { applyRelief(geometry, field, soft, width, height, amount) }, [geometry, field, soft, width, height, amount])

  useMemo(() => { image.colorSpace = SRGBColorSpace; image.needsUpdate = true }, [image])
  const material = useMemo(() => new ShaderMaterial({
    vertexShader, fragmentShader, side: DoubleSide,
    uniforms: {
      uMap: { value: image }, uTime: { value: 0 }, uBreath: { value: 1 }, uSpin: { value: 0 },
      uSize: { value: new Vector2(width, height) }, uLightDir: { value: new Vector3(0, 0, 1) }, uKey: { value: 0.5 }, uAmbient: { value: 0.6 },
    },
  }), [image, width, height])
  useEffect(() => () => material.dispose(), [material])

  // The shadow: an invisible copy of the relief in the main scene, cut out by the photo's alpha.
  const host = useArtHostScene()
  const anchor = useRef<Group>(null)
  const caster = useRef<Group>(null)
  const shadow = useMemo(() => ({
    hidden: new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    depth: new MeshDepthMaterial({ map: image, alphaTest: 0.5, side: DoubleSide }),
  }), [image])
  useEffect(() => () => { shadow.hidden.dispose(); shadow.depth.dispose() }, [shadow])

  useFrame(({ clock }, delta) => {
    const cfg = getDevRenderSettings()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const u = material.uniforms
    u.uTime.value = still ? 0 : clock.elapsedTime
    u.uBreath.value = still ? 0 : cfg.dealerBreathing
    u.uSpin.value = MathUtils.damp(u.uSpin.value, spinning && !still ? 1 : 0, 3, Math.min(delta, 0.05))
    const azimuth = MathUtils.degToRad(cfg.dealerLightAzimuth), elevation = MathUtils.degToRad(cfg.dealerLightElevation)
    u.uLightDir.value.set(Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth))
    u.uKey.value = cfg.dealerLightIntensity
    u.uAmbient.value = cfg.dealerAmbient
    if (anchor.current && caster.current) {
      anchor.current.updateWorldMatrix(true, false)
      caster.current.matrix.copy(anchor.current.matrixWorld)
      caster.current.matrixWorldNeedsUpdate = true
    }
  })

  return <group position={position}>
    <group ref={anchor} />
    <mesh geometry={geometry} material={material} frustumCulled={false} />
    {createPortal(<group ref={caster} matrixAutoUpdate={false}>
      <mesh geometry={geometry} material={shadow.hidden} customDepthMaterial={shadow.depth} castShadow frustumCulled={false} />
    </group>, host)}
  </group>
}
