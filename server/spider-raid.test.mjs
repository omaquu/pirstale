import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { normalizeBossRules, validateBossRules } from '../src/cards/raidBosses.mjs'
import { bossHourMs, bossHpFor, createWorkshopEngine, makeIdleRound, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

const opening = Date.UTC(2026, 11, 7, 17)
const group = Array.from({length: 12}, (_,index) => ({
  id: 'hero-' + index,
  condition: freshCondition,
  maxHp: 1200, startHp: 1200, startUlt: 0,
  draft: {...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade'},
}))

test('Iki-Turso and Varjolukki rotate as official bosses, independently of manual selection', async (t) => {
  t.mock.method(Math,'random',() => .93)
  t.mock.method(Date,'now',() => opening)
  let state = makeInitialTableState(opening - bossHourMs)
  assert.equal(state.bossId,'iki-turso')
  state.round = makeIdleRound('iki-turso')
  const storage = {
    getTable: async () => state,
    setTable: async next => { state = structuredClone(next) },
  }
  const engine = createWorkshopEngine({ storage })
  const next = await engine.reconcile(opening)
  assert.equal(next.round.bossId,'spider')
  const admin = await engine.handleRequest({method:'GET',query:new URLSearchParams('admin=1')})
  assert.deepEqual(admin.body.bosses.map(boss => boss.id), ['iki-turso','spider','kitt','sandworm','gunslinger','lilith','godzilla','kalma','minotaur','mimic','jackpot','muumipappa','wow-player'])
  const retired = await engine.handleRequest({
    method:'POST',query:new URLSearchParams('boss=1'),input:{bossId:'warden'},
  })
  assert.equal(retired.status,400)
  state.rules = { bosses: validateBossRules({ rotation: ['spider'] }) }
  const manual = await engine.handleRequest({
    method:'POST',query:new URLSearchParams('boss=1'),input:{bossId:'iki-turso'},
  })
  assert.equal(manual.status,200)
  assert.equal(manual.body.round.bossId,'iki-turso')
  assert.equal((await createWorkshopEngine({ storage }).reconcile(opening + bossHourMs)).round.bossId,'spider')
  t.mock.method(Date,'now',() => opening + bossHourMs)
  const {status,body} = await engine.handleRequest({
    method:'POST',query:new URLSearchParams('demoRaid=1'),input:{count:12,bossId:'spider'},
  })
  assert.equal(status,200)
  assert.equal(body.round.bossId,'spider')
  assert.equal(body.round.slots.length,12)
})

test('a retired boss migrates to the first configured official boss with recruited cards', async () => {
  let state = makeInitialTableState(opening)
  const previous = {...makeIdleRound('iki-turso'), bossId:'warden', phase:'PLAY_CARD', scheduled:true,
    startedAt:opening, phaseEndsAt:opening+600000, slots:group, winner:'party', defeatedAt:opening-1000}
  state = {...state,bossId:'warden',round:previous,rules:{bosses: { rotation:['spider'] }}}
  const engine = createWorkshopEngine({storage:{
    getTable: async () => state,
    setTable: async next => { state = next },
  }})
  const next = await engine.reconcile(opening)
  assert.equal(next.bossId,'spider')
  assert.equal(next.round.bossId,'spider')
  assert.equal(next.round.phaseEndsAt,previous.phaseEndsAt)
  assert.deepEqual(next.round.slots,group)
  assert.equal(next.round.bossHp,next.round.bossMaxHp)
  assert.ok(next.round.bossHp > 0)
  assert.notEqual(next.round.winner,'party')
  assert.equal(next.round.defeatedAt,undefined)
})

test('boss rules reject invalid rotation and multipliers and normalize older data', () => {
  for (const rotation of [[], ['warden'], ['spider', 'spider']]) {
    assert.throws(() => validateBossRules({ rotation }))
  }
  for (const hpMultiplier of [0, 11, '2', null, NaN]) {
    assert.throws(() => validateBossRules({ rotation: ['spider'], balance: { spider: { hpMultiplier } } }))
  }
  const saved = normalizeBossRules({ rotation: ['warden', 'spider', 'spider'], balance: { spider: { damageMultiplier: 1.8, hpMultiplier: -1 } } })
  assert.deepEqual(saved.rotation, ['spider'])
  assert.deepEqual(saved.balance.spider, { damageMultiplier: 1.8, hpMultiplier: 1, durabilityMultiplier: 1 })
})

test('admin boss settings survive restart, conflicting edits, and invalid writes', async t => {
  t.mock.method(Date, 'now', () => opening)
  let state = makeInitialTableState(opening)
  const storage = {
    getTable: async () => state,
    setTable: async next => { state = structuredClone(next) },
  }
  const write = (engine, input) => engine.handleRequest({ method: 'POST', query: new URLSearchParams('admin_rules'), input })
  const engine = createWorkshopEngine({ storage })
  const balance = { damageMultiplier: 1.2, durabilityMultiplier: .9, hpMultiplier: 1.35 }
  const saved = await write(engine, { bosses: { rotation: ['spider'], balance: { spider: balance } }, expectedRevision: 0 })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.rules.revision, 1)
  assert.equal((await write(engine, { bosses: { rotation: ['warden'] }, expectedRevision: 1 })).status, 400)
  assert.equal((await write(engine, { bosses: { rotation: ['iki-turso'] }, expectedRevision: 0 })).status, 409)
  const restarted = createWorkshopEngine({ storage })
  const view = await restarted.handleRequest({ method: 'GET', query: new URLSearchParams('admin') })
  assert.deepEqual(view.body.rules.bosses.rotation, ['spider'])
  assert.deepEqual(view.body.rules.bosses.balance.spider, balance)
  assert.equal(view.body.table.round.bossId, 'iki-turso')
  assert.equal((await restarted.reconcile(opening + bossHourMs)).round.bossId, 'spider')
})

test('new rounds snapshot boss balance and keep it through settings changes and additional recruitment', async t => {
  t.mock.method(Date,'now',() => opening)
  const balance = { damageMultiplier: 2, hpMultiplier: 1.75, durabilityMultiplier: 1.5 }
  let state = makeInitialTableState(opening - bossHourMs)
  state.round = makeIdleRound()
  state.rules = { bosses: validateBossRules({ rotation: ['spider'], balance: { spider: balance } }) }
  const sumu = { id: 'usva-sumu', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
  const sumuDraft = { ...starterDraft, hero: sumu }
  const storage = {
    getTable: async () => state,
    setTable: async next => { state = structuredClone(next) },
    getProfile: async () => ({ active: sumu.id, heroes: [{ hero: sumu, draft: sumuDraft, condition: { ...freshCondition } }] }),
    setProfile: async () => {},
  }
  const engine = createWorkshopEngine({ storage })
  assert.deepEqual((await engine.reconcile(opening)).round.bossBalance, balance)
  state.rules.bosses = validateBossRules({ rotation: ['iki-turso'] })
  const response = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('join'), input: { ...sumuDraft, profile: crypto.randomUUID() },
  })
  assert.equal(response.status, 200)
  assert.equal(response.body.round.bossId, 'spider')
  assert.equal(response.body.round.bossMaxHp, bossHpFor('spider', 1, balance))
  assert.deepEqual(response.body.round.bossBalance, balance)
})

test('Varjolukki fight inflicts actual webs, poison, and multi-target rain', (t) => {
  t.mock.method(Math,'random',() => .93)
  const {timeline} = resolveBattle({bossId:'spider',bossName:'Varjolukki',bossMaxHp:16000,slots:group},() => 1)
  const web = timeline.find(event=>event.kind==='spider_web')
  const bite = timeline.find(event=>event.kind==='spider_bite')
  const rain = timeline.find(event=>event.kind==='web_rain')
  assert.ok(web?.webbed && web.damage > 0 && web.webbedTurns > 0)
  assert.ok(bite?.poisoned && bite.damage > 0 && bite.poisonTurns > 0)
  assert.ok(rain)
  assert.ok(rain.hits.length > 1)
  assert.ok(rain.hits.some(hit=>hit.webbed))
})

test('boss damage covers attacks and poison ticks while durability scales incoming damage', (t) => {
  t.mock.method(Math,'random',() => .93)
  const round = {bossId:'spider',bossName:'Varjolukki',bossMaxHp:16000,slots:group}
  const baseline = resolveBattle(round,() => 1).timeline
  const boosted = resolveBattle({...round,bossBalance:{damageMultiplier:2,durabilityMultiplier:2}},() => 1).timeline
  const first = (timeline, kind) => timeline.find(event => event.kind === kind).damage
  assert.equal(first(boosted, 'spider_web'), first(baseline, 'spider_web') * 2)
  assert.equal(first(boosted, 'poison_tick'), first(baseline, 'poison_tick') * 2)
  assert.equal(first(boosted, 'attack'), Math.round(first(baseline, 'attack') / 2))
})
