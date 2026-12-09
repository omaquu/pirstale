type Pointer = { pointerType: string; clientX: number; clientY: number }

export function moveCardParallax(card: HTMLElement, event: Pointer) {
  if (event.pointerType === 'touch' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const bounds = card.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) * 2 / bounds.width - 1))
  const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) * 2 / bounds.height - 1))
  card.style.setProperty('--card-tilt-x', `${-y * 10}deg`)
  card.style.setProperty('--card-tilt-y', `${x * 13}deg`)
  card.style.setProperty('--card-pan-x', `${-x * 9}px`)
  card.style.setProperty('--card-pan-y', `${-y * 8}px`)
  card.style.setProperty('--card-light-x', `${43 + x * 42}%`)
  card.style.setProperty('--card-light-y', `${36 + y * 31}%`)
  return { x, y }
}

export function resetCardParallax(card: HTMLElement) {
  for (const key of ['tilt-x', 'tilt-y', 'pan-x', 'pan-y', 'light-x', 'light-y']) card.style.removeProperty(`--card-${key}`)
}
