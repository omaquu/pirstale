import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import './carousel.css'

const pixelsPerSecond = 18
const manualPauseMs = 1200
const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function CardRail({ children, label, className = '', autoScroll = false }: {
  children: ReactNode; label: string; className?: string; autoScroll?: boolean
}) {
  const track = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const pointerDown = useRef(false)
  const resumeAfter = useRef(0)
  const direction = useRef(1)
  const [edges, setEdges] = useState({ left: false, right: false })
  useLayoutEffect(() => {
    const row = track.current
    if (!row) return
    const update = () => {
      const left = row.scrollLeft > 1
      const right = row.scrollWidth > row.scrollLeft + row.clientWidth + 1
      setEdges(current => current.left === left && current.right === right ? current : { left, right })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(row)
    for (const child of row.children) observer.observe(child)
    row.addEventListener('scroll', update, { passive: true })
    return () => { observer.disconnect(); row.removeEventListener('scroll', update) }
  }, [children])

  const canBrowse = edges.left || edges.right
  useEffect(() => {
    const row = track.current
    const container = rail.current
    if (!row || !container || !autoScroll || !canBrowse) return

    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = false
    let previous = 0
    let remainder = 0
    function step(now: number) {
      frame = requestAnimationFrame(step)
      const delta = previous ? Math.min(now - previous, 64) : 0
      previous = now
      if (!row || !container || pointerDown.current || now < resumeAfter.current
        || container.matches(':hover, :has(:focus-visible)')) return

      const limit = row.scrollWidth - row.clientWidth
      if (limit <= 1) return
      if (row.scrollLeft >= limit - 1) direction.current = -1
      if (row.scrollLeft <= 1) direction.current = 1

      remainder += delta * pixelsPerSecond / 1000
      const pixels = Math.floor(remainder)
      if (!pixels) return
      remainder -= pixels
      row.scrollLeft += pixels * direction.current
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      previous = 0
      if (visible && !preference.matches && !document.hidden) frame = requestAnimationFrame(step)
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(row)
    preference.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      preference.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [autoScroll, canBrowse])

  const activeKey = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const row = track.current
    const active = row?.querySelector<HTMLElement>('[data-current=true]')
    if (!row || !active || active === activeKey.current) return
    activeKey.current = active
    const viewport = row.getBoundingClientRect()
    const card = active.getBoundingClientRect()
    if (card.left >= viewport.left && card.right <= viewport.right) return
    resumeAfter.current = performance.now() + manualPauseMs
    row.scrollTo({
      left: row.scrollLeft + card.left - viewport.left - row.clientLeft,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    })
  }, [children])

  function move(step: number) {
    const row = track.current
    const card = row?.firstElementChild
    if (!row || !card) return
    direction.current = step
    resumeAfter.current = performance.now() + manualPauseMs
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0
    row.scrollBy({ left: step * (card.getBoundingClientRect().width + gap), behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
  }

  function releasePointer() {
    if (!pointerDown.current) return
    pointerDown.current = false
    resumeAfter.current = performance.now() + manualPauseMs
  }

  return <div ref={rail} className="card-rail" data-auto-scroll={autoScroll || undefined}
    onPointerDown={(event) => { if (event.pointerType !== 'mouse') pointerDown.current = true }}
    onPointerUp={releasePointer} onPointerCancel={releasePointer} onPointerLeave={releasePointer}
    onWheel={() => { resumeAfter.current = performance.now() + manualPauseMs }}>
    <div className={'rail-track '+className} ref={track} role="group" aria-label={label} tabIndex={0}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        move(event.key === 'ArrowLeft' ? -1 : 1)
      }}>{children}</div>
    {canBrowse && <>
      <button type="button" className="rail-edge left" aria-label={'Edelliset '+label} disabled={!edges.left} onClick={() => move(-1)}>‹</button>
      <button type="button" className="rail-edge right" aria-label={'Seuraavat '+label} disabled={!edges.right} onClick={() => move(1)}>›</button>
    </>}
  </div>
}
