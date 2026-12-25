import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEconomyLedger } from './economy-ledger.mjs'
import { bossCooldownMs, bossHourMs, bosses, createWorkshopEngine, makeInitialTableState, normalizeProfile, publicTableState, resolveBattle } from './workshop-core.mjs'
import { MERCHANT_MAX_SLOTS, MERCHANT_PLAYER_SLOTS, MERCHANT_RANDOM_SLOTS, merchantCardBonusValues, merchantNextResetAt, merchantOfferPricing, merchantRotationMs, merchantSalePrice, merchantSellPayout, merchantShelf, merchantSupplyMultiplier, merchantValue, rollMerchantTier } from '../src/player/trading.mjs'
import { allConsumables, collection, freshCondition, itemTier, readDraft, starterDraft, weaponCards } from '../src/cards/equipment.mjs'
import { heroPacks } from '../src/cards/heroPacks.mjs'
import { drawHero, starterHero } from '../src/cards/heroes.mjs'
import { canHoldAfter, holdChance, holdWinChances, randomLosingSymbols, resolveDouble, readDouble, doubleOfferAfter, doubleMaxRounds, readHold, resolveHeldSpin, resolveSlotSpin, slotChances } from '../src/player/slotMachine.mjs'

const parts = { clothing: 'hoodie', glasses: 'glasses', ears: 'cat', tail: 'tail', wings: 'bat' }

test('hourly boss enforces a full 60-minute cooldown after a boss raid finishes', async () => {
  const start = Date.UTC(2026, 11, 4, 12)
  const boundary = start + bossHourMs
  let state = makeInitialTableState(start + 600001)
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async (value) => { state = value },
  } })
  const originalBoss = state.bossId
  const next = publicTableState(state, boundary - 1).nextBoss
  assert.equal(next.arrivesAt, boundary)
  assert.equal('id' in next || 'name' in next, false)
  assert.equal((await engine.reconcile(boundary - 1)).bossId, originalBoss)
  state = { ...state, round: { ...state.round, phase: 'REWARD', phaseEndsAt: boundary + 500 } }
  const busy = await engine.reconcile(boundary)
  assert.equal(busy.bossId, originalBoss)
  assert.equal(publicTableState(busy, boundary).nextBoss.arrivesAt, boundary + 500 + bossCooldownMs)
  // Once REWARD finishes, arena returns to IDLE and waits a full 60 minutes before spawning the next boss.
  const settledIdle = await engine.reconcile(boundary + 500)
  assert.equal(settledIdle.round.phase, 'IDLE')
  assert.equal(settledIdle.lastRaidEndedAt, boundary + 500)
  assert.equal(publicTableState(settledIdle, boundary + 500).nextBoss.arrivesAt, boundary + 500 + bossCooldownMs)
  // 30 minutes later: still in cooldown, no boss spawned yet!
  const midCooldown = await engine.reconcile(boundary + 500 + 30 * 60_000)
  assert.equal(midCooldown.round.phase, 'IDLE')
  // 59m59s later: still in cooldown!
  const almostDone = await engine.reconcile(boundary + 500 + bossCooldownMs - 1000)
  assert.equal(almostDone.round.phase, 'IDLE')
  // Exactly 60 minutes after raid ended: new boss arrives with a full recruitment window!
  const rotated = await engine.reconcile(boundary + 500 + bossCooldownMs)
  assert.ok(bosses[rotated.round.bossId])
  assert.equal(rotated.round.phase, 'PLAY_CARD')
  assert.equal(rotated.round.phaseEndsAt, boundary + 500 + bossCooldownMs + 600000)
  assert.equal((await engine.reconcile(boundary + 500 + bossCooldownMs + 1000)).round.id, rotated.round.id)
})

test('equipment slots unlock in printed order with the canonical rarity', () => {
  for (const tier of [0, 1, 2, 3, 4, 5]) {
    const draft = readDraft({ ...starterDraft, parts }, { ...starterHero, tier })
    assert.deepEqual(Object.keys(draft.parts).filter((slot) => draft.parts[slot]).sort(), Object.keys(parts).slice(0, tier + 1).sort())
  }
})

test('bosses that roll initiative can start on either side while the party acts from left to right', () => {
  const { round } = makeInitialTableState()
  const slots = ['left', 'center', 'right'].map((id, i) => ({
    id, profile: crypto.randomUUID(), condition: freshCondition, startHp: 500, maxHp: 500, startUlt: 0,
    draft: { ...starterDraft, player: id, weapon: ['blade', 'wand', 'bow'][i], hero: starterHero },
  }))
  const turnKinds = new Set(['charge', 'stun_skip', 'frozen_skip'])
  for (const boss of Object.values(bosses).filter(({ id }) => id !== 'jackpot' && id !== 'mimic')) {
    for (const [roll, side] of [[2, 'boss'], [5, 'party']]) {
      const { timeline } = resolveBattle({ ...round, slots, bossId: boss.id, bossMaxHp: 6000 }, () => roll)
      assert.equal(timeline[0].startingSide, side)
      assert.equal(timeline[0].roll, roll)
      assert.ok(timeline.every((event, index) => !index || event.atMs >= timeline[index - 1].atMs))
      const firstAction = timeline.find((event) => event.kind !== 'initiative' && event.kind !== 'reveal')
      assert.equal(firstAction.kind === 'charge', side === 'party')
      assert.deepEqual(timeline.filter((event) => turnKinds.has(event.kind)).slice(0, 3).map((event) => event.slotId), ['left', 'center', 'right'])
    }
  }
})

test('market purchases are exclusive, spin receipts are idempotent and raid IDs stay private', async () => {
  let table = makeInitialTableState()
  let ledger = new Map()
  const [seller, buyer, rival] = Array.from({ length: 3 }, () => crypto.randomUUID())
  const sumuHero = { id: 'usva-sumu', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
  const sumuDraft = { ...starterDraft, hero: sumuHero }
  for (const id of [seller, buyer, rival]) {
    ledger.set(id, normalizeProfile({ packs: 1, characterPacks: 0, unique: [], gold: 5,
      active: sumuHero.id,
      heroes: [{ hero: sumuHero, draft: sumuDraft, condition: { ...freshCondition } }],
      heroPackInventory: id === seller ? { usvavala: 1 } : {} }))
  }
  const engine = createWorkshopEngine({ storage: {
    ...createEconomyLedger(() => ledger, (next) => { ledger = next }),
    getTable: async () => table,
    setTable: async (value) => { table = value },
    getProfile: async (id) => ledger.get(id),
    setProfile: async (id, value) => ledger.set(id, value),
  } })
  const req = (method, query, input) => engine.handleRequest({ method, query: new URLSearchParams(query), input })
  const act = (profile, payload) => req('POST', 'economy=1', { profile, action: crypto.randomUUID(), ...payload })
  assert.equal((await act(seller, { kind: 'list', packId: 'usvavala', priceCents: 250 })).status, 200)
  const { marketListings: [listing] } = (await req('GET', 'market=1&profile=' + seller)).body
  assert.equal(listing.own, true)
  assert.equal('seller' in listing, false)
  const sales = await Promise.all([buyer, rival].map((id) => act(id, { kind: 'buy', listingId: listing.id })))
  assert.deepEqual(sales.map((sale) => sale.status), [200, 409])
  assert.equal(ledger.get(seller).gold, 7)
  const spin = { kind: 'spin', action: crypto.randomUUID() }
  const [first, retry] = await Promise.all([act(buyer, spin), act(buyer, spin)])
  assert.deepEqual(first.body.economyResult, retry.body.economyResult)
  assert.equal(first.body.economyResult.symbols.length, 3)
  assert.equal(ledger.get(buyer).gold, 1.5 + (first.body.economyResult.goldWon ?? 0))
  const open = await req('POST', 'character=1', { profile: buyer, packId: 'usvavala', action: crypto.randomUUID() })
  assert.equal(open.body.characterLoot.packId, 'usvavala')
  assert.equal(open.body.loot.length, 2)
  table.round.phase = 'IDLE'
  assert.equal((await req('POST','join=1',{...starterDraft, profile:buyer})).status,409)
  table.round = {...table.round, phase:'PLAY_CARD', scheduled:true, phaseEndsAt:Date.now()+600000}
  const join = await req('POST', 'join=1', { ...sumuDraft, parts, profile: buyer, generation: 1, hero: { ...sumuHero, tier: 5 } })
  assert.equal(join.body.round.slots[0].draft.parts.wings, null)
  assert.equal(join.body.round.slots[0].draft.parts.clothing, 'hoodie')
  assert.equal(join.body.ownSlotId, join.body.round.slots[0].id)
  assert.equal(JSON.stringify(join.body.round).includes(buyer), false)

  assert.equal((await req('POST','start=1',{profile:buyer})).status,409)
  const heroId = open.body.characterLoot.id
  assert.equal((await act(buyer, { kind: 'list', heroId, durationDays: 30, priceCents: 400 })).status, 200)
  assert.equal(ledger.get(buyer).heroes.some(({ hero }) => hero.id === heroId), false)
  const heroListing = (await req('GET', 'market=1&profile=' + buyer)).body.marketListings[0]
  assert.equal(heroListing.card.name, open.body.characterLoot.name)
  assert.equal('escrow' in heroListing, false)
  assert.equal((await act(buyer, { kind: 'discount', listingId: heroListing.id, discount: 50 })).status, 409)
  const stored = ledger.get('economy:listing:' + heroListing.id)
  const past = 16 * 86400000
  ledger.set('economy:listing:' + heroListing.id, { ...stored, createdAt: stored.createdAt - past, expiresAt: stored.expiresAt - past })
  assert.equal((await act(buyer, { kind: 'discount', listingId: heroListing.id, discount: 50 })).status, 200)
  assert.equal((await act(rival, { kind: 'buy', listingId: heroListing.id, expectedPriceCents: 200 })).status, 200)
  assert.equal(ledger.get(rival).heroes.some(({ hero }) => hero.id === heroId), true)
  const saleAction = {kind:'sell',heroId,action:crypto.randomUUID()}
  const sold = await act(rival,saleAction)
  assert.equal(sold.status,200)
  assert.deepEqual((await act(rival,saleAction)).body.economyResult,sold.body.economyResult)
  const catalog = (await req('GET','market=1&profile='+seller)).body
  assert.equal(catalog.marketListings.length,0)
  const resale = catalog.merchantCards[0]
  assert.equal(resale.fromPlayer, true)
  assert.equal(resale.originalPriceCents, Math.max(25, Math.round((merchantSalePrice(open.body.characterLoot.tier) * merchantSupplyMultiplier(1)) / 5) * 5))
  assert.ok(resale.priceCents <= resale.originalPriceCents)
  assert.ok(resale.priceCents > Math.round(sold.body.economyResult.goldWon * 100))
  assert.equal((await act(rival,{kind:'buy',listingId:resale.id})).status,409)
  ledger.set(seller,{...ledger.get(seller),gold:300})
  const buyBack = {kind:'resale',listingId:resale.id,expectedPriceCents:resale.priceCents}
  assert.equal((await act(seller,buyBack)).status,200)
  assert.equal((await act(seller,buyBack)).status,409)
  const itemId = open.body.loot[0]
  assert.equal((await act(buyer,{kind:'sell',itemId})).status,200)
  assert.equal((await act(buyer,{kind:'sell',itemId})).status,409)
  const roulette = {kind:'roulette', color:'red', action:crypto.randomUUID()}
  const wager = await act(seller,roulette)
  assert.ok(wager.body.economyResult.number >= 0 && wager.body.economyResult.number <= 36)
  assert.deepEqual((await act(seller,roulette)).body.economyResult,wager.body.economyResult)
  const inventory = (await req('GET','profile='+seller)).body.shopStock
  const themed = inventory.offers.filter(offer => heroPacks.some(({ id }) => id === offer.id))
  assert.equal(themed.length, 1)
  assert.ok(inventory.offers.find(offer => offer.id === 'equipment').priceCents < themed[0].priceCents)
})

test('an Usvavala purchase grants one hero and two equipment cards exactly once', async () => {
  const profile = crypto.randomUUID()
  let table = makeInitialTableState()
  let ledger = new Map([[profile, normalizeProfile({ gold: 10, characterPacks: 0 })]])
  const initialHeroCount = ledger.get(profile).heroes.length
  const engine = createWorkshopEngine({ storage: {
    ...createEconomyLedger(() => ledger, (next) => { ledger = next }),
    getTable: async () => table,
    setTable: async (value) => { table = value },
    getProfile: async (id) => ledger.get(id),
    setProfile: async (id, value) => ledger.set(id, value),
  } })
  const post = (query, input = {}) => engine.handleRequest({
    method: 'POST', query: new URLSearchParams(query), input: { profile, action: crypto.randomUUID(), packId: 'usvavala', ...input },
  })

  assert.equal((await post('character=1')).status, 409)
  const purchased = await post('economy=1', { kind: 'shop' })
  assert.equal(purchased.status, 200)
  assert.equal(purchased.body.heroPackInventory.usvavala, 1)
  assert.equal(purchased.body.gold, 5)
  assert.equal((await post('economy=1', { kind: 'shop' })).status, 409)

  const action = crypto.randomUUID()
  const opened = await post('character=1', { action })
  assert.equal(opened.status, 200)
  const { loot, characterLoot } = opened.body
  assert.equal(loot.length, 2)
  assert.ok(collection.some(({ id }) => id === loot[0]))
  assert.ok(collection.some(({ id }) => id === loot[1]))
  assert.equal(characterLoot.packId, 'usvavala')
  assert.equal(opened.body.heroPackInventory.usvavala, 0)
  assert.equal(ledger.get(profile).heroes.length, initialHeroCount + 1)

  const retried = await post('character=1', { action })
  assert.deepEqual(retried.body.loot, loot)
  assert.deepEqual(retried.body.characterLoot, characterLoot)
  assert.equal(ledger.get(profile).heroes.length, initialHeroCount + 1)
  assert.deepEqual(ledger.get(profile).gearStock, { [loot[0]]: 1, [loot[1]]: 1 })
  assert.equal((await post('character=1')).status, 409)
})

test('one player can sell their last damaged hero and recover by opening boosters', async (context) => {
  const profile = crypto.randomUUID()
  let table = makeInitialTableState()
  const firstHero = { id: 'usva-1', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
  const secondHero = { id: 'usva-2', name: 'Pihka', tier: 3, affinity: 'Taikuri', packId: 'usvavala' }
  let ledger = new Map([[profile, normalizeProfile({
    packs: 1, characterPacks: 0, gold: 15, active: firstHero.id,
    heroes: [
      { hero: firstHero, draft: { ...starterDraft, hero: firstHero }, condition: { ...freshCondition, fallen: true, spent: 5 } },
      { hero: secondHero, draft: { ...starterDraft, hero: secondHero }, condition: { ...freshCondition } },
    ],
  })]])
  const engine = createWorkshopEngine({ storage: {
    ...createEconomyLedger(() => ledger, (next) => { ledger = next }),
    getTable: async () => table,
    setTable: async (value) => { table = value },
    getProfile: async (id) => ledger.get(id),
    setProfile: async (id, value) => ledger.set(id, value),
  } })
  const post = (query, input) => engine.handleRequest({
    method: 'POST', query: new URLSearchParams(query), input: { profile, action: crypto.randomUUID(), ...input },
  })

  const sold = await post('economy=1', { kind: 'sell', heroId: firstHero.id })
  assert.equal(sold.status, 200)
  assert.equal(sold.body.active, secondHero.id)
  const catalog = await engine.handleRequest({ method: 'GET', query: new URLSearchParams({ market: '1', profile }) })
  assert.equal(catalog.body.merchantCards[0].condition.fallen, true)
  const emptied = await post('economy=1', { kind: 'sell', heroId: secondHero.id })
  assert.equal(emptied.status, 200)
  assert.equal(emptied.body.active, null)
  assert.deepEqual(normalizeProfile(ledger.get(profile)).heroes, [])
  assert.equal((await post('equipStock=1', { itemId: 'blade' })).status, 409)

  assert.equal((await post('economy=1', { kind: 'shop', packId: 'weapons' })).status, 200)
  assert.equal((await post('economy=1', { kind: 'shop', packId: 'usvavala' })).status, 200)
  const weaponRequest = { packId: 'weapons', action: crypto.randomUUID() }
  const weapon = await post('open=1', weaponRequest)
  assert.equal(weapon.status, 200)
  assert.equal(weapon.body.loot.length, 3)
  assert.ok(weapon.body.loot.every(id => weaponCards.some(card => card.id === id)))

  context.mock.method(Math, 'random', () => .01)
  const mixed = await post('character=1', { packId: 'usvavala' })
  assert.equal(mixed.status, 200)
  assert.equal(mixed.body.loot.length, 2)
  assert.equal(mixed.body.active, mixed.body.characterLoot.id)
  assert.deepEqual((await post('open=1', weaponRequest)).body.loot, weapon.body.loot)
  assert.equal(ledger.get(profile).heroPackInventory.weapons, 0)
  assert.equal(ledger.get(profile).heroPackInventory.usvavala, 0)
})

test('each of the six character packs draws from its own pool', () => {
  assert.equal(heroPacks.length, 6)
  for (const pack of heroPacks) {
    const hero = drawHero('test', () => 0.1, 0, pack)
    assert.ok(pack.heroes.includes(hero.name))
    assert.equal(hero.packId, pack.id)
  }
})

test('slot reels identify the payout and preserve aggregate prize odds', () => {
  const expectedGold = { grape: 0.2, cherry: 0.4, lemon: 0.8, bell: 2, gold: 3 }
  const expectedComboGold = { pair_gold: 0.6, pair_bell: 0.4, fruit_salad: 0.3 }
  const observedGold = new Set()
  const observedCombos = new Set()
  const observedChances = { gold: 0, equipment: 0, weapons: 0, hero: 0, loss: 0 }
  for (let roll = 0; roll < 100; roll++) {
    const outcome = resolveSlotSpin(roll)
    const [symbol] = outcome.symbols
    observedChances[outcome.prize]++
    if (outcome.prize === 'loss') {
      assert.ok(new Set(outcome.symbols).size > 1)
    } else if (outcome.comboId) {
      assert.ok(new Set(outcome.symbols).size > 1)
      observedCombos.add(outcome.comboId)
      assert.equal(outcome.goldWon, expectedComboGold[outcome.comboId])
    } else {
      assert.deepEqual(outcome.symbols, [symbol, symbol, symbol])
      if (outcome.prize === 'gold') {
        observedGold.add(outcome.goldWon)
        assert.equal(outcome.goldWon, expectedGold[symbol])
      }
    }
    if (outcome.prize !== 'gold') {
      assert.equal(outcome.goldWon, 0)
    }
  }
  assert.deepEqual(observedChances, slotChances)
  assert.deepEqual(observedGold, new Set(Object.values(expectedGold)))
  assert.deepEqual(observedCombos, new Set(Object.keys(expectedComboGold)))
  assert.equal(resolveSlotSpin(0, false).prize, 'equipment')
})

test('reel hold keeps locked symbols and never beats a normal spin on average', () => {
  const packValue = { equipment: 2, weapons: 2, hero: 5 }
  const goldValue = { grape: 0.2, cherry: 0.4, lemon: 0.8, bell: 2, gold: 3 }
  const value = (symbol) => goldValue[symbol] ?? packValue[symbol] ?? 0
  let normalReturn = 0
  for (let roll = 0; roll < 100; roll++) {
    const spin = resolveSlotSpin(roll)
    normalReturn += spin.prize === 'loss' ? 0 : value(spin.symbols[0]) / 100
  }
  for (const [symbol, chances] of Object.entries(holdWinChances)) {
    for (const chance of chances) assert.ok(chance / 100 * value(symbol) < normalReturn, symbol)
  }
  assert.equal(readHold([true, true, true]), undefined)
  assert.equal(readHold([false, false, false]), undefined)
  assert.deepEqual(readHold([true, false, true]), [true, false, true])
  assert.equal(holdChance(['cherry', 'lemon', 'cherry'], [true, false, true]), holdWinChances.cherry[1])
  assert.equal(holdChance(['cherry', 'lemon', 'bell'], [true, true, false]), 0)
  let n = 0
  const pick = () => (n++ * 0.37) % 1
  for (let roll = 0; roll < 100; roll++) {
    const spin = resolveHeldSpin(roll, ['bell', 'grape', 'bell'], [true, false, true], pick)
    assert.equal(spin.symbols[0], 'bell')
    assert.equal(spin.symbols[2], 'bell')
    if (roll < holdWinChances.bell[1]) assert.deepEqual([spin.prize, spin.goldWon], ['gold', 2])
    else assert.ok(spin.prize === 'loss' && spin.symbols[1] !== 'bell')
    assert.equal(canHoldAfter(spin), false)
  }
  assert.equal(resolveHeldSpin(0, ['hero', 'hero', 'lemon'], [true, true, false], pick, false).prize, 'loss')
  for (let i = 0; i < 50; i++) assert.ok(new Set(randomLosingSymbols(pick)).size > 1)
  assert.equal(canHoldAfter(resolveSlotSpin(99)), true)
})

test('the server only accepts a reel hold straight after a losing spin', async () => {
  const player = crypto.randomUUID()
  let ledger = new Map([[player, normalizeProfile({ packs: 1, characterPacks: 0, unique: [], gold: 60 })]])
  let table = makeInitialTableState()
  const engine = createWorkshopEngine({ storage: {
    ...createEconomyLedger(() => ledger, (next) => { ledger = next }),
    getTable: async () => table,
    setTable: async (value) => { table = value },
    getProfile: async (id) => ledger.get(id),
    setProfile: async (id, value) => ledger.set(id, value),
  } })
  const spin = (hold) => engine.handleRequest({ method: 'POST', query: new URLSearchParams('economy=1'),
    input: { profile: player, action: crypto.randomUUID(), kind: 'spin', ...(hold ? { hold } : {}) } })
  assert.equal((await spin([true, false, false])).status, 409)
  let holdableSpin
  for (let i = 0; i < 40 && !holdableSpin; i++) {
    const result = (await spin()).body.economyResult
    const nonIdentical = new Set(result.symbols).size > 1
    assert.equal(result.holdable, nonIdentical)
    if (result.holdable) holdableSpin = result
  }
  assert.ok(holdableSpin)
  assert.deepEqual(ledger.get(player).slotHold.symbols, holdableSpin.symbols)
  assert.equal((await spin([true, true, true])).status, 409)
  const before = ledger.get(player).gold
  const held = await spin([true, false, true])
  assert.equal(held.status, 200)
  assert.equal(held.body.economyResult.symbols[0], holdableSpin.symbols[0])
  assert.equal(held.body.economyResult.symbols[2], holdableSpin.symbols[2])
  assert.equal(held.body.economyResult.holdable, false)
  assert.equal(held.body.slotHold, null)
  assert.equal(ledger.get(player).gold, Math.round((before - 1 + held.body.economyResult.goldWon) * 100) / 100)
  assert.equal((await spin([true, false, false])).status, 409)
})

test('Casino tuplaus stakes the last gold win at even odds and expires on the next action', async () => {
  const player = crypto.randomUUID()
  let ledger = new Map([[player, normalizeProfile({ packs: 1, characterPacks: 0, unique: [], gold: 200 })]])
  let table = makeInitialTableState()
  const engine = createWorkshopEngine({ storage: {
    ...createEconomyLedger(() => ledger, (next) => { ledger = next }),
    getTable: async () => table,
    setTable: async (value) => { table = value },
    getProfile: async (id) => ledger.get(id),
    setProfile: async (id, value) => ledger.set(id, value),
  } })
  const act = (input) => engine.handleRequest({ method: 'POST', query: new URLSearchParams('economy=1'),
    input: { profile: player, action: crypto.randomUUID(), ...input } })
  assert.equal((await act({ kind: 'double' })).status, 409)
  // Without the Casino flag a gold win can't be doubled.
  let win
  for (let i = 0; i < 80 && !win; i++) {
    const response = await act({ kind: 'spin' })
    if (response.body.economyResult.prize === 'gold') win = response
  }
  assert.ok(win)
  assert.equal(win.body.slotDouble, null)
  win = undefined
  for (let i = 0; i < 80 && !win; i++) {
    const response = await act({ kind: 'spin', casino: true })
    if (response.body.economyResult.prize === 'gold') win = response
    else assert.equal(response.body.slotDouble, null)
  }
  assert.ok(win)
  const stake = win.body.economyResult.goldWon
  assert.deepEqual(win.body.slotDouble, { cents: Math.round(stake * 100), rounds: 0 })
  const before = ledger.get(player).gold
  const gamble = await act({ kind: 'double' })
  assert.equal(gamble.status, 200)
  const result = gamble.body.economyResult
  assert.equal(result.stake, stake)
  assert.equal(ledger.get(player).gold, Math.round((before + (result.won ? stake : -stake)) * 100) / 100)
  assert.deepEqual(gamble.body.slotDouble, result.won ? { cents: Math.round(stake * 200), rounds: 1 } : null)
  if (result.won) {
    await act({ kind: 'roulette', wagers: [{ id: 'red', units: 1 }] })
    assert.equal(ledger.get(player).slotDouble, null)
    assert.equal((await act({ kind: 'double' })).status, 409)
  }
})

test('tuplaus odds are even and the streak is capped', () => {
  let wins = 0
  for (let i = 0; i < 100; i++) {
    const gamble = resolveDouble({ cents: 50, rounds: 0 }, () => i / 100)
    if (gamble.won) wins++
    assert.equal(gamble.deltaCents, gamble.won ? 50 : -50)
  }
  assert.equal(wins, 50)
  assert.equal(resolveDouble({ cents: 200, rounds: doubleMaxRounds - 1 }, () => 0).next, null)
  assert.equal(readDouble({ cents: 100, rounds: doubleMaxRounds }), null)
  assert.equal(doubleOfferAfter({ prize: 'equipment', goldWon: 0, symbols: [] }), null)
})

test('auction house supports 12-month buy-now (heroes + gear), 7/14/30d timed bidding, outbid refunds, and auto settlement', async () => {
  const seller = crypto.randomUUID()
  const bidder1 = crypto.randomUUID()
  const bidder2 = crypto.randomUUID()
  const activeHero = { id: 'hero-a1', name: 'Sointu', tier: 1, prefix: 0, suffix: 0, skill: '', affinity: 'Taikuri', packId: 'usvavala' }
  const secondHero = { id: 'hero-a2', name: 'Sointu', tier: 1, prefix: 1, suffix: 1, skill: '', affinity: 'Taikuri', packId: 'usvavala' }
  const makeRow = (hero) => ({ hero, draft: { ...starterDraft, player: 'Myyja', hero }, condition: { ...freshCondition } })

  let table = null
  let ledger = new Map([
    [seller, { player: 'Myyja', gold: 10, active: activeHero.id, heroes: [makeRow(activeHero), makeRow(secondHero)], gearStock: { hoodie: 3 } }],
    [bidder1, { player: 'Huutaja1', gold: 10 }],
    [bidder2, { player: 'Huutaja2', gold: 10 }],
  ])
  const engine = createWorkshopEngine({ storage: {
    ...createEconomyLedger(() => ledger, (next) => { ledger = next }),
    getTable: async () => table,
    setTable: async (value) => { table = value },
    getProfile: async (id) => ledger.get(id),
    setProfile: async (id, value) => ledger.set(id, value),
  } })
  const req = (method, query, input) => engine.handleRequest({ method, query: new URLSearchParams(query), input })
  const act = (profile, payload) => req('POST', 'economy=1', { profile, action: crypto.randomUUID(), ...payload })

  // 1) Buy-now 12-month listing of a gear card (hoodie) + purchase
  const gearList = await act(seller, { kind: 'list', itemId: 'hoodie', mode: 'buy_now', durationDays: 365, priceCents: 150 })
  assert.equal(gearList.status, 200)
  assert.equal(ledger.get(seller).gearStock.hoodie, 2)
  const { marketListings: [gearListing] } = (await req('GET', 'market=1&profile=' + bidder1)).body
  assert.equal(gearListing.mode, 'buy_now')
  assert.equal(gearListing.itemKind, 'gear')
  assert.ok(gearListing.expiresAt - gearListing.createdAt >= 364 * 86400000)
  assert.equal((await act(bidder1, { kind: 'buy', listingId: gearListing.id, expectedPriceCents: 150 })).status, 200)
  assert.equal(ledger.get(bidder1).gearStock.hoodie, 1)

  // 2) Timed auction rejects 365d duration, accepts 14d, allows listing active hero card
  assert.equal((await act(seller, { kind: 'list', heroId: activeHero.id, mode: 'auction', durationDays: 365, priceCents: 200 })).status, 400)
  const aucList = await act(seller, { kind: 'list', heroId: activeHero.id, mode: 'auction', durationDays: 14, priceCents: 200 })
  assert.equal(aucList.status, 200)
  assert.equal(ledger.get(seller).heroes.length, 1)
  assert.equal(ledger.get(seller).active, secondHero.id)

  const { marketListings: [auc] } = (await req('GET', 'market=1&profile=' + bidder1)).body
  assert.equal(auc.mode, 'auction')
  assert.equal(auc.minNextBidCents, 200)
  // Cannot buy_now an auction
  assert.equal((await act(bidder1, { kind: 'buy', listingId: auc.id })).status, 409)
  // Seller cannot bid on own auction
  assert.equal((await act(seller, { kind: 'bid', listingId: auc.id, bidCents: 200 })).status, 403)

  // Bidder 1 places opening bid of 2.00 gold
  const b1Before = ledger.get(bidder1).gold
  assert.equal((await act(bidder1, { kind: 'bid', listingId: auc.id, bidCents: 200 })).status, 200)
  assert.equal(ledger.get(bidder1).gold, Math.round((b1Before - 2) * 100) / 100)
  // Seller can no longer cancel once bids exist
  assert.equal((await act(seller, { kind: 'cancel', listingId: auc.id })).status, 409)

  // Bidder 2 outbids with 2.50 gold -> Bidder 1 is automatically refunded!
  assert.equal((await act(bidder2, { kind: 'bid', listingId: auc.id, bidCents: 205 })).status, 409) // below min increment (210)
  assert.equal((await act(bidder2, { kind: 'bid', listingId: auc.id, bidCents: 250 })).status, 200)
  assert.equal(ledger.get(bidder1).gold, b1Before) // fully refunded!
  assert.equal(ledger.get(bidder2).gold, 7.5)

  // Expire the auction -> reconcile/market read automatically settles card to Bidder 2 & gold (-10% tax) to Seller
  const storedAuc = ledger.get('economy:listing:' + auc.id)
  ledger.set('economy:listing:' + auc.id, { ...storedAuc, expiresAt: Date.now() - 1000 })
  const sellerBeforeSettle = ledger.get(seller).gold
  const afterSettle = (await req('GET', 'market=1&profile=' + bidder2)).body
  assert.equal(afterSettle.marketListings.length, 0)
  assert.equal(ledger.get(bidder2).heroes.some((r) => r.hero.id === activeHero.id), true)
  assert.equal(ledger.get(seller).gold, Math.round((sellerBeforeSettle + 2.25) * 100) / 100)
  // Market activity log captures listed, bid, and sold events newest-first with exact prices
  assert.ok(Array.isArray(afterSettle.marketLog) && afterSettle.marketLog.length >= 4)
  assert.equal(afterSettle.marketLog[0].event, 'sold')
  assert.equal(afterSettle.marketLog[0].mode, 'auction')
  assert.equal(afterSettle.marketLog[0].priceCents, 250)
  assert.equal(afterSettle.marketLog[0].itemName, activeHero.name)
  assert.ok(afterSettle.marketLog.some((e) => e.event === 'bid' && e.priceCents === 250))
  assert.ok(afterSettle.marketLog.some((e) => e.event === 'listed' && e.mode === 'auction' && e.priceCents === 200))
  assert.ok(afterSettle.marketLog.some((e) => e.event === 'sold' && e.mode === 'buy_now'))

  // 3) Unbid auction returns item to seller automatically upon expiry
  assert.equal((await act(seller, { kind: 'list', heroId: secondHero.id, mode: 'auction', durationDays: 7, priceCents: 300 })).status, 200)
  const { marketListings: [unbid] } = (await req('GET', 'market=1&profile=' + seller)).body
  const storedUnbid = ledger.get('economy:listing:' + unbid.id)
  ledger.set('economy:listing:' + unbid.id, { ...storedUnbid, expiresAt: Date.now() - 1000 })
  await engine.reconcile(Date.now())
  assert.equal(ledger.get(seller).heroes.some((r) => r.hero.id === secondHero.id), true)
})

test('deferred nextBoss reports actual future arrival time and open_raid advances bossHour to avoid duplicate spawn', async (t) => {
  const start = Date.UTC(2026, 11, 4, 12)
  const boundary = start + bossHourMs
  const afterBoundary = boundary + 20 * 60_000
  let state = {
    ...makeInitialTableState(start + 600001),
    lastDungeonEndedAt: afterBoundary - 60_000, // dungeon ended 1 min ago -> 4 min left in 5-min buffer
  }
  const pubDeferred = publicTableState(state, afterBoundary)
  assert.equal(pubDeferred.nextBoss.pending, true)
  assert.equal(pubDeferred.nextBoss.arrivesAt, state.lastDungeonEndedAt + 300_000)

  t.mock.method(Date, 'now', () => afterBoundary)
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async (value) => { state = structuredClone(value) },
  } })
  const opened = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('admin=1'), input: { action: 'open_raid', bossId: 'kalma' },
  })
  assert.equal(opened.status, 200)
  assert.equal(state.bossHour, Math.floor(afterBoundary / bossHourMs))
  assert.equal(opened.body.nextBoss.pending, false)
  assert.equal(opened.body.nextBoss.arrivesAt, boundary + bossHourMs)
})

test('bossStats tracks boss wins and party wins across raids and supports admin reset', async (t) => {
  const start = Date.UTC(2026, 11, 4, 14, 15)
  t.mock.method(Date, 'now', () => start)
  const p1 = '11111111-1111-5111-8111-111111111111'
  const hero = { ...starterHero, id: 'h-test-1', name: 'Pihka', tier: 0, packId: 'usvavala' }
  const profiles = new Map([[p1, normalizeProfile({
    player: 'Testaaja',
    gold: 5,
    heroes: [{ hero, draft: { ...starterDraft, player: 'Testaaja', hero, weapon: null }, condition: { ...freshCondition } }],
    active: hero.id,
  })]])
  let state = makeInitialTableState(start)
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async (value) => { state = structuredClone(value) },
    getProfile: async (key) => profiles.get(key) ?? null,
    setProfile: async (key, value) => { profiles.set(key, value) },
  } })

  // Open a Kalma raid, join with 1 player, start battle, and reconcile past battle end
  await engine.handleRequest({ method: 'POST', query: new URLSearchParams('admin=1'), input: { action: 'open_raid', bossId: 'kalma' } })
  const joined = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('join=1'),
    input: { ...profiles.get(p1).heroes[0].draft, profile: p1, generation: 1 }, actorProfile: p1,
  })
  assert.equal(joined.status, 200)
  const battle = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('admin=1'), input: { action: 'start_battle' } })
  assert.equal(battle.status, 200)
  const expectedWinner = battle.body.round.winner
  assert.ok(expectedWinner === 'boss' || expectedWinner === 'party')

  const settled = await engine.reconcile(battle.body.round.phaseEndsAt + 100)
  assert.equal(settled.round.phase, 'REWARD')
  assert.equal(settled.bossStats.kalma.bossWins + settled.bossStats.kalma.partyWins, 1)
  assert.equal(settled.bossStats.kalma[expectedWinner === 'boss' ? 'bossWins' : 'partyWins'], 1)
  assert.equal(settled.bossStats.kalma.totalPlayers, 1)

  const adminView = await engine.handleRequest({ method: 'GET', query: new URLSearchParams('admin=1') })
  assert.equal(adminView.status, 200)
  assert.equal(adminView.body.bossStats.kalma.totalPlayers, 1)

  // Reset single boss stat
  const reset = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('admin=1'), input: { action: 'reset_boss_stats', bossId: 'kalma' } })
  assert.equal(reset.status, 200)
  assert.equal(state.bossStats.kalma, undefined)
})

test('Mirella 3h rotation offers 2 pack-odds random slots (0.25% Unique) + player-sold cards, occasional discounts, and prevents arbitrage', () => {
  const t0 = Date.UTC(2026, 11, 20, 0, 0, 0)
  const tierOf = (id) => itemTier(id).tier
  const shelfA = merchantShelf([], t0, { consumables: allConsumables, itemTierFn: tierOf })
  const shelfB = merchantShelf([], t0 + merchantRotationMs, { consumables: allConsumables, itemTierFn: tierOf })
  assert.equal(MERCHANT_RANDOM_SLOTS, 2)
  assert.equal(shelfA.length, 2)
  assert.equal(shelfB.length, 2)
  assert.equal(merchantNextResetAt(t0), t0 + merchantRotationMs)
  // Includes both a weapon slot and an equipment slot
  assert.ok(shelfA.some((c) => allConsumables.find((i) => i.id === c.packId)?.slot === 'weapon'))
  assert.ok(shelfA.some((c) => allConsumables.find((i) => i.id === c.packId)?.slot !== 'weapon'))

  // Exact pack-equivalent rarity odds across all 10,000 basis points: 0.25% Unique, 1.75% Legendary, 7% Epic, 15% Rare, 24% Uncommon, 52% Common
  const tierCounts = [0, 0, 0, 0, 0, 0]
  for (let bps = 0; bps < 10000; bps++) tierCounts[rollMerchantTier(bps)]++
  assert.deepEqual(tierCounts, [5200, 2400, 1500, 700, 175, 25])

  // Player-sold cards (up to 8) sit alongside the 2 random slots for a total shelf of 10 cards
  assert.equal(MERCHANT_PLAYER_SLOTS, 8)
  assert.equal(MERCHANT_MAX_SLOTS, 10)
  const fakePlayerSold = Array.from({ length: 10 }, (_, idx) => ({ id: `ps-${idx}`, seller: 'mirella', packId: 'blade', priceCents: 150 }))
  const mixedShelf = merchantShelf(fakePlayerSold, t0, { consumables: allConsumables, itemTierFn: tierOf })
  assert.equal(mixedShelf.length, 10)
  assert.equal(mixedShelf.filter((c) => c.fromPlayer).length, 8)
  assert.equal(mixedShelf.filter((c) => c.rotatingStock).length, 2)
  assert.equal(mixedShelf[0].fromPlayer, true)

  // Across 100 3-hour slots, discounts occur AND sale price is ALWAYS strictly above buyback value
  let sawDiscount = false
  for (let slot = 0; slot < 100; slot++) {
    const items = merchantShelf([], t0 + slot * merchantRotationMs, { consumables: allConsumables, itemTierFn: tierOf })
    assert.equal(items.length, 2)
    for (const item of items) {
      const t = tierOf(item.packId)
      const normalBuyback = merchantValue(t)
      const repeatBuyback = merchantSellPayout(t, { resold: true, lastPaidCents: item.priceCents })
      if (item.discount > 0) sawDiscount = true
      assert.ok(item.priceCents > normalBuyback, `discounted price ${item.priceCents} must exceed normal buyback ${normalBuyback}`)
      assert.ok(repeatBuyback < item.priceCents, `repeat buyback ${repeatBuyback} must be below paid price ${item.priceCents}`)
    }
  }
  assert.equal(sawDiscount, true)
  // Verify balanced base pricing on rarer tiers (Rare 8g, Epic 18g, Legendary 45g, Unique 80g) and improved Epic buyback (8g)
  assert.equal(merchantSalePrice('rare'), 800)
  assert.equal(merchantSalePrice('epic'), 1800)
  assert.equal(merchantSalePrice('legendary'), 4500)
  assert.equal(merchantSalePrice('unique'), 8000)
  assert.equal(merchantValue('epic'), 800)
  assert.equal(merchantValue('legendary'), 2200)
  assert.equal(merchantValue('unique'), 4200)

  // Dynamic supply: scarce cards cost more & discount rarely; abundant cards drop in price & discount much more often
  assert.ok(merchantSupplyMultiplier(1) > merchantSupplyMultiplier(2))
  assert.ok(merchantSupplyMultiplier(2) > merchantSupplyMultiplier(4))
  assert.ok(merchantSupplyMultiplier(4) > merchantSupplyMultiplier(6))

  let scarceDiscounts = 0
  let abundantDiscounts = 0
  for (let s = 0; s < 200; s++) {
    const scarce = merchantOfferPricing(4500, 2200, `leg-card`, s, { stockCount: 1 })
    const abundant = merchantOfferPricing(Math.round(4500 * merchantSupplyMultiplier(5)), 2200, `leg-card`, s, { stockCount: 5 })
    if (scarce.discount > 0) scarceDiscounts++
    if (abundant.discount > 0) abundantDiscounts++
    assert.ok(scarce.priceCents > 2200)
    assert.ok(abundant.priceCents > 2200)
  }
  assert.ok(abundantDiscounts > scarceDiscounts * 2, `abundant (${abundantDiscounts}) should discount far more often than scarce (${scarceDiscounts})`)

  // Upgraded & equipped heroes pay significantly more when sold and sell for more on Mirella's shelf (while staying arbitrage-proof)
  const plainCommonHero = { id: 'h-plain', name: 'Sara', tier: 0, upgradeLevel: 0 }
  const upgradedGearedHero = { id: 'h-up', name: 'Sara', tier: 0, upgradeLevel: 2 }
  const epicWeapon = allConsumables.find((c) => c.slot === 'weapon' && itemTier(c.id).tier === 'epic') ?? allConsumables[0]
  const plainDraft = { ...starterDraft, hero: plainCommonHero }
  const gearedDraft = { ...starterDraft, hero: upgradedGearedHero, weapon: epicWeapon.id }
  const plainPayout = merchantSellPayout(0, { hero: plainCommonHero, draft: plainDraft, itemTierFn: tierOf })
  const gearedPayout = merchantSellPayout(0, { hero: upgradedGearedHero, draft: gearedDraft, itemTierFn: tierOf })
  assert.ok(gearedPayout > plainPayout * 3, `upgraded+geared common payout (${gearedPayout}) must exceed plain common (${plainPayout})`)
  const bonus = merchantCardBonusValues({ hero: upgradedGearedHero, draft: gearedDraft, itemTierFn: tierOf })
  assert.equal(bonus.upgradeLevel, 2)
  assert.equal(bonus.equippedCount, 1)
  assert.ok(bonus.saleBonusCents > bonus.buybackBonusCents)

  const heroShelf = merchantShelf([
    { id: 'ms-plain', seller: 'mirella', packId: 'card', priceCents: 150, escrow: { hero: plainCommonHero, draft: plainDraft } },
    { id: 'ms-geared', seller: 'mirella', packId: 'card', priceCents: 150, escrow: { hero: upgradedGearedHero, draft: gearedDraft } },
  ], t0, { consumables: allConsumables, itemTierFn: tierOf, randomSlots: 0 })
  const plainOffer = heroShelf.find((c) => c.id === 'ms-plain')
  const gearedOffer = heroShelf.find((c) => c.id === 'ms-geared')
  assert.ok(gearedOffer.priceCents > plainOffer.priceCents * 3, `geared retail (${gearedOffer.priceCents}) must far exceed plain retail (${plainOffer.priceCents})`)
  assert.ok(gearedOffer.priceCents > gearedPayout, 'upgraded+geared retail must stay strictly above buyback')

  for (let tier = 0; tier <= 5; tier++) {
    const buyback = merchantValue(tier)
    const pricing = merchantOfferPricing(merchantSalePrice(tier), buyback, `card-${tier}`, 42)
    assert.ok(pricing.priceCents > buyback)
  }
})

test('Card Binder protects cards from inventory/sale and Activity Log tracks binder, hideout, and offline market events', async () => {
  const p1 = crypto.randomUUID()
  const p2 = crypto.randomUUID()
  const sumuHero = { id: 'usva-sumu-binder', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
  const pihkaHero = { id: 'usva-pihka-binder', name: 'Pihka', tier: 3, affinity: 'Taikuri', packId: 'usvavala' }
  let table = makeInitialTableState()
  let ledger = new Map([
    [p1, normalizeProfile({
      player: 'Keräilijä',
      gold: 10,
      active: pihkaHero.id,
      heroes: [
        { hero: sumuHero, draft: { ...starterDraft, player: 'Keräilijä', hero: sumuHero }, condition: { ...freshCondition } },
        { hero: pihkaHero, draft: { ...starterDraft, player: 'Keräilijä', hero: pihkaHero }, condition: { ...freshCondition } },
      ],
      gearStock: { blade: 2 },
      hideout: { shards: 200, dust: 50 },
    })],
    [p2, normalizeProfile({ player: 'Ostaja', gold: 20 })],
  ])
  const engine = createWorkshopEngine({ storage: {
    ...createEconomyLedger(() => ledger, (next) => { ledger = next }),
    getTable: async () => table,
    setTable: async (value) => { table = value },
    getProfile: async (id) => ledger.get(id),
    setProfile: async (id, value) => ledger.set(id, value),
  } })
  const req = (method, query, input) => engine.handleRequest({ method, query: new URLSearchParams(query), input })

  // 1) Deposit hero into binder -> removed from active heroes & cannot be sold to Mirella
  const depH = await req('POST', 'binder=1', { profile: p1, kind: 'deposit_hero', heroId: sumuHero.id })
  assert.equal(depH.status, 200)
  assert.equal(depH.body.heroes.some((r) => r.hero.id === sumuHero.id), false)
  assert.equal(depH.body.binder.heroes.some((r) => r.hero.id === sumuHero.id), true)
  const blockedSell = await req('POST', 'economy=1', { profile: p1, action: crypto.randomUUID(), kind: 'sell', heroId: sumuHero.id })
  assert.equal(blockedSell.status, 409)

  // 2) Deposit gear into binder -> decrements gearStock, increments binder.gear
  const depG = await req('POST', 'binder=1', { profile: p1, kind: 'deposit_gear', itemId: 'blade' })
  assert.equal(depG.status, 200)
  assert.equal(depG.body.gearStock.blade, 1)
  assert.equal(depG.body.binder.gear.blade, 1)

  // 3) Withdraw hero and gear back to active inventory
  const wdH = await req('POST', 'binder=1', { profile: p1, kind: 'withdraw_hero', heroId: sumuHero.id })
  assert.equal(wdH.status, 200)
  assert.equal(wdH.body.heroes.some((r) => r.hero.id === sumuHero.id), true)
  assert.equal(wdH.body.binder.heroes.length, 0)
  const wdG = await req('POST', 'binder=1', { profile: p1, kind: 'withdraw_gear', itemId: 'blade' })
  assert.equal(wdG.status, 200)
  assert.equal(wdG.body.gearStock.blade, 2)
  assert.equal(wdG.body.binder.gear.blade, undefined)

  // 4) Hideout upgrade & offline auction sale both record into p1's activityLog
  const hUp = await req('POST', 'hideout=1', { profile: p1, kind: 'upgrade', buildingId: 'campfire' })
  assert.equal(hUp.status, 200)
  const listed = await req('POST', 'economy=1', { profile: p1, action: crypto.randomUUID(), kind: 'list', itemId: 'blade', mode: 'buy_now', durationDays: 7, priceCents: 200 })
  assert.equal(listed.status, 200)
  const market = await req('GET', 'market=1&profile=' + p2)
  const bought = await req('POST', 'economy=1', { profile: p2, action: crypto.randomUUID(), kind: 'buy', listingId: market.body.marketListings[0].id })
  assert.equal(bought.status, 200)

  const log = ledger.get(p1).activityLog
  assert.ok(Array.isArray(log) && log.length >= 6)
  assert.ok(log.some((e) => e.category === 'binder' && e.title.includes('Siirretty kansioon')))
  assert.ok(log.some((e) => e.category === 'binder' && e.title.includes('Palautettu varastoon')))
  assert.ok(log.some((e) => e.category === 'hideout' && e.title.includes('campfire')))
  assert.ok(log.some((e) => e.category === 'market' && e.offline === true && e.title.includes('Myyty huutokaupassa')))
})