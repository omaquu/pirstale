import { useLayoutEffect, useRef } from 'react'
import type { UiSettings } from './uiSettings'

// The offsets are shared with other rooms, whose anchors and free space differ.
// Fit the two *visible* rectangles here, without rewriting the saved preferences.
export function useKatkoNavigation(active: boolean, settings: UiSettings) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const bar = ref.current
    if (!active || !bar) return
    const left = bar.querySelector<HTMLElement>('.v2-nav-panel')!
    const right = bar.querySelector<HTMLElement>('.v2-top-right')!
    const logo = bar.querySelector<HTMLElement>('.v2-brand-logo')!
    const row = right.querySelector<HTMLElement>('.v2-top-right-row')!
    const fit = () => {
      if (bar.querySelector('.is-dragging')) return
      left.style.translate = right.style.translate = ''
      const bounds = bar.getBoundingClientRect()
      const top = bounds.top + 5
      const gap = 6
      // Preserve a playable frame even when loading large desktop offsets on a phone.
      const limit = Math.max(bounds.bottom - 5, innerHeight * 0.4)
      const occupied = [logo.getBoundingClientRect()]
      const place = (panel: HTMLElement) => {
        const box = panel.getBoundingClientRect()
        const maxX = innerWidth - box.width - 5
        const maxY = limit - box.height
        const x = Math.max(5, Math.min(box.x, maxX))
        const y = Math.max(top, Math.min(box.y, maxY))
        // Snap to the closest free side of the logo or the other menu.
        const xs = [x, ...occupied.flatMap(o => [o.left - gap - box.width, o.right + gap])]
        const ys = [y, ...occupied.flatMap(o => [o.top - gap - box.height, o.bottom + gap])]
        const free = xs.flatMap(a => ys.map(b => new DOMRect(a, b, box.width, box.height)))
          .filter(p => p.x >= 5 && p.x <= maxX && p.y >= top && occupied.every(o =>
            p.x >= o.right + gap || p.right + gap <= o.left || p.y >= o.bottom + gap || p.bottom + gap <= o.top))
        const score = (p: DOMRect) => Math.hypot(p.x - x, p.y - y) + 10 * Math.max(0, p.y - maxY)
        const target = free.sort((a, b) => score(a) - score(b))[0]
        if (!target) return box
        const zoom = Number(panel.style.zoom) || 1
        panel.style.translate = `${(target.x - box.x) / zoom}px ${(target.y - box.y) / zoom}px`
        occupied.push(target)
        return target
      }
      const menu = place(left)
      const tools = place(right)
      const bottom = Math.max(menu.bottom, tools.bottom)
      const clearance = Math.max(0, Math.ceil(bottom + 5 - bounds.bottom))
      bar.style.setProperty('--nav-clearance', `${clearance}px`)
      row.scrollLeft = row.scrollWidth
    }
    const observer = new ResizeObserver(fit)
    for (const element of [bar, left, right, logo]) observer.observe(element)
    window.addEventListener('resize', fit)
    fit()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
      bar.style.removeProperty('--nav-clearance')
      left.style.translate = right.style.translate = ''
    }
  }, [active, settings])
  return ref
}
