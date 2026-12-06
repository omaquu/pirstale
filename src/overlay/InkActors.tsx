import { createPortal, useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  FileLoader,
  Float32BufferAttribute,
  GLSL3,
  Group,
  HalfFloatType,
  Mesh,
  NearestFilter,
  NoBlending,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'
import type { BossKind, Draft } from '../cards/card'
import { allConsumables, rarity, weaponStyle } from '../cards/equipment.mjs'
import { getDevRenderSettings, PALETTE_INDEX, SHAPE_INDEX } from './devRenderSettings'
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
  | 'spider_web'
  | 'spider_bite'
  | 'web_rain'
  | 'ember_cleave'
  | 'ember_burn'
  | 'ember_nova'
  | 'angler_jet'
  | 'angler_lure'
  | 'angler_wave'
  | 'wasp_sting'
  | 'wasp_honey'
  | 'wasp_swarm'
  | 'ultimate'
  | 'gear'
  | 'shatter'
  | 'reset'
  | 'boss'
  | 'raid5'
  | 'raid10'
  | 'chest_demo'
export type Trial = { kind: TrialKind; at: number; seed: number }

export type ActorSlot = {
  id: string
  draft: Draft
  position: [number, number, number]
  yaw: number
  scale: number
  fallen?: boolean
  frozen?: boolean
  stunned?: boolean
  knockedDown?: boolean
  webbed?: boolean
  burning?: boolean
  charging?: boolean
  spin?: boolean
  backView?: boolean
  pitch?: number
  attackAt?: number
  hurtAt?: number
  guardAt?: number
  dodgeAt?: number
  ultAt?: number
  cheerAt?: number
  lootWon?: 'equipment' | 'hero' | null
}

export type PracticeDummySpec = {
  position: [number, number, number]
  yaw?: number
  scale?: number
  hitAt?: number
}

const HERO_HAIR_COLORS: Record<string, string> = {
  Lilith: '#4c346b',
  Nyx: '#9f6cff',
  Lyra: '#e88b4f',
  Vesper: '#8cc4f7',
  Selene: '#cbb9ff',
  Iris: '#5de2c6',
  Astra: '#ffd978',
  Mira: '#ff87c6',
  Kira: '#f5b841',
}

function hairColorFor(name?: string) {
  return (name && HERO_HAIR_COLORS[name]) || '#9f6cff'
}

const splatVertex = /* glsl */ `
attribute vec3 ink;
attribute vec3 splatNormal;
attribute float splatShape;
attribute float partId;
attribute float radius;
attribute float emissive;
uniform float heightPx;
uniform float shatter;
uniform float dead;
uniform float recoil;
uniform float frozen;
uniform float webbed;
uniform float burning;
uniform float guarding;
uniform float livePulse;
uniform vec3 liveCol;
uniform vec3 hairCol;
uniform float outfit;
uniform vec3 gearGlow;
uniform float gearGlowMode;
uniform float gearTime;
uniform vec3 uKeyDir;
uniform vec3 uKeyCol;
uniform vec3 uAmbCol;
uniform vec3 uRimCol;
uniform vec3 uRimDir;
uniform float uKeyIntensity;
uniform float uAmbientFill;
uniform float uRimIntensity;
uniform float uBrightness;
uniform float uSaturation;
varying vec3 vTint;
varying float vOpacity;
varying float vPartId;
varying float vNdcDepth;
varying float vViewDepth;
varying float vEmissive;
varying float vShape;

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
  // Crisp high-precision pixel splat sizing for heroes (partId >= 30) and solid volumetric sizing for bosses
  float sizeBoost = partId >= 29.5 ? 1.85 : 2.28;
  gl_PointSize = clamp((radius * heightPx * projectionMatrix[1][1] * scale * sizeBoost) / max(0.5, gl_Position.w), 1.25, 22.0);
  vec3 base = ink;
  bool trousers = outfit > 0.5 && abs(partId - 31.0) < 0.5 && position.y > 0.185 && position.y < 0.558;
  if (trousers) {
    float seam = 1.0 - smoothstep(0.004, 0.012, abs(abs(position.x) - 0.061));
    float cloth = 0.75 + 0.25 * sin(position.y * 102.0 + position.z * 41.0);
    float plate = smoothstep(0.04, 0.13, abs(position.y - 0.323));
    base = outfit > 1.5
      ? mix(vec3(0.45, 0.53, 0.64), vec3(0.17, 0.22, 0.32), plate) + seam * vec3(0.55, 0.36, 0.08)
      : vec3(0.13, 0.095, 0.22) * cloth + seam * vec3(0.14, 0.08, 0.22);
  }
  // Per-hero hair tinting on partId 33 (baked in high-contrast luminance!)
  if (abs(partId - 33.0) < 0.5) {
    base *= hairCol;
  }
  if (emissive < 0.5) {
    vec3 wn = normalize(mat3(modelMatrix) * splatNormal);
    vec3 vn = normalize(mat3(modelViewMatrix) * splatNormal);
    float ndl = dot(wn, uKeyDir);
    // True camera-facing Fresnel silhouette rim light + directional rim bias so "Reunavalo (Rim)" visibly glows on edges!
    float fresnel = pow(1.0 - clamp(abs(vn.z), 0.0, 1.0), 1.85);
    float rimDirMask = 0.42 + 0.58 * smoothstep(-0.35, 0.72, dot(wn, uRimDir));
    float rim = fresnel * rimDirMask;
    if (partId >= 29.5) {
      // 3-tone crisp cel lighting for heroes & gear driven by live Dev light controls
      float band = smoothstep(-0.18, 0.08, ndl) * 0.58 + smoothstep(0.32, 0.55, ndl) * 0.42;
      base = (base * (uAmbCol * uAmbientFill + uKeyCol * (band * uKeyIntensity)) + uRimCol * (rim * uRimIntensity * 0.68)) * uBrightness;
    } else {
      // Preserve rich baked dark-fantasy boss lighting while responding cleanly to live Dev lighting controls
      float lift = mix(0.76, 1.26, smoothstep(-0.25, 0.72, ndl));
      float keyFactor = mix(1.0, lift, clamp(uKeyIntensity * 0.62, 0.0, 1.0));
      float ambFactor = 0.72 + uAmbientFill * 0.48;
      base = (base * keyFactor * ambFactor + uRimCol * (rim * uRimIntensity * 0.46)) * uBrightness;
    }
    // Gentle non-flickering arena ambient rim tint
    float yRim = smoothstep(0.1, 1.8, p.y);
    base += liveCol * livePulse * (0.015 + 0.025 * yRim);
    // Vibrant color saturation control ("colorit tapissa")
    float luma = dot(base, vec3(0.299, 0.587, 0.114));
    base = clamp(mix(vec3(luma), base, uSaturation), 0.0, 1.0);
  }
  base = mix(base, vec3(1.0, 0.55, 0.25), recoil * 0.85);
  base = mix(base, vec3(0.58, 0.90, 1.0), frozen * 0.62);
  if (burning > 0.01) {
    float emberBand = smoothstep(0.15, 0.95, fract(p.y * 5.0 + livePulse * 8.0));
    base = mix(base, vec3(1.0, 0.44, 0.12), burning * (0.28 + emberBand * 0.30));
  }
  if (guarding > 0.01) {
    base = mix(base, vec3(1.0, 0.86, 0.42), guarding * 0.48);
  }
  if (webbed > 0.01) {
    float webBand = step(0.45, fract((p.y * 9.0 + p.x * 7.0)));
    base = mix(base, vec3(0.84, 0.92, 0.99), webbed * (0.32 + webBand * 0.34));
  }
  // Dead / fallen hero collapses onto the tabletop and turns cold lifeless stone-grey!
  if (dead > 0.01) {
    float lum = dot(base, vec3(0.299, 0.587, 0.114));
    vec3 grey = vec3(lum * 0.64, lum * 0.65, lum * 0.70);
    base = mix(base, grey, dead);
  }
  float gearLight = 0.0;
  if (gearGlowMode > 0.5 && (outfit < 0.5 || trousers)) {
    float gearFresnel = pow(1.0 - abs(normalize(mat3(modelViewMatrix) * splatNormal).z), 2.0);
    float flowing = 0.54 + 0.46 * sin(p.y * 21.0 + p.x * 17.0 - gearTime * 4.0);
    gearLight = gearFresnel * (gearGlowMode > 1.5 ? 0.34 + 0.58 * flowing : 0.45);
  }
  base += gearGlow * gearLight * (1.0 - dead);
  vTint = base;
  vOpacity = 1.0 - smoothstep(0.72, 1.55, shatter);
  vPartId = partId / 255.0;
  vNdcDepth = (gl_Position.z / gl_Position.w) * 0.5 + 0.5;
  vViewDepth = -mv.z;
  vEmissive = max(gearLight * 0.8, max(emissive, max(frozen * 0.35, max(burning * 0.25, guarding * 0.38)))) * (1.0 - dead);
  vShape = splatShape;
}
`

const splatFragment = /* glsl */ `
uniform float uIdPass;
uniform float uShapeMode;
uniform float uHardPixel;
varying vec3 vTint;
varying float vOpacity;
varying float vPartId;
varying float vNdcDepth;
varying float vViewDepth;
varying float vEmissive;
varying float vShape;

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
  vec2 pd = gl_PointCoord - 0.5;
  // Auto mode (0): organic curves use round surfels, sharp edges/weapons/glasses/plinths use crisp square splats!
  bool isSquare = (uShapeMode > 0.5 && uShapeMode < 1.5) || (uShapeMode < 0.5 && vShape > 0.5);
  if (isSquare) {
    if (uHardPixel < 0.5) {
      float edge = max(abs(pd.x), abs(pd.y));
      float soft = 1.0 - smoothstep(0.28, 0.50, edge);
      if (vOpacity * soft < bayer4(gl_FragCoord.xy)) discard;
    } else {
      if (vOpacity < bayer4(gl_FragCoord.xy)) discard;
    }
  } else {
    float r2 = dot(pd, pd);
    if (uHardPixel > 0.5) {
      if (r2 > 0.25) discard;
      if (vOpacity < bayer4(gl_FragCoord.xy)) discard;
    } else {
      float g = exp(-r2 * 10.5);
      if (vOpacity * g < bayer4(gl_FragCoord.xy)) discard;
    }
  }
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
uniform vec2 uArtRes;
uniform vec2 uRtRes;
uniform float uSupersample;
uniform float uHardPixel;
uniform vec2 uCamDitherOffset;
uniform float uDither;
uniform float uPaletteMode;
uniform float uOutlineEnabled;
uniform float uOutlineStrength;
uniform float uCreaseStrength;
in vec2 vUv;
out vec4 fragColor;

float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  if (x < 0) x += 4;
  if (y < 0) y += 4;
  int idx = x + y * 4;
  float m[16] = float[16](
    0.0, 8.0, 2.0, 10.0,
    12.0, 4.0, 14.0, 6.0,
    3.0, 11.0, 1.0, 9.0,
    15.0, 7.0, 13.0, 5.0
  );
  return m[idx] / 16.0;
}

const vec3 PAL_DF24[24] = vec3[24](
  vec3(0.06, 0.05, 0.10), vec3(0.12, 0.14, 0.24), vec3(0.20, 0.25, 0.40), vec3(0.36, 0.47, 0.68),
  vec3(0.62, 0.76, 0.90), vec3(0.95, 0.94, 0.89), vec3(0.24, 0.14, 0.36), vec3(0.49, 0.32, 0.75),
  vec3(0.78, 0.58, 0.96), vec3(0.18, 0.68, 0.62), vec3(0.34, 0.98, 0.84), vec3(0.84, 0.61, 0.51),
  vec3(0.97, 0.80, 0.71), vec3(0.88, 0.54, 0.57), vec3(0.60, 0.16, 0.24), vec3(0.96, 0.27, 0.46),
  vec3(0.96, 0.31, 0.08), vec3(1.00, 0.58, 0.14), vec3(0.98, 0.79, 0.42), vec3(1.00, 0.95, 0.68),
  vec3(0.25, 0.18, 0.20), vec3(0.44, 0.36, 0.34), vec3(0.75, 0.71, 0.60), vec3(0.95, 0.92, 0.82)
);

const vec3 PAL_SW16[16] = vec3[16](
  vec3(0.10, 0.11, 0.17), vec3(0.36, 0.17, 0.38), vec3(0.69, 0.24, 0.33), vec3(0.94, 0.49, 0.34),
  vec3(1.00, 0.80, 0.46), vec3(0.65, 0.94, 0.44), vec3(0.22, 0.72, 0.39), vec3(0.15, 0.44, 0.47),
  vec3(0.16, 0.21, 0.44), vec3(0.23, 0.36, 0.79), vec3(0.25, 0.65, 0.96), vec3(0.45, 0.94, 0.97),
  vec3(0.96, 0.96, 0.96), vec3(0.58, 0.69, 0.76), vec3(0.34, 0.42, 0.53), vec3(0.20, 0.24, 0.34)
);

const vec3 PAL_PICO8[16] = vec3[16](
  vec3(0.00, 0.00, 0.00), vec3(0.11, 0.17, 0.33), vec3(0.49, 0.15, 0.33), vec3(0.00, 0.53, 0.32),
  vec3(0.67, 0.32, 0.21), vec3(0.37, 0.34, 0.31), vec3(0.76, 0.76, 0.78), vec3(1.00, 0.95, 0.91),
  vec3(1.00, 0.00, 0.30), vec3(1.00, 0.64, 0.00), vec3(1.00, 0.93, 0.15), vec3(0.00, 0.89, 0.21),
  vec3(0.16, 0.68, 1.00), vec3(0.51, 0.46, 0.61), vec3(1.00, 0.47, 0.66), vec3(1.00, 0.80, 0.67)
);

const vec3 PAL_ENDESGA32[32] = vec3[32](
  vec3(0.75, 0.29, 0.18), vec3(0.89, 0.46, 0.22), vec3(0.99, 0.67, 0.29), vec3(0.99, 0.90, 0.52),
  vec3(0.62, 0.85, 0.35), vec3(0.32, 0.69, 0.35), vec3(0.16, 0.47, 0.38), vec3(0.11, 0.28, 0.34),
  vec3(0.09, 0.13, 0.21), vec3(0.18, 0.27, 0.45), vec3(0.24, 0.48, 0.78), vec3(0.37, 0.74, 0.96),
  vec3(0.70, 0.92, 0.99), vec3(1.00, 1.00, 1.00), vec3(0.75, 0.80, 0.86), vec3(0.54, 0.60, 0.70),
  vec3(0.35, 0.41, 0.53), vec3(0.23, 0.27, 0.36), vec3(0.15, 0.16, 0.24), vec3(0.26, 0.16, 0.29),
  vec3(0.45, 0.21, 0.42), vec3(0.71, 0.26, 0.48), vec3(0.93, 0.42, 0.56), vec3(0.99, 0.68, 0.66),
  vec3(0.92, 0.78, 0.65), vec3(0.76, 0.55, 0.44), vec3(0.56, 0.35, 0.29), vec3(0.38, 0.22, 0.20),
  vec3(0.24, 0.15, 0.19), vec3(0.46, 0.14, 0.22), vec3(0.88, 0.21, 0.27), vec3(0.64, 0.46, 0.92)
);

const vec3 PAL_BLOODMOON16[16] = vec3[16](
  vec3(0.05, 0.04, 0.08), vec3(0.13, 0.09, 0.16), vec3(0.24, 0.15, 0.25), vec3(0.40, 0.24, 0.36),
  vec3(0.32, 0.06, 0.12), vec3(0.58, 0.10, 0.18), vec3(0.86, 0.18, 0.28), vec3(0.98, 0.44, 0.42),
  vec3(0.28, 0.24, 0.30), vec3(0.50, 0.46, 0.52), vec3(0.76, 0.73, 0.74), vec3(0.96, 0.93, 0.88),
  vec3(0.54, 0.36, 0.22), vec3(0.82, 0.58, 0.34), vec3(0.96, 0.82, 0.56), vec3(0.42, 0.72, 0.86)
);

const vec3 PAL_CYBERNEON16[16] = vec3[16](
  vec3(0.05, 0.03, 0.12), vec3(0.13, 0.07, 0.26), vec3(0.24, 0.12, 0.44), vec3(0.46, 0.18, 0.74),
  vec3(0.80, 0.16, 0.62), vec3(1.00, 0.28, 0.72), vec3(1.00, 0.62, 0.84), vec3(0.98, 0.96, 1.00),
  vec3(0.08, 0.30, 0.52), vec3(0.10, 0.62, 0.84), vec3(0.24, 0.94, 0.98), vec3(0.66, 1.00, 0.96),
  vec3(0.98, 0.44, 0.16), vec3(1.00, 0.82, 0.22), vec3(0.36, 0.94, 0.48), vec3(0.36, 0.32, 0.48)
);

const vec3 PAL_FROSTBITE16[16] = vec3[16](
  vec3(0.04, 0.06, 0.13), vec3(0.09, 0.14, 0.25), vec3(0.16, 0.26, 0.42), vec3(0.25, 0.42, 0.62),
  vec3(0.38, 0.62, 0.82), vec3(0.58, 0.82, 0.94), vec3(0.80, 0.94, 1.00), vec3(0.97, 0.99, 1.00),
  vec3(0.18, 0.16, 0.32), vec3(0.36, 0.28, 0.54), vec3(0.62, 0.50, 0.80), vec3(0.22, 0.64, 0.62),
  vec3(0.46, 0.92, 0.86), vec3(0.86, 0.66, 0.58), vec3(0.96, 0.82, 0.72), vec3(0.96, 0.74, 0.38)
);

const vec3 PAL_GAMEBOY4[4] = vec3[4](
  vec3(0.06, 0.22, 0.06), vec3(0.19, 0.38, 0.19), vec3(0.54, 0.67, 0.06), vec3(0.61, 0.74, 0.06)
);

vec3 snapDarkFantasy24(vec3 c) {
  vec3 best = PAL_DF24[0];
  float bestD = 1e9;
  for (int i = 0; i < 24; i++) {
    vec3 diff = c - PAL_DF24[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_DF24[i]; }
  }
  return best;
}

vec3 snapSweetie16(vec3 c) {
  vec3 best = PAL_SW16[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_SW16[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_SW16[i]; }
  }
  return best;
}

vec3 snapPico8(vec3 c) {
  vec3 best = PAL_PICO8[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_PICO8[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_PICO8[i]; }
  }
  return best;
}

vec3 snapEndesga32(vec3 c) {
  vec3 best = PAL_ENDESGA32[0];
  float bestD = 1e9;
  for (int i = 0; i < 32; i++) {
    vec3 diff = c - PAL_ENDESGA32[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_ENDESGA32[i]; }
  }
  return best;
}

vec3 snapBloodmoon16(vec3 c) {
  vec3 best = PAL_BLOODMOON16[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_BLOODMOON16[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_BLOODMOON16[i]; }
  }
  return best;
}

vec3 snapCyberneon16(vec3 c) {
  vec3 best = PAL_CYBERNEON16[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_CYBERNEON16[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_CYBERNEON16[i]; }
  }
  return best;
}

vec3 snapFrostbite16(vec3 c) {
  vec3 best = PAL_FROSTBITE16[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_FROSTBITE16[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_FROSTBITE16[i]; }
  }
  return best;
}

vec3 snapGameboy4(vec3 c) {
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  if (l < 0.25) return PAL_GAMEBOY4[0];
  if (l < 0.52) return PAL_GAMEBOY4[1];
  if (l < 0.78) return PAL_GAMEBOY4[2];
  return PAL_GAMEBOY4[3];
}

// Resolve one art-pixel cell (supports crisp 2x2 supersampling with coverage threshold + nearest-depth foreground vote!)
bool sampleCell(vec2 artPx, out vec4 outCol, out vec4 outId) {
  if (uSupersample < 1.5) {
    vec2 uv = (artPx + 0.5) / uArtRes;
    outCol = texture(tColor, uv);
    outId = texture(tId, uv);
    return outCol.a >= 0.1;
  }
  vec2 basePx = artPx * 2.0;
  int hits = 0;
  float bestDepth = 1e9;
  vec4 bestCol = vec4(0.0);
  vec4 bestId = vec4(0.0);
  for (int oy = 0; oy < 2; oy++) {
    for (int ox = 0; ox < 2; ox++) {
      vec2 suv = (basePx + vec2(float(ox), float(oy)) + 0.5) / uRtRes;
      vec4 sc = texture(tColor, suv);
      if (sc.a >= 0.1) {
        hits++;
        vec4 sid = texture(tId, suv);
        if (sid.a < bestDepth) {
          bestDepth = sid.a;
          bestCol = sc;
          bestId = sid;
        }
      }
    }
  }
  int minHits = uHardPixel > 0.5 ? 2 : 1;
  if (hits < minHits) {
    outCol = vec4(0.0);
    outId = vec4(0.0);
    return false;
  }
  outCol = bestCol;
  outId = bestId;
  return true;
}

void main() {
  vec2 px = floor(vUv * uArtRes);
  vec4 col;
  vec4 id;
  if (!sampleCell(px, col, id)) discard;

  float myPart = id.r;
  float myDepth = id.a;
  float myEm = id.b;

  float outerEdge = 0.0;
  float innerCrease = 0.0;
  if (uOutlineEnabled > 0.5) {
    vec2 dirs[4] = vec2[4](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
    for (int i = 0; i < 4; i++) {
      vec4 nc;
      vec4 nid;
      if (!sampleCell(px + dirs[i], nc, nid)) {
        outerEdge = 1.0;
      } else {
        if (nid.a - myDepth > 0.22) {
          innerCrease = 1.0;
        } else if (abs(nid.r - myPart) > 0.003 && myDepth < nid.a + 0.03) {
          innerCrease = max(innerCrease, 0.75);
        }
      }
    }
  }

  vec3 c = col.rgb;
  // Move Bayer dither pattern rigidly with camera (world-anchored dither prevents shimmering!)
  float d = bayer(px - uCamDitherOffset) - 0.5;
  bool isHero = myPart >= (29.5 / 255.0);

  if (myEm < 0.5) {
    if (uDither > 0.001) {
      float dAmp = uPaletteMode < 0.5 ? 0.045 : uPaletteMode < 1.5 ? 0.04 : 0.14;
      c = clamp(c + d * dAmp * uDither, 0.0, 1.0);
    }

    if (uPaletteMode > 0.5 && uPaletteMode < 1.5) {
      c = floor(c * 128.0 + 0.5) / 128.0;
    } else if (uPaletteMode >= 1.5 && uPaletteMode < 2.5) {
      c = floor(c * 32.0 + 0.5) / 32.0;
    } else if (uPaletteMode >= 2.5 && uPaletteMode < 3.5) {
      c = snapDarkFantasy24(c);
    } else if (uPaletteMode >= 3.5 && uPaletteMode < 4.5) {
      c = snapSweetie16(c);
    } else if (uPaletteMode >= 4.5 && uPaletteMode < 5.5) {
      c = snapPico8(c);
    } else if (uPaletteMode >= 5.5 && uPaletteMode < 6.5) {
      c = snapEndesga32(c);
    } else if (uPaletteMode >= 6.5 && uPaletteMode < 7.5) {
      c = snapBloodmoon16(c);
    } else if (uPaletteMode >= 7.5 && uPaletteMode < 8.5) {
      c = snapCyberneon16(c);
    } else if (uPaletteMode >= 8.5 && uPaletteMode < 9.5) {
      c = snapFrostbite16(c);
    } else if (uPaletteMode >= 9.5) {
      c = snapGameboy4(c);
    }

    if (uOutlineEnabled > 0.5) {
      if (isHero) {
        // Darkened native-hue pixel-art silhouette & crisp part crease lines!
        c *= (1.0 - max(outerEdge * uOutlineStrength, innerCrease * uCreaseStrength));
      } else {
        vec3 ink = mix(c * 0.18, vec3(0.02, 0.02, 0.05), 0.65);
        float lineStrength = max(outerEdge * min(1.0, uOutlineStrength * 1.35), innerCrease * uCreaseStrength);
        c = mix(c, ink, lineStrength);
      }
    }
  } else {
    c *= 1.38;
  }

  fragColor = vec4(c, 1.0);
  gl_FragDepth = clamp(id.g, 0.001, 0.999);
}
`

const heroLight = {
  outfit: { value: 0 },
  gearGlow: { value: new Color('#000000') },
  gearGlowMode: { value: 0 },
  gearTime: { value: 0 },
  uKeyDir: { value: new Vector3(-0.35, 0.80, 0.50).normalize() },
  uKeyCol: { value: new Color('#c8c4c0') },
  uAmbCol: { value: new Color('#5a5870') },
  uRimCol: { value: new Color('#4bf7c8') },
  uRimDir: { value: new Vector3(0.1, 0.30, -1).normalize() },
  uKeyIntensity: { value: 1.12 },
  uAmbientFill: { value: 0.58 },
  uRimIntensity: { value: 0.62 },
  uBrightness: { value: 1.14 },
  uSaturation: { value: 1.18 },
  uShapeMode: { value: 0 },
  uHardPixel: { value: 1 },
}

const HERO_LIGHT_PRESETS: Record<string, { key: string; amb: string; rim: string }> = {
  warden: { key: '#eef4ff', amb: '#7e8ba8', rim: '#4bf7c8' },
  spider: { key: '#f2ecff', amb: '#7c72a0', rim: '#ff4c98' },
  ember: { key: '#ffeedc', amb: '#8c6e68', rim: '#ff7c24' },
  angler: { key: '#dff8ff', amb: '#688ea8', rim: '#38f0ff' },
  wasp: { key: '#fff7d8', amb: '#8e8462', rim: '#ffe044' },
  studio: { key: '#ffffff', amb: '#b8b2cc', rim: '#e4ccff' },
}

type Part = keyof typeof manifest

const SPLAT_VER = Object.values(manifest).reduce((max, [o, c]) => Math.max(max, o + c * 16), 0)
const SPLAT_URL = `${import.meta.env.BASE_URL}cards/actors/raid.splatbin?v=${SPLAT_VER}`

const SRGB_LUT = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const c = i / 255
  SRGB_LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

const rendererGeometryCache = new WeakMap<WebGLRenderer, WeakMap<ArrayBuffer, Map<Part, BufferGeometry>>>()

function getCachedSplatGeometry(gl: WebGLRenderer, data: ArrayBuffer, part: Part): BufferGeometry {
  let byBuf = rendererGeometryCache.get(gl)
  if (!byBuf) {
    byBuf = new WeakMap()
    rendererGeometryCache.set(gl, byBuf)
  }
  let byPart = byBuf.get(data)
  if (!byPart) {
    byPart = new Map()
    byBuf.set(data, byPart)
  }
  const hit = byPart.get(part)
  if (hit) return hit

  const entry = manifest[part]
  if (!entry || entry[0] + entry[1] * 16 > data.byteLength) {
    return new BufferGeometry()
  }
  const [offset, count] = entry
  const view = new DataView(data, offset, count * 16)
  const points = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const partIds = new Float32Array(count)
  const radii = new Float32Array(count)
  const emissives = new Float32Array(count)
  const shapes = new Float32Array(count)
  const invPos = 1 / 4096
  const invRad = 1 / 16384

  for (let i = 0; i < count; i++) {
    const n = i * 16
    const p3 = i * 3
    points[p3] = view.getInt16(n, true) * invPos
    points[p3 + 1] = view.getInt16(n + 2, true) * invPos
    points[p3 + 2] = view.getInt16(n + 4, true) * invPos
    colors[p3] = SRGB_LUT[view.getUint8(n + 6)]
    colors[p3 + 1] = SRGB_LUT[view.getUint8(n + 7)]
    colors[p3 + 2] = SRGB_LUT[view.getUint8(n + 8)]
    partIds[i] = view.getUint8(n + 9)
    radii[i] = view.getUint16(n + 10, true) * invRad
    const flags = view.getUint8(n + 12)
    emissives[i] = (flags & 1) !== 0 ? 1 : 0
    shapes[i] = (flags & 2) !== 0 ? 1 : 0
    normals[p3] = view.getUint8(n + 13) / 127.5 - 1
    normals[p3 + 1] = view.getUint8(n + 14) / 127.5 - 1
    normals[p3 + 2] = view.getUint8(n + 15) / 127.5 - 1
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('ink', new BufferAttribute(colors, 3))
  geometry.setAttribute('splatNormal', new BufferAttribute(normals, 3))
  geometry.setAttribute('splatShape', new BufferAttribute(shapes, 1))
  geometry.setAttribute('partId', new BufferAttribute(partIds, 1))
  geometry.setAttribute('radius', new BufferAttribute(radii, 1))
  geometry.setAttribute('emissive', new BufferAttribute(emissives, 1))
  byPart.set(part, geometry)
  return geometry
}

function Splat({
  part,
  data,
  idPass,
  pixelRows,
  shatter,
  dead,
  strike,
  frozen,
  webbed,
  burning,
  guarding,
  hairColor = '#ffffff',
  liveColor = '#4bf7c8',
  itemId,
  outfitId,
}: {
  part: Part
  data: ArrayBuffer
  idPass: { value: number }
  pixelRows: { value: number }
  shatter?: RefObject<number>
  dead?: RefObject<number>
  strike?: RefObject<number>
  frozen?: RefObject<number>
  webbed?: RefObject<number>
  burning?: RefObject<number>
  guarding?: RefObject<number>
  hairColor?: string
  liveColor?: string
  itemId?: string
  outfitId?: string | null
}) {
  const gl = useThree((state) => state.gl)
  const mesh = useMemo(() => getCachedSplatGeometry(gl, data, part), [gl, data, part])

  const grade = itemId ? rarity(itemId) : 'regular'
  const element = allConsumables.find((item) => item.id === itemId)?.element
  const color = grade === 'legendary' ? '#ffca64' : element === 'water' ? '#46c9ff' : element === 'lightning' ? '#e947ff' : '#ff4141'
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
          heightPx: pixelRows,
          shatter: { value: 0 },
          dead: { value: 0 },
          recoil: { value: 0 },
          frozen: { value: 0 },
          webbed: { value: 0 },
          burning: { value: 0 },
          guarding: { value: 0 },
          livePulse: { value: 0.2 },
          liveCol: { value: new Color(liveColor) },
          hairCol: { value: new Color(hairColor) },
          uIdPass: idPass,
          ...heroLight,
          outfit: { value: outfitId === 'armor' ? 2 : outfitId === 'hoodie' ? 1 : 0 },
          gearGlow: { value: new Color(color) },
          gearGlowMode: { value: grade === 'unique' ? 2 : grade === 'legendary' ? 1 : 0 },
          gearTime: { value: 0 },
        },
      }),
    [idPass, pixelRows, liveColor, hairColor, grade, color, outfitId],
  )

  useEffect(() => () => shader.dispose(), [shader])

  useFrame(({ clock }) => {
    shader.uniforms.shatter.value = shatter?.current ?? 0
    shader.uniforms.dead.value = dead?.current ?? 0
    shader.uniforms.recoil.value = strike?.current ?? 0
    shader.uniforms.frozen.value = frozen?.current ?? 0
    shader.uniforms.webbed.value = webbed?.current ?? 0
    shader.uniforms.burning.value = burning?.current ?? 0
    shader.uniforms.guarding.value = guarding?.current ?? 0
    shader.uniforms.gearTime.value = clock.elapsedTime
    shader.uniforms.livePulse.value = 0.16 + 0.03 * Math.sin(clock.elapsedTime * 1.5)
  })

  return <points geometry={mesh} material={shader} frustumCulled={false} />
}

// Orbiting golden pixel stun stars rendered inside the splat pass above a stunned hero's head
function StunStars({ idPass, pixelRows }: { idPass: { value: number }; pixelRows: { value: number } }) {
  const grp = useRef<Group>(null)
  const geo = useMemo(() => {
    const pos: number[] = []
    const col: number[] = []
    const pid: number[] = []
    const rad: number[] = []
    const em: number[] = []
    const gold = new Color('#ffe96a')
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2
      const cx = Math.cos(a) * 0.16
      const cz = Math.sin(a) * 0.16
      for (const [dx, dy] of [[0, 0], [0.022, 0], [-0.022, 0], [0, 0.022], [0, -0.022]]) {
        pos.push(cx + dx, dy, cz)
        col.push(gold.r, gold.g, gold.b)
        pid.push(99)
        rad.push(0.014)
        em.push(1)
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setAttribute('ink', new Float32BufferAttribute(col, 3))
    g.setAttribute('partId', new Float32BufferAttribute(pid, 1))
    g.setAttribute('radius', new Float32BufferAttribute(rad, 1))
    g.setAttribute('emissive', new Float32BufferAttribute(em, 1))
    return g
  }, [])
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: splatVertex,
        fragmentShader: splatFragment,
        transparent: false,
        blending: NoBlending,
        depthTest: true,
        depthWrite: true,
        uniforms: {
          heightPx: pixelRows,
          shatter: { value: 0 },
          dead: { value: 0 },
          recoil: { value: 0 },
          frozen: { value: 0 },
          webbed: { value: 0 },
          burning: { value: 0 },
          guarding: { value: 0 },
          livePulse: { value: 0 },
          liveCol: { value: new Color('#ffffff') },
          hairCol: { value: new Color('#ffffff') },
          uIdPass: idPass,
          ...heroLight,
        },
      }),
    [idPass, pixelRows],
  )
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ clock }) => {
    if (grp.current) grp.current.rotation.y = clock.elapsedTime * 4.4
  })
  return (
    <group ref={grp} position={[0, 1.32, 0]}>
      <points geometry={geo} material={mat} frustumCulled={false} />
    </group>
  )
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
  pixelRows: { value: number }
  reducedMotion: boolean
}) {
  const geo = useMemo(() => {
    const count = 56
    const pos: number[] = []
    const seeds: number[] = []
    const cols: number[] = []
    const cA = new Color(bossId === 'warden' ? '#4bf7c8' : bossId === 'ember' ? '#ff7c24' : '#7cd8ff')
    const cB = new Color(bossId === 'warden' ? '#ffae42' : bossId === 'ember' ? '#ffe078' : '#ff4c98')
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
          heightPx: pixelRows,
          uIdPass: idPass,
        },
      }),
    [idPass, pixelRows],
  )

  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ clock }) => {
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
  head: [0, 1.19, -0.005],
  wingL: [-0.042, 0.86, -0.056],
  wingR: [0.042, 0.86, -0.056],
  body: [0, 0.82, 0],
  tail: [0, 0.62, -0.068],
  shoulderR: [0.096, 0.902, 0.002],
  shoulderL: [-0.096, 0.902, 0.002],
  handLocal: [0.056, -0.154, 0.114],
  offhandLocal: [-0.024, -0.194, 0.072],
  eyes: [0, 1.095, 0.068],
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
  pixelRows: { value: number }
  reducedMotion: boolean
}) {
  const root = useRef<Group>(null)
  const wingL = useRef<Group>(null)
  const wingR = useRef<Group>(null)
  const tailRef = useRef<Group>(null)
  const bowGrip = useRef<Group>(null)
  const armRRef = useRef<Group>(null)
  const armLRef = useRef<Group>(null)
  const hand = useRef<Group>(null)
  const hurtRef = useRef(0)
  const deadRef = useRef(0)
  const fallenAtRef = useRef(-Infinity)
  const frozenRef = useRef(0)
  const webbedRef = useRef(0)
  const burningRef = useRef(0)
  const guardingRef = useRef(0)

  const hairColor = hairColorFor(slot.draft.hero?.name)
  const wings = slot.draft.parts.wings
  const eyePart = slot.draft.parts.glasses === 'visor' ? 'visor' : slot.draft.parts.glasses ? 'glasses' : null
  const weapon = weaponStyle(slot.draft.weapon)

  useFrame(({ clock }) => {
    if (!root.current || !hand.current || !armRRef.current || !armLRef.current) return
    const t = clock.elapsedTime + index * 1.17
    const now = performance.now()
    const attackAge = slot.attackAt ? (now - slot.attackAt) / 1000 : 99
    const ultAge = slot.ultAt ? (now - slot.ultAt) / 1000 : 99
    const hurtAge = slot.hurtAt ? (now - slot.hurtAt) / 1000 : 99
    const guardAge = slot.guardAt ? (now - slot.guardAt) / 1000 : 99
    const dodgeAge = slot.dodgeAt ? (now - slot.dodgeAt) / 1000 : 99
    const cheerAge = slot.cheerAt ? (now - slot.cheerAt) / 1000 : 99

    // Weapon-tailored 3D articulated attack choreography (wind-up -> fast strike -> follow-through)
    let heroWindPitch = 0
    let heroWindYaw = 0
    let heroLungeZ = 0
    let armRPitch = 0
    let armRYaw = 0
    let armRRoll = 0
    let armLPitch = 0
    let armLYaw = 0
    let armLRoll = 0
    let weaponWristPitch = 0

    if (attackAge >= 0 && attackAge < 1.55) {
      let wind = 0
      let strike = 0
      if (attackAge < 0.56) {
        const u = attackAge / 0.56
        wind = 1 - (1 - u) ** 2
      } else if (attackAge < 0.80) {
        const u = (attackAge - 0.56) / 0.24
        const snap = u * u
        wind = 1 - snap
        strike = snap
      } else {
        const u = (attackAge - 0.80) / 0.75
        const ease = 1 - (1 - u) ** 2
        strike = 1 - ease
      }

      if (!weapon) {
        // Unarmed basic melee jab + cross punch!
        heroWindPitch = -0.10 * wind + 0.24 * strike
        heroWindYaw = -0.34 * wind + 0.42 * strike
        heroLungeZ = 0.08 * wind - 0.28 * strike
        armRPitch = -0.55 * wind - 1.38 * strike
        armRYaw = -0.25 * wind + 0.28 * strike
        armLPitch = -0.78 * wind - 0.35 * strike
        armLYaw = 0.35 * wind - 0.15 * strike
      } else if (weapon === 'bow') {
        // Archer: left arm extends bow straight forward, right arm draws string to cheek -> snap release!
        heroWindYaw = -0.18 * wind
        armRPitch = -1.16 * wind - 0.46 * strike
        armRYaw = -0.36 * (wind + strike)
        armLPitch = -1.35 * (wind + strike)
        armLYaw = 0.22 * (wind + strike)
      } else if (weapon === 'wand' || weapon === 'relic') {
        // Caster / Healer: staff lifted high channeling -> forceful forward spell cast!
        heroWindPitch = -0.14 * wind + 0.16 * strike
        heroLungeZ = 0.06 * wind - 0.16 * strike
        armRPitch = -1.55 * wind - 0.85 * strike
        armRRoll = 0.22 * wind - 0.15 * strike
        armLPitch = -0.95 * wind - 0.50 * strike
        armLRoll = -0.28 * wind
        weaponWristPitch = -0.35 * wind + 0.45 * strike
      } else {
        // Blade / Trident / Tank Sword: dramatic overhead cleave & diagonal slash!
        heroWindPitch = -0.16 * wind + 0.28 * strike
        heroWindYaw = -0.30 * wind + 0.45 * strike
        heroLungeZ = 0.10 * wind - 0.26 * strike
        armRPitch = -1.72 * wind + 0.65 * strike
        armRYaw = -0.22 * wind + 0.48 * strike
        armRRoll = 0.30 * wind - 0.24 * strike
        armLPitch = weapon === 'shield' ? -0.95 * (wind + strike * 0.7) : -0.42 * wind + 0.25 * strike
        armLYaw = weapon === 'shield' ? 0.52 * (wind + strike * 0.7) : 0
        weaponWristPitch = -0.42 * wind + 0.55 * strike
      }
    }

    // Crisp defensive BLOCK stance (left arm/shield raised across torso + slight crouch & lean back)
    const guardBrace = guardAge >= 0 && guardAge < 1.35 ? Math.sin((guardAge / 1.35) * Math.PI) : 0
    if (guardBrace > 0.01) {
      armLPitch += -1.22 * guardBrace
      armLYaw += 0.68 * guardBrace
      armLRoll += -0.24 * guardBrace
      armRPitch += -0.62 * guardBrace
      armRYaw += -0.35 * guardBrace
    }

    // Lightning-fast agile DODGE / EVADE sidestep + torso twist!
    let dodgeX = 0
    let dodgeY = 0
    let dodgeRoll = 0
    let dodgeYaw = 0
    if (dodgeAge >= 0 && dodgeAge < 0.92) {
      const u = dodgeAge / 0.92
      const arc = Math.sin(u * Math.PI)
      const dir = index % 2 === 0 ? 1 : -1
      dodgeX = dir * 0.36 * arc
      dodgeY = 0.11 * Math.sin(u * Math.PI)
      dodgeRoll = -dir * 0.32 * arc
      dodgeYaw = dir * 0.55 * arc
      armLPitch -= 0.45 * arc
      armRPitch -= 0.45 * arc
    }

    const dancing = Boolean(slot.lootWon) && !slot.fallen
    const cheering = dancing || (ultAge >= 0 && ultAge < 2.0) || (cheerAge >= 0 && cheerAge < 2.4)
    const danceStyle = index % 4
    const keyed = pose(
      cheering ? 'victory' : 'attack',
      cheering ? (dancing ? (t * 1.15) % 1 : Math.min(ultAge, cheerAge) % 1) : attackAge >= 0 && attackAge < 1.45 ? Math.min(1, attackAge / 1.35) : 0,
    )

    const [bx, by, bz] = slot.position
    const s = slot.scale
    const baseYaw = slot.backView ? slot.yaw + Math.PI : slot.yaw
    const basePitch = slot.pitch ?? 0

    // Wall-clock ragdoll collapse BACKWARD onto her BACK (face up to the sky, framerate-independent!)
    if (slot.fallen) {
      if (!Number.isFinite(fallenAtRef.current)) fallenAtRef.current = now
    } else {
      fallenAtRef.current = -Infinity
    }
    const fallAge = Number.isFinite(fallenAtRef.current) ? Math.max(0, (now - fallenAtRef.current) / 1000) : 0
    const fp = slot.fallen ? (reducedMotion ? 1 : Math.min(1, fallAge / 0.56)) : 0

    // Use YXZ order so local pitch (-X) ALWAYS tilts backward onto her back (face up) regardless of facing yaw!
    root.current.rotation.order = 'YXZ'

    if (slot.fallen) {
      const grav = fp < 0.76 ? (fp / 0.76) ** 2 : 1 - Math.sin(((fp - 0.76) / 0.24) * Math.PI) * 0.08
      root.current.scale.setScalar(s)
      root.current.position.set(bx + 0.04 * grav, by + 0.12 * grav, bz - 0.10 * grav)
      root.current.rotation.set(-1.52 * grav, baseYaw, 0.22 * grav)
      armRRef.current.rotation.set(-0.35 * grav, 0, 0.55 * grav)
      armLRef.current.rotation.set(-0.28 * grav, 0, -0.52 * grav)
      hand.current.rotation.set(0.35 * grav, 0, 0)
    } else if (slot.knockedDown) {
      root.current.scale.setScalar(s)
      root.current.position.set(bx, by + 0.11, bz - 0.06)
      root.current.rotation.set(-1.42, baseYaw, 0.18)
      armRRef.current.rotation.set(-0.25, 0, 0.42)
      armLRef.current.rotation.set(-0.22, 0, -0.38)
      hand.current.rotation.set(0.24, 0, 0)
    } else if (slot.frozen) {
      root.current.scale.setScalar(s)
      root.current.position.set(bx, by, bz)
      root.current.rotation.set(basePitch, baseYaw, 0)
      armRRef.current.rotation.set(-0.18, 0, 0)
      armLRef.current.rotation.set(-0.15, 0, 0)
      hand.current.rotation.set(0, 0, 0)
    } else if (!reducedMotion) {
      const chargeRaise = slot.charging ? 0.85 + Math.sin(t * 14) * 0.08 : 0
      const stunWobble = slot.stunned ? Math.sin(t * 7.5) * 0.11 : 0
      const webSlow = slot.webbed ? 0.55 : 1.0
      const idleBreathArm = Math.sin(t * 2.1 * webSlow) * 0.045
      // 4 distinct celebratory victory dance choreographies when a hero wins a loot pack from the Treasure Chest!
      let danceX = 0
      let danceY = 0
      let danceYaw = 0
      let danceRoll = 0
      let danceArmR = 0
      let danceArmL = 0
      if (dancing) {
        if (danceStyle === 0) {
          danceX = Math.sin(t * 5.2) * 0.08
          danceY = Math.abs(Math.sin(t * 5.2)) * 0.14
          danceRoll = Math.sin(t * 5.2) * 0.16
          danceArmR = -0.95 + Math.sin(t * 10.4) * 0.55
          danceArmL = -0.95 - Math.sin(t * 10.4) * 0.55
        } else if (danceStyle === 1) {
          danceYaw = t * 3.8
          danceY = Math.abs(Math.sin(t * 6.4)) * 0.19
          danceRoll = Math.sin(t * 3.2) * 0.10
          danceArmR = -1.25 + Math.cos(t * 6.4) * 0.35
          danceArmL = -1.25 + Math.sin(t * 6.4) * 0.35
        } else if (danceStyle === 2) {
          danceX = Math.sin(t * 4.4) * 0.14
          danceY = Math.abs(Math.sin(t * 8.8)) * 0.09
          danceYaw = Math.cos(t * 4.4) * 0.36
          danceRoll = Math.sin(t * 4.4) * 0.14
          danceArmR = -0.65 + Math.sin(t * 8.8) * 0.65
          danceArmL = -0.65 - Math.sin(t * 8.8) * 0.65
        } else {
          const hop = Math.max(0, Math.sin(t * 7.2))
          danceY = hop * hop * 0.24
          danceRoll = Math.sin(t * 3.6) * 0.12
          danceYaw = Math.sin(t * 3.6) * 0.24
          danceArmR = -1.45 * hop - 0.35
          danceArmL = -1.35 * hop - 0.30
        }
      }
      const cheerArm = cheering && !dancing ? -0.78 : 0
      root.current.scale.set(s * keyed.sx, s * keyed.sy, s * keyed.sx)
      root.current.position.set(
        bx + danceX + dodgeX + (hurtAge < 0.45 ? Math.sin(hurtAge * 42) * 0.05 : 0),
        by + danceY + dodgeY + 0.012 * Math.sin(t * 2.1 * webSlow) - keyed.y * 0.003 + (slot.charging ? 0.025 : 0) - guardBrace * 0.04,
        bz - keyed.x * 0.006 + heroLungeZ - guardBrace * 0.14,
      )
      root.current.rotation.set(
        basePitch + heroWindPitch + guardBrace * 0.12,
        (slot.spin ? baseYaw + Math.sin(t * 0.7) * 0.42 : baseYaw) + danceYaw + heroWindYaw + dodgeYaw,
        0.010 * Math.sin(t * 1.6) + (keyed.r * Math.PI) / 180 + stunWobble + danceRoll + dodgeRoll,
      )
      armRRef.current.rotation.set(
        idleBreathArm + armRPitch + danceArmR + cheerArm - chargeRaise,
        armRYaw,
        armRRoll + (dancing ? 0.24 : 0),
      )
      armLRef.current.rotation.set(
        -idleBreathArm + armLPitch + danceArmL + cheerArm * 0.85 - chargeRaise * 0.65 - (weapon === 'shield' ? 0.35 : 0),
        armLYaw + (weapon === 'shield' ? 0.28 : 0),
        armLRoll - (dancing ? 0.24 : 0),
      )
      hand.current.rotation.set(weaponWristPitch, 0, 0)
    } else {
      root.current.scale.setScalar(s)
      root.current.position.set(bx, by, bz)
      root.current.rotation.set(basePitch, baseYaw, 0)
      armRRef.current.rotation.set(0, 0, 0)
      armLRef.current.rotation.set(0, 0, 0)
      hand.current.rotation.set(0, 0, 0)
    }

    if (bowGrip.current) bowGrip.current.quaternion.copy(armLRef.current.quaternion).invert()

    // Active 3D Wing Flapping Animation (stops cleanly when dead/frozen/knocked down!)
    if (wingL.current && wingR.current) {
      const still = reducedMotion || slot.frozen || slot.knockedDown || slot.fallen
      const speed = slot.charging || cheering ? 7.8 : slot.webbed ? 2.1 : 4.2
      const amp = slot.charging || cheering ? 0.48 : 0.30
      const flap = still ? 0 : Math.sin(t * speed) * amp
      wingL.current.rotation.set(0, 0.24 + flap, -flap * 0.28)
      wingR.current.rotation.set(0, -0.24 - flap, flap * 0.28)
    }

    // Lively expressive 3D Tail Wagging & Swishing Animation!
    if (tailRef.current) {
      const still = reducedMotion || slot.frozen || slot.knockedDown || slot.fallen
      const wagSpeed = slot.charging || cheering ? 8.4 : slot.webbed ? 2.2 : 4.6
      const wagAmp = slot.charging || cheering ? 0.56 : 0.40
      const wagY = still ? 0 : Math.sin(t * wagSpeed) * wagAmp + Math.sin(t * wagSpeed * 2.0) * 0.08
      const wagX = still ? 0 : 0.08 + Math.cos(t * wagSpeed) * 0.14
      const wagZ = still ? 0 : Math.sin(t * wagSpeed + 0.7) * 0.16
      tailRef.current.rotation.set(wagX, wagY, wagZ)
    }

    hurtRef.current = hurtAge >= 0 && hurtAge < 0.45 ? Math.exp(-hurtAge * 7.5) : 0
    deadRef.current = slot.fallen ? Math.min(1, fp * 1.25) : 0
    frozenRef.current = slot.frozen && !slot.fallen ? 1.0 : 0
    webbedRef.current = slot.webbed && !slot.fallen ? 1.0 : 0
    burningRef.current = slot.burning && !slot.fallen ? 1.0 : 0
    guardingRef.current = slot.fallen ? 0 : guardBrace
  })

  function part(id: string | null, itemId?: string | null) {
    return id && id in manifest ? (
      <Splat
        part={id as Part}
        itemId={itemId ?? undefined}
        data={data}
        idPass={idPass}
        pixelRows={pixelRows}
        dead={deadRef}
        strike={hurtRef}
        frozen={frozenRef}
        webbed={webbedRef}
        burning={burningRef}
        guarding={guardingRef}
      />
    ) : null
  }

  const isLilith = slot.draft.hero?.name === 'Lilith'
  const baseBodyPart: Part = isLilith && 'hero_lilith' in manifest ? ('hero_lilith' as Part) : 'hero'
  const isTankShield = weapon === 'shield'
  const isBow = weapon === 'bow'

  return (
    <group ref={root} position={slot.position} rotation-y={slot.yaw} scale={slot.scale}>
      <Splat
        part={baseBodyPart}
        data={data}
        idPass={idPass}
        pixelRows={pixelRows}
        dead={deadRef}
        strike={hurtRef}
        frozen={frozenRef}
        webbed={webbedRef}
        burning={burningRef}
        guarding={guardingRef}
        outfitId={slot.draft.parts.clothing}
        itemId={slot.draft.parts.clothing ?? undefined}
        hairColor={isLilith ? '#ffffff' : hairColor}
      />
      <group position={sockets.head}>{part(slot.draft.parts.ears, slot.draft.parts.ears)}</group>
      {wings && (
        <>
          <group ref={wingL} position={sockets.wingL}>{part(`${wings}_l`, wings)}</group>
          <group ref={wingR} position={sockets.wingR}>{part(`${wings}_r`, wings)}</group>
        </>
      )}
      <group position={sockets.body}>{part(slot.draft.parts.clothing, slot.draft.parts.clothing)}</group>
      <group ref={tailRef} position={sockets.tail}>{part(slot.draft.parts.tail, slot.draft.parts.tail)}</group>
      <group position={sockets.eyes}>{part(eyePart, slot.draft.parts.glasses)}</group>
      {/* Articulated Right Arm + Sculpted Hand with Fingers + Main-Hand Weapon */}
      <group ref={armRRef} position={sockets.shoulderR}>
        {part(isLilith ? 'lilith_arm_r' : 'hero_arm_r')}
        <group ref={hand} position={sockets.handLocal}>
          {!isBow && part(isTankShield ? 'tank_sword' : weapon, slot.draft.weapon)}
        </group>
      </group>
      {/* Articulated Left Arm + Sculpted Hand with Fingers + Off-Hand Riimukilpi Shield */}
      <group ref={armLRef} position={sockets.shoulderL}>
        {part(isLilith ? 'lilith_arm_l' : 'hero_arm_l')}
        {isTankShield && <group position={sockets.offhandLocal}>{part('shield', slot.draft.weapon)}</group>}
        {isBow && <group ref={bowGrip} position={sockets.offhandLocal}>{part('bow', slot.draft.weapon)}</group>}
      </group>
      {slot.stunned && !slot.fallen && <StunStars idPass={idPass} pixelRows={pixelRows} />}
    </group>
  )
}

function PracticeDummyActor({
  spec,
  data,
  idPass,
  pixelRows,
  reducedMotion,
}: {
  spec: PracticeDummySpec
  data: ArrayBuffer
  idPass: { value: number }
  pixelRows: { value: number }
  reducedMotion: boolean
}) {
  const grp = useRef<Group>(null)
  const hitRecoil = useRef(0)
  const [px, py, pz] = spec.position
  const yaw = spec.yaw ?? -1.1
  const sc = spec.scale ?? 0.34

  useFrame(({ clock }) => {
    if (!grp.current) return
    const age = spec.hitAt ? (performance.now() - spec.hitAt) / 1000 : 99
    const hit = age >= 0 && age < 0.55 ? Math.exp(-age * 7.0) : 0
    hitRecoil.current = hit
    const idle = reducedMotion ? 0 : Math.sin(clock.elapsedTime * 2.1) * 0.025
    grp.current.position.set(px + hit * 0.10, py + idle, pz)
    grp.current.rotation.set(0, yaw, -hit * 0.22)
  })

  return (
    <group ref={grp} position={spec.position} rotation-y={yaw} scale={sc}>
      <Splat part="warden" data={data} idPass={idPass} pixelRows={pixelRows} strike={hitRecoil} liveColor="#4bf7c8" />
      <group position={[-0.52, 1.58, -0.44]}>
        <Splat part="warden_arm_l" data={data} idPass={idPass} pixelRows={pixelRows} strike={hitRecoil} liveColor="#4bf7c8" />
      </group>
      <group position={[0.52, 1.58, -0.44]}>
        <Splat part="warden_arm_r" data={data} idPass={idPass} pixelRows={pixelRows} strike={hitRecoil} liveColor="#4bf7c8" />
      </group>
      <group position={[0, 1.66, 0.26]}>
        <Splat part="warden_jaw" data={data} idPass={idPass} pixelRows={pixelRows} strike={hitRecoil} liveColor="#4bf7c8" />
      </group>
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
  bossTargetX = 0,
  bossSweepAt = -Infinity,
  bossBreathAt = -Infinity,
  bossWebAt = -Infinity,
  bossBiteAt = -Infinity,
  bossWebRainAt = -Infinity,
  bossEmberCleaveAt = -Infinity,
  bossEmberBurnAt = -Infinity,
  bossEmberNovaAt = -Infinity,
  bossShatterAt,
  chestOpenAt = -Infinity,
  practiceDummy,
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
  bossTargetX?: number
  bossSweepAt?: number
  bossBreathAt?: number
  bossWebAt?: number
  bossBiteAt?: number
  bossWebRainAt?: number
  bossEmberCleaveAt?: number
  bossEmberBurnAt?: number
  bossEmberNovaAt?: number
  bossShatterAt: number
  chestOpenAt?: number
  practiceDummy?: PracticeDummySpec
  showBoss: boolean
  reducedMotion: boolean
  idPass: { value: number }
  pixelRows: { value: number }
}) {
  const anglerJawRef = useRef<Group>(null)
  const anglerFinL = useRef<Group>(null)
  const anglerFinR = useRef<Group>(null)
  const waspWingL = useRef<Group>(null)
  const waspWingR = useRef<Group>(null)
  const waspStingRef = useRef<Group>(null)
  const chestGroupRef = useRef<Group>(null)
  const chestLidRef = useRef<Group>(null)
  const data = useLoader(FileLoader, SPLAT_URL, (l) => l.setResponseType('arraybuffer')) as ArrayBuffer
  useEffect(() => {
    const preset = HERO_LIGHT_PRESETS[showBoss ? bossId : 'studio'] ?? HERO_LIGHT_PRESETS.studio
    heroLight.uKeyCol.value.set(preset.key)
    heroLight.uAmbCol.value.set(preset.amb)
    heroLight.uRimCol.value.set(preset.rim)
  }, [bossId, showBoss])
  const boss = useRef<Group>(null)
  const armL = useRef<Group>(null)
  const armR = useRef<Group>(null)
  const jaw = useRef<Group>(null)
  const wardenLegL = useRef<Group>(null)
  const wardenLegR = useRef<Group>(null)
  const spiderLegsA = useRef<Group>(null)
  const spiderLegsB = useRef<Group>(null)
  const spiderFangL = useRef<Group>(null)
  const spiderFangR = useRef<Group>(null)
  const emberSwordR = useRef<Group>(null)
  const emberArmL = useRef<Group>(null)
  const emberLegL = useRef<Group>(null)
  const emberLegR = useRef<Group>(null)
  const walkPhase = useRef(0)
  const prevMove = useRef({ x: 0, z: 0, yaw: 0 })
  const crumble = useRef(0)
  const recoil = useRef(0)

  useFrame(({ clock }, rawDt) => {
    if (!boss.current || !showBoss) return
    const dt = Math.min(0.08, Math.max(0.004, rawDt))
    const t = clock.elapsedTime
    const now = performance.now()
    const hitAge = (now - bossHitAt) / 1000
    const atkAge = (now - bossAttackAt) / 1000
    const sweepAge = (now - bossSweepAt) / 1000
    const breathAge = (now - bossBreathAt) / 1000
    const webAge = (now - bossWebAt) / 1000
    const biteAge = (now - bossBiteAt) / 1000
    const rainAge = (now - bossWebRainAt) / 1000
    const emberCleaveAge = (now - bossEmberCleaveAt) / 1000
    const emberBurnAge = (now - bossEmberBurnAt) / 1000
    const emberNovaAge = (now - bossEmberNovaAt) / 1000
    const shatterAge = (now - bossShatterAt) / 1000

    const testShatter = shatterAge >= 0 && shatterAge < 3.0
    crumble.current = testShatter ? Math.min(1.6, shatterAge) : bossHealth <= 0 ? Math.min(1.6, Math.max(0, hitAge - 0.15)) : 0
    recoil.current = hitAge >= 0 && hitAge < 0.48 ? Math.exp(-hitAge * 7.2) : 0

    // Aim delta toward target hero (clamped cleanly so boss stays grounded on plinth)
    const aimYaw = Math.max(-0.55, Math.min(0.55, Math.atan2(bossTargetX, 3.0) - BOSS_YAW))

    // Attack 1 (Luuvartija): Slow dramatic wind-up (0..0.72s) -> explosive full-speed SMASH (0.72..0.90s) -> hold (0.90..1.35s) -> recover (1.35..1.95s)!
    let slamPitch = 0
    let slamArmReachZ = 0
    let slamArmPullIn = 0
    let bodyPitch = 0
    let lungeZ = 0
    let lungeX = 0
    let liftY = 0
    let bodyYawTwist = 0
    if (!reducedMotion && atkAge >= 0 && atkAge < 1.95) {
      if (atkAge < 0.72) {
        const u = atkAge / 0.72
        const ease = 1 - (1 - u) ** 2.2
        const tremble = u > 0.75 ? Math.sin(atkAge * 42) * 0.035 : 0
        slamPitch = -1.32 * ease + tremble
        bodyPitch = -0.15 * ease
        lungeZ = 0.24 * ease
        lungeX = bossTargetX * 0.25 * ease
        bodyYawTwist = aimYaw * ease
      } else if (atkAge < 0.90) {
        const u = (atkAge - 0.72) / 0.18
        const slamEase = u * u
        // Stops cleanly at -0.05 rad (fist flush at hero height y ~ 0.13, NEVER dipping under floor!)
        slamPitch = -1.32 + 1.27 * slamEase
        slamArmReachZ = 0.76 * slamEase
        slamArmPullIn = 0.44 * slamEase
        bodyPitch = -0.15 + 0.24 * slamEase
        lungeZ = 0.24 + 1.02 * slamEase
        lungeX = bossTargetX * (0.25 + 0.48 * slamEase)
        bodyYawTwist = aimYaw
      } else if (atkAge < 1.35) {
        slamPitch = -0.05
        slamArmReachZ = 0.76
        slamArmPullIn = 0.44
        bodyPitch = 0.09
        lungeZ = 1.26
        lungeX = bossTargetX * 0.73
        bodyYawTwist = aimYaw
      } else {
        const u = (atkAge - 1.35) / 0.60
        const ease = 1 - (1 - u) ** 2
        slamPitch = -0.05 * (1 - ease)
        slamArmReachZ = 0.76 * (1 - ease)
        slamArmPullIn = 0.44 * (1 - ease)
        bodyPitch = 0.09 * (1 - ease)
        lungeZ = 1.26 * (1 - ease)
        lungeX = bossTargetX * 0.73 * (1 - ease)
        bodyYawTwist = aimYaw * (1 - ease)
      }
    }

    // Attack 2 (Luuvartija): Slow tense pull-back wind-up (0..0.72s) -> fast arena-wide claw rake (0.72..1.04s) -> recover (1.04..1.92s)!
    let sweepYawR = 0
    let sweepPitchR = 0
    let sweepRollR = 0
    let sweepReachZ = 0
    if (!reducedMotion && sweepAge >= 0 && sweepAge < 1.92) {
      if (sweepAge < 0.72) {
        const u = sweepAge / 0.72
        const ease = 1 - (1 - u) ** 2.2
        sweepYawR = -1.24 * ease
        sweepPitchR = -0.58 * ease
        sweepRollR = 0.36 * ease
        bodyYawTwist += -0.28 * ease
        lungeZ = Math.max(lungeZ, 0.30 * ease)
      } else if (sweepAge < 1.04) {
        const u = (sweepAge - 0.72) / 0.32
        const ease = u * u * (3 - 2 * u)
        sweepYawR = -1.24 + 2.54 * ease
        sweepPitchR = -0.58 + 0.40 * ease
        sweepRollR = 0.36 - 0.54 * ease
        sweepReachZ = 0.72 * Math.sin(u * Math.PI)
        bodyYawTwist += -0.28 + 0.62 * ease
        lungeZ = Math.max(lungeZ, 0.30 + 0.76 * Math.sin(u * Math.PI))
      } else {
        const u = (sweepAge - 1.04) / 0.88
        const ease = 1 - (1 - u) ** 2
        sweepYawR = 1.30 * (1 - ease)
        sweepPitchR = -0.18 * (1 - ease)
        sweepRollR = -0.18 * (1 - ease)
        bodyYawTwist += 0.34 * (1 - ease)
        lungeZ = Math.max(lungeZ, 0.30 * (1 - ease))
      }
    }

    // Attack 3 (Luuvartija): Articulated Jaw-Open Frost Breath
    let jawOpen = reducedMotion ? 0 : 0.04 + Math.sin(t * 1.8) * 0.025
    let breathTilt = 0
    if (!reducedMotion && breathAge >= 0 && breathAge < 2.05) {
      if (breathAge < 0.38) {
        const u = breathAge / 0.38
        jawOpen = 0.62 * u
        breathTilt = -0.14 * u
        bodyYawTwist += aimYaw * u
      } else if (breathAge < 1.65) {
        jawOpen = 0.64 + Math.sin(breathAge * 26) * 0.05
        breathTilt = 0.06
        bodyYawTwist += aimYaw
      } else {
        const u = (breathAge - 1.65) / 0.40
        jawOpen = 0.64 * (1 - u)
        breathTilt = 0.06 * (1 - u)
        bodyYawTwist += aimYaw * (1 - u)
      }
    }

    // Varjolukki Skill 1: Seittilaukaus — SPINS 180° around and fires silk web from abdomen!
    if (!reducedMotion && bossId === 'spider' && webAge >= 0 && webAge < 1.65) {
      if (webAge < 0.38) {
        const u = webAge / 0.38
        const ease = u * u * (3 - 2 * u)
        bodyYawTwist += (Math.PI + aimYaw) * ease
        bodyPitch += -0.22 * ease
      } else if (webAge < 1.20) {
        const recoilKick = Math.sin((webAge - 0.38) * 16) * 0.06
        bodyYawTwist += Math.PI + aimYaw
        bodyPitch += -0.24 + recoilKick
        lungeZ += -0.12 * Math.max(0, Math.sin((webAge - 0.38) * 7))
      } else {
        const u = (webAge - 1.20) / 0.45
        const ease = 1 - u * u * (3 - 2 * u)
        bodyYawTwist += (Math.PI + aimYaw) * ease
        bodyPitch += -0.22 * ease
      }
    }

    // Varjolukki Skill 2: Myrkkypurema — crouches and LUNGES rapidly onto the target hero to bite!
    if (!reducedMotion && bossId === 'spider' && biteAge >= 0 && biteAge < 1.25) {
      if (biteAge < 0.30) {
        const u = biteAge / 0.30
        const ease = 1 - (1 - u) ** 2
        lungeZ += -0.24 * ease
        liftY += -0.10 * ease
        bodyYawTwist += aimYaw * ease
      } else if (biteAge < 0.56) {
        const u = (biteAge - 0.30) / 0.26
        const ease = u * u
        lungeZ += -0.24 + 2.02 * ease
        lungeX += bossTargetX * 0.72 * ease
        liftY += -0.10 + 0.14 * Math.sin(u * Math.PI)
        bodyPitch += 0.30 * ease
        bodyYawTwist += aimYaw
      } else if (biteAge < 0.74) {
        lungeZ += 1.78
        lungeX += bossTargetX * 0.72
        bodyPitch += 0.32 + Math.sin(biteAge * 40) * 0.05
        bodyYawTwist += aimYaw
      } else {
        const u = (biteAge - 0.74) / 0.51
        const ease = 1 - (1 - u) ** 2
        lungeZ += 1.78 * (1 - ease)
        lungeX += bossTargetX * 0.72 * (1 - ease)
        bodyPitch += 0.30 * (1 - ease)
        bodyYawTwist += aimYaw * (1 - ease)
      }
    }

    // Varjolukki Special: Seittisade — rears up high while webs & venom needles rain from the sky!
    if (!reducedMotion && bossId === 'spider' && rainAge >= 0 && rainAge < 1.95) {
      if (rainAge < 0.42) {
        const u = rainAge / 0.42
        const ease = 1 - (1 - u) ** 2
        bodyPitch += -0.36 * ease
        liftY += 0.24 * ease
      } else if (rainAge < 1.48) {
        bodyPitch += -0.36 + Math.sin(rainAge * 24) * 0.04
        liftY += 0.24 + Math.sin(rainAge * 18) * 0.03
      } else {
        const u = (rainAge - 1.48) / 0.47
        const ease = 1 - (1 - u) ** 2
        bodyPitch += -0.36 * (1 - ease)
        liftY += 0.24 * (1 - ease)
      }
    }

    // Tuhkakuningas (ember) Skill 1: Slow dramatic obsidian greatsword raise (0..0.74s) -> full-speed molten cleave (0.74..0.94s)!
    let emberSwordPitch = 0
    let emberSwordRoll = 0
    let emberArmLPitch = 0
    let emberArmLRoll = 0
    if (!reducedMotion && bossId === 'ember' && emberCleaveAge >= 0 && emberCleaveAge < 1.92) {
      if (emberCleaveAge < 0.74) {
        const u = emberCleaveAge / 0.74
        const ease = 1 - (1 - u) ** 2.2
        emberSwordPitch = -1.38 * ease
        emberSwordRoll = 0.24 * ease
        bodyPitch += -0.18 * ease
        lungeZ += 0.30 * ease
        lungeX += bossTargetX * 0.28 * ease
        bodyYawTwist += aimYaw * ease
      } else if (emberCleaveAge < 0.94) {
        const u = (emberCleaveAge - 0.74) / 0.20
        const slamEase = u * u
        // Stops cleanly above tabletop at +0.34 rad so blazing blade hits hero cleanly!
        emberSwordPitch = -1.38 + 1.72 * slamEase
        emberSwordRoll = 0.24 - 0.36 * slamEase
        bodyPitch += -0.18 + 0.32 * slamEase
        lungeZ += 0.30 + 1.10 * slamEase
        lungeX += bossTargetX * (0.28 + 0.46 * slamEase)
        bodyYawTwist += aimYaw
      } else if (emberCleaveAge < 1.38) {
        emberSwordPitch = 0.34
        emberSwordRoll = -0.12
        bodyPitch += 0.14
        lungeZ += 1.40
        lungeX += bossTargetX * 0.74
        bodyYawTwist += aimYaw
      } else {
        const u = (emberCleaveAge - 1.38) / 0.54
        const ease = 1 - (1 - u) ** 2
        emberSwordPitch = 0.34 * (1 - ease)
        emberSwordRoll = -0.12 * (1 - ease)
        bodyPitch += 0.14 * (1 - ease)
        lungeZ += 1.40 * (1 - ease)
        lungeX += bossTargetX * 0.74 * (1 - ease)
        bodyYawTwist += aimYaw * (1 - ease)
      }
    }

    // Tuhkakuningas (ember) Skill 2: Polttomerkki — thrusts glowing left magma gauntlet forward to brand hero!
    if (!reducedMotion && bossId === 'ember' && emberBurnAge >= 0 && emberBurnAge < 1.35) {
      const wave = emberBurnAge < 0.38 ? emberBurnAge / 0.38 : emberBurnAge < 0.88 ? 1 : 1 - (emberBurnAge - 0.88) / 0.47
      emberArmLPitch = -0.92 * wave
      emberArmLRoll = -0.18 * wave
      bodyYawTwist += (aimYaw + 0.18) * wave
      lungeZ += 0.42 * wave
    }

    // Tuhkakuningas (ember) Skill 3: Tulimyrsky (AoE) — spreads both blazing arms skyward and triggers volcanic nova!
    if (!reducedMotion && bossId === 'ember' && emberNovaAge >= 0 && emberNovaAge < 1.85) {
      const wave = emberNovaAge < 0.44 ? emberNovaAge / 0.44 : emberNovaAge < 1.35 ? 1 : 1 - (emberNovaAge - 1.35) / 0.50
      emberSwordPitch = -0.98 * wave
      emberSwordRoll = 0.48 * wave
      emberArmLPitch = -1.04 * wave
      emberArmLRoll = -0.46 * wave
      bodyPitch += -0.22 * wave
      liftY += 0.18 * wave
    }

    // Real walking gait & platform step-down: bosses stand ON TOP of their stone plinth (NEVER sunk inside!)
    // and step smoothly down onto the arena floor with articulated leg strides when walking out to strike!
    const daisY = bossId === 'spider' ? 0.068 : 0.20
    const offPlinthT = Math.max(0, Math.min(1, (lungeZ - 0.14) / 0.56))
    const groundY = daisY * (1 - offPlinthT * offPlinthT * (3 - 2 * offPlinthT))

    const moveDist = Math.hypot(lungeX - prevMove.current.x, lungeZ - prevMove.current.z)
    const turnDist = Math.abs(bodyYawTwist - prevMove.current.yaw) * 0.45
    prevMove.current.x = lungeX
    prevMove.current.z = lungeZ
    prevMove.current.yaw = bodyYawTwist

    const walkSpeed = (moveDist + turnDist) / dt
    const walkActive = reducedMotion ? 0 : Math.min(1, walkSpeed / 1.1)
    if (!reducedMotion && walkActive > 0.02) {
      walkPhase.current += (bossId === 'spider' ? 14.5 : 8.2) * dt * Math.max(0.55, Math.min(2.4, walkSpeed * 0.55))
    }
    const stride = Math.sin(walkPhase.current) * walkActive
    const stepBob = Math.abs(Math.sin(walkPhase.current)) * (bossId === 'spider' ? 0.045 : 0.068) * walkActive
    const walkRoll = Math.sin(walkPhase.current) * (bossId === 'spider' ? 0.032 : 0.052) * walkActive

    // ONLY the living boss body moves — the graveyard/cavern/volcanic arena stays 100% anchored and still!
    boss.current.position.set(
      BOSS_POS[0] + lungeX,
      BOSS_POS[1] + groundY + liftY + stepBob + (reducedMotion ? 0 : Math.sin(t * 1.35) * 0.010 * (1 - walkActive)),
      BOSS_POS[2] + lungeZ,
    )
    boss.current.rotation.set(
      reducedMotion ? 0 : -recoil.current * 0.11 + bodyPitch + breathTilt,
      BOSS_YAW + bodyYawTwist,
      reducedMotion ? 0 : Math.sin(t * 1.0) * 0.008 * (1 - walkActive) + walkRoll,
    )

    if (armL.current && armR.current) {
      const idleL = reducedMotion ? 0 : Math.sin(t * 1.4) * 0.025
      const idleR = reducedMotion ? 0 : Math.sin(t * 1.4 + 0.9) * 0.025
      const useL = bossSlamArm === 'left' || bossSlamArm === 'both'
      const useR = bossSlamArm === 'right' || bossSlamArm === 'both'
      const braceBreath = breathAge >= 0 && breathAge < 1.95 ? -0.22 : 0
      const armStrideL = !useL || slamPitch === 0 ? -stride * 0.36 : 0
      const armStrideR = (!useR || slamPitch === 0) && sweepPitchR === 0 ? stride * 0.36 : 0
      armL.current.position.set(
        -0.52 + (useL ? slamArmPullIn : 0),
        1.58 + Math.max(0, -stride) * 0.06,
        -0.44 + (useL ? slamArmReachZ : 0),
      )
      armR.current.position.set(
        0.52 - (useR ? slamArmPullIn : 0),
        1.58 + Math.max(0, stride) * 0.06,
        -0.44 + (useR ? slamArmReachZ : 0) + sweepReachZ,
      )
      armL.current.rotation.set(
        idleL + (useL ? slamPitch : 0) + braceBreath + armStrideL,
        0,
        useL && slamPitch < 0 ? -0.22 * (-slamPitch / 1.14) : 0,
      )
      armR.current.rotation.set(
        idleR + (useR ? slamPitch : 0) + sweepPitchR + braceBreath + armStrideR,
        sweepYawR,
        (useR && slamPitch < 0 ? 0.22 * (-slamPitch / 1.14) : 0) + sweepRollR,
      )
    }
    if (wardenLegL.current && wardenLegR.current) {
      wardenLegL.current.rotation.set(stride * 0.56, 0, 0)
      wardenLegR.current.rotation.set(-stride * 0.56, 0, 0)
      wardenLegL.current.position.set(-0.26, 0.50 + Math.max(0, stride) * 0.09, -0.74)
      wardenLegR.current.position.set(0.26, 0.50 + Math.max(0, -stride) * 0.09, -0.74)
    }
    if (spiderLegsA.current && spiderLegsB.current) {
      const rearLift = !reducedMotion && bossId === 'spider' && rainAge >= 0 && rainAge < 1.95 ? Math.sin(Math.min(1, rainAge / 1.95) * Math.PI) * 0.16 : 0
      spiderLegsA.current.rotation.set(stride * 0.24 - rearLift, stride * 0.16, Math.cos(walkPhase.current) * 0.06 * walkActive)
      spiderLegsB.current.rotation.set(-stride * 0.24 - rearLift, -stride * 0.16, -Math.cos(walkPhase.current) * 0.06 * walkActive)
      spiderLegsA.current.position.set(0, 0.96 + Math.max(0, stride) * 0.12, 0.04)
      spiderLegsB.current.position.set(0, 0.96 + Math.max(0, -stride) * 0.12, 0.04)
    }
    if (spiderFangL.current && spiderFangR.current) {
      let fangSpread = reducedMotion ? 0 : Math.sin(t * 3.1) * 0.06
      let fangPitch = reducedMotion ? 0 : Math.cos(t * 3.1) * 0.04
      if (!reducedMotion && bossId === 'spider' && biteAge >= 0 && biteAge < 1.25) {
        if (biteAge < 0.44) {
          // Spread venomous fangs WIDE open as Varjolukki rushes forward to strike!
          const u = biteAge / 0.44
          const ease = 1 - (1 - u) ** 2
          fangSpread = 0.68 * ease
          fangPitch = -0.34 * ease
        } else if (biteAge < 0.78) {
          // Violent rapid double-chomp snapping fangs shut right into the target hero!
          const chomp = Math.sin((biteAge - 0.44) * 32)
          fangSpread = -0.24 + Math.max(0, chomp) * 0.48
          fangPitch = 0.44 - Math.max(0, chomp) * 0.28
        } else {
          const u = (biteAge - 0.78) / 0.47
          const ease = 1 - u
          fangSpread = -0.18 * ease
          fangPitch = 0.25 * ease
        }
      }
      spiderFangL.current.rotation.set(fangPitch, -fangSpread * 0.55, -fangSpread)
      spiderFangR.current.rotation.set(fangPitch, fangSpread * 0.55, fangSpread)
    }
    if (emberSwordR.current && emberArmL.current) {
      const idleS = reducedMotion ? 0 : Math.sin(t * 1.5) * 0.03
      const armWalk = emberSwordPitch === 0 && emberArmLPitch === 0 ? stride * 0.22 : 0
      emberSwordR.current.rotation.set(idleS + emberSwordPitch - armWalk, 0, emberSwordRoll)
      emberArmL.current.rotation.set(-idleS + emberArmLPitch + armWalk, 0, emberArmLRoll)
    }
    if (emberLegL.current && emberLegR.current) {
      emberLegL.current.rotation.set(stride * 0.58, 0, 0)
      emberLegR.current.rotation.set(-stride * 0.58, 0, 0)
      emberLegL.current.position.set(-0.28, 0.92 + Math.max(0, stride) * 0.08, -0.12)
      emberLegR.current.position.set(0.28, 0.92 + Math.max(0, -stride) * 0.08, -0.12)
    }
    if (jaw.current) {
      jaw.current.rotation.set(jawOpen, 0, 0)
    }
    if (anglerJawRef.current) {
      const atkAge = (now - bossAttackAt) / 1000
      const chomp =
        !reducedMotion && atkAge >= 0 && atkAge < 1.0
          ? Math.abs(Math.sin(atkAge * 14)) * 0.58
          : reducedMotion
            ? 0
            : 0.1 + Math.sin(t * 2.2) * 0.08
      anglerJawRef.current.rotation.set(chomp, 0, 0)
    }
    if (anglerFinL.current && anglerFinR.current) {
      const wave = reducedMotion ? 0 : Math.sin(t * 3.8) * 0.28
      anglerFinL.current.rotation.set(0, wave, wave * 0.4)
      anglerFinR.current.rotation.set(0, -wave, -wave * 0.4)
    }
    if (waspWingL.current && waspWingR.current) {
      const buzz = reducedMotion ? 0 : Math.sin(t * 36) * 0.42
      waspWingL.current.rotation.set(0.1, buzz * 0.3, buzz)
      waspWingR.current.rotation.set(0.1, -buzz * 0.3, -buzz)
    }
    if (waspStingRef.current) {
      const atkAge = (now - bossAttackAt) / 1000
      const thrust = !reducedMotion && atkAge >= 0 && atkAge < 1.1 ? Math.sin((atkAge / 1.1) * Math.PI) * 0.65 : 0
      waspStingRef.current.rotation.set(-thrust, 0, 0)
    }
    if (chestGroupRef.current && chestLidRef.current) {
      const cAge = Number.isFinite(chestOpenAt) ? Math.max(0, (now - chestOpenAt) / 1000) : -1
      if (cAge >= 0) {
        const dropIn = Math.min(1, cAge / 0.45)
        const bounce = dropIn < 0.7 ? (dropIn / 0.7) ** 2 : 1 - Math.sin(((dropIn - 0.7) / 0.3) * Math.PI) * 0.14
        chestGroupRef.current.position.set(BOSS_POS[0], BOSS_POS[1] + 0.18 + (1 - bounce) * 1.4, BOSS_POS[2] + 0.15)
        const openU = Math.max(0, Math.min(1, (cAge - 0.38) / 0.55))
        const openEase = 1 - (1 - openU) ** 3
        chestLidRef.current.rotation.set(-1.82 * openEase, 0, 0)
      }
    }
  })

  const bossGlow =
    bossId === 'warden'
      ? '#4bf7c8'
      : bossId === 'ember'
        ? '#ff7c24'
        : bossId === 'angler'
          ? '#38f0ff'
          : bossId === 'wasp'
            ? '#ffe044'
            : '#ff4c98'
  const bossScale = bossId === 'spider' ? 0.96 : 1.0
  const arenaPart: Part =
    bossId === 'spider'
      ? 'spider_arena'
      : bossId === 'ember'
        ? 'ember_arena'
        : bossId === 'angler'
          ? 'angler_arena'
          : bossId === 'wasp'
            ? 'wasp_arena'
            : 'warden_arena'
  const chestVisible = Number.isFinite(chestOpenAt) && bossHealth <= 0
  const hideDeadBoss = chestVisible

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
      {practiceDummy && (
        <PracticeDummyActor
          spec={practiceDummy}
          data={data}
          idPass={idPass}
          pixelRows={pixelRows}
          reducedMotion={reducedMotion}
        />
      )}
      {showBoss && (
        <>
          <group position={BOSS_POS} rotation-y={BOSS_YAW} scale={bossScale}>
            <Splat part={arenaPart} data={data} idPass={idPass} pixelRows={pixelRows} liveColor={bossGlow} />
          </group>
          {!hideDeadBoss && (
            <group ref={boss} position={[BOSS_POS[0], BOSS_POS[1] + (bossId === 'spider' ? 0.068 : 0.20), BOSS_POS[2]]} rotation-y={BOSS_YAW} scale={bossScale}>
              <Splat part={bossId === 'iki-turso' ? 'angler' : bossId} data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
              {bossId === 'warden' && (
                <>
                  <group ref={armL} position={[-0.52, 1.58, -0.44]}>
                    <Splat part="warden_arm_l" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={armR} position={[0.52, 1.58, -0.44]}>
                    <Splat part="warden_arm_r" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={wardenLegL} position={[-0.26, 0.50, -0.74]}>
                    <Splat part="warden_leg_l" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={wardenLegR} position={[0.26, 0.50, -0.74]}>
                    <Splat part="warden_leg_r" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={jaw} position={[0, 1.66, 0.26]}>
                    <Splat part="warden_jaw" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                </>
              )}
              {bossId === 'spider' && (
                <>
                  <group ref={spiderLegsA} position={[0, 0.96, 0.04]}>
                    <Splat part="spider_legs_a" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={spiderLegsB} position={[0, 0.96, 0.04]}>
                    <Splat part="spider_legs_b" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={spiderFangL} position={[-0.14, 0.88, 0.44]}>
                    <Splat part="spider_fang_l" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={spiderFangR} position={[0.14, 0.88, 0.44]}>
                    <Splat part="spider_fang_r" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                </>
              )}
              {bossId === 'ember' && (
                <>
                  <group ref={emberArmL} position={[-0.66, 1.92, -0.22]}>
                    <Splat part="ember_arm_l" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={emberSwordR} position={[0.66, 1.92, -0.22]}>
                    <Splat part="ember_sword_r" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={emberLegL} position={[-0.28, 0.92, -0.12]}>
                    <Splat part="ember_leg_l" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={emberLegR} position={[0.28, 0.92, -0.12]}>
                    <Splat part="ember_leg_r" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                </>
              )}
              {bossId === 'angler' && (
                <>
                  <group ref={anglerJawRef} position={[0, 1.06, 0.18]}>
                    <Splat part="angler_jaw" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={anglerFinL} position={[-0.64, 1.18, -0.08]}>
                    <Splat part="angler_fin_l" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={anglerFinR} position={[0.64, 1.18, -0.08]}>
                    <Splat part="angler_fin_r" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                </>
              )}
              {bossId === 'wasp' && (
                <>
                  <group ref={waspWingL} position={[-0.28, 1.88, -0.05]}>
                    <Splat part="wasp_wing_l" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={waspWingR} position={[0.28, 1.88, -0.05]}>
                    <Splat part="wasp_wing_r" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                  <group ref={waspStingRef} position={[0, 0.96, -0.96]}>
                    <Splat part="wasp_stinger" data={data} idPass={idPass} pixelRows={pixelRows} shatter={crumble} strike={recoil} liveColor={bossGlow} />
                  </group>
                </>
              )}
            </group>
          )}
          {chestVisible && (
            <group ref={chestGroupRef} position={[BOSS_POS[0], BOSS_POS[1] + 0.18, BOSS_POS[2] + 0.15]} rotation-y={0.28} scale={1.15}>
              <Splat part="chest_base" data={data} idPass={idPass} pixelRows={pixelRows} liveColor="#ffd866" />
              <group ref={chestLidRef} position={[0, 0.70, -0.44]}>
                <Splat part="chest_lid" data={data} idPass={idPass} pixelRows={pixelRows} liveColor="#ffd866" />
              </group>
            </group>
          )}
          <AmbientParticles bossId={bossId} idPass={idPass} pixelRows={pixelRows} reducedMotion={reducedMotion} />
        </>
      )}
    </>
  )
}

let sharedShadowTex: CanvasTexture | null = null
function getShadowTexture(): CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60)
  g.addColorStop(0, 'rgba(3, 5, 10, 0.78)')
  g.addColorStop(0.45, 'rgba(4, 7, 14, 0.48)')
  g.addColorStop(0.8, 'rgba(5, 8, 16, 0.14)')
  g.addColorStop(1, 'rgba(5, 8, 16, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  sharedShadowTex = new CanvasTexture(c)
  return sharedShadowTex
}

// Animated celebratory light-show beneath a victorious hero who won a loot pack!
function LootLightShow({
  position,
  kind,
  reducedMotion,
}: {
  position: [number, number, number]
  kind: 'equipment' | 'hero'
  reducedMotion: boolean
}) {
  const outerRing = useRef<Mesh>(null)
  const innerRing = useRef<Mesh>(null)
  const pillar = useRef<Mesh>(null)
  const motesRef = useRef<Group>(null)
  const mainCol = kind === 'hero' ? '#5ef6ff' : '#ffd85c'
  const glowCol = kind === 'hero' ? '#3ae8ff' : '#ffaa28'

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (reducedMotion) return
    if (outerRing.current) {
      const pulse = (t * 0.9) % 1
      const sc = 0.85 + pulse * 0.68
      outerRing.current.scale.set(sc, sc, 1)
      ;(outerRing.current.material as { opacity: number }).opacity = (1 - pulse) * 0.92
    }
    if (innerRing.current) {
      innerRing.current.rotation.z = t * 2.2
      const breath = 0.95 + Math.sin(t * 5.2) * 0.11
      innerRing.current.scale.set(breath, breath, 1)
    }
    if (pillar.current) {
      const shimmer = 0.16 + 0.12 * Math.sin(t * 6.4)
      ;(pillar.current.material as { opacity: number }).opacity = shimmer
      pillar.current.rotation.y = t * 1.4
      const sx = 0.92 + Math.sin(t * 4.1) * 0.12
      pillar.current.scale.set(sx, 0.95 + Math.sin(t * 3.2) * 0.12, sx)
    }
    if (motesRef.current) {
      motesRef.current.children.forEach((child, i) => {
        const phase = (t * 0.85 + i * 0.145) % 1
        const ang = t * 2.1 + i * ((Math.PI * 2) / 7)
        const r = 0.24 + Math.sin(phase * Math.PI) * 0.18
        child.position.set(Math.cos(ang) * r, 0.08 + phase * 1.38, Math.sin(ang) * r)
        const sc = Math.sin(phase * Math.PI) * 1.15
        child.scale.setScalar(Math.max(0.01, sc))
      })
    }
  })

  return (
    <group position={[position[0], 0.034, position[2]]}>
      <mesh ref={outerRing} rotation-x={-Math.PI / 2} renderOrder={7}>
        <ringGeometry args={[0.26, 0.44, 24]} />
        <meshBasicMaterial color={mainCol} transparent opacity={0.85} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={innerRing} rotation-x={-Math.PI / 2} position-y={0.004} renderOrder={7}>
        <ringGeometry args={[0.18, 0.34, 8]} />
        <meshBasicMaterial color={glowCol} transparent opacity={0.62} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={pillar} position-y={0.72} renderOrder={8}>
        <cylinderGeometry args={[0.20, 0.38, 1.44, 16, 1, true]} />
        <meshBasicMaterial color={mainCol} transparent opacity={0.22} toneMapped={false} depthWrite={false} />
      </mesh>
      <group ref={motesRef}>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} renderOrder={8}>
            <octahedronGeometry args={[0.042, 0]} />
            <meshBasicMaterial color={i % 2 === 0 ? '#ffffff' : mainCol} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function CastShadowBlob({
  position,
  radiusX,
  radiusZ,
  heightFactor = 1,
  opacity = 0.72,
  surfaceY,
  renderOrder = 2,
}: {
  position: [number, number, number]
  radiusX: number
  radiusZ: number
  heightFactor?: number
  opacity?: number
  surfaceY?: number
  renderOrder?: number
}) {
  const ref = useRef<Mesh>(null)
  const tex = useMemo(() => getShadowTexture(), [])
  const yBase = surfaceY ?? Math.max(0.023, position[1] + 0.018)
  useFrame(() => {
    if (!ref.current) return
    const cfg = getDevRenderSettings()
    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = Math.max(0.22, (cfg.lightElevation * Math.PI) / 180)
    const stretch = Math.min(2.1, 0.42 / Math.tan(el)) * heightFactor
    const ox = -Math.sin(az) * stretch * 0.42
    const oz = -Math.cos(az) * stretch * 0.42
    ref.current.position.set(position[0] + ox, yBase, position[2] + oz)
    ref.current.rotation.set(-Math.PI / 2, 0, -az)
    ref.current.scale.set(radiusX, radiusZ * (1 + stretch * 0.55), 1)
  })
  return (
    <mesh ref={ref} position={[position[0], yBase, position[2]]} rotation-x={-Math.PI / 2} renderOrder={renderOrder}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  )
}

export function InkActors({
  actors,
  bossId = 'warden',
  bossHealth = 100,
  bossHitAt = -Infinity,
  bossAttackAt = -Infinity,
  bossSlamArm = 'left',
  bossTargetX = 0,
  bossSweepAt = -Infinity,
  bossBreathAt = -Infinity,
  bossWebAt = -Infinity,
  bossBiteAt = -Infinity,
  bossWebRainAt = -Infinity,
  bossEmberCleaveAt = -Infinity,
  bossEmberBurnAt = -Infinity,
  bossEmberNovaAt = -Infinity,
  bossShatterAt = -Infinity,
  chestOpenAt = -Infinity,
  practiceDummy,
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
  bossTargetX?: number
  bossSweepAt?: number
  bossBreathAt?: number
  bossWebAt?: number
  bossBiteAt?: number
  bossWebRainAt?: number
  bossEmberCleaveAt?: number
  bossEmberBurnAt?: number
  bossEmberNovaAt?: number
  bossShatterAt?: number
  chestOpenAt?: number
  practiceDummy?: PracticeDummySpec
  showBoss?: boolean
  pixelRows?: number
  reducedMotion: boolean
}) {
  const offscreenScene = useMemo(() => new Scene(), [])
  const idPass = useMemo(() => ({ value: 0 }), [])
  const rtHeightUniform = useMemo(() => ({ value: Math.max(240, pixelRows) }), [])
  const ditherAnchor = useMemo(() => new Vector3(), [])
  const colorTarget = useMemo(
    () =>
      new WebGLRenderTarget(320, 320, {
        type: UnsignedByteType,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
        depthBuffer: true,
      }),
    [],
  )
  const idTarget = useMemo(
    () =>
      new WebGLRenderTarget(320, 320, {
        type: HalfFloatType,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
        depthBuffer: true,
      }),
    [],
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
          uArtRes: { value: new Vector2(320, 320) },
          uRtRes: { value: new Vector2(320, 320) },
          uSupersample: { value: 2 },
          uHardPixel: { value: 1 },
          uCamDitherOffset: { value: new Vector2(0, 0) },
          uDither: { value: 0.06 },
          uPaletteMode: { value: 0 },
          uOutlineEnabled: { value: 1 },
          uOutlineStrength: { value: 0.5 },
          uCreaseStrength: { value: 0.28 },
        },
      }),
    [colorTarget, idTarget],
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
    const cfg = getDevRenderSettings()
    const aspect = Math.max(0.25, size.width / Math.max(1, size.height))
    const aRows = Math.max(100, Math.round(Math.max(size.height || pixelRows, 240) / Math.max(1, cfg.pixelSize)))
    const aCols = Math.max(64, Math.round(aRows * aspect))
    const sup = cfg.supersample2x ? 2 : 1
    const targetW = aCols * sup
    const targetH = aRows * sup
    rtHeightUniform.value = targetH

    if (colorTarget.width !== targetW || colorTarget.height !== targetH) {
      colorTarget.setSize(targetW, targetH)
      idTarget.setSize(targetW, targetH)
    }

    // Sync live Dev lighting, shape & hard-pixel uniforms to all splats
    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = (cfg.lightElevation * Math.PI) / 180
    const cosEl = Math.cos(el)
    heroLight.uKeyDir.value.set(Math.sin(az) * cosEl, Math.sin(el), Math.cos(az) * cosEl).normalize()
    heroLight.uKeyIntensity.value = cfg.keyIntensity
    heroLight.uAmbientFill.value = cfg.ambientFill
    heroLight.uRimIntensity.value = cfg.rimIntensity
    heroLight.uBrightness.value = cfg.brightness
    heroLight.uSaturation.value = cfg.saturation
    heroLight.uShapeMode.value = SHAPE_INDEX[cfg.splatShape] ?? 0
    heroLight.uHardPixel.value = cfg.hardPixel ? 1 : 0

    // Sync live Dev pixel-art post-processing uniforms
    compositeMat.uniforms.uArtRes.value.set(aCols, aRows)
    compositeMat.uniforms.uRtRes.value.set(targetW, targetH)
    compositeMat.uniforms.uSupersample.value = sup
    compositeMat.uniforms.uHardPixel.value = cfg.hardPixel ? 1 : 0
    compositeMat.uniforms.uDither.value = cfg.dither
    compositeMat.uniforms.uPaletteMode.value = cfg.paletteEnabled ? (PALETTE_INDEX[cfg.palette] ?? 3) : 0
    compositeMat.uniforms.uOutlineEnabled.value = cfg.outline ? 1 : 0
    compositeMat.uniforms.uOutlineStrength.value = cfg.outlineStrength
    compositeMat.uniforms.uCreaseStrength.value = cfg.creaseStrength

    // Move the Bayer dither pattern rigidly with camera projection (world-space locked dither!)
    ditherAnchor.set(0, 0, 0).project(camera)
    compositeMat.uniforms.uCamDitherOffset.value.set(
      Math.floor((ditherAnchor.x * 0.5 + 0.5) * aCols),
      Math.floor((ditherAnchor.y * 0.5 + 0.5) * aRows),
    )

    const prevTarget = gl.getRenderTarget()
    const prevShadow = gl.shadowMap.enabled
    gl.getClearColor(prevClear)
    const prevAlpha = gl.getClearAlpha()
    const prevAutoClear = gl.autoClear

    gl.shadowMap.enabled = false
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
    gl.shadowMap.enabled = prevShadow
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
          bossTargetX={bossTargetX}
          bossSweepAt={bossSweepAt}
          bossBreathAt={bossBreathAt}
          bossWebAt={bossWebAt}
          bossBiteAt={bossBiteAt}
          bossWebRainAt={bossWebRainAt}
          bossEmberCleaveAt={bossEmberCleaveAt}
          bossEmberBurnAt={bossEmberBurnAt}
          bossEmberNovaAt={bossEmberNovaAt}
          bossShatterAt={bossShatterAt}
          chestOpenAt={chestOpenAt}
          practiceDummy={practiceDummy}
          showBoss={showBoss}
          reducedMotion={reducedMotion}
          idPass={idPass}
          pixelRows={rtHeightUniform}
        />,
        offscreenScene,
      )}
      {actors.map((slot) => (
        <group key={`shadow-${slot.id}`}>
          <CastShadowBlob
            position={slot.position}
            radiusX={(slot.fallen || slot.knockedDown ? 0.92 : 0.62) * slot.scale}
            radiusZ={(slot.fallen || slot.knockedDown ? 0.95 : 0.58) * slot.scale}
            heightFactor={slot.fallen || slot.knockedDown ? 0.25 : 0.95 * slot.scale}
            opacity={slot.fallen ? 0.58 : 0.78}
          />
          {slot.lootWon && !slot.fallen && (
            <LootLightShow position={slot.position} kind={slot.lootWon} reducedMotion={reducedMotion} />
          )}
        </group>
      ))}
      {showBoss && (
        <CastShadowBlob
          position={BOSS_POS}
          radiusX={bossId === 'spider' ? 2.15 : 2.35}
          radiusZ={bossId === 'spider' ? 1.85 : 1.95}
          heightFactor={1.25}
          opacity={0.76}
          surfaceY={bossId === 'spider' ? 0.16 : 0.30}
          renderOrder={6}
        />
      )}
      <mesh geometry={compositeGeo} material={compositeMat} renderOrder={5} frustumCulled={false} />
    </>
  )
}
