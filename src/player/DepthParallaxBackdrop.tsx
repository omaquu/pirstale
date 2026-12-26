import { useEffect, useRef, useState } from 'react'

export type DeskSceneId = 'workshop' | 'vault' | 'binder'

type Props = {
  imageSrc: string
  depthSrc: string
  scene?: DeskSceneId
  className?: string
  /** Relief & lighting intensity (default 1.0). */
  strength?: number
}

type CandleDef = {
  /** Exact wick UV X in [0..1] */
  x: number
  /** Exact wick UV Y in [0..1] (0 = top, 1 = bottom) */
  y: number
  /** Flame height in UV space */
  h: number
  /** Flame width in UV space */
  w: number
  /** Point-light intensity */
  intensity: number
  /** Light falloff radius factor (lower = wider reach) */
  falloff: number
  /** Independent flicker phase seed */
  seed: number
  /** 1 = enclosed lantern glow, 0 = open dancing candle flame */
  isLantern?: number
}

/**
 * Pixel-measured real candle wick coordinates for each tabletop background so every
 * animated flame, 3D reflection, and cast shadow originates from an actual candle.
 */
const SCENE_CANDLES: Record<DeskSceneId, CandleDef[]> = {
  workshop: [
    { x: 0.1373, y: 0.1750, h: 0.036, w: 0.0115, intensity: 1.02, falloff: 2.8, seed: 1.3 },
    { x: 0.1902, y: 0.0800, h: 0.044, w: 0.0135, intensity: 1.08, falloff: 2.5, seed: 4.7 },
    { x: 0.8277, y: 0.0966, h: 0.045, w: 0.0150, intensity: 1.18, falloff: 2.3, seed: 8.1 },
    { x: 0.9073, y: 0.5189, h: 0.042, w: 0.0135, intensity: 1.06, falloff: 2.6, seed: 12.4 },
    { x: 0.9490, y: 0.6134, h: 0.034, w: 0.0110, intensity: 0.92, falloff: 3.1, seed: 16.9 },
    { x: 0.9844, y: 0.3241, h: 0.028, w: 0.0160, intensity: 0.62, falloff: 4.0, seed: 21.2, isLantern: 1 },
  ],
  vault: [
    { x: 0.0648, y: 0.1366, h: 0.044, w: 0.0130, intensity: 1.04, falloff: 2.5, seed: 2.1 },
    { x: 0.1827, y: 0.0926, h: 0.046, w: 0.0135, intensity: 1.12, falloff: 2.2, seed: 6.4 },
    { x: 0.8248, y: 0.0873, h: 0.044, w: 0.0130, intensity: 1.12, falloff: 2.2, seed: 10.8 },
    { x: 0.9260, y: 0.1550, h: 0.040, w: 0.0120, intensity: 1.02, falloff: 2.6, seed: 15.3 },
  ],
  binder: [
    { x: 0.7895, y: 0.1185, h: 0.056, w: 0.0170, intensity: 1.38, falloff: 1.55, seed: 3.7 },
  ],
}

const MAX_CANDLES = 6

function inferScene(imageSrc: string, explicit?: DeskSceneId): DeskSceneId {
  if (explicit) return explicit
  if (imageSrc.includes('vault')) return 'vault'
  if (imageSrc.includes('binder')) return 'binder'
  return 'workshop'
}

/** Build a subdivided fake-3D plane mesh (cols x rows) for smooth tabletop projection. */
function buildSubdividedPlane(cols: number, rows: number) {
  const verts = new Float32Array((cols + 1) * (rows + 1) * 2)
  let vi = 0
  for (let y = 0; y <= rows; y++) {
    const v = y / rows
    for (let x = 0; x <= cols; x++) {
      const u = x / cols
      verts[vi++] = u
      verts[vi++] = v
    }
  }
  const indices = new Uint16Array(cols * rows * 6)
  let ii = 0
  const stride = cols + 1
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const a = y * stride + x
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices[ii++] = a
      indices[ii++] = c
      indices[ii++] = b
      indices[ii++] = b
      indices[ii++] = c
      indices[ii++] = d
    }
  }
  return { verts, indices }
}

const VERT_SRC = `
attribute vec2 aUv;
varying vec2 vUv;
void main() {
  vUv = aUv;
  vec2 clip = vec2(aUv.x * 2.0 - 1.0, (1.0 - aUv.y) * 2.0 - 1.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`

/**
 * Fake 3D Heightfield Mesh Reflection + Real Procedural Burning Candle Flame Shader:
 * - Reconstructs a smooth 3D relief surface (3x3 Sobel depth normal + wood/slate micro-bump)
 *   with automatic PBR gloss estimation for wood, slate, brass, glass vials & crystals.
 * - True 3D Blinn-Phong specular reflection + Fresnel rim highlights + 3D raymarched cast shadows
 *   driven by the EXACT real candle wick positions in each room's tabletop art.
 * - Live procedural teardrop candle flame shader (blue oxygen base, white-hot incandescent core,
 *   golden body, fiery swaying tip, rising heat-shimmer, soft bloom & molten wax subsurface glow)
 *   composited cleanly over each wick (masking out the static painted flame so there is no ghosting).
 * - Supports smooth camera zoom for the Collector Binder page so the table camera moves closer
 *   instead of shrinking the binder.
 */
const FRAG_SRC = `
precision highp float;

uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform vec2 uResolution;
uniform vec2 uImageSize;
uniform float uTime;
uniform float uRelief;
uniform float uCameraZoom;
uniform vec2 uCameraCenter;
// uCandles[i] = (wickX, wickY, flameH, intensity)
uniform vec4 uCandles[${MAX_CANDLES}];
// uCandleMeta[i] = (flameW, seed, isLantern, falloff)
uniform vec4 uCandleMeta[${MAX_CANDLES}];

varying vec2 vUv;

vec2 coverZoomUv(vec2 uv, vec2 canvasSize, vec2 imgSize, float zoom, vec2 center) {
  float canvasAspect = canvasSize.x / max(canvasSize.y, 1.0);
  float imgAspect = imgSize.x / max(imgSize.y, 1.0);
  vec2 scale = vec2(1.0);
  if (canvasAspect > imgAspect) {
    scale.y = imgAspect / canvasAspect;
  } else {
    scale.x = canvasAspect / imgAspect;
  }
  vec2 zUv = (uv - 0.5) * (scale / max(zoom, 1.0)) + center;
  return clamp(zUv, 0.001, 0.999);
}

float sampleDepth(vec2 uv) {
  return texture2D(uDepth, clamp(uv, 0.002, 0.998)).r;
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// Smooth organic draft flicker per candle
float candleFlicker(float t, float seed) {
  float slow = sin(t * 3.1 + seed) * 0.055 + sin(t * 5.7 + seed * 1.7) * 0.04;
  float fast = sin(t * 11.3 + seed * 2.3) * 0.028 + sin(t * 17.9 + seed * 0.9) * 0.016;
  float dip = pow(max(0.0, sin(t * 1.9 + seed * 3.1)), 6.0) * 0.07;
  return clamp(1.0 + slow + fast - dip, 0.80, 1.18);
}

// Smooth organic horizontal flame sway in [-1..1]
float candleSway(float t, float seed) {
  return sin(t * 2.8 + seed * 1.4) * 0.45
       + sin(t * 6.9 + seed * 2.6) * 0.28
       + cos(t * 12.1 + seed * 0.7) * 0.14;
}

void main() {
  vec2 uv = coverZoomUv(vUv, uResolution, uImageSize, uCameraZoom, uCameraCenter);
  vec2 px = vec2(1.0 / max(uImageSize.x, 1.0), 1.0 / max(uImageSize.y, 1.0));
  float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);

  // Subtle rising heat shimmer right above each burning candle tip
  vec2 shimmer = vec2(0.0);
  for (int i = 0; i < ${MAX_CANDLES}; i++) {
    vec4 c = uCandles[i];
    vec4 m = uCandleMeta[i];
    if (c.w > 0.001 && m.z < 0.5) {
      float fx = (uv.x - c.x) / max(m.x, 0.004);
      float fy = (c.y - uv.y) / max(c.z, 0.008);
      if (fy > 0.55 && fy < 2.6 && abs(fx) < 1.8) {
        float env = smoothstep(0.55, 1.05, fy) * smoothstep(2.6, 1.25, fy) * smoothstep(1.8, 0.0, abs(fx));
        float wave = sin(fy * 10.0 - uTime * 9.5 + m.y) * cos(fx * 5.0 + uTime * 4.2);
        shimmer.x += wave * env * 0.0011;
      }
    }
  }
  vec2 sampleUv = clamp(uv + shimmer, 0.001, 0.999);

  // Crisp native-DPR color + subtle wood-grain unsharp boost
  vec3 cCenter = texture2D(uColor, sampleUv).rgb;
  vec3 cBlur = (
    texture2D(uColor, clamp(sampleUv + vec2(px.x, 0.0), 0.001, 0.999)).rgb +
    texture2D(uColor, clamp(sampleUv - vec2(px.x, 0.0), 0.001, 0.999)).rgb +
    texture2D(uColor, clamp(sampleUv + vec2(0.0, px.y), 0.001, 0.999)).rgb +
    texture2D(uColor, clamp(sampleUv - vec2(0.0, px.y), 0.001, 0.999)).rgb
  ) * 0.25;
  vec3 base = clamp(cCenter + (cCenter - cBlur) * 0.22, 0.0, 1.0);

  // Mask out the frozen static painted flame pixels right over each open candle wick
  // so our live dancing procedural flame does not double-image against a frozen white flame.
  for (int i = 0; i < ${MAX_CANDLES}; i++) {
    vec4 c = uCandles[i];
    vec4 m = uCandleMeta[i];
    if (c.w > 0.001 && m.z < 0.5) {
      float fx = (uv.x - c.x) / max(m.x, 0.004);
      float fy = (c.y - uv.y) / max(c.z, 0.008);
      if (fy > 0.02 && fy < 1.30 && abs(fx) < 1.35) {
        float staticMask = smoothstep(1.30, 0.45, length(vec2(fx * 0.95, (fy - 0.56) * 1.45)));
        float brightFlame = smoothstep(0.56, 0.90, luma(base));
        float replaceAmt = staticMask * brightFlame * smoothstep(0.02, 0.16, fy);
        if (replaceAmt > 0.001) {
          vec3 bgL = texture2D(uColor, clamp(vec2(c.x - m.x * 2.5, uv.y), 0.001, 0.999)).rgb;
          vec3 bgR = texture2D(uColor, clamp(vec2(c.x + m.x * 2.5, uv.y), 0.001, 0.999)).rgb;
          vec3 cleanBg = min(bgL, bgR) * 0.65 + (bgL + bgR) * 0.175;
          base = mix(base, cleanBg, replaceAmt * 0.92);
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 1. FAKE 3D MESH SURFACE RECONSTRUCTION (3x3 Sobel depth + micro wood bump)
  // ---------------------------------------------------------------------------
  vec2 sStep = px * 3.0;
  float dTL = sampleDepth(sampleUv + vec2(-sStep.x, -sStep.y));
  float dTC = sampleDepth(sampleUv + vec2(0.0, -sStep.y));
  float dTR = sampleDepth(sampleUv + vec2(sStep.x, -sStep.y));
  float dML = sampleDepth(sampleUv + vec2(-sStep.x, 0.0));
  float dMC = sampleDepth(sampleUv);
  float dMR = sampleDepth(sampleUv + vec2(sStep.x, 0.0));
  float dBL = sampleDepth(sampleUv + vec2(-sStep.x, sStep.y));
  float dBC = sampleDepth(sampleUv + vec2(0.0, sStep.y));
  float dBR = sampleDepth(sampleUv + vec2(sStep.x, sStep.y));

  float sobelX = (dTR + 2.0 * dMR + dBR) - (dTL + 2.0 * dML + dBL);
  float sobelY = (dBL + 2.0 * dBC + dBR) - (dTL + 2.0 * dTC + dTR);

  // Micro-detail normal from wood planks, leather tooling, brass rims & slate facets
  float lumR = luma(texture2D(uColor, clamp(sampleUv + vec2(px.x * 1.2, 0.0), 0.001, 0.999)).rgb);
  float lumL = luma(texture2D(uColor, clamp(sampleUv - vec2(px.x * 1.2, 0.0), 0.001, 0.999)).rgb);
  float lumD = luma(texture2D(uColor, clamp(sampleUv + vec2(0.0, px.y * 1.2), 0.001, 0.999)).rgb);
  float lumU = luma(texture2D(uColor, clamp(sampleUv - vec2(0.0, px.y * 1.2), 0.001, 0.999)).rgb);
  vec2 microGrad = vec2(lumR - lumL, lumD - lumU);

  vec3 N = normalize(vec3(
    -sobelX * 2.1 * uRelief - microGrad.x * 1.15,
    -sobelY * 2.1 * uRelief - microGrad.y * 1.15,
    1.0
  ));

  // 3D world position on the fake displaced tabletop mesh
  float heightZ = dMC * 0.24;
  vec3 P = vec3(sampleUv.x * imgAspect, sampleUv.y, heightZ);
  // Virtual tabletop camera positioned above center looking down at the desk
  vec3 camPos = vec3(0.5 * imgAspect, 0.56, 1.38);
  vec3 V = normalize(camPos - P);
  float nDotV = max(dot(N, V), 0.001);
  float fresnel = pow(1.0 - nDotV, 3.2);

  // Automatic PBR surface glossiness from depth curvature + albedo specular cues
  float baseLum = luma(base);
  float slopeMag = length(vec2(sobelX, sobelY));
  float propCurv = smoothstep(0.035, 0.22, slopeMag);
  float warmMetal = smoothstep(0.18, 0.62, base.r) * smoothstep(0.10, 0.50, base.g);
  float crystalBlue = smoothstep(0.28, 0.65, base.b - base.r * 0.4);
  float gloss = clamp(0.22 + propCurv * 0.34 + warmMetal * 0.24 + crystalBlue * 0.38, 0.18, 0.88);
  float shininess = mix(16.0, 74.0, gloss);

  // Subtle ambient contact occlusion in deep creases around objects
  float avgNeigh = (dTL + dTC + dTR + dML + dMR + dBL + dBC + dBR) * 0.125;
  float contactAo = clamp(1.0 - max(0.0, avgNeigh - dMC - 0.008) * 2.2, 0.62, 1.0);

  // ---------------------------------------------------------------------------
  // 2. MULTI-CANDLE 3D POINT LIGHTS, FAKE-MESH REFLECTIONS & SOFT 3D SHADOWS
  // ---------------------------------------------------------------------------
  vec3 bounceAccum = vec3(0.0);
  vec3 specAccum = vec3(0.0);
  float shadowWeightSum = 0.0;
  float shadowVisSum = 0.0;

  for (int i = 0; i < ${MAX_CANDLES}; i++) {
    vec4 c = uCandles[i];
    vec4 m = uCandleMeta[i];
    if (c.w <= 0.001) continue;

    float flk = candleFlicker(uTime, m.y);
    float swy = candleSway(uTime, m.y);
    float flameCenterY = c.y - c.z * 0.45;
    vec2 lightUv = vec2(c.x + swy * m.x * 0.32, flameCenterY);

    float candleDepth = sampleDepth(vec2(c.x, clamp(c.y + c.z * 0.35, 0.002, 0.998)));
    vec3 Lpos = vec3(lightUv.x * imgAspect, lightUv.y, candleDepth * 0.24 + 0.16);
    vec3 toL = Lpos - P;
    float dist3 = length(toL);
    vec3 L = toL / max(dist3, 0.001);

    float dist2 = length((lightUv - sampleUv) * vec2(imgAspect, 1.0));
    float atten = (c.w * flk) / (1.0 + dist2 * dist2 * m.w * 2.6);

    // 3D heightfield cast shadow raymarching toward the flame's real 3D height
    float vis = 1.0;
    if (atten > 0.075 && dist2 > c.z * 1.15) {
      float occ = 0.0;
      for (int s = 1; s <= 5; s++) {
        float fs = float(s);
        float t = fs * 0.042; // trace near-to-mid occluders cleanly toward candle
        vec2 stepUv = mix(sampleUv, lightUv, min(t * 2.1, 0.85));
        float rayZ = mix(P.z, Lpos.z, min(t * 2.1, 0.85));
        float hSample = sampleDepth(stepUv) * 0.24;
        float delta = hSample - rayZ - 0.012;
        if (delta > 0.0) {
          float fall = 1.0 - (fs - 1.0) * 0.17;
          occ = max(occ, clamp(delta * 10.5, 0.0, 1.0) * fall);
        }
      }
      // Raised tall objects receive less self-shadow than the flat tabletop below them
      float receiver = 1.0 - smoothstep(0.68, 0.95, dMC) * 0.65;
      vis = clamp(1.0 - occ * 0.64 * receiver, 0.32, 1.0);
    }

    float nDotL = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float nDotH = max(dot(N, H), 0.0);

    // True fake-mesh specular reflection (broad warm wood sheen + crisp brass/glass/crystal glint)
    float specBroad = pow(nDotH, 10.0) * 0.16;
    float specSharp = pow(nDotH, shininess) * mix(0.18, 0.85, gloss);
    float rimGlow = fresnel * nDotL * (0.25 + propCurv * 0.75);

    // Flicker delta drives the live breathing variation without over-washing the painted albedo
    float livePulse = 0.76 + (flk - 1.0) * 1.9;
    vec3 fireColor = mix(vec3(1.0, 0.60, 0.22), vec3(1.0, 0.78, 0.40), clamp(flk - 0.5, 0.0, 1.0));

    bounceAccum += fireColor * (nDotL * 0.24 + 0.07) * atten * vis * livePulse;
    specAccum += vec3(1.0, 0.86, 0.56) * (specBroad + specSharp + rimGlow * 0.38) * atten * vis * livePulse;

    shadowVisSum += vis * atten;
    shadowWeightSum += atten;
  }

  float avgVis = shadowWeightSum > 0.001 ? (shadowVisSum / shadowWeightSum) : 1.0;

  // Apply shadow modulation + living candlelight bounce + crisp fake-mesh specular reflections
  vec3 col = base * mix(0.74, 1.02, avgVis) * mix(0.86, 1.0, contactAo);
  // Subtle cool-indigo fill inside shadowed crevices so warm firelight contrasts richly
  col = mix(col * vec3(0.90, 0.92, 1.06), col, avgVis);
  col += base * bounceAccum * 0.62 * uRelief;
  col += specAccum * (0.48 + baseLum * 0.42) * uRelief;

  // ---------------------------------------------------------------------------
  // 3. PROCEDURAL BURNING CANDLE FLAME SHADER (locked pixel-exact to each wick!)
  // ---------------------------------------------------------------------------
  for (int i = 0; i < ${MAX_CANDLES}; i++) {
    vec4 c = uCandles[i];
    vec4 m = uCandleMeta[i];
    if (c.w <= 0.001) continue;

    float flk = candleFlicker(uTime, m.y);
    float swy = candleSway(uTime, m.y);
    float fx = (uv.x - c.x) / max(m.x, 0.004);
    float fy = (c.y - uv.y) / max(c.z, 0.008);

    if (m.z > 0.5) {
      // Enclosed warm lantern flicker glow
      float dLan = length(vec2(fx * 0.7, (fy - 0.45) * 0.85));
      float lanGlow = exp(-dLan * 2.1) * 0.52 * flk + exp(-dLan * 0.85) * 0.16 * flk;
      col += vec3(1.0, 0.66, 0.24) * lanGlow;
      continue;
    }

    // Soft atmospheric bloom around flame + molten wax subsurface glow below wick
    vec2 glowVec = vec2((uv.x - c.x - swy * m.x * 0.16) * imgAspect, uv.y - (c.y - c.z * 0.46));
    float gDist = length(glowVec) / max(c.z, 0.01);
    float innerHalo = exp(-gDist * 2.35) * 0.42 * flk;
    float outerHalo = exp(-gDist * 0.78) * 0.14 * flk;
    col += vec3(1.0, 0.64, 0.20) * innerHalo + vec3(1.0, 0.46, 0.10) * outerHalo;

    // Warm translucent melted wax glow directly beneath the wick
    if (fy > -0.85 && fy < 0.12 && abs(fx) < 1.8) {
      float waxGlow = exp(-length(vec2(fx * 0.72, (fy + 0.26) * 1.65)) * 2.1) * 0.34 * flk;
      col += vec3(1.0, 0.58, 0.16) * waxGlow;
    }

    // Dancing procedural teardrop flame body
    if (fy > -0.14 && fy < 1.45 && abs(fx) < 2.2) {
      float heightPulse = 0.94 + (flk - 1.0) * 0.65 + 0.045 * sin(uTime * 13.7 + m.y);
      float y = fy / max(heightPulse, 0.75);

      // Flame tip bends smoothly with air draft while base stays pinned to the wick
      float tipTurb = sin(uTime * 10.4 + y * 5.8 + m.y * 1.9) * 0.14 * y;
      float bend = (swy * 0.52 * y * y) + tipTurb * y;
      float xLocal = fx - bend;

      // Teardrop profile: bulbous near wick, sleek pointed dancing tip
      float yClamp = clamp(y, 0.0, 1.0);
      float flutter = 1.0 + 0.075 * sin(y * 8.5 - uTime * 12.0 + m.y);
      float halfW = sin(pow(yClamp, 0.78) * 3.1415926) * mix(1.05, 0.42, yClamp) * flutter;

      float r = abs(xLocal) / max(halfW, 0.001);
      float inY = smoothstep(-0.04, 0.10, y) * smoothstep(1.04, 0.78, y);
      float body = smoothstep(1.12, 0.14, r) * inY;

      // Inner incandescent white-yellow core
      float coreDist = length(vec2(xLocal / max(halfW * 0.56, 0.001), (y - 0.34) * 2.15));
      float core = smoothstep(1.0, 0.05, coreDist) * inY;

      // Subtle translucent blue oxygen flame base right above the wick
      float blueDist = length(vec2(xLocal * 1.45, (y - 0.10) * 4.2));
      float blueZone = smoothstep(1.0, 0.15, blueDist) * smoothstep(0.28, 0.06, y) * smoothstep(-0.03, 0.04, y);

      // Dark burnt wick & tiny red-orange ember at the very base
      float wickStub = smoothstep(0.18, 0.04, abs(fx)) * smoothstep(-0.10, 0.0, fy) * smoothstep(0.17, 0.07, fy);
      float ember = smoothstep(0.22, 0.03, length(vec2(fx * 1.4, (fy - 0.11) * 2.4)));

      // Blackbody color gradient: outer fiery orange-red -> golden mid -> white-hot core
      vec3 outerCol = vec3(1.0, 0.32, 0.04);
      vec3 midCol = vec3(1.0, 0.74, 0.18);
      vec3 hotCol = vec3(1.0, 0.99, 0.90);

      vec3 flameCol = mix(outerCol, midCol, smoothstep(1.0, 0.25, r) * smoothstep(1.02, 0.25, y));
      flameCol = mix(flameCol, hotCol, clamp(core * 1.15, 0.0, 1.0));
      flameCol = mix(flameCol, vec3(0.32, 0.56, 1.0), blueZone * 0.55);

      // Composite flame naturally over the scene (opaque hot body + luminous additive fire)
      col = mix(col, vec3(0.05, 0.03, 0.02), wickStub * 0.85);
      col += vec3(1.0, 0.42, 0.08) * ember * 0.65;
      col = mix(col, flameCol, clamp(body * 0.92, 0.0, 0.96));
      col += flameCol * (core * 0.52 + body * 0.26) * flk;
    }
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export function DepthParallaxBackdrop({ imageSrc, depthSrc, scene, className = '', strength = 1.0 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [glReady, setGlReady] = useState(false)

  useEffect(() => {
    setGlReady(false)
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true })
    if (!gl) return

    let disposed = false
    let rafId = 0

    const compile = (type: number, source: string) => {
      const sh = gl.createShader(type)
      if (!sh) return null
      gl.shaderSource(sh, source)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh)
        return null
      }
      return sh
    }

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC)
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC)
    if (!vs || !fs) return
    const prog = gl.createProgram()
    if (!prog) return
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog)
      return
    }
    gl.useProgram(prog)

    // Subdivided fake-3D plane mesh (64 x 36 = 4,608 triangles)
    const mesh = buildSubdividedPlane(64, 36)
    const vbo = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
    gl.bufferData(gl.ARRAY_BUFFER, mesh.verts, gl.STATIC_DRAW)

    const ibo = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)

    const aUv = gl.getAttribLocation(prog, 'aUv')
    gl.enableVertexAttribArray(aUv)
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0)

    const uColor = gl.getUniformLocation(prog, 'uColor')
    const uDepth = gl.getUniformLocation(prog, 'uDepth')
    const uResolution = gl.getUniformLocation(prog, 'uResolution')
    const uImageSize = gl.getUniformLocation(prog, 'uImageSize')
    const uTime = gl.getUniformLocation(prog, 'uTime')
    const uRelief = gl.getUniformLocation(prog, 'uRelief')
    const uCameraZoom = gl.getUniformLocation(prog, 'uCameraZoom')
    const uCameraCenter = gl.getUniformLocation(prog, 'uCameraCenter')
    const uCandles = gl.getUniformLocation(prog, 'uCandles[0]') ?? gl.getUniformLocation(prog, 'uCandles')
    const uCandleMeta = gl.getUniformLocation(prog, 'uCandleMeta[0]') ?? gl.getUniformLocation(prog, 'uCandleMeta')

    const resolvedScene = inferScene(imageSrc, scene)
    const candleList = SCENE_CANDLES[resolvedScene]
    const candleData = new Float32Array(MAX_CANDLES * 4)
    const candleMetaData = new Float32Array(MAX_CANDLES * 4)
    for (let i = 0; i < Math.min(candleList.length, MAX_CANDLES); i++) {
      const c = candleList[i]
      candleData[i * 4 + 0] = c.x
      candleData[i * 4 + 1] = c.y
      candleData[i * 4 + 2] = c.h
      candleData[i * 4 + 3] = c.intensity
      candleMetaData[i * 4 + 0] = c.w
      candleMetaData[i * 4 + 1] = c.seed
      candleMetaData[i * 4 + 2] = c.isLantern ?? 0
      candleMetaData[i * 4 + 3] = c.falloff
    }
    gl.uniform4fv(uCandles, candleData)
    gl.uniform4fv(uCandleMeta, candleMetaData)

    const makeTex = (unit: number, img: HTMLImageElement) => {
      const tex = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      return tex
    }

    let colorTex: WebGLTexture | null = null
    let depthTex: WebGLTexture | null = null
    let imgW = 1344
    let imgH = 756
    let texturesLoaded = false
    const reliefScale = strength < 0.2 ? 1.0 : strength
    const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

    // On the Collector Binder page, move the camera closer to the desk instead of shrinking the binder
    const computeCamera = () => {
      if (resolvedScene !== 'binder') {
        return { zoom: 1.0, cx: 0.5, cy: 0.5 }
      }
      const vw = window.innerWidth || 1920
      const narrowBoost = Math.max(0, Math.min(0.18, (1720 - vw) / 2600))
      return {
        zoom: 1.18 + narrowBoost,
        cx: 0.535,
        cy: 0.435 - narrowBoost * 0.22,
      }
    }

    const resize = () => {
      if (disposed) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      const w = Math.max(1, Math.floor(window.innerWidth * dpr))
      const h = Math.max(1, Math.floor(window.innerHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
    }

    const draw = (tSec: number) => {
      if (disposed || !texturesLoaded) return
      const cam = computeCamera()
      gl.uniform2f(uResolution, canvas.width, canvas.height)
      gl.uniform2f(uImageSize, imgW, imgH)
      gl.uniform1f(uTime, tSec)
      gl.uniform1f(uRelief, reliefScale)
      gl.uniform1f(uCameraZoom, cam.zoom)
      gl.uniform2f(uCameraCenter, cam.cx, cam.cy)
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0)
    }

    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        resize()
        draw((performance.now() - startMs) / 1000)
      }, 90)
    }
    window.addEventListener('resize', onResize)

    const startMs = performance.now()
    let lastDrawMs = 0
    const FRAME_MS = 40 // ~25 FPS: silky living candle flame & reflections with minimal GPU load

    const tick = (now: number) => {
      if (disposed) return
      rafId = requestAnimationFrame(tick)
      if (now - lastDrawMs < FRAME_MS) return
      if (document.hidden || document.querySelector('dialog[open]')) return
      lastDrawMs = now
      draw((now - startMs) / 1000)
    }

    Promise.all([loadImg(imageSrc), loadImg(depthSrc)])
      .then(([colImg, depImg]) => {
        if (disposed) return
        imgW = colImg.naturalWidth || 1344
        imgH = colImg.naturalHeight || 756
        colorTex = makeTex(0, colImg)
        depthTex = makeTex(1, depImg)
        gl.uniform1i(uColor, 0)
        gl.uniform1i(uDepth, 1)
        texturesLoaded = true
        resize()
        draw(0)
        setGlReady(true)
        if (!reducedMotion) {
          rafId = requestAnimationFrame(tick)
        }
      })
      .catch(() => {
        // Fallback <img> stays cleanly visible
      })

    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      if (colorTex) gl.deleteTexture(colorTex)
      if (depthTex) gl.deleteTexture(depthTex)
      if (vbo) gl.deleteBuffer(vbo)
      if (ibo) gl.deleteBuffer(ibo)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [imageSrc, depthSrc, scene, strength])

  return (
    <>
      <img
        className={`v2-backdrop-img ${className}`}
        src={imageSrc}
        alt=""
        aria-hidden="true"
        style={glReady ? { opacity: 0 } : undefined}
      />
      <canvas
        ref={canvasRef}
        className={`v2-backdrop-depth-canvas ${className}${glReady ? ' is-ready' : ''}`}
        aria-hidden="true"
      />
    </>
  )
}
