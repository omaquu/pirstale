import { createPortal, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  Color,
  DepthTexture,
  GLSL3,
  Group,
  NearestFilter,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type PointLight,
} from 'three'
import type { BossKind } from '../cards/card'
import { SeaSplatSurface } from './ikiTurso/SeaSplatSurface'
import { getDevRenderSettings, useRenderSetting } from './devRenderSettings'
import { CARD_SLOT_SCALE, TABLE_SLOT_COUNT, tableSlotTransform } from './formation'
import { drawTexture, tableInlay } from './textures'

const tableBlitVertex = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const tableBlitFragment = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uArtRes;
uniform float uDither;
uniform float uDitherAmt;
in vec2 vUv;
out vec4 fragColor;

float bayer4(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int idx = y * 4 + x;
  float m[16] = float[16](
    0.0, 8.0, 2.0, 10.0,
    12.0, 4.0, 14.0, 6.0,
    3.0, 11.0, 1.0, 9.0,
    15.0, 7.0, 13.0, 5.0
  );
  return m[idx] / 16.0;
}

void main() {
  vec2 px = floor(vUv * uArtRes);
  vec2 snappedUv = (px + 0.5) / uArtRes;
  vec4 c = texture(tColor, snappedUv);
  if (c.a < 0.05) discard;
  float depth = texture(tDepth, snappedUv).r;
  vec3 col = c.rgb;
  if (uDither > 0.5 && uDitherAmt > 0.005) {
    float b = bayer4(px) - 0.5;
    float amt = clamp(uDitherAmt, 0.0, 1.0);
    float levels = mix(28.0, 5.0, amt);
    col = floor(col * levels + b * mix(0.25, 1.35, amt) + 0.5) / levels;
  }
  fragColor = vec4(col, c.a);
  gl_FragDepth = clamp(depth, 0.001, 0.999);
}
`

const tablePixelVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const tablePixelFragment = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uTint;
uniform vec3 uLampColor;
uniform float uIsCloth;
uniform float uPixelate;
uniform float uPixelSteps;
uniform float uDither;
uniform float uDitherAmt;
uniform float uOpacity;
uniform float uBrightness;
varying vec2 vUv;
varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float bayer4(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int idx = y * 4 + x;
  if (idx == 0) return 0.0 / 16.0;
  if (idx == 1) return 8.0 / 16.0;
  if (idx == 2) return 2.0 / 16.0;
  if (idx == 3) return 10.0 / 16.0;
  if (idx == 4) return 12.0 / 16.0;
  if (idx == 5) return 4.0 / 16.0;
  if (idx == 6) return 14.0 / 16.0;
  if (idx == 7) return 6.0 / 16.0;
  if (idx == 8) return 3.0 / 16.0;
  if (idx == 9) return 11.0 / 16.0;
  if (idx == 10) return 1.0 / 16.0;
  if (idx == 11) return 9.0 / 16.0;
  if (idx == 12) return 15.0 / 16.0;
  if (idx == 13) return 7.0 / 16.0;
  if (idx == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}

void main() {
  vec2 uv = uPixelate > 0.5
    ? (floor(vUv * uPixelSteps) + 0.5) / uPixelSteps
    : vUv;
  vec4 tex = texture2D(uMap, uv);
  if (tex.a < 0.01) discard;
  vec3 col = tex.rgb * uTint;

  if (uIsCloth > 0.5) {
    // Tactile matte woven billiard baize cloth (unmistakable diagonal twill + wool felt grain, ZERO specular gloss!)
    vec2 clothCoord = uPixelate > 0.5 ? floor(vUv * uPixelSteps) * 1.35 : vWorldPos.xz * 22.0;
    float twillA = sin((clothCoord.x + clothCoord.y) * 3.14159);
    float twillB = sin((clothCoord.x - clothCoord.y) * 3.14159);
    float weave = (twillA * 0.60 + twillB * 0.40) * 0.115;
    float woolGrain = (hash21(floor(clothCoord * 1.5)) - 0.5) * 0.165;
    float macroNap = (hash21(floor(clothCoord * 0.32)) - 0.5) * 0.085;
    // Matte felt cushion edge darkening + warm diffuse pools from the 2 flanking lanterns
    float distL = length(vWorldPos.xz - vec2(-3.12, -0.78));
    float distR = length(vWorldPos.xz - vec2(3.12, -0.78));
    float lampPool = (1.0 / (1.0 + distL * distL * 0.34)) + (1.0 / (1.0 + distR * distR * 0.34));
    col = col * (0.90 + weave + woolGrain + macroNap) + uLampColor * lampPool * 0.15;
  }

  col *= uBrightness;

  if (uDither > 0.5 && uDitherAmt > 0.005) {
    vec2 cell = uPixelate > 0.5 ? floor(vUv * uPixelSteps) : floor(gl_FragCoord.xy / 2.0);
    float b = bayer4(cell) - 0.5;
    float amt = clamp(uDitherAmt, 0.0, 1.0);
    float levels = mix(28.0, 5.0, amt);
    col = floor(col * levels + b * mix(0.25, 1.35, amt) + 0.5) / levels;
  }
  gl_FragColor = vec4(col, tex.a * uOpacity);
  #include <colorspace_fragment>
}
`

const tableWidth = 0.86
const tableLength = 1.08
const tableSegments = 24

const themes = {
  warden: {
    neon: new Color('#4bf7c8').multiplyScalar(2.1),
    secondary: new Color('#ff9c3b').multiplyScalar(2.4),
    bandDark: '#121924',
    bandMid: '#26201a',
    bandMetal: '#5d4a3a',
    topTint: '#d6ece4',
    ringLine: '#4bf7c8',
    slotFill: '#0b1d19',
    slotRim: '#4df7cc',
  },
  spider: {
    neon: new Color('#ff4a95').multiplyScalar(2.2),
    secondary: new Color('#8ee4ff').multiplyScalar(2.4),
    bandDark: '#151226',
    bandMid: '#261e3f',
    bandMetal: '#544473',
    topTint: '#dcd2f5',
    ringLine: '#7cd8ff',
    slotFill: '#140e24',
    slotRim: '#8be0ff',
  },
  ember: {
    neon: new Color('#ff6c1e').multiplyScalar(2.3),
    secondary: new Color('#ffd466').multiplyScalar(2.5),
    bandDark: '#1a1012',
    bandMid: '#311c1b',
    bandMetal: '#663c30',
    topTint: '#ecd0c6',
    ringLine: '#ff8a30',
    slotFill: '#1c0f0e',
    slotRim: '#ff963c',
  },
  angler: {
    neon: new Color('#2ce6ff').multiplyScalar(2.2),
    secondary: new Color('#6ef8ff').multiplyScalar(2.4),
    bandDark: '#0b1826',
    bandMid: '#13283d',
    bandMetal: '#2d5878',
    topTint: '#c6eef8',
    ringLine: '#38ecff',
    slotFill: '#071a26',
    slotRim: '#48f0ff',
  },
  wasp: {
    neon: new Color('#ffd438').multiplyScalar(2.2),
    secondary: new Color('#94f034').multiplyScalar(2.4),
    bandDark: '#19140a',
    bandMid: '#2e2410',
    bandMetal: '#755c22',
    topTint: '#f2e6c2',
    ringLine: '#ffd844',
    slotFill: '#1b1608',
    slotRim: '#ffe052',
  },
} as const

function TableBand({
  y,
  upper,
  lower,
  thickness,
  color,
}: {
  y: number
  upper: number
  lower: number
  thickness: number
  color: string
}) {
  return (
    <mesh position-y={y} scale={[tableWidth, 1, tableLength]}>
      <cylinderGeometry args={[upper, lower, thickness, tableSegments]} />
      <meshStandardMaterial color={color} metalness={0.05} roughness={0.94} />
    </mesh>
  )
}

function CardSlotPad({
  x,
  z,
  rotZ = 0,
  scale = CARD_SLOT_SCALE,
  fill,
  rim,
}: {
  x: number
  z: number
  rotZ?: number
  scale?: number
  fill: string
  rim: string
}) {
  // Exact 1:1 footprint around HologramCard (width=1.65, height=2.32) so every card sits DEAD-CENTER inside its slot!
  const w = 1.72 * scale
  const h = 2.38 * scale
  const t = 0.018
  return (
    <group position={[x, 0.024, z]} rotation={[-Math.PI / 2, 0, rotZ]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color={fill} transparent opacity={0.56} depthWrite={false} />
      </mesh>
      <mesh position={[0, h / 2 - t / 2, 0.002]}>
        <planeGeometry args={[w, t]} />
        <meshBasicMaterial color={rim} transparent opacity={0.76} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, -h / 2 + t / 2, 0.002]}>
        <planeGeometry args={[w, t]} />
        <meshBasicMaterial color={rim} transparent opacity={0.76} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[-w / 2 + t / 2, 0, 0.002]}>
        <planeGeometry args={[t, h]} />
        <meshBasicMaterial color={rim} transparent opacity={0.76} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[w / 2 - t / 2, 0, 0.002]}>
        <planeGeometry args={[t, h]} />
        <meshBasicMaterial color={rim} transparent opacity={0.76} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  )
}

function BrazierLamp({ x, z, reducedMotion }: { x: number; z: number; reducedMotion: boolean }) {
  const flame = useRef<Group>(null)
  const sparkA = useRef<Group>(null)
  const sparkB = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + x * 0.7
    if (flame.current && !reducedMotion) {
      const flicker = Math.sin(t * 11.4) * 0.12 + Math.sin(t * 19.1) * 0.06
      flame.current.scale.set(
        1 + Math.sin(t * 9.2) * 0.10,
        1 + flicker + 0.06,
        1 + Math.cos(t * 8.8) * 0.10,
      )
      flame.current.rotation.y = t * 1.4
      flame.current.rotation.z = Math.sin(t * 7.2) * 0.08
    }
    if (sparkA.current && sparkB.current && !reducedMotion) {
      const p1 = (t * 0.62) % 1
      const p2 = (t * 0.62 + 0.5) % 1
      sparkA.current.position.set(Math.sin(t * 4.1) * 0.09, 0.86 + p1 * 0.45, Math.cos(t * 3.5) * 0.09)
      sparkA.current.scale.setScalar(Math.max(0.01, (1 - p1) * 1.0))
      sparkB.current.position.set(Math.cos(t * 3.8) * 0.10, 0.84 + p2 * 0.42, Math.sin(t * 4.6) * 0.08)
      sparkB.current.scale.setScalar(Math.max(0.01, (1 - p2) * 0.88))
    }
    if (lightRef.current) {
      const pulse = reducedMotion
        ? 0
        : Math.sin(t * 10.6) * 0.55 + Math.sin(t * 17.3) * 0.28 + Math.cos(t * 6.4) * 0.20
      lightRef.current.intensity = 5.4 + pulse
      lightRef.current.position.set(
        Math.sin(t * 7.2) * 0.025,
        1.14 + Math.sin(t * 12.0) * 0.02,
        Math.cos(t * 6.4) * 0.025,
      )
    }
  })

  return (
    <group position={[x, 0.02, z]}>
      {/* Dynamic flickering warm lantern light illuminating the billiard felt & arena! */}
      <pointLight ref={lightRef} position={[0, 1.14, 0]} color="#ff9e42" intensity={5.4} distance={8.5} decay={1.55} />

      {/* Grounded contact shadow beneath the standing iron lantern */}
      <mesh position-y={0.004} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.36, 12]} />
        <meshBasicMaterial color="#05030a" transparent opacity={0.58} depthWrite={false} />
      </mesh>

      {/* Stepped gothic iron & gilded-bronze plinth */}
      <mesh position-y={0.05} castShadow>
        <cylinderGeometry args={[0.25, 0.31, 0.10, 8]} />
        <meshStandardMaterial color="#181d28" metalness={0.58} roughness={0.48} />
      </mesh>
      <mesh position-y={0.13} castShadow>
        <cylinderGeometry args={[0.16, 0.23, 0.07, 8]} />
        <meshStandardMaterial color="#967038" metalness={0.78} roughness={0.30} />
      </mesh>
      {/* Tall fluted wrought-iron lantern pillar */}
      <mesh position-y={0.38} castShadow>
        <cylinderGeometry args={[0.068, 0.105, 0.44, 8]} />
        <meshStandardMaterial color="#202838" metalness={0.56} roughness={0.52} />
      </mesh>
      {/* Ornate gold collar & flared ember chalice */}
      <mesh position-y={0.58} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.11, 0.022, 6, 12]} />
        <meshStandardMaterial color="#d4a048" metalness={0.82} roughness={0.26} />
      </mesh>
      <mesh position-y={0.67} castShadow>
        <cylinderGeometry args={[0.24, 0.10, 0.16, 8]} />
        <meshStandardMaterial color="#1c2331" metalness={0.65} roughness={0.42} />
      </mesh>
      <mesh position-y={0.75} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.235, 0.018, 6, 12]} />
        <meshStandardMaterial color="#c99640" metalness={0.80} roughness={0.28} />
      </mesh>
      {/* Gothic iron lantern cage bars + arched crown cap */}
      {[0, 1, 2, 3].map((idx) => {
        const a = (idx / 4) * Math.PI * 2 + Math.PI / 4
        return (
          <mesh
            key={idx}
            position={[Math.cos(a) * 0.20, 0.94, Math.sin(a) * 0.20]}
            rotation={[Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08]}
          >
            <boxGeometry args={[0.024, 0.38, 0.024]} />
            <meshStandardMaterial color="#2a3346" metalness={0.68} roughness={0.38} />
          </mesh>
        )
      })}
      {/* Lantern roof finial cap */}
      <mesh position-y={1.15}>
        <coneGeometry args={[0.24, 0.15, 8]} />
        <meshStandardMaterial color="#1d2432" metalness={0.68} roughness={0.40} />
      </mesh>
      <mesh position-y={1.24}>
        <sphereGeometry args={[0.04, 6, 5]} />
        <meshStandardMaterial color="#e0ad52" metalness={0.84} roughness={0.24} />
      </mesh>
      {/* Glowing ember core & warm frosted amber lantern glow */}
      <mesh position-y={0.755} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.20, 10]} />
        <meshBasicMaterial color="#ff5e18" toneMapped={false} />
      </mesh>
      <mesh position-y={0.93}>
        <cylinderGeometry args={[0.16, 0.16, 0.30, 8, 1, true]} />
        <meshBasicMaterial color="#ffb44c" transparent opacity={0.22} toneMapped={false} depthWrite={false} />
      </mesh>
      {/* Multi-layered dancing flame plumes inside lantern */}
      <group ref={flame} position-y={0.87}>
        <mesh scale={[0.13, 0.28, 0.13]}>
          <coneGeometry args={[1, 1.35, 6]} />
          <meshBasicMaterial color="#ff6a18" toneMapped={false} />
        </mesh>
        <mesh position={[0.03, -0.02, 0.02]} rotation-z={-0.14} scale={[0.09, 0.21, 0.09]}>
          <coneGeometry args={[1, 1.25, 5]} />
          <meshBasicMaterial color="#ffaa32" toneMapped={false} />
        </mesh>
        <mesh position-y={-0.04} scale={[0.068, 0.16, 0.068]}>
          <coneGeometry args={[1, 1.2, 5]} />
          <meshBasicMaterial color="#fff4b8" toneMapped={false} />
        </mesh>
      </group>
      {/* Rising ember sparks */}
      <group ref={sparkA} position={[0, 0.96, 0]}>
        <mesh>
          <boxGeometry args={[0.024, 0.024, 0.024]} />
          <meshBasicMaterial color="#ffd966" toneMapped={false} />
        </mesh>
      </group>
      <group ref={sparkB} position={[0, 1.05, 0]}>
        <mesh>
          <boxGeometry args={[0.020, 0.020, 0.020]} />
          <meshBasicMaterial color="#ff8c2c" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function CrystalLamp({ x, z, reducedMotion }: { x: number; z: number; reducedMotion: boolean }) {
  const crystal = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + x * 0.5
    if (crystal.current && !reducedMotion) {
      crystal.current.rotation.y = t * (x < 0 ? 0.65 : -0.65)
      crystal.current.position.y = 0.56 + Math.sin(t * 1.8) * 0.04
    }
    if (lightRef.current) {
      lightRef.current.intensity = 4.2 + (reducedMotion ? 0 : Math.sin(t * 4.2) * 0.55)
    }
  })

  return (
    <group position={[x, 0.03, z]}>
      <pointLight ref={lightRef} position={[0, 0.85, 0]} color="#c070ff" intensity={4.2} distance={6.8} decay={1.65} />
      <mesh position-y={0.06}>
        <cylinderGeometry args={[0.26, 0.31, 0.12, 8]} />
        <meshStandardMaterial color="#1b152c" metalness={0.54} roughness={0.43} />
      </mesh>
      <mesh position-y={0.14}>
        <cylinderGeometry args={[0.21, 0.25, 0.05, 8]} />
        <meshStandardMaterial color="#6e5694" metalness={0.56} roughness={0.38} />
      </mesh>
      <mesh position-y={0.171} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.127, 0.17, 8]} />
        <meshBasicMaterial color={themes.spider.secondary} toneMapped={false} />
      </mesh>
      <group ref={crystal} position-y={0.56}>
        <mesh scale={[0.14, 0.32, 0.14]} rotation-z={0.19}>
          <octahedronGeometry />
          <meshStandardMaterial
            color="#a6e5ff"
            emissive="#d84fa0"
            emissiveIntensity={2.2}
            metalness={0.18}
            roughness={0.29}
            flatShading
          />
        </mesh>
        <mesh rotation-x={Math.PI / 2.4}>
          <torusGeometry args={[0.24, 0.008, 6, 28]} />
          <meshBasicMaterial color={themes.spider.neon} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function drawBilliardFeltTexture(bossId: BossKind) {
  return drawTexture(1024, 1024, (ctx) => {
    // Rich casino/billiard baize felt gradient tailored to each arena
    const grad = ctx.createRadialGradient(512, 470, 90, 512, 512, 620)
    if (bossId === 'warden') {
      grad.addColorStop(0, '#1c5347')
      grad.addColorStop(0.58, '#133a33')
      grad.addColorStop(1, '#0b221e')
    } else if (bossId === 'ember') {
      grad.addColorStop(0, '#4a1c1f')
      grad.addColorStop(0.58, '#2d1115')
      grad.addColorStop(1, '#16080b')
    } else if (bossId === 'angler') {
      // Deep oceanic abyssal billiard felt cloth
      grad.addColorStop(0, '#0f445c')
      grad.addColorStop(0.58, '#092c40')
      grad.addColorStop(1, '#051724')
    } else if (bossId === 'wasp') {
      // Warm obsidian-olive honeycomb velvet felt cloth
      grad.addColorStop(0, '#3e3516')
      grad.addColorStop(0.58, '#26200d')
      grad.addColorStop(1, '#141106')
    } else {
      grad.addColorStop(0, '#2c2252')
      grad.addColorStop(0.58, '#1c1538')
      grad.addColorStop(1, '#0e0a1f')
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1024, 1024)

    // Fine woven diagonal twill + felt nap fibers (tactile billiard baize cloth grain!)
    const img = ctx.getImageData(0, 0, 1024, 1024)
    const d = img.data
    for (let y = 0; y < 1024; y++) {
      for (let x = 0; x < 1024; x++) {
        const i = (y * 1024 + x) * 4
        // Deterministic fast hash for organic wool felt nap
        let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 127412, 374761393)
        h = Math.imul(h ^ (h >>> 13), 1274126177)
        const n = ((h ^ (h >>> 16)) >>> 0) / 4294967296
        // Fine 45-degree billiard baize twill weave + perpendicular wool cross-thread (clearly readable cloth texture!)
        const twill = Math.sin((x + y) * 0.78) * 9.5 + Math.sin((x - y) * 0.72) * 5.2
        const nap = (n - 0.5) * 26 + twill
        d[i] = Math.max(0, Math.min(255, d[i] + nap))
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + nap * 1.06))
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + nap * 0.95))
      }
    }
    ctx.putImageData(img, 0, 0)

    // Visible tactile wool micro-fibers & subtle felt nap streaks across the baize surface
    ctx.lineWidth = 0.85
    for (let i = 0; i < 2800; i++) {
      const fx = ((i * 397) % 1024)
      const fy = ((i * 613) % 1024)
      const ang = ((i * 73) % 360) * (Math.PI / 180)
      const len = 4 + (i % 7)
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.075)'
      ctx.beginPath()
      ctx.moveTo(fx, fy)
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len)
      ctx.stroke()
    }

    // Subtle stitched baize rail shadow ring near outer cushion edge
    ctx.strokeStyle = 'rgba(0,0,0,0.34)'
    ctx.lineWidth = 22
    ctx.beginPath()
    ctx.arc(512, 512, 488, 0, Math.PI * 2)
    ctx.stroke()
  })
}

export function RitualTable({
  bossId = 'warden',
  reducedMotion,
  sea = false,
}: {
  bossId?: BossKind
  slotCount?: number
  reducedMotion: boolean
  sea?: boolean
}) {
  const tablePixelate = useRenderSetting('tablePixelate')
  const tableDither = useRenderSetting('tableDither')
  const usePixelPass = tablePixelate || tableDither
  const theme = themes[bossId === 'iki-turso' ? 'angler' : bossId] ?? themes.warden
  const inlay = useMemo(() => tableInlay(bossId), [bossId])
  const top = useMemo(() => drawBilliardFeltTexture(bossId), [bossId])
  const lampColor = bossId === 'spider' || bossId === 'angler' ? '#9e72ff' : '#ff9c3e'
  const feltMat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: tablePixelVertex,
        fragmentShader: tablePixelFragment,
        uniforms: {
          uMap: { value: top },
          uTint: { value: new Color(theme.topTint) },
          uLampColor: { value: new Color(lampColor) },
          uIsCloth: { value: 1.0 },
          uPixelate: { value: 0 },
          uPixelSteps: { value: 110 },
          uDither: { value: 0 },
          uDitherAmt: { value: 0.25 },
          uOpacity: { value: 1.0 },
          uBrightness: { value: 1.0 },
        },
      }),
    [top, theme.topTint, lampColor],
  )
  const inlayMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: tablePixelVertex,
        fragmentShader: tablePixelFragment,
        uniforms: {
          uMap: { value: inlay },
          uTint: { value: new Color('#ffffff') },
          uLampColor: { value: new Color('#000000') },
          uIsCloth: { value: 0.0 },
          uPixelate: { value: 0 },
          uPixelSteps: { value: 110 },
          uDither: { value: 0 },
          uDitherAmt: { value: 0.25 },
          uOpacity: { value: 0.84 },
          uBrightness: { value: 1.0 },
        },
      }),
    [inlay],
  )

  // Dedicated low-res offscreen FBO + DepthTexture so the ENTIRE table (felt, outer rims, neon ring, card pads AND both lamps!) pixelates & dithers cleanly!
  const offscreenScene = useMemo(() => new Scene(), [])
  const prevClear = useMemo(() => new Color(), [])
  const tableRt = useMemo(() => {
    const dt = new DepthTexture(320, 180)
    dt.type = UnsignedIntType
    dt.minFilter = NearestFilter
    dt.magFilter = NearestFilter
    return new WebGLRenderTarget(320, 180, {
      type: UnsignedByteType,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: true,
      depthTexture: dt,
    })
  }, [])
  const blitGeo = useMemo(() => new PlaneGeometry(2, 2), [])
  const blitMat = useMemo(
    () =>
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: tableBlitVertex,
        fragmentShader: tableBlitFragment,
        transparent: true,
        depthTest: true,
        depthWrite: true,
        uniforms: {
          tColor: { value: tableRt.texture },
          tDepth: { value: tableRt.depthTexture },
          uArtRes: { value: new Vector2(320, 180) },
          uDither: { value: 0 },
          uDitherAmt: { value: 0.35 },
        },
      }),
    [tableRt],
  )

  useFrame(({ gl, camera, size }) => {
    const cfg = getDevRenderSettings()
    const tablePx = Math.max(1, cfg.tablePixelSize ?? cfg.pixelSize ?? 3)
    const tableDith = Math.max(0, Math.min(1, cfg.tableDitherStrength ?? cfg.dither ?? 0.4))
    const steps = Math.max(18, Math.round(160 / tablePx))
    feltMat.uniforms.uPixelate.value = cfg.tablePixelate ? 1.0 : 0.0
    feltMat.uniforms.uPixelSteps.value = steps
    feltMat.uniforms.uDither.value = cfg.tableDither && !usePixelPass ? 1.0 : 0.0
    feltMat.uniforms.uDitherAmt.value = tableDith
    feltMat.uniforms.uBrightness.value = 0.94 * cfg.brightness
    inlayMat.uniforms.uPixelate.value = cfg.tablePixelate ? 1.0 : 0.0
    inlayMat.uniforms.uPixelSteps.value = Math.round(steps * 0.95)
    inlayMat.uniforms.uDither.value = cfg.tableDither && !usePixelPass ? 1.0 : 0.0
    inlayMat.uniforms.uDitherAmt.value = tableDith
    inlayMat.uniforms.uBrightness.value = cfg.brightness

    if (!usePixelPass) return
    const pxDiv = cfg.tablePixelate ? Math.max(1.25, tablePx * 1.35) : 1.0
    const targetW = Math.max(80, Math.round(Math.max(size.width, 320) / pxDiv))
    const targetH = Math.max(54, Math.round(Math.max(size.height, 200) / pxDiv))
    if (tableRt.width !== targetW || tableRt.height !== targetH) {
      tableRt.setSize(targetW, targetH)
    }
    blitMat.uniforms.uArtRes.value.set(targetW, targetH)
    blitMat.uniforms.uDither.value = cfg.tableDither ? 1.0 : 0.0
    blitMat.uniforms.uDitherAmt.value = tableDith

    const prevTarget = gl.getRenderTarget()
    const prevShadow = gl.shadowMap.enabled
    gl.getClearColor(prevClear)
    const prevAlpha = gl.getClearAlpha()
    const prevAutoClear = gl.autoClear

    gl.shadowMap.enabled = false
    gl.autoClear = true
    gl.setClearColor(0x000000, 0)
    gl.setRenderTarget(tableRt)
    gl.clear(true, true, false)
    gl.render(offscreenScene, camera)

    gl.setRenderTarget(prevTarget)
    gl.setClearColor(prevClear, prevAlpha)
    gl.autoClear = prevAutoClear
    gl.shadowMap.enabled = prevShadow
  }, 0)

  useEffect(
    () => () => {
      inlay.dispose()
      top.dispose()
      feltMat.dispose()
      inlayMat.dispose()
      tableRt.depthTexture?.dispose()
      tableRt.dispose()
      blitGeo.dispose()
      blitMat.dispose()
    },
    [inlay, top, feltMat, inlayMat, tableRt, blitGeo, blitMat],
  )

  const tableMeshes = sea ? (
    <group>
      <mesh position-y={-.443} scale={[tableWidth, 1, tableLength]}>
        <cylinderGeometry args={[4.30, 4.19, .628, 96]} />
        <meshBasicMaterial color="#162435" />
      </mesh>
      <SeaSplatSurface radii={[4.33 * tableWidth, 4.33 * tableLength]} reducedMotion={reducedMotion} />
    </group>
  ) : (
    <group>
      <TableBand y={-0.64} upper={3.3} lower={3.16} thickness={0.28} color={theme.bandDark} />
      <TableBand y={-0.46} upper={3.77} lower={3.38} thickness={0.22} color={theme.bandMid} />
      <TableBand y={-0.32} upper={4.08} lower={3.82} thickness={0.10} color={theme.bandMetal} />
      <TableBand y={-0.19} upper={4.21} lower={4.05} thickness={0.19} color={theme.bandDark} />
      <mesh position-y={-0.091} scale={[tableWidth, 1, tableLength]}>
        <cylinderGeometry args={[4.24, 4.2, 0.025, tableSegments, 1, true]} />
        <meshBasicMaterial color={theme.neon} toneMapped={false} />
      </mesh>
      {/* Cushioned wooden/dark-metal billiard rail lip seated cleanly BELOW the felt top (so felt is 100% visible!) */}
      <TableBand y={-0.056} upper={4.33} lower={4.20} thickness={0.095} color={theme.bandMid} />
      {/* Matte woven billiard felt tabletop surface */}
      <mesh position-y={0.008} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]} receiveShadow material={feltMat}>
        <circleGeometry args={[4.22, tableSegments]} />
      </mesh>
      <mesh position-y={0.012} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]}>
        <ringGeometry args={[4.09, 4.13, tableSegments]} />
        <meshBasicMaterial color={theme.ringLine} />
      </mesh>
      <mesh position={[0, 0.019, 0.05]} rotation-x={-Math.PI / 2} material={inlayMat}>
        <planeGeometry args={[4.6, 5.6]} />
      </mesh>
      {/* Fixed 12 lamp-to-lamp card slots hugging the curved foreground rim! */}
      {Array.from({ length: TABLE_SLOT_COUNT }, (_, idx) => {
        const tf = tableSlotTransform(idx)
        return (
          <CardSlotPad
            key={`slot-${idx}`}
            x={tf.position[0]}
            z={tf.position[2]}
            rotZ={tf.rotation[2]}
            scale={tf.scale}
            fill={theme.slotFill}
            rim={theme.slotRim}
          />
        )
      })}
      {/* Exactly 2 ornate flanking arena lights (1 left, 1 right) framing the 12 card slots! */}
      {[-1, 1].map((side) =>
        bossId === 'warden' || bossId === 'ember' || bossId === 'wasp' ? (
          <group key={side}>
            <BrazierLamp x={side * 3.12} z={-0.78} reducedMotion={reducedMotion} />
          </group>
        ) : (
          <group key={side}>
            <CrystalLamp x={side * 3.12} z={-0.78} reducedMotion={reducedMotion} />
          </group>
        ),
      )}
    </group>
  )

  return (
    <group>
      {usePixelPass ? (
        <>
          {createPortal(
            <>
              <ambientLight intensity={1.1} color="#d6d0e8" />
              <directionalLight position={[-4, 10, 6]} intensity={1.85} color="#fff6eb" />
              {tableMeshes}
            </>,
            offscreenScene,
          )}
          <mesh geometry={blitGeo} material={blitMat} renderOrder={1} frustumCulled={false} />
        </>
      ) : (
        tableMeshes
      )}
      {/* Dedicated Shadow Catcher disc flush over felt + inlay so heroes & bosses cast crisp directional shadows! */}
      <mesh position-y={0.023} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]} receiveShadow renderOrder={sea ? 2 : 6}>
        <circleGeometry args={[sea ? 4.3 : 4.15, tableSegments]} />
        <shadowMaterial transparent opacity={0.46} depthWrite={false} />
      </mesh>
    </group>
  )
}
