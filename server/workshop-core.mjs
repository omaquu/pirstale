import { releasedPack, packRelease } from '../src/cards/packRelease.mjs'
import { planGearMaterial } from '../src/cards/forgeMaterial.mjs'
import { requestKinds, publicRequest, planRequest } from './card-requests.mjs'
import { raidUnit43 } from '../src/cards/unitRaid43.mjs'
import { betaCardSet, classicDrawPools, drawPack, eligibleGear, packCounts, packHasCards } from '../src/cards/packPools.mjs'
import { readGameRules, updateGameRules } from '../src/cards/gameRules.mjs'
import { cardDrawWeight } from '../src/cards/cardDropOdds.mjs'
import { catalogPackRule, forPack, normalizeCatalogRules, packAllowed, weightedIndex } from '../src/cards/catalogRules.mjs'
import { partyAuras, addPartyLoot } from '../src/cards/partyAuras.mjs'
import { missesStrike } from '../src/cards/rarityPerks.mjs'
import { KALMA_CLAW_CONTACT_MS } from '../src/cards/kalmaTiming.mjs'
import { castSkulls, remainingSkulls } from '../src/cards/kalmaOrbits.mjs'
import { contribution, podiumStartsAt, showsGoldFlights } from '../src/cards/raidResults.mjs'
import { handleDuels } from './duels.mjs'
import { handleDungeonRequest, publicDungeonState, reconcileDungeon } from './dungeon-group.mjs'
import { appendActivity, formatCentsFi, formatGoldFi, normalizeActivityLog } from './activity-log.mjs'
import { addRainLoot, bossDamage, rollRaidWeather, weatherDropBonus, weatherMissChance } from '../src/cards/raidWeather.mjs'
import {
  raidBosses as bosses,
  officialRaidBosses,
  defaultRaidBoss,
  raidBossId,
  officialRaidBossId,
  isOfficialRaidBoss,
  bossBalanceFor,
  bossRewardsFor,
  seasonPacksFor,
  weatherRulesFor,
  bossExtraAttackChance,
  nextScheduledBoss,
  rotationBossForHour,
  normalizeBossBalance,
  normalizeBossRewards,
  liveRaidBossId,
  surpriseChanceFor,
  SURPRISE_RAID_BOSS,
} from '../src/cards/raidBosses.mjs'
import { ikiTursoCombat } from '../src/cards/ikiTursoCombat.mjs'
import { kelaCombat, kelaRotation } from '../src/cards/kelaCombat.mjs'
import { kittCombat, pickAdjacentLivingPair, pickSmokeTargets } from '../src/cards/kittCombat.mjs'
import { sandwormCombat, pickSandwormCluster } from '../src/cards/sandwormCombat.mjs'
import { gunslingerCombat, pickQuickDrawTargets } from '../src/cards/gunslingerCombat.mjs'
import { lilithCombat, pickLilithTargets } from '../src/cards/lilithCombat.mjs'
import { godzillaCombat, pickGodzillaCluster } from '../src/cards/godzillaCombat.mjs'
import { muumipappaCombat, pickMuumipappaTargets } from '../src/cards/muumipappaCombat.mjs'
import { wowPlayerCombat, pickWowPlayerTargets } from '../src/cards/wowPlayerCombat.mjs'
import { minotaurCombat } from '../src/cards/minotaurCombat.mjs'
import { MIMIC_DISGUISE_HP_FLOOR, mimicCombat, mimicPowerMax, mimicPowerPerSteal, mimicRotation, pickMimicTargets } from '../src/cards/mimicCombat.mjs'
import { spiderArrival } from '../src/cards/varjolukkiCinematic.mjs'
import { jackpotFinaleText, jackpotForcedRolls, jackpotLossSymbols, jackpotMixedPreview, jackpotOddsFor, jackpotRewardsFor, jackpotResultAfterSpinMs, jackpotResultText, jackpotTiming, resolveJackpotSpin } from '../src/cards/jackpotRaid.mjs'
import { auctionTerms, buyNowTerm, dayMs, equipmentPack, weaponPack, classicPack, betaPack, boosterPacks, findShopPack, merchantCardBonusValues, merchantNextResetAt, merchantRotationSlot, merchantSalePrice, merchantSellPayout, merchantShelf, merchantStockKey, merchantValue, merchantSeller, listingPrice, listingTerms, marketDiscounts, marketTaxPercent, minBidCents, shopStock } from '../src/player/trading.mjs'
import { activeMirellaShopDiscount, applyMirellaDiscountCents, applyMirellaFavorDelta, buildMirellaQuests, completeGlobalMirellaQuest, eligibleQuestHeroes, ensureGlobalMirellaQuest, MIRELLA_FAVOR_QUEST_GAIN, normalizeMerchantQuestsState, rollMysteryPackReward, rollMysteryQuestReward } from '../src/player/mirellaQuests.mjs'
import { activeHeroPacks, availableHeroPacks, findHeroPack, grantHeroPacks, heroPackHasCards, pickRewardHeroPack, rewardHeroPacks } from '../src/cards/heroPacks.mjs'
import { activeSlotMultiplier, canHoldAfter, effectiveSlotOdds, normalizeSlotBoost, randomLosingSymbols, readHold, resolveHeldSpin, readDouble, doubleOfferAfter, resolveDouble, resolveSlotSpin, spinCostCents } from '../src/player/slotMachine.mjs'
import { drawRoulettePocket, parseRouletteWagers, rouletteColor, rouletteReturn } from '../src/player/roulette.mjs'
import { normalizeClawRules, rollClawAttempt, spinWheelOfFortune } from '../src/player/arcadeMachines.mjs'
import {
  ALL_SECTOR_BUILDINGS,
  CHEST_SHARDS_PER_CHEST,
  computePatrolRewards,
  computeWaveReward,
  computeWorldMineHit,
  computeWorldMobLoot,
  dailyHideoutCoinCapCents,
  describeOpenWorldChunk,
  DUST_REFINE_SHARD_COST,
  dustRefineYield,
  FACTORY_FOCUS_MODES,
  FACTORY_MACHINE_IDS,
  factoryUpgradeCost,
  getActiveQuest,
  heroExpeditionPower,
  HIDEOUT_BUILDING_IDS,
  HIDEOUT_QUESTS,
  hideoutDayKey,
  MAX_HIDEOUT_LEVEL,
  MAX_PERSONAL_CHESTS,
  MAX_TOWER_LEVEL,
  normalizeHideout,
  PATROL_MISSIONS,
  patrolHeroSlots,
  pendingAfkMiningYield,
  pendingPassiveYield,
  remainingDailyCoinCents,
  repairKitCost,
  SECTOR_DEFS,
  SECTOR_IDS,
  sectorBuildingUpgradeCost,
  TOWER_PAD_COUNT,
  TOWER_TYPES,
  towerBuildCost,
  upgradeCost,
  WAVE_CLAIM_COOLDOWN_MS,
  WORKER_DEFS,
  WORKER_IDS,
  workerHireCost,
  WORLD_KILL_COOLDOWN_MS,
  WORLD_MINE_COOLDOWN_MS,
  WORLD_NODE_KINDS,
} from '../src/player/hideout.mjs'
import { addUpgradeStats, appendCardTransfer, createCardProvenance, drawHero, ensureCardProvenance, heroUltimateOf, lilithHero, rollUpgradeStatGain, starterHero, tiers } from '../src/cards/heroes.mjs'
import { fixedHero, usvavala, usvaPack } from '../src/cards/usvavala.mjs'
import { readAppearance, sameAppearance } from '../src/cards/appearance.mjs'
import {
  allConsumables,
  cardStats,
  collection,
  conditionOf,
  enforceDraftLimits,
  freshCondition,
  GOLD_REPAIR_PER_USE,
  GOLD_SHOP_PER_USE,
  gearAwakenRules,
  hasHiddenStats,
  hasUltimateForTier,
  heroUpgradeLevel,
  itemHiddenStatSpec,
  itemTier,
  maxUpgradeLevelForTier,
  maxUses,
  maxUsesForTier,
  nextUnlockedSlotFor,
  practiceMaxHealth,
  rarity,
  readDraft,
  rollDynamicUpgradeChance,
  rollGearHiddenStats,
  sanitizeAwakenedGearList,
  slotLabels,
  starterDraft,
  ultGainCrit,
  ultGainDamaged,
  ultGainHit,
  ultMax,
  upgradeChanceRange,
  upgradeDurationMs,
  upgradeSlotCostCoins,
  upgradeSuccessChance,
  weaponCards,
  weapons,
} from '../src/cards/equipment.mjs'

const isKey = (value) => typeof value === 'string' && /^[a-f\d-]{36}$/i.test(value)
const nextId = () => crypto.randomUUID()

// The authenticated Kätkö adapter calls the engine in-process. JSON drafts
// cannot create a symbol key. No global pending tokens or persisted authority.
export const unitTicket43 = Symbol('Kätkö raid seat')

const regularRaid43 = round => typeof round.scheduled === 'boolean' &&
  round.bossId !== 'jackpot' && isOfficialRaidBoss(round.bossId)

const roundGold = (v) => Math.round(Number(v || 0) * 100) / 100
const defaultCatalogRules = normalizeCatalogRules(undefined)

export const MAX_RAID_SLOTS = 12

export { officialRaidBosses as bosses } from '../src/cards/raidBosses.mjs'

/**
 * Dynamic boss HP scaling calibrated on a 5-player baseline and progressively harder toward 12 players:
 * - At 1..4 players: scales down proportionally with a sensible solo floor.
 * - At 5 players: exact boss.baseline5Hp.
 * - At 6..12 players: progressive raid challenge ramp (up to ~3.24x baseline5Hp at 12 players).
 * The encounter's HP multiplier scales the resulting health.
 */
export function bossHpFor(bossId, slotCount, balance, rewards) {
  const boss = bosses[bossId] ?? bosses[defaultRaidBoss]
  const count = Math.max(1, Math.min(MAX_RAID_SLOTS, slotCount))
  const baseline5 = rewards ? normalizeBossRewards(bossId, rewards).baseHp : boss.baseline5Hp
  const raidRamp = count > 5 ? 1 + ((count - 5) / 7) * 0.35 : 1
  // Easier solo (1 player) and duo (2 players) scaling so small offline/quiet raids are winnable without 1-shotting bosses.
  const smallPartyHp = count === 1 ? 0.78 : count === 2 ? 0.85 : 1
  const baseHp = Math.max(115, baseline5 * (count / 5) * raidRamp * smallPartyHp)
  return Math.round(baseHp * normalizeBossBalance(balance).hpMultiplier)
}

const botTemplates = [
  {
    player: 'LilithGoth',
    weapon: 'wand',
    background: 'goth',
    parts: { wings: 'bat', clothing: 'hoodie', ears: 'cat', glasses: null, tail: null },
    hero: { id: 'bot-1', name: 'Lilith', tier: 4, prefix: 0, suffix: 1, skill: 'nova', affinity: 'Taikuri' },
  },
  {
    player: 'Ketunhäntä',
    weapon: 'bow',
    background: 'forest',
    parts: { wings: null, clothing: 'hoodie', ears: 'fox', glasses: 'visor', tail: 'tail' },
    hero: { id: 'bot-2', name: 'Lyra', tier: 4, prefix: 0, suffix: 2, skill: 'nova', affinity: 'Jousiampuja' },
  },
  {
    player: 'Vespera',
    weapon: 'shield',
    background: 'moon',
    parts: { wings: 'bat', clothing: 'armor', ears: 'horns', glasses: null, tail: null },
    hero: { id: 'bot-3', name: 'Vesper', tier: 3, prefix: 0, suffix: 1, skill: '', affinity: 'Tankki' },
  },
  {
    player: 'Aamunkajo',
    weapon: 'relic',
    background: 'sun',
    parts: { wings: 'angel', clothing: 'armor', ears: null, glasses: null, tail: null },
    hero: { id: 'bot-4', name: 'Astra', tier: 5, prefix: 1, suffix: 0, skill: 'aura', affinity: 'Parantaja' },
  },
  {
    player: 'Kuunkipinä',
    weapon: 'trident',
    background: 'sun',
    parts: { wings: 'angel', clothing: 'hoodie', ears: 'cat', glasses: 'glasses', tail: 'tail' },
    hero: { id: 'bot-5', name: 'Mira', tier: 3, prefix: 2, suffix: 2, skill: '', affinity: 'Lähitaistelija' },
  },
  {
    player: 'KiraAarre',
    weapon: 'bow',
    background: 'forest',
    parts: { wings: null, clothing: 'hoodie', ears: 'fox', glasses: 'visor', tail: 'tail' },
    hero: { id: 'bot-6', name: 'Kira', tier: 4, prefix: 0, suffix: 2, skill: '', affinity: 'Jousiampuja' },
  },
  {
    player: 'Kuukilpi',
    weapon: 'shield',
    background: 'moon',
    parts: { wings: 'angel', clothing: 'armor', ears: null, glasses: null, tail: null },
    hero: { id: 'bot-7', name: 'Selene', tier: 4, prefix: 1, suffix: 0, skill: 'aura', affinity: 'Tankki' },
  },
  {
    player: 'Salamaterä',
    weapon: 'blade',
    background: 'goth',
    parts: { wings: 'bat', clothing: 'hoodie', ears: 'horns', glasses: 'visor', tail: null },
    hero: { id: 'bot-8', name: 'Iris', tier: 4, prefix: 0, suffix: 1, skill: 'nova', affinity: 'Lähitaistelija' },
  },
  {
    player: 'Yöloitsu',
    weapon: 'wand',
    background: 'moon',
    parts: { wings: 'bat', clothing: 'hoodie', ears: 'cat', glasses: 'glasses', tail: null },
    hero: { id: 'bot-9', name: 'Nyx', tier: 3, prefix: 0, suffix: 1, skill: '', affinity: 'Taikuri' },
  },
  {
    player: 'Aaltomyrsky',
    weapon: 'trident',
    background: 'sun',
    parts: { wings: null, clothing: 'armor', ears: 'fox', glasses: null, tail: 'tail' },
    hero: { id: 'bot-10', name: 'Mira', tier: 3, prefix: 2, suffix: 1, skill: '', affinity: 'Lähitaistelija' },
  },
  {
    player: 'Merituuli',
    weapon: 'relic',
    background: 'sun',
    parts: { wings: 'angel', clothing: 'armor', ears: null, glasses: null, tail: null },
    hero: { id: 'bot-11', name: 'Astra', tier: 4, prefix: 1, suffix: 0, skill: 'aura', affinity: 'Parantaja' },
  },
  {
    player: 'Sumuvahti',
    weapon: 'blade',
    background: 'moon',
    parts: { wings: null, clothing: 'armor', ears: 'horns', glasses: 'visor', tail: null },
    hero: { id: 'bot-12', name: 'Vesper', tier: 3, prefix: 1, suffix: 2, skill: 'nova', affinity: 'Lähitaistelija' },
  },
]



function heroRow(hero, background) {
  return { hero, draft: { ...starterDraft, hero, background }, condition: { ...freshCondition } }
}


function drawBooster(packId, profile, rarityFind, rules, finderName = 'Seikkailija', now = Date.now()) {
  rules = forPack(rules, packId)
  if (packId === betaPack.id) {
    const rawHero = drawHero(nextId(), Math.random, rarityFind, { id: betaPack.id, heroes: betaCardSet.heroes }, rules)
    if (!rawHero) return { loot: [], heroes: [] }
    const hero = { ...rawHero, provenance: createCardProvenance(finderName, now, betaPack.name) }
    const themedPack = activeHeroPacks.find(({ heroes }) => heroes.includes(hero.name))
    return {
      loot: [
        ...drawPack(profile.unique, rarityFind, 1, betaCardSet.weapons, rules),
        ...drawPack(profile.unique, rarityFind, 1, betaCardSet.equipment, rules),
      ],
      heroes: [heroRow(hero, themedPack?.background ?? starterDraft.background)],
    }
  }
  if (packId !== classicPack.id) {
    const arsenal = packId === weaponPack.id
    return { loot: drawPack(profile.unique, rarityFind, arsenal ? packCounts.weapons : packCounts.equipment, arsenal ? weaponCards : collection, rules), heroes: [] }
  }
  const loot = []
  const heroes = []
  const unique = [...profile.unique]
  for (let index = 0; index < packCounts.classic; index++) {
    const categories = classicDrawPools(rules, unique)
    const selectedCategory = categories[weightedIndex(categories.map(({ pool, weight }) => pool.length ? weight : 0))]
    if (!selectedCategory) break
    if (selectedCategory.key === 'hero') {
      const pack = selectedCategory.pool[Math.floor(Math.random() * selectedCategory.pool.length)]
      const rawHero = drawHero(nextId(), Math.random, rarityFind, pack, rules)
      if (rawHero) {
        const hero = { ...rawHero, provenance: createCardProvenance(finderName, now, `${classicPack.name} (${pack.name})`) }
        heroes.push(heroRow(hero, pack.background))
      }
    } else {
      const [id] = drawPack(unique, rarityFind, 1, selectedCategory.pool, rules)
      if (!id) continue
      loot.push(id)
      if (rarity(id) === 'unique') unique.push(id)
    }
  }
  return { loot, heroes }
}

export function makeIdleRound(bossId = defaultRaidBoss, balance) {
  const boss = bosses[bossId] ?? bosses[defaultRaidBoss]
  const bossBalance = normalizeBossBalance(balance)
  const hp = Math.round(practiceMaxHealth * bossBalance.hpMultiplier)
  return {
    id: nextId(),
    phase: 'IDLE',
    bossId: boss.id,
    bossName: boss.name,
    bossResistances: boss.resistances,
    bossWeaknesses: boss.weaknesses,
    bossBalance,
    bossMaxHp: hp,
    bossHp: hp,
    startedAt: 0,
    phaseEndsAt: 0,
    winner: null,
    slots: [],
    timeline: [],
    chestDrops: [],
    combatReport: [],
  }
}

export const bossHourMs = 60 * 60 * 1000
export const bossCooldownMs = 60 * 60 * 1000

const recruitmentMs = 10 * 60 * 1000
function jackpotRoundSettings(settings) {
  return { jackpotOdds: jackpotOddsFor(settings?.jackpotOdds), jackpotRewards: jackpotRewardsFor(settings?.jackpotRewards) }
}

function recruitmentRound(bossId, starts, duration, balance, catalogRules = defaultCatalogRules, bossRewards, seasonPacks, scheduled = true, weatherRules = undefined, bossRules = undefined) {
  return {
    ...makeIdleRound(bossId, balance),
    phase: 'PLAY_CARD',
    weather: rollRaidWeather(Math.random, bossId, weatherRules),
    ...(weatherRules ? { weatherRules } : {}),
    catalogRules,
    bossRewards: normalizeBossRewards(bossId, bossRewards),
    ...(Array.isArray(seasonPacks) ? { seasonPacks } : {}),
    ...(bossId === 'jackpot' ? jackpotRoundSettings(bossRules) : {}),
    scheduled,
    startedAt: starts,
    phaseEndsAt: starts + duration,
  }
}

export function makeInitialTableState(now = Date.now()) {
  const bossHour = Math.floor(now / bossHourMs)
  const boundary = bossHour * bossHourMs
  const recruiting = now < boundary + recruitmentMs
  const bossId = nextScheduledBoss()
  return {
    version: 6,
    run: nextId(),
    revision: 0,
    bossHour,
    bossId,
    scheduledBossId: bossId,
    round: recruiting ? recruitmentRound(bossId, boundary, recruitmentMs) : makeIdleRound(bossId),
    draft: null,
    condition: freshCondition,
    hit: null,
    opening: null,
    pendingOutcomes: {},
    repairShopProfiles: [],
    waitlist: [],
  }
}

function recordBossOutcome(prevStats, round, now) {
  if (!round?.bossId || !round.slots?.length || (round.winner !== 'boss' && round.winner !== 'party')) {
    return prevStats ?? {}
  }
  const current = prevStats?.[round.bossId] ?? {}
  return {
    ...(prevStats ?? {}),
    [round.bossId]: {
      bossWins: (Number(current.bossWins) || 0) + (round.winner === 'boss' ? 1 : 0),
      partyWins: (Number(current.partyWins) || 0) + (round.winner === 'party' ? 1 : 0),
      totalPlayers: (Number(current.totalPlayers) || 0) + round.slots.length,
      lastOutcome: round.winner,
      lastAt: now,
    },
  }
}

export function publicTableState(state, now = Date.now()) {
  const { pendingOutcomes: _pending, repairShopProfiles: _shop, waitlist = [], ...pub } = state
  const { round } = pub
  const hour = Math.floor(now / bossHourMs)
  const raidCooldownUntil = Number.isFinite(state.lastRaidEndedAt) ? state.lastRaidEndedAt + bossCooldownMs : 0
  const inRaidCooldown = raidCooldownUntil > now || (round.phase === 'REWARD' && round.phaseEndsAt > now)
  const overdue = (state.bossHour ?? Math.floor((round.startedAt || now) / bossHourMs)) < hour
  const pending = !inRaidCooldown && overdue
  const baseHour = overdue ? hour : hour + 1
  const dungeonActive = Boolean(state.dungeon && ['recruiting', 'running', 'finished'].includes(state.dungeon.phase))
  const dungeonUntil = dungeonActive
    ? Math.max(now, Number(state.dungeon.endsAt || 0), Number(state.dungeon.expiresAt || 0)) + 300000
    : (Number.isFinite(state.lastDungeonEndedAt) && now < state.lastDungeonEndedAt + 300000
        ? state.lastDungeonEndedAt + 300000
        : 0)
  const roundUntil = round.phase !== 'IDLE' && round.phaseEndsAt > now
    ? (round.phase === 'REWARD' ? round.phaseEndsAt + bossCooldownMs : round.phaseEndsAt)
    : 0
  let arrivesAt = Math.max(baseHour * bossHourMs, raidCooldownUntil, dungeonUntil, roundUntil)
  if (pending) arrivesAt = Math.max(arrivesAt, now)
  const arrivalHour = Math.floor(arrivesAt / bossHourMs)
  const upcomingBossId = isOfficialRaidBoss(state.nextBossId)
    ? state.nextBossId
    : rotationBossForHour(state.rules?.bosses, state.scheduledBossId ?? state.bossId, state.run, arrivalHour, state.heldBossId)
  return {
    ...pub,
    bossStats: state.bossStats ?? {},
    dungeon: publicDungeonState(state.dungeon, now),
    rules: readGameRules(state.rules),
    queueLength: waitlist.length,
    nextBoss: { bossId: upcomingBossId, arrivesAt, pending },
    round: {
      ...round,
      catalogRules: round.catalogRules ?? defaultCatalogRules,
      slots: round.slots.map(({ profile, ...slot }) => slot),
      chestDrops: round.chestDrops?.map(({ profile, ...drop }) => drop),
      combatReport: round.combatReport?.map(({ profile, ...entry }) => entry),
    },
  }
}

function normalizeBinder(raw) {
  const heroes = Array.isArray(raw?.heroes)
    ? raw.heroes
      .filter((row) => row?.hero && Boolean(fixedHero(row.hero.name)))
      .map((row) => ({ ...row, condition: { ...freshCondition, ...(row.condition ?? {}) } }))
    : []
  const gear = {}
  if (raw?.gear && typeof raw.gear === 'object') {
    for (const [id, count] of Object.entries(raw.gear)) {
      const n = Math.floor(Number(count))
      if (allConsumables.some((item) => item.id === id) && Number.isFinite(n) && n > 0) {
        gear[id] = n
      }
    }
  }
  return { heroes, gear }
}

// A former Unique is eligible again at Epic. Preserve historical copies of the promoted outfit.
function migratedOutfitUniques(profile, heroes, binder) {
  const unique = new Set((Array.isArray(profile.unique) ? profile.unique : []).filter(id => id !== 'eclipse-regalia'))
  if (profile.gearStock?.yobrokadi > 0 || binder?.gear?.yobrokadi > 0
    || heroes.some(row => row.draft?.parts?.clothing === 'yobrokadi')
    || (binder?.heroes ?? []).some(row => row.draft?.parts?.clothing === 'yobrokadi')
    || profile.lastPack?.loot?.includes('yobrokadi') || profile.lastHeroPack?.loot?.includes('yobrokadi')) {
    unique.add('yobrokadi')
  }
  return [...unique]
}

export function normalizeProfile(saved) {
  const base = saved ?? { packs: 0, gold: 0, unique: [], lastPack: null }
  const baseCondition = { ...freshCondition, ...(base.condition ?? {}) }
  const baseHeroes = Array.isArray(base.heroes)
    ? base.heroes
      .filter((row) => row?.hero && Boolean(fixedHero(row.hero.name)))
      .map((row) => ({ ...row, condition: { ...freshCondition, ...(row.condition ?? {}) } }))
    : []
  const binder = normalizeBinder(base.binder)
  const heroPackInventory = {}
  for (const [id, count] of Object.entries(base.heroPackInventory ?? {})) {
    if (releasedPack(id) && Number.isFinite(Number(count)) && Number(count) >= 0) heroPackInventory[id] = Number(count)
  }
  return {
    characterPacks: 0,
    ...base,
    packs: Number(base.packs ?? 0),
    personalChests: Math.max(0, Math.min(3, Math.floor(Number(base.personalChests ?? 0)) || 0)),
    starterChestClaimed: Boolean(base.starterChestClaimed),
    hideout: normalizeHideout(base.hideout),
    binder,
    activityLog: normalizeActivityLog(base.activityLog),
    browserCardsImported: true,
    starterCollectionInitialized: true,
    gold: roundGold(base.gold ?? 0),
    unique: migratedOutfitUniques(base, baseHeroes, binder),
    heroPackInventory,
    condition: baseCondition,
    heroes: baseHeroes,
    awakenedGear: sanitizeAwakenedGearList(base.awakenedGear),
    pendingUpgrade: base.pendingUpgrade && typeof base.pendingUpgrade === 'object' ? base.pendingUpgrade : null,
    active: baseHeroes.find((row) => row.hero.id === base.active)?.hero.id ?? baseHeroes[0]?.hero.id ?? null,
  }
}

function sanitizePendingUpgrade(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || typeof raw.targetId !== 'string') return null
  const completesAt = Number(raw.completesAt ?? 0)
  const ready = now >= completesAt
  return {
    id: String(raw.id ?? ''),
    targetId: raw.targetId,
    heroName: String(raw.heroName ?? ''),
    baseTier: Number(raw.baseTier ?? 0),
    prevLevel: Number(raw.prevLevel ?? 0),
    nextStep: Number(raw.nextStep ?? 1),
    baseChance: Number(raw.baseChance ?? raw.chance ?? 0),
    chance: Number(raw.chance ?? 0),
    cost: Number(raw.cost ?? 1),
    unlockedSlot: raw.unlockedSlot ?? null,
    unlockedSlotLabel: raw.unlockedSlotLabel ?? null,
    startedAt: Number(raw.startedAt ?? 0),
    completesAt,
    durationMs: Number(raw.durationMs ?? 0),
    ready,
    ...(ready ? { succeeded: Boolean(raw.succeeded), rolledStats: raw.rolledStats ?? null } : {}),
    sacrificeSnapshot: raw.sacrificeSnapshot ?? null,
  }
}

function addGear(stock, loot) {
  const next = { ...stock }
  for (const id of loot) next[id] = (next[id] ?? 0) + 1
  return next
}

// Players can queue for the next raid even while the last one shows rewards.
function reservedRaidHeroes(state, key) {
  const live = state.round.phase === 'REWARD' ? [] : state.round.slots
  return [...live, ...(state.waitlist ?? [])].filter(slot => slot.profile === key).map(slot => slot.draft?.hero?.id)
}

function selected(profile) {
  return profile.heroes.find((row) => row.hero.id === profile.active) ?? profile.heroes[0]
}

function replaceHeroes(profile, heroes) {
  const active = heroes.find((row) => row.hero.id === profile.active) ?? heroes[0]
  return { heroes, active: active?.hero.id ?? null, condition: active?.condition ?? { ...freshCondition } }
}

function transferableStarter(card) {
  if (!['starter', 'lilith'].includes(card.hero.id)) return card
  const hero = { ...card.hero, id: nextId() }
  return { ...card, hero, draft: { ...card.draft, hero } }
}

function ownedGearIdsForProfile(profile) {
  const owned = new Set()
  for (const [id, count] of Object.entries(profile?.gearStock ?? {})) {
    if (Number(count) > 0) owned.add(id)
  }
  for (const [id, count] of Object.entries(profile?.binder?.gear ?? {})) {
    if (Number(count) > 0) owned.add(id)
  }
  for (const entry of profile?.awakenedGear ?? []) {
    if (entry?.itemId) owned.add(entry.itemId)
  }
  for (const row of profile?.heroes ?? []) {
    if (row?.draft?.weapon) owned.add(row.draft.weapon)
    for (const partId of Object.values(row?.draft?.parts ?? {})) {
      if (partId) owned.add(partId)
    }
  }
  return owned
}

function applyMirellaDiscountToCard(card, mirellaDiscountPercent) {
  if (!mirellaDiscountPercent || mirellaDiscountPercent <= 0) return card
  const basePrice = card.originalPriceCents ?? card.priceCents
  const nextPrice = applyMirellaDiscountCents(card.priceCents, mirellaDiscountPercent, 25)
  const totalDiscount = basePrice > nextPrice ? Math.round((1 - nextPrice / basePrice) * 100) : (card.discount ?? 0)
  return {
    ...card,
    priceCents: nextPrice,
    originalPriceCents: basePrice,
    discount: totalDiscount,
    mirellaDiscountApplied: nextPrice < card.priceCents,
  }
}

function profileData(profile, rules, profileKey = '', now = Date.now(), globalQuest = null) {
  const row = selected(profile)
  const mirellaDiscountPercent = activeMirellaShopDiscount(row?.draft)
  const rawStock = shopStock(now, profile.shopPurchases, rules)
  const discountedStock = mirellaDiscountPercent > 0
    ? {
        ...rawStock,
        offers: rawStock.offers.map((offer) => {
          const nextPrice = applyMirellaDiscountCents(offer.priceCents, mirellaDiscountPercent, 50)
          return {
            ...offer,
            originalPriceCents: offer.priceCents,
            priceCents: nextPrice,
            mirellaDiscountPercent,
          }
        }),
      }
    : rawStock
  return {
    browserCardsImported: profile.browserCardsImported === true,
    gearStock: profile.gearStock ?? {},
    awakenedGear: sanitizeAwakenedGearList(profile.awakenedGear, rules),
    packs: profile.packs,
    personalChests: profile.personalChests ?? 0,
    starterChestClaimed: Boolean(profile.starterChestClaimed),
    hideout: normalizeHideout(profile.hideout),
    characterPacks: profile.characterPacks,
    heroPackInventory: profile.heroPackInventory,
    shopStock: discountedStock,
    mirellaDiscountPercent,
    merchantQuests: buildMirellaQuests(
      profileKey || 'guest',
      now,
      profile.merchantQuests,
      profile.gearStock ?? {},
      ownedGearIdsForProfile(profile),
      globalQuest,
      {
        heroes: profile.heroes ?? [],
        activeId: profile.active ?? null,
        lockedIds: new Set([
          ...(profile.pendingUpgrade?.targetId ? [profile.pendingUpgrade.targetId] : []),
        ]),
      },
    ),
    gold: roundGold(profile.gold ?? 0),
    active: profile.active,
    heroes: profile.heroes,
    ownDraft: row?.draft,
    ownCondition: row?.condition,
    slotHold: profile.slotHold ?? null,
    slotDouble: readDouble(profile.slotDouble),
    merchantGearBought: profile.merchantGearBought ?? {},
    binder: normalizeBinder(profile.binder),
    uniqueMaterial67: true,
    pendingUpgrade: sanitizePendingUpgrade(profile.pendingUpgrade, now),
    activityLog: normalizeActivityLog(profile.activityLog),
  }
}

function withCard(profile, draft, condition) {
  return {
    ...profile,
    condition,
    heroes: profile.heroes.map((row) => (row.hero.id === profile.active ? { ...row, draft, condition } : row)),
  }
}

/**
 * Rolls Treasure Chest drops on boss defeat using halving probability curves:
 * - Equipment packs: 1st = 100%, 2nd = 50% * mult, 3rd = 25% * mult, 4th = 12.5% * mult...
 * - Hero packs: 1st = 25% * mult, 2nd = 12.5% * mult, 3rd = 6.25% * mult...
 * Each dropped pack is assigned randomly among participating players (weighted by 1 + lootLuck/100).
 */
export function rollChestDrops(round, simEntries) {
  const boss = bosses[round.bossId] ?? bosses[defaultRaidBoss]
  if (!round.slots.length) return []

  const avgLootLuck =
    simEntries.reduce((sum, s) => sum + (s.stats.lootLuck ?? 0) + (s.buffLoot ?? 0), 0) / Math.max(1, simEntries.length)
  const luckMult = 1 + avgLootLuck / 100

  const pickRecipient = () => {
    const weights = simEntries.map((s) => 1 + ((s.stats.lootLuck ?? 0) + (s.buffLoot ?? 0)) / 100)
    const total = weights.reduce((a, b) => a + b, 0)
    let r = Math.random() * total
    const idx = weights.findIndex((w) => (r -= w) < 0)
    return simEntries[idx >= 0 ? idx : 0]
  }

  const drops = []
  let launchOffset = 750
  const rules = round.catalogRules ?? defaultCatalogRules
  const rewards = normalizeBossRewards(round.bossId, round.bossRewards)
  const smallPartyLootMult = simEntries.length <= 2 ? 0.5 : 1
  const seasonSet = Array.isArray(round.seasonPacks) ? new Set(round.seasonPacks) : null
  const packAllowedInSeason = (packId) => !seasonSet || seasonSet.has(packId)
  const equipmentAvailable = packAllowedInSeason(equipmentPack.id) && packHasCards(equipmentPack.id, rules)
  const heroPacks = rewardHeroPacks(rules).filter(
    pack => packAllowedInSeason(pack.id) && catalogPackRule(pack.id, rules).raidChance === undefined,
  )

  // 1. Equipment packs: guaranteed 1st (100% when equipDropMult > 0, halved for solo/duo), then halving (50%, 25%, 12.5%...)
  let equipChance = rewards.equipDropMult > 0 ? (catalogPackRule(equipmentPack.id, rules).raidChance ?? 1) : 0
  for (let i = 0; equipmentAvailable && equipChance > 0 && i < 6; i++) {
    const effective = (i === 0 ? Math.min(1, equipChance) : Math.min(0.95, equipChance * rewards.equipDropMult * luckMult)) * smallPartyLootMult
    if (Math.random() <= effective) {
      const winner = pickRecipient()
      drops.push({
        id: nextId(),
        kind: 'equipment',
        packId: equipmentPack.id,
        slotId: winner.slot.id,
        profile: winner.slot.profile,
        recipientName: winner.slot.draft.player || winner.hero.name || 'Sankari',
        launchAtMs: launchOffset,
        landAtMs: launchOffset + 850,
      })
      launchOffset += 460
      equipChance *= 0.5
    } else {
      break
    }
  }

  // 2. Hero packs: starts at 25%, then halving (12.5%, 6.25%...), halved for solo/duo (1-2 players)
  let heroChance = rewards.heroDropMult > 0 ? 0.25 : 0
  for (let i = 0; heroPacks.length && heroChance > 0 && i < 3; i++) {
    const effective = Math.min(0.85, heroChance * rewards.heroDropMult * luckMult) * smallPartyLootMult
    if (Math.random() <= effective) {
      const winner = pickRecipient()
      // Theme selection is finalized with the raid outcome, before its reveal.
      const pack = pickRewardHeroPack(heroPacks, rules)
      drops.push({
        id: nextId(),
        kind: 'hero',
        packId: pack.id,
        slotId: winner.slot.id,
        profile: winner.slot.profile,
        recipientName: winner.slot.draft.player || winner.hero.name || 'Sankari',
        launchAtMs: launchOffset,
        landAtMs: launchOffset + 900,
      })
      launchOffset += 520
      heroChance *= 0.5
    } else {
      break
    }
  }

  for (const pack of [...boosterPacks, ...activeHeroPacks]) {
    if (pack.id === equipmentPack.id) continue
    if (!packAllowedInSeason(pack.id)) continue
    const explicitChance = catalogPackRule(pack.id, rules).raidChance
    const isSeasonShopBooster = seasonSet && boosterPacks.some(b => b.id === pack.id) && seasonSet.has(pack.id)
    const rawChance = explicitChance ?? (isSeasonShopBooster && rewards.equipDropMult > 0 ? Math.min(0.6, 0.22 * rewards.equipDropMult * luckMult) : 0)
    const chance = rawChance * smallPartyLootMult
    if (!chance || !packHasCards(pack.id, rules) || Math.random() > chance) continue
    const winner = pickRecipient()
    drops.push({
      id: nextId(), kind: 'hero', packId: pack.id, slotId: winner.slot.id, profile: winner.slot.profile,
      recipientName: winner.slot.draft.player || winner.hero.name || 'Sankari',
      launchAtMs: launchOffset, landAtMs: launchOffset + 900,
    })
    launchOffset += 520
  }

  const weatherDrops = (round.weather === 'rain' || round.weather === 'sandstorm' || round.weather === 'sunlight')
    ? addRainLoot(drops, Math.random, round.weather, round.weatherRules)
    : drops
  return addPartyLoot(weatherDrops, partyAuras(round.slots).lootQuantity)
}

function distributeRaidGold(report, goldPotCents, won) {
  const topBonuses = [.07, .05, .03]
  const bonuses = report.map((_, index) => won ? topBonuses[index] ?? 0 : 0)
  const totalBonus = bonuses.reduce((sum, bonus) => sum + bonus, 0)
  const equalShare = won ? Math.max(0, 1 - totalBonus) / Math.max(1, report.length) : 0
  let cumulativeShare = 0
  let awardedCents = 0
  report.forEach((entry, index) => {
    const bonus = bonuses[index]
    cumulativeShare += equalShare + bonus
    const throughThisPlayer = Math.round(goldPotCents * cumulativeShare)
    entry.goldWon = (throughThisPlayer - awardedCents) / 100
    entry.goldBonusPct = Math.round(bonus * 100)
    awardedCents = throughThisPlayer
  })
}


/**
 * Onnenpotti surprise raid: every seated hero strikes the slot machine once,
 * then one server-rolled spin decides a shared prize for every participant.
 * Cards take no damage and spend no durability.
 */
export function resolveJackpotRound(round, random = Math.random) {
  const rules = round.catalogRules ?? defaultCatalogRules
  const odds = jackpotOddsFor(round.jackpotOdds)
  const rewards = jackpotRewardsFor(round.jackpotRewards)
  const seasonSet = Array.isArray(round.seasonPacks) ? new Set(round.seasonPacks) : null
  const heroPacks = rewardHeroPacks(rules).filter(pack => !seasonSet || seasonSet.has(pack.id))
  const weaponPool = eligibleGear(weaponCards, rules).filter(({ id }) => rarity(id) !== 'unique')
  const equipmentPool = eligibleGear(collection, rules).filter(({ id }) => rarity(id) !== 'unique')
  const hasGear = weaponPool.length > 0 && equipmentPool.length > 0
  const drawGear = (pool) => {
    const index = weightedIndex(pool.map(({ id }) => cardDrawWeight(id, rewards.rarityBonus, rules)), random)
    return pool[index >= 0 ? index : 0].id
  }
  // Preview only: force one prize for every turn, or cycle through all of them.
  const forcedRoll = (turn) => {
    const force = round.jackpotForce
    if (force === 'mixed') return jackpotForcedRolls[jackpotMixedPreview[turn % jackpotMixedPreview.length]]
    return typeof force === 'string' ? jackpotForcedRolls[force] : undefined
  }

  // Every seated hero takes a turn: strike the machine, pull the lever and win (or lose) alone.
  const timeline = []
  const seated = round.slots.filter(slot => slot.startHp > 0 && !slot.condition?.fallen)
  const participants = new Set(seated.map(slot => slot.id))
  const hits = new Map()
  /** @type {Map<string, { prize: string, symbols: string[], goldEach: number }>} */
  const spins = new Map()
  let coinRainGold = 0
  let cursor = jackpotTiming.firstTurnMs
  let lastResultAt = cursor
  seated.forEach((slot, turn) => {
    const stats = cardStats(slot.draft, rules)
    const critical = random() * 100 < Math.min(95, stats.critical ?? 0)
    const base = Math.max(2, Math.round(stats.attack ?? 2))
    const damage = critical ? Math.round(base * 1.5) : base
    hits.set(slot.id, damage)
    const name = slot.draft.player || slot.draft.hero?.name || 'Sankari'
    timeline.push({
      id: nextId(), atMs: cursor, kind: 'attack', slotId: slot.id, weapon: slot.draft.weapon,
      damage, critical, ultGain: 0, ultAfter: slot.startUlt, slotHp: slot.startHp, bossHp: round.bossMaxHp,
      ticker: critical ? `💥 ${name} läimäisi Onnenpottia KRIITTISESTI!` : `🎰 ${name} läimäisi Onnenpottia!`,
    })
    const forcedValue = forcedRoll(turn)
    const spin = resolveJackpotSpin(forcedValue ?? Math.floor(random() * 100), heroPacks.length > 0, hasGear,
      forcedValue === undefined ? odds : undefined)
    spins.set(slot.id, spin)
    if (spin.prize === 'coinRain') coinRainGold += spin.goldEach
    const spinAt = cursor + jackpotTiming.leverAfterHitMs
    timeline.push({
      id: nextId(), atMs: spinAt, kind: 'jackpot_spin', slotId: slot.id, jackpotSymbols: spin.symbols, jackpotPrize: spin.prize,
      jackpotGold: spin.goldEach, bossHp: round.bossMaxHp, ticker: `🎰 ${name} vetää vivusta!`,
    })
    lastResultAt = spinAt + jackpotResultAfterSpinMs(spin.symbols)
    timeline.push({
      id: nextId(), atMs: lastResultAt, kind: 'jackpot_result', slotId: slot.id, jackpotSymbols: spin.symbols, jackpotPrize: spin.prize,
      jackpotGold: spin.goldEach, bossHp: round.bossMaxHp, ticker: `${name}: ${jackpotResultText(spin.prize, spin.goldEach, rewards)}`,
    })
    cursor = lastResultAt + jackpotTiming.holdAfterResultMs
  })

  const chestDrops = []
  const outcomes = {}
  const combatReport = []
  let launch = 300
  let anyWin = coinRainGold > 0
  for (const slot of round.slots) {
    const participant = participants.has(slot.id)
    const spin = spins.get(slot.id)
    const recipientName = slot.draft.player || slot.draft.hero?.name || 'Sankari'
    const heroPackIds = []
    const gearWon = []
    if (spin?.prize === 'hero') {
      for (let i = 0; i < rewards.heroPacks; i++) {
        const pack = pickRewardHeroPack(heroPacks, rules, random)
        heroPackIds.push(pack.id)
        chestDrops.push({ id: nextId(), kind: 'hero', packId: pack.id, slotId: slot.id, profile: slot.profile, recipientName,
          launchAtMs: launch, landAtMs: launch + 900 })
        launch += 260
      }
    } else if (spin?.prize === 'gear') {
      for (const [pool, packId, count] of [[weaponPool, weaponPack.id, rewards.weapons], [equipmentPool, equipmentPack.id, rewards.equipment]]) {
        for (let i = 0; i < count; i++) {
          const cardId = drawGear(pool)
          gearWon.push(cardId)
          chestDrops.push({ id: nextId(), kind: 'equipment', packId, cardId,
            cardName: allConsumables.find(item => item.id === cardId)?.label, slotId: slot.id, profile: slot.profile, recipientName,
            launchAtMs: launch, landAtMs: launch + 850 })
          launch += 200
        }
      }
    }
    const personalGold = spin?.prize === 'gold' ? spin.goldEach : 0
    const goldWon = participant ? Math.round((personalGold + coinRainGold) * 100) / 100 : 0
    if (spin && spin.prize !== 'loss') anyWin = true
    outcomes[slot.id] = {
      hp: slot.startHp, ult: slot.startUlt, equipPacksWon: 0, heroPacksWon: heroPackIds.length, heroPackIds,
      gearWon, goldWon, spendsDurability: false,
    }
    const stats = cardStats(slot.draft, rules)
    combatReport.push({
      slotId: slot.id, profile: slot.profile, name: recipientName, heroName: slot.draft.hero?.name || 'Nyx', role: stats.role,
      directDamage: hits.get(slot.id) ?? 0, buffDamageGiven: 0, healingDone: 0, shieldBlocked: 0, doubleAttacks: 0,
      equipPacksWon: 0, heroPacksWon: heroPackIds.length, gearWon, goldWon, goldBonusPct: 0, survived: true,
      ...(spin ? { jackpotPrize: spin.prize } : {}),
    })
  }
  combatReport.sort((a, b) => b.directDamage - a.directDamage)
  const finaleAt = lastResultAt + jackpotTiming.finaleAfterLastResultMs
  timeline.push({
    id: nextId(), atMs: finaleAt, kind: anyWin ? 'boss_down' : 'jackpot_miss', bossHp: anyWin ? 0 : round.bossMaxHp,
    jackpotPrize: anyWin ? undefined : 'loss', ticker: anyWin ? jackpotFinaleText.win : jackpotFinaleText.loss,
  })
  const maxCards = Math.max(rewards.heroPacks, rewards.weapons + rewards.equipment)
  const durationMs = Math.max(finaleAt + (anyWin ? jackpotTiming.winHoldMs : jackpotTiming.lossHoldMs),
    lastResultAt + 250 + (maxCards - 1) * 260 + jackpotTiming.prizeFlightMs)
  return { timeline, durationMs, winner: anyWin ? 'party' : 'boss', bossHp: anyWin ? 0 : round.bossMaxHp, outcomes, chestDrops, combatReport }
}

export function resolveBattle(round, rollD6 = () => Math.floor(Math.random() * 6) + 1) {
  if (round.bossId === 'jackpot') return resolveJackpotRound(round)
  const boss = bosses[round.bossId] ?? bosses[defaultRaidBoss]
  const balance = normalizeBossBalance(round.bossBalance)
  const smallPartyDmg = round.slots.length === 1 ? 0.58 : round.slots.length === 2 ? 0.74 : 1
  const incomingDamage = amount => bossDamage(Math.max(1, Math.round(amount * balance.damageMultiplier * smallPartyDmg)), round.weather, round.weatherRules)
  const damageAgainstBoss = amount => Math.max(1, Math.round(amount / balance.durabilityMultiplier))
  const timeline = []
  const auras = partyAuras(round.slots)
  const sim = round.slots.map((slot) => {
    const stats = cardStats(slot.draft, round.catalogRules ?? defaultCatalogRules)
    const hero = slot.draft.hero ?? starterHero
    const unit = raidUnit43(hero)
    const canUlt = !unit && hasUltimateForTier(hero.tier)
    return {
      slot,
      stats,
      hero,
      unit,
      unitEvent: unit ? { katkoUnit: unit.id, unitSkill: unit.skill } : undefined,
      unitUses: 0,
      canUlt,
      hp: slot.startHp,
      maxHp: slot.maxHp,
      shieldHp: stats.startShield ?? 0,
      shieldProviderId: (stats.startShield ?? 0) > 0 ? slot.id : null,
      ult: canUlt ? slot.startUlt : 0,
      hits: slot.condition.spent ?? 0,
      frozen: false,
      stunned: false,
      stunTurns: 0,
      paperwork: false,
      webbedTurns: 0,
      burningTurns: 0,
      poisonTurns: 0,
      blindTurns: 0,
      /** Mimic reel storm: each of these turns has a 50 % chance to be lost. */
      reelBlindTurns: 0,
      tauntActive: false,
      tauntCd: 0,
      buffAtk: 0,
      buffShield: auras.shield,
      buffCrit: 0,
      buffLoot: 0,
      /** @type {{ providerId: string, atk: number, crit: number }[]} */
      atkBuffSources: [],
      report: {
        slotId: slot.id,
        profile: slot.profile,
        name: slot.draft.player || slot.draft.hero?.name || 'Sankari',
        heroName: slot.draft.hero?.name || 'Nyx',
        role: stats.role,
        ...(unit ? { katkoUnit: unit.id, unitSkill: unit.skill } : {}),
        directDamage: 0,
        buffDamageGiven: 0,
        healingDone: 0,
        shieldBlocked: 0,
        doubleAttacks: 0,
        equipPacksWon: 0,
        heroPacksWon: 0,
        survived: true,
      },
    }
  })

  const byId = new Map(sim.map((s) => [s.slot.id, s]))
  const labelOf = (a) => a.slot.draft.player || a.hero.name || 'Sankari'
  const addUlt = (t, amt) => {
    if (!t.canUlt) return 0
    const before = t.ult
    t.ult = Math.min(ultMax, t.ult + amt)
    return t.ult - before
  }

  const elementMod = (element) => {
    if (boss.resistances.includes(element)) return { mult: 0.6, resisted: true, weakHit: false }
    if (boss.weaknesses.includes(element)) return { mult: 1.3, resisted: false, weakHit: true }
    return { mult: 1.0, resisted: false, weakHit: false }
  }

  const pickTankOr = (living, fallback) => {
    // Only Tanks with active 1-turn Kilpi-isku aggro pull the boss! (Aggro is consumed after 1 boss turn)
    const taunting = living
      .filter((s) => s.stats.role === 'Tankki' && s.tauntActive)
      .sort((a, b) => b.hp + b.shieldHp - (a.hp + a.shieldHp))
    if (taunting.length) {
      taunting[0].tauntActive = false
      return { target: taunting[0], taunted: true }
    }
    return { target: fallback, taunted: false }
  }

  const BOSS_CRIT_CHANCE = 0.14
  const BOSS_CRIT_MULTIPLIER = 1.45

  const applyDamageToHero = (target, rawDmg) => {
    // Dodge / Evade roll (unavailable while frozen or stunned)
    const canDodge = !target.frozen && !target.stunned && (target.stats.dodge ?? 0) > 0
    if (canDodge && Math.random() * 100 < target.stats.dodge) {
      return { dmg: 0, blocked: 0, guarded: false, dodged: true, critical: false }
    }
    const effShield = target.stats.shield + target.buffShield
    let dmg = Math.max(2, Math.round(rawDmg * boss.difficulty - effShield * 0.72))
    const critical = Math.random() < BOSS_CRIT_CHANCE
    if (critical) dmg = Math.max(3, Math.round(dmg * BOSS_CRIT_MULTIPLIER))
    const guarded = target.stats.role === 'Tankki'
    if (guarded) dmg = Math.max(2, Math.round(dmg * 0.55))
    dmg = incomingDamage(dmg)
    // Blue Absorb Shield blocks damage BEFORE HP is lost!
    let blocked = 0
    if (target.shieldHp > 0) {
      blocked = Math.min(target.shieldHp, dmg)
      target.shieldHp -= blocked
      dmg -= blocked
      const provider = (target.shieldProviderId && byId.get(target.shieldProviderId)) || target
      provider.report.shieldBlocked += blocked
    }
    target.hp = Math.max(0, target.hp - dmg)
    return { dmg, blocked, guarded, dodged: false, critical }
  }

  const attributeBuffDamage = (actor, baseRaw, actualDmg) => {
    const extra = Math.max(0, actualDmg - damageAgainstBoss(baseRaw))
    if (extra <= 0 || !actor.atkBuffSources.length) {
      actor.report.directDamage += actualDmg
      return
    }
    // Split buff-contributed damage proportionally among all support buff providers!
    const totalWeight = actor.atkBuffSources.reduce((s, b) => s + b.atk + b.crit * 0.35, 0)
    if (totalWeight <= 0) {
      actor.report.directDamage += actualDmg
      return
    }
    let credited = 0
    for (const src of actor.atkBuffSources) {
      const share = Math.round((extra * (src.atk + src.crit * 0.35)) / totalWeight)
      const provider = byId.get(src.providerId)
      if (provider && share > 0) {
        provider.report.buffDamageGiven += share
        credited += share
      }
    }
    actor.report.directDamage += Math.max(0, actualDmg - credited)
  }

  let bossHp = round.bossMaxHp
  let kalmaShieldHp = 0
  let skullTargets = []
  let partyEmpWeakenedNext = false
  let partyEmpWeakenedNow = false
  let partyFearRoundsLeft = 0
  let partyFearWeakenedNow = false
  let partyCritReducedRoundsLeft = 0
  let partyCritReducedNow = false
  let bloodLinkPair = null // { ids: [string, string], roundsLeft: number }
  const isMimic = round.bossId === 'mimic'
  // Mimic: disguised as Onnenpotti until the reveal; stolen buffs raise its damage.
  let mimicDisguised = isMimic
  let mimicPower = 1
  const mimicFloorHp = Math.ceil(round.bossMaxHp * MIMIC_DISGUISE_HP_FLOOR)

  function damageBoss(raw, atMs) {
    const damage = damageAgainstBoss(raw)
    const blocked = Math.min(kalmaShieldHp, damage)
    if (blocked > 0) {
      kalmaShieldHp -= blocked
      timeline.push({id: nextId(), atMs, kind: 'kalma_block', damage: blocked, kalmaShieldHp, bossHp})
    }
    const hpLost = Math.min(mimicDisguised ? Math.max(0, bossHp - mimicFloorHp) : bossHp, damage - blocked)
    bossHp -= hpLost
    return hpLost
  }

  function orbitStrike(atMs) {
    if (!skullTargets.length || bossHp <= 0) return
    const living = sim.filter(hero => hero.hp > 0)
    skullTargets = remainingSkulls(skullTargets, living)
    const targetIds = skullTargets.map(hero => hero.slot.id)
    for (const target of skullTargets) {
      const damage = Math.min(target.hp, incomingDamage(5))
      target.hp -= damage
      addUlt(target, ultGainDamaged)
      timeline.push({id: nextId(), atMs, kind: 'kalma_skull_hit', targetId: target.slot.id,
        kalmaSkullTargets: targetIds, damage, slotHp: target.hp, ultAfter: target.ult, bossHp})
      if (target.hp === 0) timeline.push({id: nextId(), atMs: atMs + 160,
        kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp})
    }
  }

  let cursor = 2680 + sim.length * 190
  let bossTurnCount = 0
  // Isolated practice buttons run exactly one real boss turn, with no initiative or rewards.
  if (round.bossId === 'kela' && kelaRotation.includes(round.kelaRehearsal)) {
    cursor = 0
    bossTurnCount = kelaRotation.indexOf(round.kelaRehearsal)
    takeBossTurn(true)
    timeline.sort((a, b) => a.atMs - b.atMs)
    return { timeline, durationMs: cursor, winner: null, bossHp, outcomes: {}, chestDrops: [], combatReport: [] }
  }
  const rolled = rollD6()
  // The Mimic always loses the initiative: its disguise needs the party to strike first.
  const roll = isMimic ? 4 + ((Math.max(1, rolled) - 1) % 3) : rolled
  const startingSide = roll <= 3 ? 'boss' : 'party'
  timeline.push({
    id: nextId(), atMs: 0, kind: 'initiative', roll, startingSide,
    ticker: `🎲 ${roll}/6 · ${startingSide === 'boss' ? round.bossName + ' aloittaa' : 'Pelaajat aloittavat'}`,
  })

  for (let i = 0; i < sim.length; i++) {
    timeline.push({
      id: nextId(),
      atMs: 2200 + i * 190,
      kind: 'reveal',
      slotId: sim[i].slot.id,
      slotHp: sim[i].hp,
      shieldAfter: sim[i].shieldHp,
      ultAfter: sim[i].ult,
      bossHp,
    })
  }

  // Fight to the finish until either the boss or every hero falls (high safety cap prevents infinite stalemates).
  const maxRounds = 40
  let winner = null

  function takeBossTurn(isExtraTurn = false) {
    const living = sim.filter((s) => s.hp > 0)
    if (living.length) {
      bossTurnCount += 1
      const fallbackTarget = living[(bossTurnCount - 1) % living.length]
      const pattern = bossTurnCount % 3
      // Gentle damage bump across 1..12 players (0.88x -> 1.12x) so 12p is tougher without one-shotting!
      const sizeScale = 0.88 + ((Math.min(MAX_RAID_SLOTS, Math.max(1, sim.length)) - 1) / (MAX_RAID_SLOTS - 1)) * 0.24

      if (isMimic) {
        const move = mimicRotation[(bossTurnCount - 1) % mimicRotation.length]
        const skill = mimicCombat[move]
        const anchor = pickTankOr(living, living[bossTurnCount % living.length]).target
        const targets = move === 'reel_storm' ? [...living] : pickMimicTargets(living, round.slots, skill.maxTargets ?? 1, anchor)
        const targetIds = targets.map(hero => hero.slot.id)
        const targetNames = targets.map(labelOf).join(', ')
        timeline.push({
          id: nextId(), atMs: cursor, kind: 'mimic_move', mimicMove: move, targetId: targetIds[0], mimicTargets: targetIds,
          mimicPower, bossHp,
          ticker: move === 'tongue_lash'
            ? `👅 Mimic: ${skill.label} → ${targetNames}!`
            : move === 'chomp'
              ? `🦷 Mimic: ${skill.label} → ${targetNames}!`
              : move === 'coin_spit'
                ? `🪙 Mimic: ${skill.label} → ${targetNames}!`
                : `🎰 Mimic: ${skill.label} — kaikki pelaajat (Sokeus ${skill.blindRounds}k · 50 % menettää vuoron)!`,
        })
        const impactAt = cursor + skill.impactMs
        targets.forEach((hero, i) => {
          if (hero.hp <= 0) return
          const at = impactAt + (move === 'coin_spit' ? i * 160 : 0)
          const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale * mimicPower)
          if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
          const alive = !dodged && hero.hp > 0
          const stunned = move === 'tongue_lash' && alive
          if (stunned) {
            hero.stunTurns = Math.max(hero.stunTurns, skill.stunRounds)
            hero.stunned = true
          }
          const poisoned = move === 'chomp' && alive
          if (poisoned) hero.poisonTurns = Math.max(hero.poisonTurns, skill.poisonRounds)
          const blinded = move === 'reel_storm' && alive
          if (blinded) hero.reelBlindTurns = Math.max(hero.reelBlindTurns, skill.blindRounds)
          timeline.push({
            id: nextId(), atMs: at, kind: 'mimic_hit', mimicMove: move, targetId: hero.slot.id, damage: dmg,
            critical: critical || undefined, shieldBlocked: blocked, shieldAfter: hero.shieldHp, slotHp: hero.hp, ultAfter: hero.ult,
            guarded, dodged, stunned: stunned || undefined, stunTurns: stunned ? skill.stunRounds : undefined,
            poisoned: poisoned || undefined, blinded: blinded || undefined, bossHp,
          })
          if (hero.hp === 0) timeline.push({ id: nextId(), atMs: at + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
        })
        cursor += skill.durationMs
      } else if (round.bossId === 'kela') {
        const move = kelaRotation[(bossTurnCount - 1) % kelaRotation.length]
        const skill = kelaCombat[move]
        const targets = move === 'hakemusrumba' ? living : [pickTankOr(living, fallbackTarget).target]
        const ids = targets.map(hero => hero.slot.id)
        const impactAt = cursor + skill.impactMs
        timeline.push({
          id: nextId(), atMs: cursor, kind: 'kela_move', kelaMove: move, kelaTargets: ids, targetId: ids[0], bossHp,
          ticker: move === 'hakemusrumba' ? 'Työttömyyshakemukset · seuraavan vuoron vahinko −30 %'
            : `KELA: ${skill.label} → ${labelOf(targets[0])}`,
        })
        for (const hero of targets) {
          const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale)
          if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
          const paperwork = move === 'hakemusrumba' && !dodged && hero.hp > 0
          if (paperwork) hero.paperwork = true
          timeline.push({
            id: nextId(), atMs: impactAt, kind: 'kela_hit', kelaMove: move, targetId: hero.slot.id,
            damage: dmg, critical, shieldBlocked: blocked, shieldAfter: hero.shieldHp, slotHp: hero.hp,
            ultAfter: hero.ult, guarded, dodged, paperwork, bossHp,
          })
          if (hero.hp === 0) timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
        }
        cursor += skill.durationMs
      } else if (round.bossId === 'kitt') {
        const move = ['ram_charge', 'drone_smoke', 'emp_pulse', 'donut_sweep'][(bossTurnCount - 1) % 4]
        const skill = kittCombat[move]
        const anchor = pickTankOr(living, living[bossTurnCount % living.length]).target
        const targets =
          move === 'ram_charge'
            ? pickAdjacentLivingPair(living, anchor)
            : move === 'drone_smoke'
              ? pickSmokeTargets(living, anchor, skill.targets)
              : move === 'emp_pulse' || move === 'donut_sweep'
                ? [...living]
                : anchor
                  ? [anchor]
                  : []
        if (move === 'emp_pulse') partyEmpWeakenedNext = true
        const targetIds = targets.map(hero => hero.slot.id)
        const targetNames = targets.map(labelOf).join(' & ')
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'kitt_move',
          kittMove: move,
          targetId: targetIds[0],
          kittTargets: targetIds,
          bossHp,
          ticker: move === 'emp_pulse'
            ? `⚡ K.I.T.T.: ${skill.label} — -15% vahinko seuraavalla kierroksella!`
            : move === 'donut_sweep'
              ? `🔥 K.I.T.T.: ${skill.label} — aluevahinko kaikille!`
              : move === 'drone_smoke'
                ? `💨 K.I.T.T.: ${skill.label} sokeutti: ${targetNames} (-30% osumat)!`
                : `🚗 K.I.T.T.: ${skill.label} → ${targetNames}`,
        })
        const impactAt = cursor + skill.impactMs
        for (const hero of targets) {
          const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale)
          if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
          let stunned = false
          let knockdown = false
          let blinded = false
          let empWeakened = false
          let burning = false
          if (!dodged && hero.hp > 0) {
            if (move === 'ram_charge' && !guarded) {
              hero.stunned = true
              stunned = true
              knockdown = true
            } else if (move === 'drone_smoke') {
              hero.blindTurns = Math.max(hero.blindTurns, 1)
              blinded = true
            } else if (move === 'emp_pulse') {
              empWeakened = true
            } else if (move === 'donut_sweep' || move === 'turbo_boost') {
              hero.burningTurns = Math.max(hero.burningTurns, 2)
              burning = true
            }
          }
          timeline.push({
            id: nextId(),
            atMs: impactAt,
            kind: 'kitt_hit',
            kittMove: move,
            targetId: hero.slot.id,
            damage: dmg,
            critical: critical || undefined,
            shieldBlocked: blocked,
            shieldAfter: hero.shieldHp,
            slotHp: hero.hp,
            ultAfter: hero.ult,
            guarded,
            dodged,
            stunned,
            knockdown,
            blinded,
            empWeakened,
            burning,
            bossHp,
          })
          if (hero.hp === 0) {
            timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
          }
        }
        cursor += skill.durationMs
      } else if (round.bossId === 'sandworm') {
        // Rotate signature Shai-Hulud moves:
        // 1) burrow_quake (mouth straight up -> retracts into hole -> 3x AoE earthquakes)
        // 2) sky_dive     (stretches tall & crashes forward under own weight onto up to 4 heroes)
        // 3) rock_spit    (spits 3 jagged boulders out of circular maw at 1 target hero)
        const move = ['burrow_quake', 'sky_dive', 'rock_spit'][(bossTurnCount - 1) % 3]
        const skill = sandwormCombat[move]
        const anchor = pickTankOr(living, living[bossTurnCount % living.length]).target
        const targets = move === 'burrow_quake'
          ? [...living]
          : move === 'sky_dive'
            ? pickSandwormCluster(living, round.slots, skill.maxTargets ?? 4, anchor)
            : anchor ? [anchor] : []
        const targetIds = targets.map(hero => hero.slot.id)
        const targetNames = targets.map(labelOf).join(' & ')
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'sandworm_move',
          sandwormMove: move,
          targetId: targetIds[0],
          sandwormTargets: targetIds,
          bossHp,
          ticker: move === 'burrow_quake'
            ? `🌋 Hiekkamato kaivautuu maan alle: ${skill.label}!`
            : move === 'sky_dive'
              ? `☄ Hiekkamato kohoaa ja rysähtää kohti: ${targetNames}!`
              : `🪨 Hiekkamato: ${skill.label} → ${targetNames}`,
        })
        const impactOffsets = skill.impactTimesMs ?? [skill.impactMs]
        for (const offsetMs of impactOffsets) {
          const impactAt = cursor + offsetMs
          for (const hero of targets) {
            if (hero.hp <= 0) continue
            const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale)
            if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
            const knockdown = !dodged && hero.hp > 0 && move === 'sky_dive'
            timeline.push({
              id: nextId(),
              atMs: impactAt,
              kind: 'sandworm_hit',
              sandwormMove: move,
              targetId: hero.slot.id,
              damage: dmg,
              critical: critical || undefined,
              shieldBlocked: blocked,
              shieldAfter: hero.shieldHp,
              slotHp: hero.hp,
              ultAfter: hero.ult,
              guarded,
              dodged,
              knockdown,
              bossHp,
            })
            if (hero.hp === 0) {
              timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
            }
          }
        }
        cursor += skill.durationMs
      } else if (round.bossId === 'gunslinger') {
        // Rotate Billy the Kid signature skills:
        // 1) quick_draw   (whips revolver from hip holster & rapidly shoots up to 3 players)
        // 2) twin_stun    (fires BOTH revolvers simultaneously at 2 players -> DMG + 2-round STUN!)
        // 3) stare_down   (high-noon dread stare -> Fear debuff: players deal -30% DMG for next 5 rounds!)
        // 4) dual_barrage (Ultimate: draws BOTH revolvers & shoots ALL living players!)
        const move = ['quick_draw', 'twin_stun', 'stare_down', 'dual_barrage'][(bossTurnCount - 1) % 4]
        const skill = gunslingerCombat[move]
        const anchor = pickTankOr(living, living[bossTurnCount % living.length]).target
        const targets = move === 'quick_draw' || move === 'twin_stun'
          ? pickQuickDrawTargets(living, round.slots, skill.maxTargets ?? 2, anchor)
          : [...living]
        const targetIds = targets.map(hero => hero.slot.id)
        const targetNames = targets.map(labelOf).join(', ')
        if (move === 'stare_down') {
          partyFearRoundsLeft = Math.max(partyFearRoundsLeft, skill.fearRounds ?? 5)
        }
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'gunslinger_move',
          gunslingerMove: move,
          targetId: targetIds[0],
          gunslingerTargets: targetIds,
          bossHp,
          ticker: move === 'quick_draw'
            ? `🔫 Billy the Kid: ${skill.label} → ${targetNames}!`
            : move === 'twin_stun'
              ? `⚡ Billy the Kid: ${skill.label} → ${targetNames} (Stun 2 kierrosta)!`
              : move === 'stare_down'
                ? `👁 Billy the Kid: ${skill.label} — Pelko (-30% DMG · 5 kierrosta)!`
                : `🔥 Billy the Kid: ${skill.label} — ampuu KAIKKIA pelaajia!`,
        })
        if (move === 'quick_draw') {
          const offsets = skill.impactTimesMs
          for (let shotIdx = 0; shotIdx < offsets.length; shotIdx++) {
            const hero = targets[shotIdx % targets.length]
            if (!hero || hero.hp <= 0) continue
            const impactAt = cursor + offsets[shotIdx]
            const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale)
            if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
            timeline.push({
              id: nextId(),
              atMs: impactAt,
              kind: 'gunslinger_hit',
              gunslingerMove: move,
              targetId: hero.slot.id,
              damage: dmg,
              critical: critical || undefined,
              shieldBlocked: blocked,
              shieldAfter: hero.shieldHp,
              slotHp: hero.hp,
              ultAfter: hero.ult,
              guarded,
              dodged,
              bossHp,
            })
            if (hero.hp === 0) {
              timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
            }
          }
        } else {
          const impactAt = cursor + skill.impactMs
          for (const hero of targets) {
            if (hero.hp <= 0) continue
            const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale)
            if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
            const feared = move === 'stare_down'
            const stunned = move === 'twin_stun' && !dodged && hero.hp > 0
            if (stunned) {
              hero.stunTurns = Math.max(hero.stunTurns, skill.stunRounds ?? 2)
              hero.stunned = true
            }
            const knockdown = move === 'dual_barrage' && !dodged && !guarded && hero.hp > 0
            timeline.push({
              id: nextId(),
              atMs: impactAt,
              kind: 'gunslinger_hit',
              gunslingerMove: move,
              targetId: hero.slot.id,
              damage: dmg,
              critical: critical || undefined,
              shieldBlocked: blocked,
              shieldAfter: hero.shieldHp,
              slotHp: hero.hp,
              ultAfter: hero.ult,
              guarded,
              dodged,
              stunned: stunned || undefined,
              stunTurns: stunned ? (skill.stunRounds ?? 2) : undefined,
              feared: feared || undefined,
              knockdown: knockdown || undefined,
              bossHp,
            })
            if (hero.hp === 0) {
              timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
            }
          }
        }
        cursor += skill.durationMs
      } else if (round.bossId === 'lilith') {
        // Rotate Lilith (Diablo 4 Crimson Cathedral) 5 signature skills:
        // 1) blood_petals   (raining crimson petals from above -> 3 targets + burn)
        // 2) crimson_chains (links 2 players together: damage + shared damage link for 2 rounds!)
        // 3) blood_tornado  (flaps wings high -> blood tornadoes from ground: AoE DMG + Fear + Blind/Miss, NO stun!)
        // 4) blood_blight   (leaves blood puddle on floor -> Crit chance -50% debuff for 2 rounds!)
        // 5) claw_slash     (2-hit melee slash: Left hand -> Right hand on 1 target!)
        const move = ['blood_petals', 'crimson_chains', 'blood_tornado', 'blood_blight', 'claw_slash'][(bossTurnCount - 1) % 5]
        const skill = lilithCombat[move]
        const anchor = pickTankOr(living, living[bossTurnCount % living.length]).target
        const targets = move === 'crimson_chains' || move === 'claw_slash'
          ? pickLilithTargets(living, round.slots, skill.maxTargets ?? 2, anchor)
          : [...living]
        const targetIds = targets.map(hero => hero.slot.id)
        const targetNames = targets.map(labelOf).join(', ')
        if (move === 'blood_tornado') {
          partyFearRoundsLeft = Math.max(partyFearRoundsLeft, skill.fearRounds ?? 2)
        }
        if (move === 'blood_blight') {
          partyCritReducedRoundsLeft = Math.max(partyCritReducedRoundsLeft, skill.critPenaltyRounds ?? 2)
        }
        if (move === 'crimson_chains' && targets.length >= 2) {
          bloodLinkPair = { ids: [targets[0].slot.id, targets[1].slot.id], roundsLeft: skill.linkRounds ?? 2 }
        }
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'lilith_move',
          lilithMove: move,
          targetId: targetIds[0],
          lilithTargets: targetIds,
          bossHp,
          ticker: move === 'blood_petals'
            ? `🥀 Lilith: ${skill.label} → ${targetNames}!`
            : move === 'crimson_chains'
              ? `⛓ Lilith: ${skill.label} → ${targetNames} (Sielulinkki 2k)!`
              : move === 'blood_tornado'
                ? `🌪 Lilith: ${skill.label} — Kauhu & Huti!`
                : move === 'blood_blight'
                  ? `🩸 Lilith: ${skill.label} — Kriittisyys -50% (2k)!`
                  : `🩸 Lilith: ${skill.label} → ${targetNames}!`,
        })

        // Helper: if a hit target is soul-linked via Verikahleet, mirror 50% damage to the linked partner!
        const pushLinkShare = (victim, dealtDmg, impactAt, excludeIds) => {
          if (!bloodLinkPair || bloodLinkPair.roundsLeft <= 0 || dealtDmg <= 0) return
          const [aId, bId] = bloodLinkPair.ids
          const partnerId = victim.slot.id === aId ? bId : victim.slot.id === bId ? aId : null
          if (!partnerId || excludeIds.has(partnerId)) return
          const partner = byId.get(partnerId)
          if (!partner || partner.hp <= 0) return
          const sharedRaw = Math.max(2, Math.round(dealtDmg * (lilithCombat.crimson_chains.shareFactor ?? 0.5)))
          const res = applyDamageToHero(partner, sharedRaw)
          if (!res.dodged) addUlt(partner, 6)
          timeline.push({
            id: nextId(),
            atMs: impactAt + 110,
            kind: 'lilith_hit',
            lilithMove: 'crimson_chains',
            targetId: partner.slot.id,
            damage: res.dmg,
            shieldBlocked: res.blocked,
            shieldAfter: partner.shieldHp,
            slotHp: partner.hp,
            ultAfter: partner.ult,
            guarded: res.guarded,
            dodged: res.dodged,
            linked: true,
            linkShared: true,
            bossHp,
          })
          if (partner.hp === 0) {
            timeline.push({ id: nextId(), atMs: impactAt + 260, kind: 'card_down', targetId: partner.slot.id, slotHp: 0, bossHp })
          }
        }

        if (move === 'claw_slash') {
          const offsets = skill.impactTimesMs
          for (let i = 0; i < offsets.length; i++) {
            const hero = targets[i % targets.length]
            if (!hero || hero.hp <= 0) continue
            const impactAt = cursor + offsets[i]
            const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale)
            if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
            const burning = move === 'blood_petals' && !dodged && hero.hp > 0
            if (burning) hero.burningTurns = Math.max(hero.burningTurns, 2)
            timeline.push({
              id: nextId(),
              atMs: impactAt,
              kind: 'lilith_hit',
              lilithMove: move,
              targetId: hero.slot.id,
              damage: dmg,
              critical: critical || undefined,
              shieldBlocked: blocked,
              shieldAfter: hero.shieldHp,
              slotHp: hero.hp,
              ultAfter: hero.ult,
              guarded,
              dodged,
              burning: burning || undefined,
              bossHp,
            })
            if (!dodged && dmg > 0) pushLinkShare(hero, dmg, impactAt, new Set([hero.slot.id]))
            if (hero.hp === 0) {
              timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
            }
          }
        } else {
          const impactAt = cursor + skill.impactMs
          const hitSet = new Set(targetIds)
          for (const hero of targets) {
            if (hero.hp <= 0) continue
            const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale)
            if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
            const burning = move === 'blood_petals' && !dodged && hero.hp > 0
            if (burning) hero.burningTurns = Math.max(hero.burningTurns, 2)
            const linked = move === 'crimson_chains' && targets.length >= 2
            const feared = move === 'blood_tornado'
            const blinded = move === 'blood_tornado' && hero.hp > 0
            if (blinded) hero.blindTurns = Math.max(hero.blindTurns, skill.missRounds ?? 2)
            const critReduced = move === 'blood_blight'
            timeline.push({
              id: nextId(),
              atMs: impactAt,
              kind: 'lilith_hit',
              lilithMove: move,
              targetId: hero.slot.id,
              damage: dmg,
              critical: critical || undefined,
              shieldBlocked: blocked,
              shieldAfter: hero.shieldHp,
              slotHp: hero.hp,
              ultAfter: hero.ult,
              guarded,
              dodged,
              burning: burning || undefined,
              linked: linked || undefined,
              feared: feared || undefined,
              blinded: blinded || undefined,
              critReduced: critReduced || undefined,
              bossHp,
            })
            if (!dodged && dmg > 0 && move !== 'crimson_chains') pushLinkShare(hero, dmg, impactAt, new Set([hero.slot.id]))
            if (hero.hp === 0) {
              timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
            }
          }
        }
        cursor += skill.durationMs
      } else if (round.bossId === 'godzilla') {
        // Rotate Godzilla (Kaiju-Kuningas) 4 signature skills:
        // 1) atomic_breath  (blazing cyan Atomic Breath mouth laser sweeping up to 4 players!)
        // 2) kaiju_stomp    (colossal foot slam onto 3 adjacent players -> heavy DMG + Stun!)
        // 3) building_throw (rips a chunk off a skyscraper & hurls it at 2 players -> massive DMG!)
        // 4) titan_roar     (earth-shaking kaiju roar -> AoE DMG + Less Damage -30% for 3 rounds!)
        const move = ['atomic_breath', 'kaiju_stomp', 'building_throw', 'titan_roar'][(bossTurnCount - 1) % 4]
        const skill = godzillaCombat[move]
        const anchor = pickTankOr(living, living[bossTurnCount % living.length]).target
        const targets = move === 'atomic_breath' || move === 'kaiju_stomp' || move === 'building_throw'
          ? pickGodzillaCluster(living, round.slots, skill.maxTargets ?? 2, anchor)
          : [...living]
        const targetIds = targets.map(hero => hero.slot.id)
        const targetNames = targets.map(labelOf).join(', ')
        if (move === 'titan_roar') {
          partyFearRoundsLeft = Math.max(partyFearRoundsLeft, skill.fearRounds ?? 3)
        }
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'godzilla_move',
          godzillaMove: move,
          targetId: targetIds[0],
          godzillaTargets: targetIds,
          bossHp,
          ticker: move === 'atomic_breath'
            ? `⚡ Godzilla: ${skill.label} → ${targetNames}!`
            : move === 'kaiju_stomp'
              ? `💥 Godzilla: ${skill.label} → ${targetNames} (Stun)!`
              : move === 'building_throw'
                ? `🏢 Godzilla: ${skill.label} → ${targetNames}!`
                : `🌊 Godzilla: ${skill.label} — Vahinko -30% (3 kierrosta)!`,
        })
        const impactAt = cursor + skill.impactMs
        for (const hero of targets) {
          if (hero.hp <= 0) continue
          const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.baseDamage * sizeScale)
          if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
          const stunned = move === 'kaiju_stomp' && !dodged && hero.hp > 0
          if (stunned) {
            hero.stunTurns = Math.max(hero.stunTurns, skill.stunRounds ?? 1)
            hero.stunned = true
          }
          const feared = move === 'titan_roar'
          const burning = move === 'atomic_breath' && !dodged && hero.hp > 0
          if (burning) hero.burningTurns = Math.max(hero.burningTurns, 2)
          timeline.push({
            id: nextId(),
            atMs: impactAt,
            kind: 'godzilla_hit',
            godzillaMove: move,
            targetId: hero.slot.id,
            damage: dmg,
            critical: critical || undefined,
            shieldBlocked: blocked,
            shieldAfter: hero.shieldHp,
            slotHp: hero.hp,
            ultAfter: hero.ult,
            guarded,
            dodged,
            stunned: stunned || undefined,
            stunTurns: stunned ? (skill.stunRounds ?? 1) : undefined,
            feared: feared || undefined,
            burning: burning || undefined,
            bossHp,
          })
          if (hero.hp === 0) {
            timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
          }
        }
        cursor += skill.durationMs
      } else if (round.bossId === 'muumipappa') {
        // Rotate Muumipappa (Haulikko & Muumitalo + Mörkö AoE Freeze) 4 signature skills:
        // 1) shotgun_blast (blunderbuss buckshot spread -> 3 targets)
        // 2) groke_freeze  (valley darkens & Mörkö glides across the pelipöytä -> AoE DMG + Frozen!)
        // 3) pipe_smoke    (thick pipe smoke rings -> 3 targets Blind 30% miss for 2 rounds)
        // 4) double_barrel (rapid twin heavy blasts -> 2 targets heavy DMG + Stun!)
        const move = ['shotgun_blast', 'groke_freeze', 'pipe_smoke', 'double_barrel'][(bossTurnCount - 1) % 4]
        const skill = muumipappaCombat[move]
        const anchor = pickTankOr(living, living[bossTurnCount % living.length]).target
        const targets = move === 'groke_freeze'
          ? [...living]
          : pickMuumipappaTargets(living, round.slots, skill.maxTargets ?? 3, anchor)
        const targetIds = targets.map(hero => hero.slot.id)
        const targetNames = targets.map(labelOf).join(', ')
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'muumipappa_move',
          muumipappaMove: move,
          targetId: targetIds[0],
          muumipappaTargets: targetIds,
          bossHp,
          ticker: move === 'shotgun_blast'
            ? `💥 Muumipappa: ${skill.label} → ${targetNames}!`
            : move === 'groke_freeze'
              ? `❄️ Muumipappa: ${skill.label} — Mörkö jäädyttää pelipöydän!`
              : move === 'pipe_smoke'
                ? `💨 Muumipappa: ${skill.label} → ${targetNames} (Sokeus 30%)!`
                : `🔫 Muumipappa: ${skill.label} → ${targetNames} (Stun)!`,
        })
        const impactTimes = skill.impactTimesMs ?? [skill.impactMs]
        const hitCount = impactTimes.length
        for (let hi = 0; hi < hitCount; hi++) {
          const impactAt = cursor + impactTimes[hi]
          const isFinalHit = hi === hitCount - 1
          for (const hero of targets) {
            if (hero.hp <= 0) continue
            const perHitBase = hitCount > 1 ? skill.baseDamage / hitCount : skill.baseDamage
            const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, perHitBase * sizeScale)
            if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
            const frozen = isFinalHit && move === 'groke_freeze' && !dodged && hero.hp > 0
            if (frozen) hero.frozen = true
            const stunned = isFinalHit && move === 'double_barrel' && !dodged && hero.hp > 0
            if (stunned) {
              hero.stunTurns = Math.max(hero.stunTurns, skill.stunRounds ?? 1)
              hero.stunned = true
            }
            const blinded = isFinalHit && move === 'pipe_smoke' && hero.hp > 0
            if (blinded) {
              hero.blindRoundsLeft = Math.max(hero.blindRoundsLeft ?? 0, skill.missRounds ?? 2)
            }
            timeline.push({
              id: nextId(),
              atMs: impactAt,
              kind: 'muumipappa_hit',
              muumipappaMove: move,
              targetId: hero.slot.id,
              damage: dmg,
              critical: critical || undefined,
              shieldBlocked: blocked,
              shieldAfter: hero.shieldHp,
              slotHp: hero.hp,
              ultAfter: hero.ult,
              guarded,
              dodged,
              frozen: frozen || undefined,
              stunned: stunned || undefined,
              stunTurns: stunned ? (skill.stunRounds ?? 1) : undefined,
              blinded: blinded || undefined,
              bossHp,
            })
            if (hero.hp === 0) {
              timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
            }
          }
        }
        cursor += skill.durationMs
      } else if (round.bossId === 'wow-player') {
        // Rotate WoW Player Meme ("Sotamestari / Ei Elämää") 4 signature skills:
        // 1) keyboard_smash (flying RGB keycaps -> 3 targets DMG + Stun!)
        // 2) energy_spill   (toxic green energy drink flood -> AoE DMG + Fear/Weakened -20%!)
        // 3) mic_rage       (headset raid-leader scream -> AoE DMG + Fear + Blind 30%!)
        // 4) hot_pocket     (2 flaming pizza slices -> 2 targets heavy DMG + Burn!)
        const move = ['keyboard_smash', 'energy_spill', 'mic_rage', 'hot_pocket'][(bossTurnCount - 1) % 4]
        const skill = wowPlayerCombat[move]
        const anchor = pickTankOr(living, living[bossTurnCount % living.length]).target
        const targets = move === 'energy_spill' || move === 'mic_rage'
          ? [...living]
          : pickWowPlayerTargets(living, round.slots, skill.maxTargets ?? 3, anchor)
        const targetIds = targets.map(hero => hero.slot.id)
        const targetNames = targets.map(labelOf).join(', ')
        if (move === 'energy_spill' || move === 'mic_rage') {
          partyFearRoundsLeft = Math.max(partyFearRoundsLeft, skill.fearRounds ?? 2)
        }
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'wow_player_move',
          wowPlayerMove: move,
          targetId: targetIds[0],
          wowPlayerTargets: targetIds,
          bossHp,
          ticker: move === 'keyboard_smash'
            ? `⌨️ WoW-pelaaja: ${skill.label} → ${targetNames} (Stun)!`
            : move === 'energy_spill'
              ? `🥫 WoW-pelaaja: ${skill.label} — Tahmea myrkkylätäkkö!`
              : move === 'mic_rage'
                ? `🎧 WoW-pelaaja: ${skill.label} — MINUS 50 DKP!`
                : `🍕 WoW-pelaaja: ${skill.label} → ${targetNames} (Poltto)!`,
        })
        const impactTimes = skill.impactTimesMs ?? [skill.impactMs]
        const hitCount = impactTimes.length
        for (let hi = 0; hi < hitCount; hi++) {
          const impactAt = cursor + impactTimes[hi]
          const isFinalHit = hi === hitCount - 1
          for (const hero of targets) {
            if (hero.hp <= 0) continue
            const perHitBase = hitCount > 1 ? skill.baseDamage / hitCount : skill.baseDamage
            const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, perHitBase * sizeScale)
            if (!dodged) addUlt(hero, ultGainDamaged + (guarded ? 6 : 0))
            const stunned = isFinalHit && move === 'keyboard_smash' && !dodged && hero.hp > 0
            if (stunned) {
              hero.stunTurns = Math.max(hero.stunTurns, skill.stunRounds ?? 1)
              hero.stunned = true
            }
            const feared = isFinalHit && (move === 'energy_spill' || move === 'mic_rage')
            const blinded = isFinalHit && move === 'mic_rage' && hero.hp > 0
            if (blinded) {
              hero.blindRoundsLeft = Math.max(hero.blindRoundsLeft ?? 0, skill.missRounds ?? 2)
            }
            const burning = isFinalHit && move === 'hot_pocket' && !dodged && hero.hp > 0
            if (burning) hero.burningTurns = Math.max(hero.burningTurns, 2)
            timeline.push({
              id: nextId(),
              atMs: impactAt,
              kind: 'wow_player_hit',
              wowPlayerMove: move,
              targetId: hero.slot.id,
              damage: dmg,
              critical: critical || undefined,
              shieldBlocked: blocked,
              shieldAfter: hero.shieldHp,
              slotHp: hero.hp,
              ultAfter: hero.ult,
              guarded,
              dodged,
              stunned: stunned || undefined,
              stunTurns: stunned ? (skill.stunRounds ?? 1) : undefined,
              feared: feared || undefined,
              blinded: blinded || undefined,
              burning: burning || undefined,
              bossHp,
            })
            if (hero.hp === 0) {
              timeline.push({ id: nextId(), atMs: impactAt + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
            }
          }
        }
        cursor += skill.durationMs
      } else if (round.bossId === 'minotaur') {
        const move = bossTurnCount % 2 === 1 ? 'gore' : 'strike'
        const skill = minotaurCombat[move]
        const { target } = pickTankOr(living, fallbackTarget)
        timeline.push({ id: nextId(), atMs: cursor, kind: 'minotaur_move', minotaurMove: move,
          targetId: target.slot.id, bossHp, ticker: `Minotaurus: ${skill.label}` })
        const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(target, skill.damage * sizeScale)
        if (!dodged) addUlt(target, ultGainDamaged + (guarded ? 6 : 0))
        const atMs = cursor + skill.impactMs
        timeline.push({ id: nextId(), atMs, kind: 'minotaur_hit', minotaurMove: move, targetId: target.slot.id,
          damage: dmg, critical, slotHp: target.hp, shieldBlocked: blocked, shieldAfter: target.shieldHp, ultAfter: target.ult, guarded, dodged, bossHp })
        if (target.hp === 0) timeline.push({ id: nextId(), atMs: atMs + 160, kind: 'card_down',
          targetId: target.slot.id, slotHp: 0, bossHp })
        cursor += skill.durationMs
      } else if (round.bossId === 'kalma') {
        // Summon once per encounter. A surviving guard keeps its remaining HP across every turn.
        const move = bossTurnCount === 1 ? 'skulls' : bossTurnCount === 2 ? 'shield'
          : bossTurnCount % 2 === 0 ? 'vortex' : 'scratch'
        const target = move === 'skulls' || move === 'scratch' ? pickTankOr(living, fallbackTarget).target : null
        if (move === 'shield') kalmaShieldHp = Math.ceil(round.bossMaxHp / 3)
        if (move === 'skulls') skullTargets = castSkulls(living, target)
        const labels = { skulls: 'Kiertävät pääkallot', shield: 'Kilpiluusto', vortex: 'Luupyörremyrsky', scratch: 'Luurangon raapaisu' }
        timeline.push({id: nextId(), atMs: cursor, kind: 'kalma_move', kalmaMove: move, targetId: target?.slot.id,
          ...(move === 'skulls' ? { kalmaSkullTargets: skullTargets.map(hero => hero.slot.id) } : {}),
          kalmaShieldHp, bossHp, ticker: `Kalma: ${labels[move]}`})
        if (move === 'vortex' || move === 'scratch') {
          const impact = cursor + (move === 'scratch' ? KALMA_CLAW_CONTACT_MS : 1600)
          for (const hero of target ? [target] : living) {
            const { dmg, guarded, dodged, critical } = applyDamageToHero(hero, (move === 'scratch' ? 19 : 13) * sizeScale)
            if (!dodged) addUlt(hero, ultGainDamaged)
            timeline.push({id: nextId(), atMs: impact, kind: 'kalma_hit', targetId: hero.slot.id,
              damage: dmg, critical: critical || undefined, slotHp: hero.hp, shieldAfter: hero.shieldHp, ultAfter: hero.ult, guarded, dodged, bossHp})
            if (hero.hp === 0) timeline.push({id: nextId(), atMs: impact + 160, kind: 'card_down',
              targetId: hero.slot.id, slotHp: 0, bossHp})
          }
        }
        if (move !== 'skulls') orbitStrike(cursor + 1870)
        cursor += { skulls: 2250, shield: 2600, scratch: 2930, vortex: 4100 }[move]
      } else if (round.bossId === 'angler') {
        if (pattern === 1) {
          const fallback = [...living].sort((a, b) => b.hp - a.hp)[0]
          const { target, taunted } = pickTankOr(living, fallback)
          const { dmg, blocked, guarded, dodged } = applyDamageToHero(target, 22 * sizeScale)
          const ultBefore = target.ult
          if (!dodged) addUlt(target, ultGainDamaged + (guarded ? 6 : 0))
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'angler_jet',
            targetId: target.slot.id,
            damage: dmg,
            shieldBlocked: blocked,
            shieldAfter: target.shieldHp,
            guarded,
            dodged,
            taunted,
            ultBefore,
            ultAfter: target.ult,
            ultGain: target.ult - ultBefore,
            slotHp: target.hp,
            bossHp,
            ticker: dodged
              ? `💨 ${labelOf(target)} VÄISTI Syvyysahvenen iskun!`
              : `💧 Syvyysahven: Syvyyspaine → ${labelOf(target)} (-${dmg} HP${blocked ? `, kilpi torjui ${blocked}` : ''})!`,
          })
          if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 480, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
          cursor += 1850
        } else if (pattern === 2) {
          const target = living[bossTurnCount % living.length]
          const { dmg, blocked, guarded, dodged } = applyDamageToHero(target, 15 * sizeScale)
          if (!dodged && target.hp > 0 && !guarded) target.stunned = true
          const ultBefore = target.ult
          if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'angler_lure',
            targetId: target.slot.id,
            damage: dmg,
            shieldBlocked: blocked,
            shieldAfter: target.shieldHp,
            stunned: target.stunned,
            guarded,
            dodged,
            ultBefore,
            ultAfter: target.ult,
            ultGain: target.ult - ultBefore,
            slotHp: target.hp,
            bossHp,
            ticker: dodged ? `💨 ${labelOf(target)} VÄISTI Lyhtyloukun!` : `💡 Syvyysahven: Lyhtyloukku sokaisee kohteen ${labelOf(target)}!`,
          })
          if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 480, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
          cursor += 1850
        } else {
          const waveHits = []
          for (const target of living) {
            const { dmg, guarded, dodged } = applyDamageToHero(target, 15 * sizeScale)
            if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
            waveHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, shieldAfter: target.shieldHp, ultAfter: target.ult, guarded, dodged })
          }
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'angler_wave',
            hits: waveHits,
            bossHp,
            ticker: `🌊 Syvyysahven nostatti Hyökyaallon koko areenalle!`,
          })
          for (const h of waveHits) {
            if (h.slotHp === 0) timeline.push({ id: nextId(), atMs: cursor + 540, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
          }
          cursor += 2050
        }
      } else if (round.bossId === 'iki-turso') {
        const move = ['attack', 'bite', 'dive', 'sweep'][(bossTurnCount - 1) % 4]
        const skill = ikiTursoCombat[move]
        const area = skill.impact.length > 1
        const target = area ? null : pickTankOr(living, living[bossTurnCount % living.length]).target
        timeline.push({
          id: nextId(), atMs: cursor, kind: 'iki_move', move, targetId: target?.slot.id,
          bossHp, ticker: `Iki-Turso: ${skill.label}`,
        })
        const offset = Math.floor((MAX_RAID_SLOTS - sim.length) / 2)
        for (const hero of target ? [target] : living) {
          const slotIndex = offset + sim.indexOf(hero)
          const atMs = cursor + skill.impact[area ? slotIndex : 0]
          const { dmg, blocked, guarded, dodged, critical } = applyDamageToHero(hero, skill.damage * sizeScale)
          if (!dodged) hero.ult = hero.canUlt ? Math.min(ultMax, hero.ult + ultGainDamaged) : 0
          timeline.push({
            id: nextId(), atMs, kind: 'iki_hit', targetId: hero.slot.id, damage: dmg, critical: critical || undefined, shieldBlocked: blocked,
            shieldAfter: hero.shieldHp, guarded, dodged, slotHp: hero.hp, ultAfter: hero.ult, bossHp,
          })
          if (hero.hp === 0) timeline.push({ id: nextId(), atMs: atMs + 480, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
        }
        cursor += skill.duration
      } else if (round.bossId === 'wasp') {
        if (pattern === 1) {
          const fallback = living[bossTurnCount % living.length]
          const { target, taunted } = pickTankOr(living, fallback)
          const { dmg, blocked, guarded, dodged } = applyDamageToHero(target, 21 * sizeScale)
          if (!dodged && target.hp > 0) target.poisonTurns = 2
          const ultBefore = target.ult
          if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'wasp_sting',
            targetId: target.slot.id,
            damage: dmg,
            shieldBlocked: blocked,
            shieldAfter: target.shieldHp,
            poisoned: !dodged && target.hp > 0,
            poisonTurns: target.poisonTurns,
            guarded,
            dodged,
            taunted,
            ultBefore,
            ultAfter: target.ult,
            ultGain: target.ult - ultBefore,
            slotHp: target.hp,
            bossHp,
            ticker: dodged ? `💨 ${labelOf(target)} VÄISTI Myrkkypiston!` : `🐝 Ampiaiskuningatar: Myrkkypisto → ${labelOf(target)} (-${dmg} HP, myrkky 2v)!`,
          })
          if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 480, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
          cursor += 1850
        } else if (pattern === 2) {
          const target = living[bossTurnCount % living.length]
          const { dmg, blocked, guarded, dodged } = applyDamageToHero(target, 14 * sizeScale)
          if (!dodged && target.hp > 0) target.webbedTurns = 2
          const ultBefore = target.ult
          if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'wasp_honey',
            targetId: target.slot.id,
            damage: dmg,
            shieldBlocked: blocked,
            shieldAfter: target.shieldHp,
            webbed: !dodged && target.hp > 0,
            webbedTurns: target.webbedTurns,
            guarded,
            dodged,
            ultBefore,
            ultAfter: target.ult,
            ultGain: target.ult - ultBefore,
            slotHp: target.hp,
            bossHp,
            ticker: dodged ? `💨 ${labelOf(target)} VÄISTI Hunaja-ansan!` : `🍯 Ampiaiskuningatar: Hunaja-ansa hidastaa kohdetta ${labelOf(target)}!`,
          })
          if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 480, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
          cursor += 1850
        } else {
          const swarmHits = []
          for (let rIdx = 0; rIdx < living.length; rIdx++) {
            const target = living[rIdx]
            const { dmg, guarded, dodged } = applyDamageToHero(target, 15.5 * sizeScale)
            if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
            const gotPoison = !dodged && target.hp > 0 && rIdx % 2 === 0
            if (gotPoison) target.poisonTurns = Math.max(target.poisonTurns, 2)
            swarmHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, shieldAfter: target.shieldHp, ultAfter: target.ult, poisoned: gotPoison, guarded, dodged })
          }
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'wasp_swarm',
            hits: swarmHits,
            bossHp,
            ticker: `🐝 Ampiaiskuningatar päästi Parvi-iskun koko areenalle!`,
          })
          for (const h of swarmHits) {
            if (h.slotHp === 0) timeline.push({ id: nextId(), atMs: cursor + 540, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
          }
          cursor += 2050
        }
      } else if (round.bossId === 'ember') {
        if (pattern === 1) {
          const fallback = [...living].sort((a, b) => b.hp - a.hp)[0]
          const { target, taunted } = pickTankOr(living, fallback)
          const { dmg, blocked, guarded, dodged } = applyDamageToHero(target, 26 * sizeScale)
          const ultBefore = target.ult
          if (!dodged) addUlt(target, ultGainDamaged + (guarded ? 8 : 0))
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'ember_cleave',
            targetId: target.slot.id,
            damage: dmg,
            shieldBlocked: blocked,
            shieldAfter: target.shieldHp,
            guarded,
            dodged,
            taunted,
            ultBefore,
            ultAfter: target.ult,
            ultGain: target.ult - ultBefore,
            slotHp: target.hp,
            bossHp,
            ticker: dodged
              ? `💨 ${labelOf(target)} VÄISTI Laavamurskan!`
              : guarded
                ? `🛡 ${labelOf(target)} torjui Tuhkakuninkaan Laavamurskan (-${dmg} HP)!`
                : `⚔ Tuhkakuningas: Laavamurska → ${labelOf(target)} (-${dmg} HP)!`,
          })
          if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 500, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
          cursor += 1900
        } else if (pattern === 2) {
          const unburned = living.filter((s) => s.burningTurns === 0)
          const target = unburned[bossTurnCount % unburned.length] ?? fallbackTarget
          const { dmg, blocked, guarded, dodged } = applyDamageToHero(target, 15 * sizeScale)
          const ultBefore = target.ult
          if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
          if (!dodged && target.hp > 0) target.burningTurns = 2
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'ember_burn',
            targetId: target.slot.id,
            damage: dmg,
            shieldBlocked: blocked,
            shieldAfter: target.shieldHp,
            guarded,
            dodged,
            burning: !dodged && target.hp > 0,
            burningTurns: target.burningTurns,
            ultBefore,
            ultAfter: target.ult,
            ultGain: target.ult - ultBefore,
            slotHp: target.hp,
            bossHp,
            ticker: dodged ? `💨 ${labelOf(target)} VÄISTI Polttomerkin!` : `🔥 Tuhkakuningas polttomerkitsi: ${labelOf(target)} palaa 2 vuoroa!`,
          })
          if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 500, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
          cursor += 1900
        } else {
          const novaHits = []
          for (let rIdx = 0; rIdx < living.length; rIdx++) {
            const target = living[rIdx]
            const { dmg, guarded, dodged } = applyDamageToHero(target, 15.5 * sizeScale)
            if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
            const ignited = !dodged && target.hp > 0 && rIdx === 0
            if (ignited) target.burningTurns = Math.max(target.burningTurns, 2)
            novaHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, shieldAfter: target.shieldHp, ultAfter: target.ult, burning: ignited, guarded, dodged })
          }
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'ember_nova',
            hits: novaHits,
            bossHp,
            ticker: `🌋 Tuhkakuningas laukaisi Tulimyrskyn koko areenalle!`,
          })
          for (const h of novaHits) {
            if (h.slotHp === 0) timeline.push({ id: nextId(), atMs: cursor + 560, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
          }
          cursor += 2050
        }
      } else if (round.bossId === 'spider') {
        if (pattern === 1) {
          const unwebbed = living.filter((s) => s.webbedTurns === 0)
          const target = unwebbed[bossTurnCount % unwebbed.length] ?? fallbackTarget
          const { dmg, blocked, guarded, dodged } = applyDamageToHero(target, 14 * sizeScale)
          const ultBefore = target.ult
          if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
          if (!dodged && target.hp > 0) target.webbedTurns = 2
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'spider_web',
            targetId: target.slot.id,
            damage: dmg,
            shieldBlocked: blocked,
            shieldAfter: target.shieldHp,
            guarded,
            dodged,
            webbed: !dodged && target.hp > 0,
            webbedTurns: target.webbedTurns,
            ultBefore,
            ultAfter: target.ult,
            ultGain: target.ult - ultBefore,
            slotHp: target.hp,
            bossHp,
            ticker: dodged ? `💨 ${labelOf(target)} VÄISTI Seittilaukauksen!` : `🕸 Varjolukki: Seittilaukaus → ${labelOf(target)} (-40% isku)`,
          })
          if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 500, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
          cursor += 1900
        } else if (pattern === 2) {
          const fallback = fallbackTarget
          const { target, taunted } = pickTankOr(living, fallback)
          const { dmg, blocked, guarded, dodged } = applyDamageToHero(target, 21 * sizeScale)
          const ultBefore = target.ult
          if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
          if (!dodged && target.hp > 0) target.poisonTurns = Math.max(target.poisonTurns, 2)
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'spider_bite',
            targetId: target.slot.id,
            damage: dmg,
            shieldBlocked: blocked,
            shieldAfter: target.shieldHp,
            guarded,
            dodged,
            poisoned: !dodged && target.hp > 0,
            poisonTurns: target.poisonTurns,
            taunted,
            ultBefore,
            ultAfter: target.ult,
            ultGain: target.ult - ultBefore,
            slotHp: target.hp,
            bossHp,
            ticker: dodged
              ? `💨 ${labelOf(target)} VÄISTI Myrkkypureman!`
              : guarded
                ? `🛡 ${labelOf(target)} torjui Varjolukin Myrkkypureman (-${dmg} HP, myrkky 2v)!`
                : `🕷 Varjolukki: Myrkkypurema → ${labelOf(target)} (-${dmg} HP, myrkky 2v)!`,
          })
          if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 500, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
          cursor += 2150
        } else {
          const rainHits = []
          for (let rIdx = 0; rIdx < living.length; rIdx++) {
            const target = living[rIdx]
            const { dmg, guarded, dodged } = applyDamageToHero(target, 14 * sizeScale)
            if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
            const gotWebbed = !dodged && target.hp > 0 && rIdx === 0
            if (gotWebbed) target.webbedTurns = Math.max(target.webbedTurns, 2)
            rainHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, shieldAfter: target.shieldHp, ultAfter: target.ult, webbed: gotWebbed, guarded, dodged })
          }
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'web_rain',
            hits: rainHits,
            bossHp,
            ticker: `🕸 Varjolukki kutsui Seittisateen koko areenalle!`,
          })
          for (const h of rainHits) {
            if (h.slotHp === 0) timeline.push({ id: nextId(), atMs: cursor + 560, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
          }
          cursor += 2050
        }
      } else if (pattern === 2) {
        const sweepHits = []
        for (const target of living) {
          const { dmg, guarded, dodged } = applyDamageToHero(target, 14 * sizeScale)
          if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
          sweepHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, shieldAfter: target.shieldHp, ultAfter: target.ult, guarded, dodged })
        }
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'boss_sweep',
          arm: 'right',
          hits: sweepHits,
          bossHp,
          ticker: `💀 Luuvartija raapaisi koko areenan läpi!`,
        })
        for (const h of sweepHits) {
          if (h.slotHp === 0) timeline.push({ id: nextId(), atMs: cursor + 540, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
        }
        cursor += 1900
      } else {
        const unfrozen = living.filter((s) => !s.frozen)
        const useFrostBreath = pattern === 0 && unfrozen.length > 0
        const fallback = useFrostBreath
          ? unfrozen[bossTurnCount % unfrozen.length]
          : fallbackTarget
        const picked = useFrostBreath ? { target: fallback, taunted: false } : pickTankOr(living, fallback)
        const target = picked.target
        const rawDmg = (useFrostBreath ? 13 : 20) * sizeScale
        const { dmg: bossDmg, blocked, guarded, dodged } = applyDamageToHero(target, rawDmg)
        const ultBefore = target.ult
        if (!dodged) target.ult = target.canUlt ? Math.min(ultMax, target.ult + ultGainDamaged) : 0
        if (!dodged && useFrostBreath && target.hp > 0) target.frozen = true
        const isSlam = !useFrostBreath
        const stunned = !dodged && isSlam && target.hp > 0 && !target.frozen && (!guarded && (bossTurnCount === 1 || Math.random() < 0.45))
        if (stunned) target.stunned = true
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: useFrostBreath ? 'frost_breath' : 'boss_slam',
          targetId: target.slot.id,
          arm: 'left',
          knockdown: !dodged && isSlam && !guarded && target.hp > 0,
          stunned,
          guarded,
          dodged,
          taunted: picked.taunted,
          frozen: !dodged && useFrostBreath && target.hp > 0,
          damage: bossDmg,
          shieldBlocked: blocked,
          shieldAfter: target.shieldHp,
          ultBefore,
          ultAfter: target.ult,
          ultGain: target.ult - ultBefore,
          slotHp: target.hp,
          bossHp,
          ticker: dodged
            ? `💨 ${labelOf(target)} VÄISTI Luuvartijan iskun!`
            : useFrostBreath
              ? `❄ Luuvartija jäädytti: ${labelOf(target)} (-${bossDmg} HP)!`
              : guarded
                ? `🛡 ${labelOf(target)} torjui Luuvartijan murskaiskun (-${bossDmg} HP)!`
                : `💀 Luuvartijan murskaisku → ${labelOf(target)} (-${bossDmg} HP)!`,
        })
        if (target.hp === 0) timeline.push({ id: nextId(), atMs: cursor + 500, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
        cursor += useFrostBreath ? 2050 : 1850
      }
      if (!isExtraTurn && bossHp > 0 && sim.some((s) => s.hp > 0)) {
        const extraMax = normalizeBossRewards(round.bossId, round.bossRewards).extraAttackMax
        const extraChance = bossExtraAttackChance(sim.length, extraMax)
        if (extraChance > 0 && Math.random() < extraChance) {
          takeBossTurn(true)
        }
      }
    }
  }

  // One printed ability, one individual, one target boss. A charge is the raid
  // lunge; burst has no adjacent enemy stacks. Preserve op order and never hit
  // a dead target or count an absorbed hit as damage to the boss.
  function castUnit(actor, strike) {
    const unit = actor.unit
    const event = { slotId: actor.slot.id, ...actor.unitEvent }
    const label = `${labelOf(actor)}: ${unit.skill}`
    const weakest = except => sim.filter(s => s.hp > 0 && s !== except)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.hp - b.hp)[0]
    let strikes = 0
    for (const [op, amount] of unit.ops) {
      if (op === 'hit' || op === 'charge') {
        if (bossHp <= 0) break
        if (strikes++) cursor += 440
        strike(amount)
      } else if (op === 'sunder' && kalmaShieldHp > 0) {
        const damage = Math.min(amount, kalmaShieldHp)
        kalmaShieldHp -= damage
        timeline.push({ ...event, id: nextId(), atMs: cursor, kind: 'kalma_block', damage,
          kalmaShieldHp, bossHp, ticker: `${label} – kilpi −${damage}` })
      } else if (op === 'heal') {
        const patient = weakest()
        const healed = Math.min(amount, patient.maxHp - patient.hp)
        if (!healed || actor.unitUses >= (unit.uses ?? Infinity)) continue
        actor.unitUses++
        patient.hp += healed
        actor.report.healingDone += healed
        timeline.push({ ...event, id: nextId(), atMs: cursor, kind: 'heal', targetId: patient.slot.id,
          healed, slotHp: patient.hp, shieldAfter: patient.shieldHp, bossHp,
          ticker: `${label} → ${labelOf(patient)} +${healed} HP` })
      } else if (op === 'shield' || op === 'ward') {
        const ally = op === 'ward' ? weakest(actor) : actor
        if (!ally) continue
        ally.shieldHp += amount
        ally.shieldProviderId = actor.slot.id
        const hit = { targetId: ally.slot.id, damage: 0, slotHp: ally.hp, shieldAfter: ally.shieldHp, ultAfter: ally.ult }
        timeline.push({ ...event, id: nextId(), atMs: cursor, kind: 'buff_ultimate', ultimate: false,
          targetId: ally.slot.id, shieldGrant: amount, shieldAfter: actor.shieldHp, hits: [hit], bossHp,
          ticker: `${label} → ${labelOf(ally)} +${amount} suojaa` })
      }
    }
  }

  if (isMimic) resolveMimicDisguise()

  function resolveMimicDisguise() {
    // Round 1: every hero strikes "Onnenpotti" and pulls the lever. Every spin loses.
    const dealt = new Map()
    sim.filter(hero => hero.hp > 0).forEach((actor, turn) => {
      let total = 0
      const strike = (scale = 1) => {
        const elMod = elementMod(actor.stats.element)
        const critical = Math.random() * 100 < Math.min(95, actor.stats.critical + actor.buffCrit)
        const base = Math.max(2, Math.round((actor.stats.attack + actor.buffAtk) * elMod.mult * scale))
        const damage = damageBoss(critical ? Math.round(base * 1.5) : base, cursor)
        total += damage
        actor.report.directDamage += damage
        actor.hits += 1
        const ultBefore = actor.ult
        const ultGain = addUlt(actor, critical ? ultGainCrit : ultGainHit)
        timeline.push({
          id: nextId(), atMs: cursor, kind: 'attack', slotId: actor.slot.id, weapon: actor.slot.draft.weapon, damage, critical,
          ...actor.unitEvent,
          resisted: elMod.resisted, weakHit: elMod.weakHit, ultBefore, ultAfter: actor.ult, ultGain,
          slotHp: actor.hp, shieldAfter: actor.shieldHp, bossHp,
          ticker: actor.unit ? `${labelOf(actor)}: ${actor.unit.skill} (-${damage} HP)`
            : critical ? `💥 ${labelOf(actor)} läimäisi Onnenpottia KRIITTISESTI!` : `🎰 ${labelOf(actor)} läimäisi Onnenpottia!`,
        })
      }
      if (actor.unit) castUnit(actor, strike)
      else strike()
      dealt.set(actor.slot.id, total)
      const symbols = jackpotLossSymbols(Math.floor(Math.random() * 7) + turn)
      const spinAt = cursor + jackpotTiming.leverAfterHitMs
      timeline.push({
        id: nextId(), atMs: spinAt, kind: 'jackpot_spin', slotId: actor.slot.id, jackpotSymbols: symbols, jackpotPrize: 'loss',
        jackpotGold: 0, bossHp, ticker: `🎰 ${labelOf(actor)} vetää vivusta!`,
      })
      const resultAt = spinAt + jackpotResultAfterSpinMs(symbols)
      timeline.push({
        id: nextId(), atMs: resultAt, kind: 'jackpot_result', slotId: actor.slot.id, jackpotSymbols: symbols, jackpotPrize: 'loss',
        jackpotGold: 0, bossHp, ticker: `${labelOf(actor)}: ${jackpotResultText('loss', 0)}`,
      })
      cursor = resultAt + jackpotTiming.holdAfterResultMs
    })

    // Reveal: the cabinet opens its jaws.
    mimicDisguised = false
    cursor += 600
    timeline.push({ id: nextId(), atMs: cursor, kind: 'mimic_reveal', mimicMove: 'reveal', bossHp, ticker: '😱 Onnenpotti olikin MIMIC!' })
    cursor += mimicCombat.reveal.durationMs

    // Mirror: every hero takes back exactly what they dealt in round 1; only absorb shields help.
    const mirror = mimicCombat.mirror
    const victims = sim.filter(hero => hero.hp > 0 && (dealt.get(hero.slot.id) ?? 0) > 0)
    timeline.push({
      id: nextId(), atMs: cursor, kind: 'mimic_move', mimicMove: 'mirror', targetId: victims[0]?.slot.id,
      mimicTargets: victims.map(hero => hero.slot.id), mimicPower, bossHp, ticker: '🪞 Mimic: Peilikosto — omat iskut takaisin!',
    })
    victims.forEach((hero, i) => {
      const at = cursor + mirror.impactMs + i * mirror.staggerMs
      const reflected = incomingDamage(dealt.get(hero.slot.id) ?? 0)
      const blocked = Math.min(hero.shieldHp, reflected)
      hero.shieldHp -= blocked
      const dmg = reflected - blocked
      hero.hp = Math.max(0, hero.hp - dmg)
      addUlt(hero, ultGainDamaged)
      timeline.push({
        id: nextId(), atMs: at, kind: 'mimic_hit', mimicMove: 'mirror', targetId: hero.slot.id, damage: dmg, mirrored: reflected,
        shieldBlocked: blocked, shieldAfter: hero.shieldHp, slotHp: hero.hp, ultAfter: hero.ult, bossHp,
      })
      if (hero.hp === 0) timeline.push({ id: nextId(), atMs: at + 180, kind: 'card_down', targetId: hero.slot.id, slotHp: 0, bossHp })
    })
    cursor += mirror.durationMs + Math.max(0, victims.length - 1) * mirror.staggerMs
  }

  for (let turn = isMimic ? 1 : 0; turn < maxRounds && bossHp > 0; turn++) {
    const order = sim.filter((a) => a.hp > 0)
    if (!order.length) {
      winner = 'boss'
      break
    }

    if (startingSide === 'boss') takeBossTurn()
    partyEmpWeakenedNow = partyEmpWeakenedNext
    partyEmpWeakenedNext = false
    partyFearWeakenedNow = partyFearRoundsLeft > 0
    if (partyFearRoundsLeft > 0) partyFearRoundsLeft -= 1
    partyCritReducedNow = partyCritReducedRoundsLeft > 0
    if (partyCritReducedRoundsLeft > 0) partyCritReducedRoundsLeft -= 1
    if (bloodLinkPair) {
      bloodLinkPair.roundsLeft -= 1
      if (bloodLinkPair.roundsLeft < 0) bloodLinkPair = null
    }
    for (const actor of order) {
      if (actor.hp <= 0 || bossHp <= 0) continue

      // Paperwork expires after this hero's turn, including any follow-up strike.
      const paperwork = actor.paperwork
      actor.paperwork = false
      const paperworkFactor = paperwork ? kelaCombat.hakemusrumba.damageFactor : 1

      // Burn DoT tick
      if (actor.burningTurns > 0) {
        actor.burningTurns = Math.max(0, actor.burningTurns - 1)
        const burnDmg = incomingDamage(actor.stats.role === 'Tankki' ? 5 : 7)
        const blocked = Math.min(actor.shieldHp, burnDmg)
        actor.shieldHp -= blocked
        const hpLoss = burnDmg - blocked
        actor.hp = Math.max(0, actor.hp - hpLoss)
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'burn_tick',
          slotId: actor.slot.id,
          damage: hpLoss,
          shieldBlocked: blocked,
          shieldAfter: actor.shieldHp,
          burning: actor.burningTurns > 0 && actor.hp > 0,
          burningTurns: actor.burningTurns,
          slotHp: actor.hp,
          bossHp,
          ticker: `🔥 ${labelOf(actor)} kärsii polttomerkistä (-${burnDmg} HP)`,
        })
        if (actor.hp === 0) {
          timeline.push({ id: nextId(), atMs: cursor + 420, kind: 'card_down', targetId: actor.slot.id, slotHp: 0, bossHp })
          cursor += 950
          continue
        }
        cursor += 820
      }

      // Poison DoT tick (from Ampiaiskuningatar!)
      if (actor.poisonTurns > 0) {
        actor.poisonTurns = Math.max(0, actor.poisonTurns - 1)
        const poisonDmg = incomingDamage(actor.stats.role === 'Tankki' ? 4 : 6)
        const blocked = Math.min(actor.shieldHp, poisonDmg)
        actor.shieldHp -= blocked
        const hpLoss = poisonDmg - blocked
        actor.hp = Math.max(0, actor.hp - hpLoss)
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'poison_tick',
          slotId: actor.slot.id,
          damage: hpLoss,
          shieldBlocked: blocked,
          shieldAfter: actor.shieldHp,
          poisoned: actor.poisonTurns > 0 && actor.hp > 0,
          poisonTurns: actor.poisonTurns,
          slotHp: actor.hp,
          bossHp,
          ticker: `☠ ${labelOf(actor)} kärsii myrkystä (-${poisonDmg} HP)`,
        })
        if (actor.hp === 0) {
          timeline.push({ id: nextId(), atMs: cursor + 420, kind: 'card_down', targetId: actor.slot.id, slotHp: 0, bossHp })
          cursor += 950
          continue
        }
        cursor += 820
      }

      if (actor.frozen) {
        actor.frozen = false
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'frozen_skip',
          slotId: actor.slot.id,
          slotHp: actor.hp,
          shieldAfter: actor.shieldHp,
          bossHp,
          ticker: `❄ ${labelOf(actor)} on jäätynyt — vuoro ohitettu`,
        })
        cursor += 1250
        continue
      }

      if (actor.reelBlindTurns > 0) {
        // Kelamyrsky blindness: a coin flip each turn decides whether the hero can find the Mimic at all.
        actor.reelBlindTurns -= 1
        if (Math.random() < mimicCombat.reel_storm.loseTurnChance) {
          timeline.push({
            id: nextId(), atMs: cursor, kind: 'stun_skip', slotId: actor.slot.id, slotHp: actor.hp, shieldAfter: actor.shieldHp,
            stunTurnsLeft: actor.reelBlindTurns, blinded: true, bossHp,
            ticker: `🎰 ${labelOf(actor)} on sokaistunut kelamyrskystä — vuoro menetetty`,
          })
          cursor += 1200
          continue
        }
      }

      if (actor.stunned || actor.stunTurns > 0) {
        actor.stunTurns = Math.max(0, actor.stunTurns - 1)
        actor.stunned = actor.stunTurns > 0
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'stun_skip',
          slotId: actor.slot.id,
          slotHp: actor.hp,
          shieldAfter: actor.shieldHp,
          stunTurnsLeft: actor.stunTurns,
          bossHp,
          ticker: `★ ${labelOf(actor)} on tainnutettu — vuoro ohitettu`,
        })
        cursor += 1200
        continue
      }

      // Do not announce a cast for healers with no legal patient or uses left.
      if (actor.unit?.target === 'ally' && (actor.unitUses >= actor.unit.uses ||
          !sim.some(ally => ally.hp > 0 && ally.hp < ally.maxHp))) continue
      const queuedAct = !actor.consumedQueuedAction && actor.slot.queuedAction && actor.slot.queuedAction !== 'auto'
        ? actor.slot.queuedAction
        : null
      if (queuedAct) actor.consumedQueuedAction = true

      const useUlt = actor.canUlt && actor.ult >= ultMax && queuedAct !== 'attack' && queuedAct !== 'heal' && queuedAct !== 'guard' && queuedAct !== 'buff'
      const isTankWeapon = actor.slot.draft.weapon === 'shield'
      const useShieldBash = !useUlt && queuedAct !== 'heal' && queuedAct !== 'buff' && isTankWeapon && (actor.tauntCd === 0 || queuedAct === 'guard')
      if (isTankWeapon && !useUlt) {
        if (useShieldBash) {
          actor.tauntActive = true
          actor.tauntCd = 2 // 2-turn cooldown before next Kilpi-isku (sword strikes in between!)
        } else {
          actor.tauntCd = Math.max(0, actor.tauntCd - 1)
        }
      }
      timeline.push({
        id: nextId(),
        atMs: cursor,
        kind: 'charge',
        slotId: actor.slot.id,
        weapon: actor.slot.draft.weapon,
        ...actor.unitEvent,
        shieldBash: useShieldBash,
        taunted: useShieldBash,
        ultimate: useUlt,
        slotHp: actor.hp,
        shieldAfter: actor.shieldHp,
        bossHp,
      })
      cursor += sim.length > 6 ? 1580 : 1920

      const elMod = elementMod(actor.stats.element)

      if (!useUlt && queuedAct === 'heal') {
        const patient = [...sim].filter((s) => s.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? actor
        const healPower = Math.max(Math.round((actor.stats.heal || 0) * 1.45), Math.round(actor.maxHp * 0.16), 8)
        const healed = Math.min(healPower, Math.max(0, patient.maxHp - patient.hp))
        patient.hp += healed
        actor.report.healingDone += healed
        const ultGain = addUlt(actor, 20)
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'heal',
          slotId: actor.slot.id,
          targetId: patient.slot.id,
          healed: healed || healPower,
          ultGain,
          ultAfter: actor.ult,
          slotHp: patient.hp,
          shieldAfter: patient.shieldHp,
          bossHp,
          ticker: `💚 ${labelOf(actor)} paransi (valittu taito): ${labelOf(patient)} +${healed} HP`,
        })
      } else if (!useUlt && queuedAct === 'guard') {
        const shieldGrant = Math.max(10, Math.round((actor.stats.shield || 6) * 1.45 + 8))
        actor.shieldHp += shieldGrant
        if (isTankWeapon) actor.tauntActive = true
        const ultGain = addUlt(actor, 20)
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'buff_ultimate',
          slotId: actor.slot.id,
          weapon: actor.slot.draft.weapon,
          ultName: 'Puolustusasento',
          buffShield: shieldGrant,
          shieldGrant,
          ultGain,
          ultAfter: actor.ult,
          slotHp: actor.hp,
          shieldAfter: actor.shieldHp,
          bossHp,
          hits: [{ targetId: actor.slot.id, damage: 0, slotHp: actor.hp, shieldAfter: actor.shieldHp, ultAfter: actor.ult }],
          ticker: `🛡 ${labelOf(actor)} nosti puolustuksen (+${shieldGrant} Kilpi)!`,
        })
      } else if (!useUlt && queuedAct === 'buff') {
        const livingAllies = sim.filter((s) => s.hp > 0)
        const allyHits = []
        for (const ally of livingAllies) {
          ally.buffAtk += 4
          ally.buffCrit += 6
          ally.atkBuffSources.push({ providerId: actor.slot.id, atk: 4, crit: 6 })
          allyHits.push({ targetId: ally.slot.id, damage: 0, slotHp: ally.hp, shieldAfter: ally.shieldHp, ultAfter: ally.ult })
        }
        const ultGain = addUlt(actor, 15)
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'buff_ultimate',
          slotId: actor.slot.id,
          weapon: actor.slot.draft.weapon,
          ultName: 'Taisteluhuuto',
          buffAtk: 4,
          buffCrit: 6,
          ultGain,
          ultAfter: actor.ult,
          slotHp: actor.hp,
          shieldAfter: actor.shieldHp,
          bossHp,
          hits: allyHits,
          ticker: `✨ ${labelOf(actor)} käytti Taisteluhuudon (+4 Hyökk, +6% Kritti ryhmälle)!`,
        })
      } else if (useUlt) {
        const ultBefore = actor.ult
        actor.ult = 0
        const ultDef = heroUltimateOf(actor.hero.name)
        if (isMimic && (ultDef.kind === 'buff' || ultDef.kind === 'heal_buff')) {
          // The Mimic swallows the buff: it heals and grows stronger, the party gets the matching debuff.
          const livingAllies = sim.filter((s) => s.hp > 0).length
          const healPool = ((ultDef.healAll ?? 0) + (ultDef.shieldGrant ?? 0) * 0.5 + (ultDef.buffShield ?? 0)) * livingAllies
          const bossHealed = Math.min(round.bossMaxHp - bossHp, Math.round(healPool))
          bossHp += bossHealed
          mimicPower = Math.min(mimicPowerMax, mimicPower + mimicPowerPerSteal)
          const feared = (ultDef.buffAttack ?? 0) > 0
          const critReduced = (ultDef.buffCrit ?? 0) > 0
          if (feared) partyFearRoundsLeft = Math.max(partyFearRoundsLeft, 2)
          if (critReduced) partyCritReducedRoundsLeft = Math.max(partyCritReducedRoundsLeft, 2)
          timeline.push({
            id: nextId(), atMs: cursor, kind: 'mimic_steal', mimicMove: 'steal', slotId: actor.slot.id, weapon: actor.slot.draft.weapon,
            ultName: ultDef.name, buffText: ultDef.buffText, healed: bossHealed, mimicPower,
            feared: feared || undefined, critReduced: critReduced || undefined,
            ultBefore, ultAfter: 0, ultGain: 0, slotHp: actor.hp, shieldAfter: actor.shieldHp, bossHp,
            ticker: `✨ Mimic varasti: ${ultDef.name}!${bossHealed > 0 ? ` (+${bossHealed} HP)` : ''}${feared ? ' · Pelaajille Pelko' : ''}${critReduced ? ' · Kriittisyys -50%' : ''}`,
          })
          cursor += mimicCombat.steal.durationMs - 1000
        } else if (ultDef.kind === 'buff' || ultDef.kind === 'heal_buff') {
          const livingAllies = sim.filter((s) => s.hp > 0)
          const allyHits = []
          for (const ally of livingAllies) {
            if (ultDef.buffAttack) ally.buffAtk += ultDef.buffAttack
            if (ultDef.buffShield) ally.buffShield += ultDef.buffShield
            if (ultDef.buffCrit) ally.buffCrit += ultDef.buffCrit
            if (ultDef.buffLoot) ally.buffLoot += ultDef.buffLoot
            if (ultDef.buffAttack || ultDef.buffCrit) {
              ally.atkBuffSources.push({
                providerId: actor.slot.id,
                atk: ultDef.buffAttack ?? 0,
                crit: ultDef.buffCrit ?? 0,
              })
            }
            if (ultDef.shieldGrant) {
              ally.shieldHp += ultDef.shieldGrant
              ally.shieldProviderId = actor.slot.id
            }
            if (ultDef.cleanse) {
              ally.frozen = false
              ally.stunned = false
              ally.stunTurns = 0
              ally.webbedTurns = 0
              ally.burningTurns = 0
              ally.poisonTurns = 0
              ally.blindTurns = 0
            }
            let healedAmt = 0
            if (ultDef.healAll) {
              healedAmt = Math.min(ultDef.healAll, ally.maxHp - ally.hp)
              ally.hp += healedAmt
              actor.report.healingDone += healedAmt
            }
            allyHits.push({
              targetId: ally.slot.id,
              damage: -healedAmt,
              slotHp: ally.hp,
              shieldAfter: ally.shieldHp,
              ultAfter: ally.ult,
            })
          }
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'buff_ultimate',
            slotId: actor.slot.id,
            weapon: actor.slot.draft.weapon,
            ultName: ultDef.name,
            buffText: ultDef.buffText,
            cleanse: !!ultDef.cleanse,
            buffAtk: ultDef.buffAttack ?? 0,
            buffShield: (ultDef.buffShield ?? 0) + (ultDef.shieldGrant ?? 0),
            buffCrit: ultDef.buffCrit ?? 0,
            buffLoot: ultDef.buffLoot ?? 0,
            healed: ultDef.healAll ?? 0,
            ultBefore,
            ultAfter: 0,
            ultGain: 0,
            slotHp: actor.hp,
            shieldAfter: actor.shieldHp,
            bossHp,
            hits: allyHits,
            ticker: `⚡ ${labelOf(actor)} käytti: ${ultDef.name}!`,
          })
        } else {
          const effAtk = actor.stats.attack + actor.buffAtk
          const mult = ultDef.damageMult ?? 2.25
          const empMult = partyEmpWeakenedNow ? kittCombat.emp_pulse.weakenFactor : 1
          const fearMult = partyFearWeakenedNow ? gunslingerCombat.stare_down.fearFactor : 1
          const debuffMult = empMult * fearMult * paperworkFactor
          const unbuffedRaw = Math.round((actor.stats.attack * mult + actor.hero.tier * 4 + (actor.hero.skill === 'nova' ? 14 : 0)) * elMod.mult * debuffMult)
          const raw = Math.round((effAtk * mult + actor.hero.tier * 4 + (actor.hero.skill === 'nova' ? 14 : 0)) * elMod.mult * debuffMult)
          const damage = damageBoss(Math.max(2, raw), cursor)
          attributeBuffDamage(actor, unbuffedRaw, damage)
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'ultimate',
            slotId: actor.slot.id,
            weapon: actor.slot.draft.weapon,
            ultName: ultDef.name,
            damage,
            critical: true,
            resisted: elMod.resisted,
            weakHit: elMod.weakHit,
            paperwork: paperwork || undefined,
            empWeakened: partyEmpWeakenedNow || undefined,
            fearWeakened: partyFearWeakenedNow || undefined,
            ultBefore,
            ultAfter: 0,
            ultGain: 0,
            slotHp: actor.hp,
            shieldAfter: actor.shieldHp,
            bossHp,
            ticker: `⚡ ${labelOf(actor)}: ${ultDef.name} → -${damage} HP${elMod.weakHit ? ' (HEIKKOUS!)' : elMod.resisted ? ' (VASTUSTETTU)' : ''}!`,
          })
          if (actor.slot.draft.weapon === 'relic' && actor.stats.heal > 0) {
            const patient = [...sim].filter((s) => s.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
            if (patient) {
              const healed = Math.min(Math.round(actor.stats.heal * 1.4), patient.maxHp - patient.hp)
              if (healed > 0) {
                patient.hp += healed
                actor.report.healingDone += healed
                timeline.push({
                  id: nextId(),
                  atMs: cursor + 340,
                  kind: 'heal',
                  slotId: actor.slot.id,
                  targetId: patient.slot.id,
                  healed,
                  slotHp: patient.hp,
                  shieldAfter: patient.shieldHp,
                  bossHp,
                })
              }
            }
          }
        }
      } else {
        const executeStrike = (isFollowup, scale = 1) => {
          const webbedNow = actor.webbedTurns > 0
          if (webbedNow && !isFollowup) actor.webbedTurns = Math.max(0, actor.webbedTurns - 1)
          const blindedNow = actor.blindTurns > 0
          if (blindedNow && !isFollowup) actor.blindTurns = Math.max(0, actor.blindTurns - 1)
          const blindMiss = blindedNow && Math.random() < kittCombat.drone_smoke.blindMissChance
          const envMissChance = weatherMissChance(round.weather, round.weatherRules)
          const weatherMiss = !blindMiss && envMissChance > 0 && Math.random() < envMissChance
          if (blindMiss || weatherMiss || missesStrike(actor.stats)) {
            timeline.push({
              id: nextId(), atMs: cursor, kind: 'attack', slotId: actor.slot.id, weapon: actor.slot.draft.weapon,
              ...actor.unitEvent,
              missed: true, blindMiss: blindMiss || undefined, weatherMiss: weatherMiss || undefined, doubleAttack: isFollowup, damage: 0, ultGain: 0, ultAfter: actor.ult,
              webbedTurns: actor.webbedTurns, slotHp: actor.hp, shieldAfter: actor.shieldHp, bossHp,
              ticker: blindMiss
                ? `💨 ${labelOf(actor)} oli sokeutettu (savupommi) ja löi ohi!`
                : weatherMiss
                  ? `${round.weather === 'sunlight' ? '☀️' : '🌪'} ${labelOf(actor)} löi ohi ${round.weather === 'sandstorm' ? 'hiekkamyrskyssä' : round.weather === 'sunlight' ? 'häikäisevässä auringonvalossa' : 'sateessa'}!`
                  : `${labelOf(actor)} löi ohi.`,
            })
            return
          }
          const critPenalty = partyCritReducedNow ? (lilithCombat.blood_blight.critPenaltyMult ?? 0.5) : 1
          const baseCrit = actor.stats.guaranteedCritical ? 100 : Math.min(95, actor.stats.critical * critPenalty)
          const effCrit = actor.stats.guaranteedCritical ? 100 : Math.min(95, (actor.stats.critical + actor.buffCrit) * critPenalty)
          const critRoll = Math.random() * 100
          const critical = critRoll < effCrit
          const critOnlyFromBuff = critical && critRoll >= baseCrit
          const nova = !isFollowup && actor.hero.skill === 'nova' && (actor.hits + 1) % 3 === 0
          actor.hits += 1
          const webMult = webbedNow ? 0.6 : 1
          const empMult = partyEmpWeakenedNow ? kittCombat.emp_pulse.weakenFactor : 1
          const fearMult = partyFearWeakenedNow ? gunslingerCombat.stare_down.fearFactor : 1
          const debuffMult = webMult * empMult * fearMult * elMod.mult * paperworkFactor * scale
          const unbuffedBase = Math.max(2, Math.round((actor.stats.attack + (nova ? 12 + actor.hero.tier * 2 : 0)) * debuffMult))
          const base = Math.max(2, Math.round((actor.stats.attack + actor.buffAtk + (nova ? 12 + actor.hero.tier * 2 : 0)) * debuffMult))
          const unbuffedDmg = critOnlyFromBuff ? unbuffedBase : critical ? Math.round(unbuffedBase * 1.5) : unbuffedBase
          const rawDmg = critical ? Math.round(base * 1.5) : base
          const damage = damageBoss(Math.max(2, isFollowup ? Math.round(rawDmg * 0.8) : rawDmg), cursor)
          attributeBuffDamage(actor, isFollowup ? Math.round(unbuffedDmg * 0.8) : unbuffedDmg, damage)
          const ultBefore = actor.ult
          const ultGain = addUlt(actor, isFollowup ? 15 : critical ? ultGainCrit : ultGainHit)
          if (isFollowup) actor.report.doubleAttacks += 1
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'attack',
            slotId: actor.slot.id,
            weapon: actor.slot.draft.weapon,
            ...actor.unitEvent,
            shieldBash: useShieldBash && !isFollowup,
            taunted: useShieldBash && !isFollowup,
            damage,
            critical,
            doubleAttack: isFollowup,
            resisted: elMod.resisted,
            weakHit: elMod.weakHit,
            paperwork: paperwork || undefined,
            empWeakened: partyEmpWeakenedNow || undefined,
            fearWeakened: partyFearWeakenedNow || undefined,
            nova,
            webbed: webbedNow,
            webbedTurns: actor.webbedTurns,
            ultBefore,
            ultAfter: actor.ult,
            ultGain,
            slotHp: actor.hp,
            shieldAfter: actor.shieldHp,
            bossHp,
            ticker: actor.unit
              ? `${labelOf(actor)}: ${actor.unit.skill} (-${damage} HP)`
              : useShieldBash && !isFollowup
                ? `🛡 ${labelOf(actor)} käytti Kilpi-iskun (-${damage} HP) — AGGRO 1 vuoroksi!`
                : isFollowup
                  ? `⚡ ${labelOf(actor)} TUPLAISKU (-${damage} HP)!`
                  : critical
                    ? `💥 ${labelOf(actor)} KRIITTINEN isku (-${damage} HP)!`
                    : elMod.weakHit
                      ? `✨ ${labelOf(actor)} osui heikkouteen (-${damage} HP)!`
                      : undefined,
          })
        }

        if (actor.unit) castUnit(actor, scale => executeStrike(false, scale))
        else executeStrike(false)

        // Epic+ Double Attack chance!
        if (bossHp > 0 && (actor.stats.doubleAttack ?? 0) > 0 && Math.random() * 100 < actor.stats.doubleAttack) {
          cursor += 880
          executeStrike(true)
        }

        if (actor.slot.draft.weapon === 'relic' && actor.stats.heal > 0) {
          const patient = [...sim].filter((s) => s.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
          if (patient) {
            const healed = Math.min(actor.stats.heal, patient.maxHp - patient.hp)
            if (healed > 0) {
              patient.hp += healed
              actor.report.healingDone += healed
              timeline.push({
                id: nextId(),
                atMs: cursor + 340,
                kind: 'heal',
                slotId: actor.slot.id,
                targetId: patient.slot.id,
                healed,
                slotHp: patient.hp,
                shieldAfter: patient.shieldHp,
                bossHp,
                ticker: `💚 ${labelOf(actor)} paransi: ${labelOf(patient)} +${healed} HP`,
              })
            }
          }
        }
      }

      orbitStrike(cursor + 660)
      cursor += sim.length > 6 ? 2250 : 2850
      if (bossHp <= 0) {
        winner = 'party'
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'boss_down',
          bossHp: 0,
          ticker: `🏆 ${round.bossName} kukistettu — Aarrearkku ilmestyy!`,
        })
        break
      }

    }
    if (startingSide === 'party' && bossHp > 0) takeBossTurn()

    if (sim.every((s) => s.hp <= 0)) {
      winner = 'boss'
      break
    }
  }

  if (!winner) winner = bossHp <= 0 ? 'party' : 'boss'
  const chestDrops = winner === 'party' ? rollChestDrops(round, sim) : []
  for (const drop of chestDrops) {
    const entry = byId.get(drop.slotId)
    if (entry) {
      if (drop.kind === 'hero') entry.report.heroPacksWon += 1
      else entry.report.equipPacksWon += 1
    }
  }

  // Rank participants by total battle contribution (damage + support buff damage + healing + shielding)
  const rankedSim = [...sim].sort((a, b) => contribution(b.report) - contribution(a.report))

  const weatherMultiplier = 1 + weatherDropBonus(round.weather, round.weatherRules)
  const smallPartyGoldMult = sim.length <= 2 ? 0.5 : 1
  const rewards = normalizeBossRewards(round.bossId, round.bossRewards)
  const baseGoldCents = Math.round(rewards.goldReward * 100)
  const goldPotCents = Math.round((baseGoldCents + auras.lootQuantity) * weatherMultiplier * smallPartyGoldMult)
  const combatReport = rankedSim.map(s => {
    s.report.survived = s.hp > 0
    return s.report
  })
  distributeRaidGold(combatReport, goldPotCents, winner === 'party')

  const durationMs = cursor + 1400
  const outcomes = Object.fromEntries(
    sim.map((s) => [
      s.slot.id,
      {
        hp: s.hp,
        ult: s.ult,
        equipPacksWon: s.report.equipPacksWon,
        heroPacksWon: s.report.heroPacksWon,
        heroPackIds: chestDrops.filter(drop => drop.slotId === s.slot.id && drop.kind === 'hero').map(drop => drop.packId),
        goldWon: s.report.goldWon ?? 0,
      },
    ]),
  )
  if (round.bossId === 'iki-turso' || round.bossId === 'kalma' || round.bossId === 'kitt' || round.bossId === 'sandworm' || round.bossId === 'gunslinger' || round.bossId === 'lilith' || round.bossId === 'godzilla' || round.bossId === 'muumipappa' || round.bossId === 'wow-player' || round.bossId === 'minotaur' || round.bossId === 'kela' || isMimic) timeline.sort((a, b) => a.atMs - b.atMs)
  return { timeline, durationMs, winner, bossHp, outcomes, chestDrops, combatReport }
}

/**
 * Runtime-agnostic workshop engine backed by an async storage adapter.
 * @param {{ storage: any, playWindowMs?: number, rewardWindowMs?: number, onBroadcast?: ((pub: any) => void) | null, allowPreviewBosses?: boolean, showcase?: boolean, chatDrops?: boolean, onDungeonNotice?: ((text: string) => unknown) | null, onRaidNotice?: ((text: string) => unknown) | null }} options
 */
export function createWorkshopEngine({
  storage,
  playWindowMs = 600000,
  rewardWindowMs = 120000,
  onBroadcast = null,
  allowPreviewBosses = false,
  showcase = false,
  chatDrops = false,
  onDungeonNotice = null,
  onRaidNotice = null,
}) {
  const selectableBossId = allowPreviewBosses ? raidBossId : liveRaidBossId
  function raidArrivalNotice(round, secs) {
    // Disguise Mimic as Onnenpotti on arrival so chatters cannot tell them apart before reveal.
    if (round.bossId === 'mimic' || round.bossId === 'jackpot') {
      return `🎰 ONNENPOTTI SAAPUI! Kirjoita !join chattiin (${secs}s aikaa) tai valitse korttisi: https://pirstale.omaquu.com/play/#battle`
    }
    return `⚔️ BOSSI SAAPUI: ${round.bossName}! Kirjoita !join chattiin (${secs}s aikaa) tai valitse korttisi: https://pirstale.omaquu.com/play/#battle`
  }
  function rewardPhase(previous, now) {
    const round = { ...previous, phase: 'REWARD', startedAt: now }
    const reportAt = podiumStartsAt(round)
    return { ...round, phaseEndsAt: (Number.isFinite(reportAt) ? reportAt : now) + rewardWindowMs }
  }

  async function loadTable(now) {
    const saved = await storage.getTable()
    if (saved && saved.version === 6 && saved.round) {
      if (saved.rules?.bosses && saved.rules.packRelease !== packRelease) {
        saved.rules = readGameRules(saved.rules)
      }
      // Preserve recruited cards. Already-resolved legacy battles must settle their recorded payouts.
      if ((saved.round.phase === 'IDLE' || saved.round.phase === 'PLAY_CARD') && selectableBossId(saved.round.bossId) !== saved.round.bossId) {
        const previous = saved.round
        const bossId = nextScheduledBoss(saved.rules?.bosses)
        const base = makeIdleRound(bossId, bossBalanceFor(saved.rules?.bosses, bossId))
        const hp = previous.phase === 'PLAY_CARD' ? bossHpFor(base.bossId, previous.slots.length, base.bossBalance) : base.bossHp
        const round = { ...previous, bossId: base.bossId, bossName: base.bossName, bossResistances: base.bossResistances,
          bossWeaknesses: base.bossWeaknesses, bossBalance: base.bossBalance, bossMaxHp: hp, bossHp: hp, winner: base.winner, defeatedAt: undefined }
        return saveTable({ pendingOutcomes: {}, repairShopProfiles: [], waitlist: [], ...saved, bossId: base.bossId, round })
      }
      const state = { pendingOutcomes: {}, repairShopProfiles: [], waitlist: [], ...saved }
      if (selectableBossId(state.bossId) === state.bossId) return state
      const bossId = selectableBossId(state.round.bossId) === state.round.bossId ? state.round.bossId : nextScheduledBoss(state.rules?.bosses)
      return saveTable({ ...state, bossId })
    }
    const fresh = makeInitialTableState(now)
    await storage.setTable(fresh)
    return fresh
  }

  async function saveTable(next, bump = true) {
    const updated = bump ? { ...next, revision: (next.revision ?? 0) + 1 } : next
    await storage.setTable(updated)
    if (bump && onBroadcast) onBroadcast(publicTableState(updated))
    return updated
  }

  async function getProfile(key) {
    return normalizeProfile(await storage.getProfile(key))
  }

  // A queued card is reserved by hero ID and generation. An offline player can
  // be seated; ownership, repairs and durability are checked when the boss arrives.
  async function seatWaitingPlayers(round, waitlist) {
    // Onnenpotti is opt-in: queued cards wait for the next regular boss instead.
    if (round.bossId === SURPRISE_RAID_BOSS) return { round, waitlist }
    const slots = []
    let index = 0
    while (index < waitlist.length && slots.length < MAX_RAID_SLOTS) {
      const queued = waitlist[index++]
      if (raidUnit43(queued.draft.hero)) {
        // Unlike Hero equipment this permanent album card cannot be traded,
        // broken or trained away while the queue reservation exists.
        if (regularRaid43(round)) slots.push(queued)
        continue
      }
      const profile = await getProfile(queued.profile)
      const row = profile.heroes.find(r => r.hero.id === queued.draft.hero.id)
      if (!row || row.condition.generation !== queued.condition.generation ||
          (row.condition.repairingRounds ?? 0) > 0 ||
          (row.condition.spent ?? 0) >= maxUsesForTier(row.hero.tier)) continue
      const view = conditionOf(queued.draft, row.condition, round.catalogRules ?? defaultCatalogRules)
      slots.push({ ...queued, draft: { ...queued.draft, appearance: row.draft.appearance }, condition: row.condition,
        maxHp: view.maximum, startHp: view.hp, startUlt: view.ult })
    }
    const hp = slots.length ? bossHpFor(round.bossId, slots.length, round.bossBalance, round.bossRewards) : round.bossMaxHp
    return { round: { ...round, slots, bossMaxHp: hp, bossHp: hp }, waitlist: waitlist.slice(index) }
  }

  async function beginBattle(state, now) {
    if (!state.round.slots.length) {
      const bossId = selectableBossId(state.bossId)
      const round = makeIdleRound(bossId, bossBalanceFor(state.rules?.bosses, bossId))
      return saveTable({ ...state, bossId: round.bossId, round, pendingOutcomes: {} }, true)
    }
    const { timeline, durationMs, winner, bossHp, outcomes, chestDrops, combatReport } = resolveBattle(state.round)
    const next = {
      ...state,
      pendingOutcomes: outcomes,
      round: {
        ...state.round,
        phase: 'REVEAL_AND_BATTLE',
        startedAt: now,
        defeatedAt: winner === 'party' ? now + (timeline.find(event => event.kind === 'boss_down')?.atMs ?? durationMs) : undefined,
        phaseEndsAt: now + durationMs,
        winner,
        bossHp,
        timeline,
        chestDrops,
        combatReport,
      },
    }
    return saveTable(next, true)
  }

  async function settleBattle(state, now) {
    const round = state.round
    if (round.phase !== 'REVEAL_AND_BATTLE') return state
    let nextState = state
    const outcomes = state.pendingOutcomes ?? {}

    for (const slot of round.slots) {
      if (slot.bot || !isKey(slot.profile)) continue
      const profile = await getProfile(slot.profile)
      if (profile.lastSettledRoundId === round.id) continue
      const heroId = slot.draft.hero?.id ?? 'starter'
      const unit = raidUnit43(slot.draft.hero)
      const row = unit ? null : profile.heroes.find(r => r.hero.id === heroId)
      if (unit ? !regularRaid43(round) || !outcomes[slot.id] : !row) continue
      const outcome = outcomes[slot.id] ?? { hp: slot.startHp, ult: slot.startUlt, equipPacksWon: 0, heroPacksWon: 0, goldWon: 0 }
      const tierMax = unit ? Infinity : maxUsesForTier(row.hero.tier)
      // A Kätkö print only occupies the seat. Never write it into a Hero row,
      // consume the active Hero's durability, or carry an ultimate between raids.
      const nextCondition = unit ? null : {
        ...row.condition,
        wounds: 0,
        spent: Number.isFinite(tierMax) && outcome.spendsDurability !== false ? Math.min(tierMax, (row.condition.spent ?? 0) + 1) : (row.condition.spent ?? 0),
        fallen: false,
        ult: outcome.ult,
      }
      const heroPackInventory = { ...profile.heroPackInventory }
      for (const id of outcome.heroPackIds ?? []) heroPackInventory[id] = (heroPackInventory[id] ?? 0) + 1
      const nextHeroPackInventory = outcome.heroPackIds ? heroPackInventory
        : grantHeroPacks(heroPackInventory, outcome.heroPacksWon ?? 0, Math.random, round.catalogRules ?? defaultCatalogRules)
      const rewardParts = []
      if ((outcome.goldWon ?? 0) > 0) rewardParts.push(`+${formatGoldFi(outcome.goldWon)}`)
      if ((outcome.equipPacksWon ?? 0) > 0) rewardParts.push(`+${outcome.equipPacksWon} varustepakka`)
      const heroPacksCount = outcome.heroPackIds ? outcome.heroPackIds.length : (outcome.heroPacksWon ?? 0)
      if (heroPacksCount > 0) rewardParts.push(`+${heroPacksCount} hahmopakka`)
      if (outcome.gearWon?.length) rewardParts.push(`+${outcome.gearWon.length} varuste`)
      const wonRaid = round.winner === 'party'
      const nextProfile = appendActivity({
        ...profile,
        lastSettledRoundId: round.id,
        packs: profile.packs + (outcome.equipPacksWon ?? 0),
        heroPackInventory: nextHeroPackInventory,
        gold: roundGold((profile.gold ?? 0) + (outcome.goldWon ?? 0)),
        ...(outcome.gearWon?.length ? { gearStock: addGear(profile.gearStock ?? {}, outcome.gearWon) } : {}),
        ...(unit ? {} : {
          condition: profile.active === heroId ? nextCondition : profile.condition,
          heroes: profile.heroes.map((r) => (r.hero.id === heroId ? { ...r, condition: nextCondition } : r)),
        }),
      }, {
        category: 'battle',
        icon: round.bossId === 'jackpot' ? '🎰' : wonRaid ? '🏆' : '💀',
        title: round.bossId === 'jackpot'
          ? `Onnenpotti-raidi päättyi${rewardParts.length ? ` (${rewardParts.join(', ')})` : ''}`
          : wonRaid
            ? `Bossiraidi voitettu: ${round.bossName}`
            : `Bossiraidi hävitty: ${round.bossName}`,
        detail: `${unit?.name ?? row.hero.name}${rewardParts.length ? ` · ${rewardParts.join(', ')}` : ''}`,
        offline: true,
      }, now)
      await storage.setProfile(slot.profile, nextProfile)
      if (!unit && (nextState.draft?.hero?.id === heroId || (heroId === 'starter' && !nextState.draft?.hero))) {
        nextState = { ...nextState, condition: nextCondition }
      }
    }

    // Tick down Repair Shop progress across all profiles with cards currently in the shop (1 full boss battle = -1 round & +1 durability!)
    const shopList = Array.isArray(nextState.repairShopProfiles) ? nextState.repairShopProfiles : []
    const stillRepairing = []
    for (const profKey of shopList) {
      if (!isKey(profKey)) continue
      const profile = await getProfile(profKey)
      let changed = false
      let anyLeft = false
      const nextHeroes = profile.heroes.map((r) => {
        const rem = r.condition.repairingRounds ?? 0
        if (rem <= 0) return r
        changed = true
        const nextRem = Math.max(0, rem - 1)
        const nextSpent = Math.max(0, (r.condition.spent ?? 0) - 1)
        if (nextRem > 0) anyLeft = true
        return {
          ...r,
          condition: {
            ...r.condition,
            wounds: 0,
            fallen: false,
            spent: nextSpent,
            repairingRounds: nextRem,
            repairingTotal: nextRem > 0 ? (r.condition.repairingTotal ?? rem) : 0,
          },
        }
      })
      if (changed) {
        const finishedNames = nextHeroes
          .filter((r, i) => (profile.heroes[i]?.condition?.repairingRounds ?? 0) > 0 && (r.condition.repairingRounds ?? 0) === 0)
          .map((r) => r.hero.name)
        const activeRow = nextHeroes.find((r) => r.hero.id === profile.active) ?? nextHeroes[0]
        let updatedRepairProfile = {
          ...profile,
          condition: activeRow.condition,
          heroes: nextHeroes,
        }
        if (finishedNames.length) {
          updatedRepairProfile = appendActivity(updatedRepairProfile, {
            category: 'battle',
            icon: '🔧',
            title: `Korjaamo valmis: ${finishedNames.join(', ')}`,
            detail: 'Kortti on taas taistelukunnossa.',
            offline: true,
          }, now)
        }
        await storage.setProfile(profKey, updatedRepairProfile)
      }
      if (anyLeft) stillRepairing.push(profKey)
    }

    const raidVictory = round.winner === 'party' && round.bossId !== 'jackpot'
    const bossStats = recordBossOutcome(nextState.bossStats, round, now)
    const saved = await saveTable(
      {
        ...nextState,
        bossStats,
        ...(raidVictory ? { lastRaidWinAt: now } : {}),
        pendingOutcomes: {},
        repairShopProfiles: stillRepairing,
        round: rewardPhase(round, now),
      },
      true,
    )
    if (onRaidNotice) {
      if (round.bossId === 'jackpot') {
        const msg = round.winner === 'party'
          ? `🎰 ONNENPOTTI-RAIDI PÄÄTTYI! Voitot jaettu osallistujille (${round.slots.length} sankaria)!`
          : `🎰 ONNENPOTTI-RAIDI jäi tyhjäksi tällä kertaa (${round.slots.length} osallistujaa).`
        void Promise.resolve(onRaidNotice(msg)).catch(() => {})
      } else if (raidVictory) {
        const boost = normalizeSlotBoost(nextState.rules?.casino?.slotBoost)
        if (boost.bossWinMultiplier > 1 && boost.bossWinMinutes > 0) {
          void Promise.resolve(onRaidNotice(
            `🏆 BOSSI ${round.bossName} VOITETTU! 🎰 Kasinon Onnenpotissa nyt ${boost.bossWinMultiplier}× voittomahdollisuudet seuraavat ${boost.bossWinMinutes} min! Pyöräytä nyt: https://pirstale.omaquu.com/play/#slots`,
          )).catch(() => {})
        } else {
          void Promise.resolve(onRaidNotice(
            `🏆 BOSSI ${round.bossName} VOITETTU! Palkinnot jaettu ${round.slots.length} sankarille! https://pirstale.omaquu.com/play/#battle`,
          )).catch(() => {})
        }
      } else {
        const hpLeft = Math.max(1, Math.round(round.bossHp ?? 0))
        const hpMax = Math.max(1, Math.round(round.bossMaxHp ?? 1))
        void Promise.resolve(onRaidNotice(
          `💀 TAPPIO! ${round.bossName} kukisti kaikki ${round.slots.length} sankaria (bossille jäi ${hpLeft}/${hpMax} HP). Korjaa korttisi ja kokeile seuraavassa raidissa: https://pirstale.omaquu.com/play/#battle`,
        )).catch(() => {})
      }
    }
    return saved
  }

  const isGearItem = (packId) => allConsumables.some((entry) => entry.id === packId)

  function deliverListingItem(targetProfile, listing, isSale, transferMeta = null) {
    const nextTarget = { ...targetProfile, heroPackInventory: { ...targetProfile.heroPackInventory } }
    if (listing.escrow) {
      const card = listing.escrow
      if (nextTarget.heroes.some(({ hero }) => hero.id === card.hero.id)) return null
      let nextCard = card
      if (isSale) {
        const nextHero = transferMeta ? appendCardTransfer(card.hero, transferMeta) : card.hero
        nextCard = { ...card, hero: nextHero, draft: { ...card.draft, hero: nextHero, player: '' } }
      }
      Object.assign(nextTarget, replaceHeroes(targetProfile, [...nextTarget.heroes, nextCard]))
    } else if (listing.awakenedGear) {
      const aw = listing.awakenedGear
      const existing = sanitizeAwakenedGearList(targetProfile.awakenedGear)
      if (existing.some((entry) => entry.id === aw.id)) return null
      nextTarget.awakenedGear = [...existing, aw]
    } else if (isGearItem(listing.packId)) {
      nextTarget.gearStock = addGear(targetProfile.gearStock, [listing.packId])
    } else if (listing.packId === equipmentPack.id) {
      nextTarget.packs = (nextTarget.packs ?? 0) + 1
    } else {
      nextTarget.heroPackInventory[listing.packId] = (nextTarget.heroPackInventory[listing.packId] ?? 0) + 1
    }
    return nextTarget
  }

  function describeListingForLog(listing) {
    if (listing.escrow?.hero) {
      return {
        itemKind: 'card',
        itemName: listing.escrow.hero.name || 'Hahmokortti',
        tier: listing.escrow.hero.tier,
      }
    }
    const gear = allConsumables.find((entry) => entry.id === listing.packId)
    if (gear) {
      return {
        itemKind: 'gear',
        itemName: gear.label,
        tier: itemTier(gear.id).tier,
      }
    }
    const pack = findShopPack(listing.packId)
    return {
      itemKind: 'pack',
      itemName: pack?.name || listing.packId,
    }
  }

  function cleanActorName(raw, fallback) {
    const cleaned = String(raw ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 25)
    return cleaned || fallback
  }

  async function settleExpiredAuctions(now) {
    if (!storage.listExpiredAuctions || !storage.commitEconomy) return
    const expired = await storage.listExpiredAuctions(now)
    for (const listing of expired) {
      if (listing.mode !== 'auction' || !listing.expiresAt || listing.expiresAt > now) continue
      if (listing.bidder && listing.bidCents > 0) {
        const seller = await getProfile(listing.seller)
        const bidder = await getProfile(listing.bidder)
        const bidderDisplay = cleanActorName(listing.bidderName || bidder.player || bidder.ownDraft?.player, 'Voittaja')
        const sellerDisplay = cleanActorName(listing.sellerName || seller.player || seller.ownDraft?.player, 'Myyjä')
        const awardedBidder = deliverListingItem(bidder, listing, true, {
          toOwner: bidderDisplay,
          fromOwner: sellerDisplay,
          event: 'auction',
          at: now,
          priceCents: listing.bidCents,
        })
        const tax = Math.round(listing.bidCents * marketTaxPercent / 100)
        const itemDesc = describeListingForLog(listing)
        const sellerUpdated = awardedBidder
          ? appendActivity(
              { ...seller, gold: roundGold(seller.gold + (listing.bidCents - tax) / 100) },
              {
                category: 'market',
                icon: '💰',
                title: `Huutokauppa myyty: ${itemDesc.itemName}`,
                detail: `+${formatCentsFi(listing.bidCents - tax)} (veron jälkeen) · Ostaja: ${cleanActorName(listing.bidderName || bidder.player || bidder.ownDraft?.player, 'Voittaja')}`,
                offline: true,
              },
              now,
            )
          : appendActivity(deliverListingItem(seller, listing, false) ?? seller, {
              category: 'market',
              icon: '↩️',
              title: `Huutokauppa palautui: ${itemDesc.itemName}`,
              offline: true,
            }, now)
        const bidderUpdated = awardedBidder
          ? appendActivity(awardedBidder, {
              category: 'market',
              icon: '🔨',
              title: `Voitit huutokaupan: ${itemDesc.itemName}`,
              detail: `Hinta ${formatCentsFi(listing.bidCents)} · Lisätty varastoon`,
              offline: true,
            }, now)
          : appendActivity(
              { ...bidder, gold: roundGold(bidder.gold + listing.bidCents / 100) },
              {
                category: 'market',
                icon: '🪙',
                title: `Huutokauppatarjous palautettiin: ${itemDesc.itemName}`,
                detail: `+${formatCentsFi(listing.bidCents)}`,
                offline: true,
              },
              now,
            )
        const profiles = [
          [listing.seller, sellerUpdated],
          [listing.bidder, bidderUpdated],
        ]
        const marketLogEntry = awardedBidder
          ? {
              id: nextId(),
              at: now,
              event: 'sold',
              mode: 'auction',
              packId: listing.packId,
              ...describeListingForLog(listing),
              priceCents: listing.bidCents,
              actor: cleanActorName(listing.bidderName || bidder.player || bidder.ownDraft?.player, 'Voittaja'),
              sellerName: cleanActorName(listing.sellerName || seller.player || seller.ownDraft?.player, 'Myyjä'),
            }
          : undefined
        await storage.commitEconomy({
          profiles,
          listingToRemove: listing.id,
          receipt: { key: listing.seller, action: `settle:${listing.id}`, result: { kind: 'auction_settled', listingId: listing.id, bidCents: listing.bidCents } },
          marketLogEntry,
        })
      } else {
        const seller = await getProfile(listing.seller)
        const itemDesc = describeListingForLog(listing)
        const returned = appendActivity(deliverListingItem(seller, listing, false) ?? seller, {
          category: 'market',
          icon: '⌛',
          title: `Huutokauppa päättyi ilman tarjouksia: ${itemDesc.itemName}`,
          detail: 'Kohde palautettiin varastoosi.',
          offline: true,
        }, now)
        await storage.commitEconomy({
          profiles: [[listing.seller, returned]],
          listingToRemove: listing.id,
          receipt: { key: listing.seller, action: `settle:${listing.id}`, result: { kind: 'auction_expired', listingId: listing.id } },
        })
      }
    }
  }

  async function reconcile(now = Date.now()) {
    await settleExpiredAuctions(now)
    let state = await loadTable(now)
    const previousId = state.round.id
    const previousPhase = state.round.phase
    if (state.round.phase === 'PLAY_CARD' && state.round.phaseEndsAt > 0 && now >= state.round.phaseEndsAt) {
      state = await beginBattle(state, now)
    }
    if (state.round.phase === 'REVEAL_AND_BATTLE' && state.round.phaseEndsAt > 0 && now >= state.round.phaseEndsAt) {
      state = await settleBattle(state, now)
    }
    if (state.round.phase === 'REWARD' && state.round.phaseEndsAt > 0 && now >= state.round.phaseEndsAt) {
      // After a surprise raid the table shows the rotation boss that comes next.
      const bossId = state.bossId === SURPRISE_RAID_BOSS
        ? rotationBossForHour(state.rules?.bosses, state.scheduledBossId, state.run, Math.floor(now / bossHourMs) + 1, state.heldBossId)
        : selectableBossId(state.bossId)
      const idle = makeIdleRound(bossId, bossBalanceFor(state.rules?.bosses, bossId))
      const won = state.round.winner === 'party' && state.round.bossId === idle.bossId
      const raidVictory = state.round.winner === 'party' && state.round.bossId !== 'jackpot'
      state = await saveTable({
        ...state,
        bossId: idle.bossId,
        bossHour: Math.max(state.bossHour ?? -1, Math.floor(now / bossHourMs)),
        pendingOutcomes: {},
        lastRaidEndedAt: now,
        ...(raidVictory ? { lastRaidWinAt: now } : {}),
        round: won ? { ...idle, winner: 'party', bossHp: 0, defeatedAt: state.round.defeatedAt ?? state.round.startedAt } : idle,
      }, true)
    }
    const dungeonBusy = Boolean(state.dungeon && ['recruiting', 'running', 'finished'].includes(state.dungeon.phase))
      || (Number.isFinite(state.lastDungeonEndedAt) && now < state.lastDungeonEndedAt + 300000)
    const raidCooldownActive = Number.isFinite(state.lastRaidEndedAt) && now < state.lastRaidEndedAt + bossCooldownMs
    const hour = Math.floor(now / bossHourMs)
    if (!dungeonBusy && !raidCooldownActive && state.round.phase === 'IDLE' && (state.bossHour === undefined || state.bossHour < hour)) {
      const queuedBoss = isOfficialRaidBoss(state.nextBossId) ? state.nextBossId : null
      const previousScheduled = state.scheduledBossId ?? state.bossId
      const nextRegularBoss = queuedBoss ?? rotationBossForHour(state.rules?.bosses, previousScheduled, state.run, hour, state.heldBossId)
      // A surprise raid is inserted before the rotation boss, which then arrives the hour after.
      const surprise = !queuedBoss && !state.surpriseRaidInserted && nextRegularBoss !== SURPRISE_RAID_BOSS &&
        Math.random() < surpriseChanceFor(state.rules?.bosses)
      const bossId = surprise ? SURPRISE_RAID_BOSS : nextRegularBoss
      const balance = bossBalanceFor(state.rules?.bosses, bossId)
      const rewards = bossRewardsFor(state.rules?.bosses, bossId)
      const seasonPacks = seasonPacksFor(state.rules?.bosses)
      const weatherRules = weatherRulesFor(state.rules?.bosses)
      const boundary = hour * bossHourMs
      const delayedByCooldown = Number.isFinite(state.lastRaidEndedAt) && state.lastRaidEndedAt + bossCooldownMs > boundary
      const deferred = (state.round.id !== previousId && previousPhase === 'REWARD' && now - boundary < playWindowMs) || delayedByCooldown
      // Always grant a full recruitment window if an hourly boss arrived late (e.g. offline/restart/dungeon/cooldown),
      // so the boss never flashes in and disappears instantly!
      const starts = deferred || now >= boundary + playWindowMs ? now : boundary
      const round = recruitmentRound(bossId, starts, playWindowMs, balance, state.rules?.catalog, rewards, seasonPacks, true, weatherRules, state.rules?.bosses)
      const placed = round.phase === 'PLAY_CARD' && state.waitlist.length
        ? await seatWaitingPlayers(round, state.waitlist) : { round, waitlist: state.waitlist }
      state = await saveTable({ ...state, bossHour: hour, bossId, scheduledBossId: surprise ? previousScheduled : bossId,
        surpriseRaidInserted: surprise, heldBossId: surprise ? nextRegularBoss : undefined, nextBossId: undefined, ...placed })
      if (placed.round.phase === 'PLAY_CARD' && onRaidNotice) {
        const secs = Math.max(1, Math.ceil((placed.round.phaseEndsAt - now) / 1000))
        void Promise.resolve(onRaidNotice(raidArrivalNotice(placed.round, secs))).catch(() => {})
      }
    }
    if (state.dungeon) {
      const prevPhase = state.dungeon.phase
      const rec = await reconcileDungeon(state.dungeon, now, {
        getProfile,
        setProfile: (key, profile) => storage.setProfile(key, profile),
        pick: max => Math.floor(Math.random() * max),
        onNotice: onDungeonNotice,
      })
      if (rec.changed) {
        const justFinished = prevPhase === 'running' && rec.dungeon?.phase === 'finished'
        state = await saveTable({
          ...state,
          dungeon: rec.dungeon,
          ...(justFinished ? { lastDungeonEndedAt: now } : {}),
        }, true)
      }
    }
    return state
  }

  const chatRateLimit = new Map()
  let memoryChatMessages = []
  const CHAT_CHANNELS = new Set(['general', 'guild', 'party'])
  const CHAT_NAME_COLORS = ['#e8b85c', '#e07b6b', '#b388ff', '#67d59b', '#6bc4f5', '#e882b4', '#f2a65a', '#7ce0d3']
  const CHAT_COOLDOWN_MS = 1200
  const CHAT_MAX_LEN = 240
  const CHAT_MAX_KEEP = 180

  function chatColorFor(key) {
    let hash = 0
    for (let i = 0; i < key.length; i++) hash = ((hash * 31) + key.charCodeAt(i)) >>> 0
    return CHAT_NAME_COLORS[hash % CHAT_NAME_COLORS.length]
  }

  function sanitizeChatText(raw) {
    if (typeof raw !== 'string') return ''
    return raw.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_LEN)
  }

  function sanitizeChatName(raw) {
    if (typeof raw !== 'string') return ''
    return raw.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 24)
  }

  async function handleRequest({ method, query, input, actorProfile = undefined, canModeratePlayers = false }) {
    const now = Date.now()
    if (storage.getPlayerBan && (query.has('duels') || (!query.has('admin') && !query.has('admin_rules')))) {
      const keys = actorProfile ? [actorProfile] : new Set([input?.profile, query.get('profile')])
      for (const key of keys) {
        if (isKey(key) && await storage.getPlayerBan(key)) return { status: 403, body: { error: 'player_banned' } }
      }
    }
    if (query.has('duels')) {
      const saved = await storage.getTable?.()
      return handleDuels({method,query,input}, storage, getProfile, now, saved?.rules?.catalog)
    }
    if (query.has('chat')) {
      if (method === 'GET') {
        const all = storage.listChatMessages ? await storage.listChatMessages() : memoryChatMessages
        const channel = query.get('channel')
        const messages = channel && CHAT_CHANNELS.has(channel)
          ? all.filter((m) => m && m.channel === channel)
          : all
        return { status: 200, body: { messages, now } }
      }
      if (method === 'POST') {
        const senderKey = actorProfile ?? input?.profile
        if (!isKey(senderKey)) return { status: 401, body: { error: 'Kirjaudu sisään lähettääksesi viestejä.' } }
        const text = sanitizeChatText(input?.text)
        if (!text) return { status: 400, body: { error: 'Viesti ei voi olla tyhjä.' } }
        const rawChannel = typeof input?.channel === 'string' ? input.channel : 'general'
        const channel = CHAT_CHANNELS.has(rawChannel) ? rawChannel : 'general'
        const lastAt = chatRateLimit.get(senderKey) ?? 0
        if (now - lastAt < CHAT_COOLDOWN_MS) {
          return { status: 429, body: { error: 'Odota hetki ennen seuraavaa viestiä.' } }
        }
        chatRateLimit.set(senderKey, now)
        const profile = await getProfile(senderKey)
        const fallbackHeroName = profile?.heroes?.find((h) => h?.draft?.player)?.draft?.player
        const name = sanitizeChatName(input?.name) || sanitizeChatName(profile?.player) || sanitizeChatName(fallbackHeroName) || 'Pelaaja'
        const entry = {
          id: crypto.randomUUID(),
          channel,
          profile: senderKey,
          name,
          color: chatColorFor(senderKey),
          text,
          at: now,
        }
        const messages = storage.appendChatMessage
          ? await storage.appendChatMessage(entry)
          : (memoryChatMessages = [...memoryChatMessages, entry].slice(-CHAT_MAX_KEEP))
        return { status: 200, body: { ok: true, message: entry, messages, now } }
      }
      return { status: 405, headers: { Allow: 'GET, POST' } }
    }
    let state = await reconcile(now)
    if (query.has('dungeon')) {
      return handleDungeonRequest({
        method,
        input,
        actorProfile,
        requestingProfile: input?.profile ?? query.get('profile'),
        now,
        state,
        saveState: saveTable,
        getProfile,
        setProfile: (key, profile) => storage.setProfile(key, profile),
        isBanned: key => storage.getPlayerBan ? storage.getPlayerBan(key) : false,
        onNotice: onDungeonNotice,
      })
    }
    const catalogRules = state.rules?.catalog ?? defaultCatalogRules
    const requestingProfile = input?.profile ?? query.get('profile')
    const ensuredGlobal = ensureGlobalMirellaQuest(state.globalMirellaQuest, now)
    if (ensuredGlobal.changed) {
      state = await saveTable({ ...state, globalMirellaQuest: ensuredGlobal.state }, false)
    }
    const privateData = profile => ({...profileData(profile, catalogRules, requestingProfile, now, state.globalMirellaQuest), reservedRaidIds: [...reservedRaidHeroes(state, requestingProfile)]})
    const respond = (privateState = {}) => ({
      status: 200,
      body: {
        ...publicTableState(state, now),
        ...privateState,
        ...(Object.hasOwn(privateState, 'ownDraft')
          ? {
              ownSlotId: state.round.slots.find(s => s.profile === requestingProfile)?.id ?? null,
              ownQueuePosition: state.waitlist.findIndex(s => s.profile === requestingProfile) + 1 || null,
            }
          : {}),
      },
    })

    if (query.has('admin_rules')) {
      if (method !== 'POST') return { status: 405, headers: { Allow: 'POST' } }
      const currentRules = readGameRules(state.rules)
      if (input?.expectedRevision !== undefined && !Number.isSafeInteger(input.expectedRevision)) {
        return { status: 400, body: { error: 'Virheellinen sääntöversio.' } }
      }
      if (input?.expectedRevision !== undefined && input.expectedRevision !== currentRules.revision) {
        return { status: 409, body: { error: 'Pelisääntöjä muutettiin toisessa näkymässä. Lataa uusimmat asetukset.', rules: currentRules } }
      }
      let rules
      try {
        rules = updateGameRules(currentRules, input)
      } catch (error) {
        return { status: 400, body: { error: error.message } }
      }
      await saveTable({ ...state, rules }, true)
      return { status: 200, body: { rules } }
    }

    // Streamer Admin API (?admin=1)
    if (query.has('admin')) {
      if (method === 'GET') {
        if (query.has('targetProfile')) {
          const id = query.get('targetProfile')
          if (!isKey(id)) return { status: 400 }
          const saved = await storage.getProfile(id)
          if (!saved) return { status: 404, body: { error: 'Pelaajan profiilia ei löytynyt.' } }
          const profile = normalizeProfile(saved)
          return { status: 200, body: {
            ...profileData(profile, catalogRules),
            lastSeenAt: await storage.getAttendance?.(id),
            player: profile.player,
          } }
        }
        const rawProfiles = storage.listProfiles ? await storage.listProfiles() : []
        const inRaidIds = new Set((state.round?.slots ?? []).map((s) => s?.profile).filter(Boolean))
        const profiles = rawProfiles.map((p) => {
          if (!p || typeof p !== 'object') return p
          let activeHero = p.activeHero ?? null
          if (!activeHero && Array.isArray(p.heroes) && p.heroes.length > 0) {
            const chosen = p.heroes.find((r) => r?.hero?.id === p.active) ?? p.heroes[0]
            if (chosen?.hero && chosen?.draft) {
              activeHero = { hero: chosen.hero, draft: chosen.draft, condition: chosen.condition ?? freshCondition }
            }
          }
          const gearTotal = typeof p.gearTotal === 'number'
            ? p.gearTotal
            : Object.values(p.gearStock ?? {}).reduce((sum, v) => sum + Math.max(0, Number(v) || 0), 0)
          return {
            id: p.id,
            player: p.player,
            heroCount: p.heroCount ?? (Array.isArray(p.heroes) ? p.heroes.length : 0),
            packs: p.packs ?? 0,
            characterPacks: p.characterPacks ?? 0,
            personalChests: p.personalChests ?? 0,
            gearTotal,
            gold: p.gold ?? 0,
            updatedAt: p.updatedAt ?? p.lastSeenAt ?? null,
            lastSeenAt: p.lastSeenAt ?? p.updatedAt ?? null,
            bannedAt: p.bannedAt ?? null,
            deleted: Boolean(p.deleted),
            inRaid: inRaidIds.has(p.id),
            activeHero,
          }
        })
        return {
          status: 200,
          body: {
            table: publicTableState(state),
            rules: readGameRules(state.rules),
            bosses: Object.values(officialRaidBosses),
            bossStats: state.bossStats ?? {},
            weapons,
            equipment: collection,
            profiles,
            playerModeration: canModeratePlayers && Boolean(storage.moderatePlayer),
          },
        }
      }
      if (method === 'POST') {
        const action = input?.action
        if (action === 'ban_player' || action === 'unban_player' || action === 'delete_player') {
          const id = input?.targetProfile
          if (!isKey(id) || (id === actorProfile && action !== 'unban_player')) {
            return { status: 400, body: { error: 'Valitse toinen pelaajaprofiili.' } }
          }
          if (!storage.moderatePlayer) return { status: 501, body: { error: 'Pelaajien ylläpito edellyttää palvelinyhteyttä.' } }
          const saved = await storage.getProfile(id)
          const ban = await storage.getPlayerBan(id)
          if (!saved && !ban) return { status: 404, body: { error: 'Pelaajan profiilia ei löytynyt.' } }
          const name = saved?.player || selected(normalizeProfile(saved))?.draft.player || ban?.name || 'Pelaaja'
          let next = { ...state, revision: (state.revision ?? 0) + 1, waitlist: state.waitlist.filter(spot => spot.profile !== id),
            repairShopProfiles: action === 'delete_player' ? state.repairShopProfiles.filter(key => key !== id) : state.repairShopProfiles }
          if (state.round.phase === 'PLAY_CARD' && state.round.slots.some(slot => slot.profile === id)) {
            const slots = state.round.slots.filter(slot => slot.profile !== id)
            const max = bossHpFor(state.round.bossId, slots.length, state.round.bossBalance, state.round.bossRewards)
            next = { ...next, round: { ...state.round, slots, bossHp: max, bossMaxHp: max } }
          } else if (action === 'delete_player' && state.round.slots.some(slot => slot.profile === id)) {
            const slots = state.round.slots.map(slot => slot.profile === id ? { ...slot, profile: null, bot: true } : slot)
            next = { ...next, round: { ...state.round, slots } }
          }
          await storage.moderatePlayer(action, id, name, next, now)
          if (action !== 'unban_player') onBroadcast?.(publicTableState(next, now))
          return { status: 200, body: { ok: true } }
        }
        if (action === 'open_raid') {
          const bossId = selectableBossId(input?.bossId ?? state.bossId)
          const balance = bossBalanceFor(state.rules?.bosses, bossId)
          const rewards = bossRewardsFor(state.rules?.bosses, bossId)
          const seasonPacks = seasonPacksFor(state.rules?.bosses)
          const weatherRules = weatherRulesFor(state.rules?.bosses)
          const round = recruitmentRound(bossId, now, playWindowMs, balance, catalogRules, rewards, seasonPacks, false, weatherRules, state.rules?.bosses)
          const placed = state.waitlist.length ? await seatWaitingPlayers(round, state.waitlist) : { round, waitlist: state.waitlist }
          const hour = Math.floor(now / bossHourMs)
          state = await saveTable({
            ...state,
            bossHour: Math.max(state.bossHour ?? -1, hour),
            bossId,
            nextBossId: undefined,
            pendingOutcomes: {},
            ...placed,
          }, true)
          if (placed.round.phase === 'PLAY_CARD' && onRaidNotice) {
            const secs = Math.max(1, Math.ceil((placed.round.phaseEndsAt - now) / 1000))
            void Promise.resolve(onRaidNotice(raidArrivalNotice(placed.round, secs))).catch(() => {})
          }
          return respond()
        }
        if (action === 'start_battle') {
          if (state.round.phase !== 'PLAY_CARD' || !state.round.slots.length) return { status: 409 }
          state = await beginBattle(state, now)
          return respond()
        }
        if (action === 'reset_round') {
          const bossId = selectableBossId(input?.bossId ?? state.bossId)
          const round = makeIdleRound(bossId, bossBalanceFor(state.rules?.bosses, bossId))
          state = await saveTable({ ...state, bossId: round.bossId, pendingOutcomes: {}, round }, true)
          return respond()
        }
        if (action === 'reset_boss_stats') {
          const targetBossId = typeof input?.bossId === 'string' && input.bossId ? input.bossId : null
          const nextStats = targetBossId ? { ...(state.bossStats ?? {}) } : {}
          if (targetBossId) delete nextStats[targetBossId]
          state = await saveTable({ ...state, bossStats: nextStats }, true)
          return respond()
        }
        if (action === 'grant_pack' && isKey(input?.targetProfile)) {
          const current = await storage.getProfile(input.targetProfile)
          if (!current) return { status: 404, body: { error: 'Pelaajan profiilia ei löytynyt.' } }
          const p = normalizeProfile(current)
          const next = {
            ...p,
            packs: p.packs + Number(input?.equipPacks ?? 0),
            characterPacks: (p.characterPacks ?? 0) + Number(input?.heroPacks ?? 0),
          }
          await storage.setProfile(input.targetProfile, next)
          return { status: 200, body: { ok: true, profile: next } }
        }
        if (action === 'trigger_chest') {
          const boss = bosses[selectableBossId(input?.bossId ?? state.bossId)]
          const bossBalance = bossBalanceFor(state.rules?.bosses, boss.id)
          const bossRewards = bossRewardsFor(state.rules?.bosses, boss.id)
          const seasonPacks = seasonPacksFor(state.rules?.bosses)
          const count = Math.max(1, Math.min(MAX_RAID_SLOTS, Number(input?.count ?? 5)))
          const slots = botTemplates.slice(0, count).map((bot, i) => {
            const cond = { ...freshCondition, ult: 40 }
            const view = conditionOf(bot, cond, catalogRules)
            return {
              id: nextId(),
              profile: `bot-${i + 1}`,
              bot: true,
              draft: bot,
              condition: cond,
              maxHp: view.maximum,
              startHp: view.hp,
              startUlt: view.ult,
            }
          })
          const simMock = slots.map((slot) => ({
            slot,
            stats: cardStats(slot.draft, catalogRules),
            hero: slot.draft.hero ?? starterHero,
            buffLoot: 0,
          }))
          const chestDrops = rollChestDrops({ bossId: boss.id, slots, catalogRules, bossRewards, seasonPacks }, simMock)
          const combatReport = simMock.map((s) => ({
            slotId: s.slot.id,
            profile: s.slot.profile,
            name: s.slot.draft.player || s.hero.name,
            heroName: s.hero.name,
            role: s.stats.role,
            directDamage: 48 + Math.round(Math.random() * 85),
            buffDamageGiven: s.stats.role === 'Parantaja' || s.hero.name === 'Lyra' ? 28 + Math.round(Math.random() * 36) : 0,
            healingDone: s.stats.heal > 0 ? 24 + Math.round(Math.random() * 28) : 0,
            shieldBlocked: s.stats.role === 'Tankki' ? 32 + Math.round(Math.random() * 26) : 0,
            doubleAttacks: Math.random() < 0.5 ? 1 : 0,
            equipPacksWon: chestDrops.filter((d) => d.slotId === s.slot.id && d.kind === 'equipment').length,
            heroPacksWon: chestDrops.filter((d) => d.slotId === s.slot.id && d.kind === 'hero').length,
            survived: true,
          }))
          if (showsGoldFlights(boss.id)) {
            const ranked = [...combatReport].sort((a, b) => contribution(b) - contribution(a))
            distributeRaidGold(ranked, Math.round(bossRewards.goldReward * 100) + partyAuras(slots).lootQuantity, true)
          }
          state = await saveTable(
            {
              ...state,
              bossId: boss.id,
              pendingOutcomes: {},
              round: rewardPhase({
                id: nextId(),
                bossId: boss.id,
                bossName: boss.name,
                bossResistances: boss.resistances,
                bossWeaknesses: boss.weaknesses,
                bossBalance,
                catalogRules,
                bossMaxHp: bossHpFor(boss.id, slots.length, bossBalance),
                bossHp: 0,
                winner: 'party',
                slots,
                timeline: [],
                chestDrops,
                combatReport,
              }, now),
            },
            true,
          )
          return respond()
        }
      }
    }

    if (method === 'GET') {
      const key = query.get('profile')
      if (query.has('market') && storage.listPackListings) {
        await settleExpiredAuctions(now)
        const listings = await storage.listPackListings(isKey(key) ? key : null, now)
        const cardRequests = listings.filter(row=>row.mode==='request').map(row=>publicRequest(row,key))
        const marketListings = listings
          .filter(row=>row.mode!=='request')
          .filter(listing => listing.seller === key || listing.escrow || isGearItem(listing.packId) || releasedPack(listing.packId))
          .filter((listing) => listing.seller !== merchantSeller && (listing.seller === key || !listing.expiresAt || listing.expiresAt > now))
          .map(({ seller, escrow, bidder, ...listing }) => ({
            ...listing,
            sellerName: listing.sellerName || 'Pelaaja',
            mode: listing.mode === 'auction' ? 'auction' : 'buy_now',
            own: seller === key,
            ownBid: Boolean(key && bidder === key),
            currentPriceCents: listing.mode === 'auction' ? (listing.bidCents || listing.priceCents) : listingPrice(listing),
            ...(listing.mode === 'auction' ? { minNextBidCents: minBidCents(listing) } : {}),
            itemKind: escrow ? 'card' : (isGearItem(listing.packId) ? 'gear' : 'pack'),
            card: escrow ? { name: escrow.hero.name, tier: escrow.hero.tier, draft: escrow.draft, condition: escrow.condition } : undefined,
            awakenedGear: listing.awakenedGear ?? undefined,
          }))
        const profileObj = isKey(key) ? await getProfile(key) : null
        const mirellaDiscount = profileObj ? activeMirellaShopDiscount(selected(profileObj)?.draft) : 0
        const rotSlot = merchantRotationSlot(now)
        const boughtInSlot = new Set(profileObj?.merchantBought?.slot === rotSlot ? (profileObj.merchantBought.ids ?? []) : [])
        const storedMerchant = await storage.listMerchantCards()
        const merchantStockCounts = {}
        for (const entry of storedMerchant) {
          const sk = merchantStockKey(entry)
          if (sk) merchantStockCounts[sk] = (merchantStockCounts[sk] ?? 0) + 1
        }
        const merchantStockKeys = Object.keys(merchantStockCounts)
        const merchantCards = merchantShelf(storedMerchant, now, {
          consumables: allConsumables,
          itemTierFn: (id) => itemTier(id).tier,
        })
          .filter((card) => !card.rotatingStock || !boughtInSlot.has(card.id))
          .map((card) => applyMirellaDiscountToCard(card, mirellaDiscount))
          .map(({ id, packId, priceCents, originalPriceCents, discount, mirellaDiscountApplied, stockCount, supplyMultiplier, upgradeLevel, equippedCount, fromPlayer, rotatingStock, escrow, awakenedGear }) => ({
            id,
            packId,
            priceCents,
            originalPriceCents,
            discount,
            mirellaDiscountApplied,
            stockCount,
            supplyMultiplier,
            upgradeLevel,
            equippedCount,
            fromPlayer,
            rotatingStock,
            draft: escrow?.draft,
            condition: escrow?.condition,
            awakenedGear: awakenedGear ?? undefined,
          }))
        const merchantResetsAt = merchantNextResetAt(now)
        const marketLog = storage.listMarketLog ? await storage.listMarketLog() : []
        return respond({
          marketListings,
          cardRequests,
          merchantCards,
          merchantResetsAt,
          merchantStockKeys,
          merchantStockCounts,
          marketLog,
          ...(profileObj ? privateData(profileObj) : {}),
        })
      }
      if (isKey(key)) {
        const profile = await getProfile(key)
        return respond(privateData(profile))
      }
      return respond()
    }

    if (method !== 'POST' && method !== 'PUT') {
      return { status: 405, headers: { Allow: 'GET, POST, PUT' } }
    }

    const key = input?.profile

    if (method === 'PUT' && query.has('appearance')) {
      if (!isKey(key) || !Object.hasOwn(input, 'appearance') ||
        (input.appearance !== null && (typeof input.appearance !== 'object' || Array.isArray(input.appearance)))) return { status: 400 }
      const profile = await getProfile(key)
      const row = selected(profile)
      if (!row || (input.hero?.id ?? 'starter') !== row.hero.id || input.generation !== row.condition.generation) return { status: 409 }
      const appearance = readAppearance(input.appearance)
      if (sameAppearance(row.draft.appearance, appearance)) return respond(privateData(profile))
      if (!sameAppearance(row.draft.appearance, input.expectedAppearance)) return { status: 409 }

      const updated = withCard(profile, { ...row.draft, appearance }, row.condition)
      await storage.setProfile(key, updated)
      return respond(privateData(updated))
    }

    if (method === 'POST' && query.has('economy')) {
      if (!storage.commitEconomy) return { status: 501 }
      if (!isKey(key) || !isKey(input?.action)) return { status: 400 }
      const profile = await getProfile(key)
      const prior = await storage.getEconomyReceipt(key, input.action)
      if (prior) return respond({ ...privateData(profile), economyResult: prior })

      const cents = Math.round(profile.gold * 100)
      const stock = { ...profile.heroPackInventory }
      const next = { ...profile, heroPackInventory: stock }
      const otherProfiles = []
      const result = { kind: input.kind }
      // A gamble offer lasts only until the next economy action.
      if (input.kind !== 'double') next.slotDouble = null
      let listingToAdd
      let listingToRemove
      let marketLogEntry

      if (requestKinds.includes(input.kind)) {
        if (actorProfile !== key) return { status: 401 }
        const plan = await planRequest({input,key,next,now,cents,storage,getProfile,raidIds:reservedRaidHeroes(state,key),
          deliver:deliverListingItem,activity:appendActivity,name:cleanActorName(input.player || profile.player,'Pelaaja')})
        if ('status' in plan) return {status:plan.status}
        Object.assign(next, plan.next)
        listingToAdd = plan.listingToAdd
        listingToRemove = plan.listingToRemove
        if (plan.other) otherProfiles.push(plan.other)
      } else if (input.kind === 'roulette') {
        const legacyBet = ['red', 'black'].includes(input.color) ? [{ id: input.color, units: 1 }] : undefined
        const wager = parseRouletteWagers(input.wagers === undefined ? legacyBet : input.wagers)
        if (!wager) return { status: 400 }
        if (cents < wager.wagerCents) return { status: 409 }
        const number = drawRoulettePocket()
        const returned = rouletteReturn(wager, number)
        next.gold = (cents - wager.wagerCents + returned) / 100
        Object.assign(result, { number, color: rouletteColor(number), goldWon: returned / 100, wager: wager.wagerCents / 100 })
      } else if (input.kind === 'resale') {
        const rotSlot = merchantRotationSlot(now)
        const mirellaDiscount = activeMirellaShopDiscount(selected(profile)?.draft)
        const boughtIds = profile.merchantBought?.slot === rotSlot ? [...(profile.merchantBought.ids ?? [])] : []
        const rawListing = merchantShelf(await storage.listMerchantCards(), now, {
          consumables: allConsumables,
          itemTierFn: (id) => itemTier(id).tier,
        }).find((card) => card.id === input.listingId)
        const listing = rawListing ? applyMirellaDiscountToCard(rawListing, mirellaDiscount) : null
        if (!listing
          || (listing.rotatingStock && boughtIds.includes(listing.id))
          || cents < listing.priceCents || input.expectedPriceCents !== listing.priceCents) return { status: 409 }
        next.gold = (cents - listing.priceCents) / 100
        if (listing.escrow) {
          const card = listing.escrow
          if (profile.heroes.some(({ hero }) => hero.id === card.hero.id)) return { status: 409 }
          const buyerDisplay = cleanActorName(input.player || profile.player || profile.ownDraft?.player, 'Ostaja')
          const nextHero = appendCardTransfer(card.hero, {
            toOwner: buyerDisplay,
            fromOwner: 'Mirella (Kauppias)',
            event: 'merchant_buy',
            at: now,
            priceCents: listing.priceCents,
          })
          Object.assign(next, replaceHeroes(profile, [...profile.heroes, {
            ...card,
            hero: nextHero,
            merchantResold: true,
            merchantPaidCents: listing.priceCents,
            draft: { ...card.draft, hero: nextHero, player: '' },
          }]))
          result.cardName = nextHero.name
        } else if (listing.awakenedGear) {
          const aw = listing.awakenedGear
          const existing = sanitizeAwakenedGearList(profile.awakenedGear)
          if (existing.some((entry) => entry.id === aw.id)) return { status: 409 }
          next.awakenedGear = [...existing, { ...aw, merchantResold: true, merchantPaidCents: listing.priceCents }]
          result.cardName = allConsumables.find((item) => item.id === aw.itemId)?.label
        } else {
          next.gearStock = addGear(profile.gearStock, [listing.packId])
          next.merchantGearBought = { ...(profile.merchantGearBought ?? {}), [listing.packId]: listing.priceCents }
          result.cardName = allConsumables.find((item) => item.id === listing.packId)?.label
        }
        if (listing.rotatingStock) {
          next.merchantBought = { slot: rotSlot, ids: [...boughtIds, listing.id] }
        } else {
          listingToRemove = listing.id
        }
        const resaleFavorGain = Math.min(8, Math.max(2, Math.round(listing.priceCents / 400)))
        next.merchantQuests = applyMirellaFavorDelta(profile.merchantQuests, resaleFavorGain, now, { isQuest: false })
        Object.assign(next, appendActivity(next, {
          category: 'shop',
          icon: '✦',
          title: `Ostettu Mirellalta: ${result.cardName || listing.packId}`,
          detail: `−${formatCentsFi(listing.priceCents)}${listing.discount ? ` (ALE −${listing.discount} %)` : ''}`,
        }, now))
      } else if (input.kind === 'spin') {
        if (cents < spinCostCents) return { status: 409 }
        const casinoRules = state.rules?.casino
        const boost = activeSlotMultiplier(casinoRules?.slotBoost, now, state.lastRaidWinAt)
        const activeOdds = effectiveSlotOdds(casinoRules?.slotOdds, boost.multiplier)
        const roll = (crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * 100
        const packs = rewardHeroPacks(catalogRules)
        const hasEquipment = packHasCards(equipmentPack.id, catalogRules)
        const hasWeapons = packHasCards(weaponPack.id, catalogRules)
        const pick = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
        let spin
        if (input.hold !== undefined) {
          // Reel hold: only straight after a losing normal spin, from the reels the server showed.
          const hold = readHold(input.hold)
          const previous = profile.slotHold?.symbols
          if (!hold || !Array.isArray(previous) || previous.length !== 3) return { status: 409 }
          spin = resolveHeldSpin(roll, previous, hold, pick, packs.length > 0, hasEquipment, hasWeapons, boost.multiplier, activeOdds)
          next.slotHold = null
        } else {
          spin = resolveSlotSpin(roll, packs.length > 0, hasEquipment, hasWeapons, activeOdds)
          if (spin.prize === 'loss') spin = { ...spin, symbols: randomLosingSymbols(pick) }
          next.slotHold = canHoldAfter(spin) ? { symbols: spin.symbols } : null
        }
        if (spin.prize === 'hero') {
          const pack = pickRewardHeroPack(packs, catalogRules)
          stock[pack.id] = (stock[pack.id] ?? 0) + 1
          result.packId = pack.id
        } else if (spin.prize === 'equipment') {
          next.packs = (next.packs ?? 0) + 1
        } else if (spin.prize === 'weapons') {
          stock[weaponPack.id] = (stock[weaponPack.id] ?? 0) + 1
          result.packId = weaponPack.id
        }
        next.gold = roundGold((cents - spinCostCents) / 100 + spin.goldWon)
        next.slotDouble = input.casino === true ? doubleOfferAfter(spin) : null
        Object.assign(result, spin, { holdable: Boolean(next.slotHold), doubleCents: next.slotDouble?.cents ?? 0 })
      } else if (input.kind === 'double') {
        // Tuplaus: stake the last gold win on the fourth reel, even odds.
        const offer = readDouble(profile.slotDouble)
        if (!offer || cents < offer.cents) return { status: 409 }
        const pick = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
        const gamble = resolveDouble(offer, pick)
        next.gold = roundGold((cents + gamble.deltaCents) / 100)
        next.slotDouble = gamble.next
        next.slotHold = null
        Object.assign(result, {
          won: gamble.won, reel: gamble.reel, stake: offer.cents / 100,
          goldWon: gamble.won ? offer.cents / 100 : 0, doubleCents: gamble.next?.cents ?? 0,
        })
      } else if (input.kind === 'claw') {
        const clawRules = normalizeClawRules(state.rules?.casino?.claw)
        const costCents = Math.max(10, Math.round(clawRules.costCoins * 100))
        if (cents < costCents) return { status: 409 }
        const pick = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
        const boost = activeSlotMultiplier(state.rules?.casino?.slotBoost, now, state.lastRaidWinAt)
        const outcome = rollClawAttempt(clawRules, {
          usvavala: availableHeroPacks(catalogRules).some(p => p.id === 'usvavala'),
          weapons: packHasCards(weaponPack.id, catalogRules),
          equipment: packHasCards(equipmentPack.id, catalogRules),
        }, pick, boost.multiplier)
        let nextCents = cents - costCents
        if (outcome.grabbed && outcome.reward) {
          if (outcome.reward.kind === 'usvavala' || outcome.reward.kind === 'weapons') {
            stock[outcome.reward.kind] = (stock[outcome.reward.kind] ?? 0) + 1
          } else if (outcome.reward.kind === 'equipment') {
            next.packs = (next.packs ?? 0) + 1
          } else if (outcome.reward.kind === 'coin') {
            nextCents += Math.max(0, Math.round(outcome.reward.cents ?? 100))
          }
        }
        next.gold = roundGold(nextCents / 100)
        next.slotHold = null
        Object.assign(result, {
          costCoins: costCents / 100,
          grabbed: outcome.grabbed,
          reward: outcome.reward,
          boostMultiplier: outcome.boostMultiplier ?? boost.multiplier,
          grabChancePercent: outcome.grabChancePercent,
          targetX: Math.round(((pick() - 0.5) * 0.68) * 100) / 100,
          targetZ: Math.round(((pick() - 0.5) * 0.44) * 100) / 100,
        })
      } else if (input.kind === 'wheel') {
        const stakeCents = input.all === true ? cents : Math.round(Number(input.betCents ?? 0))
        if (!Number.isFinite(stakeCents) || stakeCents < (input.all === true ? 1 : 10)) return { status: 400 }
        if (stakeCents > cents) return { status: 409 }
        const pick = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
        const boost = activeSlotMultiplier(state.rules?.casino?.slotBoost, now, state.lastRaidWinAt)
        const spin = spinWheelOfFortune(stakeCents, pick, boost.multiplier)
        next.gold = roundGold((cents - stakeCents + spin.payoutCents) / 100)
        next.slotHold = null
        Object.assign(result, {
          ...spin,
          betCoins: stakeCents / 100,
          payoutCoins: spin.payoutCents / 100,
        })
      } else if (input.kind === 'shop') {
        const rotation = shopStock(now, profile.shopPurchases, catalogRules)
        const offer = rotation.offers.find((item) => item.id === input.packId)
        const mirellaDiscount = activeMirellaShopDiscount(selected(profile)?.draft)
        const finalPriceCents = offer ? applyMirellaDiscountCents(offer.priceCents, mirellaDiscount, 50) : 0
        if (!offer || offer.left < 1 || cents < finalPriceCents) return { status: 409 }
        const counts = rotation.day === profile.shopPurchases?.day ? { ...profile.shopPurchases.counts } : {}
        counts[offer.id] = (counts[offer.id] ?? 0) + 1
        next.shopPurchases = { day: rotation.day, counts }
        next.gold = (cents - finalPriceCents) / 100
        if (offer.id === equipmentPack.id) next.packs = (next.packs ?? 0) + 1
        else stock[offer.id] = (stock[offer.id] ?? 0) + 1
        result.packId = offer.id
        next.merchantQuests = applyMirellaFavorDelta(profile.merchantQuests, 4, now, { isQuest: false })
        const packMeta = findShopPack(offer.id)
        Object.assign(next, appendActivity(next, {
          category: 'shop',
          icon: '📦',
          title: `Kauppaostos: ${packMeta?.name ?? offer.id}`,
          detail: `−${formatCentsFi(finalPriceCents)}${mirellaDiscount > 0 ? ` (Mirella −${mirellaDiscount} %)` : ''}`,
        }, now))
      } else if (input.kind === 'merchant_quest') {
        const slot = input.slot === 'global'
          ? 'global'
          : input.slot === 'flash'
            ? 'flash'
            : input.slot === 'monthly'
              ? 'monthly'
              : input.slot === 'weekly'
                ? 'weekly'
                : input.slot === 'daily'
                  ? 'daily'
                  : null
        if (!slot) return { status: 400 }
        const ownedBefore = ownedGearIdsForProfile(profile)
        const lockedHeroIds = new Set([
          ...(profile.pendingUpgrade?.targetId ? [profile.pendingUpgrade.targetId] : []),
          ...(state.round.phase !== 'REWARD'
            ? state.round.slots
              .filter((s) => s.profile === key && s.draft?.hero?.id)
              .map((s) => s.draft.hero.id)
            : []),
        ])
        const questHeroContext = {
          heroes: profile.heroes ?? [],
          activeId: profile.active ?? null,
          lockedIds: lockedHeroIds,
        }
        const questBoard = buildMirellaQuests(
          key,
          now,
          profile.merchantQuests,
          profile.gearStock ?? {},
          ownedBefore,
          state.globalMirellaQuest,
          questHeroContext,
        )
        const quest = questBoard[slot]
        if (!quest || quest.claimed || !quest.canClaim || ((slot === 'global' || slot === 'flash') && quest.status !== 'active') || (input.questId && input.questId !== quest.id)) {
          return { status: 409 }
        }
        // Permanently burn delivered cards (gear, weapons & spare heroes) out of the game (never added to Mirella's resale stock).
        const nextGearStock = { ...(profile.gearStock ?? {}) }
        let remainingHeroes = [...(profile.heroes ?? [])]
        const burnedHeroIds = new Set()
        for (const req of quest.requirements) {
          if (req.kind === 'hero') {
            const eligible = eligibleQuestHeroes(remainingHeroes, req.heroName, req.heroTier, {
              activeId: profile.active ?? null,
              lockedIds: new Set([...lockedHeroIds, ...burnedHeroIds]),
            })
            if (eligible.length < req.count) return { status: 409 }
            const toBurn = eligible.slice(0, req.count).map((r) => r.hero.id)
            for (const id of toBurn) burnedHeroIds.add(id)
            remainingHeroes = remainingHeroes.filter((r) => !burnedHeroIds.has(r.hero.id))
            if (remainingHeroes.length < 1) return { status: 409 }
          } else {
            const have = Math.max(0, Math.floor(Number(nextGearStock[req.itemId] ?? 0)))
            if (have < req.count) return { status: 409 }
            const left = have - req.count
            if (left > 0) nextGearStock[req.itemId] = left
            else delete nextGearStock[req.itemId]
          }
        }
        next.gearStock = nextGearStock
        if (burnedHeroIds.size > 0) {
          Object.assign(next, replaceHeroes(profile, remainingHeroes))
        }

        let grantedSpecialId = null
        let mysteryRevealedId = null
        let mysteryRevealedPackId = null
        let mysteryRevealedPackCount = 0
        if (quest.reward.kind === 'pack') {
          const cnt = Math.max(1, quest.reward.count ?? 1)
          if (quest.reward.packId === equipmentPack.id) next.packs = (next.packs ?? 0) + cnt
          else stock[quest.reward.packId] = (stock[quest.reward.packId] ?? 0) + cnt
          result.packId = quest.reward.packId
          result.packCount = cnt
          result.rewardLabel = quest.reward.label
        } else if (quest.reward.kind === 'mystery_pack') {
          const rolledPack = rollMysteryPackReward(`${key}:${quest.id}:${input.action ?? now}`)
          if (rolledPack.packId === equipmentPack.id) next.packs = (next.packs ?? 0) + rolledPack.count
          else stock[rolledPack.packId] = (stock[rolledPack.packId] ?? 0) + rolledPack.count
          mysteryRevealedPackId = rolledPack.packId
          mysteryRevealedPackCount = rolledPack.count
          result.packId = rolledPack.packId
          result.packCount = rolledPack.count
          result.rewardLabel = rolledPack.label
          result.mysteryReveal = true
          result.mysteryPackReveal = true
        } else if (quest.reward.kind === 'mystery') {
          const rolled = rollMysteryQuestReward(
            `${key}:${quest.id}:${input.action ?? now}`,
            questBoard.favor,
            ownedBefore,
          )
          next.gearStock = addGear(next.gearStock, [rolled.itemId])
          mysteryRevealedId = rolled.itemId
          if (rolled.isMirellaSpecial) grantedSpecialId = rolled.itemId
          result.itemId = rolled.itemId
          result.cardName = rolled.label
          result.rewardLabel = rolled.label
          result.mysteryReveal = true
          result.isMirellaSpecial = Boolean(rolled.isMirellaSpecial)
        } else {
          next.gearStock = addGear(next.gearStock, [quest.reward.itemId])
          if (quest.isMirellaSpecial) grantedSpecialId = quest.reward.itemId
          result.itemId = quest.reward.itemId
          result.cardName = quest.reward.label
          result.rewardLabel = quest.reward.label
        }

        const prevQ = normalizeMerchantQuestsState(profile.merchantQuests)
        const nextSpecialIds = grantedSpecialId
          ? [...new Set([...prevQ.specialClaimedIds, grantedSpecialId])]
          : prevQ.specialClaimedIds
        const flashRevealedNow = slot === 'flash' && (mysteryRevealedId || mysteryRevealedPackId)
        const questFavorGain = MIRELLA_FAVOR_QUEST_GAIN[slot] ?? 10
        const withFavor = applyMirellaFavorDelta(prevQ, questFavorGain, now, { isQuest: true })
        const nextClaimedSnapshots = { ...(prevQ.claimedSnapshots ?? {}) }
        if (slot === 'daily' || slot === 'weekly' || slot === 'monthly') {
          nextClaimedSnapshots[slot] = {
            period: quest.period,
            title: quest.title,
            description: quest.description,
            isMirellaSpecial: Boolean(quest.isMirellaSpecial),
            reward: quest.reward,
          }
        }
        next.merchantQuests = {
          ...withFavor,
          completedCount: prevQ.completedCount + 1,
          flashClaimedHour: slot === 'flash' ? quest.period : prevQ.flashClaimedHour,
          flashRevealedHour: flashRevealedNow ? quest.period : prevQ.flashRevealedHour,
          flashRevealedItemId: flashRevealedNow ? (mysteryRevealedId ?? null) : prevQ.flashRevealedItemId,
          flashRevealedPackId: flashRevealedNow ? (mysteryRevealedPackId ?? null) : prevQ.flashRevealedPackId,
          flashRevealedPackCount: flashRevealedNow ? mysteryRevealedPackCount : prevQ.flashRevealedPackCount,
          dailyClaimedDay: slot === 'daily' ? quest.period : prevQ.dailyClaimedDay,
          weeklyClaimedWeek: slot === 'weekly' ? quest.period : prevQ.weeklyClaimedWeek,
          monthlyClaimedMonth: slot === 'monthly' ? quest.period : prevQ.monthlyClaimedMonth,
          claimedSnapshots: nextClaimedSnapshots,
          specialClaimedIds: nextSpecialIds,
        }
        if (slot === 'global') {
          const winnerName = cleanActorName(input.player || profile.player || profile.ownDraft?.player, 'Seikkailija')
          const nextGlobal = completeGlobalMirellaQuest(state.globalMirellaQuest, winnerName, now, input.action ?? key)
          state = await saveTable({ ...state, globalMirellaQuest: nextGlobal }, true)
          result.globalWin = true
          result.winnerName = winnerName
        }
        result.slot = slot
        result.questTitle = quest.title
        result.isMirellaSpecial = Boolean(result.isMirellaSpecial || quest.isMirellaSpecial)
        Object.assign(next, appendActivity(next, {
          category: 'shop',
          icon: slot === 'global' ? '🌍' : result.mysteryReveal ? '🔮' : result.isMirellaSpecial ? '✦' : '📜',
          title: slot === 'global' ? `Globaali Mirellan haaste voitettu: ${quest.title}` : `Mirellan tehtävä: ${quest.title}`,
          detail: result.mysteryPackReveal
            ? `Mysteerikorttipakasta paljastui: ${result.rewardLabel}`
            : result.mysteryReveal
              ? `Mysteerikortista paljastui: ${result.rewardLabel}`
              : `Palkinto: ${result.rewardLabel}`,
        }, now))
      } else if (input.kind === 'list' || input.kind === 'sell') {
        const direct = input.kind === 'sell'
        const mode = !direct && input.mode === 'auction' ? 'auction' : 'buy_now'
        const allowedTerms = mode === 'auction' ? auctionTerms : listingTerms
        const defaultDays = mode === 'auction' ? 7 : (input.mode === 'buy_now' ? buyNowTerm.days : 7)
        const term = allowedTerms.find((item) => item.days === (input.durationDays ?? defaultDays))
        const priceCents = direct ? 1 : input.priceCents
        if (!term || !Number.isInteger(priceCents) || priceCents < 1 || priceCents > 100000) return { status: 400 }
        if (!direct && cents < term.feeCents) return { status: 409 }
        const expiresAt = now + term.days * dayMs
        const sellerDisplay = cleanActorName(input.player || profile.player || profile.ownDraft?.player, 'Pelaaja')
        const base = {
          id: nextId(),
          seller: key,
          sellerName: sellerDisplay,
          priceCents,
          createdAt: now,
          expiresAt,
          ...(mode === 'auction' ? { mode: 'auction', bidCount: 0 } : { mode: 'buy_now' }),
        }
        if (input.heroId) {
          const card = profile.heroes.find(({ hero }) => hero.id === input.heroId)
          if (!card) return { status: 409 }
          if (!direct && (['starter', 'lilith'].includes(card.hero.id) || card.condition?.repairingRounds > 0)) return { status: 409 }
          if (state.round.phase !== 'REWARD' && state.round.slots.some((slot) => slot.profile === key && slot.draft.hero?.id === card.hero.id)) return { status: 409 }
          Object.assign(next, replaceHeroes(profile, profile.heroes.filter(({ hero }) => hero.id !== input.heroId)))
          const escrowed = transferableStarter(card)
          const escrowedHero = ensureCardProvenance(escrowed.hero, sellerDisplay, now, 'Kokoelma')
          listingToAdd = {
            ...base,
            packId: 'card',
            escrow: { ...escrowed, hero: escrowedHero, draft: { ...escrowed.draft, hero: escrowedHero } },
          }
          result.cardName = card.hero.name
        } else if (input.awakenedId) {
          const existingAw = sanitizeAwakenedGearList(profile.awakenedGear)
          const awCard = existingAw.find((entry) => entry.id === input.awakenedId)
          const item = awCard ? allConsumables.find((entry) => entry.id === awCard.itemId) : null
          if (!awCard || !item) return { status: 409 }
          next.awakenedGear = existingAw.filter((entry) => entry.id !== awCard.id)
          listingToAdd = { ...base, packId: item.id, awakenedGear: awCard }
          result.cardName = `✨ ${item.label}`
        } else if (input.itemId) {
          const item = allConsumables.find((entry) => entry.id === input.itemId)
          if (!item || !(profile.gearStock?.[item.id] > 0)) return { status: 409 }
          next.gearStock = { ...profile.gearStock, [item.id]: profile.gearStock[item.id] - 1 }
          listingToAdd = { ...base, packId: item.id }
          result.cardName = item.label
        } else if (input.packId === equipmentPack.id) {
          if (!(next.packs > 0)) return { status: 409 }
          next.packs -= 1
          listingToAdd = { ...base, packId: equipmentPack.id }
        } else {
          const pack = findShopPack(input.packId)
          if (!pack || !releasedPack(pack.id) || !(stock[pack.id] > 0)) return { status: 409 }
          stock[pack.id] -= 1
          listingToAdd = { ...base, packId: pack.id }
        }
        if (direct) {
          const tier = listingToAdd.escrow?.hero.tier ?? itemTier(listingToAdd.packId).tier
          const existingMerchant = storage.listMerchantCards ? await storage.listMerchantCards() : []
          const sellKey = merchantStockKey(listingToAdd)
          const stockCount = sellKey
            ? existingMerchant.filter((entry) => merchantStockKey(entry) === sellKey).length
            : 0
          const duplicateInStock = stockCount > 0
          const resold = Boolean(listingToAdd.escrow?.merchantResold || (!listingToAdd.escrow && profile.merchantGearBought?.[listingToAdd.packId]))
          const lastPaidCents = Number(listingToAdd.escrow?.merchantPaidCents ?? (!listingToAdd.escrow ? profile.merchantGearBought?.[listingToAdd.packId] : 0) ?? 0)
          const itemTierOf = (id) => itemTier(id).tier
          const paid = merchantSellPayout(tier, {
            resold,
            duplicateInStock,
            stockCount,
            lastPaidCents,
            hero: listingToAdd.escrow?.hero,
            draft: listingToAdd.escrow?.draft,
            awakenedGear: listingToAdd.awakenedGear,
            itemTierFn: itemTierOf,
          })
          const cardBonus = merchantCardBonusValues({
            hero: listingToAdd.escrow?.hero,
            draft: listingToAdd.escrow?.draft,
            awakenedGear: listingToAdd.awakenedGear,
            itemTierFn: itemTierOf,
          })
          const merchantEscrow = listingToAdd.escrow
            ? (() => {
                const soldHero = appendCardTransfer(listingToAdd.escrow.hero, {
                  toOwner: 'Mirella (Kauppias)',
                  fromOwner: sellerDisplay,
                  event: 'merchant_sell',
                  at: now,
                  priceCents: paid,
                })
                return { ...listingToAdd.escrow, hero: soldHero, draft: { ...listingToAdd.escrow.draft, hero: soldHero } }
              })()
            : undefined
          listingToAdd = {
            ...listingToAdd,
            ...(merchantEscrow ? { escrow: merchantEscrow } : {}),
            seller: merchantSeller,
            expiresAt: undefined,
            mode: 'buy_now',
            priceCents: merchantSalePrice(tier) + cardBonus.saleBonusCents,
          }
          next.gold = (cents + paid) / 100
          if (!resold) {
            const sellTierIdx = typeof tier === 'number' ? tier : ['common', 'uncommon', 'rare', 'epic', 'legendary', 'unique'].indexOf(String(tier).toLowerCase())
            const sellFavorGain = [2, 2, 3, 4, 5, 6][Math.max(0, sellTierIdx)] ?? 2
            next.merchantQuests = applyMirellaFavorDelta(profile.merchantQuests, sellFavorGain, now, { isQuest: false })
          }
          result.goldWon = paid / 100
          result.reducedPayout = resold || duplicateInStock
          Object.assign(next, appendActivity(next, {
            category: 'shop',
            icon: '💰',
            title: `Myyty Mirellalle: ${result.cardName || listingToAdd.packId}`,
            detail: `+${formatCentsFi(paid)}${resold || duplicateInStock ? ' (alennettu takaisinosto)' : ''}`,
          }, now))
        } else {
          next.gold = (cents - term.feeCents) / 100
          const listedDesc = describeListingForLog(listingToAdd)
          Object.assign(next, appendActivity(next, {
            category: 'market',
            icon: mode === 'auction' ? '🔨' : '🏷️',
            title: `${mode === 'auction' ? 'Huutokaupattu' : 'Listattu myyntiin'}: ${listedDesc.itemName}`,
            detail: `${mode === 'auction' ? 'Lähtöhinta' : 'Hinta'} ${formatCentsFi(priceCents)}`,
          }, now))
          marketLogEntry = {
            id: nextId(),
            at: now,
            event: 'listed',
            mode,
            packId: listingToAdd.packId,
            ...listedDesc,
            priceCents,
            actor: sellerDisplay,
          }
        }
        result.packId = listingToAdd.packId
      } else if (['buy', 'bid', 'cancel', 'discount'].includes(input.kind)) {
        if (!isKey(input.listingId)) return { status: 400 }
        await settleExpiredAuctions(now)
        const listing = await storage.getPackListing(input.listingId)
        if (!listing || listing.seller === merchantSeller || listing.mode === 'request') return { status: 409 }
        const isAuction = listing.mode === 'auction'
        if (input.kind !== 'cancel' && !listing.escrow && !isGearItem(listing.packId) && !releasedPack(listing.packId)) return { status: 409 }
        const own = listing.seller === key
        if (input.kind === 'buy' || input.kind === 'bid' ? own : !own) return { status: 403 }
        const expired = listing.expiresAt && listing.expiresAt <= now
        if (expired && input.kind !== 'cancel') return { status: 409 }
        if (input.kind === 'bid') {
          if (!isAuction) return { status: 409 }
          const minBid = minBidCents(listing)
          const bidCents = Number(input.bidCents)
          if (!Number.isInteger(bidCents) || bidCents < minBid || bidCents > 100000) return { status: 409 }
          const alreadyLeading = listing.bidder === key
          const extraCostCents = alreadyLeading ? bidCents - (listing.bidCents ?? 0) : bidCents
          if (extraCostCents <= 0 || cents < extraCostCents) return { status: 409 }
          next.gold = roundGold((cents - extraCostCents) / 100)
          const bidDesc = describeListingForLog(listing)
          if (!alreadyLeading && listing.bidder && listing.bidCents > 0) {
            const prevBidder = await getProfile(listing.bidder)
            otherProfiles.push([listing.bidder, appendActivity(
              { ...prevBidder, gold: roundGold(prevBidder.gold + listing.bidCents / 100) },
              {
                category: 'market',
                icon: '🪙',
                title: `Ylitetty huutokaupassa: ${bidDesc.itemName}`,
                detail: `Tarjouksesi +${formatCentsFi(listing.bidCents)} palautettiin.`,
                offline: true,
              },
              now,
            )])
          }
          const bidderName = cleanActorName(input.player || profile.player || profile.ownDraft?.player, 'Huutaja')
          listingToAdd = { ...listing, bidCents, bidder: key, bidderName, bidCount: (listing.bidCount ?? 0) + 1 }
          result.bidCoins = bidCents / 100
          Object.assign(next, appendActivity(next, {
            category: 'market',
            icon: '🔨',
            title: `Huutokauppatarjous: ${bidDesc.itemName}`,
            detail: `Tarjottu ${formatCentsFi(bidCents)}`,
          }, now))
          marketLogEntry = {
            id: nextId(),
            at: now,
            event: 'bid',
            mode: 'auction',
            packId: listing.packId,
            ...bidDesc,
            priceCents: bidCents,
            actor: bidderName,
            sellerName: listing.sellerName,
          }
        } else if (input.kind === 'discount') {
          if (isAuction) return { status: 409 }
          const halfway = (listing.createdAt + listing.expiresAt) / 2
          if (!listing.expiresAt || now < halfway || !marketDiscounts.includes(input.discount) || input.discount <= (listing.discount ?? 0)) return { status: 409 }
          listingToAdd = { ...listing, discount: input.discount }
        } else {
          let buyTransferMeta = null
          if (input.kind === 'buy') {
            if (isAuction) return { status: 409 }
            const price = listingPrice(listing)
            if (cents < price || (input.expectedPriceCents !== undefined && input.expectedPriceCents !== price)) return { status: 409 }
            const seller = await getProfile(listing.seller)
            const tax = Math.round(price * marketTaxPercent / 100)
            const soldDesc = describeListingForLog(listing)
            const buyerActor = cleanActorName(input.player || profile.player || profile.ownDraft?.player, 'Ostaja')
            const sellerActor = cleanActorName(listing.sellerName || seller.player || seller.ownDraft?.player, 'Myyjä')
            buyTransferMeta = {
              toOwner: buyerActor,
              fromOwner: sellerActor,
              event: 'buy_now',
              at: now,
              priceCents: price,
            }
            otherProfiles.push([listing.seller, appendActivity(
              { ...seller, gold: roundGold(seller.gold + (price - tax) / 100) },
              {
                category: 'market',
                icon: '💰',
                title: `Myyty huutokaupassa: ${soldDesc.itemName}`,
                detail: `+${formatCentsFi(price - tax)} (veron jälkeen) · Ostaja: ${buyerActor}`,
                offline: true,
              },
              now,
            )])
            next.gold = (cents - price) / 100
            Object.assign(next, appendActivity(next, {
              category: 'market',
              icon: '🛒',
              title: `Ostettu huutokaupasta: ${soldDesc.itemName}`,
              detail: `−${formatCentsFi(price)} · Myyjä: ${sellerActor}`,
            }, now))
            marketLogEntry = {
              id: nextId(),
              at: now,
              event: 'sold',
              mode: 'buy_now',
              packId: listing.packId,
              ...soldDesc,
              priceCents: price,
              actor: buyerActor,
              sellerName: sellerActor,
            }
          } else if (isAuction && (listing.bidCount ?? 0) > 0) {
            return { status: 409 }
          } else {
            const cancelDesc = describeListingForLog(listing)
            const cancelActor = cleanActorName(input.player || listing.sellerName || profile.player || profile.ownDraft?.player, 'Myyjä')
            Object.assign(next, appendActivity(next, {
              category: 'market',
              icon: '↩️',
              title: `Myynti peruttu: ${cancelDesc.itemName}`,
              detail: 'Palautettu varastoosi.',
            }, now))
            marketLogEntry = {
              id: nextId(),
              at: now,
              event: 'cancelled',
              mode: isAuction ? 'auction' : 'buy_now',
              packId: listing.packId,
              ...cancelDesc,
              priceCents: listing.priceCents,
              actor: cancelActor,
            }
          }
          const updated = deliverListingItem(next, listing, input.kind === 'buy', buyTransferMeta)
          if (!updated) return { status: 409 }
          Object.assign(next, updated)
          listingToRemove = listing.id
        }
        result.packId = listing.packId
        result.cardName = listing.escrow?.hero.name ?? allConsumables.find((entry) => entry.id === listing.packId)?.label
      } else {
        return { status: 400 }
      }

      await storage.commitEconomy({
        profiles: [[key, next], ...otherProfiles],
        listingToAdd,
        listingToRemove,
        receipt: { key, action: input.action, result },
        marketLogEntry,
      })
      const marketLog = marketLogEntry && storage.listMarketLog ? await storage.listMarketLog() : undefined
      return respond({ ...privateData(next), economyResult: result, ...(marketLog ? { marketLog } : {}) })
    }

    // Only the released raid bosses can be selected.
    if (method === 'POST' && query.has('boss')) {
      if (!isOfficialRaidBoss(input?.bossId)) return { status: 400, body: { error: 'Tuntematon raidibossi.' } }
      const boss = bosses[input.bossId]
      if (input.queueNext) {
        state = await saveTable({ ...state, nextBossId: boss.id }, true)
        return respond(isKey(key) ? privateData(await getProfile(key)) : {})
      }
      const sameRecruitment = state.round.phase === 'PLAY_CARD' && state.round.bossId === boss.id
      const bossBalance = sameRecruitment ? normalizeBossBalance(state.round.bossBalance) : bossBalanceFor(state.rules?.bosses, boss.id)
      const bossRewards = sameRecruitment ? normalizeBossRewards(boss.id, state.round.bossRewards) : bossRewardsFor(state.rules?.bosses, boss.id)
      const nextMaxHp = bossHpFor(boss.id, state.round.slots.length, bossBalance, bossRewards)
      state = await saveTable(
        {
          ...state,
          bossId: boss.id,
          round:
            state.round.phase === 'IDLE' || state.round.phase === 'PLAY_CARD'
              ? {
                  ...state.round,
                  bossId: boss.id,
                  bossName: boss.name,
                  bossResistances: boss.resistances,
                  bossWeaknesses: boss.weaknesses,
                  bossBalance,
                  bossRewards,
                  ...(boss.id === 'jackpot' ? jackpotRoundSettings(sameRecruitment ? state.round : state.rules?.bosses) : {}),
                  bossMaxHp: nextMaxHp,
                  bossHp: nextMaxHp,
                }
              : state.round,
        },
        true,
      )
      return respond(isKey(key) ? privateData(await getProfile(key)) : {})
    }

    // Repair hero card durability via:
    // 1) mode='gold_instant' (0.1 gold / durability, instant)
    // 2) mode='gold_shop' (0.05 gold / durability = -50% discount, sits out 1 full boss battle per durability point!)

    if (method === 'POST' && query.has('repair')) {
      if (!isKey(key) || typeof input?.targetId !== 'string') {
        return { status: 400 }
      }
      const profile = await getProfile(key)
      const target = profile.heroes.find((r) => r.hero.id === input.targetId)
      if (!target) return { status: 409 }
      const mode = input.mode

      if (mode === 'gold_instant' || mode === 'gold_shop') {
        const spent = Math.max(0, target.condition.spent ?? 0)
        if (spent <= 0 || (target.condition.repairingRounds ?? 0) > 0) return { status: 409 }
        const reqAmt = Math.max(1, Math.min(spent, Math.floor(Number(input.amount ?? spent))))
        const unitCost = mode === 'gold_shop' ? GOLD_SHOP_PER_USE : GOLD_REPAIR_PER_USE
        const cost = roundGold(reqAmt * unitCost)
        const currentGold = roundGold(profile.gold ?? 0)
        if (currentGold + 0.0001 < cost) return { status: 409 }
        const nextGold = roundGold(Math.max(0, currentGold - cost))
        const nextCond =
          mode === 'gold_instant'
            ? { ...target.condition, wounds: 0, fallen: false, spent: Math.max(0, spent - reqAmt), repairingRounds: 0, repairingTotal: 0 }
            : { ...target.condition, wounds: 0, fallen: false, repairingRounds: reqAmt, repairingTotal: reqAmt }
        const nextHeroes = profile.heroes.map((r) => (r.hero.id === input.targetId ? { ...r, condition: nextCond } : r))
        const nextProfile = {
          ...profile,
          gold: nextGold,
          condition: profile.active === input.targetId ? nextCond : profile.condition,
          heroes: nextHeroes,
        }
        await storage.setProfile(key, nextProfile)
        const nextShop =
          mode === 'gold_shop'
            ? Array.from(new Set([...(state.repairShopProfiles ?? []), key]))
            : (state.repairShopProfiles ?? [])
        state = await saveTable(
          {
            ...state,
            repairShopProfiles: nextShop,
            condition: profile.active === input.targetId ? nextCond : state.condition,
          },
          true,
        )
        return respond(privateData(nextProfile))
      }

      return { status: 409, body: { error: 'Korjaamiseen käytetään vain kultaa.' } }
    }

    if (method === 'POST' && query.has('upgrade_hero')) {
      if (!isKey(key) || typeof input?.targetId !== 'string' || typeof input?.sacrificeId !== 'string') {
        return { status: 400, body: { error: 'Virheellinen päivityspyyntö.' } }
      }
      if (input.targetId === input.sacrificeId) {
        return { status: 409, body: { error: 'Korttia ei voi yhdistää itseensä.' } }
      }
      const profile = await getProfile(key)
      if (profile.pendingUpgrade) {
        return { status: 409, body: { error: 'Korttipajassa on jo käynnissä tai lunastamaton yhdistäminen.' } }
      }
      const target = profile.heroes.find((r) => r.hero.id === input.targetId)
      const sacrifice = profile.heroes.find((r) => r.hero.id === input.sacrificeId)
      if (!target || !sacrifice) {
        return { status: 409, body: { error: 'Valittua korttia tai uhrikorttia ei löytynyt.' } }
      }
      if (target.hero.tier !== sacrifice.hero.tier || target.hero.name !== sacrifice.hero.name) {
        return { status: 409, body: { error: 'Päivitykseen tarvitaan sama hahmo ja sama harvinaisuustaso.' } }
      }
      const baseTier = Number(target.hero.tier ?? 0)
      const prevLevel = heroUpgradeLevel(target.hero)
      const maxLevel = maxUpgradeLevelForTier(baseTier)
      if (prevLevel >= maxLevel) {
        return { status: 409, body: { error: 'Kaikki varustepaikat ovat jo auki tällä kortilla.' } }
      }
      const nextStep = prevLevel + 1
      const craftingRules = readGameRules(state.rules).crafting
      const cost = upgradeSlotCostCoins(nextStep, craftingRules)
      const chanceRange = upgradeChanceRange(baseTier, nextStep, craftingRules)
      const chanceRoll = rollDynamicUpgradeChance(baseTier, nextStep, Math.random, craftingRules)
      const baseChance = chanceRange.base
      const requestedChance = Number(input?.lockedChance)
      const chance = Number.isFinite(requestedChance)
        ? Math.max(chanceRange.min, Math.min(chanceRange.max, Math.round(requestedChance)))
        : chanceRoll.effective
      const durationMs = upgradeDurationMs(nextStep, craftingRules)
      const unlockedSlot = nextUnlockedSlotFor(target.hero)
      const currentGold = roundGold(profile.gold ?? 0)
      if (currentGold + 0.0001 < cost) {
        return { status: 409, body: { error: `Kultaa ei ole riittävästi (vaatii ${cost} kultaa).` } }
      }
      const nextGold = roundGold(Math.max(0, currentGold - cost))
      const roll = Math.random() * 100
      const succeeded = roll < chance
      const rolledStats = succeeded ? rollUpgradeStatGain(target.hero, Math.random, sacrifice.hero) : null
      const slotName = unlockedSlot ? slotLabels[unlockedSlot] : null
      const remainingHeroes = profile.heroes.filter((r) => r.hero.id !== input.sacrificeId)
      const nextActive = profile.active === input.sacrificeId ? input.targetId : profile.active
      const activeRow = remainingHeroes.find((r) => r.hero.id === nextActive) ?? remainingHeroes[0]

      const pendingUpgrade = {
        id: nextId(),
        targetId: input.targetId,
        heroName: target.hero.name,
        baseTier,
        prevLevel,
        nextStep,
        baseChance,
        chance,
        cost,
        unlockedSlot,
        unlockedSlotLabel: slotName,
        startedAt: now,
        completesAt: now + durationMs,
        durationMs,
        succeeded,
        rolledStats,
        sacrificeSnapshot: {
          hero: sacrifice.hero,
          draft: sacrifice.draft,
          condition: sacrifice.condition,
        },
      }

      const nextProfile = appendActivity({
        ...profile,
        gold: nextGold,
        active: activeRow?.hero.id ?? null,
        condition: activeRow?.condition ?? profile.condition,
        heroes: remainingHeroes,
        pendingUpgrade,
      }, {
        category: 'workshop',
        icon: '⏳',
        title: `${target.hero.name} +${nextStep} -yhdistäminen aloitettu`,
        detail: `Taonta kestää ${Math.round(durationMs / 3600000)} t · ${chance}% onnistuminen · −${cost} kultaa`,
      }, now)
      await storage.setProfile(key, nextProfile)
      return respond({
        ...privateData(nextProfile),
        upgradeStarted: sanitizePendingUpgrade(pendingUpgrade, now),
      })
    }

    if (method === 'POST' && query.has('claim_upgrade')) {
      if (!isKey(key)) return { status: 400, body: { error: 'Pelaajaprofiili puuttuu.' } }
      const profile = await getProfile(key)
      const pending = profile.pendingUpgrade
      if (!pending || typeof pending !== 'object') {
        return { status: 409, body: { error: 'Ei valmista yhdistämistä lunastettavaksi.' } }
      }
      if (now < Number(pending.completesAt ?? 0)) {
        return { status: 409, body: { error: 'Korttien yhdistäminen on vielä kesken.' } }
      }
      const succeeded = Boolean(pending.succeeded)
      const nextStep = Number(pending.nextStep ?? 1)
      const prevLevel = Number(pending.prevLevel ?? 0)
      const newLevel = succeeded ? nextStep : prevLevel
      const slotName = pending.unlockedSlotLabel ?? (pending.unlockedSlot ? slotLabels[pending.unlockedSlot] : null)

      const rolledStats = succeeded ? (pending.rolledStats ?? rollUpgradeStatGain({ tier: pending.baseTier, affinity: 'Taikuri' }, Math.random, pending.sacrificeSnapshot?.hero)) : null
      const updatedHeroes = profile.heroes.map((r) => {
        if (r.hero.id !== pending.targetId || !succeeded) return r
        const nextHero = {
          ...r.hero,
          upgradeLevel: newLevel,
          upgradeStats: addUpgradeStats(r.hero.upgradeStats, rolledStats),
        }
        return {
          ...r,
          hero: nextHero,
          draft: { ...r.draft, hero: nextHero },
        }
      })
      const activeRow = updatedHeroes.find((r) => r.hero.id === profile.active) ?? updatedHeroes[0]
      const nextProfile = appendActivity({
        ...profile,
        active: activeRow?.hero.id ?? null,
        condition: activeRow?.condition ?? profile.condition,
        heroes: updatedHeroes,
        pendingUpgrade: null,
      }, {
        category: 'workshop',
        icon: succeeded ? '✨' : '🗑',
        title: succeeded
          ? `${pending.heroName} päivitettiin tasolle +${newLevel}!`
          : `${pending.heroName} +${nextStep} -yhdistäminen epäonnistui (${pending.chance}%)`,
        detail: succeeded
          ? `Avattu uusi varustepaikka${slotName ? ` (${slotName})` : ''} & stats-boost`
          : 'Pohjakortti ja sen varusteet säilyivät ehjinä · revitty uhrikortti heitettiin roskiin.',
      }, now)
      await storage.setProfile(key, nextProfile)
      return respond({
        ...privateData(nextProfile),
        upgradeResult: {
          succeeded,
          targetId: pending.targetId,
          heroName: pending.heroName,
          baseTier: Number(pending.baseTier ?? 0),
          prevLevel,
          newLevel,
          chance: Number(pending.chance ?? 0),
          cost: Number(pending.cost ?? 1),
          unlockedSlot: pending.unlockedSlot ?? null,
          unlockedSlotLabel: slotName,
          rolledStats,
        },
      })
    }

    // Keräilykortit / Korttikansio: move hero or gear cards between active inventory and protected collector binder.
    if (method === 'POST' && query.has('binder')) {
      if (!isKey(key)) return { status: 400, body: { error: 'Pelaajaprofiili puuttuu.' } }
      const profile = await getProfile(key)
      const binder = normalizeBinder(profile.binder)
      const kind = typeof input?.kind === 'string' ? input.kind : ''

      if (kind === 'deposit_hero') {
        const heroId = typeof input?.heroId === 'string' ? input.heroId : ''
        const card = profile.heroes.find(({ hero }) => hero.id === heroId)
        if (!card) return { status: 409, body: { error: 'Hahmokorttia ei löytynyt varastosta.' } }
        if ((card.condition?.repairingRounds ?? 0) > 0) {
          return { status: 409, body: { error: 'Korjaamolla olevaa korttia ei voi siirtää kansioon.' } }
        }
        if (state.round.phase !== 'REWARD' && state.round.slots.some((slot) => slot.profile === key && slot.draft.hero?.id === card.hero.id)) {
          return { status: 409, body: { error: 'Taistelussa olevaa korttia ei voi siirtää kansioon kesken kierroksen.' } }
        }
        const remainingHeroes = profile.heroes.filter(({ hero }) => hero.id !== heroId)
        const nextProfile = appendActivity({
          ...profile,
          ...replaceHeroes(profile, remainingHeroes),
          binder: { ...binder, heroes: [...binder.heroes, card] },
        }, {
          category: 'binder',
          icon: '📖',
          title: `Siirretty kansioon: ${card.hero.name}`,
          detail: `${tiers[card.hero.tier]?.label ?? ''} · Suojattu myynniltä`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({ ...privateData(nextProfile), binderResult: { kind, heroId, name: card.hero.name } })
      }

      if (kind === 'withdraw_hero') {
        const heroId = typeof input?.heroId === 'string' ? input.heroId : ''
        const card = binder.heroes.find(({ hero }) => hero.id === heroId)
        if (!card) return { status: 409, body: { error: 'Hahmokorttia ei löytynyt kansiosta.' } }
        const nextBinderHeroes = binder.heroes.filter(({ hero }) => hero.id !== heroId)
        const nextProfile = appendActivity({
          ...profile,
          ...replaceHeroes(profile, [...profile.heroes, card]),
          binder: { ...binder, heroes: nextBinderHeroes },
        }, {
          category: 'binder',
          icon: '📥',
          title: `Palautettu varastoon: ${card.hero.name}`,
          detail: `${tiers[card.hero.tier]?.label ?? ''} · Korttikansiosta`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({ ...privateData(nextProfile), binderResult: { kind, heroId, name: card.hero.name } })
      }

      if (kind === 'deposit_gear') {
        const itemId = typeof input?.itemId === 'string' ? input.itemId : ''
        const item = allConsumables.find((entry) => entry.id === itemId)
        const stockCount = profile.gearStock?.[itemId] ?? 0
        if (!item || stockCount < 1) return { status: 409, body: { error: 'Korttia ei löytynyt vapaasta varastosta.' } }
        const nextGearStock = { ...(profile.gearStock ?? {}), [itemId]: stockCount - 1 }
        if (nextGearStock[itemId] <= 0) delete nextGearStock[itemId]
        const nextBinderGear = { ...binder.gear, [itemId]: (binder.gear[itemId] ?? 0) + 1 }
        const nextProfile = appendActivity({
          ...profile,
          gearStock: nextGearStock,
          binder: { ...binder, gear: nextBinderGear },
        }, {
          category: 'binder',
          icon: '📖',
          title: `Siirretty kansioon: ${item.label}`,
          detail: `${itemTier(item.id).label} · Suojattu myynniltä`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({ ...privateData(nextProfile), binderResult: { kind, itemId, name: item.label } })
      }

      if (kind === 'withdraw_gear') {
        const itemId = typeof input?.itemId === 'string' ? input.itemId : ''
        const item = allConsumables.find((entry) => entry.id === itemId)
        const binderCount = binder.gear[itemId] ?? 0
        if (!item || binderCount < 1) return { status: 409, body: { error: 'Korttia ei löytynyt kansiosta.' } }
        const nextBinderGear = { ...binder.gear, [itemId]: binderCount - 1 }
        if (nextBinderGear[itemId] <= 0) delete nextBinderGear[itemId]
        const nextProfile = appendActivity({
          ...profile,
          gearStock: addGear(profile.gearStock ?? {}, [itemId]),
          binder: { ...binder, gear: nextBinderGear },
        }, {
          category: 'binder',
          icon: '📥',
          title: `Palautettu varastoon: ${item.label}`,
          detail: `${itemTier(item.id).label} · Korttikansiosta`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({ ...privateData(nextProfile), binderResult: { kind, itemId, name: item.label } })
      }

      return { status: 400, body: { error: 'Tuntematon kansiotoiminto.' } }
    }

    // Usvakätkö (2.5D IdleRPG & Hideout): server-authoritative passive yield, upgrades, patrols, forge & wave claims.
    if (method === 'POST' && query.has('hideout')) {
      if (!isKey(key)) return { status: 400, body: { error: 'Pelaajaprofiili puuttuu.' } }
      const profile = await getProfile(key)
      const hideout = normalizeHideout(profile.hideout, now)
      const actionKind = typeof input?.kind === 'string' ? input.kind : ''
      const today = hideoutDayKey(now)
      const addDailyCoins = (rawCents) => {
        const allow = remainingDailyCoinCents(hideout, now)
        const grantedCents = Math.max(0, Math.min(allow, Math.floor(Number(rawCents) || 0)))
        const nextDailyCents = (hideout.dailyGoldDay === today ? hideout.dailyGoldCents : 0) + grantedCents
        return { grantedCents, nextDailyCents, nextGold: roundGold((profile.gold ?? 0) + grantedCents / 100) }
      }

      if (actionKind === 'collect') {
        const pending = pendingPassiveYield(hideout, now)
        const anyYield = pending.shards > 0 || pending.dust > 0 || pending.goldCents > 0 ||
          pending.extractedOre > 0 || pending.smeltedIngots > 0 || pending.assembledCrystals > 0 || pending.chestFragments > 0
        if (!anyYield) {
          return respond({ ...privateData(profile), hideoutResult: { kind: 'collect', shards: 0, dust: 0, goldCents: 0, empty: true } })
        }
        const { grantedCents, nextDailyCents, nextGold } = addDailyCoins(pending.goldCents)
        const nextHideout = {
          ...hideout,
          shards: Math.max(0, hideout.shards + pending.shards),
          dust: hideout.dust + pending.dust,
          chestFragments: hideout.chestFragments + pending.chestFragments,
          factory: {
            ...hideout.factory,
            ore: Math.max(0, hideout.factory.ore + pending.oreDelta),
            ingots: Math.max(0, hideout.factory.ingots + pending.ingotsDelta),
            crystals: Math.max(0, hideout.factory.crystals + pending.crystalsDelta),
          },
          lastCollectedAt: now,
          dailyGoldDay: today,
          dailyGoldCents: nextDailyCents,
        }
        const collectParts = []
        if (Math.max(0, pending.shards) > 0) collectParts.push(`+${pending.shards} sirpaletta`)
        if (pending.dust > 0) collectParts.push(`+${pending.dust} riimupölyä`)
        if (pending.extractedOre > 0) collectParts.push(`+${pending.extractedOre} malmia`)
        if (pending.smeltedIngots > 0) collectParts.push(`+${pending.smeltedIngots} harkkoa`)
        if (pending.assembledCrystals > 0) collectParts.push(`+${pending.assembledCrystals} voimakidettä`)
        if (pending.chestFragments > 0) collectParts.push(`+${pending.chestFragments} arkun palasta`)
        if (grantedCents > 0) collectParts.push(`+${formatCentsFi(grantedCents)}`)
        const nextProfile = appendActivity({ ...profile, gold: nextGold, hideout: nextHideout }, {
          category: 'hideout',
          icon: '🏕',
          title: 'Kätkön tuotto kerätty',
          detail: collectParts.join(' · '),
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: {
            kind: 'collect',
            shards: Math.max(0, pending.shards),
            dust: pending.dust,
            goldCents: grantedCents,
            ore: pending.extractedOre,
            ingots: pending.smeltedIngots,
            crystals: pending.assembledCrystals,
            chestFragments: pending.chestFragments,
          },
        })
      }

      if (actionKind === 'upgrade') {
        const buildingId = typeof input?.buildingId === 'string' ? input.buildingId : ''
        if (!HIDEOUT_BUILDING_IDS.includes(buildingId)) {
          return { status: 400, body: { error: 'Tuntematon rakennus.' } }
        }
        const curLvl = hideout.buildings[buildingId] ?? 0
        if (curLvl >= MAX_HIDEOUT_LEVEL) {
          return { status: 409, body: { error: 'Rakennus on jo enimmäistasolla.' } }
        }
        const nextLvl = curLvl + 1
        if (buildingId !== 'campfire' && nextLvl > hideout.buildings.campfire) {
          return {
            status: 409,
            body: {
              error: hideout.buildings.campfire <= 0
                ? 'Rakenna ensin keskirakennus (🏰 Nuotioalttari Lv.1)!'
                : `Päivitä ensin Nuotioalttari tasolle ${nextLvl}.`,
            },
          }
        }
        const cost = upgradeCost(buildingId, curLvl)
        if (!cost) return { status: 409, body: { error: 'Rakennusta ei voi päivittää.' } }
        const currentCents = Math.round(roundGold(profile.gold ?? 0) * 100)
        if (hideout.shards < cost.shards || hideout.dust < cost.dust || currentCents < cost.goldCents) {
          return { status: 409, body: { error: 'Resurssit eivät riitä päivitykseen.' } }
        }
        const nextHideout = {
          ...hideout,
          shards: hideout.shards - cost.shards,
          dust: hideout.dust - cost.dust,
          buildings: { ...hideout.buildings, [buildingId]: nextLvl },
        }
        const nextProfile = appendActivity({
          ...profile,
          gold: roundGold((currentCents - cost.goldCents) / 100),
          hideout: nextHideout,
        }, {
          category: 'hideout',
          icon: '🔨',
          title: `Kätkön rakennus päivitetty: ${buildingId} → Lv.${nextLvl}`,
          detail: cost.goldCents > 0 ? `Maksoi ${cost.shards} sirp., ${formatCentsFi(cost.goldCents)}` : `Maksoi ${cost.shards} sirp.`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'upgrade', buildingId, level: nextLvl },
        })
      }

      if (actionKind === 'start_patrol') {
        if ((hideout.buildings.patrol ?? 0) < 1) {
          return { status: 409, body: { error: 'Rakenna ensin 🧭 Partiokartta (Lv.1) tukikohtaan!' } }
        }
        if (hideout.patrol) return { status: 409, body: { error: 'Partioretki on jo käynnissä.' } }
        const mission = PATROL_MISSIONS.find((m) => m.id === input?.missionId)
        if (!mission) return { status: 400, body: { error: 'Tuntematon partioretki.' } }
        const maxSlots = patrolHeroSlots(hideout.buildings.patrol)
        const rawIds = Array.isArray(input?.heroIds) ? Array.from(new Set(input.heroIds.map(String))) : []
        if (rawIds.length === 0 || rawIds.length > maxSlots) {
          return { status: 400, body: { error: `Valitse 1–${maxSlots} hahmokorttia partioretkelle.` } }
        }
        const chosen = rawIds.map((id) => profile.heroes.find((r) => r.hero.id === id)).filter(Boolean)
        if (chosen.length !== rawIds.length) {
          return { status: 409, body: { error: 'Valittua hahmokorttia ei löytynyt kokoelmastasi.' } }
        }
        const totalPower = chosen.reduce((sum, row) => sum + heroExpeditionPower(row), 0)
        const patrol = {
          missionId: mission.id,
          heroIds: chosen.map((r) => r.hero.id),
          heroNames: chosen.map((r) => r.hero.name),
          power: totalPower,
          startedAt: now,
          endsAt: now + mission.durationMs,
        }
        const nextProfile = appendActivity({ ...profile, hideout: { ...hideout, patrol } }, {
          category: 'hideout',
          icon: '🧭',
          title: `Partioretki lähetetty: ${mission.name ?? mission.id}`,
          detail: `Sankarit: ${patrol.heroNames.join(', ')}`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'start_patrol', missionId: mission.id, endsAt: patrol.endsAt, heroNames: patrol.heroNames },
        })
      }

      if (actionKind === 'claim_patrol') {
        const patrol = hideout.patrol
        if (!patrol) return { status: 409, body: { error: 'Ei lunastettavaa partioretkeä.' } }
        if (now < patrol.endsAt) {
          return { status: 409, body: { error: 'Partioretki on vielä kesken.', remainingMs: patrol.endsAt - now } }
        }
        const reward = computePatrolRewards(patrol.missionId, patrol.power, hideout.buildings.patrol, hideout.buildings.vault, Math.random, hideout)
        const { grantedCents, nextDailyCents, nextGold } = addDailyCoins(reward.goldCents)
        let gearWon = []
        let nextGearStock = profile.gearStock ?? {}
        let nextUnique = profile.unique ?? []
        if (reward.wonGear) {
          const [drawn] = drawPack(nextUnique, 0, 1, collection, catalogRules)
          if (drawn) {
            gearWon = [drawn]
            nextGearStock = addGear(nextGearStock, gearWon)
            if (rarity(drawn) === 'unique' && !nextUnique.includes(drawn)) nextUnique = [...nextUnique, drawn]
          }
        }
        const nextHideout = {
          ...hideout,
          shards: hideout.shards + reward.shards,
          dust: hideout.dust + reward.dust,
          chestFragments: hideout.chestFragments + reward.chestFragments,
          factory: { ...hideout.factory, ore: hideout.factory.ore + (reward.ore ?? 0) },
          patrol: null,
          dailyGoldDay: today,
          dailyGoldCents: nextDailyCents,
          totalPatrols: (hideout.totalPatrols ?? 0) + 1,
        }
        const patrolParts = []
        if (reward.shards > 0) patrolParts.push(`+${reward.shards} sirp.`)
        if (reward.dust > 0) patrolParts.push(`+${reward.dust} pölyä`)
        if ((reward.ore ?? 0) > 0) patrolParts.push(`+${reward.ore} malmia`)
        if (reward.chestFragments > 0) patrolParts.push(`+${reward.chestFragments} arkun pal.`)
        if (grantedCents > 0) patrolParts.push(`+${formatCentsFi(grantedCents)}`)
        if (gearWon.length) {
          const itemLabel = allConsumables.find((c) => c.id === gearWon[0])?.label ?? gearWon[0]
          patrolParts.push(`+Varuste: ${itemLabel}`)
        }
        const nextProfile = appendActivity({
          ...profile,
          gold: nextGold,
          gearStock: nextGearStock,
          unique: nextUnique,
          hideout: nextHideout,
        }, {
          category: 'hideout',
          icon: '🧭',
          title: `Partioretki lunastettu (${patrol.heroNames?.join(', ') || patrol.missionId})`,
          detail: patrolParts.join(' · '),
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: {
            kind: 'claim_patrol',
            missionId: patrol.missionId,
            shards: reward.shards,
            dust: reward.dust,
            ore: reward.ore ?? 0,
            goldCents: grantedCents,
            chestFragments: reward.chestFragments,
            gearWon,
          },
        })
      }

      if (actionKind === 'craft_repair') {
        if ((hideout.buildings.forge ?? 0) < 1) {
          return { status: 409, body: { error: 'Rakenna ensin ⚒️ Kätköpaja (Lv.1) korjauskittejä varten!' } }
        }
        const targetId = typeof input?.targetId === 'string' ? input.targetId : ''
        const target = profile.heroes.find((r) => r.hero.id === targetId)
        if (!target) return { status: 409, body: { error: 'Hahmokorttia ei löytynyt.' } }
        const spent = Math.max(0, target.condition.spent ?? 0)
        if (spent <= 0 || (target.condition.repairingRounds ?? 0) > 0) {
          return { status: 409, body: { error: 'Kortti on jo täydessä kunnossa tai korjaamolla.' } }
        }
        const cost = repairKitCost(hideout.buildings.forge, hideout)
        if (hideout.shards < cost.shards || hideout.dust < cost.dust) {
          return { status: 409, body: { error: 'Sirpaleet tai riimupöly eivät riitä korjauskittiin.' } }
        }
        const nextCond = {
          ...target.condition,
          wounds: 0,
          fallen: false,
          spent: Math.max(0, spent - 1),
          repairingRounds: 0,
          repairingTotal: 0,
        }
        const nextHeroes = profile.heroes.map((r) => (r.hero.id === targetId ? { ...r, condition: nextCond } : r))
        const nextHideout = {
          ...hideout,
          shards: hideout.shards - cost.shards,
          dust: hideout.dust - cost.dust,
          totalRepairs: (hideout.totalRepairs ?? 0) + 1,
        }
        const nextProfile = appendActivity({
          ...profile,
          condition: profile.active === targetId ? nextCond : profile.condition,
          heroes: nextHeroes,
          hideout: nextHideout,
        }, {
          category: 'hideout',
          icon: '⚒️',
          title: `Kätköpaja korjasi kortin: ${target.hero.name}`,
          detail: `Kuluma −1 (jäljellä ${nextCond.spent})`,
        }, now)
        await storage.setProfile(key, nextProfile)
        if (profile.active === targetId) {
          state = await saveTable({ ...state, condition: nextCond }, true)
        }
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'craft_repair', targetId, heroName: target.hero.name, spentRemaining: nextCond.spent },
        })
      }

      if (actionKind === 'craft_chest') {
        if ((hideout.buildings.vault ?? 0) < 1) {
          return { status: 409, body: { error: 'Rakenna ensin 🦉 Aarrekomero (Lv.1) arkkujen kokoamiseen!' } }
        }
        if (hideout.chestFragments < CHEST_SHARDS_PER_CHEST) {
          return { status: 409, body: { error: `Tarvitset ${CHEST_SHARDS_PER_CHEST} arkun palasta.` } }
        }
        const curChests = Math.max(0, Math.floor(Number(profile.personalChests ?? 0)))
        if (curChests >= MAX_PERSONAL_CHESTS) {
          return { status: 409, body: { error: `Sinulla on jo ${MAX_PERSONAL_CHESTS}/${MAX_PERSONAL_CHESTS} avaamatonta arkkua! Avaa ne ensin (!open tai Varasto).` } }
        }
        const nextHideout = { ...hideout, chestFragments: hideout.chestFragments - CHEST_SHARDS_PER_CHEST }
        const nextProfile = appendActivity({ ...profile, personalChests: curChests + 1, hideout: nextHideout }, {
          category: 'hideout',
          icon: '📦',
          title: 'Aarrearkku koottu Kätkössä',
          detail: `Avaamattomia arkkuja nyt ${curChests + 1}/${MAX_PERSONAL_CHESTS}`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'craft_chest', personalChests: nextProfile.personalChests },
        })
      }

      if (actionKind === 'refine_dust') {
        if ((hideout.buildings.forge ?? 0) < 1) {
          return { status: 409, body: { error: 'Rakenna ensin ⚒️ Kätköpaja (Lv.1) pölyn jalostamiseen!' } }
        }
        if (hideout.shards < DUST_REFINE_SHARD_COST) {
          return { status: 409, body: { error: `Tarvitset ${DUST_REFINE_SHARD_COST} sirpaletta.` } }
        }
        const gained = dustRefineYield(hideout.buildings.forge)
        const nextHideout = {
          ...hideout,
          shards: hideout.shards - DUST_REFINE_SHARD_COST,
          dust: hideout.dust + gained,
        }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'refine_dust', shardsSpent: DUST_REFINE_SHARD_COST, dustGained: gained },
        })
      }

      if (actionKind === 'wave_claim') {
        const sinceLast = now - (hideout.lastWaveClaimAt ?? 0)
        if (sinceLast < WAVE_CLAIM_COOLDOWN_MS) {
          return { status: 429, body: { error: 'Aaltovartio latautuu vielä.', retryAfterMs: WAVE_CLAIM_COOLDOWN_MS - sinceLast } }
        }
        const reward = computeWaveReward(hideout.buildings.mine, hideout.buildings.vault, hideout.towers, Math.random, hideout)
        const { grantedCents, nextDailyCents, nextGold } = addDailyCoins(reward.goldCents)
        const nextHideout = {
          ...hideout,
          shards: hideout.shards + reward.shards,
          dust: hideout.dust + reward.dust,
          chestFragments: hideout.chestFragments + reward.chestFragments,
          factory: { ...hideout.factory, ore: hideout.factory.ore + (reward.ore ?? 0) },
          dailyGoldDay: today,
          dailyGoldCents: nextDailyCents,
          lastWaveClaimAt: now,
          wavesCleared: (hideout.wavesCleared ?? 0) + 1,
        }
        const waveParts = []
        if (reward.shards > 0) waveParts.push(`+${reward.shards} sirp.`)
        if (reward.dust > 0) waveParts.push(`+${reward.dust} pölyä`)
        if ((reward.ore ?? 0) > 0) waveParts.push(`+${reward.ore} malmia`)
        if (reward.chestFragments > 0) waveParts.push(`+${reward.chestFragments} arkun pal.`)
        if (grantedCents > 0) waveParts.push(`+${formatCentsFi(grantedCents)}`)
        const nextProfile = appendActivity({ ...profile, gold: nextGold, hideout: nextHideout }, {
          category: 'hideout',
          icon: '🛡️',
          title: `Kätkön puolustusaalto #${nextHideout.wavesCleared} torjuttu`,
          detail: waveParts.join(' · '),
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: {
            kind: 'wave_claim',
            shards: reward.shards,
            ore: reward.ore ?? 0,
            dust: reward.dust,
            goldCents: grantedCents,
            chestFragments: reward.chestFragments,
            wavesCleared: nextHideout.wavesCleared,
          },
        })
      }

      if (actionKind === 'upgrade_factory') {
        const machineId = typeof input?.machineId === 'string' ? input.machineId : ''
        if (!FACTORY_MACHINE_IDS.includes(machineId)) return { status: 400, body: { error: 'Tuntematon tehdaskone.' } }
        if (machineId === 'repair_conduit' && (hideout.factory.machines.repair_hub ?? 0) < 1) {
          return { status: 409, body: { error: 'Rakenna ensin 🛠️ Korjaustalo ennen Korjauslinjastojen kytkemistä!' } }
        }
        const curLvl = hideout.factory.machines[machineId] ?? 0
        if (curLvl >= MAX_HIDEOUT_LEVEL) return { status: 409, body: { error: 'Kone on jo maksimitasolla.' } }
        const cost = factoryUpgradeCost(machineId, curLvl)
        if (!cost) return { status: 409, body: { error: 'Konetta ei voi päivittää.' } }
        if (hideout.shards < cost.shards || hideout.factory.ingots < cost.ingots || hideout.dust < cost.dust) {
          return { status: 409, body: { error: 'Sirpaleet, harkot tai pöly eivät riitä koneen päivitykseen.' } }
        }
        const nextLvl = curLvl + 1
        const nextHideout = {
          ...hideout,
          shards: hideout.shards - cost.shards,
          dust: hideout.dust - cost.dust,
          factory: {
            ...hideout.factory,
            ingots: hideout.factory.ingots - cost.ingots,
            machines: { ...hideout.factory.machines, [machineId]: nextLvl },
          },
        }
        const nextProfile = appendActivity({ ...profile, hideout: nextHideout }, {
          category: 'hideout',
          icon: '⚙️',
          title: `Tehdaskone päivitetty: ${machineId} → Lv.${nextLvl}`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'upgrade_factory', machineId, level: nextLvl },
        })
      }

      if (actionKind === 'set_factory_focus') {
        const focus = typeof input?.focus === 'string' && FACTORY_FOCUS_MODES.includes(input.focus) ? input.focus : ''
        if (!focus) {
          return { status: 400, body: { error: 'Tuntematon tehdasprioriteetti.' } }
        }
        const nextHideout = {
          ...hideout,
          factory: { ...hideout.factory, focus },
        }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'set_factory_focus', focus },
        })
      }

      if (actionKind === 'ship_crystals') {
        const mode = input?.mode === 'coins' ? 'coins' : 'chest_fragment'
        const cost = mode === 'coins' ? 5 : 4
        if (hideout.factory.crystals < cost) {
          return { status: 409, body: { error: `Tarvitset ${cost} Voimakidettä.` } }
        }
        if (mode === 'coins') {
          const { grantedCents, nextDailyCents, nextGold } = addDailyCoins(8)
          if (grantedCents <= 0) {
            const capText = (dailyHideoutCoinCapCents(hideout.buildings.campfire) / 100).toFixed(2).replace('.', ',')
            return { status: 409, body: { error: `Päivän kolikkokatto (${capText} 🪙) on jo täynnä — lunasta taas huomenna tai lähetä kiteet arkun palasiksi!` } }
          }
          const nextHideout = {
            ...hideout,
            factory: { ...hideout.factory, crystals: hideout.factory.crystals - cost },
            dailyGoldDay: today,
            dailyGoldCents: nextDailyCents,
          }
          const nextProfile = appendActivity({ ...profile, gold: nextGold, hideout: nextHideout }, {
            category: 'hideout',
            icon: '💎',
            title: `Voimakiteet lähetetty kullaksi (+${formatCentsFi(grantedCents)})`,
            detail: `Käytetty ${cost} Voimakidettä`,
          }, now)
          await storage.setProfile(key, nextProfile)
          return respond({
            ...privateData(nextProfile),
            hideoutResult: { kind: 'ship_crystals', mode, goldCents: grantedCents },
          })
        }
        const nextHideout = {
          ...hideout,
          chestFragments: hideout.chestFragments + 1,
          factory: { ...hideout.factory, crystals: hideout.factory.crystals - cost },
        }
        const nextProfile = appendActivity({ ...profile, hideout: nextHideout }, {
          category: 'hideout',
          icon: '💎',
          title: 'Voimakiteet vaihdettu arkun palaseen (+1)',
          detail: `Käytetty ${cost} Voimakidettä`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'ship_crystals', mode, chestFragments: 1 },
        })
      }

      if (actionKind === 'build_tower') {
        const padIndex = Math.floor(Number(input?.padIndex))
        if (!Number.isInteger(padIndex) || padIndex < 0 || padIndex >= TOWER_PAD_COUNT) {
          return { status: 400, body: { error: 'Virheellinen tornipaikka.' } }
        }
        const existing = hideout.towers[padIndex]
        const type = existing ? existing.type : (typeof input?.type === 'string' ? input.type : '')
        if (!TOWER_TYPES.includes(type)) return { status: 400, body: { error: 'Tuntematon tornityyppi.' } }
        const curLvl = existing ? existing.level : 0
        if (curLvl >= MAX_TOWER_LEVEL) return { status: 409, body: { error: 'Torni on jo maksimitasolla.' } }
        const cost = towerBuildCost(type, curLvl)
        if (!cost) return { status: 409, body: { error: 'Tornia ei voi päivittää.' } }
        if (hideout.shards < cost.shards || hideout.factory.ingots < cost.ingots) {
          return { status: 409, body: { error: 'Sirpaleet tai Riimuharkot eivät riitä torniin.' } }
        }
        const nextTowers = [...hideout.towers]
        nextTowers[padIndex] = { type, level: curLvl + 1 }
        const nextHideout = {
          ...hideout,
          shards: hideout.shards - cost.shards,
          factory: { ...hideout.factory, ingots: hideout.factory.ingots - cost.ingots },
          towers: nextTowers,
        }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'build_tower', padIndex, type, level: curLvl + 1 },
        })
      }

      if (actionKind === 'demolish_tower') {
        const padIndex = Math.floor(Number(input?.padIndex))
        if (!Number.isInteger(padIndex) || padIndex < 0 || padIndex >= TOWER_PAD_COUNT) {
          return { status: 400, body: { error: 'Virheellinen tornipaikka.' } }
        }
        const existing = hideout.towers[padIndex]
        if (!existing) return { status: 409, body: { error: 'Paikalla ei ole tornia.' } }
        const baseCost = towerBuildCost(existing.type, 0) ?? { shards: 18, ingots: 0 }
        const refundShards = Math.floor(baseCost.shards * existing.level * 0.5)
        const refundIngots = Math.floor(baseCost.ingots * existing.level * 0.5)
        const nextTowers = [...hideout.towers]
        nextTowers[padIndex] = null
        const nextHideout = {
          ...hideout,
          shards: hideout.shards + refundShards,
          factory: { ...hideout.factory, ingots: hideout.factory.ingots + refundIngots },
          towers: nextTowers,
        }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'demolish_tower', padIndex, shards: refundShards, ingots: refundIngots },
        })
      }

      if (actionKind === 'hire_worker') {
        const workerId = typeof input?.workerId === 'string' ? input.workerId : ''
        if (!WORKER_IDS.includes(workerId)) return { status: 400, body: { error: 'Tuntematon keräilijä.' } }
        if (workerId === 'shard_miner' && (hideout.buildings.mine ?? 0) < 1) {
          return { status: 409, body: { error: 'Rakenna ensin ⛏️ Sirpalekaivos (Lv.1), jotta voit palkata Sirpalekaivajia!' } }
        }
        if (workerId === 'ore_hauler' && (hideout.factory.machines.depot ?? 0) < 1 && (hideout.factory.machines.extractor ?? 0) < 1) {
          return { status: 409, body: { error: 'Rakenna ensin 📥 Keräysasema tai 🪨 Malmikaivuri, jotta voit palkata Malminkantajia!' } }
        }
        if (workerId === 'rune_collector' && (hideout.factory.machines.depot ?? 0) < 1 && (hideout.buildings.forge ?? 0) < 1) {
          return { status: 409, body: { error: 'Rakenna ensin 📥 Keräysasema tai ⚒️ Kätköpaja, jotta voit palkata Riimunkerääjiä!' } }
        }
        const def = WORKER_DEFS[workerId]
        const curCount = hideout.workers[workerId] ?? 0
        if (curCount >= def.maxCount) return { status: 409, body: { error: `${def.name} on jo maksimimäärässä (${def.maxCount}).` } }
        const cost = workerHireCost(workerId, curCount)
        if (!cost) return { status: 409, body: { error: 'Keräilijää ei voi palkata.' } }
        if (hideout.shards < cost.shards || hideout.factory.ingots < cost.ingots || hideout.dust < cost.dust) {
          return { status: 409, body: { error: 'Sirpaleet, harkot tai pöly eivät riitä keräilijän palkkaukseen.' } }
        }
        const nextCount = curCount + 1
        const nextHideout = {
          ...hideout,
          shards: hideout.shards - cost.shards,
          dust: hideout.dust - cost.dust,
          factory: { ...hideout.factory, ingots: hideout.factory.ingots - cost.ingots },
          workers: { ...hideout.workers, [workerId]: nextCount },
        }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'hire_worker', workerId, count: nextCount },
        })
      }

      if (actionKind === 'unlock_sector') {
        const sectorId = typeof input?.sectorId === 'string' ? input.sectorId : ''
        if (!SECTOR_IDS.includes(sectorId) || sectorId === 'camp') {
          return { status: 400, body: { error: 'Tuntematon neliö.' } }
        }
        if (hideout.sectors.unlocked.includes(sectorId)) {
          return { status: 409, body: { error: 'Tämä neliö on jo avattu!' } }
        }
        const def = SECTOR_DEFS[sectorId]
        const req = def?.unlockReq
        if (!req) return { status: 400, body: { error: 'Neliötä ei voi avata.' } }
        if (req.prevSector && !hideout.sectors.unlocked.includes(req.prevSector)) {
          return { status: 409, body: { error: `Avaa ensin edellinen neliö (${SECTOR_DEFS[req.prevSector]?.name ?? req.prevSector}).` } }
        }
        if (hideout.buildings.campfire < req.campfire) {
          return { status: 409, body: { error: `Vaatii Nuotioalttari Lv.${req.campfire} pääleirissä.` } }
        }
        if (hideout.shards < req.shards || hideout.factory.ingots < req.ingots || hideout.factory.crystals < req.crystals) {
          return { status: 409, body: { error: 'Resurssit eivät riitä uuden neliön valtaamiseen.' } }
        }
        const nextUnlocked = SECTOR_IDS.filter((id) => hideout.sectors.unlocked.includes(id) || id === sectorId)
        const nextHideout = {
          ...hideout,
          shards: hideout.shards - req.shards,
          factory: {
            ...hideout.factory,
            ingots: hideout.factory.ingots - req.ingots,
            crystals: hideout.factory.crystals - req.crystals,
          },
          sectors: { ...hideout.sectors, unlocked: nextUnlocked },
        }
        const nextProfile = appendActivity({ ...profile, hideout: nextHideout }, {
          category: 'hideout',
          icon: '🗺️',
          title: `Uusi kätköneliö vallattu: ${def.name}`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'unlock_sector', sectorId, sectorName: def.name },
        })
      }

      if (actionKind === 'upgrade_sector_building') {
        const buildingId = typeof input?.buildingId === 'string' ? input.buildingId : ''
        const def = ALL_SECTOR_BUILDINGS.find((b) => b.id === buildingId)
        if (!def) return { status: 400, body: { error: 'Tuntematon laajennusrakennus.' } }
        if (!hideout.sectors.unlocked.includes(def.sectorId)) {
          return { status: 409, body: { error: 'Avaa tämä neliö ensin!' } }
        }
        const curLvl = hideout.sectors.buildings[buildingId] ?? 0
        if (curLvl >= MAX_HIDEOUT_LEVEL) return { status: 409, body: { error: 'Rakennus on jo maksimitasolla.' } }
        const cost = sectorBuildingUpgradeCost(def.sectorId, curLvl)
        if (!cost) return { status: 409, body: { error: 'Rakennusta ei voi päivittää.' } }
        if (
          hideout.shards < cost.shards ||
          hideout.factory.ingots < cost.ingots ||
          hideout.dust < cost.dust ||
          hideout.factory.crystals < cost.crystals
        ) {
          return { status: 409, body: { error: 'Resurssit eivät riitä rakennuksen päivitykseen.' } }
        }
        const nextLvl = curLvl + 1
        const nextHideout = {
          ...hideout,
          shards: hideout.shards - cost.shards,
          dust: hideout.dust - cost.dust,
          factory: {
            ...hideout.factory,
            ingots: hideout.factory.ingots - cost.ingots,
            crystals: hideout.factory.crystals - cost.crystals,
          },
          sectors: {
            ...hideout.sectors,
            buildings: { ...hideout.sectors.buildings, [buildingId]: nextLvl },
          },
        }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'upgrade_sector_building', sectorId: def.sectorId, buildingId, buildingName: def.name, level: nextLvl },
        })
      }

      if (actionKind === 'claim_quest') {
        const questId = typeof input?.questId === 'string' ? input.questId : ''
        const quest = HIDEOUT_QUESTS.find((q) => q.id === questId) ?? getActiveQuest(hideout)
        if (!quest) return { status: 409, body: { error: 'Kaikki tehtäväpolun vaiheet on jo suoritettu!' } }
        if (hideout.completedQuests.includes(quest.id)) {
          return { status: 409, body: { error: 'Tämä tehtävä on jo lunastettu.' } }
        }
        if (!quest.check(hideout)) {
          return { status: 409, body: { error: 'Tehtävän ehto ei ole vielä täyttynyt.' } }
        }
        const r = quest.reward
        const nextHideout = {
          ...hideout,
          shards: hideout.shards + (r.shards ?? 0),
          dust: hideout.dust + (r.dust ?? 0),
          factory: {
            ...hideout.factory,
            ore: hideout.factory.ore + (r.ore ?? 0),
            ingots: hideout.factory.ingots + (r.ingots ?? 0),
          },
          completedQuests: [...hideout.completedQuests, quest.id],
        }
        const nextProfile = appendActivity({ ...profile, hideout: nextHideout }, {
          category: 'hideout',
          icon: '📜',
          title: `Kätkötehtävä suoritettu: ${quest.title}`,
          detail: [r.shards ? `+${r.shards} sirp.` : '', r.ore ? `+${r.ore} malmia` : '', r.ingots ? `+${r.ingots} harkkoa` : '', r.dust ? `+${r.dust} pölyä` : ''].filter(Boolean).join(' · '),
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: {
            kind: 'claim_quest',
            questId: quest.id,
            title: quest.title,
            shards: r.shards ?? 0,
            ore: r.ore ?? 0,
            ingots: r.ingots ?? 0,
            dust: r.dust ?? 0,
          },
        })
      }

      if (actionKind === 'repair_conduit_pulse') {
        if ((hideout.factory.machines.repair_conduit ?? 0) < 1) {
          return { status: 409, body: { error: 'Korjauslinjastoja ei ole rakennettu.' } }
        }
        const shardCost = Math.max(1, Math.min(3, Math.floor(Number(input?.count) || 1)))
        if (hideout.shards < shardCost) {
          return { status: 409, body: { error: 'Sirpaleet eivät riitä automaattikorjaukseen.' } }
        }
        const nextHideout = { ...hideout, shards: hideout.shards - shardCost }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'repair_conduit_pulse', shardsSpent: shardCost },
        })
      }

      if (actionKind === 'world_mob_kill') {
        const sinceLast = now - (hideout.lastWorldKillAt ?? 0)
        if (sinceLast < WORLD_KILL_COOLDOWN_MS) {
          return { status: 429, body: { error: 'Liian nopea mob-tappo.', retryAfterMs: WORLD_KILL_COOLDOWN_MS - sinceLast } }
        }
        const chunk = describeOpenWorldChunk(input?.chunkX, input?.chunkY)
        const elite = Boolean(input?.elite) && chunk.danger >= 2
        const loot = computeWorldMobLoot(chunk.danger, elite)
        const { grantedCents, nextDailyCents, nextGold } = addDailyCoins(loot.goldCents)
        const nextHideout = {
          ...hideout,
          shards: hideout.shards + loot.shards,
          dust: hideout.dust + loot.dust,
          chestFragments: hideout.chestFragments + loot.chestFragments,
          factory: { ...hideout.factory, ore: hideout.factory.ore + loot.ore },
          dailyGoldDay: today,
          dailyGoldCents: nextDailyCents,
          lastWorldKillAt: now,
          worldKills: (hideout.worldKills ?? 0) + 1,
        }
        const nextProfile = { ...profile, gold: nextGold, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: {
            kind: 'world_mob_kill',
            elite,
            goldCents: grantedCents,
            shards: loot.shards,
            ore: loot.ore,
            dust: loot.dust,
            chestFragments: loot.chestFragments,
          },
        })
      }

      if (actionKind === 'world_mine_hit') {
        const sinceLast = now - (hideout.lastWorldMineAt ?? 0)
        if (sinceLast < WORLD_MINE_COOLDOWN_MS) {
          return { status: 429, body: { error: 'Louhinta latautuu.', retryAfterMs: WORLD_MINE_COOLDOWN_MS - sinceLast } }
        }
        const chunk = describeOpenWorldChunk(input?.chunkX, input?.chunkY)
        const nodeKind = WORLD_NODE_KINDS.includes(input?.nodeKind) ? input.nodeKind : 'ore'
        const loot = computeWorldMineHit(nodeKind, chunk.danger)
        const nextHideout = {
          ...hideout,
          shards: hideout.shards + loot.shards,
          dust: hideout.dust + loot.dust,
          factory: { ...hideout.factory, ore: hideout.factory.ore + loot.ore },
          lastWorldMineAt: now,
        }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'world_mine_hit', nodeKind, ...loot },
        })
      }

      if (actionKind === 'world_start_afk_mining') {
        const chunk = describeOpenWorldChunk(input?.chunkX, input?.chunkY)
        const nodeKind = WORLD_NODE_KINDS.includes(input?.nodeKind) ? input.nodeKind : 'ore'
        const nodeMatch = chunk.nodes.find((n) => n.kind === nodeKind) ?? chunk.nodes[0]
        const activeHeroRow = selected(profile)
        const heroName = activeHeroRow?.hero?.name ?? 'Usvavartija'
        const heroPower = activeHeroRow ? heroExpeditionPower(activeHeroRow) : 14
        const worldMining = {
          chunkX: chunk.cx,
          chunkY: chunk.cy,
          biome: chunk.biomeId,
          nodeKind: nodeMatch.kind,
          nodeName: nodeMatch.name,
          danger: chunk.danger,
          heroName,
          heroPower,
          startedAt: now,
        }
        const nextHideout = { ...hideout, worldMining }
        const nextProfile = { ...profile, hideout: nextHideout }
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: { kind: 'world_start_afk_mining', nodeName: worldMining.nodeName, heroName, biome: chunk.biome.name },
        })
      }

      if (actionKind === 'world_collect_afk_mining') {
        if (!hideout.worldMining) return { status: 409, body: { error: 'Hahmo ei ole AFK-louhimassa.' } }
        const stop = Boolean(input?.stop)
        const pending = pendingAfkMiningYield(hideout, now)
        const { grantedCents, nextDailyCents, nextGold } = addDailyCoins(pending.goldCents)
        const nextHideout = {
          ...hideout,
          shards: hideout.shards + pending.shards,
          dust: hideout.dust + pending.dust,
          factory: { ...hideout.factory, ore: hideout.factory.ore + pending.ore },
          dailyGoldDay: today,
          dailyGoldCents: nextDailyCents,
          worldMining: stop ? null : { ...hideout.worldMining, startedAt: now },
        }
        const afkParts = []
        if (pending.shards > 0) afkParts.push(`+${pending.shards} sirp.`)
        if (pending.ore > 0) afkParts.push(`+${pending.ore} malmia`)
        if (pending.dust > 0) afkParts.push(`+${pending.dust} pölyä`)
        if (grantedCents > 0) afkParts.push(`+${formatCentsFi(grantedCents)}`)
        const nextProfile = appendActivity({ ...profile, gold: nextGold, hideout: nextHideout }, {
          category: 'hideout',
          icon: '⛏️',
          title: `AFK-louhinnan saalis kerätty (${hideout.worldMining.nodeName ?? 'louhos'})`,
          detail: afkParts.join(' · ') || 'Ei vielä uutta saalista',
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          hideoutResult: {
            kind: 'world_collect_afk_mining',
            stopped: stop,
            shards: pending.shards,
            ore: pending.ore,
            dust: pending.dust,
            goldCents: grantedCents,
          },
        })
      }

      return { status: 400, body: { error: 'Tuntematon kätkötoiminto.' } }
    }

    // Trigger 5-card or 10-card automated demo raid
    if (method === 'POST' && query.has('demoRaid')) {
      const boss = bosses[selectableBossId(input?.bossId ?? state.bossId)]
      const baseBalance = bossBalanceFor(state.rules?.bosses, boss.id)
      const bossRewards = bossRewardsFor(state.rules?.bosses, boss.id)
      const seasonPacks = seasonPacksFor(state.rules?.bosses)
      const outcomeOverride = allowPreviewBosses ? input?.outcome : undefined
      const bossBalance =
        outcomeOverride === 'defeat'
          ? { ...baseBalance, damageMultiplier: 10, durabilityMultiplier: 10, hpMultiplier: 10 }
          : outcomeOverride === 'victory'
            ? { ...baseBalance, damageMultiplier: 0.5, hpMultiplier: 0.4 }
            : baseBalance
      const desiredCount = Math.max(1, Math.min(MAX_RAID_SLOTS, Number(input?.count ?? 5)))
      const slots = []
      if (isKey(key)) {
        const profile = await getProfile(key)
        const row = selected(profile)
        const tierMax = row ? maxUsesForTier(row.hero.tier) : 0
        if (row && (row.condition.repairingRounds ?? 0) === 0 && (row.condition.spent ?? 0) < tierMax) {
          const incoming = readDraft(input) ?? row.draft
          const cond = row.condition
          const draft = { ...incoming, hero: row.hero }
          const view = conditionOf(draft, cond, catalogRules)
          slots.push({
            id: nextId(),
            profile: key,
            bot: false,
            draft,
            condition: cond,
            maxHp: view.maximum,
            startHp: view.hp,
            startUlt: view.ult,
          })
        }
      }
      for (let i = 0; slots.length < desiredCount && i < botTemplates.length; i++) {
        const base = botTemplates[i]
        // Only a disposable rehearsal engine can opt into the printed roster.
        const print = allowPreviewBosses && showcase ? usvavala[usvavala.length-1-i] : undefined
        const bot = print ? {
          ...base, player: print.name, background: usvaPack.background,
          weapon: weapons.find(w=>w.role===print.affinity)?.id ?? base.weapon,
          hero: { ...base.hero, name:print.name, tier:print.tier, affinity:print.affinity, lore:print.lore, packId:usvaPack.id },
        } : base
        const cond = { ...freshCondition, ult: print?.ultimate ? 100 : i % 2 === 1 ? 85 : 30 }
        const view = conditionOf(bot, cond, catalogRules)
        slots.push({
          id: nextId(),
          profile: `bot-${i + 1}`,
          bot: true,
          draft: bot,
          condition: cond,
          maxHp: view.maximum,
          startHp: view.hp,
          startUlt: view.ult,
        })
      }
      const weatherRules = weatherRulesFor(state.rules?.bosses)
      const bossMaxHp = bossHpFor(boss.id, slots.length, bossBalance, bossRewards)
      const prepared = {
        ...state,
        bossId: boss.id,
        round: {
          id: nextId(),
          phase: 'PLAY_CARD',
          weather: input?.weather === 'rain' || input?.weather === 'sandstorm' || input?.weather === 'sunlight' || input?.weather === 'clear'
            ? input.weather
            : rollRaidWeather(Math.random, boss.id, weatherRules),
          weatherRules,
          bossId: boss.id,
          bossName: boss.name,
          bossResistances: boss.resistances,
          bossWeaknesses: boss.weaknesses,
          bossBalance,
          bossRewards,
          seasonPacks,
          catalogRules,
          bossMaxHp,
          bossHp: bossMaxHp,
          startedAt: now,
          phaseEndsAt: now,
          winner: null,
          slots,
          timeline: [],
          chestDrops: [],
          combatReport: [],
        },
      }
      if (allowPreviewBosses && boss.id === 'kela' && kelaRotation.includes(input?.kelaRehearsal)) {
        prepared.round = { ...prepared.round, kelaRehearsal: input.kelaRehearsal }
      }
      if (boss.id === 'jackpot') {
        const forced = allowPreviewBosses
          ? (['hero', 'gear', 'gold', 'coinRain', 'loss', 'mixed'].includes(input?.jackpotPrize) ? input.jackpotPrize
            : outcomeOverride === 'victory' ? 'hero' : outcomeOverride === 'defeat' ? 'loss' : undefined)
          : undefined
        prepared.round = { ...prepared.round, weather: 'clear', ...jackpotRoundSettings(state.rules?.bosses), ...(forced ? { jackpotForce: forced } : {}) }
      }
      state = boss.id === 'spider'
        ? await saveTable({ ...prepared, round: { ...prepared.round, phaseEndsAt: now + spiderArrival.end * 1000 } })
        : boss.id === 'jackpot'
          ? await saveTable({ ...prepared, round: { ...prepared.round, phaseEndsAt: now + jackpotTiming.introMs } })
          : await beginBattle(prepared, now)
      return respond(isKey(key) ? privateData(await getProfile(key)) : {})
    }

    // Immediately start battle for current PLAY_CARD round
    if (method === 'POST' && query.has('battle_action')) {
      const VALID_BATTLE_ACTIONS = new Set(['auto', 'attack', 'ultimate', 'heal', 'guard', 'buff'])
      const senderKey = actorProfile ?? key
      if (!isKey(senderKey)) return { status: 401, body: { error: 'Kirjaudu sisään valitaksesi taidon.' } }
      const chosen = typeof input?.action === 'string' && VALID_BATTLE_ACTIONS.has(input.action) ? input.action : 'auto'
      const round = state.round
      if (!round || (round.phase !== 'PLAY_CARD' && round.phase !== 'REVEAL_AND_BATTLE')) {
        return { status: 409, body: { error: 'Kierros ei ole käynnissä.' } }
      }
      const slotIndex = round.slots.findIndex((s) => s.profile === senderKey)
      if (slotIndex < 0) {
        return { status: 409, body: { error: 'Korttisi ei ole tällä kierroksella.' } }
      }
      const slot = round.slots[slotIndex]
      if (raidUnit43(slot.draft.hero)) return { status: 409, body: { error: 'Joukkokortti käyttää omaa taitoaan.' } }
      const updatedSlots = round.slots.map((s, idx) => (idx === slotIndex ? { ...s, queuedAction: chosen } : s))

      if (round.phase === 'PLAY_CARD') {
        state = await saveTable({ ...state, round: { ...round, slots: updatedSlots } }, true)
        const profile = await getProfile(senderKey)
        return respond({ ...privateData(profile), battleAction: chosen })
      }

      // REVEAL_AND_BATTLE: patch the player's next upcoming turn (atMs > elapsed + 350) cleanly
      const elapsed = Math.max(0, now - round.startedAt)
      const nextChargeIdx = round.timeline.findIndex(
        (ev) => ev.kind === 'charge' && ev.slotId === slot.id && ev.atMs > elapsed + 350,
      )
      if (nextChargeIdx < 0) {
        state = await saveTable({ ...state, round: { ...round, slots: updatedSlots } }, true)
        const profile = await getProfile(senderKey)
        return respond({ ...privateData(profile), battleAction: chosen, battleActionNote: 'Vuorosi on jo käynnissä tai ohi.' })
      }

      const timeline = round.timeline.map((ev) => ({ ...ev }))
      // Find the action event immediately following this charge for the same slot
      let actionIdx = -1
      for (let i = nextChargeIdx + 1; i < timeline.length; i++) {
        if (timeline[i].slotId === slot.id && (timeline[i].kind === 'attack' || timeline[i].kind === 'ultimate' || timeline[i].kind === 'buff_ultimate' || timeline[i].kind === 'heal')) {
          actionIdx = i
          break
        }
        if (timeline[i].atMs - timeline[nextChargeIdx].atMs > 3000) break
      }

      if (actionIdx >= 0 && chosen !== 'auto') {
        const ev = timeline[actionIdx]
        const stats = cardStats(slot.draft, round.catalogRules ?? defaultCatalogRules)
        const actorName = (slot.draft.player ?? '').trim() || slot.draft.hero?.name || 'Sankari'
        if (chosen === 'heal') {
          const healAmt = Math.max(Math.round((stats.heal || 0) * 1.45), Math.round(slot.maxHp * 0.16), 8)
          const curHp = ev.slotHp ?? slot.startHp
          const nextHp = Math.min(slot.maxHp, curHp + healAmt)
          timeline[nextChargeIdx].ultimate = false
          timeline[actionIdx] = {
            ...ev,
            kind: 'heal',
            targetId: slot.id,
            healed: Math.max(1, nextHp - curHp) || healAmt,
            slotHp: nextHp,
            damage: undefined,
            missed: undefined,
            ticker: `💚 ${actorName} paransi (valittu taito): +${healAmt} HP`,
          }
        } else if (chosen === 'guard') {
          const shieldGrant = Math.max(10, Math.round((stats.shield || 6) * 1.45 + 8))
          const nextShield = (ev.shieldAfter ?? 0) + shieldGrant
          timeline[nextChargeIdx].ultimate = false
          timeline[nextChargeIdx].shieldBash = true
          timeline[actionIdx] = {
            ...ev,
            kind: 'buff_ultimate',
            ultName: 'Puolustusasento',
            buffShield: shieldGrant,
            shieldGrant,
            shieldAfter: nextShield,
            damage: undefined,
            missed: undefined,
            hits: [{ targetId: slot.id, damage: 0, slotHp: ev.slotHp ?? slot.startHp, shieldAfter: nextShield, ultAfter: ev.ultAfter ?? slot.startUlt }],
            ticker: `🛡 ${actorName} nosti puolustuksen (+${shieldGrant} Kilpi)!`,
          }
        } else if (chosen === 'buff') {
          timeline[nextChargeIdx].ultimate = false
          timeline[actionIdx] = {
            ...ev,
            kind: 'buff_ultimate',
            ultName: 'Taisteluhuuto',
            buffAtk: 4,
            buffCrit: 6,
            damage: undefined,
            missed: undefined,
            hits: round.slots.map((s) => ({ targetId: s.id, damage: 0, slotHp: s.startHp, shieldAfter: 0, ultAfter: s.startUlt })),
            ticker: `✨ ${actorName} käytti Taisteluhuudon (+4 Hyökk, +6% Kritti ryhmälle)!`,
          }
        }
      }

      state = await saveTable({ ...state, round: { ...round, slots: updatedSlots, timeline } }, true)
      const profile = await getProfile(senderKey)
      return respond({ ...privateData(profile), battleAction: chosen })
    }

    if (method === 'POST' && query.has('start')) {
      if (state.round.scheduled || state.round.phase !== 'PLAY_CARD' || !state.round.slots.length) {
        return { status: 409 }
      }
      state = await beginBattle(state, now)
      return respond(isKey(key) ? privateData(await getProfile(key)) : {})
    }

    // Seat up to twelve players; overflow reservations keep their FIFO position.
    if (method === 'POST' && query.has('join')) {
      if (!isKey(key)) return { status: 400 }
      if (input.hero?.katkoUnit != null || input.unitTicket43 != null) return { status: 403 }
      if (input.cancelQueue === true) {
        const waitlist = state.waitlist.filter(s => s.profile !== key)
        if (waitlist.length !== state.waitlist.length) state = await saveTable({ ...state, waitlist })
        return respond(privateData(await getProfile(key)))
      }
      if (state.round.phase !== 'PLAY_CARD' && !input.nextBoss) return { status: 409 }
      const round = state.round
      const seated = round.phase === 'REWARD' ? null : round.slots.find(s => s.profile === key)
      const queued = state.waitlist.find(s => s.profile === key)
      if (raidUnit43(seated?.draft.hero) || raidUnit43(queued?.draft.hero)) {
        return { status: 409, body: { error: 'Joukkokortti on jo ilmoitettu raidiin.' } }
      }
      const profile = await getProfile(key)
      let savedProfile = profile
      let draft, condition
      const ticket = input[unitTicket43]
      if (ticket) {
        if (ticket.owner !== key || actorProfile !== key) return { status: 403 }
        if (round.phase !== 'PLAY_CARD' || !regularRaid43(round) || seated || queued) {
          return { status: 409, body: { error: 'Tarvitset vapaan paikan tavallisessa bossiraidissa.' } }
        }
        const name = input.player || profile.player || selected(profile)?.draft.player || ticket.hero.name
        draft = { ...starterDraft, player: String(name).trim().slice(0, 25), hero: ticket.hero }
        condition = { ...freshCondition }
      } else {
        draft = readDraft(input)
        if (!draft) return { status: 400 }
        const row = selected(profile)
        if (!row || (draft.hero?.id ?? 'starter') !== profile.active) return { status: 409 }
        condition = row.condition
        const tierMax = maxUsesForTier(row.hero.tier)
        if (
          (condition.repairingRounds ?? 0) > 0 ||
          (Number.isFinite(tierMax) && (condition.spent ?? 0) >= tierMax)
        ) {
          return { status: 409 }
        }
        if ((input.generation ?? 1) !== condition.generation) return { status: 409 }
        draft = readDraft(input, row.hero)
        savedProfile = withCard(profile, draft, condition)
        await storage.setProfile(key, savedProfile)
      }
      const rules = round.phase === 'PLAY_CARD' ? round.catalogRules ?? defaultCatalogRules : catalogRules
      const view = conditionOf(draft, condition, rules)
      const entry = {
        id: nextId(),
        profile: key,
        bot: false,
        draft,
        condition,
        maxHp: view.maximum,
        startHp: view.hp,
        startUlt: view.ult,
      }
      const existingIndex = round.slots.findIndex((s) => s.profile === key)
      const nextSlots =
        existingIndex >= 0
          ? round.slots.map((s, i) => (i === existingIndex ? { ...entry, id: s.id } : s))
          : round.slots.length < MAX_RAID_SLOTS
            ? [...round.slots, entry]
            : null
      if (!nextSlots || round.phase !== 'PLAY_CARD') {
        const waitingIndex = state.waitlist.findIndex(s => s.profile === key)
        const waitlist = waitingIndex >= 0
          ? state.waitlist.map((s, i) => i === waitingIndex ? { ...entry, id: s.id } : s)
          : [...state.waitlist, entry]
        state = await saveTable({ ...state, waitlist })
        return respond(privateData(savedProfile))
      }

      const bossMaxHp = bossHpFor(round.bossId, nextSlots.length, round.bossBalance, round.bossRewards)
      state = await saveTable(
        {
          ...state,
          ...(ticket ? {} : { draft, condition }),
          round: {
            ...round,
            bossMaxHp,
            bossHp: bossMaxHp,
            slots: nextSlots,
          },
        },
        true,
      )
      return respond(privateData(savedProfile))
    }

    if (method === 'POST' && (query.has('attendance') || query.has('character') || query.has('select'))) {
      if (!isKey(key)) return { status: 400 }
      const profile = await getProfile(key)
      if (query.has('attendance')) {
        const last = await storage.getAttendance(key)
        if (last !== null && now - last < 15000) return respond(privateData(profile))
        await storage.setAttendance(key, now)
        if (chatDrops || last === null || now - last > 90000) return respond(privateData(profile))
        const total = (profile.watchMs ?? 0) + now - last
        const earned = Math.floor(total / 3600000) - Math.floor((profile.watchMs ?? 0) / 3600000)
        const next = { ...profile, watchMs: total, heroPackInventory: grantHeroPacks(profile.heroPackInventory, earned, Math.random, catalogRules) }
        await storage.setProfile(key, next)
        return respond(privateData(next))
      }
      if (query.has('character')) {
        if (!isKey(input.action)) return { status: 400 }
        if (profile.lastHeroPack?.action === input.action) {
          return respond({ ...privateData(profile), loot: profile.lastHeroPack.loot ?? [], characterLoot: profile.lastHeroPack.hero })
        }
        const requestedPack = input.packId === undefined ? availableHeroPacks(catalogRules)[0] : findHeroPack(input.packId)
        if (!requestedPack) return { status: 400 }
        if (!packAllowed(requestedPack.id, catalogRules) || !heroPackHasCards(requestedPack, catalogRules)) {
          return { status: 409, body: { error: 'Pakka ei ole tällä hetkellä avattavissa.' } }
        }
        const owned = profile.heroPackInventory[requestedPack.id] ?? 0
        if (owned < 1 && (!requestedPack.active || profile.characterPacks < 1)) return { status: 409 }
        const activeDraft = selected(profile)?.draft ?? starterDraft
        const activeStats = cardStats(activeDraft, catalogRules)
        const drawRules = forPack(catalogRules, requestedPack.id)
        const rawHero = drawHero(nextId(), Math.random, activeStats.rarityFind ?? 0, requestedPack, drawRules)
        if (!rawHero) return { status: 409 }
        const finderName = cleanActorName(input.player || profile.player || activeDraft.player, 'Seikkailija')
        const hero = { ...rawHero, provenance: createCardProvenance(finderName, now, requestedPack.name) }
        const loot = drawPack(profile.unique, activeStats.rarityFind ?? 0, packCounts.themedGear, collection, drawRules)
        const row = heroRow(hero, requestedPack.background)
        const gearNames = loot.map((id) => allConsumables.find((c) => c.id === id)?.label ?? id)
        const next = appendActivity({
          ...profile,
          unique: [...profile.unique, ...loot.filter((id) => rarity(id) === 'unique')],
          gearStock: addGear(profile.gearStock, loot),
          characterPacks: profile.characterPacks - (owned > 0 ? 0 : 1),
          heroPackInventory: { ...profile.heroPackInventory, [requestedPack.id]: Math.max(0, owned - 1) },
          lastHeroPack: { action: input.action, hero, loot },
          ...replaceHeroes(profile, [...profile.heroes, row]),
        }, {
          category: 'loot',
          icon: '🎴',
          title: `Avattu ${requestedPack.name}-pakka: ${hero.name} (${tiers[hero.tier]?.label ?? ''})`,
          detail: gearNames.length ? `Lisäksi: ${gearNames.join(', ')}` : undefined,
        }, now)
        await storage.setProfile(key, next)
        if (hero.tier >= 4) {
          state = await saveTable(
            {
              ...state,
              opening: {
                id: input.action,
                player: activeDraft.player || 'Katsoja',
                rare: loot.filter(id => rarity(id) !== 'regular'),
                items: loot,
                heroDrafts: [row.draft],
                kind: 'character',
                character: hero.name,
                characterTier: tiers[hero.tier].label,
              },
            },
            true,
          )
        }
        return respond({ ...privateData(next), loot, characterLoot: hero })
      }
      const target = profile.heroes.find((row) => row.hero.id === input.select)
      if (!target || input.active !== profile.active) return { status: 409 }
      const old = selected(profile)
      if (!old) return { status: 409 }
      const outgoing = readDraft(input, old.hero)
      if (!outgoing || (input.hero?.id ?? 'starter') !== old.hero.id || input.generation !== old.condition.generation) {
        return { status: 409 }
      }
      const next = {
        ...withCard(profile, { ...outgoing, hero: old.hero }, old.condition),
        active: target.hero.id,
        condition: target.condition,
      }
      await storage.setProfile(key, next)
      state = await saveTable({ ...state, draft: { ...target.draft, hero: target.hero }, condition: target.condition }, true)
      return respond(privateData(next))
    }

    if (method === 'POST' && query.has('awaken_gear')) {
      if (!isKey(key)) return { status: 400, body: { error: 'Virheellinen profiili.' } }
      const kind = input?.kind === 'reroll' ? 'reroll' : 'awaken'
      const profile = await getProfile(key)
      const existingAw = sanitizeAwakenedGearList(profile.awakenedGear, catalogRules)
      const cents = Math.round((profile.gold ?? 0) * 100)
      const raidIds = reservedRaidHeroes(state, key)
      const materialError = 'Valitse yksi muu vapaa kortti uhriksi. Myös Common käy.'

      if (kind === 'awaken') {
        const item = allConsumables.find((entry) => entry.id === input?.itemId)
        if (!item || !hasHiddenStats(item, catalogRules)) {
          return { status: 400, body: { error: 'Tätä korttia ei voi päivittää.' } }
        }
        const rules = gearAwakenRules(item, false)
        const plan = planGearMaterial(profile, existingAw, item, null, rules, input, raidIds)
        if (!plan) {
          return {
            status: 409,
            body: {
              error: rules.anyMaterial ? materialError : `Tarvitset vähintään ${rules.totalRequiredOnAwaken} kpl korttia ${item.label} (1 pohjakortti + ${rules.sacrificeCopies} uhrattavaa).`,
            },
          }
        }
        const costCents = Math.round(rules.costCoins * 100)
        if (cents < costCents) {
          return { status: 409, body: { error: `Ei tarpeeksi kultaa (vaatii ${rules.costCoins.toFixed(2).replace('.', ',')} kultaa).` } }
        }
        const submittedChance = Number(input?.lockedChance)
        const chance = Number.isFinite(submittedChance)
          ? Math.max(rules.minChance, Math.min(rules.maxChance, Math.round(submittedChance)))
          : rules.baseChance
        const succeeded = Math.random() * 100 < chance

        // Consume gold + sacrifice copies; on success also consume the base copy to mint the individual awakened gear card!
        const copiesConsumed = succeeded ? rules.totalRequiredOnAwaken : rules.sacrificeCopies
        if (succeeded) plan.gearStock[item.id]--
        let mintedCard = null
        let nextAwakened = plan.awakenedGear
        if (succeeded) {
          const rolled = rollGearHiddenStats(item, null, Math.random, catalogRules)
          mintedCard = {
            id: `ag_${nextId()}`,
            itemId: item.id,
            hiddenStats: rolled.hiddenStats,
            qualityPct: rolled.qualityPct,
            isMaxed: rolled.isMaxed,
            rerolls: 0,
            createdAt: now,
          }
          nextAwakened = [mintedCard, ...plan.awakenedGear]
        }
        const statSummary = mintedCard
          ? itemHiddenStatSpec(item, catalogRules)
            .filter((s) => Number(mintedCard.hiddenStats[s.key] ?? 0) > 0)
            .map((s) => `${s.label} +${mintedCard.hiddenStats[s.key]}${s.suffix}`)
            .join(', ')
          : ''
        const nextProfile = appendActivity({
          ...profile,
          gold: roundGold((cents - costCents) / 100),
          ...plan,
          awakenedGear: nextAwakened,
        }, {
          category: 'shop',
          icon: succeeded ? '✨' : '💨',
          title: succeeded ? `Kortti päivitetty: ${item.label}` : `Kortin päivitys epäonnistui: ${item.label}`,
          detail: succeeded
            ? `${statSummary} (${mintedCard.qualityPct} % · ${chance} % mahd.)`
            : `Uhrikortit (${rules.sacrificeCopies} kpl) ja ${formatCentsFi(costCents)} kuluivat (${chance} % mahd.)`,
        }, now)
        await storage.setProfile(key, nextProfile)
        return respond({
          ...privateData(nextProfile),
          awakenResult: {
            kind: 'awaken',
            succeeded,
            itemId: item.id,
            itemLabel: item.label,
            chance,
            cost: rules.costCoins,
            copiesConsumed,
            card: mintedCard,
          },
        })
      }

      // kind === 'reroll': improve an existing awakened gear card toward max!
      const target = existingAw.find((entry) => entry.id === input?.awakenedId)
      const item = target ? allConsumables.find((entry) => entry.id === target.itemId) : null
      if (!target || !item) {
        return { status: 409, body: { error: 'Päivitettyä korttia ei löytynyt.' } }
      }
      if (target.isMaxed) {
        return { status: 409, body: { error: 'Tämän kortin kaikki ominaisuudet ovat jo maksimissa!' } }
      }
      const rules = gearAwakenRules(item, true)
      const plan = planGearMaterial(profile, existingAw, item, target.id, rules, input, raidIds)
      if (!plan) {
        return {
          status: 409,
          body: { error: rules.anyMaterial ? materialError : `Parantamiseen tarvitaan ${rules.sacrificeCopies} kpl peruskorttia ${item.label} varastosta.` },
        }
      }
      const costCents = Math.round(rules.costCoins * 100)
      if (cents < costCents) {
        return { status: 409, body: { error: `Ei tarpeeksi kultaa (vaatii ${rules.costCoins.toFixed(2).replace('.', ',')} kultaa).` } }
      }
      const submittedChance = Number(input?.lockedChance)
      const chance = Number.isFinite(submittedChance)
        ? Math.max(rules.minChance, Math.min(rules.maxChance, Math.round(submittedChance)))
        : rules.baseChance
      const succeeded = Math.random() * 100 < chance

      const prevStats = { ...target.hiddenStats }
      let updatedCard = target
      if (succeeded) {
        const rolled = rollGearHiddenStats(item, target.hiddenStats, Math.random, catalogRules)
        updatedCard = {
          ...target,
          hiddenStats: rolled.hiddenStats,
          qualityPct: rolled.qualityPct,
          isMaxed: rolled.isMaxed,
          rerolls: (target.rerolls ?? 0) + 1,
        }
      }
      const nextAwakened = plan.awakenedGear.map((entry) => (entry.id === target.id ? updatedCard : entry))
      const prevUnlockedCount = Object.keys(prevStats).filter((k) => Number(prevStats[k] ?? 0) > 0).length
      const nextUnlockedCount = Object.keys(updatedCard.hiddenStats ?? {}).filter((k) => Number(updatedCard.hiddenStats[k] ?? 0) > 0).length
      const didUnlockAnother = succeeded && nextUnlockedCount > prevUnlockedCount
      const statSummary = itemHiddenStatSpec(item, catalogRules)
        .filter((s) => Number(updatedCard.hiddenStats[s.key] ?? 0) > 0)
        .map((s) => `${s.label} +${updatedCard.hiddenStats[s.key]}${s.suffix}`)
        .join(', ')
      const didImprove = succeeded && !didUnlockAnother && updatedCard.qualityPct > target.qualityPct
      const nextProfile = appendActivity({
        ...profile,
        gold: roundGold((cents - costCents) / 100),
        ...plan,
        awakenedGear: nextAwakened,
      }, {
        category: 'shop',
        icon: didUnlockAnother ? '✨' : didImprove ? '🌟' : succeeded ? '🎲' : '💨',
        title: didUnlockAnother
          ? `Uusi ominaisuus avattu: ${item.label}`
          : didImprove
            ? `Korttia parannettu: ${item.label}`
            : succeeded
              ? `Kortti heitetty uudelleen: ${item.label}`
              : `Kortin parannus epäonnistui: ${item.label}`,
        detail: succeeded
          ? `${statSummary} (${updatedCard.qualityPct} % · ${chance} % mahd.)`
          : `Kortti säilyi ennallaan, ${rules.sacrificeCopies} uhrikorttia ja ${formatCentsFi(costCents)} kuluivat.`,
      }, now)
      await storage.setProfile(key, nextProfile)
      return respond({
        ...privateData(nextProfile),
        awakenResult: {
          kind: 'reroll',
          succeeded,
          itemId: item.id,
          itemLabel: item.label,
          chance,
          cost: rules.costCoins,
          copiesConsumed: rules.sacrificeCopies,
          prevStats,
          card: updatedCard,
        },
      })
    }

    if (method === 'POST' && query.has('equipStock')) {
      if (!isKey(key)) return { status: 400 }
      const profile = await getProfile(key)
      const row = selected(profile)
      if (!row || row.hero.id !== input.active || row.condition.generation !== input.generation) return { status: 409 }

      // Equip an individual awakened gear instance (attaching its rolled hiddenStats to the hero slot!)
      if (typeof input.awakenedId === 'string' && input.awakenedId) {
        const existingAw = sanitizeAwakenedGearList(profile.awakenedGear)
        const awCard = existingAw.find((entry) => entry.id === input.awakenedId)
        const item = awCard ? allConsumables.find((entry) => entry.id === awCard.itemId) : null
        if (!awCard || !item) return { status: 409 }
        const slotKey = item.slot === 'weapon' ? 'weapon' : item.slot
        const nextAwMods = { ...(row.draft.awakenedMods ?? {}), [slotKey]: { ...awCard.hiddenStats } }
        const draft = readDraft({
          ...row.draft,
          ...(item.slot === 'weapon' ? { weapon: item.id } : { parts: { ...row.draft.parts, [item.slot]: item.id } }),
          awakenedMods: nextAwMods,
        }, row.hero)
        if (!draft || (item.slot === 'weapon' ? draft.weapon : draft.parts[item.slot]) !== item.id) return { status: 409 }
        const next = {
          ...withCard(profile, draft, row.condition),
          awakenedGear: existingAw.filter((entry) => entry.id !== awCard.id),
        }
        await storage.setProfile(key, next)
        return respond(privateData(next))
      }

      const item = allConsumables.find((entry) => entry.id === input.itemId)
      if (!item) return { status: 409 }
      const slotKey = item.slot === 'weapon' ? 'weapon' : item.slot
      const current = item.slot === 'weapon' ? row.draft.weapon : row.draft.parts[item.slot]
      const currentHasAwakened = Boolean(row.draft.awakenedMods?.[slotKey])
      if (current === item.id && !currentHasAwakened) return respond(privateData(profile))
      if (!(profile.gearStock?.[item.id] > 0)) return { status: 409 }
      const nextAwMods = { ...(row.draft.awakenedMods ?? {}) }
      delete nextAwMods[slotKey]
      const draft = readDraft({
        ...row.draft,
        ...(item.slot === 'weapon' ? { weapon: item.id } : { parts: { ...row.draft.parts, [item.slot]: item.id } }),
        awakenedMods: nextAwMods,
      }, row.hero)
      if (!draft || (item.slot === 'weapon' ? draft.weapon : draft.parts[item.slot]) !== item.id) return { status: 409 }
      const next = { ...withCard(profile, draft, row.condition), gearStock: { ...profile.gearStock, [item.id]: profile.gearStock[item.id] - 1 } }
      await storage.setProfile(key, next)
      return respond(privateData(next))
    }

    if (method === 'POST' && query.has('open')) {
      if (!isKey(key) || !isKey(input.action)) return { status: 400 }
      const profile = await getProfile(key)
      const packId = input.packId ?? equipmentPack.id
      if (!boosterPacks.some(({ id }) => id === packId)) return { status: 400 }
      const prior = await storage.getEconomyReceipt?.(key, input.action)
      if (prior) return prior.kind === 'open-pack' && prior.packId === packId
        ? respond({ ...privateData(profile), loot: prior.loot, characterLoots: prior.characterLoots })
        : { status: 409 }
      if (profile.lastPack?.id === input.action) {
        return (profile.lastPack.packId ?? equipmentPack.id) === packId
          ? respond({ ...privateData(profile), loot: profile.lastPack.loot, characterLoots: profile.lastPack.characterLoots })
          : { status: 409 }
      }
      const basePack = packId === equipmentPack.id
      const count = basePack ? profile.packs : profile.heroPackInventory[packId]
      if (!(count > 0)) return { status: 409 }
      if (!packHasCards(packId, catalogRules)) return { status: 409, body: { error: 'Pakka ei ole tällä hetkellä avattavissa.' } }
      const activeStats = cardStats(selected(profile)?.draft ?? starterDraft, catalogRules)
      const finderName = cleanActorName(input.player || profile.player || profile.ownDraft?.player, 'Seikkailija')
      const { loot, heroes } = drawBooster(packId, profile, activeStats.rarityFind ?? 0, catalogRules, finderName, now)
      if (!loot.length && !heroes.length) return { status: 409, body: { error: 'Pakassa ei ole enää sinulle arvottavia kortteja.' } }
      const characterLoots = heroes.map(({ hero }) => hero)
      const packMeta = findShopPack(packId)
      const openedItems = [
        ...characterLoots.map((h) => `${h.name} (${tiers[h.tier]?.label ?? ''})`),
        ...loot.map((id) => allConsumables.find((c) => c.id === id)?.label ?? id),
      ]
      const next = appendActivity({
        ...profile,
        packs: basePack ? count - 1 : profile.packs,
        heroPackInventory: basePack ? profile.heroPackInventory : { ...profile.heroPackInventory, [packId]: count - 1 },
        gearStock: addGear(profile.gearStock, loot),
        unique: [...profile.unique, ...loot.filter((id) => rarity(id) === 'unique')],
        lastPack: { id: input.action, packId, loot, characterLoots },
        ...replaceHeroes(profile, [...profile.heroes, ...heroes]),
      }, {
        category: 'loot',
        icon: '📦',
        title: `Avattu ${packMeta?.name ?? packId}`,
        detail: openedItems.join(', '),
      }, now)
      if (storage.commitEconomy) {
        await storage.commitEconomy({
          profiles: [[key, next]],
          receipt: { key, action: input.action, result: { kind: 'open-pack', packId, loot, characterLoots } },
        })
      } else {
        await storage.setProfile(key, next)
      }
      const player = readDraft(input)?.player || 'Katsoja'
      const opening = { id: input.action, player, items: loot, heroDrafts: heroes.map(row => row.draft), rare: loot.filter((id) => rarity(id) !== 'regular') }
      const rareHero = characterLoots.filter((hero) => hero.tier >= 4).sort((a, b) => b.tier - a.tier)[0]
      if (rareHero) Object.assign(opening, { kind: 'character', character: rareHero.name, characterTier: tiers[rareHero.tier].label })
      if (opening.rare.length || rareHero) {
        state = await saveTable({ ...state, opening }, true)
      }
      return respond({ ...privateData(next), loot, characterLoots })
    }

    let draft = readDraft(input)
    if (!draft) return { status: 400 }
    let hit = state.hit
    if (!isKey(key)) return { status: 400 }
    const profile = await getProfile(key)
    const row = selected(profile)
    if (!row || (draft.hero?.id ?? 'starter') !== profile.active) return { status: 409 }
    draft = readDraft(input, row.hero)
    if (method === 'PUT' && input.preserveAppearance === true) {
      draft = readDraft({ ...draft, appearance: row.draft.appearance }, row.hero)
    }
    let condition = row.condition
    if ((input.generation ?? 1) !== condition.generation) return { status: 409 }

    let nextPacks = profile.packs
    const tierMax = maxUsesForTier(row.hero.tier)
    const isBroken = Number.isFinite(tierMax) && (condition.spent ?? 0) >= tierMax
    if (method === 'POST' && query.has('new')) {
      if (!condition.fallen && !isBroken) return { status: 409 }
      if (profile.active !== 'starter') return { status: 409 }
      draft = { ...starterDraft, hero: row.hero, player: draft.player, background: draft.background }
      condition = { ...freshCondition, generation: condition.generation + 1 }
      await storage.setProfile(key, withCard(profile, draft, condition))
    } else if (method === 'POST') {
      if (condition.fallen || isBroken || input.spent !== condition.spent) return { status: 409 }
      const stats = cardStats(draft, catalogRules)
      const bossBefore = hit?.health || practiceMaxHealth
      const canUlt = hasUltimateForTier(row.hero.tier)
      const currentUlt = canUlt ? (condition.ult ?? 0) : 0
      const ultFired = canUlt && currentUlt >= ultMax
      const missed = !ultFired && missesStrike(stats)
      const critical = !missed && ((!ultFired && stats.guaranteedCritical) || Math.random() * 100 < stats.critical)
      const ultimate = ultFired || (!missed && canUlt && row.hero.skill === 'nova' && (condition.spent + 1) % 3 === 0)
      const base = ultFired ? Math.round(stats.attack * 2.1 + row.hero.tier * 4) : stats.attack + (ultimate ? 12 + row.hero.tier * 2 : 0)
      const damage = missed ? 0 : Math.min(bossBefore, critical ? Math.round(base * 1.5) : base)
      const health = bossBefore - damage
      const previousHero = conditionOf(draft, condition, catalogRules).hp
      const afterCounter = Math.max(0, previousHero - (health > 0 ? Math.max(1, 13 - stats.shield) : 0))
      const healed = afterCounter > 0 ? Math.min(stats.heal, stats.vitality - afterCounter) : 0
      const id = nextId()
      const heroHealth = afterCounter + healed
      const ultGain = !canUlt || ultFired ? 0 : (missed ? 0 : critical ? ultGainCrit : ultGainHit) + (previousHero - afterCounter > 0 ? ultGainDamaged : 0)
      const nextUlt = !canUlt || ultFired ? 0 : Math.min(ultMax, currentUlt + ultGain)
      condition = { ...condition, wounds: stats.vitality - heroHealth, spent: condition.spent + 1, fallen: heroHealth === 0, ult: nextUlt }
      nextPacks = profile.packs + Number(health === 0 && packHasCards(equipmentPack.id, catalogRules))
      await storage.setProfile(key, { ...withCard(profile, draft, condition), packs: nextPacks })
      hit = { id, draft, condition, damage, counter: previousHero - afterCounter, health, heroHealth, healed, critical, ultimate, ...(missed ? { missed } : {}) }
    } else if (JSON.stringify(row.draft) !== JSON.stringify(draft)) {
      await storage.setProfile(key, withCard(profile, draft, condition))
    }

    state = await saveTable({ ...state, draft, condition, hit }, true)
    return respond({ packs: nextPacks, ownCondition: condition })
  }

  let pending = Promise.resolve()
  /** @template T @param {() => Promise<T>} operation */
  const run = (operation) => {
    const next = pending.then(operation)
    pending = next.then(() => undefined, () => undefined)
    return next
  }

  return {
    handleRequest: (request) => run(() => handleRequest(request)),
    reconcile: (now) => run(() => reconcile(now)),
    getPublicState: () => run(async () => publicTableState(await reconcile(Date.now()))),
  }
}
