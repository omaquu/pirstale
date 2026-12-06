import { type CSSProperties } from 'react'
import { assembleCard, type Card, type Draft, type PracticeTable } from '../cards/card'
import { allConsumables, starterDraft } from '../cards/equipment.mjs'
import { starterHero, tiers } from '../cards/heroes.mjs'
import { equipmentCardPrint, EquipmentCardFace, type EquipmentItem } from './EquipmentCardFace'
import { MiniHeroCard } from './HeroCard'
import './workshop.css'

export type PackModalData = { heroes: Card[]; items: EquipmentItem[] }

export function awardedHeroCards(heroes: (typeof starterHero)[], owned: PracticeTable['heroes']) {
  return heroes.map(hero => {
    const row = owned?.find(entry => entry.hero.id === hero.id)
    return assembleCard(row ? { ...row.draft, hero: row.hero } : { ...starterDraft, hero }, row?.condition)
  })
}

export function awardedItems(ids: string[]) {
  return ids.flatMap(id => allConsumables.filter(item => item.id === id))
}

// Previous published packs contained just the best hero's name and tier.
export function broadcastHeroCards(drafts?: Draft[], name?: string, tierLabel?: string): Card[] {
  if (drafts) return drafts.map(draft => assembleCard(draft))
  if (!name) return []
  const tier = Math.max(0, tiers.findIndex(t => t.label === tierLabel))
  return [assembleCard({ ...starterDraft, hero: { ...starterHero, name, tier } })]
}

export function PackRewardCards({ heroes, items }: PackModalData) {
  return <ul className="pack-reward-cards" aria-label="Pakasta saadut kortit">
    {heroes.map((card, index) => <li key={'hero-' + index} style={{ '--reveal-i': index } as CSSProperties}>
      <MiniHeroCard card={card} active={false} disabled />
    </li>)}
    {items.map((item, index) => <li key={item.id + '-' + index} style={{ '--reveal-i': heroes.length + index } as CSSProperties}>
      <div className="collectible item-card" {...equipmentCardPrint(item)}>
        <EquipmentCardFace item={item} />
      </div>
    </li>)}
  </ul>
}
