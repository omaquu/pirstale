import { artPath, elements } from '../cards/card'
import { rarity, slotLabels, type collection, type weaponCards } from '../cards/equipment.mjs'

export type EquipmentItem = (typeof collection)[number] | (typeof weaponCards)[number]

export function EquipmentCardFace({ item }: { item: EquipmentItem }) {
  const grade = rarity(item.id)
  return <>
    <span className="card-type">{slotLabels[item.slot]} <span>{elements[item.element].label}</span></span>
    <strong className="item-name">{item.label}</strong>
    <span className="item-art"><img src={`${artPath}/collectibles/${item.image}.png`} alt="" draggable={false} /></span>
    <span className="item-stats"><span>Hyökk. +{item.attack}</span><span>Suoja +{item.shield}</span></span>
    {item.slot === 'weapon' ? (
      <span className="item-role">
        {item.role}
        {item.heal > 0 ? ` · Par. +${item.heal}` : item.vitality > 0 ? ` · HP +${item.vitality}` : item.critical > 0 ? ` · Kritti +${item.critical}%` : ''}
      </span>
    ) : grade !== 'regular' && <span className="item-role">{grade === 'unique' ? 'Uniikki' : 'Legendaarinen'}</span>}
    {'lore' in item && item.lore && <span className="item-lore">{item.lore}</span>}
  </>
}
