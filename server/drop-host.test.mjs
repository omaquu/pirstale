import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { createHmac } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { twitchIdToUuid } from '../worker/workshop-api.ts'

test('hosted drop endpoint is public and read-only; chat and HTTP claim injection disabled by default', {timeout:14000}, async t=>{
  const dir=mkdtempSync(join(tmpdir(),'drop-test-'))
  const path=join(dir,'copy.sqlite'),db=new DatabaseSync(path)
  const migrations=new URL('../migrations/',import.meta.url)
  for(const name of readdirSync(migrations).sort()) db.exec(readFileSync(new URL(name,migrations),'utf8'))
  db.close()
  const socket=createServer();socket.listen(0,'127.0.0.1');await once(socket,'listening')
  const port=socket.address().port;await new Promise(r=>socket.close(r))
  const host=spawn(process.execPath,['server/hosted-api.mjs'],{env:{PORT:String(port),PIRSTALE_SQLITE_PATH:path,PIRSTALE_ALLOWED_ORIGINS:'https://omaquu.github.io',PIRSTALE_ADMIN_TOKEN:'secret-test-token',SystemRoot:process.env.SystemRoot??''},stdio:['ignore','pipe','inherit']})
  t.after(async()=>{if(host.exitCode===null){const exited=once(host,'exit');host.kill();await exited}rmSync(dir,{recursive:true,force:true})})
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('host exited')})])
  const call=(path,method='GET',origin='https://omaquu.github.io',extra={})=>fetch(`http://127.0.0.1:${port}/api/${path}`,{method,headers:{Origin:origin,...extra}})
  const status=await call('katko43/status')
  assert.equal(status.status,200)
  assert.deepEqual(await status.json(),{enabled:false})
  assert.equal(status.headers.get('cache-control'),'no-store')
  assert.equal((await call('katko43/status','POST')).status,405)
  assert.equal((await call('katko43/status','OPTIONS')).status,204)
  assert.equal((await call('katko43/status','GET','https://invalid.example')).status,403)
  const result=await call('drops');assert.equal(result.status,200)
  assert.equal(result.headers.get('cache-control'),'no-store');const json=await result.json();assert.equal(json.drop,null);assert.ok(Number.isInteger(json.now))
  const dropPreflight=await call('workshop/table?drops=1','OPTIONS','https://omaquu.github.io',{'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'})
  assert.equal(dropPreflight.status,204)
  assert.equal(dropPreflight.headers.get('access-control-allow-origin'),'https://omaquu.github.io')
  assert.equal((await call('drops?claim=1','POST')).status,405)
  assert.equal((await call('drops','GET','https://invalid.example')).status,403)
  for (const p of ['twitch','kick']) assert.equal((await call('chat/'+p,'POST')).status,404)
  // Admin manual lootbox trigger + server-update via /api/workshop/table (Cloudflare Tunnel compatible)
  const preflight=await call('workshop/table?admin_drop=1','OPTIONS');assert.equal(preflight.status,204)
  assert.equal(preflight.headers.get('access-control-allow-origin'),'https://omaquu.github.io')
  assert.equal((await call('workshop/table?admin_drop=1','POST')).status,403)
  const triggered=await call('workshop/table?admin_drop=1','POST','https://omaquu.github.io',{'X-Pirstale-Admin':'secret-test-token'})
  assert.equal(triggered.status,200)
  assert.equal((await triggered.json()).drop.phase,'open')
  assert.equal((await (await call('drops')).json()).drop.phase,'open')
  assert.equal((await (await call('workshop/table?drops=1')).json()).drop.phase,'open')
  assert.equal((await call('workshop/table?server_update=1','OPTIONS')).status,204)
  assert.equal((await call('workshop/table?server_update=1','GET')).status,403)
  const upd=await call('workshop/table?server_update=1','GET','https://omaquu.github.io',{'X-Pirstale-Admin':'secret-test-token'})
  assert.equal(upd.status,200)
  assert.equal(typeof (await upd.json()).configured,'boolean')
})

test('hosted starter chest requires login, grants once per Twitch/Kick UUID, and deduplicates with chat !join', {timeout:14000}, async t=>{
  const dir=mkdtempSync(join(tmpdir(),'starter-test-'))
  const path=join(dir,'copy.sqlite'),db=new DatabaseSync(path)
  const migrations=new URL('../migrations/',import.meta.url)
  for(const name of readdirSync(migrations).sort()) db.exec(readFileSync(new URL(name,migrations),'utf8'))
  const kickUuid=await twitchIdToUuid('kick:777666')
  const chatHero={id:'chat-hero-1',name:'Sointu',tier:0,prefix:1,suffix:2,skill:'',affinity:'Taikuri',packId:'usvavala'}
  db.prepare('INSERT INTO profiles(id,data,updated_at) VALUES(?,?,?)').run(
    kickUuid,
    JSON.stringify({
      player:'KickKatsoja',
      starterChestClaimed:true,
      active:chatHero.id,
      heroes:[{hero:chatHero,draft:{player:'KickKatsoja',weapon:null,background:'moon',parts:{wings:null,clothing:null,ears:null,glasses:null,tail:null},hero:chatHero},condition:{wounds:0,spent:0,fallen:false,generation:1,ult:0,repairingRounds:0}}],
    }),
    Date.now(),
  )
  db.close()

  const secret='starter-test-session-secret'
  const sign=(profileId,name,provider='twitch')=>{
    const payload=Buffer.from(JSON.stringify({profileId,name,provider,exp:Date.now()+60000})).toString('base64url')
    const sig=createHmac('sha256',secret).update(payload).digest('base64url')
    return `Player ${payload}.${sig}`
  }
  const socket=createServer();socket.listen(0,'127.0.0.1');await once(socket,'listening')
  const port=socket.address().port;await new Promise(r=>socket.close(r))
  const host=spawn(process.execPath,['server/hosted-api.mjs'],{env:{PORT:String(port),PIRSTALE_SQLITE_PATH:path,PIRSTALE_ALLOWED_ORIGINS:'https://omaquu.github.io',PIRSTALE_KATKO43:'1',PLAYER_SESSION_SECRET:secret,SystemRoot:process.env.SystemRoot??''},stdio:['ignore','pipe','inherit']})
  t.after(async()=>{if(host.exitCode===null){const exited=once(host,'exit');host.kill();await exited}rmSync(dir,{recursive:true,force:true})})
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('host exited')})])

  const call=(sub,method='GET',extra={})=>fetch(`http://127.0.0.1:${port}/api/${sub}`,{method,headers:{Origin:'https://omaquu.github.io',...extra}})

  const ready=await call('katko43/status')
  assert.deepEqual(await ready.json(),{enabled:true})
  assert.equal(ready.headers.get('access-control-allow-origin'),'https://omaquu.github.io')
  const sync=await fetch(`http://127.0.0.1:${port}/api/workshop/table?katko43=1`,{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:sign(kickUuid,'KickKatsoja','kick')},
    body:JSON.stringify({op:'sync',args:{}}),
  })
  assert.equal(sync.status,200)
  const result=await sync.json()
  assert.equal(result.g,null)
  assert.equal(result.leaders[0].instance,chatHero.id)
  assert.equal(result.needHeroes,1)
  // Logged-out visitor cannot claim starter chest
  assert.equal((await call('workshop/table?claim_starter_chest=1','POST')).status,401)

  // New Twitch account claims Starter Chest via web once, second attempt is blocked (409)
  const twitchUuid=await twitchIdToUuid('999888')
  const twitchAuth=sign(twitchUuid,'UusiTwitch','twitch')
  const before=await (await call(`workshop/table?profile=${twitchUuid}`,'GET',{Authorization:twitchAuth})).json()
  assert.equal(before.starterChestClaimed,false)
  assert.equal(before.heroes.length,0)

  const claimed=await call('workshop/table?claim_starter_chest=1','POST',{Authorization:twitchAuth})
  assert.equal(claimed.status,200)
  const claimedBody=await claimed.json()
  assert.equal(claimedBody.ok,true)
  assert.equal(claimedBody.hero.tier,0)
  assert.equal(claimedBody.hero.packId,'usvavala')

  const after=await (await call(`workshop/table?profile=${twitchUuid}`,'GET',{Authorization:twitchAuth})).json()
  assert.equal(after.starterChestClaimed,true)
  assert.equal(after.heroes.length,1)
  assert.equal(after.heroes[0].hero.id,claimedBody.hero.id)

  const duplicate=await call('workshop/table?claim_starter_chest=1','POST',{Authorization:twitchAuth})
  assert.equal(duplicate.status,409)

  // Kick viewer who already received Starter Chest via chat !join sees the exact same card after web login & cannot claim a 2nd one
  const kickAuth=sign(kickUuid,'KickKatsoja','kick')
  const kickProfile=await (await call(`workshop/table?profile=${kickUuid}`,'GET',{Authorization:kickAuth})).json()
  assert.equal(kickProfile.starterChestClaimed,true)
  assert.equal(kickProfile.heroes.length,1)
  assert.equal(kickProfile.heroes[0].hero.id,'chat-hero-1')
  assert.equal((await call('workshop/table?claim_starter_chest=1','POST',{Authorization:kickAuth})).status,409)
})
