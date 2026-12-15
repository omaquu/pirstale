import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorkshopEngine } from './workshop-core.mjs'
import { usvavala, fixedHero } from '../src/cards/usvavala.mjs'

async function demo(bossId, allowPreviewBosses) {
  let table
  const engine = createWorkshopEngine({ allowPreviewBosses, showcase: true, storage: {
    getTable: async()=>table, setTable: async t=>{table=t},
    getProfile: async()=>undefined, setProfile: async()=>assert.fail('showcase wrote a profile'),
  }})
  const result = await engine.handleRequest({method:'POST',query:new URLSearchParams('demoRaid=1'),input:{bossId,count:12,showcase:true}})
  assert.equal(result.status,200)
  return result.body.round
}

test('broadcast rehearsal runs combat with one of each printed hero, without real accounts',async()=>{
  for(const id of ['minotaur','kalma']){
    const round=await demo(id,true)
    assert.equal(round.bossId,id)
    assert.equal(round.phase,'REVEAL_AND_BATTLE')
    assert.ok(round.timeline.length>0)
    assert.equal(round.slots.length,12)
    assert.deepEqual(new Set(round.slots.map(s=>s.draft.hero.name)),new Set(usvavala.map(h=>h.name)))
    for (const slot of round.slots) {
      assert.equal(slot.draft.hero.tier,fixedHero(slot.draft.hero.name).tier)
      assert.ok(slot.maxHp>0 && Number.isFinite(slot.maxHp))
    }
  }
})

test('public engine ignores requested showcase roster',async()=>{
  const round=await demo('kalma',false)
  assert.ok(round.slots.every(s=>!fixedHero(s.draft.hero.name)))
})
