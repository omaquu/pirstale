import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readdirSync,readFileSync } from 'node:fs'
import { shopStock,dayMs } from '../src/player/trading.mjs'
import { createRaidEngine,workshopRequest } from '../worker/workshop-api.ts'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { makeInitialTableState,normalizeProfile,rollChestDrops } from './workshop-core.mjs'
import { starterDraft,cardStats } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
const allowed=['equipment','weapons','usvavala']
const locked=['classic','beta','neko','dark','vaporwave','cyberpunk','streamer']
const ids=offers=>offers.map(o=>o.id)
function setup(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close())
  const migrations=new URL('../migrations/',import.meta.url)
  for(const name of readdirSync(migrations).sort()) db.exec(readFileSync(new URL(name,migrations),'utf8'))
  const env={DB:createSqliteD1(db),PIRSTALE_ADMIN_TOKEN:crypto.randomUUID()}
  const engine=()=>createRaidEngine(env)
  const admin=async body=>{
    const response=await workshopRequest(new Request('http://127.0.0.1/api/workshop/table?'+(body?'admin_rules=1':'admin=1'),{
      headers:{'X-Pirstale-Admin':env.PIRSTALE_ADMIN_TOKEN,'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)
    }),env,engine());assert.equal(response.status,200);return response.json()
  }
  return {db,admin,engine}
}
test('only Equipment, Arsenal and Usvavala every day, including after a daily quota resets',()=>{
  for(let day=0;day<15;day++)assert.deepEqual(ids(shopStock(day*dayMs).offers),allowed)
  const purchases={day:5,counts:{usvavala:1}}
  assert.equal(shopStock(5*dayMs,purchases).offers[2].left,0)
  assert.equal(shopStock(6*dayMs,purchases).offers[2].left,1)
  assert.deepEqual(ids(shopStock(0,null,{packs:{usvavala:{status:'vaulted'}}}).offers),allowed.slice(0,2))
})
test('SQLite: migrate legacy Season 1 once; save off then on across actual admin API restarts without changing other settings',async t=>{
  const {db,admin}=setup(t)
  const state=makeInitialTableState()
  state.rules={revision:8,bosses:{activeSeason:'season-1',seasons:[{id:'season-1',name:'Oma',rotation:['kitt'],seasonPacks:['equipment','neko']},{id:'season-2',name:'Toinen',rotation:['kalma'],seasonPacks:['weapons','classic']}]}}
  db.prepare('INSERT INTO table_state VALUES(?,?,?)').run('main',JSON.stringify(state),Date.now())
  let {rules}=await admin();assert.deepEqual(rules.bosses.seasonPacks,['equipment','usvavala'])
  for(const packs of [['equipment'],['equipment','usvavala']]){
    const bosses=rules.bosses;bosses.seasonPacks=packs;bosses.seasons[0].seasonPacks=packs
    await admin({bosses,expectedRevision:rules.revision});rules=(await admin()).rules
    assert.deepEqual(rules.bosses.seasonPacks,packs);assert.deepEqual(rules.bosses.seasons[0].seasonPacks,packs)
    assert.deepEqual(rules.bosses.rotation,['kitt']);assert.equal(rules.bosses.seasons[0].name,'Oma');assert.deepEqual(rules.bosses.seasons[1].seasonPacks,['weapons'])
  }
})
test('hosted service denies unfinished purchases/openings/listings, starts empty and strips legacy non-Usvavala inventory',async t=>{
  const {db,engine}=setup(t), key=crypto.randomUUID(), game=engine()
  const fresh=normalizeProfile()
  assert.deepEqual(fresh.heroes,[])
  assert.equal(fresh.packs,0)
  assert.equal(fresh.characterPacks,0)
  assert.equal(fresh.active,null)
  const saved=normalizeProfile({gold:50,characterPacks:1,heroPackInventory:Object.fromEntries(locked.map(id=>[id,1]))})
  for(const id of locked) assert.equal(saved.heroPackInventory[id],undefined)
  db.prepare('INSERT INTO profiles VALUES(?,?,?)').run(key,JSON.stringify(saved),Date.now())
  const post=(route,body)=>game.handleRequest({method:'POST',query:new URLSearchParams(route+'=1'),input:{profile:key,action:crypto.randomUUID(),...body}})
  for(const packId of locked){
    assert.equal((await post('economy',{kind:'shop',packId})).status,409)
    assert.equal((await post('economy',{kind:'list',packId,priceCents:100})).status,409)
    assert.equal((await post(['classic','beta'].includes(packId)?'open':'character',{packId})).status,409)
  }
  const read=()=>JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(key).data)
  assert.deepEqual(read(),saved)
  const starter=await post('character',{});assert.equal(starter.body.characterLoot.packId,'usvavala')
  assert.deepEqual(ids(starter.body.shopStock.offers),allowed)
  for(const packId of allowed) assert.equal((await post('economy',{kind:'shop',packId})).status,200)
  for(const id of locked)assert.equal(read().heroPackInventory[id],undefined)
  const bought=await post('character',{packId:'usvavala'});assert.equal(bought.body.characterLoot.packId,'usvavala');assert.equal(bought.body.loot.length,2)
})
test('stale season and explicit 100% raid odds cannot reintroduce unfinished packs',t=>{
  t.mock.method(Math,'random',()=>0.01)
  const slot={id:'a',draft:starterDraft}
  const drops=rollChestDrops({bossId:'kitt',slots:[slot],seasonPacks:[...locked,...allowed],catalogRules:{packs:Object.fromEntries([...locked,...allowed].map(id=>[id,{raidChance:1}]))}},[{slot,stats:cardStats(starterDraft),hero:starterHero}])
  assert.deepEqual(new Set(drops.map(d=>d.packId)),new Set(allowed))
})
