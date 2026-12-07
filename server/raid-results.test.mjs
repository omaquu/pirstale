import test from 'node:test'
import assert from 'node:assert/strict'
import { creditedDamage, contribution, lootFlightStart, podiumStartsAt, rankRaidCards } from '../src/cards/raidResults.mjs'
import { fallTiming } from '../src/overlay/ikiTurso/cinematic.js'
import { createWorkshopEngine, makeInitialTableState } from './workshop-core.mjs'

const row = { slotId: 's1', directDamage: 40, buffDamageGiven: 5, healingDone: 10, shieldBlocked: 2 }

test('rank real slot identities by credited damage, then original seating, independent of total support', () => {
  const healer = { ...row, slotId: 's3', directDamage: 1, healingDone: 900 }
  const tied = { ...row, slotId: 's2', directDamage: 45, buffDamageGiven: 0 }
  const entries = [healer, row, tied]
  const slots = ['s2', 's3', 's1'].map(id => ({ id }))
  assert.deepEqual(rankRaidCards(entries, slots).map(e => e.slotId), ['s2', 's1', 's3'])
  assert.deepEqual(entries.map(e => e.slotId), ['s3', 's1', 's2'])
  assert.equal(creditedDamage(row), 45)
  assert.equal(contribution(row), 57)
})

test('win waits for the authored chest and every pack recipient, including a late reward phase', () => {
  const round = { phase: 'REWARD', winner: 'party', bossId: 'kalma', startedAt: 5000,
    defeatedAt: 1000, chestDrops: [{ landAtMs: 5300 }, { landAtMs: 1600 }], combatReport: [row] }
  const chest = 1000 + fallTiming.treasure * 1000
  assert.equal(lootFlightStart(5000, 1000, true), chest)
  assert.equal(podiumStartsAt(round), chest + 5300 + 2200)
  assert.equal(podiumStartsAt({ ...round, startedAt: 14000 }), 14000 + 5300 + 2200)
  assert.equal(podiumStartsAt({ ...round, bossId: 'iki-turso', chestDrops: [] }), 1000 + fallTiming.duration * 1000 + 2200)
  assert.equal(podiumStartsAt({ ...round, defeatedAt: undefined }), 5000 + fallTiming.treasure * 1000 + 5300 + 2200)
})

test('defeat has no chest dependency and cycling to a fresh round immediately hides standings', () => {
  const round = { phase: 'REWARD', winner: 'boss', startedAt: 2000, combatReport: [row] }
  assert.equal(podiumStartsAt(round), 4200)
  assert.equal(podiumStartsAt({ ...round, phase: 'REVEAL_AND_BATTLE' }), Infinity)
  assert.equal(podiumStartsAt({ ...round, phase: 'IDLE' }), Infinity)
  assert.equal(podiumStartsAt({ ...round, combatReport: [] }), Infinity)
})

test('a live settlement and the admin chest preview each keep their standings for two full minutes', async t => {
  const start = Date.UTC(2026, 11, 7, 17, 15)
  t.mock.method(Date, 'now', () => start)
  for (const query of ['admin=1', 'demoRaid=1']) {
    let state = makeInitialTableState(start)
    const engine = createWorkshopEngine({ storage: {
      getTable: async () => state,
      setTable: async next => { state = next },
    } })
    await engine.handleRequest({ method: 'POST', query: new URLSearchParams(query),
      input: { action: 'trigger_chest', bossId: 'iki-turso', count: 12 } })
    if (state.round.phase === 'REVEAL_AND_BATTLE') await engine.reconcile(state.round.phaseEndsAt)
    const round = state.round
    assert.equal(round.phaseEndsAt - podiumStartsAt(round), 120000)
    assert.equal((await engine.reconcile(round.phaseEndsAt - 1)).round.phase, 'REWARD')
    assert.equal((await engine.reconcile(round.phaseEndsAt)).round.phase, 'IDLE')
  }
})
