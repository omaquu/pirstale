import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allConsumables, freshCondition, itemTier, starterDraft } from '../src/cards/equipment.mjs'
import { eligibleGear } from '../src/cards/packPools.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import {
  activeMirellaShopDiscount,
  buildMirellaQuests,
  MIRELLA_SET_IDS,
  MIRELLA_UNIQUE_DISCOUNT_ITEM_ID,
} from '../src/player/mirellaQuests.mjs'
import { merchantShelf } from '../src/player/trading.mjs'
import { createWorkshopEngine, makeInitialTableState, normalizeProfile } from './workshop-core.mjs'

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

test('daily quest burns delivered cards permanently (not added to Mirella resale stock), grants reward, and prevents double-claim', async () => {
  const key = crypto.randomUUID()
  const now = Date.UTC(2026, 11, 25, 12, 0, 0)
  const preview = buildMirellaQuests(key, now, {}, {})
  assert.equal(preview.daily.claimed, false)
  assert.equal(preview.daily.canClaim, false)

  const seedStock = {}
  for (const req of preview.daily.requirements) {
    seedStock[req.itemId] = req.count + 1
  }

  const { engine, getProfile, getMerchantListings } = makeTestEngine(key, {
    gold: 10,
    gearStock: seedStock,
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

  // Every required card was burned from gearStock and NONE entered Mirella's resale stock
  const updated = getProfile()
  for (const req of preview.daily.requirements) {
    assert.equal(updated.gearStock[req.itemId], 1)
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

test('Mirella special quest unlocks after >= 3 completed quests at ~10% chance and rewards a Mirella exclusive set card', () => {
  const locked = buildMirellaQuests('p1', Date.UTC(2026, 11, 25), { completedCount: 2 }, {})
  assert.equal(locked.specialUnlocked, false)
  assert.equal(locked.daily.isMirellaSpecial, false)
  assert.equal(locked.weekly.isMirellaSpecial, false)

  let specialHits = 0
  const totalRolls = 400
  for (let d = 0; d < totalRolls; d++) {
    const q = buildMirellaQuests(`player-${d}`, Date.UTC(2026, 0, 1) + d * 86_400_000, { completedCount: 5 }, {})
    if (q.daily.isMirellaSpecial) {
      specialHits++
      assert.equal(q.daily.reward.kind, 'item')
      assert.ok(MIRELLA_SET_IDS.includes(q.daily.reward.itemId))
    }
  }
  // Expected ~40 out of 400 (10%)
  assert.ok(specialHits >= 18 && specialHits <= 68, `Expected ~10% special quests, got ${specialHits}/${totalRolls}`)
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

test('monthly quest burns delivered cards permanently, grants reward, and prevents double-claim within same month', async () => {
  const key = crypto.randomUUID()
  const now = Date.UTC(2026, 11, 25, 12, 0, 0)
  const preview = buildMirellaQuests(key, now, {}, {})
  assert.ok(preview.monthly)
  assert.equal(preview.monthly.slot, 'monthly')
  assert.equal(preview.monthly.claimed, false)
  assert.equal(preview.monthly.canClaim, false)

  const seedStock = {}
  for (const req of preview.monthly.requirements) {
    seedStock[req.itemId] = req.count
  }

  const { engine, getProfile } = makeTestEngine(key, {
    gold: 10,
    gearStock: seedStock,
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
    assert.equal(getProfile().gearStock[req.itemId] ?? 0, 0)
  }

  const second = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'monthly' },
    now,
  })
  assert.equal(second.status, 409)
})

test('flash 1-hour Pikaquest rewards a Mysteerikortti (Rare-Legendary) and reveals the granted card on claim', async () => {
  const key = crypto.randomUUID()
  const now = Date.now()
  const preview = buildMirellaQuests(key, now, {}, {})
  assert.ok(preview.flash)
  assert.equal(preview.flash.slot, 'flash')
  assert.equal(preview.flash.reward.kind, 'mystery')
  assert.ok(preview.flash.resetsAt > now && preview.flash.resetsAt <= now + 3_600_000)

  const seedStock = {}
  for (const req of preview.flash.requirements) {
    seedStock[req.itemId] = req.count
  }

  const { engine, getProfile } = makeTestEngine(key, {
    gold: 10,
    gearStock: seedStock,
  })

  const res = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { profile: key, action: crypto.randomUUID(), kind: 'merchant_quest', slot: 'flash', questId: preview.flash.id },
    now,
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.economyResult.mysteryReveal, true)
  const revealedId = res.body.economyResult.itemId
  assert.ok(revealedId)
  assert.ok(['rare', 'epic', 'legendary', 'unique'].includes(itemTier(revealedId).tier))
  assert.ok((getProfile().gearStock[revealedId] ?? 0) >= 1)
  assert.equal(res.body.merchantQuests.flash.claimed, true)
  assert.equal(res.body.merchantQuests.flash.reward.kind, 'item')
  assert.equal(res.body.merchantQuests.flash.reward.itemId, revealedId)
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
