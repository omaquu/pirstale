import test from 'node:test'
import assert from 'node:assert/strict'
import { prepareEnlist43 } from '../../src/katko/enlist43.mjs'
import { leaders } from '../../src/katko/pirstale.mjs'

test('Varasto: Kaiku säilyy kun toinen kortti tuodaan, mutta ei tilin, kauden tai omistuksen vaihtuessa', t => {
  const saved = leaders.slice()
  const storage = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:key=>storage.get(key) ?? null, setItem:(key,value)=>storage.set(key,value), removeItem:key=>storage.delete(key),
  }})
  t.after(()=>{
    leaders.splice(0,leaders.length,...saved)
    if (previous) Object.defineProperty(globalThis,'sessionStorage',previous)
    else delete globalThis.sessionStorage
  })
  const kaiku={name:'Kaiku',instance:'kaiku-epic'}, vaski={name:'Vaski',instance:'vaski-1'}
  leaders.splice(0,leaders.length,...Array.from({length:7},(_,i)=>({instance:`card-${i}`})),kaiku,vaski)
  const open=(hero,owner='a',season=1)=>{
    const s={}
    prepareEnlist43(s,owner,season,hero && {heroId:hero.instance,name:hero.name})
    return s.enrolling
  }
  assert.equal(open(kaiku).focusCard,7)
  assert.equal(open(null,'b').guard,undefined)
  assert.equal(open(null,'a',2).guard,undefined)
  leaders.reverse()
  const pair=open(vaski)
  assert.equal(leaders[pair.guard],kaiku)
  assert.equal(leaders[pair.scout],vaski)
  assert.equal(open(kaiku).scout,pair.scout)
  leaders[pair.guard]={...kaiku,instance:'another-copy'}
  assert.equal(open(null).guard,undefined)
  prepareEnlist43({},'a',1,null,null,true)
  assert.equal(open(null).scout,undefined)
})
