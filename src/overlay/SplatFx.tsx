import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import type { Group } from 'three'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, NormalBlending, ShaderMaterial, Vector3 } from 'three'
import type { PatchFxSpec } from '../cards/skillEffects'
import { playerSocket } from './playerSockets'
import { playerFxEnabled, playerSpell } from './playerFx/catalog'
import { PlayerCasts } from './playerFx/PlayerCasts'
import { coveredBySpotlight } from './playerFx/actors'
import { getDevRenderSettings, SHAPE_INDEX } from './devRenderSettings'
import { SpiderAttackEffect, usesSpiderAttackEffect } from './scenes/SpiderAttackEffects'

type SplatFxMode = 'projectile' | 'beam' | 'slash' | 'ring' | 'pillar' | 'rain' | 'shield' | 'burst' | 'arrow' | 'punch'

const PALETTE_COLORS: Record<string, [string, string, string]> = {
  fire: ['#ff4510', '#ff9b26', '#fff2a6'],
  ice: ['#24a8ff', '#7ceeff', '#e6fdff'],
  water: ['#1682e8', '#4ee4ff', '#d4fbff'],
  lightning: ['#8c74ff', '#f5ff52', '#ffffff'],
  electric: ['#8c74ff', '#f5ff52', '#ffffff'],
  volt: ['#8c74ff', '#f5ff52', '#ffffff'],
  poison: ['#38a818', '#8af53b', '#e2ff9c'],
  shadow: ['#581ca8', '#c05cff', '#f6c8ff'],
  arcane: ['#7038e8', '#df70ff', '#fff0ff'],
  gold: ['#d88c18', '#ffcf48', '#fff7c8'],
  holy: ['#f5d268', '#fff4bd', '#ffffff'],
  heal: ['#1eb862', '#6ef7a6', '#e6ffef'],
  ink: ['#08070e', '#1e1b2a', '#d8d4e6'],
  own: ['#52e6ff', '#c8f9ff', '#ffffff'],
}

function resolvePalette(effect: string, palette?: string): [Color, Color, Color] {
  let key = palette && palette !== 'own' ? palette : 'own'
  if (key === 'own') {
    if (effect.includes('arrow')) key = 'ice'
    else if (effect.startsWith('ice/')) key = 'ice'
    else if (effect.startsWith('water/')) key = 'water'
    else if (effect.startsWith('fire/')) key = 'fire'
    else if (effect.startsWith('lightning/')) key = 'lightning'
    else if (effect.startsWith('shadow/') || effect.startsWith('arcane/')) key = 'arcane'
    else if (effect.startsWith('holy/')) key = 'gold'
    else if (effect.startsWith('nature/web')) key = 'ice'
    else if (effect.startsWith('nature/')) key = 'poison'
  }
  const triple = PALETTE_COLORS[key] ?? PALETTE_COLORS.arcane
  return [new Color(triple[0]), new Color(triple[1]), new Color(triple[2])]
}

function classifyMode(fx: PatchFxSpec): SplatFxMode {
  if (fx.beam && fx.from && fx.to) return 'beam'
  if (fx.from && fx.to && fx.effect.includes('arrow')) return 'arrow'
  if (fx.from && fx.to) return 'projectile'
  const id = fx.effect
  if (id.includes('punch')) return 'punch'
  if (id.includes('cleave') || id.includes('swipe') || id.includes('slash') || id.includes('scythe')) return 'slash'
  if (id.includes('web-rain') || id.includes('star-fall') || id.includes('meteor')) return 'rain'
  if (id.includes('shield') || id.includes('heal')) return 'shield'
  if (fx.groundPlane || id.includes('ring') || id.includes('nova') || id.includes('slam') || id.includes('snare')) return 'ring'
  if (id.includes('pillar') || id.includes('tornado') || id.includes('geyser') || id.includes('lightning-strike')) return 'pillar'
  return 'burst'
}

function modeId(mode: SplatFxMode): number {
  switch (mode) {
    case 'projectile': return 0
    case 'beam': return 1
    case 'slash': return 2
    case 'ring': return 3
    case 'pillar': return 4
    case 'rain': return 5
    case 'shield': return 6
    case 'arrow': return 8
    case 'punch': return 9
    default: return 7
  }
}

const splatFxVertex = /* glsl */ `
attribute vec3 aSeed;
attribute float aRadius;
uniform float uTime;
uniform float uDur;
uniform float uMode;
uniform float uScale;
uniform float uPixelHeight;
uniform vec3 uFrom;
uniform vec3 uTo;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColC;
varying vec3 vColor;
varying float vAlpha;
varying float vSquare;

void main() {
  float progress = clamp(uTime / max(0.15, uDur), 0.0, 1.0);
  float s0 = aSeed.x;
  float s1 = aSeed.y;
  float s2 = aSeed.z;
  float angle = s0 * 6.283185;
  float elev = (s1 - 0.5) * 3.14159;
  vec3 dir = vec3(cos(angle) * cos(elev), sin(elev), sin(angle) * cos(elev));

  vec3 pos = vec3(0.0);
  float alpha = 1.0;
  float sizeMul = 1.0;
  float hot = s2;

  if (uMode < 0.5) {
    // 0: Volumetric 3D Projectile + trailing splat ember wake!
    float lag = s2 * 0.24;
    float p = clamp(progress - lag, 0.0, 1.0);
    vec3 head = mix(uFrom, uTo, p);
    float arc = sin(p * 3.14159) * 0.36;
    float spread = (0.09 + s2 * 0.26) * uScale;
    pos = head + vec3(0.0, arc, 0.0) + dir * spread * (0.45 + 0.55 * sin(uTime * 11.0 + angle));
    alpha = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.88, 1.0, progress)) * (1.0 - s2 * 0.55);
    sizeMul = (1.15 - s2 * 0.65) * uScale;
    hot = 1.0 - s2;
  } else if (uMode < 1.5) {
    // 1: Volumetric 3D Cone Beam (Frost Breath / Dragon Stream) from mouth to hero!
    float streamT = fract(s2 + uTime * 1.45);
    vec3 axis = uTo - uFrom;
    float len = max(0.1, length(axis));
    vec3 fwd = axis / len;
    vec3 up = abs(fwd.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 right = normalize(cross(fwd, up));
    vec3 orthoUp = cross(right, fwd);
    float coneR = (0.06 + streamT * 0.52) * uScale * (0.35 + 0.65 * s1);
    float spin = angle + uTime * 4.5 + streamT * 5.0;
    pos = mix(uFrom, uTo, streamT) + (right * cos(spin) + orthoUp * sin(spin)) * coneR;
    alpha = smoothstep(0.0, 0.14, streamT) * (1.0 - smoothstep(0.82, 1.0, streamT)) * (1.0 - smoothstep(0.82, 1.0, progress));
    sizeMul = (0.75 + streamT * 0.75) * uScale;
    hot = 1.0 - streamT * 0.5;
  } else if (uMode < 2.5) {
    // 2: True 3D Sweeping Curved Crescent Claw/Blade Slash across heroes!
    float sweep = smoothstep(0.0, 0.65, progress);
    float arcSpan = 2.55;
    float a = -arcSpan * 0.5 + (s0 * 0.35 + sweep * 0.85) * arcSpan;
    float r = (0.85 + (s1 - 0.5) * 0.42) * uScale;
    float bandY = (s2 - 0.5) * 0.58 * uScale + sin(a * 1.6) * 0.18;
    // Slight 3-claw parallel grooves for visceral claw/cleave readability from any angle
    float clawLane = floor(s2 * 3.0) - 1.0;
    pos = vec3(sin(a) * r * 1.32, bandY + clawLane * 0.16, cos(a) * r * 0.58 - 0.35);
    alpha = smoothstep(0.0, 0.12, progress) * (1.0 - smoothstep(0.55, 1.0, progress));
    sizeMul = (1.15 - abs(s1 - 0.5)) * uScale;
    hot = 1.0 - abs(s1 - 0.5) * 1.6;
  } else if (uMode < 3.5) {
    // 3: Expanding 3D Shockwave Ring & Ground Slam Debris!
    float ringR = (0.22 + pow(progress, 0.62) * 1.65) * uScale * (0.82 + s1 * 0.36);
    float lift = sin(progress * 3.14159) * (0.14 + s2 * 0.48) * uScale;
    pos = vec3(cos(angle) * ringR, lift, sin(angle) * ringR);
    alpha = smoothstep(0.0, 0.08, progress) * (1.0 - smoothstep(0.62, 1.0, progress));
    sizeMul = (1.05 - progress * 0.4) * uScale;
    hot = 1.0 - progress * 0.55;
  } else if (uMode < 4.5) {
    // 4: Tall 3D Spiraling Pillar / Geyser / Flame Tornado!
    float h = fract(s1 + uTime * 1.35) * 2.25 * uScale;
    float r = (0.18 + (h / max(0.2, 2.25 * uScale)) * 0.48) * uScale * (0.45 + 0.55 * s2);
    float spin = angle + uTime * 6.0 + h * 3.2;
    pos = vec3(cos(spin) * r, h, sin(spin) * r);
    alpha = smoothstep(0.0, 0.12, progress) * (1.0 - smoothstep(0.72, 1.0, progress));
    sizeMul = (1.1 - s2 * 0.4) * uScale;
    hot = 1.0 - h / max(0.3, 2.4 * uScale);
  } else if (uMode < 5.5) {
    // 5: Sky-Falling 3D Rain / Meteor / Star-Fall / Web-Rain!
    float fall = fract(s2 + progress * 1.55);
    float rx = cos(angle) * (0.25 + s1 * 1.25) * uScale;
    float rz = sin(angle) * (0.25 + s1 * 1.15) * uScale;
    float y = (1.0 - fall) * 2.65 * uScale;
    pos = vec3(rx, y, rz);
    alpha = smoothstep(0.0, 0.12, fall) * (1.0 - smoothstep(0.78, 1.0, progress));
    sizeMul = (0.9 + (1.0 - fall) * 0.4) * uScale;
    hot = 1.0 - fall * 0.4;
  } else if (uMode < 6.5) {
    // 6: Rising 3D Protective Shield Dome / Healing Helix!
    float spin = angle + uTime * 3.6;
    float r = (0.58 + sin(progress * 3.14159) * 0.22) * uScale;
    float y = (0.12 + fract(s1 + uTime * 0.55) * 1.28) * uScale;
    pos = vec3(cos(spin) * r, y, sin(spin) * r);
    alpha = smoothstep(0.0, 0.15, progress) * (1.0 - smoothstep(0.72, 1.0, progress));
    sizeMul = 0.92 * uScale;
    hot = s2;
  } else if (uMode > 8.5) {
    // 9: Crisp Black Kinetic Impact Lines (Peruslyönti — radiating dark comic/ink impact strokes!)
    float rayIdx = floor(s0 * 7.0);
    float rayAng = (rayIdx / 7.0) * 6.283185 + (s1 - 0.5) * 0.20;
    float rayLen = (0.14 + s2 * 0.88 * smoothstep(0.0, 0.34, progress)) * uScale;
    float zOff = (s1 - 0.5) * 0.14;
    pos = vec3(cos(rayAng) * rayLen, sin(rayAng) * rayLen, zOff);
    alpha = smoothstep(0.0, 0.08, progress) * (1.0 - smoothstep(0.45, 0.96, progress));
    sizeMul = (0.76 - s2 * 0.34) * uScale;
    hot = s2 * 0.24;
  } else if (uMode > 7.5) {
    // 8: Crisp 3D Energy Arrow Volley (sleek shaft + glowing arrowhead + twin wind streak, NEVER a fireball!)
    float arrowIdx = floor(s0 * 3.0) - 1.0;
    float p = clamp(progress * 1.15 - abs(arrowIdx) * 0.08, 0.0, 1.0);
    vec3 axis = uTo - uFrom;
    float len = max(0.1, length(axis));
    vec3 fwd = axis / len;
    vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, fwd);
    // Arrow head + long narrow shaft along -fwd
    float shaftOffset = -s2 * 0.72 * uScale;
    float radial = (s2 < 0.18 ? (0.18 - s2) * 0.38 : 0.025) * uScale;
    float fan = arrowIdx * 0.16 * sin(p * 3.14159);
    pos = mix(uFrom, uTo, p) + fwd * shaftOffset + right * (fan + cos(angle) * radial) + up * (sin(p * 3.14159) * 0.18 + sin(angle) * radial);
    alpha = smoothstep(0.0, 0.06, p) * (1.0 - smoothstep(0.90, 1.0, p)) * (1.0 - s2 * 0.45);
    sizeMul = (s2 < 0.18 ? 0.95 : 0.52) * uScale;
    hot = 1.0 - s2 * 0.85;
  } else {
    // 7: 3D Volumetric Spherical Detonation / Explosion / Acid Splash!
    float expand = pow(progress, 0.55) * (0.45 + s2 * 1.28) * uScale;
    pos = dir * expand + vec3(0.0, progress * 0.35 * uScale, 0.0);
    alpha = smoothstep(0.0, 0.06, progress) * (1.0 - smoothstep(0.58, 1.0, progress));
    sizeMul = (1.35 - progress * 0.65) * uScale;
    hot = clamp(1.15 - progress * 0.7 - s2 * 0.35, 0.0, 1.0);
  }

  vColor = mix(mix(uColA, uColB, clamp(hot * 1.4, 0.0, 1.0)), uColC, smoothstep(0.55, 1.0, hot));
  vAlpha = alpha;
  vSquare = step(0.45, s1);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aRadius * sizeMul * uPixelHeight * 0.068, 3.0, 32.0);
}
`

const splatFxFragment = /* glsl */ `
uniform float uHardPixel;
uniform float uShapeMode;
uniform float uBrightness;
varying vec3 vColor;
varying float vAlpha;
varying float vSquare;

void main() {
  if (vAlpha < 0.02) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float useSquare = uShapeMode > 0.5 && uShapeMode < 1.5 ? 1.0 : (uShapeMode > 1.5 ? 0.0 : vSquare);
  float d = mix(length(p), max(abs(p.x), abs(p.y)), useSquare);
  if (d > 1.0) discard;

  float core = uHardPixel > 0.5
    ? step(d, 0.92)
    : exp(-d * d * 2.4);
  float bright = (1.15 + 0.55 * (1.0 - d)) * uBrightness;
  gl_FragColor = vec4(vColor * bright, vAlpha * core);
}
`

function SingleSplatFx({
  fx,
  reducedMotion,
  renderOrder,
}: {
  fx: PatchFxSpec
  reducedMotion: boolean
  renderOrder: number
}) {
  const { size, scene } = useThree()
  const launch = useRef<Vector3 | null>(null)
  const mountedAt = useRef(performance.now())
  const mode = useMemo(() => classifyMode(fx), [fx.effect, fx.beam, fx.groundPlane, Boolean(fx.from && fx.to)])
  const [colA, colB, colC] = useMemo(() => resolvePalette(fx.effect, fx.palette), [fx.effect, fx.palette])
  const count = mode === 'beam' || mode === 'rain' ? 220 : 175
  const scale = fx.size === 'large' ? 1.22 : fx.size === 'small' ? 0.68 : 0.95
  const duration = fx.travelDuration ?? (mode === 'beam' ? 1.5 : mode === 'slash' ? 0.85 : 1.35)

  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count * 3)
    const radii = new Float32Array(count)
    let state = ((fx.seed ?? 13) * 2654435761) >>> 0
    const next = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    for (let i = 0; i < count; i++) {
      seeds[i * 3] = next()
      seeds[i * 3 + 1] = next()
      seeds[i * 3 + 2] = next()
      radii[i] = 0.65 + next() * 1.15
    }
    g.setAttribute('position', new BufferAttribute(positions, 3))
    g.setAttribute('aSeed', new BufferAttribute(seeds, 3))
    g.setAttribute('aRadius', new BufferAttribute(radii, 1))
    g.computeBoundingSphere()
    return g
  }, [count, fx.seed])

  const isDarkInk = mode === 'punch' || fx.palette === 'ink'
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: isDarkInk ? NormalBlending : AdditiveBlending,
        vertexShader: splatFxVertex,
        fragmentShader: splatFxFragment,
        uniforms: {
          uTime: { value: 0 },
          uDur: { value: duration },
          uMode: { value: modeId(mode) },
          uScale: { value: scale },
          uPixelHeight: { value: size.height },
          uFrom: { value: new Vector3(...(fx.from ?? [0, 0, 0])) },
          uTo: { value: new Vector3(...(fx.to ?? [0, 0, 0])) },
          uColA: { value: colA },
          uColB: { value: colB },
          uColC: { value: colC },
          uHardPixel: { value: 1.0 },
          uShapeMode: { value: 0.0 },
          uBrightness: { value: 1.1 },
        },
      }),
    [colA, colB, colC, duration, mode, scale],
  )

  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  useFrame(() => {
    if (playerFxEnabled) {
      material.visible = !coveredBySpotlight(scene, fx)
      if (!material.visible) return
    }
    const cfg = getDevRenderSettings()
    const elapsed = (performance.now() - mountedAt.current) / 1000
    material.uniforms.uTime.value = reducedMotion ? duration * 0.45 : elapsed * (fx.speed ?? 1)
    material.uniforms.uPixelHeight.value = size.height
    material.uniforms.uHardPixel.value = cfg.hardPixel ? 1.0 : 0.0
    material.uniforms.uShapeMode.value = SHAPE_INDEX[cfg.splatShape] ?? 0
    material.uniforms.uBrightness.value = cfg.brightness
    if (fx.from) {
      const socket = fx.sourceSlot && playerSocket(scene,fx.sourceSlot)
      if (socket && mode === 'beam') material.uniforms.uFrom.value.copy(socket.muzzle)
      else {
        if (socket && socket.releaseReady) launch.current ??= socket.release.clone()
        const origin = launch.current || (socket && socket.muzzle)
        if (origin) material.uniforms.uFrom.value.copy(origin)
        else material.uniforms.uFrom.value.set(...fx.from)
      }
    }
    if (fx.to) material.uniforms.uTo.value.set(...fx.to)
  })

  const anchor: [number, number, number] = fx.from && fx.to ? [0, 0, 0] : (fx.position ?? [0, 0.65, 0])

  return <points geometry={geometry} material={material} position={anchor} frustumCulled={false} renderOrder={renderOrder} />
}

export function SplatFxList({
  effects,
  reducedMotion,
  spiderPose,
}: {
  effects: PatchFxSpec[]
  reducedMotion: boolean
  spiderPose?: RefObject<Group | null>
}) {
  return (
    <group>
      {playerFxEnabled && <PlayerCasts effects={effects} reducedMotion={reducedMotion} />}
      {effects.map((fx, idx) => playerFxEnabled && playerSpell(fx) ? null : usesSpiderAttackEffect(fx.effect)
        ? <SpiderAttackEffect key={fx.id} fx={fx} reducedMotion={reducedMotion} bossPose={spiderPose} />
        : <SingleSplatFx key={fx.id} fx={fx} reducedMotion={reducedMotion} renderOrder={40 + idx} />)}
    </group>
  )
}
