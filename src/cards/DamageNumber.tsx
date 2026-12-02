import { useEffect, useRef } from 'react'
import { clearFrame, composite, createFrame, createFx } from '../../vendor/pixelfx/core/fx.js'
import * as regular from '../../vendor/pixelfx/fx/ui/damage-number.js'
import * as crit from '../../vendor/pixelfx/fx/ui/crit-number.js'

export function DamageNumber({ damage, critical = false, delay = 640, target = 'Vartija' }: {
  damage: number; critical?: boolean; delay?: number; target?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const mod = critical ? crit : regular
  const [width, height] = mod.meta.size
  const label = target + (critical ? ' · Kriittinen osuma' : '') + ' −' + damage + ' HP'
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const [x,y] = mod.meta.origin
    const fx = createFx(mod, { x, y, text: critical ? damage + '!' : '-' + damage })
    const frame = createFrame(width, height)
    const image = ctx.createImageData(width, height)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now() + delay
    let animation = 0, lastTick = -1
    function draw(now: number) {
      if (!ctx) return
      const elapsed = (now - start) / 1000
      if (elapsed >= mod.meta.duration) {
        ctx.clearRect(0, 0, width, height)
        return
      }
      const tick = Math.floor(elapsed * mod.meta.fps)
      if (elapsed >= 0 && tick !== lastTick && (!reduced || lastTick < 0)) {
        const time = reduced ? .35 : tick / mod.meta.fps
        fx.update(Math.max(0, time - fx.t))
        clearFrame(frame)
        fx.draw(frame, undefined)
        composite(frame, image.data, null)
        ctx.putImageData(image, 0, 0)
        lastTick = tick
      }
      animation = requestAnimationFrame(draw)
    }
    animation = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(animation)
  }, [critical, damage, delay, height, mod, width])
  return <canvas ref={ref} className="damage-number" data-effect={critical ? 'crit-number' : 'damage-number'}
    width={width} height={height} role="img" aria-label={label} />
}
