import test from 'node:test'
import { advanceSeason43 } from './katko43/season.mjs'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID, randomBytes, createHmac } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { createRaidEngine, workshopRequest } from '../worker/workshop-api.ts'
import { createKatko43 } from './katko43/adapter.mjs'
import { createSqliteD1 } from './sqlite-d1.mjs'

import { addCopies42 as grant46 } from './katko43/drops.mjs'
const epoch = Date.UTC(2026, 0, 1)
function setup(t, config = {}) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const migrations = new URL('../migrations/', import.meta.url)
  for (const f of readdirSync(migrations).filter(f => f.endsWith('.sql')).sort()) {
    if (!config.unmigrated || f < '0006') db.exec(readFileSync(new URL(f, migrations), 'utf8'))
  }
  const secret = randomBytes(32).toString('hex')
  let now = epoch, engine
  const env = { DB:createSqliteD1(db), PLAYER_SESSION_SECRET:secret, onRaidNotice:config.onRaidNotice }
  function connect(enabled = true) {
    env.PIRSTALE_KATKO2 = config.strategy ? '1' : '0'
    env.PIRSTALE_KATKO43 = enabled ? '1' : '0'
    env.katko43 = createKatko43(db,env,{clock:()=>now,random:config.random})
    engine = createRaidEngine(env)
  }
  connect(!config.off)
  async function request(token, query, input, method = input ? 'POST' : 'GET') {
    const response = await workshopRequest(new Request('https://local.invalid/api/workshop/table?'+query, {
      method, headers:{authorization:token, 'content-type':'application/json'},
      body:input ? JSON.stringify(input) : undefined,
    }),env,engine)
    const body = await response.text()
    const data = body ? JSON.parse(body) : {}
    if (!response.ok) throw Object.assign(new Error(data.error || query), {status:response.status})
    return data
  }
  function player(data = {}) {
    const id = randomUUID()
    const raw = Buffer.from(JSON.stringify({profileId:id, name:'Koepelaaja', exp:Date.now()+60000})).toString('base64url')
    const token = 'Player '+raw+'.'+createHmac('sha256',secret).update(raw).digest('base64url')
    db.prepare('INSERT INTO profiles VALUES(?,?,?)').run(id,JSON.stringify({gold:100,...data}),now)
    const call = (op,args = {}) => request(token,'katko43=1',{op,args})
    const post = (q,input,method) => request(token,q,{...input,profile:id},method)
    const open = packId => post('character=1',{action:randomUUID(),packId})
    const stored = () => JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(id).data)
    const profile = () => request(token,'profile='+id)
    const enlist = (guardId,scoutId,season=1) => call('enlist',{action:randomUUID(),season,guardId,scoutId})
    return {id, token, call, post, open, stored, profile, enlist}
  }
  return {db,player,request,connect,setTime:v=>now=v,reconcile:()=>engine.reconcile(now)}
}

test('Oletuksena pois päältä myös ilman migraatiota', async t => {
  const {player} = setup(t,{off:true,unmigrated:true})
  const p = player()
  await assert.rejects(p.call('sync'),{status:503})
  assert.equal((await p.profile()).gold,100)
})

async function owners(player,n=3,other={}) {
  const p = player({heroPackInventory:{usvavala:n},...other})
  for(let i=0;i<n;i++) await p.open('usvavala')
  p.ids=p.stored().heroes.map(row=>row.hero.id)
  return p
}

test('Liittyminen vaatii voimassa olevan kauden myös ennen ensimmäistä linnaa',async t=>{
  const {db,player,setTime}=setup(t)
  const p=await owners(player,2), [guardId,scoutId]=p.ids
  const {season,ends}=await p.call('sync')
  const args={action:randomUUID(),guardId,scoutId}
  await assert.rejects(p.call('enlist',args),{status:409})
  assert.equal(ends,null)
  setTime(epoch+366*DAY)
  assert.equal((await p.call('sync')).season,season)
  advanceSeason43(db,season)
  await assert.rejects(p.call('enlist',{...args,season}),{status:409})
  assert.equal(db.prepare('SELECT * FROM katko42_transfer').get(),undefined)
  assert.equal(db.prepare('SELECT * FROM katko42_actions').get(),undefined)
  const next=await p.call('sync')
  assert.equal(next.g,null)
  assert.equal((await p.call('enlist',{...args,season:next.season})).season,season+1)
})

test('Omat fyysiset kortit, ei automaattista aloitusta eikä tunnusten vaihtoa',async t=>{
  const {db,player,request}=setup(t)
  const p=await owners(player), q=await owners(player,1)
  await assert.rejects(request('', 'katko43=1',{op:'sync'}),{status:401})
  await assert.rejects(p.call('sync',{profile:q.id}),{status:400})
  const empty=await q.call('sync')
  assert.equal(empty.g,null)
  assert.equal(empty.needHeroes,1)
  assert.equal(empty.leaders.length,1)
  const pre=await p.call('sync')
  assert.equal(pre.g,null)
  assert.equal(pre.needHeroes,0)
  assert.equal(pre.version,'43')
  assert.equal(db.prepare('SELECT count(*) n FROM katko42_seasons').get().n,0)
  const [a,b,c]=p.ids
  await assert.rejects(p.enlist(a,a),{status:409})
  await assert.rejects(p.enlist(a,q.ids[0]),{status:409})
  const start=await p.enlist(c,a)
  assert.equal(start.seats[0].guard,c)
  assert.equal(start.seats[0].scout,a)
  assert.equal(start.leaders[start.g.leader].instance,a)
  assert.equal(start.leaders[start.g.leader].draft.hero.id,a)
  await assert.rejects(p.enlist(b,c),{status:409})
  db.prepare('INSERT INTO player_bans VALUES(?,?,?)').run(p.id,'Koepelaaja',epoch)
  await assert.rejects(p.call('sync'),{status:403})
})

import { campaignCards } from '../src/katko/force35.mjs'
import { startSites } from '../src/katko/land.mjs'
import { station37 } from '../src/katko/nav37.mjs'
import { DAY } from '../src/katko/economy42.mjs'
const order=kind=>({action:randomUUID(),kind})
const turn=(p,s,k,a,b)=>p.call('turn',{season:s.season,rev:s.g.rev,action:randomUUID(),k,a,b})

// Buy until a second real copy is available. One more draw than the whole
// Soldier catalogue guarantees a duplicate regardless of the pack RNG.
async function purchaseRecruit(p,setTime) {
  const seen=new Set(), size=campaignCards.filter(c=>c.kind==='Soldier').length
  for(let day=0;day<=Math.floor(size/3);day++) {
    setTime(epoch+day*DAY)
    await p.call('packShop',order('Soldier'))
    const opened=await p.call('openPack',order('Soldier'))
    for (const id of opened.picks) {
      if (seen.has(id)) return id
      seen.add(id)
    }
  }
  assert.fail('Toista sotilaskorttia ei löytynyt.')
}

async function besiege(ctx) {
  const {db,player,setTime}=ctx
  const p=await owners(player),[guard,scout,spare]=p.ids
  const unit=await purchaseRecruit(p,setTime)
  const start=await p.enlist(guard,scout)
  const queued=await turn(p,start,'recruit',unit,1)
  await assert.rejects(turn(p,queued,'formation40',[unit]),{status:409})
  setTime(queued.g.drills[0].end)
  const ready=await turn(p,queued,'formation40',[unit])
  assert.equal(ready.g.troops42[unit],1)
  // Only the encounter position is a fixture. Use a generated hostile fort,
  // its legal approach and the real signed fight with the trained unit.
  const fort=startSites(ready.g.seed).find(site=>site.kind==='fort')
  const at=station37(ready.g,fort.id)
  db.prepare("UPDATE katko42_seasons SET game=json_set(game,'$.at',?) WHERE owner=?").run(at,p.id)
  const attack=await turn(p,ready,'fight',fort.id)
  assert.equal(attack.g.battle.siege.defender,1)
  assert.equal(attack.g.battle.units.find(u=>!u.side).type,unit)
  return {p,spare,attack}
}

test('Piiritys varaa uuden linnan puolustajan alusta vetäytymiseen asti',async t=>{
  const ctx=setup(t)
  const {p,spare}=await besiege(ctx)
  const sell=()=>p.post('economy=1',{...order('sell'),heroId:spare})
  await assert.rejects(sell(),{status:409})
  ctx.connect()
  const loaded=await p.call('sync')
  assert.equal((await p.profile()).heroes.length,0)
  const left=await turn(p,loaded,'retreat')
  assert.equal(left.g.battle,null)
  await sell()
  assert.equal((await p.call('sync')).g.battle,null)
})

test('Vanha piiritys ilman varattua puolustajaa: myynti ei estä latausta tai vetäytymistä',async t=>{
  const ctx=setup(t)
  const {p,spare,attack}=await besiege(ctx)
  // A pre-fix campaign has no Workshop reservation for the spare.
  ctx.db.prepare('DELETE FROM katko43_locks WHERE owner=? AND hero=?').run(p.id,spare)
  await p.post('economy=1',{...order('sell'),heroId:spare})
  ctx.connect()
  const loaded=await p.call('sync')
  assert.equal(loaded.g.battle.id,attack.g.battle.id)
  assert.ok(!loaded.g.heroIds42.includes(spare))
  const left=await turn(p,loaded,'retreat')
  assert.equal(left.g.battle,null)
  assert.deepEqual(left.seats,attack.seats)
  assert.equal((await p.call('sync')).g.battle,null)
})

test('Työvuoro ja retki sitovat fyysisen kortin eivätkä myynnin jälkeen kierrätettyä indeksiä',async t=>{
  const {player,setTime}=setup(t)
  const p=await owners(player,3,{heroPackInventory:{usvavala:4}}),[guard,scout,sold]=p.ids
  const castle=await p.enlist(guard,scout)
  const site=await turn(p,castle,'build','dock',4)
  setTime(site.g.construction[0].end)
  const old=await p.call('sync'), index=old.g.heroIds42.indexOf(sold)
  await p.post('economy=1',{...order('sell'),heroId:sold})
  await p.open('usvavala')
  const state=await p.call('sync'), heroId=state.leaders[index].instance
  assert.notEqual(heroId,sold)
  assert.equal(state.g.rev,old.g.rev)
  for (const [k,b] of [['duty','mine'],['expedition',0]]) {
    const args={action:randomUUID(),season:old.season,rev:old.g.rev,k,b}
    await assert.rejects(p.call('turn',{...args,a:index}),{status:400})
    await assert.rejects(p.call('turn',{...args,a:index,heroId}),{status:400})
    await assert.rejects(p.call('turn',{...args,heroId:index}),{status:400})
    await assert.rejects(p.call('turn',{...args,heroId:sold}),{status:409})
    await assert.rejects(p.call('turn',{...args,heroId:randomUUID()}),{status:409})
  }
  const duty={action:randomUUID(),season:state.season,rev:state.g.rev,k:'duty',b:'mine',heroId}
  const working=await p.call('turn',duty)
  assert.equal(working.leaders[working.g.mine].instance,heroId)
  assert.equal((await p.call('turn',duty)).replay,true)
  await assert.rejects(p.call('turn',{...duty,heroId:sold}),{status:409})
  const free=await p.call('turn',{...duty,action:randomUUID(),rev:working.g.rev})
  assert.equal(free.g.mine,null)
  const refused=await p.call('turn',{...duty,action:randomUUID(),rev:free.g.rev,k:'expedition',b:0})
  assert.equal(refused.g.trip,null)
  assert.equal(refused.g.stock.food,free.g.stock.food)
  // Earn a deployable squad before the expedition. No starter cards or bypass.
  const building=await turn(p,refused,'upgrade','castle')
  const claimed=await turn(p,building,'claim40','castle')
  setTime(claimed.g.construction.find(c=>c.k==='castle').end)
  const keep=await turn(p,claimed,'claim40','keep')
  assert.equal(keep.g.bag[24],3)
  const queued=await turn(p,keep,'recruit',24,1)
  setTime(queued.g.drills[0].end)
  const deployed=await turn(p,queued,'formation40',[24])
  const trip=await p.call('turn',{...duty,action:randomUUID(),rev:deployed.g.rev,k:'expedition',b:0})
  assert.equal(trip.leaders[trip.g.trip.id].instance,heroId)
  await assert.rejects(p.post('economy=1',{...order('sell'),heroId}),{status:409})
})

test('Luovutus: vain oma maailma vaihtuu, kortit ja ajastin säilyvät eikä siirtoa voi toistaa',async t=>{
  const {player,setTime,connect}=setup(t)
  const p=await owners(player,3),[a,b,c]=p.ids
  const start=await p.enlist(a,b)
  await p.call('packShop',order('Soldier'))
  const state=await p.call('sync')
  const other=await p.call('assign',{season:1,rev:state.g.rev,castle:state.g.home,role:'guard',heroId:c,action:randomUUID()})
  const build=await turn(p,other,'upgrade','castle')
  const claim=await turn(p,build,'claim40','castle')
  setTime(claim.g.construction[0].end)
  const keep=await turn(p,claim,'claim40','keep')
  const q=await turn(p,keep,'recruit',24,2)
  const args={season:q.season,rev:q.g.rev,action:randomUUID(),k:'resetWorld44',a:String(q.g.seed),b:'LUOVU'}
  await assert.rejects(p.call('turn',{...args,b:null}),{status:409})
  await assert.rejects(p.call('turn',{...args,a:'wrong'}),{status:409})
  const reset=await p.call('turn',args)
  assert.notEqual(reset.g.seed,start.g.seed)
  assert.equal(reset.g.level.castle,1);assert.equal(reset.g.day,1);assert.equal(reset.g.chronicle.next,0)
  assert.equal(reset.season,1);assert.equal(reset.g.terms42.chest,start.g.terms42.chest)
  assert.equal(reset.g.terms42.started,start.g.terms42.started)
  assert.deepEqual(reset.g.bag,q.g.bag);assert.equal(reset.g.soldierPacks,1)
  assert.equal(reset.g.drills.length,0);assert.ok(!reset.g.ready.some(Boolean))
  assert.equal(reset.seats.length,1);assert.equal(reset.seats[0].guard,c);assert.equal(reset.seats[0].scout,b)
  assert.equal((await p.call('account')).packOffer.left,0)
  connect()
  const repeat=await p.call('turn',args);assert.ok(repeat.replay);assert.equal(repeat.g.seed,reset.g.seed)
  await assert.rejects(p.call('turn',{...args,action:randomUUID()}),{status:409})
  const again=await turn(p,repeat,'upgrade','castle')
  const paid=await turn(p,again,'claim40','castle')
  setTime(paid.g.construction[0].end)
  const earned=await turn(p,paid,'claim40','keep')
  assert.deepEqual(earned.g.bag,q.g.bag)
})

test('Tilipakat ennen linnaa: rinnakkainen UTC-kiintiö, avaus, pysyvä kuitti ja SQL-keskeytys',async t=>{
  const {db,player,connect,setTime}=setup(t)
  const p=player({gold:2}), q=player({gold:0.99})
  await assert.rejects(q.call('packShop',order('Soldier')),{status:409})
  const first=await p.call('account')
  assert.deepEqual(first.packOffer,{left:1,priceCents:100,resetsAt:epoch+DAY})
  assert.deepEqual(first.packs,{Beast:0,Soldier:0})
  await assert.rejects(p.call('packShop',{...order('Beast'),priceCents:0}),{status:400})
  await assert.rejects(p.call('packShop',order('equipment')),{status:400})
  const buy=order('Soldier')
  db.exec(`CREATE TEMP TRIGGER failWrite BEFORE INSERT ON katko42_actions BEGIN SELECT RAISE(ABORT,'abort'); END`)
  await assert.rejects(p.call('packShop',buy),{status:500})
  assert.deepEqual(await p.call('account'),first)
  db.exec('DROP TRIGGER failWrite')
  setTime(epoch+DAY-1)
  const race=await Promise.allSettled([p.call('packShop',buy),p.call('packShop',order('Beast'))])
  assert.equal(race.filter(x=>x.status==='fulfilled').length,1)
  const kind=race.find(x=>x.status==='fulfilled').value.katkoPack
  const account=await p.call('account')
  assert.equal(account.gold,1)
  assert.equal(account.packOffer.left,0)
  assert.equal(account.packs[kind],1)
  const open=order(kind)
  const result=await p.call('openPack',open)
  assert.equal(result.picks.length,3)
  assert.ok(result.picks.every(i=>campaignCards[i].kind===kind))
  assert.equal(result.freeUnits.reduce((a,b)=>a+b),3)
  assert.deepEqual(result.ownedUnits,result.freeUnits)
  assert.equal(result.packs[kind],0)
  connect()
  await assert.rejects(p.call('openPack',order(kind)),{status:409})
  await assert.rejects(p.call('packShop',open),{status:409})
  setTime(epoch+DAY)
  const next=await p.call('packShop',order('Beast'))
  assert.equal(next.packs.Beast,1)
  assert.equal(next.gold,0)
  const replay=await p.call('openPack',open)
  assert.deepEqual(result.picks,replay.picks)
  assert.equal(replay.replay,true)
  assert.equal(replay.packs.Beast,1)
  assert.equal(db.prepare('SELECT sum(copies) n FROM katko42_cards').get().n,3)
  assert.equal((await p.call('sync')).g,null)
})

test('Varaus on voimassa kaikilla Workshop-reiteillä ja vapautuu vaihdossa',async t=>{
  const {player,connect,db,setTime}=setup(t)
  const p=await owners(player), [a,b,c]=p.ids
  const unit=await purchaseRecruit(p,setTime)
  const active=p.stored().heroes[0]
  const s=await p.enlist(a,b)
  connect()
  assert.deepEqual((await p.profile()).heroes.map(r=>r.hero.id),[c])
  const draft={...active.draft,hero:active.hero,generation:active.condition.generation}
  for(const [route,data,method] of [
    ['economy=1',{...order('sell'),heroId:a}],['economy=1',{...order('list'),heroId:b,priceCents:100}],
    ['binder=1',{kind:'deposit_hero',heroId:a}],['select=1',{...draft,select:a,active:c}],
    ['join=1',{...draft,nextBoss:true}],['appearance=1',{...draft,appearance:null},'PUT'],
    ['repair=1',{targetId:a,sacrificeId:c}],['upgrade_hero=1',{targetId:c,sacrificeId:a}],
    ['dungeon=1',{action:'create',heroId:b}],['hideout=1',{kind:'collect'}],
  ]) await assert.rejects(p.post(route,data,method),{status:409},route)
  await p.post('economy=1',{...order('shop'),packId:'equipment'})
  assert.deepEqual(p.stored().heroes.map(row=>row.hero.id),[a,b,c])
  const req={action:randomUUID(),season:s.season,rev:s.g.rev,castle:s.g.home,role:'guard',heroId:c}
  const changed=await p.call('assign',req)
  assert.equal(changed.seats[0].guard,c)
  assert.equal((await p.call('assign',req)).replay,true)
  await assert.rejects(turn(p,s,'endday'),{status:409})
  await p.post('economy=1',{...order('sell'),heroId:a})
  assert.deepEqual(p.stored().heroes.map(row=>row.hero.id),[b,c])
  const after=await turn(p,changed,'recruit',unit,1)
  assert.equal(after.g.drills[0].n,1)
  connect(false)
  await assert.rejects(p.call('sync'),{status:503})
  await assert.rejects(p.post('hideout=1',{kind:'collect'}),{status:409})
  await assert.rejects(p.post('economy=1',{...order('sell'),heroId:b}),{status:409})
  db.exec(readFileSync(new URL('../migrations/0006_katko43.sql',import.meta.url),'utf8'))
  connect()
  assert.equal((await p.call('sync')).g.rev,after.g.rev)
})

import { starterDraft, freshCondition } from '../src/cards/equipment.mjs'
import { fixedHero } from '../src/cards/usvavala.mjs'
async function dailyOrder(db,p) {
  const opened = await p.open('usvavala');
  const daily = opened.merchantQuests.daily;
  const account = p.stored();
  // Provision only the test inventory; the engine chose the requirements.
  for(const req of daily.requirements) {
    if(req.kind==='hero') {
      for(let i=0;i<req.count;i++) {
        const hero = {...fixedHero(req.heroName),id:randomUUID(),packId:'usvavala'};
        account.heroes.push({hero,condition:freshCondition,draft:{...starterDraft,hero}});
      }
    } else account.gearStock[req.itemId]=req.count;
  }
  db.prepare('UPDATE profiles SET data=? WHERE id=?').run(JSON.stringify(account),p.id);
  return {action:randomUUID(),kind:'merchant_quest',slot:'daily',questId:daily.id};
}

test('Mirella: oikea toimitus ja huti, kuitti sidottu tehtävään, ei uutta arvontaa', async t=>{
  const rolls=[0.34999,0.7,0.35,0,0.69999]
  const {db,player,connect}=setup(t,{random:()=>rolls.shift()})
  for (const kind of ['Soldier',null,'Beast']) {
    const p=player({heroPackInventory:{usvavala:1}})
    const input=await dailyOrder(db,p)
    const claim=body=>p.post('economy=1',body)
    await assert.rejects(claim({...input,questId:'wrong'}),{status:409})
    const before=p.stored()
    db.exec(`CREATE TEMP TRIGGER failQuest BEFORE INSERT ON katko42_packs BEGIN SELECT RAISE(ABORT,'quest abort'); END`)
    const retry=rolls.slice()
    await assert.rejects(claim(input),{status:500})
    rolls.splice(0,rolls.length,...retry)
    assert.deepEqual(p.stored(),before)
    db.exec('DROP TRIGGER failQuest')
    const won=await claim(input)
    assert.equal(won.katkoPack,kind)
    assert.ok(won.economyResult.rewardLabel)
    connect()
    assert.equal((await claim(input)).katkoPack,kind)
    await assert.rejects(claim({...input,questId:'another'}),{status:409})
    await assert.rejects(claim({...input,action:randomUUID()}),{status:409})
    const account=await p.call('account')
    assert.deepEqual(account.packs,{Beast:Number(kind==='Beast'),Soldier:Number(kind==='Soldier')})
    assert.equal(account.packOffer.left,1)
    assert.equal(db.prepare('SELECT count(*) n FROM katko42_packs WHERE owner=?').get(p.id).n,1)
  }
  assert.deepEqual(rolls,[])
})

import { makeInitialTableState } from './workshop-core.mjs';
const readTable = db => JSON.parse(db.prepare("SELECT data FROM table_state WHERE id='main'").get().data);
const writeTable = (db,value) => db.prepare("UPDATE table_state SET data=? WHERE id='main'").run(JSON.stringify(value));
const raidRows = db => db.prepare("SELECT * FROM katko42_packs WHERE source='raid'").all();

// Only the encounter's initial difficulty and clock are fixtures. The real
// Workshop seats, resolves, distributes its chest and settles every profile.
async function battle(ctx,members,{hp=1,demo=false,jackpot=false}={}) {
  const {db,setTime,reconcile}=ctx
  const table=makeInitialTableState(epoch)
  table.round.phaseEndsAt=Date.now()+120000
  writeTable(db,table)
  for (const p of members) {
    const row=p.stored().heroes[0]
    await p.post('join=1',{...row.draft,hero:row.hero,generation:row.condition.generation})
  }
  const ready=readTable(db)
  assert.equal(ready.round.slots.length,members.length)
  ready.round.bossHp=ready.round.bossMaxHp=hp
  ready.round.bossBalance={...ready.round.bossBalance,damageMultiplier:0.1}
  if (demo) delete ready.round.scheduled
  if (jackpot) Object.assign(ready.round,{bossId:'jackpot',jackpotForce:'gold'})
  writeTable(db,ready)
  setTime(ready.round.phaseEndsAt)
  await reconcile()
  const combat=readTable(db)
  assert.equal(combat.round.phase,'REVEAL_AND_BATTLE')
  assert.equal(combat.round.winner,hp===1 ? 'party':'boss')
  return combat
}

test('Oikea bossitilitys: ajastin, sivullisen GET, SQL-peruutus, osuma ja huti',async t=>{
  const rolls=[0.24999,0.69999,0.25,0,0.7]
  const notices=[]
  const ctx=setup(t,{random:()=>rolls.shift(),onRaidNotice:text=>notices.push(text)})
  const {db,player,setTime,reconcile,connect}=ctx
  const a=await owners(player), b=await owners(player), c=await owners(player), watch=player()
  const combat=await battle(ctx,[a,b,c])
  const before=a.stored()
  connect()
  setTime(combat.round.phaseEndsAt)
  db.exec(`CREATE TEMP TRIGGER failRaid BEFORE INSERT ON katko42_packs BEGIN SELECT RAISE(ABORT,'raid abort'); END`)
  const retry=rolls.slice()
  notices.length=0
  await assert.rejects(reconcile(),/raid abort/)
  assert.equal(notices.length,0)
  rolls.splice(0,rolls.length,...retry)
  assert.deepEqual(readTable(db),combat)
  assert.deepEqual(a.stored(),before)
  db.exec('DROP TRIGGER failRaid')
  combat.round.phaseEndsAt=Date.now()-1
  writeTable(db,combat)
  await watch.profile()
  await Promise.all([reconcile(),reconcile()])
  assert.equal(raidRows(db).length,3)
  assert.ok(notices.length>0)
  assert.equal(a.stored().lastSettledRoundId,combat.round.id)
  assert.equal((await a.call('account')).packs.Beast,1)
  assert.equal((await c.call('account')).packs.Soldier,1)
  assert.deepEqual((await b.call('account')).packs,{Beast:0,Soldier:0})
  assert.deepEqual((await watch.call('account')).packs,{Beast:0,Soldier:0})
  assert.deepEqual(rolls,[])
})

test('Ei demo-, Onnenpotti- eikä tappiopalkintoa',async t=>{
  for (const settings of [{demo:true},{jackpot:true},{hp:1e8}]) {
    const ctx=setup(t,{random:()=>{throw Error('Ei saa arpoa')}})
    const result=await battle(ctx,[await owners(ctx.player)],settings)
    ctx.setTime(result.round.phaseEndsAt)
    await ctx.reconcile()
    assert.equal(raidRows(ctx.db).length,0)
  }
})

test('Vain sisäinen yksikköliittyminen hyväksytään; sama UUID ei istuta kahdesti',async t=>{
  const {db,player}=setup(t)
  const p=await owners(player,2)
  assert.ok((await p.call('account')).freeUnits.every(n=>n===0))
  await p.call('packShop',order('Soldier'))
  const opened=await p.call('openPack',order('Soldier'))
  const s=await p.enlist(...p.ids)
  assert.equal((await p.profile()).heroes.length,0)
  const table=makeInitialTableState(epoch)
  table.round.phaseEndsAt=Date.now()+120000
  writeTable(db,table)
  const action=randomUUID(),unit=opened.picks[0]
  assert.ok(opened.freeUnits[unit]>0)
  await assert.rejects(p.post('join=1',{unitTicket43:randomUUID()}),{status:403})
  await assert.rejects(p.post('join=1',{hero:{katkoUnit:unit}}),{status:403})
  await assert.rejects(p.call('unitJoin',{action,unit:-1}),{status:400})
  const start=await p.call('unitJoin',{action,unit})
  assert.equal(start.freeUnits[unit],s.freeUnits[unit]-1)
  assert.deepEqual((await p.call('account')).ownedUnits,s.ownedUnits)
  assert.equal(s.ownedUnits[unit],s.freeUnits[unit])
  assert.equal(readTable(db).round.slots[0].draft.hero.katkoUnit,unit)
  assert.equal((await p.call('unitJoin',{action,unit})).replay,true)
  assert.equal(readTable(db).round.slots.length,1)
  assert.equal(p.stored().heroes.length,2)
})

test('Vanha partio ja AFK: koko tili arkistoidaan ja julkaisematon omaisuus säilyy myös jatkokirjoituksissa',async t=>{
  const {db,player,connect}=setup(t)
  const p=await owners(player), [guard,scout,spare]=p.ids
  const before=p.stored()
  const oldCard=()=>({hero:{id:randomUUID(),name:'Arkistokortti'},draft:{legacy:42},condition:{spent:2}})
  before.heroes.splice(1,0,oldCard())
  before.binder.heroes.push(oldCard())
  before.binder.gear.retired=5
  before.heroPackInventory={usvavala:1,retired:4}
  before.hideout.buildings={campfire:2,patrol:1}
  before.hideout.patrol={missionId:'raven_trek',heroIds:[guard],startedAt:epoch-3600000,endsAt:epoch}
  before.hideout.worldMining={nodeKind:'ore',startedAt:epoch-3600000}
  db.prepare('UPDATE profiles SET data=? WHERE id=?').run(JSON.stringify(before),p.id)
  db.exec(`CREATE TEMP TRIGGER requireArchive BEFORE UPDATE ON profiles
    WHEN NOT EXISTS (SELECT 1 FROM katko42_transfer WHERE owner=OLD.id)
    BEGIN SELECT RAISE(ABORT,'missing archive'); END`)
  const state=await p.call('sync')
  assert.deepEqual(state.leaders.map(h=>h.instance),p.ids)
  const after=p.stored()
  assert.deepEqual(after.heroes,before.heroes)
  assert.deepEqual(after.binder,before.binder)
  assert.deepEqual(after.heroPackInventory,before.heroPackInventory)
  assert.equal(after.hideout.patrol,null)
  assert.equal(after.hideout.worldMining,null)
  const archive=()=>db.prepare('SELECT original,settled FROM katko42_transfer WHERE owner=?').get(p.id)
  const row=archive()
  assert.deepEqual(JSON.parse(row.original),before)
  assert.deepEqual(JSON.parse(row.settled).receipts.map(r=>r.kind),['collect','world_collect_afk_mining','claim_patrol'])
  await p.enlist(guard,scout)
  connect()
  await p.open('usvavala')
  await p.post('economy=1',{...order('sell'),heroId:spare})
  const latest=p.stored()
  assert.deepEqual(latest.heroes.slice(0,3),before.heroes.slice(0,3))
  assert.equal(latest.heroes.length,4)
  assert.ok(!latest.heroes.some(r=>r.hero.id===spare))
  assert.deepEqual(latest.binder,before.binder)
  assert.equal(latest.heroPackInventory.retired,4)
  assert.equal(latest.heroPackInventory.usvavala??0,0)
  assert.equal((await p.profile()).heroes.length,1)
  assert.deepEqual(archive(),row)
})

test('Vanha puutteellinen kansio ei estä tilin normalisointia tai korttipakan avausta',async t=>{
  const {player}=setup(t)
  const p=player({heroes:{},binder:{heroes:{}},heroPackInventory:{usvavala:1,retired:2}})
  await p.open('usvavala')
  assert.equal(p.stored().heroes.length,1)
  assert.deepEqual(p.stored().binder.heroes,[])
  assert.equal(p.stored().heroPackInventory.retired,2)
})

test('Uusi kylä saa vain aloitusvaraston; arkisto ja pelattu varasto säilyvät',async t=>{
  const {db,player,connect}=setup(t)
  const p=await owners(player,2,{hideout:{buildings:{campfire:3},shards:75000,
    factory:{ore:110000,ingots:10000,crystals:200}}})
  const original=p.stored()
  const {g}=await p.enlist(...p.ids)
  const archived=JSON.parse(db.prepare('SELECT original FROM katko42_transfer WHERE owner=?').get(p.id).original)
  assert.deepEqual(archived,original)
  assert.equal(archived.hideout.factory.ore,110000)
  const amounts=s=>[s.ore,s.ingots,s.shards,s.crystal]
  assert.deepEqual(amounts(g.stock),[8,4,7,3])
  db.prepare("UPDATE katko42_seasons SET game=json_set(game,'$.stock.ore',110000,'$.stock.ingots',10000,'$.stock.shards',75000) WHERE owner=?").run(p.id)
  connect()
  assert.deepEqual(amounts((await p.call('sync')).g.stock),[110000,10000,75000,3])
})

test('AFK-lopputilitys ja arkisto ovat atomisia; kausiraja vapauttaa kortit, ei uutta aloituslahjaa',async t=>{
  const {db,player,connect,setTime}=setup(t)
  const p=await owners(player,2,{hideout:{buildings:{campfire:3},dust:99,shards:51,
    factory:{ore:40,ingots:22,crystals:7},worldMining:{nodeKind:'ore',startedAt:Date.now()-3600000}}})
  const original=p.stored()
  const [a,b]=p.ids
  const args={action:randomUUID(),season:1,guardId:a,scoutId:b}
  db.exec(`CREATE TEMP TRIGGER failSave BEFORE INSERT ON katko42_seasons BEGIN SELECT RAISE(ABORT,'save abort'); END`)
  await assert.rejects(p.call('enlist',args),{status:500})
  assert.deepEqual(p.stored(),original)
  for(const name of ['katko42_transfer','katko43_locks','katko42_cards','katko43_wallet','katko42_actions']) {
    assert.equal(db.prepare(`SELECT count(*) n FROM ${name}`).get().n,0)
  }
  db.exec('DROP TRIGGER failSave')
  let s=await p.call('enlist',args)
  const row=db.prepare('SELECT * FROM katko42_transfer WHERE owner=?').get(p.id)
  assert.deepEqual(JSON.parse(row.original),original)
  assert.equal(JSON.parse(row.settled).receipts.at(-1).stopped,true)
  assert.equal(p.stored().hideout.worldMining,null)
  assert.ok(JSON.parse(row.settled).hideout.shards>=51)
  assert.equal(s.g.stock.shards,7)
  assert.equal(s.g.legacyCampfire43,3)
  assert.equal(s.g.level.castle,1)
  assert.equal(s.g.chronicle.done.keep,undefined)
  assert.equal((await p.call('enlist',args)).replay,true)
  assert.equal((await p.profile()).heroes.length,0)
  const gold=p.stored().gold
  await assert.rejects(turn(p,s,'buyPack42','Beast'),{status:409})
  const bought=await p.call('packShop',order('Soldier'))
  assert.equal(bought.g.soldierPacks,s.g.soldierPacks+1)
  const opened=await p.call('openPack',order('Soldier'))
  const campaign=await p.call('sync')
  assert.equal(campaign.g.soldierPacks,opened.packs.Soldier)
  setTime(epoch+DAY)
  const beast=await p.call('packShop',order('Beast'))
  s=await turn(p,beast,'open42','Beast')
  assert.equal(s.reply.picks.length,3)
  assert.equal(s.packs.Beast,campaign.packs.Beast)
  assert.equal(s.gold,Math.round((gold-2)*100)/100)
  assert.equal(s.ends,null)
  setTime(epoch+730*DAY)
  connect()
  const unchanged=await p.call('sync')
  assert.equal(unchanged.season,1)
  assert.equal(unchanged.g.seed,s.g.seed)
  assert.equal((await p.profile()).heroes.length,0)
  await assert.rejects(turn(p,unchanged,'advanceSeason43'),{status:409})
  assert.throws(()=>advanceSeason43(db,2))
  assert.equal((await p.profile()).heroes.length,0)
  assert.equal(advanceSeason43(db,1),2)
  assert.throws(()=>advanceSeason43(db,1))
  migrate43(db)
  connect()
  await assert.rejects(turn(p,s,'endday'),{status:409})
  await assert.rejects(p.call('enlist',args),{status:409})
  assert.equal((await p.profile()).heroes.length,2)
  const pre=await p.call('sync')
  assert.equal(pre.g,null)
  assert.equal(pre.season,2)
  assert.deepEqual(pre.bag,s.g.bag)
  const next=await p.enlist(b,a,pre.season)
  assert.equal(next.g.level.castle,1)
  assert.equal(next.seats[0].guard,b)
  assert.deepEqual(next.packs,s.packs)
  assert.deepEqual(next.g.bag,s.g.bag)
  assert.equal(db.prepare('SELECT count(*) n FROM katko42_seasons').get().n,2)
  assert.equal(db.prepare('SELECT count(*) n FROM katko42_transfer').get().n,1)
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
})

test('HP705: vain aktivoitu julkaisu käyttää uutta Kätköä, huoltokytkin ohittaa julkaisun', async () => {
  const { katkoRelease } = await import('./katko43/release.mjs')
  assert.equal(katkoRelease(undefined, false), '0')
  assert.equal(katkoRelease(undefined, true), '1')
  assert.equal(katkoRelease('0', true), '0')
  assert.equal(katkoRelease('1', false), '1')
  assert.equal(katkoRelease('false', true), '0')
})

test('Uuden päivityksen migraatio ei poista kortteja tai aja erillistä siivousta',()=>{
  const updater=readFileSync(new URL('../scripts/update-hp705.sh',import.meta.url),'utf8')
  assert.ok(!updater.includes('cleanup-non-usvavala'))
  assert.ok(updater.includes('server/katko43.test.mjs'))
  assert.ok(updater.includes('server/katko43/migrate.mjs'))
})

import { migrate43 } from './katko43/migrate.mjs'
test('0006 kahdesti: tuntemattomatkin kortit ja työt säilyvät, puutteellinen pilottikanta hylätään',t=>{
  const {db,player,connect}=setup(t,{off:true,unmigrated:true})
  const p=player({heroes:[{hero:{id:randomUUID(),name:'Arkistokortti'}}],hideout:{patrol:{missionId:'old'}}})
  const raw=p.stored()
  assert.throws(()=>connect(true),/0006/)
  db.exec('CREATE TABLE katko42_transfer(owner TEXT PRIMARY KEY, migrated INTEGER, original TEXT)')
  assert.throws(()=>migrate43(db),/settled/)
  assert.equal(db.prepare("SELECT 1 FROM sqlite_schema WHERE name='katko43_wallet'").get(),undefined)
  db.exec('DROP TABLE katko42_transfer')
  migrate43(db)
  migrate43(db)
  assert.deepEqual(p.stored(),raw)
  assert.equal(db.prepare('SELECT * FROM katko43_clock').get(),undefined)
})

test('Kirjautuneen uuden tilin näkymä ei luo profiilia tai sankareita',async t=>{
  const {db,player}=setup(t)
  const p=player()
  db.prepare('DELETE FROM profiles WHERE id=?').run(p.id)
  const view=await p.call('sync')
  assert.equal(view.g,null)
  assert.equal(view.needHeroes,2)
  assert.equal(view.shop,'shop')
  assert.deepEqual(view.leaders,[])
  assert.equal((await p.call('account')).gold,0)
  await assert.rejects(p.enlist('a','b'),{status:404})
  assert.equal(db.prepare('SELECT count(*) n FROM profiles').get().n,0)
})

test('Olemassa olevat varaukset ja kilpaileva myynti estävät kaksoiskäytön',async t=>{
  const {player,db}=setup(t)
  const p=await owners(player),[a,b,c]=p.ids
  const table=makeInitialTableState(epoch)
  table.round.phaseEndsAt=Date.now()+120000
  writeTable(db,table)
  const row=p.stored().heroes[0]
  await p.post('join=1',{...row.draft,hero:row.hero,generation:row.condition.generation})
  assert.deepEqual((await p.call('sync')).leaders.map(h=>h.instance),[b,c])
  await assert.rejects(p.enlist(a,b),{status:409})
  const race=await Promise.allSettled([p.enlist(c,b),p.post('economy=1',{...order('sell'),heroId:b})])
  assert.equal(race.filter(x=>x.status==='fulfilled').length,1)
  const owns=p.stored().heroes.some(row=>row.hero.id===b)
  const locked=db.prepare('SELECT 1 FROM katko43_locks WHERE owner=? AND hero=?').get(p.id,b)
  assert.equal(owns,Boolean(locked))
  assert.equal(owns,race[0].status==='fulfilled')
})

test('Piirityskalusto kuuluu fyysiselle retkisankarille: osto, vaihto, paluu ja kauden vaihto',async t=>{
  const {player,db,connect,setTime}=setup(t,{strategy:true})
  const p=await owners(player,3),[guard,scout]=p.ids
  const fresh=await p.enlist(guard,scout)
  const rejectEarly=async state=>{
    const home=state.g.home
    for(const [k,id,seat] of [['catapult49',scout,home],['buy51',scout,home],['buy51',guard,'guard:'+home]]){
      await assert.rejects(turn(p,state,k,id,seat),{status:409})
    }
    const actual=await p.call('sync')
    assert.equal(actual.g.rev,state.g.rev)
    assert.equal(actual.g.stock.gold,state.g.stock.gold)
    assert.equal(actual.g.stock.ore,state.g.stock.ore)
    assert.equal(actual.g.strategy46.reserve51??0,0)
    assert.deepEqual(actual.g.strategy46.catapults??[],[])
  }
  await rejectEarly(fresh)
  const work=await turn(p,fresh,'build46',0,1)
  setTime(work.g.strategy46.wings[0].end-1)
  await rejectEarly(work)
  setTime(work.g.strategy46.wings[0].end)
  const s=await p.call('sync')
  const buy=(state,id=scout)=>turn(p,state,'catapult49',id,state.g.home)
  await assert.rejects(buy(s,guard))
  const equipped=await buy(s)
  assert.equal(equipped.g.stock.gold,s.g.stock.gold-120)
  assert.equal(equipped.g.stock.ore,s.g.stock.ore-24)
  assert.deepEqual(equipped.g.army,s.g.army)
  assert.deepEqual(equipped.g.bag,s.g.bag)
  assert.deepEqual(equipped.g.strategy46.catapults,[scout])
  connect()
  const loaded=await p.call('sync')
  await assert.rejects(buy(loaded))
  const switched=await turn(p,loaded,'swap43',s.g.home)
  assert.equal(switched.g.heroIds42[switched.g.leader],guard)
  await assert.rejects(buy(switched))
  const second=await buy(switched,guard)
  assert.deepEqual(second.g.strategy46.catapults,[scout,guard])
  advanceSeason43(db,s.season)
  const next=await p.call('sync')
  assert.ok(!next.g?.strategy46?.catapults?.length)
})

test('Retkipäivä vaihtuu itsestään perustamiskellolla myös palvelimen käynnistyttyä uudelleen',async t=>{
  const {player,setTime,connect}=setup(t,{strategy:true})
  const origin=epoch+1276543, day=86400000
  setTime(origin)
  const p=await owners(player,2), s=await p.enlist(...p.ids)
  assert.ok(s.g.ap>0)
  assert.equal(s.g.strategy46.daily47.next,origin+day)
  await assert.rejects(turn(p,s,'endday',origin+day))
  connect();setTime(origin+day-1)
  const saved=await p.call('sync')
  assert.equal(saved.g.day,1)
  await assert.rejects(turn(p,saved,'rest'))
  setTime(origin+day)
  const next=await p.call('sync')
  assert.equal(next.g.day,2)
  assert.equal(next.g.ap,s.g.ap)
  assert.equal(next.g.strategy46.daily47.next,origin+2*day)
  await assert.rejects(turn(p,next,'dawn47'))
  connect();assert.equal((await p.call('sync')).g.day,2)
})

test('Kätkö 2 · split order through the real API, replay protection, upper limit and guard equipment', async t=>{
  const {player,setTime,connect}=setup(t,{strategy:true})
  const p=await owners(player,2),start=await p.enlist(...p.ids)
  const built=await turn(p,start,'build46',0,1)
  setTime(epoch+20000)
  const pool=await turn(p,built,'hire46',24,4),home=pool.g.home
  for(const n of [0,-1,2.1,5,Number.MAX_SAFE_INTEGER])await assert.rejects(turn(p,pool,'transfer43',[-1,0,24,1,n],home))
  const order={k:'transfer43',season:pool.season,rev:pool.g.rev,a:[-1,0,24,1,3],b:home,action:randomUUID()}
  const first=await p.call('turn',order)
  assert.equal(first.g.posts42[0].troops42[24],3)
  assert.ok((await p.call('turn',order)).replay)
  const split=await turn(p,first,'transfer43',[0,1,24,4,2],home)
  assert.equal(split.g.posts42[0].troops42[24],1)
  assert.equal(split.g.troops42[24],2)
  const buy=await turn(p,split,'buy51',p.ids[0],'guard:'+home)
  await turn(p,buy,'load51',p.ids[0],'guard:'+home)
  connect();const result=await p.call('sync')
  assert.deepEqual(result.g.strategy46.catapults,[p.ids[0]])
  assert.equal(result.g.troops42[24],2);assert.equal(result.g.ready[24],4)
})

test('Admin starts 2.0 for classic accounts together, with no inherited stock or offline credit',async t=>{
  const {db,player,connect,setTime}=setup(t)
  const users=[await owners(player,2),await owners(player,2)]
  for(const p of users) assert.equal((await p.enlist(...p.ids)).g.strategy46,undefined)
  db.prepare("UPDATE katko42_seasons SET game=json_set(game,'$.stock.ore',50000,'$.cargo.ore',1000)").run()
  advanceSeason43(db,1,{strategy:true})
  connect();setTime(epoch+32*86400000)
  for(const p of users){
    const s=await p.call('sync')
    assert.equal(s.strategyMode51,true); assert.equal(s.g,null)
    await assert.rejects(p.enlist(...p.ids,1),{status:409})
    const next=await p.enlist(...p.ids,2)
    assert.equal(next.g.strategy46.v,1); assert.equal(next.g.level.castle,1)
    assert.equal(next.g.stock.ore,60); assert.equal(next.g.cargo.ore,0)
    assert.equal(next.g.last,epoch+32*86400000)
  }
})

test('Oma lippu näkyy aloituksessa ja tallentuu; tuntematon tunnus hylätään',async t=>{
  const {player,connect}=setup(t,{strategy:true}),p=await owners(player,2)
  const enlist=flag51=>p.call('enlist',{action:randomUUID(),season:1,guardId:p.ids[0],scoutId:p.ids[1],flag51})
  await assert.rejects(enlist({color:-1,symbol:0}),{status:409})
  await assert.rejects(enlist({color:1,symbol:12}),{status:409})
  const flag={color:1,symbol:11}, s=await enlist(flag)
  assert.deepEqual(s.g.strategy46.flag51,flag)
  await assert.rejects(turn(p,s,'flag51',0,9999),{status:409})
  await turn(p,s,'flag51',2,1)
  connect();assert.deepEqual((await p.call('sync')).g.strategy46.flag51,{color:2,symbol:1})
})

test('Kätkö 2 · server-only enlistment, atomic weekly spending and account stars survive a season', async t => {
  const {db, player, setTime, connect} = setup(t,{strategy:true})
  const p = await owners(player,2)
  const s = await p.enlist(...p.ids)
  assert.equal(s.g.strategy46?.v,1)
  assert.deepEqual(s.g.raidLocks46,{})
  assert.equal(Object.hasOwn(JSON.parse(db.prepare('SELECT game FROM katko42_seasons WHERE owner=?').get(p.id).game),'raidLocks46'),false)
  assert.equal(s.g.bag[24],1)
  assert.equal(s.g.level.castle,1)
  await assert.rejects(turn(p,s,'hire46',24,2))
  const foundation = await turn(p,s,'build46',0,1)
  await assert.rejects(turn(p,foundation,'hire46',24,2))
  setTime(epoch+20000)
  const order = {season:s.season,rev:foundation.g.rev,action:randomUUID(),k:'hire46',a:24,b:2}
  const hired = await p.call('turn',order)
  assert.equal(hired.g.ready[24],2)
  assert.equal(hired.g.bag[24],1)
  assert.equal((await p.call('turn',order)).replay,true)
  await assert.rejects(turn(p,hired,'recruit',24,1))
  assert.equal((await p.call('sync')).g.ready[24],2)
  grant46(db,p.id,24,7)
  const raised = await turn(p,hired,'star46',24,2)
  const master = await turn(p,raised,'star46',24,3)
  await assert.rejects(turn(p,master,'promote46',24,'reserve'))
  connect()
  assert.equal((await p.call('sync')).g.strategy46.stars[24],3)
  advanceSeason43(db,s.season)
  const next=await p.enlist(...p.ids,s.season+1)
  assert.equal(next.g.strategy46.stars[24],3)
  assert.equal(next.g.ready[24],0)
  assert.equal(next.g.level.castle,1)
  assert.equal(next.g.bag[24],8)
  await assert.rejects(turn(p,next,'hire46',24,1))
})
test('Kätkö 2 · kartalta areenaan: maasto, joukkoisku ja lataus samalla tallenteella',async t=>{
  const {player,db,setTime,connect}=setup(t,{strategy:true})
  const p=await owners(player,2), s=await p.enlist(...p.ids)
  const built=await turn(p,s,'build46',0,1)
  setTime(epoch+20000)
  const hired=await turn(p,built,'hire46',24,6)
  const ready=await turn(p,hired,'transfer43',[-1,1,24,0],hired.g.home)
  const mine=startSites(ready.g.seed).find(p=>p.kind==='ore')
  const position=station37(ready.g,mine.id)
  db.prepare("UPDATE katko42_seasons SET game=json_set(game,'$.at',?) WHERE owner=?").run(position,p.id)
  const opened=await turn(p,ready,'fight',mine.id)
  assert.equal(opened.g.battle.field50.kind,'pass')
  assert.equal(opened.g.battle.field50.heights.length,77)
  // Pin one ordinary unit turn. Orders, revision, choices and reload all go through the public adapter.
  const b=opened.g.battle
  b.command=false;b.turn=b.units.findIndex(u=>u.side===0)
  b.units[b.turn].cell=33
  const victim=b.units.find(u=>u.side===1);victim.cell=34;victim.hp=victim.max=100
  db.prepare("UPDATE katko42_seasons SET game=json_set(game,'$.battle',json(?)) WHERE owner=?").run(JSON.stringify(b),p.id)
  await assert.rejects(turn(p,opened,'act',34,88),{status:409})
  const used=await turn(p,opened,'act',34,1)
  assert.ok(used.g.battle.events.some(e=>e.op==='shield'&&e.cell===33))
  connect();const reloaded=await p.call('sync')
  assert.deepEqual(reloaded.g.battle.field50,b.field50)
  assert.deepEqual(reloaded.g.battle.events,used.g.battle.events)
  assert.equal(reloaded.g.battle.serial,1)
})
