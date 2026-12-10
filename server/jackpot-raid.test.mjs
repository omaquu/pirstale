import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft, weaponCards, collection } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { jackpotChances, jackpotTiming, resolveJackpotSpin } from '../src/cards/jackpotRaid.mjs'
import { isOfficialRaidBoss, isRaidBoss } from '../src/cards/raidBosses.mjs'
import { lootFlightStart, podiumStartsAt, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { rollRaidWeather } from '../src/cards/raidWeather.mjs'
import { bossHourMs, createWorkshopEngine, makeInitialTableState, resolveBattle, resolveJackpotRound } from './workshop-core.mjs'

const profileKey = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const makeGroup = (count, hp = 120) => Array.from({ length: count }, (_, index) => ({
  id: 'jackpot-slot-' + index,
  profile: profileKey(index + 1),
  condition: { ...freshCondition, spent: 2 },
  maxHp: hp,
  startHp: hp,
  startUlt: 10,
  draft: { ...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade' },
}))

const round = (count, jackpotForce) => ({
  id: 'jackpot-round', bossId: 'jackpot', bossName: 'Onnenpotti', bossMaxHp: 500, bossHp: 500,
  slots: makeGroup(count), ...(jackpotForce ? { jackpotForce } : {}),
})

test('Onnenpotti is a preview raid until the owner approves it', () => {
  assert.equal(isRaidBoss('jackpot'), true)
  assert.equal(isOfficialRaidBoss('jackpot'), false)
  assert.equal(rollRaidWeather(() => 0, 'jackpot'), 'clear')
})

test('spin odds cover every roll once and can lose', () => {
  const counts = { hero: 0, gear: 0, gold: 0, loss: 0 }
  for (let roll = 0; roll < 100; roll++) {
    const spin = resolveJackpotSpin(roll)
    counts[spin.prize]++
    if (spin.prize === 'loss') assert.ok(new Set(spin.symbols).size > 1, 'a losing spin must not show three of a kind')
    else assert.equal(new Set(spin.symbols).size, 1)
  }
  assert.deepEqual(counts, { hero: jackpotChances.hero, gear: jackpotChances.gear, gold: jackpotChances.gold, loss: jackpotChances.loss })
  assert.ok(jackpotChances.loss > 0)
  assert.equal(resolveJackpotSpin(0, false).prize, 'gear', 'disabled hero packs fall through to the next tier')
})

for (const count of [1, 5, 12]) {
  test(`every one of ${count} heroes strikes once before the single spin`, () => {
    const result = resolveBattle(round(count, 'gold'))
    const attacks = result.timeline.filter(ev => ev.kind === 'attack')
    assert.equal(attacks.length, count)
    assert.deepEqual(attacks.map(ev => ev.slotId), makeGroup(count).map(slot => slot.id))
    const spins = result.timeline.filter(ev => ev.kind === 'jackpot_spin')
    assert.equal(spins.length, 1)
    assert.ok(spins[0].atMs > attacks.at(-1).atMs)
    const done = result.timeline.find(ev => ev.kind === 'boss_down')
    assert.equal(done.atMs, spins[0].atMs + jackpotTiming.resultAfterSpinMs)
    assert.equal(result.combatReport.length, count)
    for (const outcome of Object.values(result.outcomes)) {
      assert.equal(outcome.hp, 120, 'the machine never hurts heroes')
      assert.ok(outcome.goldWon > 0)
    }
  })
}

test('jackpot gives every participant a hero pack that flies from the machine', () => {
  const result = resolveJackpotRound(round(5, 'hero'))
  assert.equal(result.winner, 'party')
  assert.equal(result.chestDrops.length, 5)
  assert.ok(result.chestDrops.every(drop => drop.kind === 'hero' && drop.packId))
  for (const outcome of Object.values(result.outcomes)) {
    assert.equal(outcome.heroPackIds.length, 1)
    assert.equal(outcome.goldWon, 0)
  }
})

test('second tier gives each participant one weapon card and one equipment card', () => {
  const result = resolveJackpotRound(round(3, 'gear'))
  const weaponIds = new Set(weaponCards.map(card => card.id))
  const equipmentIds = new Set(collection.map(card => card.id))
  for (const outcome of Object.values(result.outcomes)) {
    assert.equal(outcome.gearWon.length, 2)
    assert.ok(weaponIds.has(outcome.gearWon[0]))
    assert.ok(equipmentIds.has(outcome.gearWon[1]))
  }
  assert.equal(result.chestDrops.length, 6)
})

test('a losing spin pays nothing and plays the sad ending', () => {
  const result = resolveJackpotRound(round(4, 'loss'))
  assert.equal(result.winner, 'boss')
  assert.equal(result.chestDrops.length, 0)
  assert.ok(result.timeline.some(ev => ev.kind === 'jackpot_miss'))
  assert.ok(!result.timeline.some(ev => ev.kind === 'boss_down'))
  assert.ok(Object.values(result.outcomes).every(outcome => outcome.goldWon === 0 && outcome.heroPackIds.length === 0))
})

test('coins fly from the machine after the payout and before the podium', () => {
  const result = resolveJackpotRound(round(3, 'gold'))
  const reward = { bossId: 'jackpot', phase: 'REWARD', winner: 'party', startedAt: 20000, defeatedAt: 19000,
    chestDrops: result.chestDrops, combatReport: result.combatReport }
  assert.equal(spiderGoldFlights(reward).length, 3)
  assert.equal(lootFlightStart(0, 19000, true, 'jackpot'), 19000 + jackpotTiming.lootOpenMs)
  assert.ok(podiumStartsAt(reward) > 20000)
})

test('settlement pays prizes on the server and spends no durability', async () => {
  const now = Date.UTC(2026, 11, 10, 12, 30)
  let table = makeInitialTableState(now)
  const profiles = new Map()
  const engine = createWorkshopEngine({
    allowPreviewBosses: true,
    storage: {
      getTable: async () => table,
      setTable: async (next) => { table = structuredClone(next) },
      getProfile: async (key) => profiles.get(key),
      setProfile: async (key, value) => { profiles.set(key, structuredClone(value)) },
    },
  })
  const slots = makeGroup(2).map(slot => ({ ...slot, draft: { ...slot.draft, hero: { ...starterHero } } }))
  table = {
    ...table, bossHour: Math.floor(now / bossHourMs), bossId: 'jackpot',
    round: { ...round(2, 'gear'), slots, phase: 'PLAY_CARD', scheduled: false, startedAt: now - 7000, phaseEndsAt: now - 1,
      timeline: [], chestDrops: [], combatReport: [], winner: null },
  }
  await engine.reconcile(now)
  assert.equal(table.round.phase, 'REVEAL_AND_BATTLE')
  await engine.reconcile(table.round.phaseEndsAt + 1)
  assert.equal(table.round.phase, 'REWARD')
  for (const slot of slots) {
    const profile = profiles.get(slot.profile)
    const gear = Object.entries(profile.gearStock ?? {}).filter(([, n]) => n > 0)
    assert.equal(gear.reduce((sum, [, n]) => sum + n, 0), 2)
    const hero = profile.heroes.find(row => row.hero.id === 'starter')
    assert.equal(hero.condition.spent ?? 0, 0, 'surprise raid must not wear the card')
  }
})

test('admin surprise chance inserts Onnenpotti before the rotation boss, which arrives the hour after', async (t) => {
  const { normalizeBossRules, validateBossRules, nextScheduledBoss } = await import('../src/cards/raidBosses.mjs')
  assert.equal(normalizeBossRules(undefined).surpriseChance, 0, 'surprise raids stay off until the admin enables them')
  assert.throws(() => validateBossRules({ rotation: ['kitt'], surpriseChance: 1.5 }), /Onnenpotti/)
  const rules = validateBossRules({ rotation: ['kitt', 'spider'], surpriseChance: 0.25 })
  assert.equal(rules.surpriseChance, 0.25)
  assert.equal(rules.seasons.find(s => s.id === rules.activeSeason).surpriseChance, 0.25)

  const start = Date.UTC(2026, 11, 10, 12)
  let state = { ...makeInitialTableState(start + 600001), rules: { bosses: { rotation: ['kitt', 'spider'], surpriseChance: 1 } } }
  state = { ...state, bossId: 'kitt', scheduledBossId: 'kitt', round: { ...state.round, bossId: 'kitt', phase: 'IDLE' } }
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async (value) => { state = structuredClone(value) },
    getProfile: async () => undefined,
    setProfile: async () => {},
  } })
  t.mock.method(Math, 'random', () => 0.5)
  const surprise = await engine.reconcile(start + bossHourMs)
  assert.equal(surprise.round.bossId, 'jackpot')
  assert.equal(surprise.round.phase, 'PLAY_CARD')
  assert.equal(surprise.round.weather, 'clear')
  assert.equal(surprise.scheduledBossId, 'kitt', 'the rotation position does not advance')
  assert.equal(nextScheduledBoss(state.rules.bosses, surprise.scheduledBossId), 'spider')

  // The surprise survives a reload on a live (non-preview) engine and the next hour returns to the rotation.
  state = { ...state, rules: { bosses: { rotation: ['kitt', 'spider'], surpriseChance: 0 } },
    round: { ...state.round, phase: 'IDLE' }, bossHour: Math.floor((start + bossHourMs) / bossHourMs) }
  assert.equal((await engine.reconcile(start + bossHourMs + 1000)).bossId, 'jackpot')
  const after = await engine.reconcile(start + 2 * bossHourMs)
  assert.equal(after.round.bossId, 'spider')
})

test('admin can open Onnenpotti right away on the live table', async () => {
  let state = makeInitialTableState(Date.UTC(2026, 11, 10, 12, 30))
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async (value) => { state = structuredClone(value) },
    getProfile: async () => undefined,
    setProfile: async () => {},
  } })
  const opened = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('admin=1'), input: { action: 'open_raid', bossId: 'jackpot' } })
  assert.equal(opened.status, 200)
  assert.equal(opened.body.round.bossId, 'jackpot')
  assert.equal(opened.body.round.phase, 'PLAY_CARD')
})
