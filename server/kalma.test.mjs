import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { createWorkshopEngine, resolveBattle } from './workshop-core.mjs'

function encounter(bossMaxHp, count, firstPlayerHp = 600) {
  const slots = Array.from({ length: count }, (_, index) => ({
    id: 'hero-' + index, condition: freshCondition, maxHp: 600, startHp: index === 0 ? firstPlayerHp : 600,
    startUlt: 0, draft: { ...starterDraft, hero: starterHero, weapon: 'blade' },
  }))
  return resolveBattle({ bossId: 'kalma', bossName: 'Kalma', bossMaxHp, slots }, () => 1).timeline
}

test('guard absorbs damage across turns until depleted, with overflow reaching Kalma', () => {
  const events = encounter(802, 6)
  const summon = events.findIndex(ev => ev.kalmaMove === 'shield')
  assert.equal(events[summon].kalmaShieldHp, 268)
  let guard = 268
  let bossHp = events[summon].bossHp
  let guardSurvivedAnotherMove = false
  let damagedAfterBreak = false
  for (const ev of events.slice(summon + 1)) {
    if (ev.kind === 'kalma_move' && guard > 0) guardSurvivedAnotherMove = true
    if (ev.kind === 'kalma_block') {
      guard -= ev.damage
      assert.equal(ev.kalmaShieldHp, guard)
      assert.equal(ev.bossHp, bossHp)
    }
    if (ev.kind === 'attack' || ev.kind === 'ultimate') {
      if (guard > 0) assert.equal(ev.damage, 0)
      if (guard === 0 && ev.damage > 0) damagedAfterBreak = true
      bossHp -= ev.damage
      assert.equal(ev.bossHp, bossHp)
    }
  }
  assert.ok(guardSurvivedAnotherMove)
  assert.ok(damagedAfterBreak)
  assert.equal(guard, 0)
})

test('each surviving marked player takes one skull hit per later cast', () => {
  const events = encounter(12000, 3, 5)
  const summon = events.findIndex(ev => ev.kalmaMove === 'skulls')
  assert.ok(summon >= 0)
  const hp = new Map([['hero-0', 5], ['hero-1', 600], ['hero-2', 600]])
  assert.deepEqual(events[summon].kalmaSkullTargets, [...hp.keys()])
  const later = events.slice(summon + 1)
  const casts = later.flatMap((ev, i) => ev.kind === 'charge' || ev.kind === 'kalma_move' ? [i] : [])
  assert.equal(casts[0], 0)
  assert.ok(later.some(ev => ev.kind === 'kalma_move'))
  for (const [i, start] of casts.entries()) {
    assert.ok([...hp.values()].some(value => value > 0), 'no casts after a wipe')
    const turn = later.slice(start, casts[i + 1])
    const nextCast = later[casts[i + 1]]
    const hits = turn.filter(ev => ev.kind === 'kalma_skull_hit')
    // Scratch or vortex resolves before the skulls and can kill even the last target.
    let after = turn[0].atMs
    for (const hit of turn.filter(ev => ev.kind === 'kalma_hit')) {
      hp.set(hit.targetId, Math.max(0, hp.get(hit.targetId) - hit.damage))
      assert.equal(hit.slotHp, hp.get(hit.targetId))
      after = hit.atMs
    }
    const targets = [...hp.keys()].filter(id => hp.get(id) > 0)
    assert.deepEqual(hits.map(hit => hit.targetId), targets, `cast at ${turn[0].atMs} ms`)
    for (const hit of hits) {
      assert.ok(hit.atMs > after && (!nextCast || hit.atMs < nextCast.atMs))
      assert.equal(hit.atMs, hits[0].atMs)
      assert.deepEqual(hit.kalmaSkullTargets, targets)
      const remaining = hp.get(hit.targetId)
      assert.equal(hit.damage, Math.min(5, remaining))
      hp.set(hit.targetId, remaining - hit.damage)
      assert.equal(hit.slotHp, hp.get(hit.targetId))
    }
  }
  const strikes = later.filter(ev => ev.kind === 'kalma_skull_hit')
  assert.equal(strikes[0].targetId, 'hero-0')
  assert.equal(strikes[0].slotHp, 0)
  assert.ok(strikes.slice(1).every(ev => ev.targetId !== 'hero-0'))
})

test('four orbiting skulls spread over a full formation and one over a solo player', () => {
  for (const [players,expected] of [[12,4],[1,1]]) {
    const events = encounter(12000, players)
    const cast = events.find(ev=>ev.kalmaMove==='skulls')
    assert.equal(cast.kalmaSkullTargets.length,expected)
    assert.equal(new Set(cast.kalmaSkullTargets).size,expected)
    if(players===12) assert.deepEqual(cast.kalmaSkullTargets,['hero-0','hero-3','hero-6','hero-9'])
    for(const ev of events.filter(ev=>ev.kind==='kalma_skull_hit')) assert.ok(ev.kalmaSkullTargets.length<=expected)
  }
})

test('a disposable practice raid can still preview Kalma with twelve players', async () => {
  let state
  const engine = createWorkshopEngine({ allowPreviewBosses: true, storage: {
    getTable: async () => state,
    setTable: async next => { state = next },
  } })
  const { status, body } = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('demoRaid=1'), input: { count: 12, bossId: 'kalma' },
  })
  assert.equal(status, 200)
  assert.equal(body.round.bossId, 'kalma')
  assert.equal(body.round.slots.length, 12)
  assert.equal(body.round.phase, 'REVEAL_AND_BATTLE')
  assert.ok(body.round.timeline.some(ev => ev.kind === 'kalma_move'))
})
