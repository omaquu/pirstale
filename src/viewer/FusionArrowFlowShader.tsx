import { useEffect, useRef } from 'react'

export type ArrowFlowGeom = {
  w: number
  h: number
  x1Top: number
  y1Top: number
  topHalfH: number
  x1Bot: number
  y1Bot: number
  botHalfH: number
  x2: number
  y2Top: number
  y2Bot: number
}

type Props = {
  geom: ArrowFlowGeom
  baseActive: boolean
  sacActive: boolean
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

// WebGL GLSL Converging Funnel Fluid-Energy Glow Shader:
// - Dormant (card not placed): faint misty-white ethereal fog drifting across the wide-to-narrow funnel
// - Activated (card placed): vivid glowing fluid-energy stream ignites & sweeps into Lopputulos independently per slot!
const FRAG_SRC = `
precision highp float;

varying vec2 vUv;

uniform vec2 uRes;
uniform float uTime;
uniform float uTopActive;   // 0.0 dormant misty white -> 1.0 active cyan-gold -> 1.7 casting
uniform float uBotActive;   // 0.0 dormant misty white -> 1.0 active violet-gold -> 1.7 casting
uniform float uTopIgnite;   // < 0 inactive, 0..1 travelling activation sweep
uniform float uBotIgnite;   // < 0 inactive, 0..1 travelling activation sweep
uniform float uSurge;       // 0..1 burst boost

// Top funnel: (x1, y1, startHalfH) -> (x2, y2)
uniform vec3 uTopStart;
uniform vec2 uTopEnd;

// Bottom funnel: (x1, y1, startHalfH) -> (x2, y2)
uniform vec3 uBotStart;
uniform vec2 uBotEnd;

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
  float a = 0.52;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(11.3, 27.1);
    a *= 0.5;
  }
  return v;
}

vec3 renderFunnelStream(
  vec2 px,
  vec3 startInfo,   // x1, y1, halfH
  vec2 endPos,      // x2, y2
  vec3 startCol,
  vec3 endCol,
  float timeOffset,
  float actRaw,     // 0.0 dormant -> 1.0 active -> 1.7 casting
  float igniteAge   // < 0 none, 0..1 sweep wave
) {
  float x1 = startInfo.x;
  float y1 = startInfo.y;
  float startHalfH = max(24.0, startInfo.z * 0.96);
  float x2 = endPos.x;
  float y2 = endPos.y;
  float span = max(16.0, x2 - x1);

  float rawS = (px.x - x1) / span;
  if (rawS < -0.18 || rawS > 1.24) return vec3(0.0);
  float s = clamp(rawS, 0.0, 1.0);

  float act = clamp(actRaw, 0.0, 1.0);
  float over = max(0.0, actRaw - 1.0);

  // Smooth S-curve taper for top & bottom funnel boundaries (wide at card -> narrow focal point at Lopputulos)
  float taper = smoothstep(0.0, 1.0, pow(s, 0.82));
  float endHalfH = 9.0 + act * 3.5 + over * 3.5 + uSurge * 4.0;
  float yTop = mix(y1 - startHalfH, y2 - endHalfH, taper);
  float yBot = mix(y1 + startHalfH, y2 + endHalfH, taper);

  float cy = 0.5 * (yTop + yBot);
  float halfW = max(6.0, 0.5 * (yBot - yTop));
  float dy = px.y - cy;
  float absDy = abs(dy);

  if (absDy > halfW + 46.0) return vec3(0.0);

  float v = dy / halfW;
  float absV = abs(v);
  float outPx = max(0.0, absDy - halfW);

  float xMask = smoothstep(-10.0, 10.0, px.x - x1) * smoothstep(14.0, -3.0, px.x - x2);

  // =========================================================================
  // 1) DORMANT MISTY-WHITE FOG VEIL (visible before a card is placed!)
  // =========================================================================
  float tMist = uTime * 0.42 + timeOffset;
  vec2 mistUv = vec2(s * 2.6 - tMist * 0.55, v * 1.9);
  float m1 = fbm(mistUv);
  float m2 = fbm(mistUv * 1.6 + vec2(-tMist * 0.35, (m1 - 0.5) * 1.3));
  float mistMask = smoothstep(1.08, 0.25, absV) * exp(-outPx * 0.065);
  float mistWisps = smoothstep(0.22, 0.86, m2) * (0.55 + 0.45 * m1);
  // Subtle pale misty-white silhouette along funnel edges so player clearly sees the dormant path
  float mistRim = exp(-abs(absV - 0.92) * 5.2) * (0.28 + 0.32 * m1);
  float smDorm = s * s * (3.0 - 2.0 * s);
  float dormSlope = (y2 - y1) * 6.0 * s * (1.0 - s) / span;
  float dormLineDist = abs(px.y - mix(y1, y2, smDorm)) * inversesqrt(1.0 + dormSlope * dormSlope);
  float mistCenterLine = exp(-dormLineDist * 0.35) * 0.24;
  float mistFocus = mix(0.45, 0.85, pow(s, 0.9));
  vec3 dormantMist = vec3(0.82, 0.86, 0.94) * (mistMask * mistWisps * 0.36 + mistRim * 0.18 + mistCenterLine) * mistFocus * xMask;

  // =========================================================================
  // 2) ACTIVATED LUMINOUS FLUID-ENERGY GLOW STREAM (when card is placed!)
  // =========================================================================
  vec3 activeCol = vec3(0.0);
  if (act > 0.005) {
    float flowSpeed = 1.2 + act * 0.95 + over * 1.1 + uSurge * 1.4;
    float t = uTime * flowSpeed + timeOffset;

    vec2 fluidUv = vec2(s * 3.8 - t * 1.2, v * 2.4);
    float w1 = fbm(fluidUv + vec2(0.0, sin(s * 6.283 - t * 1.9) * 0.28));
    float w2 = fbm(fluidUv * 1.85 + vec2(-t * 0.85, (w1 - 0.5) * 1.8));

    float insideMask = smoothstep(1.06, 0.72, absV) * exp(-outPx * 0.085);
    float outerBloom = exp(-outPx * 0.055) * (0.24 + 0.16 * over);

    float waveCenter = sin(s * 9.0 - t * 3.4 + w1 * 4.2) * 0.14;
    float coreRibbon = exp(-abs(v - waveCenter) * 4.2) * (0.58 + 0.6 * w2);
    float sideRibbonA = exp(-abs(v - (0.52 + (w1 - 0.5) * 0.24)) * 6.5) * (0.45 + 0.55 * w2);
    float sideRibbonB = exp(-abs(v + (0.52 + (w2 - 0.5) * 0.24)) * 6.5) * (0.45 + 0.55 * w1);

    float rimDist = abs(absV - 0.94);
    float funnelRim = exp(-rimDist * (7.5 + s * 4.0)) * (0.44 + 0.48 * w1);

    float pulse1 = exp(-pow((fract(s * 1.45 - t * 0.55) - 0.5) * 4.2, 2.0));
    float pulse2 = exp(-pow((fract(s * 1.45 - t * 0.55 + 0.5) - 0.5) * 4.8, 2.0)) * 0.7;

    float focusBoost = mix(0.38, 1.55, pow(s, 1.25));
    float causticVeil = insideMask * (0.24 + 0.58 * smoothstep(0.24, 0.84, w2)) * (0.72 + 0.55 * pulse1 + 0.35 * pulse2);

    vec3 streamCol = mix(startCol, endCol, smoothstep(0.18, 0.94, s));
    vec3 causticCol = mix(streamCol, vec3(0.92, 0.98, 1.0), 0.42);

    // Travelling activation ignition wave when a card is newly placed in this slot!
    float igniteFront = 1.0;
    float igniteFlash = 0.0;
    if (igniteAge >= 0.0 && igniteAge <= 1.0) {
      float headS = igniteAge * 1.25;
      igniteFront = smoothstep(headS + 0.08, headS - 0.16, s);
      float waveDist = abs(s - headS);
      igniteFlash = exp(-waveDist * 10.0) * (1.0 - igniteAge * 0.65) * insideMask * 1.45;
    }

    float gain = (0.85 + over * 0.5 + uSurge * 0.65) * focusBoost * xMask * act * igniteFront;
    activeCol += streamCol * (outerBloom * 0.42 + causticVeil * 0.9 + funnelRim * 0.65);
    activeCol += causticCol * (coreRibbon * 0.62 + (sideRibbonA + sideRibbonB) * 0.48);
    activeCol *= gain;

    // =========================================================================
    // 2B) CRISP CURVED ENERGY LINE BEAM LAYERED RIGHT ON TOP OF THE WIDE FUNNEL!
    // =========================================================================
    float smCurve = s * s * (3.0 - 2.0 * s);
    float curveY = mix(y1, y2, smCurve);
    float slope = (y2 - y1) * 6.0 * s * (1.0 - s) / span;
    float invSlopeLen = inversesqrt(1.0 + slope * slope);
    float linePerp = (px.y - curveY) * invSlopeLen;
    float lineWave = sin(s * 12.0 - t * 3.8 + w1 * 3.8) * (2.6 + over * 1.4);
    float dLine = abs(linePerp - lineWave * 0.65);
    float dLine2 = abs(linePerp + lineWave * 0.55 - (w2 - 0.5) * 6.5);
    float lineEndFade = smoothstep(0.0, 0.04, s) * smoothstep(1.0, 0.96, s);

    float lineCore = exp(-dLine * 0.85) * (0.78 + 0.72 * pulse1 + 0.42 * pulse2);
    float lineMid = exp(-dLine * 0.26) * (0.62 + 0.48 * w1);
    float lineTwin = exp(-dLine2 * 0.44) * (0.44 + 0.48 * w2);
    float lineBloom = exp(-abs(linePerp) * 0.075) * (0.34 + over * 0.18 + uSurge * 0.25);

    vec3 beamCol = vec3(0.0);
    beamCol += streamCol * (lineBloom + lineMid * 0.95);
    beamCol += causticCol * lineTwin * 0.75;
    beamCol += vec3(1.0, 0.98, 0.94) * lineCore * 1.28;
    activeCol += beamCol * (0.85 + over * 0.45 + uSurge * 0.65) * (0.3 + 0.7 * lineEndFade) * xMask * act * igniteFront;

    // Glowing origin orb on source card centerline
    float dOrigin = length(px - vec2(x1, y1));
    activeCol += mix(startCol, vec3(1.0), 0.45) * (exp(-dOrigin * 0.16) * 0.85 + exp(-dOrigin * 0.065) * 0.34) * act;

    activeCol += mix(streamCol, vec3(1.0), 0.65) * igniteFlash * xMask;

    // Subtle vertical luminous glow line hugging the source card's right edge
    float dStartX = abs(px.x - x1);
    float startEdgeGlow = exp(-dStartX * 0.16) * smoothstep(startHalfH + 14.0, startHalfH * 0.55, absDy) * (0.38 + over * 0.18) * act;
    activeCol += startCol * startEdgeGlow;

    // Concentrated radiant impact flare + crisp arrowhead where stream pours INTO Lopputulos
    vec2 tipDiff = px - endPos;
    float dEnd = length(tipDiff);
    float endFlare = exp(-dEnd * 0.09) * (1.1 + over * 0.55 + uSurge * 0.85) + exp(-dEnd * 0.038) * 0.4;
    float arrowX = -tipDiff.x;
    float inArrow = step(-2.0, arrowX) * step(arrowX, 17.0);
    float arrowEdge = abs(abs(tipDiff.y) - arrowX * 0.52);
    float arrowGlow = inArrow * exp(-arrowEdge * 0.65) * smoothstep(17.0, 2.0, arrowX) * 0.95;
    activeCol += mix(endCol, vec3(1.0, 0.97, 0.88), 0.52) * (endFlare + arrowGlow) * smoothstep(22.0, -4.0, px.x - x2) * act * igniteFront;
  }

  // Blend smoothly from faint misty white fog -> full vivid active glow stream
  return dormantMist * (1.0 - act * 0.82) + activeCol;
}

void main() {
  vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);

  vec3 topStream = renderFunnelStream(
    px, uTopStart, uTopEnd,
    vec3(0.28, 0.84, 1.0),   // Liquid aqua-cyan funnel from Pohjakortti
    vec3(1.0, 0.86, 0.46),   // Golden-white concentrated into Lopputulos
    0.0,
    uTopActive,
    uTopIgnite
  );

  vec3 botStream = renderFunnelStream(
    px, uBotStart, uBotEnd,
    vec3(0.76, 0.42, 1.0),   // Arcane violet funnel from Uhrikortti
    vec3(1.0, 0.86, 0.46),   // Golden-white concentrated into Lopputulos
    2.4,
    uBotActive,
    uBotIgnite
  );

  vec3 total = topStream + botStream;
  total = total / (1.0 + max(vec3(0.0), total - vec3(0.88)) * 0.36);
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

export function FusionArrowFlowShader({ geom, baseActive, sacActive, casting, surgeSeq }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const geomRef = useRef<ArrowFlowGeom>(geom)
  const baseActiveRef = useRef(baseActive)
  const sacActiveRef = useRef(sacActive)
  const castingRef = useRef(casting)
  const topIgniteStartRef = useRef<number>(-99999)
  const botIgniteStartRef = useRef<number>(-99999)
  const surgeStartRef = useRef<number>(-99999)
  const lastSurgeSeqRef = useRef<number>(surgeSeq)

  geomRef.current = geom
  castingRef.current = casting

  // Trigger travelling activation wave whenever Pohjakortti becomes placed
  useEffect(() => {
    if (baseActive && !baseActiveRef.current) {
      topIgniteStartRef.current = performance.now()
    }
    baseActiveRef.current = baseActive
  }, [baseActive])

  // Trigger travelling activation wave whenever Uhrikortti becomes placed
  useEffect(() => {
    if (sacActive && !sacActiveRef.current) {
      botIgniteStartRef.current = performance.now()
    }
    sacActiveRef.current = sacActive
  }, [sacActive])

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
    const uTopActive = gl.getUniformLocation(prog, 'uTopActive')
    const uBotActive = gl.getUniformLocation(prog, 'uBotActive')
    const uTopIgnite = gl.getUniformLocation(prog, 'uTopIgnite')
    const uBotIgnite = gl.getUniformLocation(prog, 'uBotIgnite')
    const uSurge = gl.getUniformLocation(prog, 'uSurge')
    const uTopStart = gl.getUniformLocation(prog, 'uTopStart')
    const uTopEnd = gl.getUniformLocation(prog, 'uTopEnd')
    const uBotStart = gl.getUniformLocation(prog, 'uBotStart')
    const uBotEnd = gl.getUniformLocation(prog, 'uBotEnd')

    const startTs = performance.now()
    let smoothTop = baseActiveRef.current ? 1.0 : 0.0
    let smoothBot = sacActiveRef.current ? 1.0 : 0.0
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

      const targetTop = baseActiveRef.current ? (castingRef.current ? 1.7 : 1.0) : 0.0
      const targetBot = sacActiveRef.current ? (castingRef.current ? 1.7 : 1.0) : 0.0
      smoothTop += (targetTop - smoothTop) * 0.1
      smoothBot += (targetBot - smoothBot) * 0.1

      const rawTopIg = (now - topIgniteStartRef.current) / 680
      const topIgnite = rawTopIg >= 0 && rawTopIg <= 1 ? rawTopIg : -1.0
      const rawBotIg = (now - botIgniteStartRef.current) / 680
      const botIgnite = rawBotIg >= 0 && rawBotIg <= 1 ? rawBotIg : -1.0

      const surgeAge = (now - surgeStartRef.current) / 950
      const surge = surgeAge >= 0 && surgeAge <= 1 ? Math.pow(1 - surgeAge, 1.6) : 0

      gl.viewport(0, 0, pw, ph)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.enableVertexAttribArray(aPos)
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

      gl.uniform2f(uRes, w, h)
      gl.uniform1f(uTime, (now - startTs) * 0.001)
      gl.uniform1f(uTopActive, smoothTop)
      gl.uniform1f(uBotActive, smoothBot)
      gl.uniform1f(uTopIgnite, topIgnite)
      gl.uniform1f(uBotIgnite, botIgnite)
      gl.uniform1f(uSurge, surge)

      gl.uniform3f(uTopStart, g.x1Top, g.y1Top, g.topHalfH)
      gl.uniform2f(uTopEnd, g.x2, g.y2Top)
      gl.uniform3f(uBotStart, g.x1Bot, g.y1Bot, g.botHalfH)
      gl.uniform2f(uBotEnd, g.x2, g.y2Bot)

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
