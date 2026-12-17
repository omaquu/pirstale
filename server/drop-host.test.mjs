import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { once } from 'node:events'
import { createServer } from 'node:net'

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
  const result=await call('drops');assert.equal(result.status,200)
  assert.equal(result.headers.get('cache-control'),'no-store');const json=await result.json();assert.equal(json.drop,null);assert.ok(Number.isInteger(json.now))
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
