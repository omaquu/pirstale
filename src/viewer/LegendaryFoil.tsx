import type { CSSProperties } from 'react'
import { legendaryFoilBackground } from '../cards/stock'
import './legendaryFoil.css'

export function LegendaryFoil({ hero = false }: { hero?: boolean }) {
  return <span className="legendary-gold-sheen" data-hero={hero || undefined}
    style={{ '--legendary-grain': legendaryFoilBackground() } as CSSProperties} aria-hidden="true" />
}
