import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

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
  function move(direction: number) {
    const row = track.current
    if (row) row.scrollBy({ left: direction * Math.max(100, row.clientWidth * .78), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return <div className="card-rail">
    <div className={'rail-track '+className} ref={track} aria-label={label} tabIndex={0}>{children}</div>
    {edges.left && <button type="button" className="rail-edge left" aria-label={'Edelliset '+label} onClick={() => move(-1)}>‹</button>}
    {edges.right && <button type="button" className="rail-edge right" aria-label={'Seuraavat '+label} onClick={() => move(1)}>›</button>}
  </div>
}
