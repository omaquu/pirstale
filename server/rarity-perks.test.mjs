import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allConsumables, cardStats, conditionOf, freshCondition, itemPerkText, itemTier, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { missesStrike } from '../src/cards/rarityPerks.mjs'
import { resolveDuel } from './duels.mjs'
import { createWorkshopEngine, makeInitialTableState, normalizeProfile, resolveBattle } from './workshop-core.mjs'

const hero = { ...starterHero, tier: 4 }
const solo = { ...starterDraft, hero, player: 'Testaaja' }
const striker = { ...solo, weapon: 'ajanhaaroittaja' }

test('all Legendary and Unique items print their bonus and only Unique items print a drawback', () => {
  for (const { id } of allConsumables) {
    const { tier } = itemTier(id)
    const { bonuses, drawbacks } = itemPerkText(id)
    assert.equal(bonuses.length > 0, tier === 'legendary' || tier === 'unique', id)
    assert.equal(drawbacks.length > 0, tier === 'unique', id)
  }
})

test('Yöbrokadi lowers only the wearer’s maximum HP and leaves the raid loot aura in place', () => {
  const wearer = { ...solo, parts: { ...solo.parts, clothing: 'yobrokadi' } }
  const allyHp = conditionOf(solo).maximum
  assert.equal(conditionOf(wearer).maximum, Math.round((allyHp + 4) * .8))
  assert.equal(conditionOf(solo).maximum, allyHp)
  assert.deepEqual(itemPerkText('yobrokadi').bonuses, ['Koko ryhmälle +10 % saalista'])
})

test('Ajanhaaroittaja rolls an independent 30% miss and always crits on successful strikes', t => {
  const stats = cardStats(striker)
  assert.equal(stats.guaranteedCritical, true)
  assert.equal(missesStrike(stats, () => .2999), true)
  assert.equal(missesStrike(stats, () => .3), false)
  assert.equal(missesStrike(cardStats(solo), () => assert.fail('an ordinary card must not roll a miss')), false)
  const rng = t.mock.method(Math, 'random', () => .299)
  const fight = () => resolveBattle({
    ...makeInitialTableState().round, bossMaxHp: 1200,
    slots: [{ id: 'striker', profile: crypto.randomUUID(), condition: freshCondition,
      startHp: 300, maxHp: 300, startUlt: 0, draft: striker }],
  }, () => 1)
  const miss = fight().timeline.find(event => event.kind === 'attack')
  assert.equal(miss.missed, true)
  assert.equal(miss.damage, 0)
  assert.equal(miss.ultGain, 0)
  rng.mock.mockImplementation(() => .99)
  const hit = fight().timeline.find(event => event.kind === 'attack')
  assert.equal(hit.critical, true)
  assert.ok(hit.damage > 0)
})

test('the duel replay distinguishes a user miss and a defender dodge', () => {
  const replay = resolveDuel([{ cards: [{ draft: striker, hp: 1000 }] }, { cards: [{ draft: solo, hp: 1000 }] }], 359786)
  const swings = replay.events.filter(event => event.actorSide === 0)
  assert.ok(swings.some(event => event.kind === 'miss' && event.amount === 0))
  const hits = swings.filter(event => event.kind === 'hit')
  assert.ok(hits.length)
  assert.ok(hits.every(event => event.critical))
})

test('a practice miss leaves the target HP unchanged and a landed strike is critical', async t => {
  const key = crypto.randomUUID()
  let state = makeInitialTableState()
  const usvaHero = { id: 'usva-otava', name: 'Otava', tier: 4, affinity: 'Parantaja', packId: 'usvavala' }
  const usvaStriker = { ...striker, hero: usvaHero }
  let profile = normalizeProfile({ active: usvaHero.id, heroes: [{ hero: usvaHero, draft: usvaStriker, condition: freshCondition }] })
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state, setTable: async value => { state = value },
    getProfile: async () => profile, setProfile: async (_key, value) => { profile = value },
  } })
  const hit = spent => engine.handleRequest({
    method: 'POST', query: new URLSearchParams(), input: { ...usvaStriker, profile: key, generation: 1, spent },
  })
  const random = t.mock.method(Math, 'random', () => .299)
  const first = await hit(0)
  assert.equal(first.status, 200)
  assert.equal(state.hit.missed, true)
  assert.equal(state.hit.damage, 0)
  assert.equal(state.hit.health, 100)
  random.mock.mockImplementation(() => .99)
  const second = await hit(1)
  assert.equal(second.status, 200)
  assert.equal(state.hit.critical, true)
  assert.ok(state.hit.health < 100)
  profile.heroes.find(({ hero: rowHero }) => rowHero.id === usvaHero.id).condition.ult = 100
  const ultimate = await hit(2)
  assert.equal(ultimate.status, 200)
  assert.equal(state.hit.ultimate, true)
  assert.equal(state.hit.critical, false)
})
