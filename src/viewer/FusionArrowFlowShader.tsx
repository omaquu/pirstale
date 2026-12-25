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

// WebGL GLSL Converging Funnel Fluid-Energy Glow Shader:
// Starts WIDE across the entire right edge of Pohjakortti (top) and Uhrikortti (bottom)
// and funnels/focuses smoothly down into a tight glowing energy stream entering Lopputulos!
const FRAG_SRC = `
precision highp float;

varying vec2 vUv;

uniform vec2 uRes;
uniform float uTime;
uniform float uActive;    // 0.35 idle -> 1.0 charged -> 1.75 casting
uniform float uSurge;     // 0..1 burst boost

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
  float timeOffset
) {
  float x1 = startInfo.x;
  float y1 = startInfo.y;
  float startHalfH = max(24.0, startInfo.z * 0.96);
  float x2 = endPos.x;
  float y2 = endPos.y;
  float span = max(16.0, x2 - x1);

  // Horizontal progress s in [0, 1] from source card edge -> Lopputulos card edge
  float rawS = (px.x - x1) / span;
  if (rawS < -0.18 || rawS > 1.24) return vec3(0.0);
  float s = clamp(rawS, 0.0, 1.0);

  // Smooth S-curve taper for top & bottom funnel boundaries (wide at card -> narrow focal point at Lopputulos)
  float taper = smoothstep(0.0, 1.0, pow(s, 0.82));
  float endHalfH = 10.0 + uActive * 2.5 + uSurge * 4.0;
  float yTop = mix(y1 - startHalfH, y2 - endHalfH, taper);
  float yBot = mix(y1 + startHalfH, y2 + endHalfH, taper);

  float cy = 0.5 * (yTop + yBot);
  float halfW = max(6.0, 0.5 * (yBot - yTop));
  float dy = px.y - cy;
  float absDy = abs(dy);

  // Quick early-out far outside funnel bloom
  if (absDy > halfW + 46.0) return vec3(0.0);

  // Normalized lateral coordinate inside the converging funnel: v in [-1, 1]
  float v = dy / halfW;
  float absV = abs(v);
  float outPx = max(0.0, absDy - halfW);

  // Smooth horizontal entry from behind source card edge & clean entry into Lopputulos card
  float xMask = smoothstep(-10.0, 10.0, px.x - x1) * smoothstep(14.0, -3.0, px.x - x2);

  float flowSpeed = 1.15 + uActive * 0.95 + uSurge * 1.4;
  float t = uTime * flowSpeed + timeOffset;

  // Domain-warped fluid / water-energy currents flowing & compressing from s=0 -> s=1
  vec2 fluidUv = vec2(s * 3.8 - t * 1.2, v * 2.4);
  float w1 = fbm(fluidUv + vec2(0.0, sin(s * 6.283 - t * 1.9) * 0.28));
  float w2 = fbm(fluidUv * 1.85 + vec2(-t * 0.85, (w1 - 0.5) * 1.8));

  // Funnel interior mask (soft luminous veil across the whole wide-to-narrow shape)
  float insideMask = smoothstep(1.06, 0.72, absV) * exp(-outPx * 0.085);
  float outerBloom = exp(-outPx * 0.055) * (0.22 + 0.14 * uActive);

  // Converging fluid/caustic ribbons compressed toward the focal point
  float waveCenter = sin(s * 9.0 - t * 3.4 + w1 * 4.2) * 0.14;
  float coreRibbon = exp(-abs(v - waveCenter) * 4.2) * (0.58 + 0.6 * w2);
  float sideRibbonA = exp(-abs(v - (0.52 + (w1 - 0.5) * 0.24)) * 6.5) * (0.45 + 0.55 * w2);
  float sideRibbonB = exp(-abs(v + (0.52 + (w2 - 0.5) * 0.24)) * 6.5) * (0.45 + 0.55 * w1);

  // Crisp glowing top & bottom funnel edge ribbons tracing the converging cone silhouette!
  float rimDist = abs(absV - 0.94);
  float funnelRim = exp(-rimDist * (7.5 + s * 4.0)) * (0.42 + 0.48 * w1);

  // Travelling luminous liquid-energy pulses accelerating into Lopputulos
  float pulse1 = exp(-pow((fract(s * 1.45 - t * 0.55) - 0.5) * 4.2, 2.0));
  float pulse2 = exp(-pow((fract(s * 1.45 - t * 0.55 + 0.5) - 0.5) * 4.8, 2.0)) * 0.7;

  // Energy conservation: gentle translucent veil near wide card edge -> blazing concentrated beam at Lopputulos!
  float focusBoost = mix(0.36, 1.55, pow(s, 1.25));
  float causticVeil = insideMask * (0.24 + 0.58 * smoothstep(0.24, 0.84, w2)) * (0.72 + 0.55 * pulse1 + 0.35 * pulse2);

  // Color smoothly transitions from card aura color into radiant golden-white as it concentrates into Lopputulos
  vec3 streamCol = mix(startCol, endCol, smoothstep(0.18, 0.94, s));
  vec3 causticCol = mix(streamCol, vec3(0.92, 0.98, 1.0), 0.42);

  float gain = (0.72 + uActive * 0.38 + uSurge * 0.7) * focusBoost * xMask;
  vec3 col = vec3(0.0);
  col += streamCol * (outerBloom * 0.45 + causticVeil * 1.05 + funnelRim * 0.72);
  col += causticCol * (coreRibbon * 0.82 + (sideRibbonA + sideRibbonB) * 0.55);
  col += vec3(1.0, 0.98, 0.93) * (coreRibbon * (0.42 + 0.75 * pow(s, 1.4)) + funnelRim * 0.25 * s);
  col *= gain;

  // Subtle vertical luminous glow line hugging the source card's right edge where the funnel begins
  float dStartX = abs(px.x - x1);
  float startEdgeGlow = exp(-dStartX * 0.16) * smoothstep(startHalfH + 14.0, startHalfH * 0.55, absDy) * (0.28 + uActive * 0.18);
  col += startCol * startEdgeGlow;

  // Concentrated radiant impact flare where the narrowed funnel pours INTO Lopputulos
  float dEnd = length(px - endPos);
  float endFlare = exp(-dEnd * 0.085) * (0.95 + uActive * 0.5 + uSurge * 0.9) + exp(-dEnd * 0.036) * 0.38;
  col += mix(endCol, vec3(1.0, 0.97, 0.88), 0.52) * endFlare * smoothstep(22.0, -4.0, px.x - x2);

  return col;
}

void main() {
  vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);

  vec3 topStream = renderFunnelStream(
    px, uTopStart, uTopEnd,
    vec3(0.28, 0.84, 1.0),   // Liquid aqua-cyan funnel from Pohjakortti
    vec3(1.0, 0.86, 0.46),   // Golden-white concentrated into Lopputulos
    0.0
  );

  vec3 botStream = renderFunnelStream(
    px, uBotStart, uBotEnd,
    vec3(0.76, 0.42, 1.0),   // Arcane violet funnel from Uhrikortti
    vec3(1.0, 0.86, 0.46),   // Golden-white concentrated into Lopputulos
    2.4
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
    const uTopStart = gl.getUniformLocation(prog, 'uTopStart')
    const uTopEnd = gl.getUniformLocation(prog, 'uTopEnd')
    const uBotStart = gl.getUniformLocation(prog, 'uBotStart')
    const uBotEnd = gl.getUniformLocation(prog, 'uBotEnd')

    const startTs = performance.now()
    let smoothActive = activeRef.current ? 1.0 : 0.42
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

      const targetAct = castingRef.current ? 1.75 : activeRef.current ? 1.0 : 0.42
      smoothActive += (targetAct - smoothActive) * 0.08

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
      gl.uniform1f(uActive, smoothActive)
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
