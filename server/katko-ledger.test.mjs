import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { DatabaseSync } from 'node:sqlite'
import { migrate43 } from './katko43/migrate.mjs'
import { purchase42, reward42, wallet } from './katko43/packs.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

function state(t) {
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const root=new URL('../migrations/',import.meta.url)
  for(const name of readdirSync(root).filter(n=>n.endsWith('.sql')&&n<'0006').sort())db.exec(readFileSync(new URL(name,root),'utf8'))
  const owner=randomUUID(), other=randomUUID()
  const original=JSON.stringify({gold:2,heroes:[{hero:{id:randomUUID(),name:'Arkistokortti'}}]})
  for (const id of [owner,other])db.prepare('INSERT INTO profiles VALUES(?,?,?)').run(id,original,0)
  for(let n=0;n<2;n++)migrate43(db)
  for(const row of db.prepare('SELECT data FROM profiles').all())assert.equal(row.data,original)
  const insert=(p,season,path,ends)=>db.prepare('INSERT INTO katko42_seasons VALUES(?,?,1,?)').run(p,season,JSON.stringify({terms42:{ends},chronicle:{path,done:{}}}))
  const done=(p,season)=>JSON.parse(db.prepare('SELECT game FROM katko42_seasons WHERE owner=? AND season=?').get(p,season).game).chronicle.done
  return {db,owner,other,insert,done}
}

test('Tilipakka: vain onnistunut, ensimmäinen saanti edistää kuluvan kauden opasta',t=>{
  const {db,owner,other,insert,done}=state(t)
  insert(owner,1,43,100);insert(other,1,43,200)
  db.exec('UPDATE katko43_season SET number=2')
  assert.equal(reward42(db,owner,'raid','r1',100,()=>0),'Beast')
  assert.deepEqual(done(owner,1),{})
  insert(owner,2,43,200)
  assert.equal(reward42(db,owner,'raid','r1',110,()=>{throw Error('Ei uusintaa')}),'Beast')
  assert.equal(reward42(db,owner,'quest','q1',120,()=>.99),null)
  assert.deepEqual(done(owner,2),{})
  const result=purchase42(db,owner,125,{action:randomUUID(),kind:'Soldier'})
  assert.equal(result.katkoPack,'Soldier')
  assert.deepEqual(done(owner,2),{pack:true});assert.deepEqual(done(other,1),{})
  assert.deepEqual(wallet(db,owner),{Beast:1,Soldier:1})
  assert.equal(JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(owner).data).gold,1)
})

test('Epäonnistunut tilitapahtuma peruu pakan, palkintomerkinnän ja kultaveloituksen yhdessä',t=>{
  const {db,owner,insert,done}=state(t)
  insert(owner,1,43,200)
  db.exec('BEGIN IMMEDIATE')
  purchase42(db,owner,10,{action:randomUUID(),kind:'Beast'})
  assert.deepEqual(done(owner,1),{pack:true})
  db.exec('ROLLBACK')
  assert.deepEqual(done(owner,1),{});assert.deepEqual(wallet(db,owner),{Beast:0,Soldier:0})
  assert.equal(JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(owner).data).gold,2)
})