import type { BossKind } from '../cards/card'

export type BossTuning = {
  damageMultiplier: number
  durabilityMultiplier: number
  hpMultiplier: number
}

export type BossRewards = {
  baseHp: number
  extraAttackMax: number
  equipDropMult: number
  heroDropMult: number
  rarityBonus: number
  goldReward: number
}

export type WeatherEffectRule = {
  chance: number
  bossDamageBonus: number
  missChance: number
  dropBonus: number
}

export type WeatherRules = {
  rain: WeatherEffectRule
  sandstorm: WeatherEffectRule
  sunlight: WeatherEffectRule
}

export type JackpotOdds = Record<'hero' | 'gear' | 'gold' | 'coinRain', number>
export type JackpotRewards = Record<'rarityBonus' | 'heroPacks' | 'weapons' | 'equipment', number>
export type JackpotSettings = { surpriseChance: number; jackpotOdds: JackpotOdds; jackpotRewards: JackpotRewards }
type RotationSelection = { rotationMode?: 'ordered' | 'weighted'; rotationWeights?: Partial<Record<BossKind, number>> }

export type SeasonConfig = RotationSelection & {
  id: string
  name: string
  rotation: BossKind[]
  balance: Partial<Record<BossKind, BossTuning>>
  rewards: Partial<Record<BossKind, BossRewards>>
  seasonPacks: string[]
  weather?: WeatherRules
  /** Chance (0..1) that Onnenpotti replaces a scheduled hourly raid. */
  surpriseChance?: number
  jackpotOdds?: JackpotOdds
  jackpotRewards?: JackpotRewards
}

export type BossRules = RotationSelection & {
  activeSeason?: string
  rotation: BossKind[]
  balance: Partial<Record<BossKind, BossTuning>>
  rewards?: Partial<Record<BossKind, BossRewards>>
  seasonPacks?: string[]
  weather?: WeatherRules
  surpriseChance?: number
  jackpotOdds?: JackpotOdds
  jackpotRewards?: JackpotRewards
  seasons?: SeasonConfig[]
}

export type OverlayAnchor = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center'
export type OverlayHudRules = {
  overlayBossBarEnabled: boolean
  overlayBossBarAnchor: OverlayAnchor
  overlayBossBarOffsetX: number
  overlayBossBarOffsetY: number
  overlayBossBarScale: number
  overlayDeckEnabled: boolean
  overlayDeckLayout: 'row' | 'fan'
  overlayDeckDirection: 'left' | 'right'
  overlayDeckOverlap: number
  overlayActiveCardOnBossBar: boolean
  overlayDeckAnchor: OverlayAnchor
  overlayDeckOffsetX: number
  overlayDeckOffsetY: number
  overlayDeckScale: number
  overlayDeckFanAngle: number
  overlayBossCardEnabled: boolean
  overlayBossCardAnchor: OverlayAnchor
  overlayBossCardOffsetX: number
  overlayBossCardOffsetY: number
  overlayBossCardScale: number
}
export type OverlayRules = {
  tableScale: number
  tableOffsetX: number
  tableOffsetY: number
  dropAnchor: OverlayAnchor
  dropOffsetX: number
  dropOffsetY: number
  dropScale: number
  dropIntervalMinutes?: number
  dropChancePercent?: number
  dropClaimSeconds?: number
  dropUsvavalaPercent?: number
  dropArsenalPercent?: number
  dropEquipmentPercent?: number
  randomChestIntervalMinutes?: number
  promoIntervalMinutes?: number
  clawAnchor?: OverlayAnchor
  clawOffsetX?: number
  clawOffsetY?: number
  clawScale?: number
  wheelAnchor?: OverlayAnchor
  wheelOffsetX?: number
  wheelOffsetY?: number
  wheelScale?: number
  hideTableBossHp?: boolean
  hud?: OverlayHudRules
  render?: Partial<Record<string, Record<string, number | boolean | string>>>
}
export type CatalogStatus = 'approved' | 'pending' | 'vaulted'
export type CardRule = { status?: CatalogStatus; weight?: number; stats?: Record<string, number> }
export type PackRule = { status?: CatalogStatus; weight?: number; raidChance?: number; cardWeights?: Record<string, number> }
export type CatalogRules = { cards: Record<string, CardRule>; packs: Record<string, PackRule> }
export type SlotOddsRules = Record<'hero' | 'weapons' | 'equipment' | 'gold' | 'bell' | 'lemon' | 'cherry' | 'grape', number>
export type SlotBoostRules = {
  bossWinMultiplier: number
  bossWinMinutes: number
  scheduleEnabled: boolean
  scheduleStart: string
  scheduleEnd: string
  scheduleMultiplier: number
  manualMultiplier: number
  manualEndsAt: number
}
export type ClawMachineRules = {
  costCoins: number
  durationSeconds: number
  grabChancePercent: number
  attemptSeconds: number
  spawnIntervalMinutes: number
  spawnChancePercent: number
  usvavalaWeight: number
  weaponsWeight: number
  equipmentWeight: number
  coinWeight: number
  coinAmount: number
}
export type CasinoRules = {
  style: 'splat' | 'classic'
  dealer: 'goth' | 'goth-chip' | 'cat' | 'vampire' | 'goth-flat'
  render: Partial<Record<'casino' | 'casino-classic' | 'auction' | 'vault' | 'shop', Record<string, number | boolean | string>>>
  slotOdds?: SlotOddsRules
  slotBoost?: SlotBoostRules
  claw?: ClawMachineRules
}
export type CraftingRules = {
  chances: {
    common: [number, number, number, number]
    uncommon: [number, number, number]
    rare: [number, number]
    epic: [number]
  }
  chanceMultiplier: number
  maxSpreadPercent: number
  stepCosts: [number, number, number, number]
  stepDurationHours: [number, number, number, number]
}
export type GameRules = { revision?: number; packRelease?: string; bosses: BossRules; catalog: CatalogRules; casino?: CasinoRules; overlay?: OverlayRules; crafting?: CraftingRules }
export type RulePatch = {
  bosses?: BossRules
  casino?: Partial<CasinoRules>
  overlay?: Partial<OverlayRules>
  crafting?: Partial<CraftingRules>
  catalog?: {
    cards?: Record<string, CardRule | null>
    packs?: Record<string, PackRule | null>
    packCards?: Record<string, Record<string, number | null>>
  }
}
export type SaveRules = (patch: RulePatch, expectedRevision?: number) => Promise<boolean>
