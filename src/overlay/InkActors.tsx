import { createPortal, useFrame, useLoader } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  BufferGeometry,
  Color,
  FileLoader,
  Float32BufferAttribute,
  GLSL3,
  Group,
  HalfFloatType,
  NearestFilter,
  NoBlending,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from 'three'
import type { BossKind, Draft } from '../cards/card'
import { BOSS_POS, BOSS_YAW } from './formation'
import poses from '../../public/cards/actors/poses.json'
import manifest from '../../public/cards/actors/parts.json'

export type TrialKind =
  | 'damage'
  | 'destroy'
  | 'fireball'
  | 'burn'
  | 'boss_slam'
  | 'boss_sweep'
  | 'frost_breath'
  | 'ultimate'
  | 'gear'
  | 'shatter'
  | 'reset'
  | 'boss'
  | 'raid5'
export type Trial = { kind: TrialKind; at: number; seed: number }

export type ActorSlot = {
  id: string
  draft: Draft
  position: [number, number, number]
  yaw: number
  scale: number
  fallen?: boolean
  frozen?: boolean
  charging?: boolean
  spin?: boolean
  attackAt?: number
  hurtAt?: number
  ultAt?: number
  cheerAt?: number
}

const splatVertex = /* glsl */ `
attribute vec3 ink;
attribute float partId;
attribute float radius;
attribute float emissive;
uniform float heightPx;
uniform float shatter;
uniform float recoil;
uniform float frozen;
uniform float livePulse;
uniform vec3 liveCol;
varying vec3 vTint;
varying float vOpacity;
varying float vPartId;
varying float vNdcDepth;
varying float vViewDepth;
varying float vEmissive;

float hash(vec3 p) {
  return fract(sin(dot(p, vec3(73.23, 31.72, 91.14))) * 4375.13);
}

void main() {
  vec3 p = position;
  vec3 chunk = floor(p * 4.5);
  vec3 direction = vec3(hash(chunk) - 0.5, 0.45 + hash(chunk + 2.0), hash(chunk + 8.0) - 0.5);
  p += direction * shatter * 2.8;
  p.y -= shatter * shatter * 2.4;
  p.z -= recoil * 0.14;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float scale = length(modelMatrix[0].xyz);
  gl_PointSize = clamp(radius * heightPx * projectionMatrix[1][1] * scale * 2.05, 2.1, 16.0);
  vec3 base = ink;
  if (emissive < 0.5) {
    // Gentle non-flickering arena ambient rim tint
    float rim = smoothstep(0.1, 1.8, p.y);
    base += liveCol * livePulse * (0.04 + 0.06 * rim);
  }
  base = mix(base, vec3(1.0, 0.55, 0.25), recoil * 0.85);
  base = mix(base, vec3(0.58, 0.90, 1.0), frozen * 0.62);
  vTint = base;
  vOpacity = 1.0 - smoothstep(0.72, 1.55, shatter);
  vPartId = partId / 255.0;
  vNdcDepth = (gl_Position.z / gl_Position.w) * 0.5 + 0.5;
  vViewDepth = -mv.z;
  vEmissive = max(emissive, frozen * 0.35);
}
`

const splatFragment = /* glsl */ `
uniform float uIdPass;
varying vec3 vTint;
varying float vOpacity;
varying float vPartId;
varying float vNdcDepth;
varying float vViewDepth;
varying float vEmissive;

float bayer4(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int idx = x + y * 4;
  if (idx == 0) return 0.0625;
  if (idx == 1) return 0.5625;
  if (idx == 2) return 0.1875;
  if (idx == 3) return 0.6875;
  if (idx == 4) return 0.8125;
  if (idx == 5) return 0.3125;
  if (idx == 6) return 0.9375;
  if (idx == 7) return 0.4375;
  if (idx == 8) return 0.25;
  if (idx == 9) return 0.75;
  if (idx == 10) return 0.125;
  if (idx == 11) return 0.625;
  if (idx == 12) return 1.0;
  if (idx == 13) return 0.5;
  if (idx == 14) return 0.875;
  return 0.375;
}

void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  if (dot(q, q) > 1.0) discard;
  if (vOpacity < bayer4(gl_FragCoord.xy)) discard;
  if (uIdPass > 0.5) {
    gl_FragColor = vec4(vPartId, vNdcDepth, vEmissive, vViewDepth);
  } else {
    gl_FragColor = vec4(vTint, 1.0);
  }
}
`

const pixelCompositeVertex = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const pixelCompositeFragment = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tId;
uniform vec2 uRes;
in vec2 vUv;
out vec4 fragColor;

float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int idx = x + y * 4;
  float m[16] = float[16](
    0.0, 8.0, 2.0, 10.0,
    12.0, 4.0, 14.0, 6.0,
    3.0, 11.0, 1.0, 9.0,
    15.0, 7.0, 13.0, 5.0
  );
  return m[idx] / 16.0;
}

void main() {
  vec2 px = floor(vUv * uRes);
  vec2 uv = (px + 0.5) / uRes;
  vec4 col = texture(tColor, uv);
  if (col.a < 0.1) discard;

  vec4 id = texture(tId, uv);
  float myPart = id.r;
  float myDepth = id.a;
  float myEm = id.b;

  float outerEdge = 0.0;
  float innerCrease = 0.0;
  vec2 texel = 1.0 / uRes;
  vec2 dirs[4] = vec2[4](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
  for (int i = 0; i < 4; i++) {
    vec2 nuv = uv + dirs[i] * texel;
    vec4 nc = texture(tColor, nuv);
    if (nc.a < 0.1) {
      outerEdge = 1.0;
    } else {
      vec4 nid = texture(tId, nuv);
      if (nid.a - myDepth > 0.24) {
        innerCrease = 1.0;
      } else if (abs(nid.r - myPart) > 0.003 && myDepth < nid.a + 0.03) {
        innerCrease = max(innerCrease, 0.75);
      }
    }
  }

  vec3 c = col.rgb;
  if (myEm < 0.5) {
    // 4x4 ordered dither + smooth dark-fantasy pixel ramp quantization
    c = clamp(c + (bayer(px) - 0.5) * 0.042, 0.0, 1.0);
    c = floor(c * 18.0 + 0.5) / 18.0;
    vec3 ink = vec3(0.02, 0.02, 0.048);
    float lineStrength = max(outerEdge * 0.82, innerCrease * 0.42);
    c = mix(c, ink, lineStrength);
  } else {
    c *= 1.48;
  }

  fragColor = vec4(c, 1.0);
  gl_FragDepth = clamp(id.g, 0.001, 0.999);
}
`

type Part = keyof typeof manifest

function Splat({
  part,
  data,
  idPass,
  pixelRows,
  shatter,
  strike,
  frozen,
  liveColor = '#4bf7c8',
}: {
  part: Part
  data: ArrayBuffer
  idPass: { value: number }
  pixelRows: number
  shatter?: RefObject<number>
  strike?: RefObject<number>
  frozen?: RefObject<number>
  liveColor?: string
}) {
  const mesh = useMemo(() => {
    const [offset, count] = manifest[part]
    const view = new DataView(data, offset, count * 16)
    const points: number[] = []
    const colors: number[] = []
    const partIds: number[] = []
    const radii: number[] = []
    const emissives: number[] = []
    const color = new Color()
    for (let i = 0; i < count; i++) {
      const n = i * 16
      points.push(view.getInt16(n, true) / 4096, view.getInt16(n + 2, true) / 4096, view.getInt16(n + 4, true) / 4096)
      color.setRGB(view.getUint8(n + 6) / 255, view.getUint8(n + 7) / 255, view.getUint8(n + 8) / 255, 'srgb')
      colors.push(color.r, color.g, color.b)
      partIds.push(view.getUint8(n + 9))
      radii.push(view.getUint16(n + 10, true) / 16384)
      emissives.push(view.getUint8(n + 12) > 0 ? 1 : 0)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
    geometry.setAttribute('ink', new Float32BufferAttribute(colors, 3))
    geometry.setAttribute('partId', new Float32BufferAttribute(partIds, 1))
    geometry.setAttribute('radius', new Float32BufferAttribute(radii, 1))
    geometry.setAttribute('emissive', new Float32BufferAttribute(emissives, 1))
    return geometry
  }, [part, data])

  const shader = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: splatVertex,
        fragmentShader: splatFragment,
        transparent: false,
        blending: NoBlending,
        depthTest: true,
        depthWrite: true,
        uniforms: {
          heightPx: { value: pixelRows },
          shatter: { value: 0 },
          recoil: { value: 0 },
          frozen: { value: 0 },
          livePulse: { value: 0.45 },
          liveCol: { value: new Color(liveColor) },
          uIdPass: idPass,
        },
      }),
    [idPass, pixelRows, liveColor],
  )

  useEffect(() => () => mesh.dispose(), [mesh])
  useEffect(() => () => shader.dispose(), [shader])

  useFrame(({ clock }) => {
    shader.uniforms.heightPx.value = pixelRows
    shader.uniforms.shatter.value = shatter?.current ?? 0
    shader.uniforms.recoil.value = strike?.current ?? 0
    shader.uniforms.frozen.value = frozen?.current ?? 0
    shader.uniforms.livePulse.value = 0.18 + 0.04 * Math.sin(clock.elapsedTime * 1.6)
  })

  return <points geometry={mesh} material={shader} frustumCulled={false} />
}

// SyntaxSplat RENDERER_FEATURES.md GPU-driven ambient particles (rising soul embers / frost dust / cavern motes)
const particleVertex = /* glsl */ `
attribute vec3 seed;
attribute vec3 ink;
uniform float uTime;
uniform float heightPx;
varying vec3 vCol;
varying float vAlpha;
void main() {
  float life = 2.6 + seed.x * 2.2;
  float age = mod(uTime + seed.y * life, life);
  float u = age / life;
  vec3 p = position;
  p.y += u * (1.25 + seed.z * 0.9);
  p.x += sin(uTime * 1.4 + seed.y * 12.0) * 0.16;
  p.z += cos(uTime * 1.2 + seed.x * 11.0) * 0.14;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((1.0 - u * 0.65) * 0.024 * heightPx * projectionMatrix[1][1] * 2.1, 1.5, 5.0);
  vCol = ink;
  vAlpha = sin(u * 3.14159);
}
`
const particleFragment = /* glsl */ `
uniform float uIdPass;
varying vec3 vCol;
varying float vAlpha;
void main() {
  if (vAlpha < 0.25) discard;
  if (uIdPass > 0.5) {
    gl_FragColor = vec4(0.0, gl_FragCoord.z, 1.0, 99.0);
  } else {
    gl_FragColor = vec4(vCol, 1.0);
  }
}
`

function AmbientParticles({
  bossId,
  idPass,
  pixelRows,
  reducedMotion,
}: {
  bossId: BossKind
  idPass: { value: number }
  pixelRows: number
  reducedMotion: boolean
}) {
  const geo = useMemo(() => {
    const count = 56
    const pos: number[] = []
    const seeds: number[] = []
    const cols: number[] = []
    const cA = new Color(bossId === 'warden' ? '#4bf7c8' : '#7cd8ff')
    const cB = new Color(bossId === 'warden' ? '#ffae42' : '#ff4c98')
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996) % (Math.PI * 2)
      const r = 0.5 + ((i * 19) % 100) / 100 * 2.3
      pos.push(BOSS_POS[0] + Math.cos(a) * r, 0.18 + ((i * 7) % 10) * 0.12, BOSS_POS[2] + Math.sin(a) * r * 0.85)
      seeds.push(((i * 37) % 100) / 100, ((i * 61) % 100) / 100, ((i * 83) % 100) / 100)
      const c = i % 3 === 0 ? cB : cA
      cols.push(c.r, c.g, c.b)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setAttribute('seed', new Float32BufferAttribute(seeds, 3))
    g.setAttribute('ink', new Float32BufferAttribute(cols, 3))
    return g
  }, [bossId])

  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: particleVertex,
        fragmentShader: particleFragment,
        transparent: false,
        blending: NoBlending,
        depthTest: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          heightPx: { value: pixelRows },
          uIdPass: idPass,
        },
      }),
    [idPass, pixelRows],
  )

  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ clock }) => {
    mat.uniforms.heightPx.value = pixelRows
    if (!reducedMotion) mat.uniforms.uTime.value = clock.elapsedTime
  })

  return <points geometry={geo} material={mat} frustumCulled={false} />
}

function pose(kind: keyof typeof poses, phase: number) {
  const frames = poses[kind]
  const next = frames.findIndex((f) => f.at >= phase)
  const b = frames[next < 0 ? frames.length - 1 : next]
  const a = frames[Math.max(0, next < 0 ? frames.length - 1 : next - 1)]
  const t = b.at === a.at ? 0 : (phase - a.at) / (b.at - a.at)
  const mix = (x: number, y: number) => x + (y - x) * t
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), r: mix(a.r, b.r), sx: mix(a.sx, b.sx), sy: mix(a.sy, b.sy) }
}

const sockets = {
  head: [0, 1.72, 0],
  back: [0, 1.20, -0.13],
  body: [0, 1.12, 0],
  tail: [0, 0.84, -0.13],
  hand: [0.35, 1.02, 0.18],
  eyes: [0, 1.54, 0.13],
} as const

function PlayerSplatActor({
  slot,
  index,
  data,
  idPass,
  pixelRows,
  reducedMotion,
}: {
  slot: ActorSlot
  index: number
  data: ArrayBuffer
  idPass: { value: number }
  pixelRows: number
  reducedMotion: boolean
}) {
  const root = useRef<Group>(null)
  const back = useRef<Group>(null)
  const hand = useRef<Group>(null)
  const hurtRef = useRef(0)
  const shatterRef = useRef(0)
  const frozenRef = useRef(0)

  useFrame(({ clock }) => {
    if (!root.current || !back.current || !hand.current) return
    const t = clock.elapsedTime + index * 1.17
    const now = performance.now()
    const attackAge = slot.attackAt ? (now - slot.attackAt) / 1000 : 99
    const ultAge = slot.ultAt ? (now - slot.ultAt) / 1000 : 99
    const hurtAge = slot.hurtAt ? (now - slot.hurtAt) / 1000 : 99
    const cheerAge = slot.cheerAt ? (now - slot.cheerAt) / 1000 : 99

    const casting = attackAge >= 0 && attackAge < 1.1 ? Math.sin((attackAge / 1.1) * Math.PI) : 0
    const cheering = (ultAge >= 0 && ultAge < 1.8) || (cheerAge >= 0 && cheerAge < 2.4)
    const keyed = pose(
      cheering ? 'victory' : 'attack',
      cheering ? Math.min(ultAge, cheerAge) % 1 : attackAge >= 0 && attackAge < 1.1 ? Math.min(1, attackAge / 0.95) : 0,
    )

    const [bx, by, bz] = slot.position
    const s = slot.scale
    if (slot.frozen) {
      // Frozen solid: rigid pose + icy shader tint
      root.current.scale.setScalar(s)
      root.current.position.set(bx, by, bz)
      root.current.rotation.set(0, slot.yaw, 0)
      hand.current.rotation.x = -0.25
    } else if (!reducedMotion) {
      const chargeRaise = slot.charging ? 0.85 + Math.sin(t * 14) * 0.08 : 0
      root.current.scale.set(s * keyed.sx, s * keyed.sy, s * keyed.sx)
      root.current.position.set(
        bx + (hurtAge < 0.45 ? Math.sin(hurtAge * 42) * 0.05 : 0),
        by + 0.014 * Math.sin(t * 2.1) - keyed.y * 0.004 + (slot.charging ? 0.03 : 0),
        bz - keyed.x * 0.007,
      )
      root.current.rotation.set(
        0,
        slot.spin ? slot.yaw + Math.sin(t * 0.7) * 0.55 : slot.yaw,
        0.014 * Math.sin(t * 1.6) + (keyed.r * Math.PI) / 180,
      )
      hand.current.rotation.x = -0.32 - casting * 0.95 - (cheering ? 0.55 : 0) - chargeRaise
      back.current.rotation.z = 0.04 * Math.sin(t * 2.3)
    } else {
      root.current.scale.setScalar(s)
      root.current.position.set(bx, by, bz)
      root.current.rotation.set(0, slot.yaw, 0)
    }

    hurtRef.current = hurtAge >= 0 && hurtAge < 0.45 ? Math.exp(-hurtAge * 7.5) : 0
    shatterRef.current = slot.fallen ? 1.0 : 0
    frozenRef.current = slot.frozen ? 1.0 : 0
  })

  function part(id: string | null) {
    return id && id in manifest ? (
      <Splat part={id as Part} data={data} idPass={idPass} pixelRows={pixelRows} shatter={shatterRef} strike={hurtRef} frozen={frozenRef} />
    ) : null
  }

  return (
    <group ref={root} position={slot.position} rotation-y={slot.yaw} scale={slot.scale}>
      <Splat part="hero" data={data} idPass={idPass} pixelRows={pixelRows} shatter={shatterRef} strike={hurtRef} frozen={frozenRef} />
      <group position={sockets.head}>{part(slot.draft.parts.ears)}</group>
      <group ref={back} position={sockets.back}>{part(slot.draft.parts.wings)}</group>
      <group position={sockets.body}>{part(slot.draft.parts.clothing)}</group>
      <group position={sockets.tail}>{part(slot.draft.parts.tail)}</group>
      <group position={sockets.eyes}>{slot.draft.parts.glasses && part('glasses')}</group>
      <group ref={hand} position={sockets.hand}>{part(slot.draft.weapon)}</group>
    </group>
  )
}

function SplatStage({
  actors,
  bossId,
  bossHealth,
  bossHitAt,
  bossAttackAt,
  bossSlamArm = 'left',
  bossSweepAt = -Infinity,
  bossBreathAt = -Infinity,
  bossShatterAt,
  showBoss,
  reducedMotion,
  idPass,
  pixelRows,
}: {
  actors: ActorSlot[]
  bossId: BossKind
  bossHealth: number
  bossHitAt: number
  bossAttackAt: number
  bossSlamArm?: 'left' | 'right' | 'both'
  bossSweepAt?: number
  bossBreathAt?: number
  bossShatterAt: number
  showBoss: boolean
  reducedMotion: boolean
  idPass: { value: number }
  pixelRows: number
}) {
  const data = useLoader(FileLoader, '/cards/actors/raid.splatbin', (l) => l.setResponseType('arraybuffer')) as ArrayBuffer
  const boss = useRef<Group>(null)
  const armL = useRef<Group>(null)
  const armR = useRef<Group>(null)
  const jaw = useRef<Group>(null)
  const crumble = useRef(0)
  const recoil = useRef(0)

  useFrame(({ clock }) => {
    if (!boss.current || !showBoss) return
    const t = clock.elapsedTime
    const now = performance.now()
    const hitAge = (now - bossHitAt) / 1000
    const atkAge = (now - bossAttackAt) / 1000
    const sweepAge = (now - bossSweepAt) / 1000
    const breathAge = (now - bossBreathAt) / 1000
    const shatterAge = (now - bossShatterAt) / 1000

    const testShatter = shatterAge >= 0 && shatterAge < 3.0
    crumble.current = testShatter ? Math.min(1.6, shatterAge) : bossHealth <= 0 ? Math.min(1.6, Math.max(0, hitAge - 0.15)) : 0
    recoil.current = hitAge >= 0 && hitAge < 0.48 ? Math.exp(-hitAge * 7.2) : 0

    // Attack 1: Articulated Left/Dual Hand Slam (0..0.46s raise high -> 0.46..0.64s SMASH -> 0.64..1.25s recover)
    let slamPitch = 0
    let bodyPitch = 0
    let lunge = 0
    if (!reducedMotion && atkAge >= 0 && atkAge < 1.25) {
      if (atkAge < 0.46) {
        const u = atkAge / 0.46
        const ease = 1 - (1 - u) ** 2
        slamPitch = -1.32 * ease
        bodyPitch = -0.10 * ease
      } else if (atkAge < 0.64) {
        const u = (atkAge - 0.46) / 0.18
        slamPitch = -1.32 + 1.68 * (u * u)
        bodyPitch = -0.10 + 0.24 * u
        lunge = 0.24 * u
      } else {
        const u = (atkAge - 0.64) / 0.61
        const ease = 1 - (1 - u) ** 2
        slamPitch = 0.36 * (1 - ease)
        bodyPitch = 0.14 * (1 - ease)
        lunge = 0.24 * (1 - ease)
      }
    }

    // Attack 2: Articulated Right-Hand Horizontal Arena-Wide Claw Sweep (0..0.40s coil wide -> 0.40..0.72s SWEEP -> 0.72..1.35s recover)
    let sweepYawR = 0
    let sweepPitchR = 0
    let sweepRollR = 0
    let bodyYawTwist = 0
    if (!reducedMotion && sweepAge >= 0 && sweepAge < 1.35) {
      if (sweepAge < 0.40) {
        const u = sweepAge / 0.40
        const ease = 1 - (1 - u) ** 2
        sweepYawR = -1.10 * ease
        sweepPitchR = -0.58 * ease
        sweepRollR = 0.36 * ease
        bodyYawTwist = -0.18 * ease
      } else if (sweepAge < 0.72) {
        const u = (sweepAge - 0.40) / 0.32
        const ease = u * u * (3 - 2 * u)
        sweepYawR = -1.10 + 2.38 * ease
        sweepPitchR = -0.58 + 0.80 * ease
        sweepRollR = 0.36 - 0.56 * ease
        bodyYawTwist = -0.18 + 0.44 * ease
        lunge = Math.max(lunge, 0.22 * Math.sin(u * Math.PI))
      } else {
        const u = (sweepAge - 0.72) / 0.63
        const ease = 1 - (1 - u) ** 2
        sweepYawR = 1.28 * (1 - ease)
        sweepPitchR = 0.22 * (1 - ease)
        sweepRollR = -0.20 * (1 - ease)
        bodyYawTwist = 0.26 * (1 - ease)
      }
    }

    // Attack 3: Articulated Jaw-Open Frost Breath (0..0.38s inhale -> 0.38..1.55s blast -> 1.55..1.95s close)
    let jawOpen = reducedMotion ? 0 : 0.04 + Math.sin(t * 1.8) * 0.025
    let breathTilt = 0
    if (!reducedMotion && breathAge >= 0 && breathAge < 1.95) {
      if (breathAge < 0.38) {
        const u = breathAge / 0.38
        jawOpen = 0.56 * u
        breathTilt = -0.15 * u
      } else if (breathAge < 1.55) {
        jawOpen = 0.58 + Math.sin(breathAge * 26) * 0.05
        breathTilt = 0.08
      } else {
        const u = (breathAge - 1.55) / 0.40
        jawOpen = 0.58 * (1 - u)
        breathTilt = 0.08 * (1 - u)
      }
    }

    // ONLY the living boss body moves — the graveyard/cavern arena stays 100% anchored and still!
    boss.current.position.set(
      BOSS_POS[0],
      BOSS_POS[1] + (reducedMotion ? 0 : Math.sin(t * 1.35) * 0.014),
      BOSS_POS[2] + lunge,
    )
    boss.current.rotation.set(
      reducedMotion ? 0 : -recoil.current * 0.11 + bodyPitch + breathTilt,
      BOSS_YAW + bodyYawTwist,
      reducedMotion ? 0 : Math.sin(t * 1.0) * 0.010,
    )

    if (armL.current && armR.current) {
      const idleL = reducedMotion ? 0 : Math.sin(t * 1.4) * 0.03
      const idleR = reducedMotion ? 0 : Math.sin(t * 1.4 + 0.9) * 0.03
      const useL = bossSlamArm === 'left' || bossSlamArm === 'both'
      const useR = bossSlamArm === 'right' || bossSlamArm === 'both'
      const braceBreath = breathAge >= 0 && breathAge < 1.85 ? -0.22 : 0
      armL.current.rotation.set(idleL + (useL ? slamPitch : 0) + braceBreath, 0, useL && slamPitch < 0 ? -0.22 * (-slamPitch / 1.32) : 0)
      armR.current.rotation.set(
        idleR + (useR ? slamPitch : 0) + sweepPitchR + braceBreath,
        sweepYawR,
        (useR && slamPitch < 0 ? 0.22 * (-slamPitch / 1.32) : 0) + sweepRollR,
      )
    }
    if (jaw.current) {
      jaw.current.rotation.set(jawOpen, 0, 0)
    }
  })

  const bossGlow = bossId === 'warden' ? '#4bf7c8' : '#ff4c98'
  const bossScale = bossId === 'spider' ? 0.96 : 1.0

  return (
    <>
      {actors.map((slot, index) => (
        <PlayerSplatActor
          key={slot.id}
          slot={slot}
          index={index}
          data={data}
          idPass={idPass}
          pixelRows={pixelRows}
          reducedMotion={reducedMotion}
        />
      ))}
      {showBoss && (
        <>
          {/* Stationary boss arena backdrop (graveyard plinth/arches/braziers OR spider cavern/cobweb) — NEVER sways! */}
          <group position={BOSS_POS} rotation-y={BOSS_YAW} scale={bossScale}>
            <Splat part={bossId === 'spider' ? 'spider_arena' : 'warden_arena'} data={data} idPass={idPass} pixelRows={pixelRows} liveColor={bossGlow} />
          </group>
          {/* Animated Skeleton Dragon / Spider Boss body + articulated arms & jaw */}
          <group ref={boss} position={BOSS_POS} rotation-y={BOSS_YAW} scale={bossScale}>
            <Splat part={bossId} data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
            {bossId === 'warden' && (
              <>
                <group ref={armL} position={[-0.52, 1.58, -0.44]}>
                  <Splat part="warden_arm_l" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                </group>
                <group ref={armR} position={[0.52, 1.58, -0.44]}>
                  <Splat part="warden_arm_r" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                </group>
                <group ref={jaw} position={[0, 1.66, 0.26]}>
                  <Splat part="warden_jaw" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                </group>
              </>
            )}
          </group>
          <AmbientParticles bossId={bossId} idPass={idPass} pixelRows={pixelRows} reducedMotion={reducedMotion} />
        </>
      )}
    </>
  )
}

export function InkActors({
  actors,
  bossId = 'warden',
  bossHealth = 100,
  bossHitAt = -Infinity,
  bossAttackAt = -Infinity,
  bossSlamArm = 'left',
  bossSweepAt = -Infinity,
  bossBreathAt = -Infinity,
  bossShatterAt = -Infinity,
  showBoss = true,
  pixelRows = 540,
  reducedMotion,
}: {
  actors: ActorSlot[]
  bossId?: BossKind
  bossHealth?: number
  bossHitAt?: number
  bossAttackAt?: number
  bossSlamArm?: 'left' | 'right' | 'both'
  bossSweepAt?: number
  bossBreathAt?: number
  bossShatterAt?: number
  showBoss?: boolean
  pixelRows?: number
  reducedMotion: boolean
}) {
  const offscreenScene = useMemo(() => new Scene(), [])
  const idPass = useMemo(() => ({ value: 0 }), [])
  const colorTarget = useMemo(
    () =>
      new WebGLRenderTarget(320, pixelRows, {
        type: HalfFloatType,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
        depthBuffer: true,
      }),
    [pixelRows],
  )
  const idTarget = useMemo(
    () =>
      new WebGLRenderTarget(320, pixelRows, {
        type: HalfFloatType,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
        depthBuffer: true,
      }),
    [pixelRows],
  )

  const compositeGeo = useMemo(() => new PlaneGeometry(2, 2), [])
  const compositeMat = useMemo(
    () =>
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: pixelCompositeVertex,
        fragmentShader: pixelCompositeFragment,
        transparent: false,
        depthTest: true,
        depthWrite: true,
        uniforms: {
          tColor: { value: colorTarget.texture },
          tId: { value: idTarget.texture },
          uRes: { value: new Vector2(320, pixelRows) },
        },
      }),
    [colorTarget, idTarget, pixelRows],
  )

  useEffect(() => {
    return () => {
      colorTarget.dispose()
      idTarget.dispose()
      compositeGeo.dispose()
      compositeMat.dispose()
    }
  }, [colorTarget, idTarget, compositeGeo, compositeMat])

  const prevClear = useMemo(() => new Color(), [])

  useFrame(({ gl, camera, size }) => {
    const aspect = Math.max(0.25, size.width / Math.max(1, size.height))
    const cols = Math.max(64, Math.round(pixelRows * aspect))
    if (colorTarget.width !== cols || colorTarget.height !== pixelRows) {
      colorTarget.setSize(cols, pixelRows)
      idTarget.setSize(cols, pixelRows)
      compositeMat.uniforms.uRes.value.set(cols, pixelRows)
    }

    const prevTarget = gl.getRenderTarget()
    gl.getClearColor(prevClear)
    const prevAlpha = gl.getClearAlpha()
    const prevAutoClear = gl.autoClear

    gl.autoClear = true
    gl.setClearColor(0x000000, 0)

    idPass.value = 0
    gl.setRenderTarget(colorTarget)
    gl.clear(true, true, false)
    gl.render(offscreenScene, camera)

    idPass.value = 1
    gl.setRenderTarget(idTarget)
    gl.clear(true, true, false)
    gl.render(offscreenScene, camera)

    gl.setRenderTarget(prevTarget)
    gl.setClearColor(prevClear, prevAlpha)
    gl.autoClear = prevAutoClear
  }, 0)

  return (
    <>
      {createPortal(
        <SplatStage
          actors={actors}
          bossId={bossId}
          bossHealth={bossHealth}
          bossHitAt={bossHitAt}
          bossAttackAt={bossAttackAt}
          bossSlamArm={bossSlamArm}
          bossSweepAt={bossSweepAt}
          bossBreathAt={bossBreathAt}
          bossShatterAt={bossShatterAt}
          showBoss={showBoss}
          reducedMotion={reducedMotion}
          idPass={idPass}
          pixelRows={pixelRows}
        />,
        offscreenScene,
      )}
      <mesh geometry={compositeGeo} material={compositeMat} renderOrder={5} frustumCulled={false} />
    </>
  )
}
