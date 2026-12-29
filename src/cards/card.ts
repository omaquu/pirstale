import { heroLoreOf, heroPortraitFile, heroUltimateOf, tiers, starterHero } from './heroes.mjs'
import { portraitFile, raidUnit, units } from '../katko-actors/units.mjs'
import { heroRarityPerk, rarityPerkText } from './rarityPerks.mjs'
import type { normalizeCatalogRules } from './catalogRules.mjs'
import type { readGameRules } from './gameRules.mjs'
import {
  cardGrade,
  cardStats,
  conditionOf,
  equipment,
  enforceDraftLimits,
  finishes,
  freshCondition,
  hasHiddenStats,
  hasUltimateForTier,
  heroUpgradeLevel,
  HIDDEN_STAT_META,
  itemTier,
  maxGearSlotsForTier,
  rarity,
  slotLabels,
  slots,
  starterDraft,
  weapons,
  type Draft,
} from './equipment.mjs'

export type HiddenStatValues = {
  dodge?: number
  rarityFind?: number
  lootLuck?: number
  doubleAttack?: number
  shieldGrant?: number
}

export type AwakenedGearCard = {
  id: string
  itemId: string
  hiddenStats: HiddenStatValues
  qualityPct: number
  isMaxed: boolean
  rerolls: number
  createdAt: number
}

export type { Draft }
export type JackpotPrize = 'hero' | 'gear' | 'gold' | 'coinRain' | 'loss'
export type BossKind = 'warden' | 'spider' | 'ember' | 'angler' | 'wasp' | 'iki-turso' | 'kalma' | 'kitt' | 'sandworm' | 'gunslinger' | 'lilith' | 'godzilla' | 'muumipappa' | 'wow-player' | 'jackpot' | 'mimic' | 'minotaur' | 'kela'
export type KelaAttack = typeof import('./kelaCombat.mjs').kelaRotation[number]
export type RoundPhase = 'IDLE' | 'PLAY_CARD' | 'REVEAL_AND_BATTLE' | 'REWARD'

export type ChestDrop = {
  id: string
  kind: 'equipment' | 'hero'
  packId?: string
  /** Onnenpotti second prize: a single card instead of a pack. */
  cardId?: string
  cardName?: string
  slotId: string
  profile?: string
  recipientName: string
  launchAtMs: number
  landAtMs: number
}

export type CombatReportEntry = {
  katkoUnit?: number
  unitSkill?: string
  slotId: string
  profile?: string
  name: string
  heroName: string
  role: string
  directDamage: number
  buffDamageGiven: number
  healingDone: number
  shieldBlocked: number
  doubleAttacks: number
  equipPacksWon: number
  heroPacksWon: number
  goldWon?: number
  goldBonusPct?: number
  gearWon?: string[]
  jackpotPrize?: JackpotPrize
  survived: boolean
}

export type BattleQueuedAction = 'auto' | 'attack' | 'ultimate' | 'heal' | 'guard' | 'buff'

export type RoundSlot = {
  id: string
  profile?: string
  bot?: boolean
  draft: Draft
  condition: typeof freshCondition
  maxHp: number
  startHp: number
  startUlt: number
  queuedAction?: BattleQueuedAction
}

export type BattleEvent = {
  katkoUnit?: number
  unitSkill?: string
  id: string
  atMs: number
  kind:
    | 'reveal'
    | 'initiative'
    | 'charge'
    | 'attack'
    | 'ultimate'
    | 'buff_ultimate'
    | 'heal'
    | 'burn_tick'
    | 'counter'
    | 'boss_slam'
    | 'boss_sweep'
    | 'frost_breath'
    | 'spider_web'
    | 'spider_bite'
    | 'web_rain'
    | 'ember_cleave'
    | 'ember_burn'
    | 'ember_nova'
    | 'angler_jet'
    | 'angler_lure'
    | 'angler_wave'
    | 'wasp_sting'
    | 'wasp_honey'
    | 'wasp_swarm'
    | 'iki_move'
    | 'iki_hit'
    | 'kalma_move'
    | 'kalma_hit'
    | 'kalma_block'
    | 'kalma_skull_hit'
    | 'minotaur_move'
    | 'minotaur_hit'
    | 'kitt_move'
    | 'kitt_hit'
    | 'kela_move'
    | 'kela_hit'
    | 'sandworm_move'
    | 'sandworm_hit'
    | 'gunslinger_move'
    | 'gunslinger_hit'
    | 'lilith_move'
    | 'lilith_hit'
    | 'godzilla_move'
    | 'godzilla_hit'
    | 'muumipappa_move'
    | 'muumipappa_hit'
    | 'wow_player_move'
    | 'wow_player_hit'
    | 'mimic_reveal'
    | 'mimic_move'
    | 'mimic_hit'
    | 'mimic_steal'
    | 'poison_tick'
    | 'frozen_skip'
    | 'stun_skip'
    | 'card_down'
    | 'boss_down'
    | 'jackpot_spin'
    | 'jackpot_result'
    | 'jackpot_miss'
  jackpotSymbols?: ('cherry' | 'lemon' | 'bell' | 'gold' | 'equipment' | 'hero' | 'grape' | 'weapons')[]
  jackpotPrize?: JackpotPrize
  jackpotGold?: number
  kalmaSkullTargets?: string[]
  kalmaShieldHp?: number
  kalmaMove?: 'skulls' | 'shield' | 'scratch' | 'vortex'
  minotaurMove?: 'gore' | 'strike'
  kittMove?: 'intro' | 'ram_charge' | 'drone_smoke' | 'turbo_boost' | 'emp_pulse' | 'donut_sweep'
  kittTargets?: string[]
  kelaMove?: KelaAttack
  kelaTargets?: string[]
  paperwork?: boolean
  sandwormMove?: 'intro' | 'burrow_quake' | 'sky_dive' | 'rock_spit'
  sandwormTargets?: string[]
  gunslingerMove?: 'intro' | 'quick_draw' | 'twin_stun' | 'stare_down' | 'dual_barrage'
  gunslingerTargets?: string[]
  lilithMove?: 'intro' | 'blood_petals' | 'crimson_chains' | 'blood_tornado' | 'blood_blight' | 'claw_slash'
  lilithTargets?: string[]
  godzillaMove?: 'intro' | 'atomic_breath' | 'kaiju_stomp' | 'building_throw' | 'titan_roar'
  godzillaTargets?: string[]
  muumipappaMove?: 'intro' | 'shotgun_blast' | 'groke_freeze' | 'pipe_smoke' | 'double_barrel'
  muumipappaTargets?: string[]
  wowPlayerMove?: 'intro' | 'keyboard_smash' | 'energy_spill' | 'mic_rage' | 'hot_pocket'
  wowPlayerTargets?: string[]
  mimicMove?: 'intro' | 'reveal' | 'mirror' | 'tongue_lash' | 'chomp' | 'coin_spit' | 'reel_storm' | 'steal'
  mimicTargets?: string[]
  /** Mimic damage multiplier after stolen buffs. */
  mimicPower?: number
  /** Raw round-1 damage the Mimic reflected back (before absorb shields). */
  mirrored?: number
  move?: 'attack' | 'bite' | 'dive' | 'sweep'
  roll?: number
  startingSide?: 'party' | 'boss'
  slotId?: string
  targetId?: string
  weapon?: string | null
  arm?: 'left' | 'right' | 'both'
  frozen?: boolean
  stunned?: boolean
  stunTurns?: number
  stunTurnsLeft?: number
  knockdown?: boolean
  webbed?: boolean
  webbedTurns?: number
  burning?: boolean
  burningTurns?: number
  poisoned?: boolean
  poisonTurns?: number
  blinded?: boolean
  blindMiss?: boolean
  weatherMiss?: boolean
  empWeakened?: boolean
  feared?: boolean
  fearWeakened?: boolean
  linked?: boolean
  linkShared?: boolean
  critReduced?: boolean
  guarded?: boolean
  dodged?: boolean
  missed?: boolean
  taunted?: boolean
  shieldBash?: boolean
  ticker?: string
  ultimate?: boolean
  doubleAttack?: boolean
  resisted?: boolean
  weakHit?: boolean
  ultName?: string
  buffText?: string
  cleanse?: boolean
  buffAtk?: number
  buffShield?: number
  buffCrit?: number
  buffLoot?: number
  shieldGrant?: number
  shieldAfter?: number
  shieldBlocked?: number
  damage?: number
  healed?: number
  critical?: boolean
  ultBefore?: number
  ultAfter?: number
  ultGain?: number
  slotHp?: number
  bossHp?: number
  nova?: boolean
  hits?: {
    targetId: string
    damage: number
    slotHp: number
    shieldAfter?: number
    ultAfter: number
    webbed?: boolean
    burning?: boolean
    poisoned?: boolean
    guarded?: boolean
    dodged?: boolean
  }[]
}

export type RaidRound = {
  catalogRules?: ReturnType<typeof normalizeCatalogRules>
  bossBalance?: { damageMultiplier: number; durabilityMultiplier: number; hpMultiplier: number }
  weather?: 'clear' | 'rain' | 'sandstorm' | 'sunlight'
  weatherRules?: {
    rain: { chance: number; bossDamageBonus: number; missChance: number; dropBonus: number }
    sandstorm: { chance: number; bossDamageBonus: number; missChance: number; dropBonus: number }
    sunlight?: { chance: number; bossDamageBonus: number; missChance: number; dropBonus: number }
  }
  scheduled?: boolean
  jackpotRewards?: { rarityBonus: number; heroPacks: number; weapons: number; equipment: number }
  defeatedAt?: number
  id: string
  phase: RoundPhase
  bossId: BossKind
  bossName: string
  bossResistances?: string[]
  bossWeaknesses?: string[]
  bossMaxHp: number
  bossHp: number
  startedAt: number
  phaseEndsAt: number
  winner: 'party' | 'boss' | null
  slots: RoundSlot[]
  timeline: BattleEvent[]
  chestDrops?: ChestDrop[]
  combatReport?: CombatReportEntry[]
}

export type AttachedCardSlotInfo = {
  id: string
  label: string
  slotLabel: string
  elementLabel: string
  image: string
  color: string
  grade: 'regular' | 'legendary' | 'unique'
  tierLabel: string
  attack: number
  shield: number
  summary: string
  lore?: string
  awakenedStats?: HiddenStatValues | null
}

export type Card = {
  katkoUnit?: number
  tint:string
  tierId:string
  tierLabel:string
  grade: keyof typeof finishes
  background: string
  condition: ReturnType<typeof conditionOf>
  name: string
  upgradeLevel: number
  wearId: string
  player: string
  element: { label: string; color: string }
  stats: ReturnType<typeof cardStats>
  slotColors: (string | null)[]
  attachedSlots?: (AttachedCardSlotInfo | null)[]
  maxGearSlots: number
  hasUltimate: boolean
  ultimateName: string
  ultimateSummary: string
  heroPerks?: string[]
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
  water: { label: 'Vesi', color: '#44c8ff' },
  gold: { label: 'Kulta', color: '#f5cb79' },
  fire: { label: 'Tuli', color: '#ff986c' },
  lightning: { label: 'Salama', color: '#d9ee77' },
}
export function assembleCard(draft: Draft, condition = freshCondition, rules?: ReturnType<typeof normalizeCatalogRules>): Card {
  draft = enforceDraftLimits(draft)
  const hero = draft.hero ?? starterHero
  const id = raidUnit(hero)
  const unit = id === null ? undefined : units[id]
  const portrait = id === null ? `${artPath}/${heroPortraitFile(hero.name)}` : `${import.meta.env.BASE_URL}katko43/art/${portraitFile(id)}`
  const weapon = weapons.find((item) => item.id === draft.weapon)
  const art = { tail:'', wings: '', clothing: '', ears: '', glasses: '', portrait,
    weapon: `${artPath}/${weapon?.image ?? 'empty'}.png` }
  for (const slot of slots) {
    const item = equipment[slot].find((item) => item.id === draft.parts[slot])
    const image = item?.image ?? 'empty'
    art[slot] = `${artPath}/${image}.png`
  }
  const stats = cardStats(draft, rules)
  const grade = cardGrade(draft)
  const heroTier = hero.tier ?? 0
  const upgradeLevel = heroUpgradeLevel(hero)
  const maxGearSlots = unit ? 0 : maxGearSlotsForTier(hero)
  const hasUltimate = !unit && hasUltimateForTier(heroTier)
  const tier = tiers[grade === 'unique' ? 5 : grade === 'legendary' ? 4 : heroTier] ?? tiers[0]
  const slotColors = [
    draft.weapon ? itemTier(draft.weapon).color : null,
    ...slots.map((slot) => draft.parts[slot] ? itemTier(draft.parts[slot]).color : null),
  ]
  const attachedSlots: (AttachedCardSlotInfo | null)[] = [
    weapon ? (() => {
      const t = itemTier(weapon.id)
      const awW = (draft as Draft & { awakenedMods?: Record<string, HiddenStatValues> }).awakenedMods?.weapon ?? null
      const awExtras = awW
        ? HIDDEN_STAT_META.filter((m) => Number(awW[m.key as keyof HiddenStatValues] ?? 0) > 0)
          .map((m) => `✨ ${m.label} +${awW[m.key as keyof HiddenStatValues]}${m.suffix}`)
        : hasHiddenStats(weapon) ? ['🔒 Päivitettävissä'] : []
      const extras = [
        `Hyökk. +${weapon.attack}`,
        weapon.shield ? `Suoja +${weapon.shield}` : '',
        weapon.vitality ? `HP +${weapon.vitality}` : '',
        weapon.critical ? `Kritti +${weapon.critical}%` : '',
        weapon.heal ? `Par. +${weapon.heal}` : '',
        ...awExtras,
      ].filter(Boolean)
      return {
        id: weapon.id,
        label: weapon.label,
        slotLabel: 'Asekortti',
        elementLabel: elements[weapon.element]?.label ?? '',
        image: weapon.image,
        color: t.color,
        grade: rarity(weapon.id) as 'regular' | 'legendary' | 'unique',
        tierLabel: t.label,
        attack: weapon.attack,
        shield: weapon.shield,
        summary: extras.join(' · '),
        lore: weapon.lore,
        awakenedStats: awW,
      }
    })() : null,
    ...slots.map((slot) => {
      const id = draft.parts[slot]
      const g = id ? equipment[slot].find((item) => item.id === id) : undefined
      if (!g) return null
      const t = itemTier(g.id)
      const awS = (draft as Draft & { awakenedMods?: Record<string, HiddenStatValues> }).awakenedMods?.[slot] ?? null
      const awExtras = awS
        ? HIDDEN_STAT_META.filter((m) => Number(awS[m.key as keyof HiddenStatValues] ?? 0) > 0)
          .map((m) => `✨ ${m.label} +${awS[m.key as keyof HiddenStatValues]}${m.suffix}`)
        : hasHiddenStats(g) ? ['🔒 Päivitettävissä'] : []
      const extras = [
        g.attack ? `Hyökk. +${g.attack}` : '',
        g.shield ? `Suoja +${g.shield}` : '',
        ...awExtras,
      ].filter(Boolean)
      return {
        id: g.id,
        label: g.label,
        slotLabel: slotLabels[slot],
        elementLabel: elements[g.element]?.label ?? '',
        image: g.image,
        color: t.color,
        grade: rarity(g.id) as 'regular' | 'legendary' | 'unique',
        tierLabel: t.label,
        attack: g.attack,
        shield: g.shield,
        summary: extras.join(' · '),
        lore: g.lore,
        awakenedStats: awS,
      }
    }),
  ]
  const ultDef = heroUltimateOf(hero.name)
  const rankPerks = rarityPerkText(heroRarityPerk(heroTier))
  return {
    ...(id === null ? {} : { katkoUnit: id }),
    name: unit?.name ?? hero.name,
    upgradeLevel,
    wearId: hero.id || hero.name,
    tint: tier.color,
    tierId: tier.id,
    tierLabel: tier.label,
    player: draft.player,
    grade,
    background: draft.background,
    condition: conditionOf(draft, condition, rules),
    stats,
    slotColors,
    attachedSlots,
    maxGearSlots,
    hasUltimate,
    ultimateName: hasUltimate ? ultDef.name : '',
    ultimateSummary: hasUltimate ? ultDef.summary : 'Ei Ultimatea (vaatii Epic+)',
    heroPerks: unit ? [unit.series] : [...rankPerks.bonuses, ...rankPerks.drawbacks],
    lore: unit?.lore ?? heroLoreOf(hero),
    element: unit ? { ...elements[stats.element], label: unit.element } : elements[stats.element],
    art,
  }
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
  missed?: boolean
  critical: boolean
}

export type HideoutPatrol = {
  missionId: string
  heroIds: string[]
  heroNames: string[]
  power: number
  startedAt: number
  endsAt: number
}
export type HideoutTower = {
  type: 'rune' | 'frost' | 'flame'
  level: number
}
export type HideoutFactory = {
  ore: number
  ingots: number
  crystals: number
  focus?: 'balanced' | 'ingots' | 'gold' | 'crystals'
  machines: {
    depot: number
    shard_belt: number
    main_belt: number
    generator: number
    extractor: number
    smelter: number
    assembler: number
    packager: number
    mint: number
    repair_hub: number
    repair_conduit: number
  }
}
export type HideoutWorkers = {
  shard_miner: number
  ore_hauler: number
  rune_collector: number
}
export type HideoutSectors = {
  unlocked: ('camp' | 'quarry' | 'grove' | 'citadel')[]
  buildings: Record<string, number>
}
export type HideoutWorldMining = {
  chunkX: number
  chunkY: number
  biome: 'forest' | 'quarry' | 'marsh' | 'peaks'
  nodeKind: 'shards' | 'ore' | 'dust'
  nodeName: string
  danger: number
  heroName: string
  heroPower: number
  startedAt: number
}
export type HideoutState = {
  shards: number
  dust: number
  chestFragments: number
  buildings: { campfire: number; mine: number; forge: number; patrol: number; vault: number }
  factory: HideoutFactory
  towers: (HideoutTower | null)[]
  workers: HideoutWorkers
  sectors: HideoutSectors
  completedQuests: string[]
  worldMining: HideoutWorldMining | null
  lastWorldKillAt: number
  lastWorldMineAt: number
  worldKills: number
  lastCollectedAt: number
  patrol: HideoutPatrol | null
  dailyGoldDay: string
  dailyGoldCents: number
  lastWaveClaimAt: number
  wavesCleared: number
  totalPatrols: number
  totalRepairs: number
}
export type CardBinder = {
  heroes: { hero: typeof starterHero; draft: Draft; condition: typeof freshCondition }[]
  gear: Record<string, number>
}
export type ActivityLogEntry = {
  id: string
  at: number
  category: 'hideout' | 'battle' | 'dungeon' | 'market' | 'shop' | 'loot' | 'binder' | 'casino'
  icon: string
  title: string
  detail?: string
  offline?: boolean
}
export type BossOutcomeStat = {
  bossWins: number
  partyWins: number
  totalPlayers: number
  lastOutcome?: 'boss' | 'party'
  lastAt?: number
}
export type UpgradeStatGain = {
  attack: number
  shield: number
  vitality: number
  critical: number
  speed: number
  heal: number
}
export type PendingUpgrade = {
  id: string
  targetId: string
  heroName: string
  baseTier: number
  prevLevel: number
  nextStep: number
  baseChance?: number
  chance: number
  cost: number
  unlockedSlot: string | null
  unlockedSlotLabel: string | null
  startedAt: number
  completesAt: number
  durationMs: number
  ready: boolean
  succeeded?: boolean
  rolledStats?: UpgradeStatGain | null
  sacrificeSnapshot?: {
    hero: typeof starterHero
    draft: Draft
    condition: typeof freshCondition
  } | null
}
export type PackReveal = { id: string; player: string; rare: string[]; items?: string[]; heroDrafts?: Draft[]; character?:string; characterTier?:string; kind?:string }
export type PracticeTable = {
  uniqueMaterial67?: boolean
  reservedRaidIds?: string[]
  rules?: ReturnType<typeof readGameRules>
  condition: typeof freshCondition
  ownCondition?: typeof freshCondition
  version: 6
  run: string
  revision: number
  bossId?: BossKind
  nextBoss?: { bossId?: BossKind; arrivesAt: number; pending: boolean }
  bossStats?: Record<string, BossOutcomeStat>
  round?: RaidRound
  draft: Draft | null
  hit: PracticeHit | null
  opening: PackReveal | null
  characterPacks?:number
  heroPackInventory?: Record<string, number>
  ownSlotId?: string | null
  ownQueuePosition?: number | null
  queueLength?: number
  heroes?:{hero:typeof starterHero;draft:Draft;condition:typeof freshCondition}[]
  active?:string | null
  ownDraft?:Draft
  browserCardsImported?: boolean
  gearStock?: Record<string, number>
  awakenedGear?: AwakenedGearCard[]
  characterLoot?:typeof starterHero
  characterLoots?:typeof starterHero[]
  packs?: number
  personalChests?: number
  starterChestClaimed?: boolean
  hideout?: HideoutState
  binder?: CardBinder
  pendingUpgrade?: PendingUpgrade | null
  activityLog?: ActivityLogEntry[]
  lastRaidWinAt?: number
  gold?: number
  loot?: string[]
}
