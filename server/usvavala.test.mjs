import test from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { drawHero, heroDrawRows, heroPortraitFile, heroUltimateOf, tiers } from '../src/cards/heroes.mjs'
import { findHeroPack, heroPackHasCards } from '../src/cards/heroPacks.mjs'
import { packContainsCard } from '../src/cards/packPools.mjs'
import { validateCatalogRules } from '../src/cards/catalogRules.mjs'
import { heroPackChance, wikiItems } from '../src/cards/playerWikiCatalog.mjs'
import { usvavala, fixedHero } from '../src/cards/usvavala.mjs'
import { createWorkshopEngine, makeInitialTableState, normalizeProfile } from './workshop-core.mjs'
import { createEconomyLedger } from './economy-ledger.mjs'
import { cardGrade, cardStats, starterDraft, weapons } from '../src/cards/equipment.mjs'
const pack=findHeroPack('usvavala')

test('printed heroes keep their own card finish even with higher-rarity gear',()=>{
  for (const hero of usvavala) {
    for (const wings of [null,'angel','ax_eclipse_wings']) {
      const card = {...starterDraft,hero,parts:{...starterDraft.parts,wings}}
      assert.equal(cardGrade(card),hero.tier===5?'unique':hero.tier===4?'legendary':'regular')
    }
  }
})

test('USVAVALA art matches the manifest; only Rare and above have full-size L8 depth maps',()=>{
  const root = new URL('../',import.meta.url)
  const art = JSON.parse(readFileSync(new URL('docs/usvavala-art.json',root),'utf8'))
  const depth = new URL('public/cards/nyx/usvavala/depth/',root)
  const expected = usvavala.filter(h=>h.tier>=2).map(h=>`${h.id}.png`).sort()
  assert.deepEqual(readdirSync(depth).sort(),expected)
  for(const hero of usvavala) {
    assert.equal(art[hero.id].runtime,`public/cards/nyx/${heroPortraitFile(hero.name)}`)
  }
  for(const entry of Object.values(art)) {
    const bytes=readFileSync(new URL(entry.runtime,root))
    assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.webp_sha256)
  }
  for(const file of expected) {
    const bytes=readFileSync(new URL(file,depth))
    assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a')
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[932,608,8,0])
  }
})

test('all printed heroes have finite combat stats and correct synergy, including unarmed',()=>{
  for(const hero of usvavala) {
    for(const weapon of [null,...weapons]) {
      const stats=cardStats({...starterDraft,hero,weapon:weapon?.id??null})
      assert.equal(stats.affinity,hero.affinity)
      assert.equal(Boolean(stats.synergy),weapon?.role===hero.affinity)
      assert.ok(stats.vitality>0)
      for(const value of Object.values(stats)) if(typeof value==='number') assert.ok(Number.isFinite(value))
    }
  }
})

test('Usvavala pack opens once, persists the right edition and can be retried',async()=>{
  let table=makeInitialTableState(), ledger=new Map()
  const profile=crypto.randomUUID()
  ledger.set(profile,normalizeProfile({packs:0,characterPacks:0,unique:[],gold:0,heroPackInventory:{usvavala:1}}))
  const engine=createWorkshopEngine({storage:{
    ...createEconomyLedger(()=>ledger,next=>{ledger=next}),
    getTable:async()=>table, setTable:async value=>{table=value},
    getProfile:async id=>ledger.get(id), setProfile:async(id,value)=>ledger.set(id,value),
  }})
  const open=action=>engine.handleRequest({method:'POST',query:new URLSearchParams('character=1'),input:{profile,packId:pack.id,action}})
  const action=crypto.randomUUID(), first=await open(action)
  assert.equal(first.status,200)
  const found=first.body.characterLoot
  assert.equal(found.tier,fixedHero(found.name).tier)
  assert.equal(found.packId,pack.id)
  assert.equal(new Set(first.body.loot).size,2)
  assert.equal(ledger.get(profile).heroPackInventory.usvavala,0)
  assert.deepEqual((await open(action)).body.characterLoot,found)
  assert.equal((await open(crypto.randomUUID())).status,409)
  assert.equal(ledger.get(profile).heroes.filter(h=>h.hero.id===found.id).length,1)
})

test('Usvavala: twelve distinct designs, one Unique across every draw path',()=>{
  assert.deepEqual(pack.heroes,usvavala.map(h=>h.name))
  assert.equal(new Set(pack.heroes).size,12)
  assert.deepEqual(tiers.map((_,i)=>usvavala.filter(h=>h.tier===i).length),[5,0,3,2,1,1])
  for(const h of usvavala) {
    assert.equal(heroPortraitFile(h.name),`usvavala/${h.id}.webp`)
    const item=wikiItems.find(item=>item.id==='hero:'+h.name)
    assert.equal(item.rarityLabel,tiers[h.tier].label)
    assert.ok(item.packIds.includes(pack.id))
    if(h.tier>=3) assert.equal(heroUltimateOf(h.name).name,h.ultimate?.name)
    for (const [i,t] of tiers.entries()) {
      const id=`hero:${h.name}:${t.id}`
      assert.equal(packContainsCard(pack.id,id),i===h.tier)
      assert.equal(heroPackChance(h.name,i,pack.id)>0,i===h.tier)
      assert.equal(heroPackChance(h.name,i,'classic'),0)
    }
  }
  for(const rf of [0,150]) {
    const found=new Set()
    for(let i=0;i<10000;i++) {
      let call=0
      const hero=drawHero('id',()=>call++===0?(i+.5)/10000:((i*73)%100)/100,rf,pack)
      found.add(hero.name)
      assert.equal(hero.tier,fixedHero(hero.name).tier)
      assert.equal(hero.affinity,fixedHero(hero.name).affinity)
    }
    assert.equal(found.size,12)
  }
})

test('Usvavala weights, administration and empty-pool guard agree',()=>{
  const rows=heroDrawRows(pack.heroes,0)
  assert.deepEqual(rows.map(row=>Number(row.weight.toFixed(5))),[76,0,15,7,1.75,.25])
  const weights=Object.fromEntries(usvavala.map(h=>[`hero:${h.name}:${tiers[h.tier].id}`,0]))
  const rules=validateCatalogRules({packs:{usvavala:{cardWeights:weights}}})
  assert.ok(rules)
  assert.equal(heroPackHasCards(pack,rules),false)
  assert.equal(drawHero('empty',Math.random,0,pack,{...rules,drawPackId:pack.id}),null)
})