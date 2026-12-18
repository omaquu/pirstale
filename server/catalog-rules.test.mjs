import test from 'node:test'
import assert from 'node:assert/strict'
import { cardStats, collection, starterDraft } from '../src/cards/equipment.mjs'
import { normalizeCatalogRules } from '../src/cards/catalogRules.mjs'
import { readGameRules, updateGameRules } from '../src/cards/gameRules.mjs'
import { activeSlotMultiplier, effectiveSlotOdds, resolveHeldSpin, resolveSlotSpin } from '../src/player/slotMachine.mjs'
import { usvaPack } from '../src/cards/usvavala.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { heroPackChance, makePlayerWikiCatalog } from '../src/cards/playerWikiCatalog.mjs'
import { createWorkshopEngine, makeInitialTableState, normalizeProfile, rollChestDrops } from './workshop-core.mjs'

test('vaulted cards stay owned but leave the real draw and pack odds', async () => {
  const key = crypto.randomUUID()
  const armed = { ...starterDraft, parts: { ...starterDraft.parts, clothing: 'hoodie' }, player: 'Korttikoe' }
  const profile = { ...normalizeProfile({ packs: 1 }), gearStock: { hoodie: 4 } }
  const rules = normalizeCatalogRules({
    cards: {
      hoodie: { status: 'vaulted', stats: { attack: 23 } },
      'hero:Nyx:common': { stats: { attack: 31, vitality: 19 } },
    },
  })
  const legacy = cardStats(armed, normalizeCatalogRules({}))
  const updated = cardStats(armed, rules)
  assert.equal(updated.attack, legacy.attack + 54)
  assert.equal(updated.vitality, legacy.vitality + 19)
  assert.equal(makePlayerWikiCatalog({ rules }).items.find(card => card.id === 'hoodie').packChances.equipment, undefined)
  for (const card of collection) if (card.id !== 'hoodie' && card.id !== 'armor') {
    rules.cards[card.id] = { status: 'pending' }
  }
  let state = { ...makeInitialTableState(), rules: { catalog: rules }, bossHour: Math.floor(Date.now() / 3600000) }
  let owned = profile
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async value => { state = value },
    getProfile: async () => owned,
    setProfile: async (_, value) => { owned = value },
  } })
  const opened = await engine.handleRequest({ method: 'POST', query: new URLSearchParams({ open: '1' }),
    input: { ...armed, profile: key, action: crypto.randomUUID() } })
  assert.equal(opened.status, 200)
  assert.deepEqual(opened.body.loot, ['armor'])
  assert.equal(owned.gearStock.hoodie, 4)
})

test('a card removed from one pack stays in other packs and never appears when opening that pack', async () => {
  const key = crypto.randomUUID()
  let rules = updateGameRules(readGameRules(), { catalog: { packCards: { weapons: { wand: 0 } } } })
  assert.throws(() => updateGameRules(rules, { catalog: { packCards: { equipment: { wand: 2 } } } }), /tuntematon/)
  rules = updateGameRules(rules, { catalog: { packs: { weapons: { raidChance: 1 } } } })
  assert.equal(rules.catalog.packs.weapons.cardWeights.wand, 0)
  let wand = makePlayerWikiCatalog({ rules: rules.catalog }).items.find(card => card.id === 'wand')
  assert.equal(wand.packChances.weapons, undefined)
  assert.equal(wand.packChances.classic, undefined)
  const shared = updateGameRules(rules,{catalog:{packCards:{usvavala:{hoodie:0}}}})
  const hoodie = makePlayerWikiCatalog({rules:shared.catalog}).items.find(card=>card.id==='hoodie')
  assert.ok(hoodie.packChances.equipment>0)
  assert.equal(hoodie.packChances.usvavala,undefined)
  let table = { ...makeInitialTableState(), rules }
  let profile = { ...normalizeProfile(), heroPackInventory: { weapons: 1 } }
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => table, setTable: async next => { table = next },
    getProfile: async () => profile, setProfile: async (_, next) => { profile = next },
  } })
  const opened = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('open=1'),
    input: { profile: key, action: crypto.randomUUID(), packId: 'weapons' },
  })
  assert.equal(opened.status, 200)
  assert.ok(opened.body.loot.length > 0)
  assert.ok(!opened.body.loot.includes('wand'))
  rules = updateGameRules(rules, { catalog: { packCards: { weapons: { wand: null } } } })
  wand = makePlayerWikiCatalog({ rules: rules.catalog }).items.find(card => card.id === 'wand')
  assert.ok(wand.packChances.weapons > 0)
})

test('a pack can have an independent victory chance and exact hero tiers can be excluded from a single theme', t => {
  t.mock.method(Math, 'random', () => .5)
  const { catalog } = updateGameRules(readGameRules(), { catalog: {
    packs: { equipment: { raidChance: 0 }, weapons: { raidChance: 1 }, beta: { raidChance: 0 } },
    packCards: { usvavala: { 'hero:Otava:legendary': 0 } },
  } })
  assert.equal(heroPackChance('Otava', 4, 'usvavala', catalog), 0)
  assert.ok(heroPackChance('Sumu', 0, 'usvavala', catalog) > 0)
  assert.equal(heroPackChance('Kira', 4, 'beta', catalog), 0)
  const slot = { id: 'hero', draft: starterDraft }
  const drops = rollChestDrops({ bossId: 'iki-turso', slots: [slot], catalogRules: catalog },
    [{ slot, stats: cardStats(starterDraft, catalog), hero: starterHero }])
  assert.deepEqual(drops.map(drop => drop.packId), ['weapons'])
})

test('per-rarity hero weights reach pack draws and vaulted packs leave raid rewards', async t => {
  t.mock.method(Math, 'random', () => 0)
  const rules = normalizeCatalogRules({
    cards: {
      ...Object.fromEntries(usvaPack.heroes.map(name=>['hero:'+name,{weight:0}])),
      'hero:Otava:legendary': { weight: 1 },
      'hero:Kira': { status: 'vaulted' },
      'hero:Selia': { status: 'pending' },
      'hero:Selia:legendary': { status: 'approved', weight: 100 },
    },
    packs: {
      equipment: { status: 'vaulted' },
      cyberpunk: { status: 'vaulted' },
      streamer: { weight: 0 },
      vaporwave: { weight: 0 },
      dark: { weight: 0 },
    },
  })
  assert.equal(heroPackChance('Otava', 4, 'usvavala', rules), 1)
  assert.equal(heroPackChance('Otava', 0, 'usvavala', rules), 0)
  assert.equal(heroPackChance('Selia', 4, 'neko', rules), 0)
  assert.equal(heroPackChance('Astra', 0, 'cyberpunk', rules), 0)
  const slot = { id: 'hero', draft: starterDraft }
  const dropped = rollChestDrops({ bossId: 'iki-turso', slots: [slot], catalogRules: rules },
    [{ slot, stats: cardStats(starterDraft, rules), hero: starterHero }])
  assert.ok(dropped.length > 0)
  assert.ok(dropped.every(drop => drop.kind === 'hero' && drop.packId === 'usvavala'))

  const key = crypto.randomUUID()
  let state = { ...makeInitialTableState(), rules: { catalog: rules }, bossHour: Math.floor(Date.now() / 3600000) }
  let profile = normalizeProfile({ packs: 1, characterPacks: 1 })
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async value => { state = value },
    getProfile: async () => profile,
    setProfile: async (_, value) => { profile = value },
  } })
  const request = (action, packId) => engine.handleRequest({
    method: 'POST', query: new URLSearchParams({ [action]: '1' }),
    input: { ...starterDraft, profile: key, action: crypto.randomUUID(), packId },
  })
  const previousPacks = profile.packs
  assert.equal((await request('open', 'equipment')).status, 409)
  assert.equal(profile.packs, previousPacks)
  assert.equal((await request('character', 'cyberpunk')).status, 409)
  const opened = await request('character', 'usvavala')
  assert.equal(opened.status, 200)
  assert.equal(opened.body.characterLoot.name, 'Otava')
  assert.equal(opened.body.characterLoot.tier, 4)
})

test('a saved stat change reaches new raids while old recruitment snapshots keep their HP', async t => {
  const now = Math.floor(Date.now() / 3600000) * 3600000 + 1
  t.mock.method(Date, 'now', () => now)
  let state = makeInitialTableState(now)
  // Model a recruitment persisted before catalog rules were introduced.
  delete state.round.catalogRules
  const sumuHero = { id: 'usva-sumu', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
  const sumuDraft = { ...starterDraft, hero: sumuHero }
  let profile = normalizeProfile({ active: sumuHero.id, heroes: [{ hero: sumuHero, draft: sumuDraft, condition: { fallen: false, spent: 0, wounds: 0, generation: 1, ult: 0 } }] })
  const key = crypto.randomUUID()
  const engine = createWorkshopEngine({ allowPreviewBosses: true, storage: {
    getTable: async () => state,
    setTable: async value => { state = value },
    getProfile: async () => profile,
    setProfile: async (_, value) => { profile = value },
  } })
  const request = (action, input) => engine.handleRequest({
    method: 'POST', query: new URLSearchParams({ [action]: '1' }),
    input,
  })
  const baseHp = cardStats(sumuDraft).vitality
  const admin = await request('admin_rules', { catalog: { cards: { 'hero:Sumu:common': { stats: { vitality: 55 } } } } })
  assert.equal(admin.status, 200)
  const draft = { ...sumuDraft, player: 'Korttikoe', profile: key, generation: 1 }
  const joined = await request('join', draft)
  assert.equal(joined.status, 200)
  assert.equal(joined.body.round.slots[0].maxHp, baseHp)
  assert.deepEqual(joined.body.round.catalogRules.cards, {})
  const demo = await request('demoRaid', { ...draft, count: 1, bossId: 'iki-turso' })
  assert.equal(demo.status, 200)
  assert.equal(demo.body.round.slots[0].maxHp, baseHp + 55)
})

test('admin saves the Casino hall, dealer and render settings for every player', () => {
  const rules = updateGameRules(readGameRules(), { casino: {
    style: 'classic', dealer: 'vampire',
    render: { casino: { pixelSize: 3, outline: false, palette: 'retro32', 'bad key': 1, nested: { a: 1 } }, other: { pixelSize: 9 } },
  } })
  assert.equal(rules.revision, 1)
  assert.deepEqual(rules.casino, { style: 'classic', dealer: 'vampire', render: { casino: { pixelSize: 3, outline: false, palette: 'retro32' } } })
  assert.deepEqual(readGameRules(rules).casino, rules.casino)
  assert.deepEqual(readGameRules().casino, { style: 'splat', dealer: 'goth', render: {} })
  assert.throws(() => updateGameRules(rules, { casino: 'splat' }), /Pelisalin/)
})

test('admin saves Onnenpotti slot odds and boosts without clobbering Casino render settings', () => {
  const base = updateGameRules(readGameRules(), { casino: { dealer: 'goth', render: { casino: { pixelSize: 2 } } } })
  const updated = updateGameRules(base, {
    casino: {
      slotOdds: { hero: 4, weapons: 5 },
      slotBoost: { bossWinMultiplier: 2, bossWinMinutes: 15, manualMultiplier: 4, manualEndsAt: 500000 },
    },
  })
  assert.equal(updated.casino.dealer, 'goth')
  assert.deepEqual(updated.casino.render, { casino: { pixelSize: 2 } })
  assert.equal(updated.casino.slotOdds.hero, 4)
  assert.equal(updated.casino.slotOdds.weapons, 5)
  assert.equal(updated.casino.slotBoost.bossWinMultiplier, 2)

  // Manual 4x beats bossWin 2x while active
  const manual = activeSlotMultiplier(updated.casino.slotBoost, 400000, 390000)
  assert.equal(manual.multiplier, 4)
  assert.equal(manual.reason, 'manual')

  // After manual expires, bossWin 2x takes over for 15 minutes
  const bossWin = activeSlotMultiplier(updated.casino.slotBoost, 600000, 500000)
  assert.equal(bossWin.multiplier, 2)
  assert.equal(bossWin.reason, 'boss_win')

  const boosted = effectiveSlotOdds({ hero: 2, weapons: 3, equipment: 4, gold: 4, bell: 6, lemon: 10, cherry: 14, grape: 20 }, 2)
  assert.ok(boosted.hero > 2)
  const spin = resolveSlotSpin(boosted.hero - 0.1, true, true, true, boosted)
  assert.equal(spin.prize, 'hero')

  const zeroHero = effectiveSlotOdds({ hero: 0, weapons: 2, equipment: 3, gold: 4, bell: 6, lemon: 10, cherry: 14, grape: 20 }, 1)
  const heldZero = resolveHeldSpin(0, ['hero', 'hero', 'cherry'], [true, true, false], () => 0.5, true, true, true, 1, zeroHero)
  assert.equal(heldZero.prize, 'loss')
  const heldBoosted = resolveHeldSpin(15, ['hero', 'hero', 'cherry'], [true, true, false], () => 0.5, true, true, true, 1, boosted)
  assert.equal(heldBoosted.prize, 'hero')
})

test('winning a boss raid announces the Onnenpotti boost window via onRaidNotice', async () => {
  const notices = []
  let table = {
    version: 6,
    run: 'boost-test',
    revision: 1,
    bossId: 'kitt',
    rules: updateGameRules(readGameRules(), { casino: { slotBoost: { bossWinMultiplier: 2, bossWinMinutes: 15 } } }),
    round: {
      id: 'round-win',
      phase: 'REVEAL_AND_BATTLE',
      bossId: 'kitt',
      bossName: 'K.I.T.T.',
      bossMaxHp: 100,
      bossHp: 0,
      winner: 'party',
      startedAt: 1000,
      phaseEndsAt: 2000,
      slots: [],
      timeline: [],
      chestDrops: [],
      combatReport: [],
    },
    pendingOutcomes: {},
    waitlist: [],
    repairShopProfiles: [],
  }
  const engine = createWorkshopEngine({
    onRaidNotice: (text) => notices.push(text),
    storage: {
      getTable: async () => table,
      setTable: async (next) => { table = next },
      getProfile: async () => null,
      setProfile: async () => {},
    },
  })
  await engine.reconcile(3000)
  assert.equal(table.lastRaidWinAt, 3000)
  assert.equal(notices.length, 1)
  assert.match(notices[0], /K\.I\.T\.T\./)
  assert.match(notices[0], /2×/)
  assert.match(notices[0], /15 min/)
  assert.match(notices[0], /#slots/)

  // Defeat also emits a chat notice with boss remaining HP
  const defeatNotices = []
  let defeatTable = {
    ...table,
    revision: 1,
    round: {
      ...table.round,
      id: 'round-loss',
      phase: 'REVEAL_AND_BATTLE',
      startedAt: 1000,
      phaseEndsAt: 2000,
      bossName: 'Lilith',
      bossMaxHp: 500,
      bossHp: 185,
      winner: 'boss',
      slots: [{ id: 's1' }, { id: 's2' }],
    },
  }
  const defeatEngine = createWorkshopEngine({
    onRaidNotice: (text) => defeatNotices.push(text),
    storage: {
      getTable: async () => defeatTable,
      setTable: async (next) => { defeatTable = next },
      getProfile: async () => null,
      setProfile: async () => {},
    },
  })
  await defeatEngine.reconcile(3000)
  assert.equal(defeatNotices.length, 1)
  assert.match(defeatNotices[0], /TAPPIO/)
  assert.match(defeatNotices[0], /Lilith/)
  assert.match(defeatNotices[0], /185\/500/)
})