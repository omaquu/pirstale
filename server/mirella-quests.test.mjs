import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allConsumables, freshCondition, itemTier, starterDraft } from '../src/cards/equipment.mjs'
import { eligibleGear } from '../src/cards/packPools.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import {
  activeMirellaShopDiscount,
  applyMirellaFavorDelta,
  buildMirellaQuests,
  computeMirellaFavor,
  eligibleQuestHeroes,
  ensureGlobalMirellaQuest,
  flashQuestWindow,
  GLOBAL_QUEST_MAX_AGE_MS,
  MIRELLA_FAVOR_DECAY_GRACE_MS,
  MIRELLA_SET_IDS,
  MIRELLA_UNIQUE_DISCOUNT_ITEM_ID,
  pickWeightedMirellaItem,
  questHourIndex,
  rollMysteryQuestReward,
} from '../src/player/mirellaQuests.mjs'
import { merchantShelf } from '../src/player/trading.mjs'
import { createWorkshopEngine, makeInitialTableState, normalizeProfile } from './workshop-core.mjs'

function makePlainHeroRow(name, tier, id = crypto.randomUUID(), overrides = {}) {
  const hero = { id, name, tier, affinity: 'Taikuri', packId: 'usvavala', ...(overrides.hero ?? {}) }
  const draft = { ...starterDraft, hero, parts: { ...starterDraft.parts, ...(overrides.parts ?? {}) }, ...(overrides.weapon ? { weapon: overrides.weapon } : {}) }
  return { hero, draft, condition: { ...freshCondition, ...(overrides.condition ?? {}) } }
}

function seedProfileForRequirements(requirements, extra = 0) {
  const gearStock = {}
  const activeHero = makePlainHeroRow('Halla', 5, 'active-halla')
  const heroes = [activeHero]
  for (const req of requirements) {
    if (req.kind === 'hero') {
      for (let i = 0; i < req.count + extra; i++) {
        heroes.push(makePlainHeroRow(req.heroName, req.heroTier))
      }
    } else {
      gearStock[req.itemId] = (gearStock[req.itemId] ?? 0) + req.count + extra
    }
  }
  return { gearStock, heroes, active: activeHero.hero.id }
}

function makeTestEngine(profileKey, initialProfile, initialMerchant = []) {
  let state = makeInitialTableState()
  const profiles = new Map([[profileKey, normalizeProfile(initialProfile)]])
  const receipts = new Map()
  const listings = [...initialMerchant]
  const engine = createWorkshopEngine({
    storage: {
      getTable: async () => state,
      setTable: async (next) => { state = next },
      getProfile: async (k) => profiles.get(k) ?? normalizeProfile(),
      setProfile: async (k, next) => { profiles.set(k, next) },
      getEconomyReceipt: async (k, a) => receipts.get(`${k}:${a}`) ?? null,
      listPackListings: async () => [...listings],
      listMerchantCards: async () => [...listings],
      commitEconomy: async ({ profiles: updatedProfiles = [], receipt, listingToAdd, listingToRemove }) => {
        for (const [pk, prof] of updatedProfiles) profiles.set(pk, prof)
        if (receipt) receipts.set(`${receipt.key}:${receipt.action}`, receipt.result)
        if (listingToRemove) {
          const idx = listings.findIndex((l) => l.id === listingToRemove)
          if (idx >= 0) listings.splice(idx, 1)
        }
        if (listingToAdd) listings.push(listingToAdd)
        return true
      },
    },
  })
  return { engine, getProfile: () => profiles.get(profileKey), getMerchantListings: () => listings }
}

test('Mirella exclusive 5-piece set has >= Rare tiers, 1 Legendary, 1 Unique, and never drops from normal packs or random merchant shelf', () => {
  const items = MIRELLA_SET_IDS.map((id) => allConsumables.find((c) => c.id === id))
  assert.equal(items.length, 5)
  assert.ok(items.every(Boolean))

  const tiers = items.map((i) => itemTier(i.id).tier)
  assert.ok(tiers.every((t) => ['rare', 'epic', 'legendary', 'unique'].includes(t)))
  assert.equal(tiers.filter((t) => t === 'legendary').length, 1)
  assert.equal(tiers.filter((t) => t === 'unique').length, 1)

  const eligibleIds = new Set(eligibleGear(allConsumables).map((c) => c.id))
  for (const id of MIRELLA_SET_IDS) {
    assert.equal(eligibleIds.has(id), false, `${id} must not drop in regular packs`)
  }

  for (let slot = 0; slot < 25; slot++) {
    const shelf = merchantShelf([], slot * 3 * 60 * 60 * 1000, {
      consumables: allConsumables,
      itemTierFn: (id) => itemTier(id).tier,
    })
    for (const card of shelf) {
      assert.equal(MIRELLA_SET_IDS.includes(card.packId), false, `${card.packId} must not appear on random 3h shelf`)
    }
  }
})

test('daily quest burns delivered cards permanently (not added to Mirella resale stock), grants reward, and prevents double-claim', async t => {
  const key = crypto.randomUUID()
  const now = Date.UTC(2026, 11, 25, 12, 0, 0)
  t.mock.method(Date, 'now', () => now)
  const preview = buildMirellaQuests(key, now, {}, {})
  assert.equal(preview.daily.claimed, false)
  assert.equal(preview.daily.canClaim, false)

  const seeded = seedProfileForRequirements(preview.daily.requirements, 1)

  const { engine, getProfile, getMerchantListings } = makeTestEngine(key, {
    gold: 10,
    ...seeded,
  })

  const res = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'daily', questId: preview.daily.id },
    now,
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.merchantQuests.completedCount, 1)
  assert.equal(res.body.merchantQuests.daily.claimed, true)
  assert.equal(res.body.merchantQuests.daily.canClaim, false)

  // Every required card (gear, weapon, or spare hero) was burned and NONE entered Mirella's resale stock
  const updated = getProfile()
  for (const req of preview.daily.requirements) {
    if (req.kind === 'hero') {
      assert.equal(eligibleQuestHeroes(updated.heroes, req.heroName, req.heroTier, { activeId: updated.active }).length, 1)
    } else {
      assert.equal(updated.gearStock[req.itemId], 1)
    }
  }
  assert.equal(getMerchantListings().length, 0)

  // Double-claim on same day is rejected
  const second = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'daily' },
    now,
  })
  assert.equal(second.status, 409)
})

test('Mirella favor meter boosts rare special quest chances (1%-5% daily/weekly, 2%-10% monthly), rises on quests/buys/sells, decays without quests, and keeps Unique truly rare', async () => {
  const t0 = Date.UTC(2026, 11, 25, 12, 0, 0)
  const zero = buildMirellaQuests('p1', t0, { completedCount: 0, favor: 0, favorUpdatedAt: t0 }, {})
  assert.equal(zero.favor, 0)
  assert.equal(zero.favorBoostMultiplier, 1)
  assert.equal(zero.specialChancePercent, 1)
  assert.equal(zero.monthlySpecialChancePercent, 2)

  const mid = buildMirellaQuests('p1', t0, { completedCount: 2, favor: 50, favorUpdatedAt: t0, lastQuestAt: t0 }, {})
  assert.equal(mid.favor, 50)
  assert.equal(mid.favorBoostMultiplier, 3)
  assert.equal(mid.specialChancePercent, 3)
  assert.equal(mid.monthlySpecialChancePercent, 6)

  // Decay kicks in after 24h without a quest (-6 favor/day)
  const after3Days = computeMirellaFavor({ favor: 50, favorUpdatedAt: t0, lastQuestAt: t0 }, t0 + 3 * 86_400_000)
  assert.equal(after3Days.isDecaying, true)
  assert.equal(after3Days.favor, 38) // 2 days past 24h grace * -6/day = -12

  // Buying/selling lifts favor, but doesn't reset quest decay anchor; doing a quest DOES reset grace
  const afterBuy = applyMirellaFavorDelta({ favor: 50, favorUpdatedAt: t0, lastQuestAt: t0 }, 4, t0 + 3 * 86_400_000, { isQuest: false })
  assert.equal(afterBuy.favor, 42)
  assert.equal(afterBuy.lastQuestAt, t0)
  const afterQuest = applyMirellaFavorDelta(afterBuy, 14, t0 + 3 * 86_400_000, { isQuest: true })
  assert.equal(afterQuest.favor, 56)
  assert.equal(afterQuest.lastQuestAt, t0 + 3 * 86_400_000)
  assert.equal(computeMirellaFavor(afterQuest, t0 + 3 * 86_400_000 + MIRELLA_FAVOR_DECAY_GRACE_MS - 1000).isDecaying, false)

  // At max 100 favor, daily special chance hits the rare 5% cap (still rare!)
  let specialHits = 0
  const totalRolls = 600
  for (let d = 0; d < totalRolls; d++) {
    const dayTs = Date.UTC(2026, 0, 1) + d * 86_400_000
    const q = buildMirellaQuests(`player-${d}`, dayTs, { completedCount: 5, favor: 100, favorUpdatedAt: dayTs, lastQuestAt: dayTs }, {})
    if (q.daily.isMirellaSpecial) {
      specialHits++
      assert.equal(q.daily.reward.kind, 'item')
      assert.ok(MIRELLA_SET_IDS.includes(q.daily.reward.itemId))
    }
  }
  assert.ok(specialHits >= 12 && specialHits <= 54, `Expected ~5% special quests at 100 favor, got ${specialHits}/${totalRolls}`)

  // Even if player owns all 4 non-Unique Mirella items, Unique crown must STILL stay ~1% rare (never 100%)
  const allNonUnique = new Set(MIRELLA_SET_IDS.filter((id) => id !== MIRELLA_UNIQUE_DISCOUNT_ITEM_ID))
  let uniqueHits = 0
  const U = 1000
  for (let i = 0; i < U; i++) {
    const picked = pickWeightedMirellaItem(`u-test-${i}`, allNonUnique, { minTier: 'rare' })
    if (picked.id === MIRELLA_UNIQUE_DISCOUNT_ITEM_ID) uniqueHits++
  }
  assert.ok(uniqueHits >= 2 && uniqueHits <= 28, `Expected ~1% Unique inside Mirella set, got ${uniqueHits}/${U}`)

  // Buying a pack & selling a card to Mirella raise favor via API
  const key = crypto.randomUUID()
  const { engine, getProfile } = makeTestEngine(key, {
    gold: 100,
    gearStock: { ax_soot_wings: 1 },
  })
  const market = await engine.handleRequest({ method: 'GET', query: new URLSearchParams(`market=1&profile=${key}`), now: t0 })
  const packId = market.body.shopStock.offers[0].id
  const buyRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'shop', packId },
    now: t0,
  })
  assert.equal(buyRes.status, 200)
  assert.equal(getProfile().merchantQuests.favor, 4)

  const sellRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'sell', itemId: 'ax_soot_wings' },
    now: t0,
  })
  assert.equal(sellRes.status, 200)
  assert.ok(getProfile().merchantQuests.favor > 4)
})

test('Mirella Unique crown grants extra 15% discount in Mirella shop ONLY when equipped on the active selected hero', async () => {
  const key = crypto.randomUUID()
  const now = Date.UTC(2026, 11, 25, 12, 0, 0)
  const usvaHero = { id: 'usva-kaiku', name: 'Kaiku', tier: 3, affinity: 'Taikuri', packId: 'usvavala' }
  const plainDraft = { ...starterDraft, hero: usvaHero }
  const crownDraft = { ...plainDraft, parts: { ...plainDraft.parts, ears: MIRELLA_UNIQUE_DISCOUNT_ITEM_ID } }

  assert.equal(activeMirellaShopDiscount(plainDraft), 0)
  assert.equal(activeMirellaShopDiscount(crownDraft), 15)

  const { engine: plainEngine } = makeTestEngine(key, {
    gold: 100,
    active: usvaHero.id,
    heroes: [{ hero: usvaHero, draft: plainDraft, condition: freshCondition }],
  })
  const { engine: crownEngine, getProfile: getCrownProfile } = makeTestEngine(key, {
    gold: 100,
    active: usvaHero.id,
    heroes: [{ hero: usvaHero, draft: crownDraft, condition: freshCondition }],
  })

  const plainMarket = await plainEngine.handleRequest({ method: 'GET', query: new URLSearchParams(`market=1&profile=${key}`), now })
  const crownMarket = await crownEngine.handleRequest({ method: 'GET', query: new URLSearchParams(`market=1&profile=${key}`), now })

  assert.equal(plainMarket.body.mirellaDiscountPercent, 0)
  assert.equal(crownMarket.body.mirellaDiscountPercent, 15)

  const plainPack = plainMarket.body.shopStock.offers[0]
  const crownPack = crownMarket.body.shopStock.offers[0]
  assert.ok(crownPack.priceCents < plainPack.priceCents)
  assert.equal(crownPack.originalPriceCents, plainPack.priceCents)

  const buyPack = await crownEngine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'shop', packId: crownPack.id },
    now,
  })
  assert.equal(buyPack.status, 200)
  assert.equal(Math.round(getCrownProfile().gold * 100), 10000 - crownPack.priceCents)

  const plainCard = plainMarket.body.merchantCards[0]
  const crownCard = crownMarket.body.merchantCards[0]
  assert.ok(crownCard.priceCents < plainCard.priceCents)

  const buyCard = await crownEngine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'resale', listingId: crownCard.id, expectedPriceCents: crownCard.priceCents },
    now,
  })
  assert.equal(buyCard.status, 200)
})

test('monthly quest burns delivered cards permanently, grants reward, and prevents double-claim within same month', async t => {
  const key = crypto.randomUUID()
  const now = Date.UTC(2026, 11, 25, 12, 0, 0)
  t.mock.method(Date, 'now', () => now)
  const preview = buildMirellaQuests(key, now, {}, {})
  assert.ok(preview.monthly)
  assert.equal(preview.monthly.slot, 'monthly')
  assert.equal(preview.monthly.claimed, false)
  assert.equal(preview.monthly.canClaim, false)

  const seeded = seedProfileForRequirements(preview.monthly.requirements, 0)

  const { engine, getProfile } = makeTestEngine(key, {
    gold: 10,
    ...seeded,
  })

  const res = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'monthly', questId: preview.monthly.id },
    now,
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.merchantQuests.monthly.claimed, true)
  assert.equal(res.body.merchantQuests.monthly.canClaim, false)

  for (const req of preview.monthly.requirements) {
    if (req.kind === 'hero') {
      assert.equal(eligibleQuestHeroes(getProfile().heroes, req.heroName, req.heroTier, { activeId: getProfile().active }).length, 0)
    } else {
      assert.equal(getProfile().gearStock[req.itemId] ?? 0, 0)
    }
  }

  const second = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'monthly' },
    now,
  })
  assert.equal(second.status, 409)
})

test('flash hourly Pikaquest has a 15-25 min active window, supports both Mysteerikortti and Mysteerikorttipakka, and rejects out-of-window claims', async () => {
  const now = Date.now()
  const hour = questHourIndex(now)

  // Verify window duration is always 15..25 min and both mystery card & mystery pack variants occur
  let cardKey = null
  let packKey = null
  let inactiveKey = null
  for (let i = 0; i < 400 && (!cardKey || !packKey || !inactiveKey); i++) {
    const candidate = crypto.randomUUID()
    const win = flashQuestWindow(candidate, hour)
    assert.ok(win.durationMinutes >= 15 && win.durationMinutes <= 25)
    assert.equal(win.endAt - win.startAt, win.durationMinutes * 60_000)
    const preview = buildMirellaQuests(candidate, now, {}, {})
    if (preview.flash.status === 'cooldown' && !inactiveKey) {
      inactiveKey = candidate
    } else if (preview.flash.status === 'active') {
      if (preview.flash.reward.kind === 'mystery' && !cardKey) cardKey = candidate
      if (preview.flash.reward.kind === 'mystery_pack' && !packKey) packKey = candidate
    }
  }
  assert.ok(cardKey, 'Expected an active Mysteerikortti flash quest')
  assert.ok(packKey, 'Expected an active Mysteerikorttipakka flash quest')
  assert.ok(inactiveKey, 'Expected a cooldown flash quest outside its 15-25 min window')

  // Out-of-window flash claim must be rejected (409)
  const { engine: cdEngine } = makeTestEngine(inactiveKey, { gold: 10 })
  const cdRes = await cdEngine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: inactiveKey, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'flash' },
    now,
  })
  assert.equal(cdRes.status, 409)

  // Active Mysteerikortti claim reveals and grants a Rare-Legendary card
  const cardPreview = buildMirellaQuests(cardKey, now, {}, {})
  const cardSeeded = seedProfileForRequirements(cardPreview.flash.requirements, 0)
  const { engine: cardEngine, getProfile: getCardProfile } = makeTestEngine(cardKey, { gold: 10, ...cardSeeded })
  const cardRes = await cardEngine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: cardKey, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'flash', questId: cardPreview.flash.id },
    now,
  })
  assert.equal(cardRes.status, 200)
  assert.equal(cardRes.body.economyResult.mysteryReveal, true)
  const revealedId = cardRes.body.economyResult.itemId
  assert.ok(revealedId)
  assert.ok(['rare', 'epic', 'legendary', 'unique'].includes(itemTier(revealedId).tier))
  assert.ok((getCardProfile().gearStock[revealedId] ?? 0) >= 1)
  assert.equal(cardRes.body.merchantQuests.flash.claimed, true)
  assert.equal(cardRes.body.merchantQuests.flash.reward.kind, 'item')
  assert.equal(cardRes.body.merchantQuests.flash.reward.itemId, revealedId)

  // Active Mysteerikorttipakka claim reveals and grants 1-2 card packs
  const packPreview = buildMirellaQuests(packKey, now, {}, {})
  const packSeeded = seedProfileForRequirements(packPreview.flash.requirements, 0)
  const { engine: packEngine, getProfile: getPackProfile } = makeTestEngine(packKey, { gold: 10, ...packSeeded })
  const packRes = await packEngine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: packKey, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'flash', questId: packPreview.flash.id },
    now,
  })
  assert.equal(packRes.status, 200)
  assert.equal(packRes.body.economyResult.mysteryPackReveal, true)
  const revealedPackId = packRes.body.economyResult.packId
  const revealedPackCount = packRes.body.economyResult.packCount
  assert.ok(revealedPackId && revealedPackCount >= 1)
  const prof = getPackProfile()
  if (revealedPackId === 'equipment') {
    assert.ok((prof.packs ?? 0) >= revealedPackCount)
  } else {
    assert.ok((prof.heroPackInventory?.[revealedPackId] ?? 0) >= revealedPackCount)
  }
  assert.equal(packRes.body.merchantQuests.flash.claimed, true)
  assert.equal(packRes.body.merchantQuests.flash.reward.kind, 'pack')
  assert.equal(packRes.body.merchantQuests.flash.reward.packId, revealedPackId)

  // Verify tightened Mystery Card odds (~3% Legendary, not 11-13%)
  let legCount = 0
  const N = 1000
  for (let i = 0; i < N; i++) {
    const r = rollMysteryQuestReward(`odds-${i}`, true, new Set())
    if (r.tier === 'legendary' && !r.isMirellaSpecial) legCount++
  }
  assert.ok(legCount >= 10 && legCount <= 60, `Expected ~3% Legendary from mystery card, got ${legCount}/${N}`)
})

test('daily/weekly/monthly quests mix card packs with rare/epic/legendary chances instead of always Legendary', () => {
  let dailyPacks = 0
  let weeklyPacks = 0
  let weeklyLeg = 0
  let monthlyPacks = 0
  let monthlyLeg = 0
  const N = 200
  for (let i = 0; i < N; i++) {
    const q = buildMirellaQuests(`p-${i}`, Date.UTC(2026, 0, 1) + i * 86_400_000, { completedCount: 0 }, {})
    if (q.daily.reward.kind === 'pack') dailyPacks++
    if (q.weekly.reward.kind === 'pack') weeklyPacks++
    if (q.weekly.reward.kind === 'item' && q.weekly.reward.tier === 'legendary') weeklyLeg++
    if (q.monthly.reward.kind === 'pack') monthlyPacks++
    if (q.monthly.reward.kind === 'item' && q.monthly.reward.tier === 'legendary') monthlyLeg++
  }
  assert.ok(dailyPacks > 100, `Expected majority daily packs, got ${dailyPacks}/${N}`)
  assert.ok(weeklyPacks > 90, `Expected majority weekly packs, got ${weeklyPacks}/${N}`)
  assert.ok(weeklyLeg > 0 && weeklyLeg < 45, `Expected rare weekly legendary, got ${weeklyLeg}/${N}`)
  assert.ok(monthlyPacks > 60, `Expected substantial monthly packs, got ${monthlyPacks}/${N}`)
  assert.ok(monthlyLeg > weeklyLeg, `Expected higher monthly legendary chance than weekly (${monthlyLeg} vs ${weeklyLeg})`)
})

test('global race quest awards only the fastest player, enters dynamic cooldown (1-30d), and auto-rotates after 30d if unclaimed', async () => {
  const p1 = crypto.randomUUID()
  const p2 = crypto.randomUUID()
  const now = Date.now()

  // Initial table auto-spawns an active global quest
  let state = makeInitialTableState(now)
  const profiles = new Map([
    [p1, normalizeProfile({ player: 'NopeinPelaaja', gold: 10 })],
    [p2, normalizeProfile({ player: 'ToinenPelaaja', gold: 10 })],
  ])
  const receipts = new Map()
  const engine = createWorkshopEngine({
    storage: {
      getTable: async () => state,
      setTable: async (next) => { state = next },
      getProfile: async (k) => profiles.get(k) ?? normalizeProfile(),
      setProfile: async (k, next) => { profiles.set(k, next) },
      getEconomyReceipt: async (k, a) => receipts.get(`${k}:${a}`) ?? null,
      listPackListings: async () => [],
      listMerchantCards: async () => [],
      commitEconomy: async ({ profiles: updatedProfiles = [], receipt }) => {
        for (const [pk, prof] of updatedProfiles) profiles.set(pk, prof)
        if (receipt) receipts.set(`${receipt.key}:${receipt.action}`, receipt.result)
        return true
      },
    },
  })

  const firstView = await engine.handleRequest({ method: 'GET', query: new URLSearchParams(`market=1&profile=${p1}`) })
  const globalQuest = firstView.body.merchantQuests.global
  assert.ok(globalQuest)
  assert.equal(globalQuest.status, 'active')
  assert.ok(globalQuest.requirements.length >= 6)

  // Seed BOTH players with all required gear, weapon, and spare hero cards
  const seed1 = seedProfileForRequirements(globalQuest.requirements, 0)
  const seed2 = seedProfileForRequirements(globalQuest.requirements, 0)
  profiles.set(p1, normalizeProfile({ player: 'NopeinPelaaja', gold: 10, ...seed1 }))
  profiles.set(p2, normalizeProfile({ player: 'ToinenPelaaja', gold: 10, ...seed2 }))

  // Player 1 delivers first -> wins!
  const winRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: p1, player: 'NopeinPelaaja', action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'global', questId: globalQuest.id },
  })
  assert.equal(winRes.status, 200)
  assert.equal(winRes.body.economyResult.globalWin, true)
  assert.equal(winRes.body.merchantQuests.global.status, 'cooldown')
  assert.equal(winRes.body.merchantQuests.global.lastWinnerName, 'NopeinPelaaja')
  assert.ok(winRes.body.merchantQuests.global.nextAt >= now + 86_400_000 - 5000)

  // Player 2 tries to deliver same global quest -> rejected with 409!
  const lateRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: p2, player: 'ToinenPelaaja', action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'global', questId: globalQuest.id },
  })
  assert.equal(lateRes.status, 409)

  // Unclaimed global quest auto-rotates after 30 days
  const fresh = ensureGlobalMirellaQuest(null, now).state
  const rotated = ensureGlobalMirellaQuest(fresh, now + GLOBAL_QUEST_MAX_AGE_MS + 1000)
  assert.equal(rotated.changed, true)
  assert.equal(rotated.state.status, 'active')
  assert.equal(rotated.state.seq, fresh.seq + 1)
  assert.notEqual(rotated.state.id, fresh.id)
})

test('Mirella quests include hero and weapon requirements with drop-rate-logical counts and strictly protect active/upgraded/geared heroes', () => {
  let heroQuestCount = 0
  let weaponQuestCount = 0
  for (let i = 0; i < 120; i++) {
    const q = buildMirellaQuests(`mix-${i}`, Date.UTC(2026, 2, 1) + i * 86_400_000, { completedCount: 0 }, {})
    for (const slot of ['daily', 'weekly', 'monthly']) {
      for (const req of q[slot].requirements) {
        if (req.kind === 'hero') {
          heroQuestCount++
          // Drop-rate sanity: Common heroes <= 2, Rare heroes <= 1, never Legendary/Unique heroes!
          assert.ok(req.heroTier <= 2, `Unexpected high-tier hero requirement ${req.heroName} (tier ${req.heroTier})`)
          assert.ok(req.count <= (req.heroTier === 0 ? 2 : 1), `Hero count too large for drop rate: ${req.heroName} x${req.count}`)
        }
        if (req.kind === 'weapon') weaponQuestCount++
      }
    }
  }
  assert.ok(heroQuestCount >= 40, `Expected frequent hero requirements, got ${heroQuestCount}`)
  assert.ok(weaponQuestCount >= 40, `Expected frequent weapon requirements, got ${weaponQuestCount}`)

  // Hero eligibility protection check
  const activeSara = makePlainHeroRow('Sara', 0, 'sara-active')
  const upgradedSara = makePlainHeroRow('Sara', 0, 'sara-upg', { hero: { upgradeLevel: 1 } })
  const gearedSara = makePlainHeroRow('Sara', 0, 'sara-gear', { weapon: 'havurauta' })
  const spareSara = makePlainHeroRow('Sara', 0, 'sara-spare')
  const heroes = [activeSara, upgradedSara, gearedSara, spareSara]
  const eligible = eligibleQuestHeroes(heroes, 'Sara', 0, { activeId: 'sara-active' })
  assert.deepEqual(eligible.map((r) => r.hero.id), ['sara-spare'])
})

test('claimed Mirella special quest freezes its exact claimed reward and never morphs into another item after inventory updates', async () => {
  const now = Date.UTC(2026, 11, 25, 12, 0, 0)
  let specialKey = null
  let preview = null
  for (let i = 0; i < 400 && !specialKey; i++) {
    const candidate = crypto.randomUUID()
    const board = buildMirellaQuests(candidate, now, { completedCount: 5, favor: 100, favorUpdatedAt: now, lastQuestAt: now }, {})
    if (board.monthly.isMirellaSpecial && board.monthly.reward.kind === 'item') {
      specialKey = candidate
      preview = board.monthly
    }
  }
  assert.ok(specialKey && preview, 'Expected a Mirella special monthly quest')

  const seeded = seedProfileForRequirements(preview.requirements, 0)
  const { engine } = makeTestEngine(specialKey, {
    gold: 10,
    ...seeded,
    merchantQuests: { completedCount: 5, favor: 100, favorUpdatedAt: now, lastQuestAt: now },
  })
  const res = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: specialKey, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'monthly', questId: preview.id },
    now,
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.merchantQuests.monthly.claimed, true)
  assert.equal(res.body.merchantQuests.monthly.reward.itemId, preview.reward.itemId)
  assert.equal(res.body.merchantQuests.monthly.requirements.length, 0)
})
