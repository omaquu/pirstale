import { useEffect, useRef } from 'react'

export type FusionVfxMode = 'idle' | 'ready' | 'charged' | 'casting'
export type FusionVfxBurstKind = 'win' | 'reroll' | 'fail' | 'ignite'
export type FusionVfxPalette = 'arcane' | 'common' | 'rare' | 'epic' | 'legendary' | 'unique' | 'gold' | 'crimson'

export type FusionVfxBurst = {
  kind: FusionVfxBurstKind
  seq: number
}

type Props = {
  mode: FusionVfxMode
  palette?: FusionVfxPalette
  burst?: FusionVfxBurst | null
  compact?: boolean
  shape?: 'card' | 'button'
}

type Rgb = [number, number, number]

const PALETTES: Record<FusionVfxPalette, { primary: Rgb; secondary: Rgb; shadow: Rgb }> = {
  arcane: { primary: [0.46, 0.86, 1.0], secondary: [0.76, 0.44, 1.0], shadow: [0.05, 0.02, 0.11] },
  common: { primary: [0.42, 0.88, 1.0], secondary: [0.98, 0.82, 0.42], shadow: [0.02, 0.05, 0.1] },
  rare: { primary: [0.34, 0.74, 1.0], secondary: [0.98, 0.82, 0.42], shadow: [0.02, 0.04, 0.12] },
  epic: { primary: [0.78, 0.44, 1.0], secondary: [0.46, 0.86, 1.0], shadow: [0.06, 0.02, 0.12] },
  legendary: { primary: [1.0, 0.82, 0.34], secondary: [0.98, 0.56, 0.24], shadow: [0.08, 0.04, 0.02] },
  unique: { primary: [1.0, 0.44, 0.72], secondary: [0.98, 0.82, 0.42], shadow: [0.1, 0.02, 0.08] },
  gold: { primary: [1.0, 0.86, 0.4], secondary: [0.46, 0.9, 1.0], shadow: [0.07, 0.04, 0.02] },
  crimson: { primary: [1.0, 0.3, 0.38], secondary: [0.76, 0.32, 1.0], shadow: [0.11, 0.015, 0.04] },
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

// Bespoke WebGL GLSL Glow Shader:
// 1) Calm, silky wide fluid-energy ribbon orbiting smoothly around the card border + mystical dark shadow
// 2) Electric lightning bolts & erratic discharges ignite ONLY while crafting (Valmista pressed / burst)!
const FRAG_SRC = `
precision highp float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform vec2 uCardHalf;
uniform float uCornerR;
uniform float uShape;       // 0 = rounded card, 1 = pointed hex button
uniform float uTime;
uniform float uIntensity;   // 0.14 idle .. 0.85 ready .. 1.05 charged .. 1.6 casting
uniform float uElectric;    // 0.0 calm orbiting fluid-aura -> 1.0 active crackling electricity (during crafting!)
uniform vec3 uPrimary;
uniform vec3 uSecondary;
uniform vec3 uShadowTint;
uniform float uBurstAge;    // < 0 inactive, 0..1 active
uniform float uBurstType;   // 0 win, 1 ignite/reroll, 2 fail

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float sdPointedButton(vec2 p, vec2 b, float tipW) {
  vec2 ap = abs(p);
  float dY = ap.y - b.y;
  vec2 n = normalize(vec2(b.y, tipW));
  float dSlope = dot(ap - vec2(b.x, 0.0), n);
  float dMax = max(dY, dSlope);
  if (dMax <= 0.0) return dMax;
  vec2 cTop = vec2(b.x - tipW, b.y);
  vec2 cTip = vec2(b.x, 0.0);
  if (ap.x <= cTop.x) return max(0.0, dY);
  vec2 ab = cTip - cTop;
  float t = clamp(dot(ap - cTop, ab) / max(1e-4, dot(ab, ab)), 0.0, 1.0);
  return length(ap - (cTop + ab * t));
}

void main() {
  vec2 px = (vUv - 0.5) * uResolution;
  float d = uShape > 0.5
    ? sdPointedButton(px, uCardHalf, uCornerR)
    : sdRoundedBox(px, uCardHalf, uCornerR);

  vec2 edgeDist = min(vUv, 1.0 - vUv);
  float canvasMask = smoothstep(0.0, 0.11, min(edgeDist.x, edgeDist.y));

  float ang = atan(px.y * (uCardHalf.x / max(1.0, uCardHalf.y)), px.x);
  vec2 dir = vec2(cos(ang), sin(ang));

  float outD = max(0.0, d);
  float rimBand = smoothstep(-6.0, 2.0, d);
  float isBtn = step(0.5, uShape);
  float reachScale = mix(1.0, 0.52, isBtn);

  // ==============================================================
  // 1) CALM MYSTICAL DARK SHADOW AURA (soft dark wisps framing border)
  // ==============================================================
  float tShadow = uTime * (0.28 + uIntensity * 0.14);
  vec2 shadowUv = px * 0.011;
  vec2 warp = vec2(
    fbm(shadowUv + vec2(0.0, -tShadow * 0.65) + dir * 0.6),
    fbm(shadowUv + vec2(4.2, -tShadow * 0.45) - dir * 0.5)
  );
  float smoke = fbm(shadowUv * 1.35 + (warp - 0.5) * 1.45 + vec2(0.0, -tShadow * 0.9));
  float tendrils = smoothstep(0.24, 0.78, smoke);

  float shadowReach = (58.0 + uIntensity * 16.0 + tendrils * 28.0) * reachScale;
  float shadowFalloff = exp(-outD / max(12.0, shadowReach * 0.44)) * smoothstep(shadowReach + 16.0, 4.0, outD);
  float baseShadow = exp(-outD * mix(0.048, 0.075, isBtn)) * 0.68;
  float shadowAlpha = clamp((baseShadow + shadowFalloff * tendrils * 0.85) * rimBand * canvasMask, 0.0, 0.88);
  vec3 shadowRgb = mix(vec3(0.015, 0.008, 0.035), uShadowTint * 1.9, tendrils * 0.58);

  // ==============================================================
  // 2) CALM WIDE ORBITING FLUID-ENERGY VEIL (same silky fluid feel as streams!)
  // ==============================================================
  float tOrbit = uTime * (0.58 + uIntensity * 0.28);
  // Seamless orbiting fluid coordinates wrapping smoothly around the card border
  vec2 orbUv = vec2(dir.x * 1.9 + cos(tOrbit * 0.6) * 0.7, dir.y * 1.9 + sin(tOrbit * 0.6) * 0.7);
  float fw1 = fbm(orbUv * 1.65 + vec2(outD * 0.022 - tOrbit * 0.45, -tOrbit * 0.35));
  float fw2 = fbm(orbUv * 2.4 + vec2(-tOrbit * 0.55, (fw1 - 0.5) * 1.55));

  // Wide silky band wrapping around the card perimeter (~0..40px on card, ~0..22px on button)
  float bandW = (26.0 + uIntensity * 8.0) * reachScale;
  float fluidBand = smoothstep(bandW + 22.0, 2.0, outD) * rimBand;
  float causticSilk = smoothstep(0.26, 0.82, fw2) * (0.52 + 0.48 * fw1);

  // Two gentle luminous ribbons orbiting slowly around the card contour
  float waveA = sin(ang * 2.0 - tOrbit * 1.35 + fw1 * 3.0) * (5.5 * reachScale);
  float waveB = sin(ang * 3.0 + tOrbit * 1.05 + fw2 * 2.6) * (7.0 * reachScale);
  float dRibbonA = abs(d - (6.5 * reachScale + waveA));
  float dRibbonB = abs(d - (12.5 * reachScale + waveB));

  float silkRibbonA = exp(-dRibbonA / (3.8 * reachScale + 1.0)) * (0.55 + 0.45 * fw1);
  float silkRibbonB = exp(-dRibbonB / (5.0 * reachScale + 1.2)) * (0.42 + 0.48 * fw2);
  float softRim = exp(-abs(d - 1.5) * 0.48) * (0.42 + 0.25 * fw1);

  float calmGain = mix(0.24, 0.78, smoothstep(0.14, 0.75, uIntensity)) + max(0.0, uIntensity - 0.75) * 0.26;
  vec3 fluidPrimary = mix(uPrimary, vec3(1.0, 0.94, 0.78), 0.16);
  vec3 fluidSecondary = mix(uSecondary, uPrimary, 0.35);

  vec3 glowRgb = vec3(0.0);
  glowRgb += fluidPrimary * (fluidBand * causticSilk * 0.58 + softRim * 0.52) * calmGain;
  glowRgb += mix(fluidPrimary, vec3(0.95, 0.98, 1.0), 0.32) * silkRibbonA * 0.62 * calmGain;
  glowRgb += fluidSecondary * silkRibbonB * 0.52 * calmGain;
  glowRgb += vec3(1.0, 0.98, 0.94) * (exp(-dRibbonA * 0.72) * 0.36 + softRim * 0.22) * calmGain;

  // ==============================================================
  // 3) CRACKLING ELECTRICITY — ACTIVATES ONLY WHILE CRAFTING (uElectric > 0)!
  // ==============================================================
  if (uElectric > 0.015) {
    float tElec = uTime * (6.2 + uElectric * 3.8);
    float tSnap = floor(tElec * 12.0) * 0.37;

    vec2 eCoord1 = dir * 3.0 + vec2(cos(tElec * 0.7), sin(tElec * 0.6)) * 1.4;
    float n1 = fbm(eCoord1 * 2.3 + vec2(tSnap, -tElec * 1.8));
    float jitter1 = (n1 - 0.5) * 34.0 * reachScale;
    float distArc1 = abs(d - (8.0 * reachScale + jitter1));
    float gate1 = smoothstep(0.08, 0.65, sin(ang * 2.0 - tElec * 1.7) * 0.5 + 0.5 + n1 * 0.45);
    float core1 = exp(-distArc1 * 0.95) * gate1;
    float bloom1 = exp(-distArc1 * 0.2) * gate1;

    vec2 eCoord2 = dir * 4.6 + vec2(sin(-tElec * 0.9), cos(tElec * 0.8)) * 1.7;
    float n2 = fbm(eCoord2 * 2.7 + vec2(-tSnap * 1.3, tElec * 2.2));
    float jitter2 = (n2 - 0.5) * 42.0 * reachScale;
    float distArc2 = abs(d - (14.0 * reachScale + jitter2));
    float gate2 = smoothstep(0.14, 0.75, sin(ang * 3.0 + tElec * 2.3 + 1.4) * 0.5 + 0.5 + n2 * 0.38);
    float core2 = exp(-distArc2 * 1.05) * gate2;
    float bloom2 = exp(-distArc2 * 0.22) * gate2;

    // Erratic shooting radial lightning whips firing outward off the card edges during crafting!
    float snapFast = floor(uTime * 18.0);
    float radialWarp = (fbm(vec2(outD * 0.055 - uTime * 8.0, ang * 3.4 + snapFast * 0.91)) - 0.5) * 0.42;
    float sector = sin((ang + radialWarp) * 7.0 + snapFast * 2.37);
    float boltRay = exp(-abs(sector) * (14.0 + outD * 0.08));
    float sectorId = floor(((ang + 3.14159) / 6.28318) * 7.0);
    float rayFlicker = step(0.36, hash(vec2(sectorId, snapFast)));
    float reachMask = smoothstep(-2.0, 4.0, d) * smoothstep(104.0 * reachScale, 12.0, outD);
    float shootCore = boltRay * rayFlicker * reachMask * 1.5;
    float shootBloom = exp(-abs(sector) * 4.5) * rayFlicker * reachMask * 0.85;

    glowRgb += uPrimary * (bloom1 * 1.1 + shootBloom * 1.15) * uElectric;
    glowRgb += uSecondary * (bloom2 * 0.95 + shootBloom * 0.65) * uElectric;
    glowRgb += vec3(1.0, 0.99, 0.96) * (core1 * 1.5 + core2 * 1.25 + shootCore * 1.55) * uElectric;
  }

  // ==============================================================
  // 4) UPGRADE BURST SHOCKWAVE (when craft completes!)
  // ==============================================================
  if (uBurstAge >= 0.0 && uBurstAge <= 1.0) {
    float bp = uBurstAge;
    float ease = 1.0 - pow(1.0 - bp, 3.0);
    float fade = pow(1.0 - bp, 1.45);
    vec3 burstCol = uBurstType > 1.5
      ? vec3(1.0, 0.28, 0.36)
      : (uBurstType > 0.5 ? uPrimary : vec3(1.0, 0.86, 0.38));

    float waveR = 4.0 + ease * 108.0 * reachScale;
    float waveJitter = (fbm(dir * 5.0 + vec2(bp * 8.0, floor(uTime * 16.0))) - 0.5) * 16.0 * reachScale;
    float dWave = abs(d - (waveR + waveJitter));
    float waveCore = exp(-dWave * 0.42) * fade;
    float waveGlow = exp(-dWave * 0.11) * fade;
    float rimFlash = exp(-outD * 0.065) * fade * 1.3 * rimBand;

    glowRgb += burstCol * (waveGlow * 1.4 + rimFlash);
    glowRgb += vec3(1.0, 0.98, 0.92) * (waveCore * 1.75 + rimFlash * 0.5);

    if (uBurstType > 1.5) {
      shadowAlpha = clamp(shadowAlpha + fade * 0.32 * exp(-outD * 0.025) * rimBand, 0.0, 0.95);
    }
  }

  float outerMask = smoothstep(-6.0, 1.0, d) * canvasMask;
  glowRgb *= outerMask;

  float glowPeak = max(glowRgb.r, max(glowRgb.g, glowRgb.b));
  vec3 finalRgb = shadowRgb * shadowAlpha + glowRgb;
  finalRgb = finalRgb / (1.0 + max(vec3(0.0), finalRgb - vec3(0.85)) * 0.35);
  float finalAlpha = clamp(shadowAlpha + clamp(glowPeak * 0.24, 0.0, 0.6), 0.0, 0.95);

  gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), finalAlpha);
}
`

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type)
  if (!s) return null
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s)
    return null
  }
  return s
}

export function FusionLightningVfx({
  mode,
  palette = 'arcane',
  burst = null,
  compact = false,
  shape = 'card',
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sparkCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const modeRef = useRef<FusionVfxMode>(mode)
  const paletteRef = useRef<FusionVfxPalette>(palette)
  const lastBurstSeqRef = useRef<number>(0)
  const burstStateRef = useRef<{ startMs: number; kind: FusionVfxBurstKind } | null>(null)
  const sparkBurstQueueRef = useRef<FusionVfxBurstKind | null>(null)

  modeRef.current = mode
  paletteRef.current = palette

  useEffect(() => {
    if (burst && burst.seq !== lastBurstSeqRef.current) {
      lastBurstSeqRef.current = burst.seq
      burstStateRef.current = { startMs: performance.now(), kind: burst.kind }
      sparkBurstQueueRef.current = burst.kind
    }
  }, [burst])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const isButton = shape === 'button'
    const W = isButton ? 470 : compact ? 430 : 520
    const H = isButton ? 168 : compact ? 520 : 656
    const cardHW = isButton ? 166 : compact ? 132 : 168
    const cardHH = isButton ? 27 : compact ? 186 : 236
    const cornerR = isButton ? 18 : compact ? 13 : 16
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      depth: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    })
    if (!gl) return

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC)
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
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

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW)

    const aPos = gl.getAttribLocation(prog, 'aPos')
    const uResolution = gl.getUniformLocation(prog, 'uResolution')
    const uCardHalf = gl.getUniformLocation(prog, 'uCardHalf')
    const uCornerR = gl.getUniformLocation(prog, 'uCornerR')
    const uShape = gl.getUniformLocation(prog, 'uShape')
    const uTime = gl.getUniformLocation(prog, 'uTime')
    const uIntensity = gl.getUniformLocation(prog, 'uIntensity')
    const uElectric = gl.getUniformLocation(prog, 'uElectric')
    const uPrimary = gl.getUniformLocation(prog, 'uPrimary')
    const uSecondary = gl.getUniformLocation(prog, 'uSecondary')
    const uShadowTint = gl.getUniformLocation(prog, 'uShadowTint')
    const uBurstAge = gl.getUniformLocation(prog, 'uBurstAge')
    const uBurstType = gl.getUniformLocation(prog, 'uBurstType')

    let rafId = 0
    const startTs = performance.now()
    let smoothIntensity = 0.14
    let smoothElectric = 0.0

    const render = (now: number) => {
      rafId = window.requestAnimationFrame(render)
      if (document.hidden) return

      const t = (now - startTs) * 0.001
      const m = modeRef.current
      const targetIntensity = m === 'casting' ? 1.55 : m === 'charged' ? 1.05 : m === 'ready' ? 0.82 : 0.14
      smoothIntensity += (targetIntensity - smoothIntensity) * 0.08

      // When idle (no card placed yet), keep a faint pale misty-white/silver rim; once a card is placed, activate palette!
      const rawPal = PALETTES[paletteRef.current]
      const actMix = Math.min(1, Math.max(0, (smoothIntensity - 0.14) / 0.58))
      const mixC = (a: number, b: number) => a + (b - a) * actMix
      const pal = {
        primary: [mixC(0.76, rawPal.primary[0]), mixC(0.8, rawPal.primary[1]), mixC(0.88, rawPal.primary[2])] as Rgb,
        secondary: [mixC(0.66, rawPal.secondary[0]), mixC(0.7, rawPal.secondary[1]), mixC(0.8, rawPal.secondary[2])] as Rgb,
        shadow: rawPal.shadow,
      }

      let burstAge = -1.0
      let burstType = 0.0
      const b = burstStateRef.current
      if (b) {
        const dur = b.kind === 'win' ? 1150 : 880
        const age = (now - b.startMs) / dur
        if (age >= 0 && age <= 1) {
          burstAge = age
          burstType = b.kind === 'fail' ? 2.0 : b.kind === 'win' ? 0.0 : 1.0
        } else if (age > 1) {
          burstStateRef.current = null
        }
      }

      // Electricity ONLY fires during active crafting (Valmista pressed -> casting) & craft completion bursts!
      const targetElectric = m === 'casting' ? 1.0 : (burstAge >= 0 && burstAge < 0.78 ? (1 - burstAge / 0.78) * 1.0 : 0.0)
      smoothElectric += (targetElectric - smoothElectric) * (targetElectric > smoothElectric ? 0.28 : 0.08)

      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.enableVertexAttribArray(aPos)
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

      gl.uniform2f(uResolution, W, H)
      gl.uniform2f(uCardHalf, cardHW, cardHH)
      gl.uniform1f(uCornerR, cornerR)
      gl.uniform1f(uShape, isButton ? 1.0 : 0.0)
      gl.uniform1f(uTime, t)
      gl.uniform1f(uIntensity, smoothIntensity)
      gl.uniform1f(uElectric, smoothElectric)
      gl.uniform3f(uPrimary, pal.primary[0], pal.primary[1], pal.primary[2])
      gl.uniform3f(uSecondary, pal.secondary[0], pal.secondary[1], pal.secondary[2])
      gl.uniform3f(uShadowTint, pal.shadow[0], pal.shadow[1], pal.shadow[2])
      gl.uniform1f(uBurstAge, burstAge)
      gl.uniform1f(uBurstType, burstType)

      gl.drawArrays(gl.TRIANGLES, 0, 6)
    }

    rafId = window.requestAnimationFrame(render)
    return () => {
      window.cancelAnimationFrame(rafId)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext()
      } catch {
        // ignore
      }
    }
  }, [compact, shape])

  // Sparks & erratic electric whips fire ONLY while crafting (casting) and on craft completion bursts!
  useEffect(() => {
    if (shape !== 'card') return
    const canvas = sparkCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = compact ? 430 : 520
    const H = compact ? 520 : 656
    const cx = W / 2
    const cy = H / 2
    const hw = compact ? 132 : 168
    const hh = compact ? 186 : 236
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)

    type Spark = {
      x: number; y: number
      vx: number; vy: number
      age: number; life: number
      size: number
      rgb: [number, number, number]
    }
    type WhipBolt = {
      pts: { x: number; y: number }[]
      age: number; life: number
      rgb: [number, number, number]
    }

    const sparks: Spark[] = []
    const whips: WhipBolt[] = []
    let sparkAcc = 0
    let whipCd = 0.06
    let lastTs = performance.now()
    let rafId = 0

    const sampleEdge = (): { x: number; y: number; nx: number; ny: number } => {
      const perim = 4 * (hw + hh)
      let d = Math.random() * perim
      if (d < 2 * hw) return { x: cx - hw + d, y: cy - hh, nx: (Math.random() - 0.5) * 0.6, ny: -1 }
      d -= 2 * hw
      if (d < 2 * hh) return { x: cx + hw, y: cy - hh + d, nx: 1, ny: (Math.random() - 0.5) * 0.6 }
      d -= 2 * hh
      if (d < 2 * hw) return { x: cx + hw - d, y: cy + hh, nx: (Math.random() - 0.5) * 0.6, ny: 1 }
      d -= 2 * hw
      return { x: cx - hw, y: cy + hh - d, nx: -1, ny: (Math.random() - 0.5) * 0.6 }
    }

    const to255 = (c: Rgb): [number, number, number] => [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)]

    const spawnSpark = (speedBoost: number, overrideRgb?: [number, number, number]) => {
      const pt = sampleEdge()
      const len = Math.hypot(pt.nx, pt.ny) || 1
      const nx = pt.nx / len
      const ny = pt.ny / len
      const pal = PALETTES[paletteRef.current]
      const rgb = overrideRgb ?? to255(Math.random() < 0.6 ? pal.primary : pal.secondary)
      const spd = (55 + Math.random() * 145) * speedBoost
      sparks.push({
        x: pt.x + nx * (1 + Math.random() * 6),
        y: pt.y + ny * (1 + Math.random() * 6),
        vx: nx * spd + (Math.random() - 0.5) * 70 * speedBoost,
        vy: ny * spd - 24 + (Math.random() - 0.5) * 70 * speedBoost,
        age: 0,
        life: 0.24 + Math.random() * 0.44,
        size: 1.4 + Math.random() * 2.1,
        rgb,
      })
    }

    const spawnWhip = (overrideRgb?: [number, number, number]) => {
      const pt = sampleEdge()
      const len = Math.hypot(pt.nx, pt.ny) || 1
      const baseAng = Math.atan2(pt.ny / len, pt.nx / len) + (Math.random() - 0.5) * 0.7
      const totalLen = 36 + Math.random() * 58
      const steps = 6
      const pts: { x: number; y: number }[] = [{ x: pt.x, y: pt.y }]
      let curX = pt.x
      let curY = pt.y
      for (let i = 1; i <= steps; i++) {
        const seg = totalLen / steps
        const jitterAng = baseAng + (Math.random() - 0.5) * 1.15
        curX += Math.cos(jitterAng) * seg
        curY += Math.sin(jitterAng) * seg
        pts.push({ x: curX, y: curY })
      }
      const pal = PALETTES[paletteRef.current]
      whips.push({
        pts,
        age: 0,
        life: 0.1 + Math.random() * 0.12,
        rgb: overrideRgb ?? to255(Math.random() < 0.55 ? pal.primary : pal.secondary),
      })
    }

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick)
      if (document.hidden) {
        lastTs = now
        return
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now

      const isCasting = modeRef.current === 'casting'

      if (sparkBurstQueueRef.current) {
        const kind = sparkBurstQueueRef.current
        sparkBurstQueueRef.current = null
        const burstRgb: [number, number, number] = kind === 'fail'
          ? [255, 86, 108]
          : kind === 'win'
            ? [255, 224, 118]
            : to255(PALETTES[paletteRef.current].primary)
        const count = kind === 'win' ? 78 : 52
        for (let i = 0; i < count; i++) {
          spawnSpark(kind === 'win' ? 1.85 : 1.45, i % 3 === 0 ? [255, 250, 225] : burstRgb)
        }
        for (let i = 0; i < (kind === 'win' ? 9 : 6); i++) {
          spawnWhip(burstRgb)
        }
      }

      if (isCasting) {
        sparkAcc += dt * 76
        while (sparkAcc >= 1) {
          sparkAcc -= 1
          if (sparks.length < 180) spawnSpark(1.55)
        }
        whipCd -= dt
        if (whipCd <= 0) {
          spawnWhip()
          if (Math.random() < 0.55) spawnWhip()
          whipCd = 0.045 + Math.random() * 0.055
        }
      } else {
        sparkAcc = 0
      }

      if (sparks.length === 0 && whips.length === 0) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, W, H)
        return
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      for (let i = whips.length - 1; i >= 0; i--) {
        const w = whips[i]
        w.age += dt
        if (w.age >= w.life) {
          whips.splice(i, 1)
          continue
        }
        const a = Math.pow(1 - w.age / w.life, 1.2)
        const trace = () => {
          ctx.beginPath()
          ctx.moveTo(w.pts[0].x, w.pts[0].y)
          for (let k = 1; k < w.pts.length; k++) ctx.lineTo(w.pts[k].x, w.pts[k].y)
          ctx.stroke()
        }
        ctx.strokeStyle = `rgba(${w.rgb[0]},${w.rgb[1]},${w.rgb[2]},${(a * 0.45).toFixed(3)})`
        ctx.lineWidth = 5.5
        trace()
        ctx.strokeStyle = `rgba(255,252,245,${(a * 0.96).toFixed(3)})`
        ctx.lineWidth = 1.4
        trace()
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.age += dt
        if (s.age >= s.life) {
          sparks.splice(i, 1)
          continue
        }
        s.vy += 120 * dt
        s.vx *= Math.pow(0.94, dt * 60)
        s.vy *= Math.pow(0.94, dt * 60)
        const px = s.x
        const py = s.y
        s.x += s.vx * dt
        s.y += s.vy * dt

        const a = Math.pow(1 - s.age / s.life, 1.3)
        const tailX = s.x - s.vx * 0.028
        const tailY = s.y - s.vy * 0.028

        ctx.strokeStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${(a * 0.65).toFixed(3)})`
        ctx.lineWidth = s.size * 2.6
        ctx.beginPath()
        ctx.moveTo(tailX, tailY)
        ctx.lineTo(px, py)
        ctx.stroke()

        ctx.strokeStyle = `rgba(255,252,240,${Math.min(1, a * 0.98).toFixed(3)})`
        ctx.lineWidth = s.size * 0.95
        ctx.beginPath()
        ctx.moveTo(tailX, tailY)
        ctx.lineTo(s.x, s.y)
        ctx.stroke()
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [compact, shape])

  return (
    <>
      <canvas
        ref={canvasRef}
        className={`wv2-border-shader ${shape === 'button' ? 'is-button' : compact ? 'is-compact' : ''}`}
        aria-hidden="true"
      />
      {shape === 'card' && (
        <canvas
          ref={sparkCanvasRef}
          className={`wv2-spark-canvas ${compact ? 'is-compact' : ''}`}
          aria-hidden="true"
        />
      )}
    </>
  )
}
