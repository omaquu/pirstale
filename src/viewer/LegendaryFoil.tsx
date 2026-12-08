import type { CSSProperties } from 'react'
import { legendaryFoilBackground } from '../cards/stock'
import './legendaryFoil.css'

export function LegendaryFoil() {
  return <span className="legendary-gold-sheen"
    style={{ '--legendary-grain': legendaryFoilBackground() } as CSSProperties} aria-hidden="true" />
}
