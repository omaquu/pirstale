import assert from 'node:assert/strict'
import { test } from 'node:test'
import { raidBosses } from '../src/cards/raidBosses.mjs'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { bossHourMs, createWorkshopEngine, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

const opening = Date.UTC(2026, 11, 7, 17)
const group = Array.from({length: 12}, (_,index) => ({
  id: 'hero-' + index,
  condition: freshCondition,
  maxHp: 1200, startHp: 1200, startUlt: 0,
  draft: {...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade'},
}))

test('real rotation and practice endpoint include Varjolukki', async (t) => {
  const keys = Object.keys(raidBosses)
  const index = keys.indexOf('spider')
  assert.notEqual(index,-1)
  t.mock.method(Math,'random',() => (index + 0.5) / keys.length)
  t.mock.method(Date,'now',() => opening)
  let state = makeInitialTableState(opening - bossHourMs)
  state.round = {...state.round,phase:'IDLE',phaseEndsAt:0,bossId:'iki-turso'}
  const engine = createWorkshopEngine({storage:{
    getTable: async () => state,
    setTable: async next => { state = next },
  }})
  const next = await engine.reconcile(opening)
  assert.equal(next.round.bossId,'spider')
  const {status,body} = await engine.handleRequest({
    method:'POST',query:new URLSearchParams('demoRaid=1'),input:{count:12,bossId:'spider'},
  })
  assert.equal(status,200)
  assert.equal(body.round.bossId,'spider')
  assert.equal(body.round.slots.length,12)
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
