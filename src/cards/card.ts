import { heroUltimateOf, tiers, starterHero } from './heroes.mjs'
import { cardGrade, cardStats, conditionOf, equipment, finishes, freshCondition, itemTier, slots, starterDraft, weapons, type Draft } from './equipment.mjs'

export type { Draft }
export type BossKind = 'warden' | 'spider'
export type RoundPhase = 'IDLE' | 'PLAY_CARD' | 'REVEAL_AND_BATTLE' | 'REWARD'

export type RoundSlot = {
  id: string
  profile: string
  bot?: boolean
  draft: Draft
  condition: typeof freshCondition
  maxHp: number
  startHp: number
  startUlt: number
}

export type BattleEvent = {
  id: string
  atMs: number
  kind:
    | 'reveal'
    | 'charge'
    | 'attack'
    | 'ultimate'
    | 'buff_ultimate'
    | 'heal'
    | 'counter'
    | 'boss_slam'
    | 'boss_sweep'
    | 'frost_breath'
    | 'spider_web'
    | 'spider_bite'
    | 'web_rain'
    | 'frozen_skip'
    | 'stun_skip'
    | 'card_down'
    | 'boss_down'
  slotId?: string
  targetId?: string
  weapon?: string | null
  arm?: 'left' | 'right' | 'both'
  frozen?: boolean
  stunned?: boolean
  knockdown?: boolean
  webbed?: boolean
  webbedTurns?: number
  ultimate?: boolean
  ultName?: string
  buffText?: string
  damage?: number
  healed?: number
  critical?: boolean
  ultBefore?: number
  ultAfter?: number
  ultGain?: number
  slotHp?: number
  bossHp?: number
  nova?: boolean
  hits?: { targetId: string; damage: number; slotHp: number; ultAfter: number; webbed?: boolean }[]
}

export type RaidRound = {
  id: string
  phase: RoundPhase
  bossId: BossKind
  bossName: string
  bossMaxHp: number
  bossHp: number
  startedAt: number
  phaseEndsAt: number
  winner: 'party' | 'boss' | null
  slots: RoundSlot[]
  timeline: BattleEvent[]
}

export type Card = {
  tint:string
  tierLabel:string
  grade: keyof typeof finishes
  background: string
  condition: ReturnType<typeof conditionOf>
  name: string
  player: string
  element: { label: string; color: string }
  stats: ReturnType<typeof cardStats>
  slotColors: (string | null)[]
  ultimateName: string
  ultimateSummary: string
  lore: string
  art: {
    tail:string
    wings: string
    portrait: string
    clothing: string
    ears: string
    glasses: string
    weapon: string
  }
}

export const artPath = `${import.meta.env.BASE_URL}cards/nyx`

export const elements: Record<string, Card['element']> = {
  shadow: { label: 'Varjo', color: '#b578ff' },
  ice: { label: 'Jää', color: '#87deff' },
  gold: { label: 'Kulta', color: '#f5cb79' },
  fire: { label: 'Tuli', color: '#ff986c' },
  lightning: { label: 'Salama', color: '#d9ee77' },
}
export function assembleCard(draft: Draft, condition = freshCondition): Card {
  const hero = draft.hero ?? starterHero
  const portraitFile =
    hero.name === 'Lilith'
      ? 'portrait-lilith.png'
      : `portrait-${['Vesper', 'Lyra', 'Selene', 'Iris', 'Astra', 'Mira'].includes(hero.name) ? hero.name.toLowerCase() : 'photo'}.webp`
  const weapon = weapons.find((item) => item.id === draft.weapon)
  const art = { tail:'', wings: '', clothing: '', ears: '', glasses: '', portrait: `${artPath}/${portraitFile}`,
    weapon: `${artPath}/${weapon?.image ?? 'empty'}.png` }
  for (const slot of slots) {
    const item = equipment[slot].find((item) => item.id === draft.parts[slot])
    const image = item?.image ?? 'empty'
    art[slot] = `${artPath}/${image}.png`
  }
  const stats = cardStats(draft)
  const grade = cardGrade(draft)
  const tier = tiers[grade === 'unique' ? 5 : grade === 'legendary' ? 4 : hero.tier] ?? tiers[0]
  const slotColors = slots.map((slot) => (draft.parts[slot] ? itemTier(draft.parts[slot]).color : null))
  const ultDef = heroUltimateOf(hero.name)
  return {
    name: hero.name,
    tint: tier.color,
    tierLabel: tier.label,
    player: draft.player,
    grade: cardGrade(draft),
    background: draft.background,
    condition: conditionOf(draft, condition),
    stats,
    slotColors,
    ultimateName: ultDef.name,
    ultimateSummary: ultDef.summary,
    lore: cardLore(draft).replace(/Nyx/g, hero.name),
    element: elements[stats.element],
    art,
  }
}

function cardLore({ parts, weapon }: Draft) {
  if (parts.wings === 'bat' && parts.glasses === 'glasses') {
    return 'Lepakkokerhon noita Nyx lukee sinisistä linsseistään loitsuja, jotka muu kerho näkee vain pimeässä.'
  }
  if (parts.wings === 'angel' && weapon === 'relic') {
    return 'Aamunkajon vartija Nyx ompelee särkyneet siivet yhteen aamun ensimmäisellä säteellä.'
  }
  if (parts.ears === 'fox' && weapon === 'bow') {
    return 'Kuusimetsän tiedustelija Nyx kuulee ketunkorvillaan, mihin vartija laskee seuraavan askeleensa.'
  }
  if (parts.clothing === 'armor' && weapon === 'blade') {
    return 'Kuuportin ritari Nyx vannoi kantavansa sirppiä niin kauan kuin portin takana palaa yksikin lyhty.'
  }
  return 'Kun tornin viimeinen lyhty sammuu, Nyx lähtee etsimään kaupungin kadonneita loitsuja.'
}

export const demoCard = assembleCard(starterDraft)

export type PracticeHit = {
  condition: typeof freshCondition
  draft: Draft
  id: string
  damage: number
  counter: number
  health: number
  heroHealth: number
  healed: number
  ultimate?:boolean
  critical: boolean
}

export type PackReveal = { id: string; player: string; rare: string[]; character?:string; characterTier?:string; kind?:string }
export type PracticeTable = {
  condition: typeof freshCondition
  ownCondition?: typeof freshCondition
  version: 6
  run: string
  revision: number
  bossId?: BossKind
  round?: RaidRound
  draft: Draft | null
  hit: PracticeHit | null
  opening: PackReveal | null
  characterPacks?:number
  heroes?:{hero:typeof starterHero;draft:Draft;condition:typeof freshCondition}[]
  active?:string
  ownDraft?:Draft
  characterLoot?:typeof starterHero
  packs?: number
  loot?: string[]
}
