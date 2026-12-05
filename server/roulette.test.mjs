import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEconomyLedger } from './economy-ledger.mjs'
import { createWorkshopEngine, makeInitialTableState, normalizeProfile } from './workshop-core.mjs'
import {
  parseRouletteWagers, rouletteColor, rouletteGroups, rouletteReturn, rouletteSpot, rouletteSpotAt, rouletteWheelOrder,
} from '../src/player/roulette.mjs'

test('European roulette bets pay on exactly their published pockets', () => {
  assert.deepEqual([...rouletteWheelOrder].sort((a, b) => a - b), Array.from({ length: 37 }, (_, number) => number))
  assert.equal(rouletteColor(0), 'green')
  assert.equal(rouletteColor(32), 'red')
  assert.equal(rouletteColor(15), 'black')
  const examples = [
    ['straight:0', 35, [0]],
    ['straight:17', 35, [17]],
    ['split:0,3', 17, [0, 3]],
    ['split:8,11', 17, [8, 11]],
    ['street:0,1,2', 11, [0, 1, 2]],
    ['street:16,17,18', 11, [16, 17, 18]],
    ['corner:0,1,2,3', 8, [0, 1, 2, 3]],
    ['corner:1,2,4,5', 8, [1, 2, 4, 5]],
    ['line:1,2,3,4,5,6', 5, [1, 2, 3, 4, 5, 6]],
    ['column:3', 2, [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36]],
    ['dozen:2', 2, [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]],
    ['even', 1, [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36]],
  ]
  for (const [id, payout, pockets] of examples) {
    const area = rouletteSpot(id)
    assert.equal(area.payout, payout)
    assert.deepEqual(area.pockets, pockets)
  }
  for (const area of rouletteGroups.flatMap(group => group.spots)) {
    assert.equal(rouletteSpotAt(area.x + area.width / 2, area.y + area.height / 2)?.id, area.id)
    const round = parseRouletteWagers([{ id: area.id, units: 1 }])
    assert.equal(rouletteWheelOrder.reduce((sum, pocket) => sum + rouletteReturn(round, pocket), 0), 3600)
  }
})

test('a roulette round atomically charges stacked wagers once and rejects invalid or unaffordable wagers', async () => {
  const profile = crypto.randomUUID()
  let ledger = new Map([[profile, normalizeProfile({ gold: 3 })]])
  let table = makeInitialTableState()
  const engine = createWorkshopEngine({ storage: {
    ...createEconomyLedger(() => ledger, next => { ledger = next }),
    getTable: async () => table,
    setTable: async next => { table = next },
    getProfile: async id => ledger.get(id),
    setProfile: async (id, value) => ledger.set(id, value),
  } })
  const act = (wagers, action = crypto.randomUUID()) => engine.handleRequest({
    method: 'POST', query: new URLSearchParams('economy=1'), input: { profile, action, kind: 'roulette', wagers },
  })
  assert.equal((await act([{ id: 'split:1,36', units: 1 }])).status, 400)
  assert.equal((await act([{ id: 'red', units: 1.5 }])).status, 400)
  assert.equal((await act([{ id: 'black', units: 1 }, { id: 'black', units: 1 }])).status, 400)
  assert.equal((await act([{ id: 'straight:17', units: 4 }])).status, 409)
  assert.equal(ledger.get(profile).gold, 3)
  const action = crypto.randomUUID()
  const wagers = [{ id: 'straight:17', units: 2 }, { id: 'black', units: 1 }]
  const [first, retried] = await Promise.all([act(wagers, action), act(wagers, action)])
  assert.equal(first.status, 200)
  assert.deepEqual(first.body.economyResult, retried.body.economyResult)
  const { number, goldWon, wager } = first.body.economyResult
  assert.equal(wager, 3)
  assert.equal(goldWon, (number === 17 ? 72 : 0) + (rouletteColor(number) === 'black' ? 2 : 0))
  assert.equal(ledger.get(profile).gold, goldWon)
})
