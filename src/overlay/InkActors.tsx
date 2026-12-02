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

export type TrialKind = 'damage' | 'destroy' | 'fireball' | 'burn' | 'ultimate' | 'gear' | 'shatter' | 'reset' | 'boss' | 'raid5'
export type Trial = { kind: TrialKind; at: number; seed: number }

export type ActorSlot = {
  id: string
  draft: Draft
  position: [number, number, number]
  yaw: number
  scale: number
  fallen?: boolean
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
  gl_PointSize = clamp(radius * heightPx * projectionMatrix[1][1] * scale * 2.15, 2.0, 18.0);
  vTint = mix(ink, vec3(1.0, 0.55, 0.25), recoil * 0.85);
  vOpacity = 1.0 - smoothstep(0.72, 1.55, shatter);
  vPartId = partId / 255.0;
  vNdcDepth = (gl_Position.z / gl_Position.w) * 0.5 + 0.5;
  vViewDepth = -mv.z;
  vEmissive = emissive;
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
}: {
  part: Part
  data: ArrayBuffer
  idPass: { value: number }
  pixelRows: number
  shatter?: RefObject<number>
  strike?: RefObject<number>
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
          uIdPass: idPass,
        },
      }),
    [idPass, pixelRows],
  )

  useEffect(() => () => mesh.dispose(), [mesh])
  useEffect(() => () => shader.dispose(), [shader])

  useFrame(() => {
    shader.uniforms.heightPx.value = pixelRows
    shader.uniforms.shatter.value = shatter?.current ?? 0
    shader.uniforms.recoil.value = strike?.current ?? 0
  })

  return <points geometry={mesh} material={shader} frustumCulled={false} />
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
  back: [0, 1.22, -0.14],
  body: [0, 1.12, 0],
  tail: [0, 0.82, -0.14],
  hand: [0.39, 1.07, 0.19],
  eyes: [0, 1.57, 0.15],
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
    if (!reducedMotion) {
      root.current.scale.set(s * keyed.sx, s * keyed.sy, s * keyed.sx)
      root.current.position.set(
        bx + (hurtAge < 0.45 ? Math.sin(hurtAge * 42) * 0.05 : 0),
        by + 0.014 * Math.sin(t * 2.1) - keyed.y * 0.004,
        bz - keyed.x * 0.007,
      )
      root.current.rotation.set(
        0,
        slot.spin ? slot.yaw + Math.sin(t * 0.7) * 0.55 : slot.yaw,
        0.014 * Math.sin(t * 1.6) + (keyed.r * Math.PI) / 180,
      )
      hand.current.rotation.x = -0.32 - casting * 0.95 - (cheering ? 0.55 : 0)
      back.current.rotation.z = 0.04 * Math.sin(t * 2.3)
    } else {
      root.current.scale.setScalar(s)
      root.current.position.set(bx, by, bz)
      root.current.rotation.set(0, slot.yaw, 0)
    }

    hurtRef.current = hurtAge >= 0 && hurtAge < 0.45 ? Math.exp(-hurtAge * 7.5) : 0
    shatterRef.current = slot.fallen ? 1.0 : 0
  })

  function part(id: string | null) {
    return id && id in manifest ? (
      <Splat part={id as Part} data={data} idPass={idPass} pixelRows={pixelRows} shatter={shatterRef} strike={hurtRef} />
    ) : null
  }

  return (
    <group ref={root} position={slot.position} rotation-y={slot.yaw} scale={slot.scale}>
      <Splat part="hero" data={data} idPass={idPass} pixelRows={pixelRows} shatter={shatterRef} strike={hurtRef} />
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
  bossShatterAt: number
  showBoss: boolean
  reducedMotion: boolean
  idPass: { value: number }
  pixelRows: number
}) {
  const data = useLoader(FileLoader, '/cards/actors/raid.splatbin', (l) => l.setResponseType('arraybuffer')) as ArrayBuffer
  const boss = useRef<Group>(null)
  const crumble = useRef(0)
  const recoil = useRef(0)

  useFrame(({ clock }) => {
    if (!boss.current || !showBoss) return
    const t = clock.elapsedTime
    const now = performance.now()
    const hitAge = (now - bossHitAt) / 1000
    const atkAge = (now - bossAttackAt) / 1000
    const shatterAge = (now - bossShatterAt) / 1000

    const testShatter = shatterAge >= 0 && shatterAge < 3.0
    crumble.current = testShatter ? Math.min(1.6, shatterAge) : bossHealth <= 0 ? Math.min(1.6, Math.max(0, hitAge - 0.15)) : 0
    recoil.current = hitAge >= 0 && hitAge < 0.48 ? Math.exp(-hitAge * 7.2) : 0

    const lunge = !reducedMotion && atkAge >= 0 && atkAge < 0.55 ? Math.sin((atkAge / 0.55) * Math.PI) * 0.28 : 0
    boss.current.position.set(
      BOSS_POS[0],
      BOSS_POS[1] + (reducedMotion ? 0 : Math.sin(t * 1.4) * 0.022),
      BOSS_POS[2] + lunge,
    )
    boss.current.rotation.set(
      reducedMotion ? 0 : -recoil.current * 0.11 + lunge * 0.20,
      BOSS_YAW,
      reducedMotion ? 0 : Math.sin(t * 1.05) * 0.015,
    )
  })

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
        <group ref={boss} position={BOSS_POS} rotation-y={BOSS_YAW} scale={bossId === 'spider' ? 1.04 : 1.12}>
          <Splat part={bossId} data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} />
        </group>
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
  bossShatterAt = -Infinity,
  showBoss = true,
  pixelRows = 360,
  reducedMotion,
}: {
  actors: ActorSlot[]
  bossId?: BossKind
  bossHealth?: number
  bossHitAt?: number
  bossAttackAt?: number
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
