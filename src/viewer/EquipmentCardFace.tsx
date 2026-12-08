import { partyAuraLabel } from '../cards/equipment.mjs'
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { moveCardParallax, resetCardParallax } from './cardMotion'
import { LegendaryFoil } from './LegendaryFoil'
import { stockBackground } from '../cards/stock'
import { elements } from '../cards/card'
import { faceSize, imageWindow } from '../cards/face'
import { equipmentArt, hasGeneratedEquipmentArt } from '../cards/artUrls'
import { itemTier, rarity, slotLabels, type collection, type weaponCards } from '../cards/equipment.mjs'

export type EquipmentItem = (typeof collection)[number] | (typeof weaponCards)[number]

const printLayout: CSSProperties = {
  gridTemplateColumns: `minmax(0, ${imageWindow.x}fr) minmax(0, ${imageWindow.width}fr) minmax(0, ${faceSize.width - imageWindow.x - imageWindow.width}fr)`,
  gridTemplateRows: `minmax(0, ${imageWindow.y}fr) minmax(0, ${imageWindow.height}fr) minmax(0, ${faceSize.height - imageWindow.y - imageWindow.height}fr)`,
}

export function equipmentCardPrint(item: EquipmentItem) {
  const grade = rarity(item.id)
  const tier = itemTier(item.id)
  return {
    'data-grade': grade,
    'data-tier': tier.tier,
    style: { '--element': tier.color, '--stock': stockBackground(grade, 0, tier.tier) } as CSSProperties,
  }
}

export function EquipmentCardFace({ item, state }: { item: EquipmentItem; state?: ReactNode }) {
  const grade = rarity(item.id)
  const art = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const card = art.current?.closest<HTMLElement>('.item-card')
    if (!card) return
    const move = (event: PointerEvent) => moveCardParallax(card, event)
    const reset = () => resetCardParallax(card)
    card.addEventListener('pointermove', move)
    card.addEventListener('pointerleave', reset)
    card.addEventListener('pointercancel', reset)
    return () => {
      card.removeEventListener('pointermove', move)
      card.removeEventListener('pointerleave', reset)
      card.removeEventListener('pointercancel', reset)
      reset()
    }
  }, [])
  return <>
    {grade === 'legendary' && <LegendaryFoil />}
    <span className="item-print" style={printLayout}>
      <span className="item-print-heading">
        <span className="card-type">{slotLabels[item.slot]} <span>{elements[item.element].label}</span></span>
        <strong className="item-name">{item.label}</strong>
      </span>
      <span ref={art} className="item-art" data-illustrated={hasGeneratedEquipmentArt(item.image) || undefined}>
        <img src={equipmentArt(item.image)} alt="" draggable={false} loading="lazy" />
      </span>
      <span className="item-print-details">
        <span className="item-stats"><span>Hyökk. +{item.attack}</span><span>Suoja +{item.shield}</span></span>
        {item.slot === 'weapon' ? (
          <span className="item-role">
            {item.role}
            {item.heal > 0 ? ` · Par. +${item.heal}` : item.vitality > 0 ? ` · HP +${item.vitality}` : item.critical > 0 ? ` · Kritti +${item.critical}%` : ''}
          </span>
        ) : grade !== 'regular' && <span className="item-role">{grade === 'unique' ? 'Uniikki' : 'Legendaarinen'}</span>}
        {partyAuraLabel(item.id) ? <span className="party-aura">{partyAuraLabel(item.id)}</span> : 'lore' in item && item.lore && <span className="item-lore">{item.lore}</span>}
        {state && <span className="item-state">{state}</span>}
      </span>
    </span>
  </>
}
