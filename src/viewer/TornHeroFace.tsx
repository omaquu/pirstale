import { useLayoutEffect, useRef } from 'react'
import type { Card } from '../cards/card'
import { cardCurlCorners } from '../cards/cardCurl'
import { cardTearSeed, cardTearX } from '../cards/cardTear'
import { faceSize, paintFace, type CardStatDeltas } from '../cards/face'
import { paintWearOverlay } from '../cards/wear'
import { paintCardBack } from '../overlay/textures'
import { paintPrintedArtwork } from './printedArtwork'

const { width, height } = faceSize
const tornScale = .79

function tornHalf(direction: number) {
  return new DOMMatrix().translate(width / 2 + direction * 34, height / 2 - direction * 10)
    .scale(tornScale).rotate(direction * .1 * 180 / Math.PI).translate(-width / 2, -height / 2)
}

export function tornSlotPlacement(card: Card, x: number, y: number, size: number) {
  const cx = x + size / 2
  const cy = y + size / 2
  const side = cx / width < cardTearX(1 - cy / height, cardTearSeed(card.name)) ? -1 : 1
  const center = tornHalf(side).transformPoint({ x: cx, y: cy })
  const extent = size * tornScale
  return { left: `${(center.x - extent / 2) / width * 100}%`, top: `${(center.y - extent / 2) / height * 100}%`,
    width: `${extent / width * 100}%`, height: `${extent / height * 100}%`, rotate: `${side * .1}rad` }
}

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
  flap.quadraticCurveTo(horizontal * .42, vertical * .42, horizontal, 0)
  flap.quadraticCurveTo(horizontal * .32, vertical * .27, 0, vertical)
  flap.closePath()

  const crease = new Path2D()
  crease.moveTo(horizontal, 0)
  crease.quadraticCurveTo(horizontal * .32, vertical * .27, 0, vertical)
  return { bite, flap, crease, horizontal, vertical }
}

export function WornHeroFace({ card, wear, curlWear, wearSeed, deltas, showBack = false, compact = false, torn = false, tiltRef }: {
  compact?: boolean; torn?: boolean; card: Card; wear: number; curlWear: number; wearSeed: number
  deltas?: CardStatDeltas; showBack?: boolean; tiltRef?: { current: { x: number; y: number } }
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
    const seam = torn ? Array.from({ length: 193 }, (_, i) => {
      const y = i / 192
      const x = cardTearX(1 - y, seed)
      return [(showBack ? 1 - x : x) * width, y * height] as const
    }) : []

    const cornerStrengths = cardCurlCorners(wearSeed)
    const directions = torn ? [-1, 1] : [0]
    const halves = directions.map(direction => {
      let clip: Path2D
      const cut = torn ? new Path2D() : null
      if (cut) {
        seam.forEach(([x, y], i) => {
          const offset = compact ? direction * 5 : 0
          if (i) cut.lineTo(x + offset, y)
          else cut.moveTo(x + offset, y)
        })
        clip = new Path2D(cut)
        const edge = direction < 0 ? 0 : width
        clip.lineTo(edge, height)
        clip.lineTo(edge, 0)
        clip.closePath()
      } else {
        clip = new Path2D()
        clip.rect(0, 0, width, height)
      }

      const corners = cornerStrengths.flatMap((strength, i) => {
        const side = ((i % 2 === 0) !== showBack) ? -1 : 1
        if (strength === 0 || curlWear <= .04 || (torn && side !== direction)) return []
        const top = i < 2
        const fold = (.043 + strength * .047) * Math.sqrt(curlWear)
        const corner = curledCorner(width * fold, height * fold * (.68 + strength * .22))
        const transform = new DOMMatrix([-side, 0, 0, top ? 1 : -1, side < 0 ? 0 : width, top ? 0 : height])
        clip.addPath(corner.bite, transform)
        return [{ ...corner, transform }]
      })
      return { direction, cut, clip, corners }
    })

    let angle = 0
    let pan = { x: 0, y: 0 }
    function render() {
      if (!active || !output || !print || !frame) return
      print.clearRect(0, 0, width, height)
      if (showBack) {
        paintCardBack(frame, card, wear, wearSeed, render)
      } else {
        paintPrintedArtwork(print, card, render, pan)
        paintFace(frame, card, angle, wear, deltas, wearSeed)
      }
      print.drawImage(face, 0, 0)
      if (!showBack || torn) paintWearOverlay(print, wear, wearSeed, false, angle, !showBack, torn)
      output.clearRect(0, 0, width, height)
      for (const { direction, cut, clip, corners } of halves) {
        output.save()
        if (torn && !compact) {
          const matrix = tornHalf(direction)
          output.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f)
        }
        output.save()
        output.clip(clip, 'evenodd')
        output.drawImage(sheet, 0, 0)
        if (cut) {
          output.strokeStyle = compact ? '#857d89' : '#d9c9ae'
          output.lineWidth = compact ? 3 : 5
          output.stroke(cut)
        }
        output.restore()

        for (const { flap, crease, horizontal, vertical, transform } of corners) {
          output.save()
          output.transform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f)
          const light = output.createLinearGradient(0, 0, horizontal * .63, vertical * .65)
          const shine = .69 + Math.max(-.12, Math.min(.13, angle * transform.a * .14))
          light.addColorStop(.24, '#291b3690')
          light.addColorStop(shine - .17, '#65536b5e')
          light.addColorStop(shine, '#c9b9ba92')
          light.addColorStop(1, '#574b6073')
          output.fillStyle = light
          output.shadowColor = '#0e0913c9'
          output.shadowBlur = 3 + curlWear * 3
          output.shadowOffsetY = transform.d * (1 + curlWear)
          output.fill(flap)
          output.shadowColor = 'transparent'
          output.lineWidth = 1.25
          output.strokeStyle = '#a394a57a'
          output.stroke(crease)
          output.restore()
        }
        output.restore()
      }
    }

    render()
    const host = canvas.current?.closest('.card-stage, .item-card-wrap')
    let frameId = 0
    const updatePan = (x: number, y: number) => {
      const next = Math.round((x * 1.4 - y * .6) * 32) / 32
      const px = Math.round(x * 29), py = Math.round(y * 19)
      if (next === angle && px === pan.x && py === pan.y) return
      angle = next
      pan = { x: px, y: py }
      render()
    }
    const tilt = (event: Event) => {
      const cursor = event as PointerEvent
      const box = host?.getBoundingClientRect()
      if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      updatePan((cursor.clientX - box.left) / box.width - .5, (cursor.clientY - box.top) / box.height - .5)
    }
    const rest = () => updatePan(0, 0)
    if (tiltRef && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const frame = () => { updatePan(tiltRef.current.x, tiltRef.current.y); frameId = requestAnimationFrame(frame) }
      frameId = requestAnimationFrame(frame)
    } else {
      host?.addEventListener('pointermove', tilt)
      host?.addEventListener('pointerleave', rest)
    }
    return () => {
      active = false
      cancelAnimationFrame(frameId)
      host?.removeEventListener('pointermove', tilt)
      host?.removeEventListener('pointerleave', rest)
    }
  }, [card, wear, curlWear, wearSeed, deltas, showBack, compact, torn, tiltRef])

  const conditionLabel = torn ? (card.condition.hp === 0 ? 'Kaatunut' : 'Hajonnut') : 'Kulunut'
  return <canvas className={torn ? 'torn-hero-print' : 'curled-hero-print'} ref={canvas} width={width} height={height} role="img"
    aria-label={`${card.name} · ${card.tierLabel} · ${conditionLabel}`} />
}
