import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import {
  allConsumables,
  cardStats,
  freshCondition,
  gearAwakenRules,
  itemHiddenStatSpec,
  itemTier,
  rollGearHiddenStats,
  starterDraft,
} from '../src/cards/equipment.mjs'
import { createWorkshopEngine, makeInitialTableState, normalizeProfile } from './workshop-core.mjs'
import { createEconomyLedger } from './economy-ledger.mjs'

test('hidden stats are locked (0%) when unawakened and roll within [min, max] ranges (e.g. 5–15% for 15% max)', () => {
  const sapphire = allConsumables.find((c) => c.label === 'Sinivalolasit')
  assert.ok(sapphire, 'Sinivalolasit must exist')
  const specs = itemHiddenStatSpec(sapphire)
  const rf = specs.find((s) => s.key === 'rarityFind')
  const dg = specs.find((s) => s.key === 'dodge')
  assert.ok(rf && rf.min === 5 && rf.max === 15, `Sinivalolasit rarityFind should be 5–15%, got ${rf?.min}–${rf?.max}`)
  assert.ok(dg && dg.min === 1 && dg.max === 3, `Sinivalolasit dodge should be 1–3%, got ${dg?.min}–${dg?.max}`)

  const baseHero = { id: 'h-test', name: 'Sointu', tier: 2, affinity: 'Taikuri', packId: 'usvavala' }
  const bareStats = cardStats({ ...starterDraft, hero: baseHero })
  const unawakenedStats = cardStats({ ...starterDraft, hero: baseHero, parts: { ...starterDraft.parts, glasses: sapphire.id } })
  assert.equal(unawakenedStats.rarityFind, bareStats.rarityFind, 'Unawakened glasses must NOT grant rarityFind')
  assert.equal(unawakenedStats.dodge, bareStats.dodge, 'Unawakened glasses must NOT grant dodge')

  const awakenedStats = cardStats({
    ...starterDraft,
    hero: baseHero,
    parts: { ...starterDraft.parts, glasses: sapphire.id },
    awakenedMods: { glasses: { rarityFind: 12, dodge: 2 } },
  })
  assert.equal(awakenedStats.rarityFind, bareStats.rarityFind + 12)
  assert.equal(awakenedStats.dodge, bareStats.dodge + 2)

  // Rarity-scaled sacrifice counts and chances: Common needs more copies & lower chance than Rare/Epic/Unique
  const rCommon = gearAwakenRules('common', false)
  const rCommonReroll = gearAwakenRules('common', true)
  const rUncommon = gearAwakenRules('uncommon', false)
  const rRare = gearAwakenRules('rare', false)
  const rRareReroll = gearAwakenRules('rare', true)
  const rUnique = gearAwakenRules('unique', false)
  assert.ok(rCommon.sacrificeCopies > rUncommon.sacrificeCopies)
  assert.ok(rUncommon.sacrificeCopies > rRare.sacrificeCopies)
  assert.equal(rUnique.sacrificeCopies, 1)
  assert.equal(rUnique.anyMaterial, true)
  assert.ok(rCommon.baseChance < rRare.baseChance && rRare.baseChance < rUnique.baseChance)
  // Already-awakened cards get a significantly higher success chance on reroll
  assert.ok(rCommonReroll.baseChance >= rCommon.baseChance + 12, 'Common reroll must have meaningfully higher chance than fresh awaken')
  assert.ok(rRareReroll.baseChance >= rRare.baseChance + 10, 'Rare reroll must have meaningfully higher chance than fresh awaken')

  // Multi-stat items unlock ONE hidden stat at a time; once ALL are unlocked, a single reroll rolls ALL of them (can worsen or improve)!
  const firstUnlock = rollGearHiddenStats(sapphire, null, () => 0)
  const firstKeys = Object.keys(firstUnlock.hiddenStats)
  assert.equal(firstKeys.length, 1, 'First unlock must open ONLY 1 hidden stat on a 2-stat card')
  assert.equal(firstUnlock.isMaxed, false)

  const secondUnlock = rollGearHiddenStats(sapphire, firstUnlock.hiddenStats, () => 0)
  const secondKeys = Object.keys(secondUnlock.hiddenStats)
  assert.equal(secondKeys.length, 2, 'Second unlock must open the remaining 2nd hidden stat while preserving the 1st')
  assert.equal(secondUnlock.hiddenStats[firstKeys[0]], firstUnlock.hiddenStats[firstKeys[0]], 'First unlocked stat must stay preserved when unlocking the 2nd')

  // Once BOTH stats are unlocked, reroll rolls BOTH together and stats CAN worsen or improve
  const highRoll = { rarityFind: 14, dodge: 3 }
  const worsened = rollGearHiddenStats(sapphire, highRoll, () => 0)
  assert.equal(worsened.hiddenStats.rarityFind, 5)
  assert.equal(worsened.hiddenStats.dodge, 1)
  const lowRoll = { rarityFind: 5, dodge: 1 }
  const improved = rollGearHiddenStats(sapphire, lowRoll, () => 0.99)
  assert.equal(improved.hiddenStats.rarityFind, 15)
  assert.equal(improved.hiddenStats.dodge, 3)
})

test('server ?awaken_gear=1 awakens, improves, equips, sells to Mirella, and auctions individual awakened gear cards', async (t) => {
  const sapphire = allConsumables.find((c) => c.label === 'Sinivalolasit')
  assert.ok(sapphire)
  const p1 = crypto.randomUUID()
  const p2 = crypto.randomUUID()
  const hero = { id: 'usva-sointu', name: 'Sointu', tier: 2, affinity: 'Taikuri', packId: 'usvavala' }
  let table = makeInitialTableState()
  let ledger = new Map([
    [p1, normalizeProfile({
      player: 'Seppä',
      gold: 50,
      active: hero.id,
      heroes: [{ hero, draft: { ...starterDraft, player: 'Seppä', hero }, condition: { ...freshCondition } }],
      gearStock: { [sapphire.id]: 8 },
    })],
    [p2, normalizeProfile({ player: 'Ostaja', gold: 50 })],
  ])
  const engine = createWorkshopEngine({
    storage: {
      ...createEconomyLedger(() => ledger, (next) => { ledger = next }),
      getTable: async () => table,
      setTable: async (v) => { table = v },
      getProfile: async (id) => ledger.get(id),
      setProfile: async (id, v) => { ledger.set(id, v) },
    },
  })
  const req = (method, query, input) => engine.handleRequest({ method, query: new URLSearchParams(query), input })

  // 1) First unlock on Sinivalolasit (Rare: 2 hidden stats -> unlocks ONLY 1 stat first!)
  let randomVal = 0.0
  t.mock.method(Math, 'random', () => randomVal)

  const awRes = await req('POST', 'awaken_gear=1', { profile: p1, kind: 'awaken', itemId: sapphire.id, lockedChance: 78 })
  assert.equal(awRes.status, 200)
  assert.equal(awRes.body.awakenResult.succeeded, true)
  const minted = awRes.body.awakenResult.card
  assert.ok(minted && minted.id.startsWith('ag_'))
  assert.equal(awRes.body.gearStock[sapphire.id], 6)
  assert.equal(awRes.body.awakenedGear.length, 1)
  assert.equal(Object.keys(minted.hiddenStats).length, 1, 'First unlock must open only 1 of the 2 hidden stats')
  assert.equal(minted.hiddenStats.dodge, 1)
  assert.equal(minted.hiddenStats.rarityFind, undefined)

  // 2a) Second craft unlocks the 2nd hidden stat (rarityFind) while keeping dodge=1
  const rrUnlock2 = await req('POST', 'awaken_gear=1', { profile: p1, kind: 'reroll', awakenedId: minted.id, lockedChance: 88 })
  assert.equal(rrUnlock2.status, 200)
  assert.equal(rrUnlock2.body.awakenResult.succeeded, true)
  assert.equal(rrUnlock2.body.awakenResult.card.hiddenStats.dodge, 1)
  assert.equal(rrUnlock2.body.awakenResult.card.hiddenStats.rarityFind, 5)
  assert.equal(rrUnlock2.body.gearStock[sapphire.id], 5)

  // 2b) Third craft (both stats open!) rerolls BOTH stats together to max with a single craft
  let rerollCall = 0
  t.mock.method(Math, 'random', () => (rerollCall++ === 0 ? 0.01 : 0.99))
  const rrRes = await req('POST', 'awaken_gear=1', { profile: p1, kind: 'reroll', awakenedId: minted.id, lockedChance: 92 })
  assert.equal(rrRes.status, 200)
  assert.equal(rrRes.body.awakenResult.succeeded, true)
  const improved = rrRes.body.awakenResult.card
  assert.equal(improved.hiddenStats.rarityFind, 15)
  assert.equal(improved.hiddenStats.dodge, 3)
  assert.equal(improved.isMaxed, true)
  assert.equal(rrRes.body.gearStock[sapphire.id], 4)

  // 3) Equip the awakened card onto the hero via ?equipStock=1 with awakenedId
  const eqRes = await req('POST', 'equipStock=1', {
    profile: p1,
    active: hero.id,
    generation: freshCondition.generation,
    awakenedId: minted.id,
  })
  assert.equal(eqRes.status, 200)
  assert.equal(eqRes.body.awakenedGear.length, 0)
  assert.equal(eqRes.body.ownDraft.parts.glasses, sapphire.id)
  assert.deepEqual(eqRes.body.ownDraft.awakenedMods.glasses, { rarityFind: 15, dodge: 3 })
  const eqStats = cardStats(eqRes.body.ownDraft)
  assert.equal(eqStats.rarityFind, 15)

  // 4) Awaken a second copy and list it on the Auction House -> p2 buys it and receives exact awakened card!
  randomVal = 0.5
  t.mock.method(Math, 'random', () => randomVal)
  const aw2 = await req('POST', 'awaken_gear=1', { profile: p1, kind: 'awaken', itemId: sapphire.id, lockedChance: 78 })
  assert.equal(aw2.status, 200)
  const minted2 = aw2.body.awakenResult.card
  assert.ok(minted2)
  const listRes = await req('POST', 'economy=1', {
    profile: p1,
    action: crypto.randomUUID(),
    kind: 'list',
    awakenedId: minted2.id,
    mode: 'buy_now',
    priceCents: 1200,
    durationDays: 365,
  })
  assert.equal(listRes.status, 200)
  const market = (await req('GET', `market=1&profile=${p2}`)).body
  const listing = market.marketListings.find((l) => l.awakenedGear?.id === minted2.id)
  assert.ok(listing, 'Awakened gear listing must appear on Auction House with awakenedGear data')
  const buyRes = await req('POST', 'economy=1', {
    profile: p2,
    action: crypto.randomUUID(),
    kind: 'buy',
    listingId: listing.id,
    expectedPriceCents: listing.priceCents,
  })
  assert.equal(buyRes.status, 200)
  assert.equal(buyRes.body.awakenedGear.length, 1)
  assert.deepEqual(buyRes.body.awakenedGear[0].hiddenStats, minted2.hiddenStats)

  // 5) Selling awakened gear to Mirella pays significantly more than unawakened same-tier gear
  const sellAw = await req('POST', 'economy=1', {
    profile: p2,
    action: crypto.randomUUID(),
    kind: 'sell',
    awakenedId: minted2.id,
  })
  assert.equal(sellAw.status, 200)
  assert.ok(sellAw.body.economyResult.goldWon > 3.2, `Awakened rare sell payout (${sellAw.body.economyResult.goldWon}) should exceed unawakened rare (3.2g)`)
  assert.equal(itemTier(sapphire.id).tier, 'rare')
})
