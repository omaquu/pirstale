import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { backup, DatabaseSync } from 'node:sqlite'
import { createRaidEngine, workshopRequest } from '../worker/workshop-api.ts'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { createKatko43 } from './katko43/adapter.mjs'
import { migrate43 } from './katko43/migrate.mjs'
import { SPEAR43 as spear } from '../src/katko/recruit43.mjs'
import { MAP51, startSites } from '../src/katko/land.mjs'
import { station37 } from '../src/katko/nav37.mjs'

// Oikea Workshop-käsittelijä, ei HTTP-palvelinta eikä yhteyttä mihinkään osoitteeseen.
function rehearsal(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const dir = new URL('../migrations/', import.meta.url)
  for (const file of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '0006').sort()) {
    db.exec(readFileSync(new URL(file, dir), 'utf8'))
  }
  migrate43(db)
  const secret = randomBytes(32).toString('hex')
  let now = Date.UTC(2026, 2, 27, 11, 45), env, engine
  t.mock.method(Date, 'now', () => now)
  function connect(strategy, enabled = true, database = db) {
    env = { DB:createSqliteD1(database), PLAYER_SESSION_SECRET:secret, PIRSTALE_ADMIN_TOKEN:randomUUID(),
      PIRSTALE_KATKO43:enabled ? '1' : '0', PIRSTALE_KATKO2:strategy ? '1' : '0' }
    env.katko43 = createKatko43(database, env, {clock:() => now})
    engine = createRaidEngine(env)
  }
  connect(false)
  async function player(count = 2) {
    const id = randomUUID()
    const raw = Buffer.from(JSON.stringify({profileId:id, name:'Siirtymäkoe', exp:now + 30*86400000})).toString('base64url')
    const authorization = 'Player '+raw+'.'+createHmac('sha256', secret).update(raw).digest('base64url')
    db.prepare('INSERT INTO profiles VALUES(?,?,?)').run(id, JSON.stringify({gold:100, heroPackInventory:{usvavala:count}}), now)
    async function request(query, input) {
      const headers = {authorization,'content-type':'application/json'}
      if (query === 'admin=1') headers['x-pirstale-admin'] = env.PIRSTALE_ADMIN_TOKEN
      const res = await workshopRequest(new Request('https://local.invalid/api/workshop/table?'+query, {
        method:input ? 'POST' : 'GET', headers,
        body:JSON.stringify(input),
      }), env, engine)
      const data = await res.json()
      if (!res.ok) throw Object.assign(new Error(data.error ?? query), {status:res.status})
      return data
    }
    const post = (query, data) => request(query, {...data,profile:id,action:randomUUID()})
    for (let i=0; i<count; i++) await post('character=1', {packId:'usvavala'})
    const ids = (await request('profile='+id)).heroes.map(row => row.hero.id)
    assert.equal(ids.length, count)
    const call = (op, args = {}) => request('katko43=1', {op,args})
    const enlist = () => call('enlist', {season:1, guardId:ids[0], scoutId:ids[1], action:randomUUID()})
    const turn = (s,k,a,b,action=randomUUID()) => call('turn', {season:s.season,rev:s.g.rev,k,a,b,action})
    return {id,ids,call,enlist,turn,sync:() => call('sync'),sell:heroId => post('economy=1',{kind:'sell',heroId}),
      collect:() => post('hideout=1',{kind:'collect'}),
      openRaid:() => request('admin=1',{action:'open_raid',bossId:'kalma',profile:id})}
  }
  return {db,connect,player,at:time => { assert.ok(time >= now); now = time }}
}

// Klassisen kirjan oikea T2-palkinto: kolme korttia, joista kaksi koulutukseen.
async function classic(ctx, heroes = 2) {
  const p = await ctx.player(heroes)
  const start = await p.enlist()
  assert.ok(!start.g.strategy46)
  const building = await p.turn(start,'upgrade','castle')
  const paid = await p.turn(building,'claim40','castle')
  ctx.at(paid.g.construction.find(c => c.k === 'castle').end)
  const keep = await p.turn(paid,'claim40','keep')
  assert.equal(keep.g.level.castle,2)
  assert.equal(keep.ownedUnits[spear],3)
  const queued = await p.turn(keep,'recruit',spear,2)
  assert.equal(queued.g.drills[0].n,2)
  return {p,queued}
}

test('Siirtymä: viikkovärväys ei saa hävittää kesken olevia koulutuksia', async t => {
  const ctx = rehearsal(t)
  const {p,queued} = await classic(ctx)
  ctx.connect(true)
  const converted = await p.sync()
  assert.deepEqual(converted.g.drills,queued.g.drills)
  const built = await p.turn(converted,'build46',0,1)
  ctx.at(built.g.strategy46.wings[0].end)
  const hired = await p.turn(built,'hire46',spear,1)
  assert.equal(hired.g.ready[spear],1)
  assert.equal(hired.g.drills[0].n,2)
  ctx.at(queued.g.drills[0].next)
  const first = await p.sync()
  assert.equal(first.g.ready[spear],2)
  assert.equal(first.g.drills[0].n,1)
  ctx.at(queued.g.drills[0].end)
  const done = await p.sync()
  assert.deepEqual(done.g.drills,[])
  assert.equal(done.ownedUnits[spear],3)
  ctx.connect(true)
  assert.deepEqual((await p.sync()).g.ready,done.g.ready)
  assert.equal(done.g.ready[spear],3,'Yksi värvätty ja kaksi koulutettua')
})

function saved(db,id) {
  const rows = db.prepare('SELECT * FROM katko42_seasons WHERE owner=?').all(id)
  assert.equal(rows.length,1)
  assert.equal(rows[0].season,1)
  assert.equal(rows[0].version,1)
  return JSON.parse(rows[0].game)
}

function accountRows(db,id) {
  const rows = {profile:db.prepare('SELECT * FROM profiles WHERE id=?').get(id)}
  for (const table of ['katko42_cards','katko43_locks','katko42_transfer','katko42_packs','katko43_wallet','katko42_actions']) {
    rows[table] = db.prepare(`SELECT * FROM ${table} WHERE owner=? ORDER BY 2`).all(id)
  }
  return rows
}

function sameWorld(before,after) {
  for (const key of ['stock','level','plots','construction','towers','walls','heroIds42','bag','ready',
    'posts42','army','troops42','runes','wings','drills','seed','home','at','owners','chronicle','terms42','day','ap']) {
    assert.deepEqual(after[key],before[key],key)
  }
}

async function deploy(ctx,p,queued) {
  ctx.at(queued.g.drills[0].next)
  const deployed = await p.turn(queued,'formation40',[spear])
  assert.equal(deployed.g.troops42[spear],1)
  assert.equal(deployed.g.drills[0].n,1)
  return deployed
}

test('Siirtymä: vanha maailma, tilikirjat, työmaa, retkijoukko ja koulutus säilyvät', async t => {
  const ctx = rehearsal(t), {db} = ctx
  const {p,queued} = await classic(ctx)
  const deployed = await deploy(ctx,p,queued)
  const built = await p.turn(deployed,'build','dock',4)
  assert.equal(built.g.construction[0].k,'dock')
  const order = {action:randomUUID(),kind:'Soldier'}
  await p.call('packShop',order)
  const prior = await p.sync()
  assert.equal(prior.packs.Soldier,1)
  assert.equal(prior.freeUnits[spear],1)
  assert.equal(prior.packOffer.left,0)
  const before = saved(db,p.id), ledger = accountRows(db,p.id)
  assert.deepEqual(ledger.katko43_locks.map(r => r.hero),p.ids.slice().sort())
  migrate43(db)
  ctx.connect(true)
  assert.deepEqual(saved(db,p.id),before)
  assert.deepEqual((await p.call('account')).freeUnits,prior.freeUnits)
  assert.ok(!saved(db,p.id).strategy46)
  const next = await p.sync()
  assert.equal(next.g.strategy46.v,1)
  assert.equal(next.g.strategy46.newBook,false)
  assert.equal(next.g.strategy46.started,before.last)
  assert.equal(next.g.strategy46.daily47.next,before.last+86400000)
  assert.ok(next.g.strategy46.wings.every(w => !w.level && !w.available))
  assert.equal(next.freeUnits[spear],3)
  for (const key of ['seats','packs','gold','packOffer','ownedUnits','season','ends']) assert.deepEqual(next[key],prior[key],key)
  sameWorld(before,saved(db,p.id))
  assert.deepEqual(accountRows(db,p.id),ledger)
  await assert.rejects(p.sell(p.ids[0]),{status:409})
  await assert.rejects(p.turn(next,'recruit',spear,1),{status:409})
  const replay = await p.call('packShop',order)
  assert.equal(replay.replay,true)
  assert.deepEqual(replay.packs,prior.packs)
  await assert.rejects(p.call('packShop',{...order,kind:'Beast'}),{status:409})
  assert.deepEqual(accountRows(db,p.id),ledger)
  ctx.connect(true)
  const reloaded = await p.sync()
  sameWorld(before,reloaded.g)
  assert.deepEqual(reloaded.g.strategy46,next.g.strategy46)
  const dock = before.construction[0], training = before.drills[0]
  for (const end of [...new Set([dock.end,training.end])].sort((a,b) => a-b)) {
    ctx.at(end-1)
    const pending = await p.sync()
    if (end === dock.end) assert.deepEqual(pending.g.construction,before.construction)
    if (end === training.end) assert.equal(pending.g.ready[spear],1)
    ctx.at(end)
    const finished = await p.sync()
    if (end === dock.end) {
      assert.equal(finished.g.level.dock,1)
      assert.deepEqual(finished.g.construction,[])
    }
    if (end === training.end) {
      assert.equal(finished.g.ready[spear],2)
      assert.equal(finished.g.troops42[spear],1)
      assert.deepEqual(finished.g.drills,[])
    }
  }
  ctx.at(next.g.strategy46.daily47.next-1)
  assert.equal((await p.sync()).g.day,before.day)
  ctx.at(next.g.strategy46.daily47.next)
  for (let i=0; i<2; i++) assert.equal((await p.sync()).g.day,before.day+1)
  assert.equal(saved(db,p.id).ready[spear],2)
})

async function siege(ctx) {
  const {db} = ctx
  const {p,queued} = await classic(ctx,3)
  const ready = await deploy(ctx,p,queued)
  // Vain lähestymisruutu asetetaan suoraan, ei taistelua tai sen lopputulosta.
  const fort = startSites(ready.g.seed).find(s => s.kind === 'fort' && s.id !== ready.g.home)
  const pos = station37(ready.g,fort.id)
  db.prepare("UPDATE katko42_seasons SET game=json_set(game,'$.at',?) WHERE owner=?").run(pos,p.id)
  const attack = await p.turn(ready,'fight',fort.id)
  const spare = p.ids[2]
  assert.equal(attack.g.battle.siege.guardId43,spare)
  const locks = accountRows(db,p.id).katko43_locks
  assert.equal(locks.length,3)
  ctx.connect(true)
  const next = await p.sync()
  assert.equal(next.g.strategy46.v,1)
  assert.deepEqual(next.g.battle,attack.g.battle)
  assert.deepEqual(accountRows(db,p.id).katko43_locks,locks)
  await assert.rejects(p.sell(spare),{status:409})
  return {p,spare,queued,attack,next}
}

test('Siirtymä: piiritys jatkuu ja ylimääräinen sankarilukko vapautuu vasta vetäytyessä', async t => {
  const ctx = rehearsal(t), {db} = ctx
  const {p,spare,queued,attack} = await siege(ctx)
  ctx.at(queued.g.drills[0].end)
  ctx.connect(true)
  const mid = await p.sync()
  assert.deepEqual(mid.g.battle,attack.g.battle)
  assert.equal(mid.g.ready[spear],2)
  const left = await p.turn(mid,'retreat')
  assert.equal(left.g.battle,null)
  assert.equal((await p.sync()).g.battle,null)
  assert.deepEqual(accountRows(db,p.id).katko43_locks.map(r => r.hero),p.ids.slice(0,2).sort())
  await p.sell(spare)
  await assert.rejects(p.sell(p.ids[1]),{status:409})
})

test('Siirtymä: klassisen piirityksen voi pelata loppuun ja ladata tuloksen uudelleen', async t => {
  const ctx = rehearsal(t)
  const {p,next} = await siege(ctx)
  let state = next
  for (let i=0; i<500 && !state.g.battle.result; i++) state = await p.turn(state,'auto')
  assert.ok(state.g.battle.result)
  assert.ok(state.g.battle.summary38)
  ctx.connect(true)
  const loaded = await p.sync()
  assert.deepEqual(loaded.g.battle,state.g.battle)
  assert.deepEqual(loaded.g.ready,state.g.ready)
  assert.deepEqual(loaded.g.stock,state.g.stock)
  assert.deepEqual(loaded.packs,state.packs)
  assert.deepEqual(loaded.ownedUnits,next.ownedUnits)
})

test('Siirtymä: raidipaikka säilyy, koulutus ei enää varaa kopioita, raidikorttia ei voi sitoa tähteen', async t => {
  const ctx = rehearsal(t), {db} = ctx
  const {p} = await classic(ctx)
  await p.openRaid()
  const raid = {action:randomUUID(),unit:spear}
  const joined = await p.call('unitJoin',raid)
  assert.equal(joined.freeUnits[spear],0)
  const seats = () => JSON.parse(db.prepare("SELECT data FROM table_state WHERE id='main'").get().data).round.slots
  const original = seats()
  assert.equal(original[0].draft.hero.katkoUnit,spear)
  ctx.connect(true)
  const s = await p.sync()
  assert.equal(s.ownedUnits[spear],3)
  assert.equal(s.freeUnits[spear],2)
  assert.equal(s.g.raidLocks46[spear],1)
  assert.ok(!Object.hasOwn(saved(db,p.id),'raidLocks46'))
  await assert.rejects(p.turn(s,'star46',spear,2),{status:409,message:/bossiraidiin/})
  assert.equal((await p.call('unitJoin',raid)).replay,true)
  assert.deepEqual(seats(),original)
})

test('Siirtymä: vanhan tyhjän albumin täydennys ja uuden tilin aloitus vain kerran', async t => {
  const ctx = rehearsal(t), {db} = ctx
  const old = await ctx.player()
  const initial = await old.enlist()
  assert.equal(initial.ownedUnits[spear],0)
  ctx.connect(true)
  const converted = await old.sync()
  assert.equal(converted.ownedUnits[spear],1)
  assert.deepEqual(converted.g.stock,initial.g.stock)
  assert.equal(converted.g.seed,initial.g.seed)
  assert.ok(converted.g.seed < MAP51)
  assert.equal(converted.g.strategy46.newBook,false)
  const short = await ctx.player(1)
  const empty = await short.sync()
  assert.equal(empty.g,null)
  assert.equal(empty.needHeroes,1)
  await assert.rejects(short.enlist(),{status:409})
  assert.equal(accountRows(db,short.id).katko43_locks.length,0)
  const fresh = await ctx.player()
  const pre = await fresh.sync()
  assert.equal(pre.g,null)
  assert.equal(pre.strategyMode51,true)
  assert.ok(pre.ownedUnits.every(n => n===0))
  const start = await fresh.enlist()
  assert.equal(start.g.strategy46.newBook,true)
  assert.ok(start.g.seed >= MAP51)
  assert.equal(start.g.level.castle,1)
  const {gold,ore,crystal,food} = start.g.stock
  assert.deepEqual({gold,ore,crystal,food},{gold:300,ore:60,crystal:8,food:120})
  assert.equal(start.ownedUnits[spear],1)
  assert.ok(start.g.ready.every(n => n===0))
  assert.equal(start.gold,pre.gold)
  await assert.rejects(fresh.enlist(),{status:409})
  migrate43(db)
  ctx.connect(true)
  for (const [p,s] of [[old,converted],[fresh,start]]) {
    const again = await p.sync()
    assert.deepEqual(again.ownedUnits,s.ownedUnits)
    assert.deepEqual(again.seats,s.seats)
    assert.deepEqual(again.g.stock,s.g.stock)
    assert.equal(accountRows(db,p.id).katko43_locks.length,2)
  }
})

test('Siirtymä: vanha työmaa ja T2-palkinto, strategian kello alkaa vasta ensimmäisestä onnistumisesta', async t => {
  const ctx = rehearsal(t), {db} = ctx
  const p = await ctx.player()
  const start = await p.enlist()
  const build = await p.turn(start,'upgrade','castle')
  const paid = await p.turn(build,'claim40','castle')
  const deadline = paid.g.construction[0].end
  ctx.connect(true)
  ctx.at(deadline-1)
  await assert.rejects(p.turn(paid,'endday'),{status:409})
  assert.ok(!saved(db,p.id).strategy46)
  const s = await p.sync()
  assert.equal(s.g.strategy46.foundedAt51,deadline-1)
  assert.equal(s.g.strategy46.daily47.next,deadline-1+86400000)
  assert.deepEqual(s.g.construction,paid.g.construction)
  assert.equal(s.g.level.castle,1)
  assert.equal(s.ownedUnits[spear],1)
  ctx.at(deadline)
  const action = randomUUID()
  const claim = () => p.turn(s,'claim40','keep',undefined,action)
  const keep = await claim()
  assert.equal(keep.g.level.castle,2)
  assert.equal(keep.ownedUnits[spear],3)
  assert.equal(keep.g.chronicle.spears43,2)
  assert.equal((await claim()).replay,true)
  await assert.rejects(p.turn(keep,'claim40','keep'),{status:409})
  assert.equal((await p.sync()).ownedUnits[spear],3)
})

test('Siirtymä: epäonnistunut ensimmäinen tallennus peruuntuu, alkuperäinen kuitti voi käynnistää siirron', async t => {
  const ctx = rehearsal(t), {db} = ctx
  const p = await ctx.player()
  const args = {action:randomUUID(),season:1,guardId:p.ids[0],scoutId:p.ids[1]}
  await p.call('enlist',args)
  const before = saved(db,p.id), ledger = accountRows(db,p.id)
  ctx.connect(true)
  db.exec(`CREATE TEMP TRIGGER keskeytys AFTER UPDATE ON katko42_seasons
    WHEN json_extract(NEW.game,'$.strategy46.v')=1 BEGIN SELECT RAISE(ABORT,'siirtymäkeskeytys'); END`)
  await assert.rejects(p.sync(),{status:500})
  assert.deepEqual(saved(db,p.id),before)
  assert.deepEqual(accountRows(db,p.id),ledger)
  db.exec('DROP TRIGGER keskeytys')
  const replay = await p.call('enlist',args)
  assert.equal(replay.replay,true)
  assert.equal(saved(db,p.id).strategy46.v,1)
  assert.equal(replay.ownedUnits[spear],1)
  const after = accountRows(db,p.id)
  assert.deepEqual(after.katko42_actions,ledger.katko42_actions)
  assert.deepEqual(after.katko42_transfer,ledger.katko42_transfer)
  assert.deepEqual(after.katko43_locks,ledger.katko43_locks)
})

test('Palautus: 2-lippu ei peru siirtoa, 43-huoltotila suojaa lukot, varmistus toimii erillään', async t => {
  const ctx = rehearsal(t), {db} = ctx
  const {p,queued} = await classic(ctx)
  const before = accountRows(db,p.id)
  const dir = mkdtempSync(join(tmpdir(),'katko52-'))
  const path = join(dir,'ennen.sqlite')
  try {
    await backup(db,path)
    ctx.connect(true)
    const converted = await p.sync()
    assert.equal(converted.g.strategy46.v,1)
    const raised = await p.turn(converted,'star46',spear,2)
    assert.equal(raised.freeUnits[spear],1)
    ctx.connect(false)
    const still = await p.sync()
    assert.equal(still.g.strategy46.stars[spear],2)
    await assert.rejects(p.turn(still,'endday'),{status:409})
    const newPlayer = await ctx.player()
    assert.ok(!(await newPlayer.enlist()).g.strategy46)
    const migrated = saved(db,p.id), after = accountRows(db,p.id)
    ctx.connect(false,false)
    await assert.rejects(p.sync(),{status:503})
    await assert.rejects(p.sell(p.ids[1]),{status:409})
    await assert.rejects(p.collect(),{status:409})
    assert.deepEqual(saved(db,p.id),migrated)
    assert.deepEqual(accountRows(db,p.id),after)
    const copy = new DatabaseSync(path)
    try {
      assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
      assert.deepEqual(copy.prepare('PRAGMA foreign_key_check').all(),[])
      assert.deepEqual(accountRows(copy,p.id),before)
      ctx.connect(false,true,copy)
      const restored = await p.sync()
      assert.ok(!restored.g.strategy46)
      sameWorld(queued.g,restored.g)
      assert.deepEqual(restored.freeUnits,queued.freeUnits)
      assert.equal(copy.prepare('SELECT id FROM profiles WHERE id=?').get(newPlayer.id),undefined)
      ctx.at(queued.g.drills[0].end)
      assert.equal((await p.sync()).g.ready[spear],2)
    } finally { copy.close() }
    assert.deepEqual(saved(db,p.id),migrated)
  } finally { rmSync(dir,{recursive:true,force:true}) }
})