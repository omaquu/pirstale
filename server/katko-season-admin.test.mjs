import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { createKatko43 } from './katko43/adapter.mjs'
import { createSeasonAdmin } from './katko43/season-admin.mjs'
import { createServerUpdater } from './server-update.mjs'

function setup(t, unavailable=false) {
  const dir=mkdtempSync(join(tmpdir(),'katko-season-'))
  const path=join(dir,'world.sqlite'), db=new DatabaseSync(path)
  t.after(()=>{ db.close(); rmSync(dir,{recursive:true,force:true}) })
  const migrations=new URL('../migrations/',import.meta.url)
  for(const name of readdirSync(migrations).filter(n=>n.endsWith('.sql')).sort()) {
    db.exec(readFileSync(new URL(name,migrations),'utf8'))
  }
  const env={PIRSTALE_ADMIN_TOKEN:randomUUID(),PIRSTALE_KATKO43:'1',PIRSTALE_UPDATE_TRIGGER_FILE:join(dir,'trigger'),PIRSTALE_UPDATE_STATUS_FILE:join(dir,'status')}
  env.katko43=createKatko43(db,env)
  const seasonAdmin=createSeasonAdmin(db,env,unavailable?join(path,'bad'):path)
  const updater=createServerUpdater({env,seasonAdmin})
  const request=(body,token=env.PIRSTALE_ADMIN_TOKEN,route='admin_katko_season=1')=>updater.handle(
    new Request('http://localhost/api/workshop/table?'+route,{
      headers:{'X-Pirstale-Admin':token,'Content-Type':'application/json'},
      method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
    }),{})
  return {db,dir,request,env,read:async()=>(await request(null,undefined,'server_update=1')).json()}
}
const advance={expected:1,confirmation:'VAIHDA 1'}

test('Owner only, typed exact season, verified backup and just one winner',async t=>{
  const {request,dir,read,env}=setup(t)
  assert.deepEqual((await read()).katkoSeason,{number:1,strategy:false})
  assert.equal((await request(advance,'')).status,403)
  assert.equal((await request(advance,randomUUID())).status,403)
  assert.equal((await request({...advance,confirmation:'VAIHDA 2'})).status,400)
  assert.equal((await request({...advance,force:true})).status,400)
  assert.equal((await request(advance,undefined,'admin_katko_season=1&server_update=1')).status,400)
  const results=await Promise.all([request(advance),request(advance)])
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
  assert.deepEqual((await read()).katkoSeason,{number:2,strategy:true})
  assert.equal((await request(advance)).status,409)
  assert.equal(existsSync(env.PIRSTALE_UPDATE_TRIGGER_FILE),false)
  const copies=readdirSync(dir).filter(n=>n.startsWith('season-1-'))
  assert.equal(copies.length,1)
  const before=new DatabaseSync(join(dir,copies[0],'before.sqlite'),{readOnly:true})
  try { assert.equal(before.prepare('SELECT number FROM katko43_season').get().number,1) } finally {before.close()}
})

test('A season change blocks deployment without reporting a deployment in progress',async t=>{
  const {request,read}=setup(t)
  const [change,during,deploy]=await Promise.all([
    request(advance),read(),request({},undefined,'server_update=1'),
  ])
  assert.equal(during.running,false)
  assert.equal(during.seasonChanging,true)
  assert.equal(deploy.status,409)
  assert.equal(change.status,200)
  const after=await read()
  assert.equal(after.seasonChanging,false)
  assert.equal(after.running,false)
})

test('No season change on failed backup, disabled Kätkö, or during update',async t=>{
  const {request,read,env}=setup(t,true)
  assert.equal((await request(advance)).status,500)
  env.PIRSTALE_KATKO43='0'
  assert.equal((await request(advance)).status,503)
  env.PIRSTALE_KATKO43='1'
  assert.equal((await request({},undefined,'server_update=1')).status,202)
  assert.equal((await request(advance)).status,409)
  assert.deepEqual((await read()).katkoSeason,{number:1,strategy:false})
})
