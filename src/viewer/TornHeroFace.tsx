import { useLayoutEffect, useRef } from 'react'
import type { Card } from '../cards/card'
import { cardTearSeed, cardTearX } from '../cards/cardTear'
import { faceSize, paintFace, type CardStatDeltas } from '../cards/face'
import { paintCardBack } from '../overlay/textures'
import { paintPrintedArtwork } from './printedArtwork'

const { width, height } = faceSize

function curledCorner(horizontal: number, vertical: number) {
  // Local coordinates point into the card. The crease is shared by the paper
  // silhouette and the lifted flap, so the two edges meet at every scale.
  const bite = new Path2D()
  bite.moveTo(0, vertical)
  bite.lineTo(0, 0)
  bite.lineTo(horizontal, 0)
  bite.quadraticCurveTo(horizontal * .32, vertical * .27, 0, vertical)
  bite.closePath()

  const flap = new Path2D()
  flap.moveTo(0, vertical)
  flap.bezierCurveTo(horizontal * .24, vertical * .61, horizontal * .46, vertical * .46, horizontal * .65, vertical * .52)
  flap.quadraticCurveTo(horizontal * .74, vertical * .52, horizontal * .77, vertical * .37)
  flap.quadraticCurveTo(horizontal * .82, vertical * .12, horizontal, 0)
  flap.quadraticCurveTo(horizontal * .32, vertical * .27, 0, vertical)
  flap.closePath()

  const crease = new Path2D()
  crease.moveTo(horizontal, 0)
  crease.quadraticCurveTo(horizontal * .32, vertical * .27, 0, vertical)
  return { bite, flap, crease, horizontal, vertical }
}

export function TornHeroFace({ card, wear, wearSeed, deltas, showBack = false, compact = false }: {
  compact?: boolean; card: Card; wear: number; wearSeed: number; deltas?: CardStatDeltas; showBack?: boolean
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

    const halves = ([-1, 1] as const).map(direction => {
      const cut = new Path2D()
      seam.forEach(([x, y], i) => {
        const offset = compact ? direction * 5 : 0
        if (i) cut.lineTo(x + offset, y)
        else cut.moveTo(x + offset, y)
      })
      const clip = new Path2D(cut)
      const edge = direction < 0 ? 0 : width
      clip.lineTo(edge, height)
      clip.lineTo(edge, 0)
      clip.closePath()
      const corners = ([0, height] as const).map(y => {
        const horizontal = y === 0 ? 77 : 91
        const vertical = direction < 0 ? 82 : 102
        const corner = curledCorner(horizontal, vertical)
        const transform = new DOMMatrix([-direction, 0, 0, y === 0 ? 1 : -1, edge, y])
        clip.addPath(corner.bite, transform)
        return { ...corner, transform }
      })
      return { direction, cut, clip, corners }
    })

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
      for (const { direction, cut, clip, corners } of halves) {
        output.save()
        if (!compact) {
          output.translate(width / 2 + direction * 34, height / 2 - direction * 10)
          output.scale(.79, .79)
          output.rotate(direction * .1)
          output.translate(-width / 2, -height / 2)
        }
        output.save()
        output.clip(clip, 'evenodd')
        output.drawImage(sheet, 0, 0)
        output.strokeStyle = compact ? '#857d89' : '#d9c9ae'
        output.lineWidth = compact ? 3 : 5
        output.stroke(cut)
        output.restore()

        for (const { flap, crease, horizontal, vertical, transform } of corners) {
          output.save()
          output.transform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f)
          const light = output.createLinearGradient(0, 0, horizontal * .63, vertical * .65)
          light.addColorStop(.31, '#262031')
          light.addColorStop(.60, '#696176')
          light.addColorStop(.79, '#a095a5')
          light.addColorStop(1, '#645a73')
          output.fillStyle = light
          output.shadowColor = '#0e0913c9'
          output.shadowBlur = 9
          output.shadowOffsetY = 3
          output.fill(flap)
          output.shadowColor = 'transparent'
          output.lineWidth = 2
          output.strokeStyle = '#9b91a1'
          output.stroke(crease)
          output.restore()
        }
        output.restore()
      }
    }

    render()
    const host = canvas.current?.closest('.card-stage, .item-card-wrap')
    const tilt = (event: Event) => {
      const cursor = event as PointerEvent
      const box = host?.getBoundingClientRect()
      if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      if (showBack || (card.grade === 'regular' && card.tierId !== 'epic')) return
      const next = Math.round(((cursor.clientX - box.left) / box.width * 1.4 - (cursor.clientY - box.top) / box.height * .6 - .4) * 16) / 16
      if (next === angle) return
      angle = next
      render()
    }
    const rest = () => { angle = 0; render() }
    host?.addEventListener('pointermove', tilt)
    host?.addEventListener('pointerleave', rest)
    return () => { active = false; host?.removeEventListener('pointermove', tilt); host?.removeEventListener('pointerleave', rest) }
  }, [card, wear, wearSeed, deltas, showBack, compact])

  return <canvas className="torn-hero-print" ref={canvas} width={width} height={height} role="img"
    aria-label={`${card.name} · ${card.tierLabel} · ${card.condition.hp === 0 ? 'Kaatunut' : 'Hajonnut'}`} />
}
