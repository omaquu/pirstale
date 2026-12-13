import test from 'node:test'
import assert from 'node:assert/strict'
import { creditedDamage, contribution, lootFlightStart, podiumStartsAt, rankRaidCards, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { chestRiseEnd, fallTiming, seaChestLid } from '../src/overlay/ikiTurso/cinematic.js'
import { spiderArrival, spiderDefeat } from '../src/cards/varjolukkiCinematic.mjs'
import { partyAuras } from '../src/cards/partyAuras.mjs'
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
  assert.equal(podiumStartsAt(round), 1000 + fallTiming.chestOpen * 1000 + 5300 + 2200)
  assert.equal(podiumStartsAt({ ...round, startedAt: 14000 }), 14000 + 5300 + 2200)
  const myrskymeriOpen = 1000 + fallTiming.chestOpen * 1000
  assert.equal(lootFlightStart(5000, 1000, true, 'iki-turso'), myrskymeriOpen)
  assert.equal(podiumStartsAt({ ...round, bossId: 'iki-turso' }), myrskymeriOpen + 5300 + 2200)
  assert.equal(podiumStartsAt({ ...round, bossId: 'iki-turso', chestDrops: [] }), 1000 + fallTiming.duration * 1000 + 2200)
  assert.equal(podiumStartsAt({ ...round, defeatedAt: undefined }), 5000 + fallTiming.chestOpen * 1000 + 5300 + 2200)
})

test('articulated sea chest fully opens before gold and pack flights', async () => {
  assert.equal(seaChestLid(chestRiseEnd), 0)
  assert.ok(seaChestLid(6.7) > 0 && seaChestLid(6.7) < 1.72)
  assert.equal(seaChestLid(fallTiming.chestOpen), 1.72)
  for (const bossId of ['iki-turso', 'wow-player', 'muumipappa']) {
    let state = makeInitialTableState(Date.now())
    const engine = createWorkshopEngine({storage:{ getTable:async()=>state,setTable:async next=>{state=next} }})
    await engine.handleRequest({method:'POST',query:new URLSearchParams('admin=1'),input:{action:'trigger_chest',bossId,count:12}})
    const round = state.round
    assert.equal(round.bossId, bossId)
    const coins = spiderGoldFlights(round)
    assert.equal(coins.length,12)
    const opened = {'iki-turso':7200, 'wow-player':4000, muumipappa:3650}[bossId]
    const start = lootFlightStart(0,0,true,bossId)
    assert.ok([...coins,...round.chestDrops].every(drop=>start+drop.launchAtMs>opened))
  }
})

test('defeat has no chest dependency and cycling to a fresh round immediately hides standings', () => {
  const round = { phase: 'REWARD', winner: 'boss', startedAt: 2000, combatReport: [row] }
  assert.equal(podiumStartsAt(round), 4200)
  assert.equal(podiumStartsAt({ ...round, phase: 'REVEAL_AND_BATTLE' }), Infinity)
  assert.equal(podiumStartsAt({ ...round, phase: 'IDLE' }), Infinity)
  assert.equal(podiumStartsAt({ ...round, combatReport: [] }), Infinity)
})

test('Varjolukki practice arrival runs before combat and loot waits for the falling chest', async t => {
  const start = Date.UTC(2026, 11, 7, 17, 15)
  t.mock.method(Date, 'now', () => start)
  let state = makeInitialTableState(start)
  const engine = createWorkshopEngine({ allowPreviewBosses: true, storage: {
    getTable: async () => state,
    setTable: async next => { state = next },
  } })
  const demo = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('demoRaid=1'), input: { count: 12, bossId: 'spider' },
  })
  const battleStart = start + spiderArrival.end * 1000
  assert.equal(demo.body.round.slots.length, 12)
  assert.equal(demo.body.round.phaseEndsAt, battleStart)
  assert.equal((await engine.reconcile(battleStart - 1)).round.phase, 'PLAY_CARD')
  const battle = (await engine.reconcile(battleStart)).round
  assert.equal(battle.phase, 'REVEAL_AND_BATTLE')
  assert.equal(battle.bossId, 'spider')

  const reward = { phase: 'REWARD', winner: 'party', bossId: 'spider', startedAt: 2400,
    defeatedAt: 1000, chestDrops: [{ landAtMs: 5300 }], combatReport: [row] }
  const opened = reward.defeatedAt + spiderDefeat.chestOpen * 1000
  assert.equal(lootFlightStart(reward.startedAt, reward.defeatedAt, false, 'spider'), opened)
  assert.equal(podiumStartsAt(reward), opened + 5300 + 2200)
  const coinsOnly = { ...reward, chestDrops: [], combatReport: [{ ...row, goldWon: .15 }, { ...row, slotId: 's2', goldWon: 0 }] }
  const [coin] = spiderGoldFlights(coinsOnly)
  assert.deepEqual(spiderGoldFlights(coinsOnly).map(coin => coin.slotId), [row.slotId])
  assert.equal(podiumStartsAt(coinsOnly), opened + coin.landAtMs + 2200)
  assert.deepEqual(spiderGoldFlights({ ...coinsOnly, winner: 'boss' }), [])

  const demoReward = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('admin=1'),
    input: { action: 'trigger_chest', count: 12, bossId: 'spider' },
  })
  const wonRound = demoReward.body.round
  assert.equal(spiderGoldFlights(wonRound).length, 12)
  assert.equal(wonRound.combatReport.reduce((total, entry) => total + Math.round(entry.goldWon * 100), 0),
    100 + partyAuras(wonRound.slots).lootQuantity)
  const idle = (await engine.reconcile(wonRound.phaseEndsAt)).round
  assert.equal(idle.phase, 'IDLE')
  assert.equal(idle.bossId, 'spider')
  assert.equal(idle.defeatedAt, wonRound.defeatedAt ?? wonRound.startedAt)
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
