import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {freshCondition, starterDraft, gearAwakenRules, itemTier} from '../src/cards/equipment.mjs'
import {createWorkshopEngine, makeInitialTableState, normalizeProfile} from './workshop-core.mjs'

function forge(t, stock = {visor: 1, fieldwork: 1}) {
  const id = randomUUID()
  let table = makeInitialTableState(), roll = 0
  t.mock.method(Math, 'random', () => roll)
  const heroes = ['active', 'spare'].map(key => {
    const hero = {id:key, name:'Vaski', tier:0, affinity:'Taikuri', packId:'usvavala'}
    return {hero,draft:{...starterDraft,hero},condition:{...freshCondition,spent:3}}
  })
  let profile = normalizeProfile({player:'Seppä',gold:30,active:'active',heroes,gearStock:stock})
  const engine = createWorkshopEngine({storage:{
    getTable:async()=>table, setTable:async v=>{table=v},
    getProfile:async()=>profile, setProfile:async (_,v)=>{profile=v},
  }})
  const send = (args,op='awaken_gear') => engine.handleRequest({method:'POST',query:new URLSearchParams(op+'=1'),input:{profile:id,...args}})
  return {send, read:()=>profile, setRoll:v=>{roll=v},queue:()=>{
    const {draft,condition}=profile.heroes[1]
    table.waitlist.push({profile:id,draft,condition})
  }}
}
const base = {kind:'awaken',itemId:'visor',lockedChance:100}
const common = {sacrificeKind:'gear',sacrificeId:'fieldwork'}

test('Unique requires an explicit spare, even if a duplicate is owned', async t=>{
  const {send,read}=forge(t)
  const original=structuredClone(read())
  for(const input of [{},{...common,sacrificeId:'visor'},{...common,sacrificeId:'unknown'},
    {sacrificeKind:'hero',sacrificeId:'active'}, {sacrificeKind:'awakened',sacrificeId:'missing'}]){
    assert.equal((await send({...base,...input})).status,409)
    assert.deepEqual(read(),original)
  }
})

test('Unique accepts Common and spends the material even on failure, never the base',async t=>{
  const {send,read,setRoll}=forge(t)
  assert.equal(itemTier('fieldwork').tier,'common')
  setRoll(.95)
  const result=await send({...base,...common})
  assert.equal(result.status,200)
  assert.equal(result.body.awakenResult.succeeded,false)
  assert.equal(result.body.awakenResult.chance,83)
  assert.equal(read().gearStock.visor,1)
  assert.equal(read().gearStock.fieldwork??0,0)
  assert.equal(read().gold,25)
  assert.equal((await send({...base,...common})).status,409)
  assert.equal(read().gold,25)
})

test('Unique: reduced bounds, successful mint and reroll with an explicitly chosen spare hero',async t=>{
  const {send,read}=forge(t)
  const result=await send({...base,...common})
  assert.equal(result.status,200)
  assert.equal(read().gearStock.fieldwork??0,0)
  assert.equal(read().gearStock.visor??0,0)
  const aw=result.body.awakenResult.card
  assert.ok(aw && !aw.isMaxed)
  const reroll={kind:'reroll',awakenedId:aw.id,lockedChance:99}
  for(const input of [{},{sacrificeKind:'awakened',sacrificeId:aw.id}]){
    assert.equal((await send({...reroll,...input})).status,409)
    assert.equal(read().gold,25)
  }
  const improved=await send({...reroll,sacrificeKind:'hero',sacrificeId:'spare'})
  assert.equal(improved.status,200)
  assert.equal(improved.body.awakenResult.chance,84)
  assert.deepEqual(read().heroes.map(h=>h.hero.id),['active'])
  assert.equal(read().awakenedGear[0].id,aw.id)
  assert.equal(read().gold,20)
})

test('Unique chance is reduced by 15 percent relative to the old range, at whole-percent precision',()=>{
  for(const [reroll,old] of [[false,[82,90,98]],[true,[88,96,99]]]){
    const r=gearAwakenRules('unique',reroll)
    assert.deepEqual([r.minChance,r.baseChance,r.maxChance],old.map(n=>Math.round(n*.85)))
    assert.equal(r.sacrificeCopies,1)
  }
})

test('Legacy repair sacrifice, implicit repair and unknown modes never burn a card; both gold options remain',async t=>{
  const {send,read}=forge(t)
  const before=structuredClone(read())
  for(const mode of [undefined,'sacrifice','anything']){
    assert.equal((await send({mode,targetId:'active',sacrificeId:'spare'},'repair')).status,409)
    assert.deepEqual(read(),before)
  }
  for(const mode of ['gold_instant','gold_shop']){
    assert.equal((await send({mode,targetId:'active',amount:1},'repair')).status,200)
    assert.equal(read().heroes.length,2)
  }
  assert.equal(read().gold,29.85)
})

test('Queued spare is not a free material for Unique gear',async t=>{
  const {send,read,queue}=forge(t)
  queue()
  const before=structuredClone(read())
  assert.equal((await send({...base,sacrificeKind:'hero',sacrificeId:'spare'})).status,409)
  assert.deepEqual(read(),before)
})
