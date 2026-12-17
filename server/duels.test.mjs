import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorkshopEngine, normalizeProfile } from './workshop-core.mjs'
import { collectionMetrics, resolveDuel } from './duels.mjs'
import { createDuelLedger } from './duel-ledger.mjs'
import { cardStats, freshCondition, starterDraft } from '../src/cards/equipment.mjs'

function makeDuelProfile(player) {
  const first = { id: 'usva-1', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
  const second = { id: 'usva-2', name: 'Pihka', tier: 3, affinity: 'Taikuri', packId: 'usvavala' }
  return normalizeProfile({
    active: first.id,
    heroes: [
      { hero: first, draft: { ...starterDraft, hero: first, player }, condition: { ...freshCondition } },
      { hero: second, draft: { ...starterDraft, hero: second, player, weapon: 'wand' }, condition: { ...freshCondition } },
    ],
  })
}

function game() {
  const people = ['Aava','Kuura','Sumu'].map(() => crypto.randomUUID())
  let ledger = new Map(people.map((key,i) => [key, makeDuelProfile(['Aava','Kuura','Sumu'][i])]))
  const duels = createDuelLedger(() => ledger, updated => {ledger=updated},normalizeProfile)
  const storage = { getProfile:async key=>ledger.get(key),duels }
  let engine = createWorkshopEngine({storage})
  const call = (profile,input,extra = {}) => engine.handleRequest({method:input?'POST':'GET',
    query:new URLSearchParams({duels:'1',profile,...extra}), input:input && {...input,profile}})
  return {people,call,storage,ledger:()=>ledger,restart:()=>{engine=createWorkshopEngine({storage})}}
}

test('offline challenge snapshots cards, replays a single concurrent acceptance and keeps profiles private',async()=>{
  const g = game(), [a,b,c]=g.people
  const lobby = (await g.call(a)).body
  assert.equal(lobby.opponents.length,2)
  assert.ok(g.people.every(id=>!JSON.stringify(lobby).includes(id)))
  const opponent=lobby.opponents.find(p=>p.name==='Kuura').handle
  const id=crypto.randomUUID(), create={action:'create',opponent,heroes:['usva-1','usva-2'],requestId:id}
  assert.equal((await g.call(a,create)).status,200)
  assert.equal((await g.call(a,create)).body.id,id)
  const inbox=(await g.call(b)).body
  assert.equal(inbox.challenges[0].count,2)
  assert.equal(inbox.challenges[0].direction,'incoming')
  assert.ok(!JSON.stringify(inbox.challenges).includes('draft'))
  assert.equal((await g.call(c,null,{match:id})).status,404)
  assert.equal((await g.call(a,{action:'accept',id,heroes:['usva-1','usva-2']})).status,403)
  assert.equal((await g.call(b,{action:'accept',id,heroes:['usva-1','forged']})).status,400)
  g.ledger().get(a).heroes[0].draft.background='goth'
  g.restart()
  const accepted=await Promise.all([0,1].map(()=>g.call(b,{action:'accept',id,heroes:['usva-1','usva-2']})))
  assert.deepEqual(accepted.map(r=>r.status),[200,200])
  const replay=(await g.call(a,null,{match:id})).body
  assert.notEqual(replay.sides[0].cards[0].draft.background,'goth')
  assert.ok(replay.events.length>0)
  assert.ok(g.people.every(key=>!JSON.stringify(replay).includes(key)))
  assert.deepEqual((await g.call(b,null,{match:id})).body.events,replay.events)
  const row=await g.storage.duels.read(id)
  assert.deepEqual(resolveDuel(replay.sides,row.replay.seed).events,replay.events)
  const after=(await g.call(a)).body
  assert.equal(after.challenges[0].durationMs,replay.durationMs)
  assert.equal(after.leaderboards.wins.reduce((sum,p)=>sum+p.score,0),replay.winner==='draw'?0:1)
  assert.equal((await g.call(c,null,{match:id})).status,404)
  assert.equal((await g.call(a,{action:'cancel',id})).status,409)
})

test('rejects broken, duplicate and foreign cards; cancelled, declined and expired invites cannot run',async t=>{
  const g=game(),[a,b]=g.people
  const opponent=(await g.call(b)).body.self.handle
  const make=heroes=>({action:'create',heroes,opponent,requestId:crypto.randomUUID()})
  assert.equal((await g.call(a,make(['usva-1','usva-1']))).status,400)
  assert.equal((await g.call(a,make(['unknown']))).status,400)
  g.ledger().get(a).heroes[0].condition.spent=999
  assert.equal((await g.call(a,make(['usva-1']))).status,400)
  const first=(await g.call(a,make(['usva-2']))).body.id
  assert.equal((await g.call(b,{action:'decline',id:first})).status,200)
  const second=(await g.call(a,make(['usva-2']))).body.id
  assert.equal((await g.call(a,{action:'cancel',id:second})).status,200)
  const last=(await g.call(a,make(['usva-2']))).body.id
  const ts=Date.now(); t.mock.method(Date,'now',()=>ts+72*3600000+1)
  for(const id of [first,second,last]) assert.equal((await g.call(b,{action:'accept',id,heroes:['usva-1']})).status,409)
  assert.ok((await g.call(b)).body.challenges.some(c=>c.id===last&&c.status==='expired'))
})

test('collection counts loose and equipped copies exactly once and derives power from equipped heroes',()=>{
  const p=makeDuelProfile('Kortti')
  p.gearStock={wand:2,hoodie:1,'unknown-item':45}
  const before=collectionMetrics(p)
  assert.equal(before.collection,2+1+3) // two heroes, second hero's attached wand, three loose cards
  p.heroes[0].draft={...p.heroes[0].draft,weapon:'wand'}
  p.gearStock.wand--
  assert.equal(collectionMetrics(p).collection,before.collection)
  const scores = p.heroes.map(row=>cardStats({...row.draft,hero:row.hero})).reduce((n,s)=>n+s.attack+s.shield+s.heal+s.vitality/5+s.speed,0)
  assert.equal(collectionMetrics(p).power,Math.round(scores*10)/10)
})
