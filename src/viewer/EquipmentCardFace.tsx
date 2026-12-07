import { partyAuraLabel } from '../cards/equipment.mjs'
import type { CSSProperties } from 'react'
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
  return <>
    <span className="card-type">{slotLabels[item.slot]} <span>{elements[item.element].label}</span></span>
    <strong className="item-name">{item.label}</strong>
    <span className="item-art" data-illustrated={hasGeneratedEquipmentArt(item.image) || undefined}>
      <img src={equipmentArt(item.image)} alt="" draggable={false} loading="lazy" />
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
