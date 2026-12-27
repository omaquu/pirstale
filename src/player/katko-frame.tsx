import { useLayoutEffect, useRef, useState } from 'react'
import type { PanelOffset, UiSettings, V2PanelId } from './uiSettings'

// The logo is fixed in other rooms and has no shared panel ID.
const logoKey = 'pirstale:katko-logo:v1'
function readLogo(): PanelOffset {
  try {
    const saved = JSON.parse(localStorage.getItem(logoKey) || 'null')
    if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) return saved
  } catch { /* Storage is optional. */ }
  return { x: 0, y: 0 }
}

// Fit shared menu positions and the local logo without rewriting user preferences.
export function useKatkoNavigation(tab: string, settings: UiSettings, chatOpen: boolean) {
  const ref = useRef<HTMLElement>(null)
  const [offset, setOffset] = useState(readLogo)
  const onMove = ({ x, y }: PanelOffset) => {
    const next = { x: Math.round(x), y: Math.round(y) }
    setOffset(next)
    try {
      if (next.x || next.y) localStorage.setItem(logoKey, JSON.stringify(next))
      else localStorage.removeItem(logoKey)
    } catch { /* Keep the in-memory position. */ }
  }
  useLayoutEffect(() => {
    const bar = ref.current
    if (!bar) return
    const active = tab === 'hideout'
    const left = bar.querySelector<HTMLElement>('.v2-nav-panel')!
    const right = bar.querySelector<HTMLElement>('.v2-top-right')!
    const logo = bar.querySelector<HTMLElement>('.v2-brand-logo')!
    const row = right.querySelector<HTMLElement>('.v2-top-right-row')!
    const chat = bar.parentElement!.querySelector<HTMLElement>('[data-panel-id="chat"]')
    const panels = [left, right]
    if (active) panels.push(logo)
    if (chat) panels.push(chat)
    const fit = () => {
      // Fit each overlay independently. Viewport corrections are not preferences,
      // and the frame must never depend on the overlays' bounds.
      const bounds = bar.getBoundingClientRect()
      const top = active ? bounds.top + 5 : 46
      for (const panel of panels) {
        if (panel.classList.contains('is-dragging')) continue
        panel.style.translate = ''
        // Outside Kätkö leave the default layout alone. Just recover shared
        // offsets that would strand a menu outside this tab's viewport.
        if (!active && !settings.panelOffsets[panel.dataset.panelId as V2PanelId]) continue
        if (!active && panel === chat && getComputedStyle(panel).position === 'relative') continue
        const box = panel.getBoundingClientRect()
        const x = Math.max(5, Math.min(box.x, innerWidth - box.width - 5))
        // The default room chat lives above the canvas buttons. A moved chat
        // uses the same bottom-relative offsets as the other rooms.
        const dock = active && panel === chat && !settings.panelOffsets.chat
        const preferredY = !dock ? box.y : chat.querySelector('.v2-chat-box')
          ? bounds.bottom + 5
          : top + parseFloat(getComputedStyle(chat).getPropertyValue('--chat-top'))
        const y = Math.max(top, Math.min(preferredY, innerHeight - box.height - 5))
        const zoom = Number(panel.style.zoom) || 1
        panel.style.translate = `${(x - box.x) / zoom}px ${(y - box.y) / zoom}px`
      }
      if (active) row.scrollLeft = row.scrollWidth
    }
    const observer = new ResizeObserver(fit)
    for (const element of [bar, ...panels]) observer.observe(element)
    window.addEventListener('resize', fit)
    fit()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
      for (const panel of panels) panel.style.translate = ''
    }
  }, [tab, settings, offset, chatOpen])
  return { ref, logo: { offset, onMove } }
}