import { useEffect, useRef } from 'react'
import { effectIds, effectUrl, strikeFrame } from '../cards/effects'
const images = Object.fromEntries(effectIds.map(id => {
  const img = new Image()
  img.src = effectUrl(id)
  return [id, img]
}))

export function PracticeEffect({ weapon }: { weapon: string | null }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const start = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let animation = 0
    function paint(now: number) {
      if (!ctx) return
      ctx.clearRect(0, 0, 220, 100)
      const frame = strikeFrame(weapon, (now - start) / 1000, reduced)
      if (!frame) return
      const { id, sheet, column, row, travel } = frame
      const [w,h] = sheet.frameSize
      const img = images[id]
      if (img.complete && img.naturalWidth) {
        ctx.imageSmoothingEnabled = false
        const scale = 94 / Math.max(w,h)
        const x = 170 - 136 * travel
        ctx.save()
        ctx.translate(x, 52)
        ctx.scale(-1, 1)
        ctx.drawImage(img, column*w, row*h, w, h, -w*scale/2, -h*scale/2, w*scale, h*scale)
        ctx.restore()
      }
      animation = requestAnimationFrame(paint)
    }
    animation = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(animation)
  }, [weapon])
  return <canvas className="practice-pixels" width={220} height={100} ref={ref} aria-hidden="true" />
}
