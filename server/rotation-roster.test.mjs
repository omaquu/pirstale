import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { minotaurCombat } from '../src/cards/minotaurCombat.mjs'
import { createDefaultSeasons, rotationBossForHour, validateBossRules } from '../src/cards/raidBosses.mjs'
import { bossHourMs, createWorkshopEngine, makeInitialTableState, resolveBattle, resolveJackpotRound } from './workshop-core.mjs'

const start = Date.UTC(2026, 11, 11, 14)
const roster = ['minotaur', 'kalma', 'mimic', 'jackpot']
const slots = Array.from({ length: 12 }, (_, i) => ({
  id: `seat-${i}`, condition: freshCondition, maxHp: 1200, startHp: 1200, startUlt: 0,
  draft: { ...starterDraft, player: `Pelaaja ${i + 1}`, weapon: 'blade' },
}))

test('live admin can launch each added encounter and queue Onnenpotti without changing the open raid', async t => {
  t.mock.method(Date, 'now', () => start)
  let state = makeInitialTableState(start)
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async next => { state = structuredClone(next) },
  } })
  const req = (query, input) => engine.handleRequest({ method: 'POST', query: new URLSearchParams(query), input })
  for (const bossId of roster) {
    const opened = await req('admin', { action: 'open_raid', bossId })
    assert.equal(opened.status, 200)
    assert.equal(opened.body.round.bossId, bossId)
  }
  await req('admin', { action: 'open_raid', bossId: 'minotaur' })
  const queued = await req('boss', { bossId: 'jackpot', queueNext: true })
  assert.equal(queued.body.round.bossId, 'minotaur')
  assert.equal(queued.body.nextBoss.bossId, 'jackpot')
  const scheduled = await engine.reconcile(start + bossHourMs)
  assert.equal(scheduled.round.bossId, 'jackpot')
  assert.equal(scheduled.scheduledBossId, 'jackpot')
})

test('season rotation and Onnenpotti odds are saved, validated and copied into the hourly raid', async t => {
  t.mock.method(Date, 'now', () => start + 601000)
  const jackpotOdds = { hero: 0, gear: 0, gold: 0, coinRain: 100 }
  const seasons = createDefaultSeasons()
  seasons[0] = { ...seasons[0], rotation: roster, jackpotOdds }
  seasons[1].jackpotOdds = { hero: 10, gear: 12, gold: 35, coinRain: 4 }
  assert.throws(() => validateBossRules({ rotation: roster, jackpotOdds: { ...jackpotOdds, hero: 1 } }), /Onnenpotin/)
  assert.deepEqual(validateBossRules({ seasons }).rotation, roster)
  let state = makeInitialTableState(Date.now())
  state.scheduledBossId = 'mimic'
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async next => { state = structuredClone(next) },
  } })
  const result = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('admin_rules'), input: { bosses: { seasons } } })
  assert.equal(result.status, 200)
  assert.equal(result.body.rules.bosses.seasons[1].jackpotOdds.hero, 10)
  const started = await engine.reconcile(start + bossHourMs)
  assert.equal(started.round.bossId, 'jackpot')
  assert.deepEqual(started.round.jackpotOdds, { ...jackpotOdds, loss: 0 })
  const spins = resolveJackpotRound({ ...started.round, slots }, () => .6).timeline.filter(event => event.kind === 'jackpot_spin')
  assert.equal(spins.length, 12)
  assert.ok(spins.every(event => event.jackpotPrize === 'coinRain'))
})

test('each Minotaurus hit uses the published move timing against the chosen player', async t => {
  t.mock.method(Math, 'random', () => .71)
  const { timeline } = resolveBattle({ bossId: 'minotaur', bossName: 'Minotaurus', bossMaxHp: 10000, slots }, () => 1)
  const moves = timeline.filter(event => event.kind === 'minotaur_move')
  assert.deepEqual(moves.slice(0, 2).map(event => event.minotaurMove), ['gore', 'strike'])
  for (const move of moves) {
    const hit = timeline.find(event => event.kind === 'minotaur_hit' && event.atMs === move.atMs + minotaurCombat[move.minotaurMove].impactMs)
    assert.equal(hit?.targetId, move.targetId)
    assert.equal(hit?.minotaurMove, move.minotaurMove)
  }
})

test('weighted rotation announces the selected boss and carries it over a surprise raid', async t => {
  t.mock.method(Math, 'random', () => 0)
  const rules = { rotation: ['mimic', 'kalma', 'minotaur'], rotationMode: 'weighted', rotationWeights: { mimic: 0, kalma: 2, minotaur: 6 }, surpriseChance: 1 }
  assert.throws(() => validateBossRules({ ...rules, rotationWeights: { mimic: 0, kalma: 0, minotaur: 0 } }))
  const draws = Array.from({ length: 2000 }, (_, hour) => rotationBossForHour(rules, null, 'test-run', hour))
  assert.ok(draws.every(boss => boss === 'kalma' || boss === 'minotaur'))
  assert.ok(draws.filter(boss => boss === 'minotaur').length > 1350 && draws.filter(boss => boss === 'minotaur').length < 1650)
  let state = { ...makeInitialTableState(start + 601000), rules: { bosses: validateBossRules(rules) } }
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async next => { state = structuredClone(next) },
  } })
  const expected = rotationBossForHour(rules, null, state.run, Math.floor(start / bossHourMs) + 1)
  const surprise = await engine.reconcile(start + bossHourMs)
  assert.equal(surprise.round.bossId, 'jackpot')
  assert.equal(surprise.heldBossId, expected)
  const regular = await engine.reconcile(start + 2 * bossHourMs)
  assert.equal(regular.round.bossId, expected)
})

test('Onnenpotti pays the configured card quantities and snapshots the rarity boost', async t => {
  t.mock.method(Date, 'now', () => start + 601000)
  const jackpotRewards = { rarityBonus: 75, heroPacks: 3, weapons: 2, equipment: 4 }
  const rules = { rotation: ['jackpot'], jackpotRewards, jackpotOdds: { hero: 0, gear: 100, gold: 0, coinRain: 0 } }
  let state = { ...makeInitialTableState(Date.now()), rules: { bosses: validateBossRules(rules) } }
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async next => { state = structuredClone(next) },
  } })
  const opened = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('admin'), input: { action: 'open_raid', bossId: 'jackpot' } })
  assert.deepEqual(opened.body.round.jackpotRewards, jackpotRewards)
  const result = resolveJackpotRound({ ...opened.body.round, slots: slots.slice(0, 1) }, () => .5)
  assert.equal(result.outcomes[slots[0].id].gearWon.length, 6)
  assert.equal(result.chestDrops.filter(drop => drop.packId === 'weapons').length, 2)
  const hero = resolveJackpotRound({ ...opened.body.round, slots: slots.slice(0, 1), jackpotForce: 'hero' }, () => .5)
  assert.equal(hero.outcomes[slots[0].id].heroPacksWon, 3)
})
