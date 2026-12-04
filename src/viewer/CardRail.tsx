import { useLayoutEffect, useRef, useState, useEffect, type ReactNode } from 'react'
import './carousel.css'

export function CardRail({ children, label, className = '' }: { children: ReactNode; label: string; className?: string }) {
  const track = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  useLayoutEffect(() => {
    const row = track.current
    if (!row) return
    const update = () => setEdges({ left: row.scrollLeft > 2, right: row.scrollWidth > row.scrollLeft + row.clientWidth + 2 })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(row)
    for (const child of row.children) observer.observe(child)
    row.addEventListener('scroll', update, { passive: true })
    return () => { observer.disconnect(); row.removeEventListener('scroll', update) }
  }, [children])
  const activeKey = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const row = track.current
    const active = row?.querySelector<HTMLElement>('[data-current=true]')
    if (!row || !active || active === activeKey.current) return
    activeKey.current = active
    const viewport = row.getBoundingClientRect()
    const card = active.getBoundingClientRect()
    const left = card.left - viewport.left
    if (left < 0 || card.right > viewport.right) row.scrollTo({
      left: row.scrollLeft + left - row.clientLeft,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }, [children])

  function move(direction: number) {
    const row = track.current
    const card = row?.firstElementChild
    if (row && card) row.scrollBy({ left: direction * (card.getBoundingClientRect().width + (parseFloat(getComputedStyle(row).columnGap) || 0)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return <div className="card-rail">
    <div className={'rail-track '+className} ref={track} role="group" aria-label={label} tabIndex={0}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        move(event.key === 'ArrowLeft' ? -1 : 1)
      }}>{children}</div>
    <button type="button" className="rail-edge left" aria-label={'Edelliset '+label} disabled={!edges.left} onClick={() => move(-1)}>‹</button>
    <button type="button" className="rail-edge right" aria-label={'Seuraavat '+label} disabled={!edges.right} onClick={() => move(1)}>›</button>
  </div>
}
