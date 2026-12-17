import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { createRaidEngine, twitchIdToUuid } from '../worker/workshop-api.ts'
import { createDrops } from './hourly-drop.mjs'

function fixture(t) {
  const db=new DatabaseSync(':memory:');t.after(()=>db.close())
  const dir=new URL('../migrations/',import.meta.url)
  for(const name of readdirSync(dir).sort()) db.exec(readFileSync(new URL(name,dir),'utf8'))
  const messages=[]
  let now=36000000, live=true, list=[{id:'100',name:'Halla'},{id:'200',name:'Kaiku'}]
  const chat={isLive:async()=>live, roster:async()=>list, send:async text=>{messages.push(text)}}
  const engine=createRaidEngine({DB:createSqliteD1(db)})
  const create=(provider='twitch')=>createDrops({db,provider,chat,clock:()=>now,pick:n=>0,profileId:twitchIdToUuid})
  const drops=create()
  const claim=(id,mid=id,at=now)=>drops.claim({id,messageId:mid,at,name:`player${id}`})
  const inventory=async id=>JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(await twitchIdToUuid(id))?.data??'{}').heroPackInventory?.usvavala??0
  return {db,engine,drops,create,chat,messages,claim,inventory,advance:n=>{now+=n},setLive:v=>{live=v},setList:v=>{list=v},now:()=>now}
}

test('one pack per live hour: only the selected account can collect, surviving restarts and simultaneous retries',async t=>{
  const f=fixture(t)
  await f.drops.tick();assert.equal(f.drops.publicState().drop,null)
  f.advance(3600000);await f.drops.tick()
  const event=f.drops.publicState().drop
  assert.equal(event.phase,'reserved');assert.equal(event.name,'Halla');assert.match(f.messages[0],/!claim/)
  await f.claim('200');assert.equal(await f.inventory('200'),0)
  await Promise.all([f.claim('100'),f.claim('100','other')])
  assert.equal(await f.inventory('100'),1);assert.equal(f.drops.publicState().drop.phase,'won')
  const restarted=f.create();await restarted.tick();await restarted.claim({id:'100',messageId:'other',at:f.now(),name:'X'})
  assert.equal(await f.inventory('100'),1);assert.equal(f.messages.length,2)
  const key=await twitchIdToUuid('100')
  const pack=await f.engine.handleRequest({method:'POST',query:new URLSearchParams('character=1'),input:{profile:key,packId:'usvavala',action:crypto.randomUUID()}})
  assert.equal(pack.status,200);assert.equal(pack.body.characterLoot.packId,'usvavala');assert.equal(await f.inventory('100'),0)
})

test('expiry gives other people a fresh minute, deduplicates entries and rechecks bans before award',async t=>{
  const f=fixture(t);await f.drops.tick();f.advance(3600000);await f.drops.tick()
  const reserved=f.now();f.advance(90000);await f.drops.tick()
  assert.equal(f.drops.publicState().drop.phase,'open')
  assert.equal(await f.claim('100'),false)
  assert.equal(await f.claim('200','old',reserved+1000),false)
  assert.ok(await f.claim('200','new'));assert.equal(await f.claim('200','again'),false)
  await f.claim('300');const pub=f.drops.publicState().drop
  assert.equal(pub.entries,2);assert.equal(pub.name,'');assert.equal('owner' in pub,false)
  f.db.prepare('INSERT INTO player_bans VALUES (?,?,?)').run(await twitchIdToUuid('200'),'Test',f.now())
  f.advance(60000);await f.create().tick()
  assert.equal(await f.inventory('300'),1);assert.equal(await f.inventory('200'),0)
  assert.equal(await f.claim('400'),false);assert.equal(f.messages.length,3)
  f.advance(15001);await f.drops.tick();assert.equal(f.drops.publicState().drop,null)
})

test('offline, disconnected chat and empty pools do not grant packs or backfill',async t=>{
  const f=fixture(t); f.setLive(false);await f.drops.tick();f.advance(7200000);await f.drops.tick()
  f.setLive(true); f.advance(60000);await f.drops.tick();assert.equal(f.messages.length,0)
  f.setList([]); f.advance(3600000);await f.drops.tick();assert.equal(f.messages.length,0)
  f.setList([{id:'100',name:'A'}]); f.advance(60000);await f.drops.tick();assert.equal(f.messages.length,1)
  f.advance(90000);await f.drops.tick();f.advance(60000);await f.drops.tick()
  assert.equal(f.drops.publicState().drop.phase,'expired');assert.equal(await f.inventory('100'),0)
})

test('Kick requires recent verified Kick web presence; IDs never cross providers',async t=>{
  const f=fixture(t),d=f.create('kick');await d.tick()
  const session={profileId:await twitchIdToUuid('kick:100'),name:'Meri',exp:f.now()+9000000,provider:'kick'}
  d.note(session);f.advance(3600000);d.note({...session,provider:'twitch'});await d.tick();assert.equal(d.publicState().drop,null)
  d.note(session);f.advance(60000);await d.tick();assert.equal(d.publicState().drop.name,'Meri')
  await d.claim({id:'100',at:f.now(),messageId:'kick-event',name:'Meri'})
  assert.equal(await f.inventory('kick:100'),1);assert.equal(await f.inventory('100'),0)
})

test('an old reserved alert cannot reopen after a long server outage',async t=>{
  const f=fixture(t);await f.drops.tick();f.advance(3600000);await f.drops.tick();f.advance(7200000);f.setLive(false)
  await f.create().tick();assert.equal(f.drops.publicState().drop,null);assert.equal(f.messages.length,1)
})

test('when claim mode is configured, attendance does not also grant an unattended pack',async t=>{
  const f=fixture(t), key=await twitchIdToUuid('100')
  const engine=createRaidEngine({DB:createSqliteD1(f.db),PIRSTALE_DROP_PROVIDER:'twitch'})
  f.db.prepare('INSERT INTO profiles VALUES (?,?,?)').run(key,JSON.stringify({watchMs:3599999}),Date.now())
  f.db.prepare('INSERT INTO attendance VALUES (?,?)').run(key,Date.now()-40000)
  const result=await engine.handleRequest({method:'POST',query:new URLSearchParams('attendance=1'),input:{profile:key}})
  assert.deepEqual(result.body.heroPackInventory,{})
})
