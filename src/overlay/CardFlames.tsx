import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three'
import { clearFrame, composite, createFrame, createFx } from '../../vendor/pixelfx/core/fx.js'
import * as cardFlames from '../../vendor/pixelfx/fx/fire/card-flames.js'

export type CardAuraMode = 'fire' | 'arrows' | 'shadow' | 'ice' | 'holy' | 'lightning' | 'slash'

const defaultPalette = ['#4a1712', '#8a1f17', '#c9281f', '#f2561d', '#ff8a2a', '#ffc23d', '#ffe26b', '#fff3a6', '#ffffff']

/**
 * Draws crisp pixel-art skill-specific card perimeter auras directly onto the card's
 * 88x108 pixel aura canvas so each role/element has its own unmistakable visual signature
 * (orbiting arrows for Archers, purple arcane glow for Shadow, frost motes for Ice, etc.)!
 */
function paintSkillAura(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  ox: number,
  oy: number,
  mode: Exclude<CardAuraMode, 'fire'>,
  t: number,
  intensity: number,
  seed: number,
) {
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  // Card rectangle inside the 88x108 pixel canvas (54x76 px centered on ox, oy)
  const cw = 56
  const ch = 78
  const rx = cw * 0.5 + 4
  const ry = ch * 0.5 + 4
  const cx = ox
  const cy = oy

  function perimeterPt(u: number): { x: number; y: number; tx: number; ty: number } {
    const a = ((u % 1) + 1) % 1
    // Smooth rounded-rectangle orbit around card perimeter
    const ang = a * Math.PI * 2
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    const p = 3.2
    const denom = Math.pow(Math.pow(Math.abs(ca), p) + Math.pow(Math.abs(sa), p), 1 / p)
    const x = cx + (ca / denom) * rx
    const y = cy + (sa / denom) * ry
    const ang2 = ang + 0.04
    const ca2 = Math.cos(ang2)
    const sa2 = Math.sin(ang2)
    const denom2 = Math.pow(Math.pow(Math.abs(ca2), p) + Math.pow(Math.abs(sa2), p), 1 / p)
    const x2 = cx + (ca2 / denom2) * rx
    const y2 = cy + (sa2 / denom2) * ry
    const dl = Math.hypot(x2 - x, y2 - y) || 1
    return { x, y, tx: (x2 - x) / dl, ty: (y2 - y) / dl }
  }

  function strokeCardRim(color: string, glowColor: string, lw: number, alpha: number) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = glowColor
    ctx.lineWidth = lw + 4
    ctx.beginPath()
    ctx.roundRect(cx - cw / 2 - 1, cy - ch / 2 - 1, cw + 2, ch + 2, 5)
    ctx.stroke()
    ctx.strokeStyle = color
    ctx.lineWidth = lw
    ctx.stroke()
    ctx.restore()
  }

  const pulse = 0.72 + 0.28 * Math.sin(t * 4.5 + seed)

  if (mode === 'arrows') {
    // Archer: glowing golden-cyan wind rim + 4 crisp arrows orbiting swiftly around the card!
    strokeCardRim('rgba(162, 248, 255, 0.92)', 'rgba(84, 210, 255, 0.36)', 2.0, 0.95 * intensity)
    const count = 4
    for (let i = 0; i < count; i++) {
      const u = (t * 0.42 + i / count + seed * 0.13) % 1
      const { x, y, tx, ty } = perimeterPt(u)
      const nx = -ty
      const ny = tx
      // Glowing slipstream trail behind arrow
      ctx.strokeStyle = 'rgba(130, 242, 255, 0.72)'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(x - tx * 18, y - ty * 18)
      ctx.lineTo(x - tx * 3, y - ty * 3)
      ctx.stroke()
      // Arrow shaft
      ctx.strokeStyle = '#ffefad'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(x - tx * 8, y - ty * 8)
      ctx.lineTo(x + tx * 6, y + ty * 6)
      ctx.stroke()
      // Bright arrowhead tip
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(x + tx * 10, y + ty * 10)
      ctx.lineTo(x + tx * 2 + nx * 4.2, y + ty * 2 + ny * 4.2)
      ctx.lineTo(x + tx * 2 - nx * 4.2, y + ty * 2 - ny * 4.2)
      ctx.closePath()
      ctx.fill()
      // Cyan fletching feathers at tail
      ctx.strokeStyle = '#6cf6ff'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(x - tx * 5, y - ty * 5)
      ctx.lineTo(x - tx * 9 + nx * 3.6, y - ty * 9 + ny * 3.6)
      ctx.moveTo(x - tx * 5, y - ty * 5)
      ctx.lineTo(x - tx * 9 - nx * 3.6, y - ty * 9 - ny * 3.6)
      ctx.stroke()
    }
  } else if (mode === 'shadow') {
    // Shadow / Varjo: deep mystic purple-violet glow encircling the card + orbiting violet arcane wisps!
    strokeCardRim('rgba(214, 148, 255, 0.96)', 'rgba(138, 52, 240, 0.48)', 2.4, pulse * intensity)
    for (let i = 0; i < 14; i++) {
      const u = (t * 0.24 + i / 14 + seed * 0.07) % 1
      const { x, y } = perimeterPt(u)
      const wobble = Math.sin(t * 6 + i * 1.9) * 3.4
      const r = i % 3 === 0 ? 3.8 : 2.5
      ctx.fillStyle = i % 3 === 0 ? 'rgba(244, 214, 255, 0.96)' : 'rgba(168, 82, 255, 0.84)'
      ctx.beginPath()
      ctx.arc(x + wobble * 0.5, y - Math.abs(wobble), r, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (mode === 'ice') {
    // Ice / Water / Jää: crystalline aqua-cyan glow + orbiting frost shards & water ripples!
    strokeCardRim('rgba(176, 248, 255, 0.94)', 'rgba(66, 194, 255, 0.44)', 2.2, pulse * intensity)
    for (let i = 0; i < 10; i++) {
      const u = (t * 0.28 + i / 10 + seed * 0.11) % 1
      const { x, y } = perimeterPt(u)
      const r = i % 2 === 0 ? 4.2 : 2.8
      ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#8cecff'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(x - r, y); ctx.lineTo(x + r, y)
      ctx.moveTo(x, y - r); ctx.lineTo(x, y + r)
      ctx.stroke()
    }
  } else if (mode === 'holy') {
    // Holy / Gold / Tank / Healer: warm radiant golden halo + shimmering light stars!
    strokeCardRim('rgba(255, 236, 158, 0.96)', 'rgba(245, 184, 62, 0.44)', 2.4, pulse * intensity)
    for (let i = 0; i < 10; i++) {
      const u = (t * 0.22 + i / 10 + seed * 0.17) % 1
      const { x, y } = perimeterPt(u)
      const s = (i % 2 === 0 ? 4.8 : 3.0) * (0.7 + 0.3 * Math.sin(t * 7 + i))
      ctx.fillStyle = i % 2 === 0 ? '#fff9d6' : '#ffd264'
      ctx.beginPath()
      ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.48, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.48, y)
      ctx.closePath()
      ctx.fill()
    }
  } else if (mode === 'lightning') {
    // Lightning / Salama: jagged crackling electric arcs zipping around all 4 borders!
    strokeCardRim('rgba(244, 255, 138, 0.82)', 'rgba(92, 234, 255, 0.30)', 1.5, pulse * intensity)
    for (let arc = 0; arc < 4; arc++) {
      const baseU = (t * 0.65 + arc * 0.25 + seed * 0.19) % 1
      ctx.strokeStyle = arc % 2 === 0 ? '#ffffff' : '#e6ff70'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      for (let step = 0; step <= 6; step++) {
        const pt = perimeterPt(baseU + step * 0.022)
        const jit = step === 0 || step === 6 ? 0 : Math.sin(t * 38 + step * 11 + arc * 5) * 4.2
        const px = pt.x - pt.ty * jit
        const py = pt.y + pt.tx * jit
        if (step === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
    }
  } else {
    // Melee Slash: orbiting silver-crimson crescent blade arcs!
    strokeCardRim('rgba(255, 118, 152, 0.85)', 'rgba(218, 42, 92, 0.32)', 1.8, pulse * intensity)
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.48 + i / 3 + seed * 0.09) % 1
      ctx.strokeStyle = i === 0 ? '#ffffff' : '#ff769a'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      for (let s = 0; s <= 5; s++) {
        const pt = perimeterPt(u + s * 0.026)
        if (s === 0) ctx.moveTo(pt.x, pt.y)
        else ctx.lineTo(pt.x, pt.y)
      }
      ctx.stroke()
    }
  }

  ctx.restore()
}

export function CardFlames({
  active,
  mode = 'fire',
  intensity = 1,
  tint,
  seed = 7,
  reducedMotion,
}: {
  active: boolean
  mode?: CardAuraMode
  intensity?: number
  tint?: string
  seed?: number
  reducedMotion: boolean
}) {
  const [width, height] = cardFlames.meta.size
  const [ox, oy] = cardFlames.meta.origin

  const palette = useMemo(() => {
    if (!tint) return defaultPalette
    return ['#2b0b12', '#5e1424', '#9c243a', tint, tint, '#ffd584', '#ffecae', '#fff8d6', '#ffffff']
  }, [tint])

  const runtime = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    const image = ctx.createImageData(width, height)
    const frame = createFrame(width, height)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.minFilter = NearestFilter
    texture.magFilter = NearestFilter
    texture.generateMipmaps = false
    return { canvas, ctx, image, frame, texture }
  }, [width, height])

  const fx = useMemo(
    () => createFx(cardFlames, { x: ox, y: oy, intensity, seed, palette }),
    [ox, oy, intensity, seed, palette],
  )
  const lastTick = useRef(-1)

  useEffect(() => {
    lastTick.current = -1
  }, [active, fx, mode])

  useEffect(() => () => runtime.texture.dispose(), [runtime])

  useFrame(({ clock }) => {
    if (!active || intensity <= 0.05) return
    const tick = reducedMotion ? 0 : Math.floor(clock.elapsedTime * cardFlames.meta.fps)
    if (tick === lastTick.current) return
    lastTick.current = tick
    if (mode === 'fire') {
      const dt = reducedMotion ? 0.35 : 1 / cardFlames.meta.fps
      fx.update(dt)
      clearFrame(runtime.frame)
      fx.draw(runtime.frame, undefined)
      composite(runtime.frame, runtime.image.data, null)
      runtime.ctx.putImageData(runtime.image, 0, 0)
    } else {
      paintSkillAura(runtime.ctx, width, height, ox, oy, mode, reducedMotion ? 0.4 : clock.elapsedTime, intensity, seed)
    }
    runtime.texture.needsUpdate = true
  })

  if (!active || intensity <= 0.05) return null

  const pxToWorld = 1.65 / 54
  return (
    <group>
      {/* Single clean perimeter skill aura layer hugging the flat tabletop card */}
      <mesh position={[0, (oy - height / 2) * pxToWorld, 0.024]} renderOrder={28}>
        <planeGeometry args={[width * pxToWorld, height * pxToWorld]} />
        <meshBasicMaterial map={runtime.texture} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
