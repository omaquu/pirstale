import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { bossHourMs, createWorkshopEngine, makeIdleRound, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

const opening = Date.UTC(2026, 11, 7, 17)
const group = Array.from({length: 12}, (_,index) => ({
  id: 'hero-' + index,
  condition: freshCondition,
  maxHp: 1200, startHp: 1200, startUlt: 0,
  draft: {...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade'},
}))

test('Iki-Turso is the only official boss in scheduled and admin raids', async (t) => {
  t.mock.method(Math,'random',() => .93)
  t.mock.method(Date,'now',() => opening)
  let state = makeInitialTableState(opening - bossHourMs)
  state.round = makeIdleRound('spider')
  state.bossId = 'spider'
  const engine = createWorkshopEngine({storage:{
    getTable: async () => state,
    setTable: async next => { state = next },
  }})
  const next = await engine.reconcile(opening)
  assert.equal(next.round.bossId,'iki-turso')
  const admin = await engine.handleRequest({method:'GET',query:new URLSearchParams('admin=1')})
  assert.deepEqual(admin.body.bosses.map(boss => boss.id), ['iki-turso'])
  const retired = await engine.handleRequest({
    method:'POST',query:new URLSearchParams('boss=1'),input:{bossId:'spider'},
  })
  assert.equal(retired.status,400)
  const {status,body} = await engine.handleRequest({
    method:'POST',query:new URLSearchParams('demoRaid=1'),input:{count:12,bossId:'spider'},
  })
  assert.equal(status,200)
  assert.equal(body.round.bossId,'iki-turso')
  assert.equal(body.round.slots.length,12)
})

test('a retired boss migrates to Iki-Turso with recruited cards and an active health bar', async () => {
  let state = makeInitialTableState(opening)
  const previous = {...makeIdleRound('spider'), phase:'PLAY_CARD', scheduled:true,
    startedAt:opening, phaseEndsAt:opening+600000, slots:group, winner:'party', defeatedAt:opening-1000}
  state = {...state,bossId:'spider',round:previous}
  const engine = createWorkshopEngine({storage:{
    getTable: async () => state,
    setTable: async next => { state = next },
  }})
  const next = await engine.reconcile(opening)
  assert.equal(next.round.bossId,'iki-turso')
  assert.equal(next.round.phaseEndsAt,previous.phaseEndsAt)
  assert.deepEqual(next.round.slots,group)
  assert.equal(next.round.bossHp,next.round.bossMaxHp)
  assert.ok(next.round.bossHp > 0)
  assert.notEqual(next.round.winner,'party')
  assert.equal(next.round.defeatedAt,undefined)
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
