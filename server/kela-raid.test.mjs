import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isOfficialRaidBoss, isRaidBoss, liveRaidBossId, normalizeBossRules } from '../src/cards/raidBosses.mjs'
import { createWorkshopEngine, resolveBattle } from './workshop-core.mjs'
import { kelaCombat, kelaRotation, kelaChestOpenMs } from '../src/cards/kelaCombat.mjs'
import { lootFlightStart, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { starterDraft, freshCondition } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'

function preview(allowPreviewBosses = true) {
  let table
  return createWorkshopEngine({ allowPreviewBosses, storage: {
    getTable: async () => table,
    setTable: async next => { table = structuredClone(next) },
    getProfile: async () => undefined,
    setProfile: async () => assert.fail('preview must not save a player profile'),
  } })
}

async function demo(count, options = {}, engine = preview()) {
  const response = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('demoRaid=1'),
    input: { bossId: 'kela', count, weather: 'clear', ...options } })
  assert.equal(response.status, 200)
  return response.body.round
}

test('KELA is available only in the practice engine', async () => {
  assert.equal(isRaidBoss('kela'), true)
  assert.equal(isOfficialRaidBoss('kela'), false)
  assert.notEqual(liveRaidBossId('kela'), 'kela')
  assert.ok(!normalizeBossRules({ rotation: ['kela'] }).rotation.includes('kela'))
  assert.notEqual((await demo(1, {}, preview(false))).bossId, 'kela')
  assert.equal((await demo(1)).bossName, 'KELA')
})

for (const count of [1, 5, 12]) {
  test(`KELA: ${count} players, exactly one synchronized hit per announced target`, async t => {
    t.mock.method(Math, 'random', () => 0.4)
    const round = await demo(count)
    assert.equal(round.slots.length, count)
    const { timeline } = round
    assert.ok(timeline.every((event, i) => !i || event.atMs >= timeline[i - 1].atMs))
    const attacks = timeline.filter(e => e.kind === 'kela_move')
    assert.ok(attacks.length)
    for (const [i, event] of attacks.entries()) {
      assert.equal(event.kelaMove, kelaRotation[i % kelaRotation.length])
      const spec = kelaCombat[event.kelaMove]
      const hits = timeline.filter(e => e.kind === 'kela_hit' && e.atMs === event.atMs + spec.impactMs)
      assert.deepEqual(hits.map(h => h.targetId), event.kelaTargets)
      assert.equal(new Set(event.kelaTargets).size, event.kelaTargets.length)
      assert.ok(hits.every(h => h.kelaMove === event.kelaMove && h.slotHp >= 0))
      if (event.kelaMove !== 'hakemusrumba') assert.equal(hits.length, 1)
    }
  })
}

const player = id => ({ id, maxHp: 900, startHp: 900, startUlt: 0, condition: freshCondition,
  draft: { ...starterDraft, hero: starterHero, player: id, weapon: 'blade' } })

test('Application debuff cuts the next turn only; Karenssi is telegraphed and deals a heavy hit', t => {
  t.mock.method(Math, 'random', () => 0.6)
  const { timeline } = resolveBattle({ bossId: 'kela', bossName: 'KELA', bossMaxHp: 12000,
    slots: [player('A'), player('B')] }, () => 1)
  const moves = timeline.filter(e => e.kind === 'kela_move')
  assert.deepEqual(moves.slice(0, 3).map(e => e.kelaMove), kelaRotation)
  assert.deepEqual(moves[1].kelaTargets, ['A', 'B'])
  const strikes = timeline.filter(e => e.kind === 'attack' && e.slotId === 'A')
  assert.ok(!strikes[0].paperwork && strikes[1].paperwork && !strikes[2].paperwork)
  assert.equal(strikes[1].damage, Math.round(strikes[0].damage * 0.7))
  const hits = timeline.filter(e => e.kind === 'kela_hit')
  const slam = hits.find(e => e.kelaMove === 'karenssi')
  assert.ok(slam.atMs - moves[2].atMs >= 2500)
  assert.equal(slam.targetId, moves[2].targetId)
  assert.ok(slam.damage > 2 * hits[0].damage)
})

test('KELA practice win opens the chest before the reward flights, loss gives no drops', async t => {
  t.mock.method(Math, 'random', () => 0.3)
  const win = await demo(5, { outcome: 'victory', weather: 'rain' })
  assert.equal(win.weather, 'rain')
  assert.equal(win.winner, 'party')
  assert.equal(win.bossHp, 0)
  assert.equal(win.defeatedAt, win.startedAt + win.timeline.find(e => e.kind === 'boss_down').atMs)
  assert.ok(win.chestDrops.length > 0)
  assert.ok(spiderGoldFlights({ ...win, phase: 'REWARD' }).length > 0)
  assert.equal(lootFlightStart(win.phaseEndsAt, win.defeatedAt, true, 'kela'), win.defeatedAt + kelaChestOpenMs)
  const loss = await demo(5, { outcome: 'defeat' })
  assert.equal(loss.winner, 'boss')
  assert.ok(loss.bossHp > 0 && loss.timeline.some(e => e.kind === 'card_down'))
  assert.equal(loss.chestDrops.length, 0)
  assert.equal(spiderGoldFlights({ ...loss, phase: 'REWARD' }).length, 0)
})

test('Move rehearsals use the actual combat resolver without rolls for turn order or loot', async () => {
  for (const kelaRehearsal of kelaRotation) {
    const round = await demo(5, { kelaRehearsal })
    const [move, ...events] = round.timeline
    assert.equal(move.kelaMove, kelaRehearsal)
    assert.equal(move.atMs, 0)
    assert.equal(round.winner, null)
    assert.deepEqual(round.chestDrops, [])
    assert.deepEqual(events.filter(e => e.kind === 'kela_hit').map(e => e.targetId), move.kelaTargets)
  }
})

test('Dodging the paperwork prevents both the health loss and the next-turn penalty', async t => {
  t.mock.method(Math, 'random', () => 0.1)
  const { timeline } = await demo(5, { kelaRehearsal: 'hakemusrumba' })
  const hits = timeline.filter(e => e.kind === 'kela_hit')
  assert.ok(hits.some(e => e.dodged))
  assert.ok(hits.some(e => e.guarded && e.paperwork))
  for (const hit of hits.filter(e => e.dodged)) {
    assert.equal(hit.damage, 0)
    assert.equal(hit.paperwork, false)
  }
})

test('The live guard rejects KELA even for an explicit next-boss request', async () => {
  const response = await preview(false).handleRequest({ method: 'POST', query: new URLSearchParams('boss=1'),
    input: { bossId: 'kela' } })
  assert.equal(response.status, 400)
})

test('Boss raids fight past 5 rounds until either the boss or every hero falls', t => {
  t.mock.method(Math, 'random', () => 0.4)
  const makeSlot = id => ({
    id, profile: id, bot: true, draft: { ...starterDraft, hero: starterHero },
    condition: freshCondition, maxHp: 400, startHp: 400, startUlt: 0,
  })
  const result = resolveBattle({
    bossId: 'kela', bossName: 'KELA', bossMaxHp: 220, weather: 'clear',
    bossBalance: { damageMultiplier: 0.2, durabilityMultiplier: 1, hpMultiplier: 1 },
    slots: [makeSlot('A'), makeSlot('B')],
  }, () => 5)
  const heroTurns = result.timeline.filter(e => e.kind === 'attack' && e.slotId === 'A').length
  assert.ok(heroTurns > 5, `expected fight to continue past 5 rounds, got ${heroTurns}`)
  assert.equal(result.winner, 'party')
  assert.equal(result.bossHp, 0)
})
