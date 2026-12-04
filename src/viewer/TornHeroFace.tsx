import { useLayoutEffect, useRef } from 'react'
import type { Card } from '../cards/card'
import { cardTearSeed, cardTearX } from '../cards/cardTear'
import { faceSize, paintFace, type CardStatDeltas } from '../cards/face'
import { paintCardBack } from '../overlay/textures'
import { paintPrintedArtwork } from './printedArtwork'

const { width, height } = faceSize

export function TornHeroFace({ card, wear, wearSeed, deltas, showBack = false }: {
  card: Card; wear: number; wearSeed: number; deltas?: CardStatDeltas; showBack?: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const output = canvas.current?.getContext('2d')
    if (!output) return
    const sheet = document.createElement('canvas')
    sheet.width = width
    sheet.height = height
    const face = document.createElement('canvas')
    face.width = width
    face.height = height
    const print = sheet.getContext('2d')
    const frame = face.getContext('2d')
    if (!print || !frame) return
    let active = true
    const seed = cardTearSeed(card.name)
    const seam = Array.from({ length: 193 }, (_, i) => {
      const y = i / 192
      const x = cardTearX(1 - y, seed)
      return [(showBack ? 1 - x : x) * width, y * height] as const
    })
    const rip = new Path2D()
    seam.forEach(([x, y], i) => i ? rip.lineTo(x, y) : rip.moveTo(x, y))

    let angle = 0
    function render() {
      if (!active || !output || !print || !frame) return
      print.clearRect(0, 0, width, height)
      if (showBack) {
        paintCardBack(frame, card, wear, wearSeed)
      } else {
        paintPrintedArtwork(print, card, render)
        paintFace(frame, card, angle, wear, deltas, wearSeed)
      }
      print.drawImage(face, 0, 0)
      output.clearRect(0, 0, width, height)
      for (const direction of [-1, 1]) {
        output.save()
        output.translate(width / 2 + direction * 34, height / 2 - direction * 10)
        output.scale(.79, .79)
        output.rotate(direction * .1)
        output.translate(-width / 2, -height / 2)
        const half = new Path2D(rip)
        const edge = direction < 0 ? 0 : width
        half.lineTo(edge, height)
        half.lineTo(edge, 0)
        half.closePath()
        output.clip(half)
        output.drawImage(sheet, 0, 0)
        output.strokeStyle = '#d9c9ae'
        output.lineWidth = 5
        output.stroke(rip)
        output.restore()
      }
    }

    render()
    const host = canvas.current?.closest('.card-stage, .item-card-wrap')
    const tilt = (event: Event) => {
      const cursor = event as PointerEvent
      const box = host?.getBoundingClientRect()
      if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      angle = (cursor.clientX - box.left) / box.width * 1.4 - (cursor.clientY - box.top) / box.height * .6 - .4
      render()
    }
    const rest = () => { angle = 0; render() }
    host?.addEventListener('pointermove', tilt)
    host?.addEventListener('pointerleave', rest)
    return () => { active = false; host?.removeEventListener('pointermove', tilt); host?.removeEventListener('pointerleave', rest) }
  }, [card, wear, wearSeed, deltas, showBack])

  return <canvas className="torn-hero-print" ref={canvas} width={width} height={height} role="img"
    aria-label={`${card.name} · ${card.tierLabel} · ${card.condition.hp === 0 ? 'Kaatunut' : 'Hajonnut'}`} />
}
