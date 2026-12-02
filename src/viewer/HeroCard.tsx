import { useLayoutEffect, useRef, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import { artPath, type Card } from '../cards/card'
import { faceSize, imageWindow, landscapeWindow, paintFace, portraitWindow } from '../cards/face'
import { finishes } from '../cards/equipment.mjs'

function placement(rect: typeof imageWindow, bounds = { x: 0, y: 0, ...faceSize }): CSSProperties {
  return { left: (rect.x - bounds.x) / bounds.width * 100 + '%', top: (rect.y - bounds.y) / bounds.height * 100 + '%',
    width: rect.width / bounds.width * 100 + '%', height: rect.height / bounds.height * 100 + '%' }
}

export function HeroCard({ card, fusion, target }: {
  card: Card; fusion: number; target: RefObject<HTMLDivElement | null>
}) {
  const panel = useRef<HTMLCanvasElement>(null)
  const lastAngle = useRef(0)
  useLayoutEffect(() => {
    const ctx = panel.current?.getContext('2d')
    if (ctx) paintFace(ctx, card, lastAngle.current)
  }, [card])
  function reflect(angle: number) {
    const next = Math.round(angle * 12) / 12
    if (lastAngle.current === next || card.grade === 'regular') return
    lastAngle.current = next
    const ctx = panel.current?.getContext('2d')
    if (ctx) paintFace(ctx, card, next)
  }
  const motion = useRef({ x: 0, y: 0, frame: 0 })
  useLayoutEffect(() => () => cancelAnimationFrame(motion.current.frame), [])
  function rest() {
    const m = motion.current
    cancelAnimationFrame(m.frame)
    const { x, y } = m
    const start = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function step(now: number) {
      const t = reduced ? 1 : Math.min(1, (now - start) / 1150)
      const weight = (1 - t) ** 3
      paintTilt(x * weight, y * weight)
      if (t < 1) m.frame = requestAnimationFrame(step)
    }
    m.frame = requestAnimationFrame(step)
  }
  function tilt(event: PointerEvent<HTMLDivElement>) {
    cancelAnimationFrame(motion.current.frame)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = event.currentTarget.getBoundingClientRect()
    paintTilt((event.clientX - box.left) / box.width - .5, (event.clientY - box.top) / box.height - .5)
  }
  function paintTilt(dx: number, dy: number) {
    motion.current.x = dx
    motion.current.y = dy
    const style = target.current?.style
    if (!style) return
    style.setProperty('--tilt-x', -dy * 16 + 'deg')
    style.setProperty('--tilt-y', dx * 22 + 'deg')
    style.setProperty('--pan-x', dx * 12 + 'px')
    style.setProperty('--pan-y', dy * 8 + 'px')
    reflect(dx * 1.4 - dy * .6)
  }
  return <div className="card-stage" ref={target} onPointerMove={tilt}
    onPointerCancel={rest} onPointerLeave={rest} onPointerUp={e => { if (e.pointerType === 'touch') rest() }}>
    <div className="hero-face" data-grade={card.grade} style={{ '--element': finishes[card.grade].color } as CSSProperties}>
      <div className="art-aperture" style={placement(imageWindow)}>
        <img className="printed-background" src={artPath + '/bg-' + card.background + '.png'} alt="" style={placement(landscapeWindow, imageWindow)} />
        {[card.art.tail, card.art.wings, card.art.portrait, card.art.clothing, card.art.ears, card.art.glasses, card.art.weapon].map((src,i) =>
          <img key={i} className={'printed-layer ' + (i < 2 ? 'wing-layer' : 'body-layer')} alt="" draggable={false}
            src={src} style={placement(portraitWindow, imageWindow)} />)}
      </div>
      <canvas className="printed-frame" ref={panel} width={faceSize.width} height={faceSize.height} aria-hidden="true" />
      <div className="readable-card"><h2>{card.name}</h2><p>{finishes[card.grade].label} · {card.stats.role} · {card.element.label}</p>
        <p>{card.condition.hp}/{card.condition.maximum} HP · {card.condition.uses} käyttöä</p>
        <p>Hyökkäys {card.stats.attack}, suoja {card.stats.shield}, nopeus {card.stats.speed}, kriittinen {card.stats.critical} %, parannus {card.stats.heal}.</p>
        <p>{card.lore}</p></div>
      {fusion > 0 && <span key={fusion} className="fusion-burst" aria-hidden="true" />}
    </div>
  </div>
}
