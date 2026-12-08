import { partyAuraLabel } from '../cards/equipment.mjs'
import { useEffect, useRef, type CSSProperties } from 'react'
import { moveCardParallax, resetCardParallax } from './cardMotion'
import './legendaryFoil.css'
import { stockBackground } from '../cards/stock'
import { elements } from '../cards/card'
import { equipmentArt, hasGeneratedEquipmentArt } from '../cards/artUrls'
import { itemTier, rarity, slotLabels, type collection, type weaponCards } from '../cards/equipment.mjs'

export type EquipmentItem = (typeof collection)[number] | (typeof weaponCards)[number]

export function equipmentCardPrint(item: EquipmentItem) {
  const grade = rarity(item.id)
  const tier = itemTier(item.id)
  return {
    'data-grade': grade,
    'data-tier': tier.tier,
    style: { '--element': tier.color, '--stock': stockBackground(grade, 0, tier.tier) } as CSSProperties,
  }
}

export function EquipmentCardFace({ item }: { item: EquipmentItem }) {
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
    <span className="card-type">{slotLabels[item.slot]} <span>{elements[item.element].label}</span></span>
    <strong className="item-name">{item.label}</strong>
    <span ref={art} className="item-art" data-illustrated={hasGeneratedEquipmentArt(item.image) || undefined}>
      <img src={equipmentArt(item.image)} alt="" draggable={false} loading="lazy" />
      {grade === 'legendary' && <span className="legendary-gold-sheen" aria-hidden="true" />}
    </span>
    <span className="item-stats"><span>Hyökk. +{item.attack}</span><span>Suoja +{item.shield}</span></span>
    {item.slot === 'weapon' ? (
      <span className="item-role">
        {item.role}
        {item.heal > 0 ? ` · Par. +${item.heal}` : item.vitality > 0 ? ` · HP +${item.vitality}` : item.critical > 0 ? ` · Kritti +${item.critical}%` : ''}
      </span>
    ) : grade !== 'regular' && <span className="item-role">{grade === 'unique' ? 'Uniikki' : 'Legendaarinen'}</span>}
    {partyAuraLabel(item.id) ? <span className="party-aura">{partyAuraLabel(item.id)}</span> : 'lore' in item && item.lore && <span className="item-lore">{item.lore}</span>}
  </>
}
