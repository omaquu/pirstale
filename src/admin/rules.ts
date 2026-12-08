import type { BossKind } from '../cards/card'

export type BossTuning = {
  damageMultiplier: number
  durabilityMultiplier: number
  hpMultiplier: number
}

export type BossRules = {
  rotation: BossKind[]
  balance: Partial<Record<BossKind, BossTuning>>
}

export type CatalogStatus = 'approved' | 'pending' | 'vaulted'
export type CardRule = { status?: CatalogStatus; weight?: number; stats?: Record<string, number> }
export type PackRule = { status?: CatalogStatus; weight?: number; raidChance?: number; cardWeights?: Record<string, number> }
export type CatalogRules = { cards: Record<string, CardRule>; packs: Record<string, PackRule> }
export type GameRules = { revision?: number; bosses: BossRules; catalog: CatalogRules }
export type RulePatch = {
  bosses?: BossRules
  catalog?: {
    cards?: Record<string, CardRule | null>
    packs?: Record<string, PackRule | null>
    packCards?: Record<string, Record<string, number | null>>
  }
}
export type SaveRules = (patch: RulePatch, expectedRevision?: number) => Promise<boolean>
