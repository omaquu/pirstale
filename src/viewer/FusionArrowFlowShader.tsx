import { useEffect, useRef } from 'react'

export type ArrowFlowGeom = {
  w: number
  h: number
  x1Top: number
  y1Top: number
  x1Bot: number
  y1Bot: number
  x2: number
  y2Top: number
  y2Bot: number
}

type Props = {
  geom: ArrowFlowGeom
  active: boolean
  casting: boolean
  surgeSeq: number
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

// WebGL GLSL Flowing Fluid-Energy / Water-Plasma Glow Shader following the exact cubic Bezier arrows
// from Pohjakortti (top) and Uhrikortti (bottom) directly into the Lopputulos main card!
const FRAG_SRC = `
precision highp float;

varying vec2 vUv;

uniform vec2 uRes;
uniform float uTime;
uniform float uActive;    // 0.0 idle -> 1.0 charged -> 1.8 casting
uniform float uSurge;     // 0..1 burst boost

// Top stream (Pohjakortti -> Lopputulos) cubic bezier control points
uniform vec2 uT0;
uniform vec2 uT1;
uniform vec2 uT2;
uniform vec2 uT3;

// Bottom stream (Uhrikortti -> Lopputulos) cubic bezier control points
uniform vec2 uB0;
uniform vec2 uB1;
uniform vec2 uB2;
uniform vec2 uB3;

float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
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
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.02 + vec2(11.3, 27.1);
    a *= 0.5;
  }
  return v;
}

vec2 cubicPt(vec2 p0, vec2 p1, vec2 p2, vec2 p3, float t) {
  float u = 1.0 - t;
  return u * u * u * p0 + 3.0 * u * u * t * p1 + 3.0 * u * t * t * p2 + t * t * t * p3;
}

// Returns vec3(absDist, signedNormalOffset, curveParamS)
vec3 bezierCoords(vec2 px, vec2 p0, vec2 p1, vec2 p2, vec2 p3) {
  float bestD2 = 1e9;
  float bestSigned = 0.0;
  float bestS = 0.0;
  vec2 prev = p0;
  const int STEPS = 20;
  for (int i = 1; i <= STEPS; i++) {
    float s1 = float(i) / float(STEPS);
    float s0 = float(i - 1) / float(STEPS);
    vec2 cur = cubicPt(p0, p1, p2, p3, s1);
    vec2 ab = cur - prev;
    float ab2 = max(1e-4, dot(ab, ab));
    float h = clamp(dot(px - prev, ab) / ab2, 0.0, 1.0);
    vec2 proj = prev + ab * h;
    vec2 diff = px - proj;
    float d2 = dot(diff, diff);
    if (d2 < bestD2) {
      bestD2 = d2;
      float len = sqrt(ab2);
      vec2 n = vec2(-ab.y, ab.x) / len;
      bestSigned = dot(diff, n);
      bestS = mix(s0, s1, h);
    }
    prev = cur;
  }
  return vec3(sqrt(bestD2), bestSigned, bestS);
}

vec3 renderFluidStream(
  vec2 px,
  vec2 p0, vec2 p1, vec2 p2, vec2 p3,
  vec3 startCol, vec3 endCol,
  float timeOffset
) {
  vec3 bc = bezierCoords(px, p0, p1, p2, p3);
  float dist = bc.x;
  float nOff = bc.y;
  float s = bc.z;

  // Quick early-out outside max bloom radius
  if (dist > 64.0) return vec3(0.0);

  float flowSpeed = 1.35 + uActive * 1.15 + uSurge * 1.4;
  float t = uTime * flowSpeed + timeOffset;

  // Taper width slightly thicker in the middle & into the impact point
  float endFade = smoothstep(0.0, 0.05, s) * smoothstep(1.0, 0.96, s);
  float streamWidth = 7.5 + uActive * 4.0 + uSurge * 5.0;

  // Liquid/water-energy domain warp flowing strictly from s=0 (left card) -> s=1 (Lopputulos)
  vec2 fluidUv = vec2(s * 4.8 - t * 1.35, nOff * 0.085);
  float w1 = fbm(fluidUv + vec2(0.0, sin(s * 6.283 - t * 2.2) * 0.35));
  float w2 = fbm(fluidUv * 1.9 + vec2(-t * 0.85, w1 * 1.6));

  // Rippling fluid ribbon & caustic highlights moving into the main card
  float ribbonWave = sin(s * 11.0 - t * 3.8 + w1 * 4.5) * (3.2 + uActive * 1.6);
  float dFluid = abs(nOff - ribbonWave * 0.65);
  float dFluid2 = abs(nOff + ribbonWave * 0.55 - (w2 - 0.5) * 9.0);

  // Caustic watery shimmer bands travelling left -> right
  float caustic = smoothstep(0.32, 0.82, w2) * (0.65 + 0.35 * sin(s * 16.0 - t * 5.2 + w1 * 5.0));

  // Travelling luminous droplets / energy surges pouring into the main card
  float pulsePhase = fract(s * 1.65 - t * 0.62);
  float surgePulse = exp(-pow((pulsePhase - 0.5) * 4.6, 2.0));
  float pulsePhase2 = fract(s * 1.65 - t * 0.62 + 0.5);
  float surgePulse2 = exp(-pow((pulsePhase2 - 0.5) * 5.5, 2.0)) * 0.72;

  // HDR Glow Shader exponential layers
  float bodyGlow = exp(-dist / (streamWidth * 0.95)) * (0.42 + 0.55 * caustic) * (0.75 + 0.55 * surgePulse + 0.35 * surgePulse2);
  float fluidRibbon1 = exp(-dFluid / (2.4 + uActive * 0.8)) * (0.62 + 0.55 * w1);
  float fluidRibbon2 = exp(-dFluid2 / (2.0 + uActive * 0.7)) * (0.45 + 0.55 * w2);
  float hotCore = exp(-dFluid * 0.78) * (0.7 + 0.75 * surgePulse + 0.4 * surgePulse2);
  float wideBloom = exp(-dist * 0.052) * (0.24 + uActive * 0.14 + uSurge * 0.25);

  // Color smoothly transitions from left card color (cyan or violet) into warm golden-white at Lopputulos
  vec3 streamCol = mix(startCol, endCol, smoothstep(0.15, 0.95, s));
  vec3 causticCol = mix(streamCol, vec3(0.88, 0.98, 1.0), 0.45);

  float gain = (0.68 + uActive * 0.42 + uSurge * 0.65) * (0.35 + 0.65 * endFade);
  vec3 col = vec3(0.0);
  col += streamCol * (wideBloom + bodyGlow * 0.95);
  col += causticCol * (fluidRibbon1 * 0.85 + fluidRibbon2 * 0.65);
  col += vec3(1.0, 0.98, 0.94) * hotCore * 1.15;
  col *= gain;

  // Glowing origin socket orb on Pohjakortti / Uhrikortti right border
  float dStart = length(px - p0);
  float startOrb = exp(-dStart * 0.16) * (0.85 + uActive * 0.35) + exp(-dStart * 0.065) * 0.38;
  col += mix(startCol, vec3(1.0), 0.45) * startOrb;

  // Luminous fluid impact flare + glowing chevron where stream pours INTO Lopputulos card
  vec2 tipDiff = px - p3;
  float dEnd = length(tipDiff);
  float endFlare = exp(-dEnd * 0.12) * (1.05 + uActive * 0.55 + uSurge * 0.8) + exp(-dEnd * 0.048) * 0.45;
  // Crisp glowing arrowhead pointing right into Lopputulos (tipDiff.x <= 2)
  float arrowX = -tipDiff.x;
  float inArrow = step(-2.0, arrowX) * step(arrowX, 18.0);
  float arrowEdge = abs(abs(tipDiff.y) - arrowX * 0.52);
  float arrowGlow = inArrow * exp(-arrowEdge * 0.65) * smoothstep(18.0, 2.0, arrowX) * (0.95 + uActive * 0.35);

  col += mix(endCol, vec3(1.0, 0.97, 0.86), 0.52) * (endFlare + arrowGlow * 1.1);
  return col;
}

void main() {
  // Screen-space pixels matching DOM top-left origin (y flipped vs WebGL)
  vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);

  vec3 topStream = renderFluidStream(
    px, uT0, uT1, uT2, uT3,
    vec3(0.28, 0.84, 1.0),   // Liquid aqua-cyan from Pohjakortti
    vec3(1.0, 0.84, 0.42),   // Golden-white pouring into Lopputulos
    0.0
  );

  vec3 botStream = renderFluidStream(
    px, uB0, uB1, uB2, uB3,
    vec3(0.76, 0.42, 1.0),   // Arcane violet-liquid from Uhrikortti
    vec3(1.0, 0.84, 0.42),   // Golden-white pouring into Lopputulos
    2.3
  );

  vec3 total = topStream + botStream;
  // Soft HDR rolloff
  total = total / (1.0 + max(vec3(0.0), total - vec3(0.9)) * 0.38);
  float alpha = clamp(max(total.r, max(total.g, total.b)), 0.0, 1.0);
  gl_FragColor = vec4(clamp(total, 0.0, 1.0), alpha);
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

export function FusionArrowFlowShader({ geom, active, casting, surgeSeq }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const geomRef = useRef<ArrowFlowGeom>(geom)
  const activeRef = useRef(active)
  const castingRef = useRef(casting)
  const surgeStartRef = useRef<number>(-99999)
  const lastSurgeSeqRef = useRef<number>(surgeSeq)

  geomRef.current = geom
  activeRef.current = active
  castingRef.current = casting

  useEffect(() => {
    if (surgeSeq > 0 && surgeSeq !== lastSurgeSeqRef.current) {
      lastSurgeSeqRef.current = surgeSeq
      surgeStartRef.current = performance.now()
    }
  }, [surgeSeq])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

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
    const uRes = gl.getUniformLocation(prog, 'uRes')
    const uTime = gl.getUniformLocation(prog, 'uTime')
    const uActive = gl.getUniformLocation(prog, 'uActive')
    const uSurge = gl.getUniformLocation(prog, 'uSurge')
    const uT0 = gl.getUniformLocation(prog, 'uT0')
    const uT1 = gl.getUniformLocation(prog, 'uT1')
    const uT2 = gl.getUniformLocation(prog, 'uT2')
    const uT3 = gl.getUniformLocation(prog, 'uT3')
    const uB0 = gl.getUniformLocation(prog, 'uB0')
    const uB1 = gl.getUniformLocation(prog, 'uB1')
    const uB2 = gl.getUniformLocation(prog, 'uB2')
    const uB3 = gl.getUniformLocation(prog, 'uB3')

    const startTs = performance.now()
    let smoothActive = activeRef.current ? 1.0 : 0.25
    let rafId = 0

    const render = (now: number) => {
      rafId = window.requestAnimationFrame(render)
      if (document.hidden) return

      const g = geomRef.current
      const w = Math.max(10, Math.round(g.w))
      const h = Math.max(10, Math.round(g.h))
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const pw = Math.round(w * dpr)
      const ph = Math.round(h * dpr)
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
      }

      const targetAct = castingRef.current ? 1.75 : activeRef.current ? 1.0 : 0.28
      smoothActive += (targetAct - smoothActive) * 0.08

      const surgeAge = (now - surgeStartRef.current) / 950
      const surge = surgeAge >= 0 && surgeAge <= 1 ? Math.pow(1 - surgeAge, 1.6) : 0

      const span = Math.max(24, g.x2 - Math.min(g.x1Top, g.x1Bot))
      const cx1 = g.x1Top + span * 0.56
      const cx2 = g.x2 - span * 0.44
      const cx1b = g.x1Bot + span * 0.56
      const tipX = g.x2 - 2

      gl.viewport(0, 0, pw, ph)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.enableVertexAttribArray(aPos)
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

      gl.uniform2f(uRes, w, h)
      gl.uniform1f(uTime, (now - startTs) * 0.001)
      gl.uniform1f(uActive, smoothActive)
      gl.uniform1f(uSurge, surge)

      gl.uniform2f(uT0, g.x1Top, g.y1Top)
      gl.uniform2f(uT1, cx1, g.y1Top)
      gl.uniform2f(uT2, cx2, g.y2Top)
      gl.uniform2f(uT3, tipX, g.y2Top)

      gl.uniform2f(uB0, g.x1Bot, g.y1Bot)
      gl.uniform2f(uB1, cx1b, g.y1Bot)
      gl.uniform2f(uB2, cx2, g.y2Bot)
      gl.uniform2f(uB3, tipX, g.y2Bot)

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
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="wv2-fusion-arcs is-measured wv2-arrow-flow-canvas"
      style={{ width: `${geom.w}px`, height: `${geom.h}px` }}
      aria-hidden="true"
    />
  )
}
