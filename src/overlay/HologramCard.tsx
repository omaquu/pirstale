import { useCursor } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { CanvasTexture, Color, Group, MathUtils, Path, ShaderMaterial, Shape, SRGBColorSpace, Texture, TextureLoader } from 'three'
import { artPath } from '../cards/card'
import { faceSize, imageWindow, landscapeWindow, portraitRectFor, portraitWindow } from '../cards/face'
import { maxUses } from '../cards/equipment.mjs'
import type { Card, PracticeHit } from '../cards/card'
import { CardFlames, type CardAuraMode } from './CardFlames'
import { CardImpact } from './CardImpact'
import { cardBack, cardFront, cardFrostOverlay, cardWearOverlay } from './textures'

// Shared soft dark tabletop drop-shadow underneath curled / worn cards (so lifted corners cast shadow, never flat purple backing!)
let cachedCardShadow: CanvasTexture | null = null
function getCardShadowTexture(): CanvasTexture {
  if (cachedCardShadow) return cachedCardShadow
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 180
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, 128, 180)
  ctx.save()
  ctx.filter = 'blur(7px)'
  ctx.fillStyle = 'rgba(4, 2, 10, 0.88)'
  ctx.beginPath()
  ctx.roundRect(14, 14, 100, 152, 14)
  ctx.fill()
  ctx.restore()
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  cachedCardShadow = tex
  return tex
}

const DEBUFF_SOCKETS = [
  { key: 'burning', icon: '🔥', glow: '#ff6a22', bg: '#3b1508' },
  { key: 'frozen', icon: '❄', glow: '#66e6ff', bg: '#0c2a3a' },
  { key: 'stunned', icon: '★', glow: '#ffe158', bg: '#382d08' },
  { key: 'webbed', icon: '🕸', glow: '#c88cff', bg: '#26143d' },
  { key: 'poisoned', icon: '☠', glow: '#72f042', bg: '#15300c' },
] as const

const BUFF_SOCKETS = [
  { key: 'shield', icon: '🛡', glow: '#54ccff', bg: '#0d2a42' },
  { key: 'atk', icon: '⚔', glow: '#ff9d42', bg: '#3b1f0b' },
  { key: 'crit', icon: '🎯', glow: '#ffd95e', bg: '#3a2d0a' },
  { key: 'doubleAtk', icon: '⚡', glow: '#d482ff', bg: '#2c1444' },
  { key: 'loot', icon: '🍀', glow: '#5ee88d', bg: '#0f321c' },
] as const

function paintTopDebuffPlate(canvas: HTMLCanvasElement, active: Record<string, boolean>) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const slotW = 46
  const gap = 4
  const totalW = DEBUFF_SOCKETS.length * slotW + (DEBUFF_SOCKETS.length - 1) * gap
  const startX = (canvas.width - totalW) / 2
  const cy = canvas.height / 2

  DEBUFF_SOCKETS.forEach((sock, i) => {
    const on = Boolean(active[sock.key])
    const cx = startX + i * (slotW + gap) + slotW / 2
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, 19, 0, Math.PI * 2)
    if (on) {
      ctx.shadowColor = sock.glow
      ctx.shadowBlur = 14
      ctx.fillStyle = sock.bg
      ctx.fill()
      ctx.lineWidth = 2.6
      ctx.strokeStyle = sock.glow
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
    } else {
      ctx.fillStyle = 'rgba(10, 8, 18, 0.52)'
      ctx.fill()
      ctx.lineWidth = 1.4
      ctx.strokeStyle = 'rgba(130, 118, 158, 0.28)'
      ctx.stroke()
      ctx.globalAlpha = 0.24
    }
    ctx.font = 'bold 21px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = on ? '#ffffff' : '#9688b4'
    ctx.fillText(sock.icon, cx, cy + 1)
    ctx.restore()
  })
}

function paintBottomHudPlate(
  canvas: HTMLCanvasElement,
  hp: number,
  maxHp: number,
  shieldHp: number,
  activeBuffs: Record<string, boolean>,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  // Flush tabletop HP bar + blue absorb shield segment
  const barX = 12
  const barY = 8
  const barW = canvas.width - 24
  const barH = 30
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(barX, barY, barW, barH, 15)
  ctx.fillStyle = 'rgba(12, 8, 22, 0.88)'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = shieldHp > 0 ? '#5cd4ff' : 'rgba(155, 130, 194, 0.72)'
  ctx.stroke()

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(barX + 2, barY + 2, barW - 4, barH - 4, 13)
  ctx.clip()

  const denom = Math.max(1, maxHp, hp + shieldHp)
  const hpW = Math.max(0, Math.min(barW - 4, ((barW - 4) * hp) / denom))
  const shW = Math.max(0, Math.min(barW - 4 - hpW, ((barW - 4) * shieldHp) / denom))
  const ratio = hp / Math.max(1, maxHp)
  const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0)
  if (ratio <= 0.3) {
    hpGrad.addColorStop(0, '#c7263b')
    hpGrad.addColorStop(1, '#ff6464')
  } else if (ratio <= 0.6) {
    hpGrad.addColorStop(0, '#d89a24')
    hpGrad.addColorStop(1, '#ffd45e')
  } else {
    hpGrad.addColorStop(0, '#2bb86d')
    hpGrad.addColorStop(1, '#6ef0a4')
  }
  if (hpW > 0) {
    ctx.fillStyle = hpGrad
    ctx.fillRect(barX + 2, barY + 2, hpW, barH - 4)
  }
  if (shW > 0) {
    const shGrad = ctx.createLinearGradient(barX + hpW, 0, barX + hpW + shW, 0)
    shGrad.addColorStop(0, '#26b0ff')
    shGrad.addColorStop(1, '#8cf0ff')
    ctx.fillStyle = shGrad
    ctx.fillRect(barX + 2 + hpW, barY + 2, shW, barH - 4)
  }
  ctx.restore()

  const label = `${hp}${shieldHp > 0 ? `+${shieldHp}` : ''}/${maxHp}`
  ctx.font = '800 18px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 4
  ctx.strokeStyle = 'rgba(6, 3, 12, 0.92)'
  ctx.strokeText(label, canvas.width / 2, barY + barH / 2 + 1)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(label, canvas.width / 2, barY + barH / 2 + 1)
  ctx.restore()

  // Engraved tabletop Buff sockets directly under the HP bar (dim when inactive, lit up when active!)
  const slotW = 44
  const gap = 5
  const totalW = BUFF_SOCKETS.length * slotW + (BUFF_SOCKETS.length - 1) * gap
  const startX = (canvas.width - totalW) / 2
  const cy = 67

  BUFF_SOCKETS.forEach((sock, i) => {
    const on = Boolean(activeBuffs[sock.key])
    const cx = startX + i * (slotW + gap) + slotW / 2
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, 18, 0, Math.PI * 2)
    if (on) {
      ctx.shadowColor = sock.glow
      ctx.shadowBlur = 13
      ctx.fillStyle = sock.bg
      ctx.fill()
      ctx.lineWidth = 2.5
      ctx.strokeStyle = sock.glow
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
    } else {
      ctx.fillStyle = 'rgba(10, 8, 18, 0.52)'
      ctx.fill()
      ctx.lineWidth = 1.4
      ctx.strokeStyle = 'rgba(130, 118, 158, 0.28)'
      ctx.stroke()
      ctx.globalAlpha = 0.24
    }
    ctx.font = 'bold 19px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = on ? '#ffffff' : '#9688b4'
    ctx.fillText(sock.icon, cx, cy + 1)
    ctx.restore()
  })
}

const AURA_COLORS: Record<CardAuraMode, string> = {
  fire: '#ff5c1a',
  arrows: '#6cf0ff',
  shadow: '#b868ff',
  ice: '#6ee2ff',
  holy: '#ffd86b',
  lightning: '#e6ff66',
  slash: '#ff5c8a',
}

function resolveAuraMode(
  weapon: string | null | undefined,
  element: string,
  burning: boolean,
  charging: boolean,
  fireActive: boolean,
): CardAuraMode {
  if (fireActive || (burning && !charging)) return 'fire'
  if (weapon === 'bow') return 'arrows'
  if (weapon === 'relic' || weapon === 'shield' || element === 'gold') return 'holy'
  if (element === 'ice') return 'ice'
  if (element === 'lightning') return 'lightning'
  if (weapon === 'blade') return element === 'shadow' ? 'shadow' : 'slash'
  if (element === 'fire') return 'fire'
  return 'shadow'
}

const imageTexLoader = new TextureLoader()
const imageTexCache = new Map<string, Texture>()

function useSafeCardTexture(url: string): Texture | null {
  const [tex, setTex] = useState<Texture | null>(() => imageTexCache.get(url) ?? null)
  useEffect(() => {
    const cached = imageTexCache.get(url)
    if (cached) {
      setTex(cached)
      return
    }
    let alive = true
    imageTexLoader.load(
      url,
      (loaded) => {
        loaded.colorSpace = SRGBColorSpace
        loaded.anisotropy = 4
        loaded.needsUpdate = true
        imageTexCache.set(url, loaded)
        if (alive) setTex(loaded)
      },
      undefined,
      () => {
        if (alive) setTex(null)
      },
    )
    return () => {
      alive = false
    }
  }, [url])
  return tex
}

const width = 1.65
const height = 2.32

function roundedCard(w: number, h: number, radius: number) {
  const shape = new Shape()
  const x = w / 2
  const y = h / 2
  shape.moveTo(-x + radius, -y)
  shape.lineTo(x - radius, -y)
  shape.quadraticCurveTo(x, -y, x, -y + radius)
  shape.lineTo(x, y - radius)
  shape.quadraticCurveTo(x, y, x - radius, y)
  shape.lineTo(-x + radius, y)
  shape.quadraticCurveTo(-x, y, -x, y - radius)
  shape.lineTo(-x, -y + radius)
  shape.quadraticCurveTo(-x, -y, -x + radius, -y)
  return shape
}

const cardShape = roundedCard(width - 0.017, height - 0.017, 0.087)
const sx = (width - 0.034) / faceSize.width
const sy = (height - 0.034) / faceSize.height
const left = (imageWindow.x - faceSize.width / 2) * sx
const top = (faceSize.height / 2 - imageWindow.y) * sy
const right = left + imageWindow.width * sx
const bottom = top - imageWindow.height * sy
const windowHole = new Path()
windowHole.moveTo(left, top)
windowHole.lineTo(right, top)
windowHole.lineTo(right, bottom)
windowHole.lineTo(left, bottom)
windowHole.closePath()
cardShape.holes.push(windowHole)
const extrusion = { depth: 0.007, bevelEnabled: false, curveSegments: 7 }

const wearFrontVertex = /* glsl */ `
varying vec2 vUv;
uniform float uWear;
uniform float uSeed;
void main() {
  vUv = uv;
  vec3 p = position;
  float rimX = smoothstep(0.32, 0.50, abs(vUv.x - 0.5));
  float rimY = smoothstep(0.34, 0.50, abs(vUv.y - 0.5));
  // Strictly upward corner & rim curl so damaged edges lift gently off the table without ever clipping!
  float cornerLift = rimX * rimY * 0.072;
  float edgeCurl = max(rimX, rimY) * 0.020 * (0.5 + 0.5 * sin(vUv.y * 19.0 + vUv.x * 13.0 + uSeed));
  p.z += uWear * (cornerLift + edgeCurl);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

const wearFrontFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uWear;
uniform float uSeed;
uniform float uFlash;
uniform float uHeat;
uniform vec3 uAuraColor;
uniform float uFrozen;
uniform float uWebbed;
uniform float uFoilMode;
uniform float uViewAngle;
uniform float uTime;
varying vec2 vUv;

float edgeNotch(vec2 uv, float wear, float seed) {
  // Progressive TCG cardboard edge wear matching Korttipaja as durability decreases
  float topDent = max(0.0, 1.0 - abs(uv.x - 0.36) * 20.0) * smoothstep(0.08, 0.88, wear) * 0.022 * step(0.91, uv.y);
  float rightNick = max(0.0, 1.0 - abs(uv.y - 0.50) * 28.0) * smoothstep(0.18, 0.92, wear) * 0.018 * step(0.91, uv.x);
  float micro = pow(max(0.0, sin(uv.y * 41.0 + seed) * cos(uv.x * 37.0 + seed * 0.7)), 10.0) * 0.006 * wear;
  return max(max(topDent, rightNick), micro);
}

void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;

  float edgeX = min(vUv.x, 1.0 - vUv.x);
  float edgeY = min(vUv.y, 1.0 - vUv.y);
  float edge = min(edgeX, edgeY);
  float notch = edgeNotch(vUv, uWear, uSeed);
  if (edge < notch) discard;

  // Real-time GPU foil shimmer (0 CPU cost -> eliminates 5-card/10-card raid lag!):
  // uFoilMode: 1 = Epic amethyst lustre, 2 = Legendary 24k golden sheen ("kultainen kiilto"), 3 = Unique prismatic rainbow holo
  if (uFoilMode > 0.5) {
    float diag = vUv.x * 1.15 + vUv.y * 0.85;
    if (uFoilMode < 1.5) {
      float sweep = pow(max(0.0, cos((diag - uTime * 0.22 - uViewAngle * 0.45) * 6.2831)), 6.0);
      c.rgb += vec3(0.55, 0.32, 0.85) * sweep * 0.16;
    } else if (uFoilMode < 2.5) {
      // Legendary: rich sweeping metallic 24k gold sheen + warm gold rim specular!
      float waveA = pow(max(0.0, cos((diag * 1.4 - uTime * 0.32 - uViewAngle * 0.65) * 6.2831)), 5.0);
      float waveB = pow(max(0.0, sin((vUv.x * 3.2 - vUv.y * 2.1 + uTime * 0.45) * 3.14159)), 8.0);
      float goldRim = exp(-edge * 18.0);
      c.rgb += vec3(1.0, 0.82, 0.34) * (waveA * 0.38 + waveB * 0.14 + goldRim * 0.28);
      c.rgb += vec3(1.0, 0.96, 0.78) * pow(waveA, 2.5) * 0.34;
    } else {
      // Unique: full-spectrum prismatic aurora holo!
      float phase = diag * 5.2 + uTime * 0.55 + uViewAngle * 1.4;
      vec3 rainbow = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.094, 4.188));
      float glint = pow(max(0.0, cos((diag * 1.8 - uTime * 0.38 - uViewAngle * 0.8) * 6.2831)), 4.0);
      c.rgb += rainbow * (0.14 + glint * 0.36);
    }
  }

  if (uWear > 0.04) {
    // Crisp TCG edge-whitening & exposed cardboard fiber hairline along worn borders & corners
    float corner = smoothstep(0.36, 0.50, abs(vUv.x - 0.5)) * smoothstep(0.36, 0.50, abs(vUv.y - 0.5));
    float tearRim = 1.0 - smoothstep(0.0, 0.006, abs(edge - notch - 0.003));
    float fray = smoothstep(0.08, 0.90, uWear) * exp(-edge * 92.0) * (0.45 + corner * 1.15);
    c.rgb = mix(c.rgb, vec3(0.95, 0.93, 0.89), clamp(max(tearRim * 0.65, fray * 0.72) * uWear, 0.0, 0.86));
  }

  // Frozen crystalline ice tint across card face when frozen by Boss Frost Breath!
  if (uFrozen > 0.01) {
    float frostRim = exp(-edge * 16.0);
    float glint = 0.5 + 0.5 * sin(vUv.x * 18.0 + vUv.y * 24.0 + uTime * 3.0);
    c.rgb = mix(c.rgb, vec3(0.68, 0.93, 1.0), uFrozen * (0.36 + frostRim * 0.45));
    c.rgb += vec3(0.35, 0.72, 1.0) * uFrozen * frostRim * (0.55 + 0.35 * glint);
  }

  // Sticky silver silk web strands across card when webbed by Varjolukki!
  if (uWebbed > 0.01) {
    float strandA = smoothstep(0.92, 0.99, abs(sin((vUv.x * 11.0 + vUv.y * 7.0) * 3.14159)));
    float strandB = smoothstep(0.92, 0.99, abs(sin((vUv.x * 8.0 - vUv.y * 12.0) * 3.14159)));
    float webMask = clamp(strandA + strandB, 0.0, 1.0) * (0.55 + 0.45 * exp(-edge * 10.0));
    c.rgb = mix(c.rgb, vec3(0.88, 0.95, 1.0), uWebbed * (0.14 + webMask * 0.65));
  }

  c.rgb = mix(c.rgb, vec3(1.0, 0.08, 0.04), uFlash * 0.68);
  c.rgb += uAuraColor * 1.9 * uHeat * exp(-edge * (26.0 + 8.0 * sin(vUv.y * 24.0 + uTime * 9.0)));
  gl_FragColor = vec4(c.rgb, c.a);
  #include <colorspace_fragment>
}
`

const wearOverlayFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uWear;
uniform float uSeed;
uniform float uViewAngle;
varying vec2 vUv;

float edgeNotch(vec2 uv, float wear, float seed) {
  float topDent = max(0.0, 1.0 - abs(uv.x - 0.36) * 20.0) * smoothstep(0.08, 0.88, wear) * 0.022 * step(0.91, uv.y);
  float rightNick = max(0.0, 1.0 - abs(uv.y - 0.50) * 28.0) * smoothstep(0.18, 0.92, wear) * 0.018 * step(0.91, uv.x);
  float micro = pow(max(0.0, sin(uv.y * 41.0 + seed) * cos(uv.x * 37.0 + seed * 0.7)), 10.0) * 0.006 * wear;
  return max(max(topDent, rightNick), micro);
}

void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.02) discard;
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  if (edge < edgeNotch(vUv, uWear, uSeed)) discard;
  // Subtle anisotropic light glint shift on small cardstock micro-scratches as the card tilts!
  float glint = 0.75 + 0.50 * pow(abs(sin(vUv.x * 9.0 + vUv.y * 7.0 + uViewAngle * 3.2)), 3.0);
  c.rgb = clamp(c.rgb * glint, 0.0, 1.0);
  gl_FragColor = c;
  #include <colorspace_fragment>
}
`

const wearBackFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uWear;
uniform float uSeed;
varying vec2 vUv;

float edgeNotchBack(vec2 uv, float wear, float seed) {
  vec2 muv = vec2(1.0 - uv.x, uv.y);
  float topDent = max(0.0, 1.0 - abs(muv.x - 0.36) * 20.0) * smoothstep(0.08, 0.88, wear) * 0.022 * step(0.91, muv.y);
  float rightNick = max(0.0, 1.0 - abs(muv.y - 0.50) * 28.0) * smoothstep(0.18, 0.92, wear) * 0.018 * step(0.91, muv.x);
  float micro = pow(max(0.0, sin(muv.y * 41.0 + seed) * cos(muv.x * 37.0 + seed * 0.7)), 10.0) * 0.006 * wear;
  return max(max(topDent, rightNick), micro);
}

void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float notch = edgeNotchBack(vUv, uWear, uSeed);
  if (edge < notch) discard;
  if (uWear > 0.04) {
    float corner = smoothstep(0.36, 0.50, abs(vUv.x - 0.5)) * smoothstep(0.36, 0.50, abs(vUv.y - 0.5));
    float tearRim = 1.0 - smoothstep(0.0, 0.006, abs(edge - notch - 0.003));
    float fray = smoothstep(0.08, 0.90, uWear) * exp(-edge * 92.0) * (0.45 + corner * 1.15);
    c.rgb = mix(c.rgb, vec3(0.95, 0.93, 0.89), clamp(max(tearRim * 0.65, fray * 0.72) * uWear, 0.0, 0.86));
  }
  gl_FragColor = vec4(c.rgb, c.a);
  #include <colorspace_fragment>
}
`

const wearEdgeVertex = /* glsl */ `
varying vec2 vUv;
uniform vec2 uSize;
uniform float uWear;
uniform float uSeed;
void main() {
  vUv = position.xy / uSize + 0.5;
  vec3 p = position;
  // Curl the extruded cardstock rim UP together with the front face so flat purple backing NEVER pokes out underneath!
  float rimX = smoothstep(0.32, 0.50, abs(vUv.x - 0.5));
  float rimY = smoothstep(0.34, 0.50, abs(vUv.y - 0.5));
  float cornerLift = rimX * rimY * 0.072;
  float edgeCurl = max(rimX, rimY) * 0.020 * (0.5 + 0.5 * sin(vUv.y * 19.0 + vUv.x * 13.0 + uSeed));
  p.z += uWear * (cornerLift + edgeCurl);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

const wearEdgeFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uWear;
uniform float uSeed;
varying vec2 vUv;

void main() {
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float topDent = max(0.0, 1.0 - abs(vUv.x - 0.36) * 20.0) * smoothstep(0.08, 0.88, uWear) * 0.022 * step(0.91, vUv.y);
  float rightNick = max(0.0, 1.0 - abs(vUv.y - 0.50) * 28.0) * smoothstep(0.18, 0.92, uWear) * 0.018 * step(0.91, vUv.x);
  float micro = pow(max(0.0, sin(vUv.y * 41.0 + uSeed) * cos(vUv.x * 37.0 + uSeed * 0.7)), 10.0) * 0.006 * uWear;
  float notch = max(max(topDent, rightNick), micro);
  if (edge < notch) discard;
  gl_FragColor = vec4(uColor, 1.0);
}
`

export const HologramCard = memo(function HologramCard({
  card,
  weapon = null,
  hit,
  strikeClock,
  onStrike,
  flipped,
  onFlip,
  reducedMotion,
  wear = 0,
  position = [0, 0.52, 2.68],
  rotation = [-0.48, 0, 0],
  scale = 0.84,
  faceDown = false,
  ultCharge = 0,
  hp,
  maxHp,
  shieldHp = 0,
  burning = false,
  charging = false,
  frozen = false,
  stunned = false,
  webbed = false,
  poisoned = false,
  guarded = false,
  buffs,
  activeTurn = false,
  hitAt = -Infinity,
  ultAt = -Infinity,
  fireAt = -Infinity,
  destroyAt = -Infinity,
  seed = 1,
  flyIn = false,
  keepVisible = false,
}: {
  card: Card
  weapon?: string | null
  hit?: PracticeHit
  strikeClock?: RefObject<number>
  onStrike?: (hit: PracticeHit) => void
  flipped: boolean
  onFlip: () => void
  reducedMotion: boolean
  wear?: number
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number
  faceDown?: boolean
  ultCharge?: number
  hp?: number
  maxHp?: number
  shieldHp?: number
  burning?: boolean
  charging?: boolean
  frozen?: boolean
  stunned?: boolean
  webbed?: boolean
  poisoned?: boolean
  guarded?: boolean
  buffs?: { atk?: boolean; shield?: boolean; crit?: boolean; doubleAtk?: boolean; loot?: boolean }
  activeTurn?: boolean
  hitAt?: number
  ultAt?: number
  fireAt?: number
  destroyAt?: number
  seed?: number
  flyIn?: boolean
  keepVisible?: boolean
}) {
  const float = useRef<Group>(null)
  const intact = useRef<Group>(null)
  const face = useRef<Group>(null)
  const character = useRef<Group>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const turnLift = useRef(0)
  const mountAt = useRef(performance.now())
  const [hovered, setHovered] = useState(false)
  useCursor(hovered, 'pointer', 'auto')

  const effectiveWear = Math.max(
    wear,
    1 - card.condition.hp / Math.max(1, card.condition.maximum),
    ((maxUses - card.condition.uses) / maxUses) * 0.5,
  )
  const wearBucket = Math.round(effectiveWear * 10) / 10
  const foilMode = card.grade === 'unique' ? 3 : card.grade === 'legendary' ? 2 : card.tierId === 'epic' ? 1 : 0

  // Stable string fingerprint prevents recreating 512x720 canvases & ShaderMaterials on every roundClock tick!
  const cardKey = `${card.name}|${card.tierId}|${card.grade}|${card.condition.hp}/${card.condition.maximum}|${card.condition.uses}|${card.stats.attack}|${card.stats.shield}|${card.stats.role}|${card.stats.element}|${(card.slotColors ?? []).join(',')}|${wearBucket}`
  const cardRef = useRef(card)
  cardRef.current = card

  const panel = useMemo(() => cardFront(cardRef.current, wearBucket), [cardKey, wearBucket])
  const wearOverlay = useMemo(() => cardWearOverlay(wearBucket, seed), [wearBucket, seed])
  const frostOverlay = useMemo(() => cardFrostOverlay(seed), [seed])
  const back = useMemo(() => cardBack(cardRef.current, wearBucket, seed), [cardKey, wearBucket, seed])
  const edge = useMemo(
    () => new Color(card.tint).multiplyScalar(0.32).lerp(new Color('#1d1728'), 0.48),
    [card.tint],
  )
  const shadowMap = useMemo(() => getCardShadowTexture(), [])

  // Diegetic flush-on-tabletop debuff & HP/shield/buff socket textures (repainted ONLY when status/HP changes!)
  const topPlateTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 56
    const tex = new CanvasTexture(c)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [])
  const bottomPlateTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 96
    const tex = new CanvasTexture(c)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [])
  useEffect(() => () => { topPlateTex.dispose(); bottomPlateTex.dispose() }, [topPlateTex, bottomPlateTex])

  const displayHp = hp ?? card.condition.hp
  const displayMaxHp = Math.max(1, maxHp ?? card.condition.maximum)
  const debuffBurn = burning && !charging
  const buffShield = shieldHp > 0 || Boolean(buffs?.shield) || guarded
  const buffAtk = Boolean(buffs?.atk)
  const buffCrit = Boolean(buffs?.crit)
  const buffDbl = Boolean(buffs?.doubleAtk)
  const buffLoot = Boolean(buffs?.loot)

  useEffect(() => {
    paintTopDebuffPlate(topPlateTex.image as HTMLCanvasElement, {
      burning: debuffBurn,
      frozen,
      stunned,
      webbed,
      poisoned,
    })
    topPlateTex.needsUpdate = true
  }, [topPlateTex, debuffBurn, frozen, stunned, webbed, poisoned])

  useEffect(() => {
    paintBottomHudPlate(bottomPlateTex.image as HTMLCanvasElement, displayHp, displayMaxHp, shieldHp, {
      shield: buffShield,
      atk: buffAtk,
      crit: buffCrit,
      doubleAtk: buffDbl,
      loot: buffLoot,
    })
    bottomPlateTex.needsUpdate = true
  }, [bottomPlateTex, displayHp, displayMaxHp, shieldHp, buffShield, buffAtk, buffCrit, buffDbl, buffLoot])

  const backgroundMap = useSafeCardTexture(`${artPath}/bg-${card.background}.png`)
  const portraitMap = useSafeCardTexture(card.art.portrait)

  const strikeId = useRef<string>(null)
  const scenery = useMemo(() => {
    if (!backgroundMap) return null
    const texture = backgroundMap.clone()
    texture.colorSpace = SRGBColorSpace
    texture.repeat.set(imageWindow.width / landscapeWindow.width, imageWindow.height / landscapeWindow.height)
    texture.needsUpdate = true
    return texture
  }, [backgroundMap])
  useEffect(() => () => scenery?.dispose(), [scenery])

  const frontMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        vertexShader: wearFrontVertex,
        fragmentShader: wearFrontFragment,
        uniforms: {
          uMap: { value: panel },
          uWear: { value: effectiveWear },
          uSeed: { value: seed * 17.3 },
          uFlash: { value: 0 },
          uHeat: { value: 0 },
          uAuraColor: { value: new Color('#b868ff') },
          uFrozen: { value: 0 },
          uWebbed: { value: 0 },
          uFoilMode: { value: foilMode },
          uViewAngle: { value: 0 },
          uTime: { value: 0 },
        },
      }),
    [panel, seed, foilMode],
  )

  const backMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        vertexShader: wearFrontVertex,
        fragmentShader: wearBackFragment,
        uniforms: {
          uMap: { value: back },
          uWear: { value: effectiveWear },
          uSeed: { value: seed * 17.3 },
        },
      }),
    [back, seed],
  )

  const wearMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: wearFrontVertex,
        fragmentShader: wearOverlayFragment,
        uniforms: {
          uMap: { value: wearOverlay },
          uWear: { value: effectiveWear },
          uSeed: { value: seed * 17.3 },
          uViewAngle: { value: 0 },
        },
      }),
    [wearOverlay, seed],
  )

  const edgeMat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: wearEdgeVertex,
        fragmentShader: wearEdgeFragment,
        uniforms: {
          uColor: { value: edge },
          uWear: { value: effectiveWear },
          uSeed: { value: seed * 17.3 },
          uSize: { value: [width, height] },
        },
      }),
    [edge, seed],
  )

  useEffect(() => () => frontMat.dispose(), [frontMat])
  useEffect(() => () => backMat.dispose(), [backMat])
  useEffect(() => () => wearMat.dispose(), [wearMat])
  useEffect(() => () => edgeMat.dispose(), [edgeMat])
  useEffect(() => () => panel.dispose(), [panel])
  useEffect(() => () => back.dispose(), [back])
  useEffect(() => () => wearOverlay.dispose(), [wearOverlay])
  useEffect(() => () => frostOverlay.dispose(), [frostOverlay])

  useLayoutEffect(() => {
    if (!hit || strikeId.current === hit.id) return
    strikeId.current = hit.id
    if (strikeClock) strikeClock.current = performance.now()
    onStrike?.(hit)
  }, [hit, strikeClock, onStrike])

  useFrame(({ clock }, dt) => {
    if (!float.current || !face.current || !character.current) return
    const time = clock.elapsedTime
    const now = performance.now()
    const tiltX = hovered && !reducedMotion ? pointer.current.y * -0.21 : 0
    const tiltY = hovered && !reducedMotion ? pointer.current.x * 0.28 : 0

    const hurtAge = (now - hitAt) / 1000
    const ultAge = (now - ultAt) / 1000
    const fireAge = (now - fireAt) / 1000
    const tearAge = Number.isFinite(destroyAt) ? (now - destroyAt) / 1000 : -1

    const shock = hurtAge >= 0 && hurtAge < 0.75
    const retired = card.condition.hp === 0 || card.condition.uses === 0
    const isTorn = tearAge >= 0 || (retired && !keepVisible)
    const firing = fireAge >= 0 && fireAge < 1.15
    const ultActive = ultAge >= 0 && ultAge < 2.3
    const ultLift = ultActive ? Math.sin(Math.min(1, ultAge / 2.3) * Math.PI) * 0.24 : 0
    // Card stays flush ON the table while idle or torn in two halves, and lifts gently ONLY when acting!
    const isActing = !isTorn && (charging || activeTurn || firing || ultActive)
    const targetTurnLift = isActing ? 0.26 + (reducedMotion ? 0 : Math.sin(time * 4.4) * 0.028) : 0
    turnLift.current = reducedMotion ? targetTurnLift : MathUtils.damp(turnLift.current, targetTurnLift, 8, dt)
    const turnTiltX = isActing ? 0.28 : 0

    const entry = flyIn && !reducedMotion ? Math.min(1, (now - mountAt.current) / 480) : 1
    const entryEase = 1 - (1 - entry) ** 3

    // Keep card visible on tabletop (including when torn into two resting halves!)
    float.current.visible = true
    if (intact.current) intact.current.visible = !isTorn

    const targetFlip = flipped || faceDown ? Math.PI : 0
    face.current.rotation.y = reducedMotion ? targetFlip : MathUtils.damp(face.current.rotation.y, targetFlip, 7, dt)
    // Lift gently ONLY while flipping so the flat card never clips into the tabletop!
    const flipArc = Math.sin(face.current.rotation.y) * 0.44 * scale

    const shakeX = shock && !reducedMotion ? 0.09 * Math.sin(hurtAge * 78) * Math.exp(-hurtAge * 5) : 0
    float.current.position.set(
      position[0] + shakeX,
      position[1] + flipArc + Math.max(turnLift.current, ultLift) + (1 - entryEase) * 0.85,
      position[2] + (1 - entryEase) * 1.15,
    )
    float.current.scale.setScalar(scale * (0.88 + 0.12 * entryEase + (isActing ? 0.05 : 0) + (ultActive ? 0.05 : 0)))
    float.current.rotation.order = 'YXZ'
    float.current.rotation.x = MathUtils.damp(float.current.rotation.x, rotation[0] + turnTiltX + tiltX * 0.45, hovered || isActing ? 8 : 5, dt)
    float.current.rotation.y = MathUtils.damp(float.current.rotation.y, rotation[1] + tiltY * 0.45, hovered ? 8 : 5, dt)
    float.current.rotation.z = rotation[2]

    const auraMode = resolveAuraMode(weapon, card.stats.element, burning, charging, firing)
    const debuffGlowColor = burning
      ? '#ff5a16'
      : poisoned
        ? '#6ee842'
        : frozen
          ? '#6ce8ff'
          : stunned
            ? '#ffe058'
            : webbed
              ? '#c284ff'
              : guarded
                ? '#f5cb6c'
                : null
    const hasDebuffGlow = !isTorn && !faceDown && !!debuffGlowColor
    frontMat.uniforms.uWear.value = effectiveWear
    frontMat.uniforms.uFlash.value = shock ? Math.exp(-hurtAge * 5) : 0
    frontMat.uniforms.uHeat.value = hasDebuffGlow
      ? 0.82 + 0.14 * Math.sin(time * 5.2)
      : !frozen && (firing || charging || activeTurn)
        ? 0.92
        : ultLift > 0
          ? 0.85
          : 0
    frontMat.uniforms.uAuraColor.value.set(debuffGlowColor ?? AURA_COLORS[auraMode])
    frontMat.uniforms.uFrozen.value = frozen ? 1.0 : 0.0
    frontMat.uniforms.uWebbed.value = webbed ? 1.0 : 0.0
    frontMat.uniforms.uTime.value = time
    backMat.uniforms.uWear.value = effectiveWear
    wearMat.uniforms.uWear.value = effectiveWear
    edgeMat.uniforms.uWear.value = effectiveWear

    const yaw = float.current.rotation.y + face.current.rotation.y
    const viewX = Math.sin(yaw)
    const viewY = Math.sin(float.current.rotation.x + Math.PI / 2)
    const viewAngle = viewX * 1.4 - viewY * 0.6
    frontMat.uniforms.uViewAngle.value = viewAngle
    frontMat.uniforms.uFoilMode.value = foilMode
    wearMat.uniforms.uViewAngle.value = viewAngle
    scenery?.offset.set((1 - scenery.repeat.x) * (0.5 + 0.42 * viewX), (1 - scenery.repeat.y) * (0.5 + 0.42 * viewY))
    character.current.position.set(-viewX * 0.022, -viewY * 0.016, 0)
  })

  function moveCard(event: ThreeEvent<PointerEvent>) {
    if (!event.uv) return
    pointer.current.x = event.uv.x * 2 - 1
    pointer.current.y = event.uv.y * 2 - 1
  }

  const now = performance.now()
  const ultReady = ultCharge >= 100
  const ultActive = now - ultAt >= 0 && now - ultAt < 2200
  const fireActive = now - fireAt >= 0 && now - fireAt < 1150
  const retired = card.condition.hp === 0 || card.condition.uses === 0
  const tearActive = (Number.isFinite(destroyAt) && now - destroyAt >= 0) || (retired && !keepVisible)
  // Skill-specific perimeter aura (arrows for Bow, purple glow for Shadow, frost for Ice, gold for Holy, flames ONLY for Fire/Burning!)
  const auraMode = resolveAuraMode(weapon, card.stats.element, burning, charging, fireActive)
  const flameActive = !faceDown && !tearActive && !frozen && (burning || charging || activeTurn || ultReady || ultActive || fireActive)
  const flameIntensity = ultActive ? 1.15 : burning || charging || activeTurn || fireActive ? 1.05 : ultReady ? 0.85 : 0

  return (
    <group>
      {/* Diegetic tabletop drop-shadow & embedded status/HP/buff sockets mounted FLUSH on the tabletop surface! */}
      <group position={[position[0], 0.025, position[2]]} rotation={rotation} scale={scale}>
        <mesh position-z={-0.002} renderOrder={4}>
          <planeGeometry args={[width * 1.07, height * 1.05]} />
          <meshBasicMaterial
            map={shadowMap}
            transparent
            opacity={0.45 + effectiveWear * 0.34}
            depthWrite={false}
          />
        </mesh>
        {!tearActive && !faceDown && (
          <>
            <mesh position={[0, height * 0.62, 0.003]} renderOrder={9}>
              <planeGeometry args={[width * 1.08, 0.36]} />
              <meshBasicMaterial map={topPlateTex} transparent depthWrite={false} toneMapped={false} />
            </mesh>
            <mesh position={[0, -height * 0.66, 0.003]} renderOrder={9}>
              <planeGeometry args={[width * 1.12, 0.62]} />
              <meshBasicMaterial map={bottomPlateTex} transparent depthWrite={false} toneMapped={false} />
            </mesh>
          </>
        )}
      </group>

      <group ref={float} position={position} rotation={rotation} scale={scale}>
        <group ref={face}>
          <group ref={intact}>
            <mesh position-z={-0.011} material={edgeMat}>
              <extrudeGeometry args={[cardShape, extrusion]} />
            </mesh>
            <mesh position-z={0.008} material={frontMat}>
              <planeGeometry args={[width - 0.034, height - 0.034, 16, 24]} />
            </mesh>
            {scenery && <ArtLayer map={scenery} depth={0.001} rect={imageWindow} />}
            <group ref={character}>
              {portraitMap && <ArtLayer map={portraitMap} depth={0.004} rect={portraitRectFor(card.name)} />}
            </group>
            {wearBucket > 0.04 && (
              <mesh position-z={0.012} material={wearMat} renderOrder={18}>
                <planeGeometry args={[width - 0.034, height - 0.034, 16, 24]} />
              </mesh>
            )}
            {frozen && !faceDown && (
              <mesh position-z={0.015} renderOrder={22}>
                <planeGeometry args={[width + 0.04, height + 0.04]} />
                <meshBasicMaterial map={frostOverlay} transparent depthWrite={false} toneMapped={false} />
              </mesh>
            )}
            <mesh rotation-y={Math.PI} position-z={-0.017} material={backMat}>
              <planeGeometry args={[width - 0.034, height - 0.034, 16, 24]} />
            </mesh>
          </group>

          <CardFlames
            active={flameActive}
            mode={auraMode}
            intensity={flameIntensity}
            tint={auraMode === 'fire' && (ultReady || ultActive) ? card.tint : undefined}
            seed={Math.round(seed * 97) + 3}
            reducedMotion={reducedMotion}
          />

          <CardImpact
            textures={[panel, backgroundMap, portraitMap]}
            destroyAt={destroyAt}
            torn={tearActive}
            ultAt={ultAt}
            fireAt={fireAt}
            seed={seed}
            wear={effectiveWear}
            color={card.tint}
            reducedMotion={reducedMotion}
          />

          <mesh
            visible={false}
            onPointerOver={() => setHovered(true)}
            onPointerOut={() => setHovered(false)}
            onPointerMove={moveCard}
            onClick={(event) => {
              event.stopPropagation()
              onFlip()
            }}
          >
            <boxGeometry args={[width, height, 0.13]} />
          </mesh>
        </group>
      </group>
    </group>
  )
})

function ArtLayer({ map, depth, rect = portraitWindow }: { map: Texture; depth: number; rect?: typeof portraitWindow }) {
  return (
    <mesh position={[(rect.x + rect.width / 2 - faceSize.width / 2) * sx, (faceSize.height / 2 - rect.y - rect.height / 2) * sy, depth]} renderOrder={depth * 40}>
      <planeGeometry args={[rect.width * sx, rect.height * sy]} />
      <meshBasicMaterial map={map} transparent alphaTest={0.025} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
