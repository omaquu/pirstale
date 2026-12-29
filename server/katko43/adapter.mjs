// HP705 only. One real Workshop engine, one local SQLite connection. Authentication
// and bounded JSON parsing happen in workshopRequest *before* entering the queue.
import { randomInt } from 'node:crypto'
import { fixedHero } from '../../src/cards/usvavala.mjs'
import { releasedPack } from '../../src/cards/packRelease.mjs'
import { allConsumables } from '../../src/cards/equipment.mjs'
import { freeUnits43, joinUnit43, checkUnitLocks43 } from '../unitRaid43.mjs'
import { packOffer42, purchase42, reward42, wallet, saveWallet } from './packs.mjs'
import { addCopies42, inventory42 } from './drops.mjs'
import { DAY, draw42 } from '../../src/katko/economy42.mjs'
import { strategyActive43 } from './season.mjs'
import { campaign42, season42 } from './campaign.mjs'
import { withRaidPayout42 } from './raid.mjs'

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const fields = {
  account:[], unitJoin:['unit'], packShop:['kind'], openPack:['kind'], sync: [], enlist:['season','guardId','scoutId','flag51'], assign:['season','rev','castle','role','heroId'],
  turn:['season','rev','k','a','b','heroId'],
}
function require43(ok,status,message) {
  if (!ok) throw Object.assign(new Error(message), {status})
}
const object = value => value && typeof value==='object' && !Array.isArray(value)
const load = (db,id) => JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(id)?.data ?? 'null')
const migrated = (db,id) => db.prepare('SELECT 1 FROM katko42_transfer WHERE owner=?').get(id)

// Workshop normalizes to the released catalogue. Merge only the invisible
// records from the current DB row, never resurrect a sold card or spent pack.
const knownCard = row => row?.hero && fixedHero(row.hero.name)
const gearIds = new Set(allConsumables.map(item=>item.id))
function restoreCards(original,updated,hidden=new Set()) {
  const rows=updated.filter(knownCard)
  require43(!rows.some(r=>hidden.has(r.hero.id)),409,'Sankari on linnan palveluksessa.')
  const saved=Array.isArray(original) ? original : []
  for (const [i,row] of saved.entries()) {
    if (!knownCard(row) || hidden.delete(row.hero.id)) rows.splice(i,0,row)
  }
  require43(!hidden.size,409,'Tarkista sidotut sankarit.')
  return rows
}
function restoreStock(original,updated,known) {
  const legacy=Object.entries(original ?? {}).filter(([key])=>!known(key))
  return {...updated,...Object.fromEntries(legacy)}
}

// Keep the full inventory in profiles. All Workshop consumers (including fallback
// choices, Mirella burns, duels and drop bonuses) see only the available cards.
// Reinsert the originals on every profile write, including multi-account escrow.
function projection(db) {
  const query = db.prepare('SELECT hero FROM katko43_locks WHERE owner=?')
  const locked = id => new Set(query.all(id).map(r=>r.hero))
  function project(id,raw) {
    const hidden=locked(id)
    if (!hidden.size) return raw
    const heroes=raw.heroes.filter(r=>knownCard(r) && !hidden.has(r.hero.id))
    const active=heroes.find(r=>r.hero.id===raw.active) ?? heroes[0]
    return {...raw,heroes,active:active?.hero.id ?? null,condition:active?.condition ?? null}
  }
  function restore(id,value) {
    const original=load(db,id)
    if (!original) return value
    const hidden=locked(id)
    return {...value,
      heroes:restoreCards(original.heroes,value.heroes,hidden),
      heroPackInventory:restoreStock(original.heroPackInventory,value.heroPackInventory,releasedPack),
      binder:{...value.binder,
        heroes:restoreCards(original.binder?.heroes,value.binder.heroes),
        gear:restoreStock(original.binder?.gear,value.binder.gear,key=>gearIds.has(key)),
      },
    }
  }
  return {project,restore,locked}
}

async function settleLegacy(db,id,now,workshop) {
  if (migrated(db,id)) return
  // Capture the exact profile before even the first normalizing Workshop write.
  // A failed job or campaign save rolls this row back with the rest of the turn.
  db.prepare(`INSERT INTO katko42_transfer(owner,migrated,original,settled)
    SELECT id,?,data,'{}' FROM profiles WHERE id=?`).run(now,id)
  const original=load(db,id).hideout ?? null
  const receipts=[]
  if (original) {
    const jobs=['collect']
    if (original.worldMining) jobs.push('world_collect_afk_mining')
    if (original.patrol) jobs.push('claim_patrol')
    for (const kind of jobs) {
      const result=await workshop('hideout',{kind,stop:true})
      require43(result.hideoutResult?.kind===kind,409,'Viimeistele vanhan Kätkön työt.')
      receipts.push(result.hideoutResult)
    }
  }
  db.prepare('UPDATE katko42_transfer SET settled=? WHERE owner=?').run(
    JSON.stringify({receipts,hideout:load(db,id).hideout ?? null}),id)
}

async function command(db,engine,req,now,epoch,strategy) {
  const {actorProfile:id, input}=req
  require43(typeof id==='string' && uuid.test(id),401,'Kirjaudu Pirstaleen.')
  require43(!db.prepare('SELECT 1 FROM player_bans WHERE profile_id=?').get(id),403,'Pelaajatili on suljettu.')
  const profile=load(db,id)
  const {op,args={}}=input ?? {}
  require43(object(input) && Object.keys(input).every(k=>k==='op'||k==='args') && typeof op==='string' &&
    Object.hasOwn(fields,op) && object(args),400,'Tuntematon Kätkö-toiminto.')
  const read=op==='sync'||op==='account'
  require43(profile || read,404,'Viimeistele pääpelin profiili ensin.')
  require43(Object.keys(args).every(k=>fields[op].includes(k)||(!read && k==='action')),400,'Tarkista parametrit.')
  if (op==='turn') {
    const heroOrder=args.k==='duty' || args.k==='expedition'
    require43(heroOrder ? !Object.hasOwn(args,'a') && typeof args.heroId==='string' && args.heroId.length>0
      : !Object.hasOwn(args,'heroId'),400,'Tarkista sankarikortin tunniste.')
  }
  const account=()=>({gold:load(db,id)?.gold ?? 0,packOffer:packOffer42(db,id,now),packs:wallet(db,id),
    ownedUnits:inventory42(db,id),freeUnits:freeUnits43(db,id,now)})
  if (op==='account') return account()
  if (op==='enlist' && args.flag51!=null) require43(strategy && object(args.flag51) && Object.keys(args.flag51).length===2,409,'Tarkista lippu.')
  if (op==='enlist') require43(args.season===season42(db,now,epoch),409,'Päivitä kauden tilanne.')
  if (op==='openPack'||op==='packShop') require43(['Beast','Soldier'].includes(args.kind),400,'Tarkista pakka.')
  async function workshop(route,data) {
    const result=await engine.handleRequest({method:'POST',query:new URLSearchParams(route+'=1'),
      input:{...data,profile:id,player:profile.player},actorProfile:id})
    require43(result.status===200,result.status,result.body?.error ?? 'Pirstale hylkäsi toiminnon.')
    return result.body
  }
  const sync=()=>campaign42(db,id,now,epoch,'sync',{},strategy)
  if (read) {
    // Do not strand owners whose only Heroes are on the outgoing patrol.
    if (!migrated(db,id) && profile?.hideout?.patrol?.endsAt<=now) await settleLegacy(db,id,now,workshop)
    return {...sync(),...account(),patrolEndsAt:load(db,id)?.hideout?.patrol?.endsAt ?? null}
  }
  const {action}=args
  require43(typeof action==='string' && uuid.test(action),400,'Toimintotunniste puuttuu.')
  const payload=JSON.stringify([op,Object.keys(args).sort().map(k=>[k,args[k]])])
  const prior=db.prepare('SELECT payload,result FROM katko42_actions WHERE owner=? AND action=?').get(id,action)
  if (prior) {
    require43(prior.payload===payload,409,'Tunniste kuuluu toiselle toiminnolle.')
    const receipt=JSON.parse(prior.result)
    const state=op==='openPack'||op==='unitJoin' ? {} : sync()
    require43(receipt.season==null || state.season===receipt.season,409,'Vanhentunut kausi.')
    return {...state,...receipt,...account(),replay:true}
  }
  require43(!db.prepare('SELECT 1 FROM economy_receipts WHERE profile_id=? AND action_id=?').get(id,action)
    && profile.lastHeroPack?.action!==action && profile.lastPack?.id!==action,409,'Tunniste on jo käytössä.')
  let state, receipt
  if (op==='unitJoin') {
    require43(Number.isSafeInteger(args.unit),400,'Tarkista joukkokortti.')
    const joined=await joinUnit43(db,id,args.unit,now,workshop)
    receipt={raidJoined:joined.round.id,ownSlotId:joined.ownSlotId,ownQueuePosition:joined.ownQueuePosition}
    state={round:joined.round}
  } else if (op==='packShop') {
    receipt={...purchase42(db,id,now,args),reply:args.kind+'-pakka lisätty'}
    state=sync()
  } else if (op==='openPack') {
    const stock=wallet(db,id)
    require43(stock[args.kind]>0,409,'Pakka puuttuu.')
    const draw={bag:inventory42(db,id),packs:stock.Beast,soldierPacks:stock.Soldier,packSeed:randomInt(2**32)}
    const picks=draw42(draw,args.kind)
    for (const card of picks) addCopies42(db,id,card,1)
    saveWallet(db,id,draw)
    receipt={picks}
    state={}
  } else {
    if (op==='enlist') await settleLegacy(db,id,now,workshop)
    state=campaign42(db,id,now,epoch,op,args,strategy)
    receipt={season:state.season,reply:state.reply}
  }
  db.prepare('INSERT INTO katko42_actions VALUES(?,?,?,?)').run(id,action,payload,JSON.stringify(receipt))
  return {...state,...receipt,...account()}
}

// Hook the normal Mirella route, not a second way to claim a quest. The core
// validates the board, consumes the delivery and commits the base reward first.
async function quest(db,engine,req,now,random) {
  const {input,actorProfile:id}=req
  const {slot,questId,action}=input
  require43(id && input.profile===id,401,'Kirjaudu Pirstaleen.')
  require43(typeof questId==='string' && questId.length>0 && questId.length<=160 &&
    typeof action==='string' && uuid.test(action) && typeof slot==='string' &&
    Object.keys(input).every(k=>['profile','player','kind','action','questId','slot'].includes(k)),400,'Tarkista tehtävä.')
  const payload=JSON.stringify(['merchant_quest',slot,questId])
  const prior=db.prepare('SELECT payload,result FROM katko42_actions WHERE owner=? AND action=?').get(id,action)
  if (prior) require43(prior.payload===payload,409,'Tunniste kuuluu toiselle toiminnolle.')
  else require43(!db.prepare('SELECT 1 FROM economy_receipts WHERE profile_id=? AND action_id=?').get(id,action),
    409,'Tapahtuma on jo kirjattu.')
  const result=await engine.handleRequest(req)
  if (result.status!==200) return result
  const base=result.body.economyResult
  require43(base?.kind==='merchant_quest' && base.slot===slot,409,'Tehtävä ei täsmää.')
  if (prior) Object.assign(result.body,JSON.parse(prior.result),{replay:true})
  else {
    const katkoPack=reward42(db,id,'quest',questId,now,random)
    db.prepare('INSERT INTO katko42_actions VALUES(?,?,?,?)').run(id,action,payload,JSON.stringify({katkoPack}))
    result.body.katkoPack=katkoPack
  }
  return result
}

export function createKatko43(db,env,{clock=Date.now,random=Math.random}={}) {
  const enabled=env.PIRSTALE_KATKO43==='1'
  const schema=db.prepare("SELECT 1 FROM sqlite_schema WHERE name='katko43_clock'").get()
  if (!schema && !enabled) return undefined
  if (!schema || !db.prepare('PRAGMA foreign_keys').get().foreign_keys) throw Error('Kätkö: tarkista 0006 ja vierasavaimet.')
  if (enabled) db.prepare('INSERT OR IGNORE INTO katko43_clock VALUES(1,?)').run(Math.floor(clock()/DAY)*DAY)
  const epoch=db.prepare('SELECT epoch FROM katko43_clock WHERE singleton=1').get()?.epoch
  if (epoch==null && !enabled) return undefined
  let txNow, notices
  const views=projection(db)
  let pending=Promise.resolve()
  // Maintenance uses the same queue, but takes its backup outside a transaction.
  function exclusive(operation) {
    const task=pending.then(operation)
    pending=task.catch(()=>{})
    return task
  }
  function transaction(operation) {
    return exclusive(async()=>{
      db.exec('BEGIN IMMEDIATE')
      try {
        notices=[]
        txNow=clock()
        const run=()=>operation(txNow)
        const result=enabled ? await withRaidPayout42(db,{now:txNow,epoch,random},run) : await run()
        db.exec('COMMIT')
        for (const send of notices) void Promise.resolve().then(send).catch(()=>{})
        return result
      } catch (error) {
        if (db.isTransaction) db.exec('ROLLBACK')
        throw error
      } finally {txNow=undefined; notices=undefined}
    })
  }
  function wrap(engine) {
    async function handleRequest(req) {
      try {
        return await transaction(async now=>{
          const {query,input,actorProfile}=req
          if (query.has('katko43')) {
            require43(enabled,503,'Kätkö ei ole käytössä.')
            const body=await command(db,engine,req,now,epoch,strategyActive43(db,env))
            checkUnitLocks43(db,actorProfile,body.g,now)
            return {status:200,body}
          }
          const owner=actorProfile ?? input?.profile ?? query.get('profile')
          if (typeof owner==='string' && req.method!=='GET') {
            const locked=views.locked(owner)
            const targets=[input?.heroId,input?.select,input?.hero?.id,input?.targetId,input?.sacrificeId,
              ...(Array.isArray(input?.heroes) ? input.heroes : []),
              ...(input?.kind==='request_card' && Array.isArray(input.cards) ? input.cards.map(card=>card?.heroId) : [])]
            require43(!targets.some(id=>locked.has(id)),409,'Sankari on linnan palveluksessa.')
          }
          if (query.has('hideout') && (enabled || (typeof owner==='string' && migrated(db,owner)))) {
            return {status:409,body:{error:'Vanha Kätkö on suljettu.'}}
          }
          if (enabled && query.has('economy') && req.method==='POST' && input?.kind==='merchant_quest') {
            return quest(db,engine,req,now,random)
          }
          if (typeof owner==='string' && typeof input?.action==='string' &&
              (query.has('economy') || query.has('character') || query.has('open'))) {
            require43(!db.prepare('SELECT 1 FROM katko42_actions WHERE owner=? AND action=?').get(owner,input.action),
              409,'Tunniste kuuluu toiselle toiminnolle.')
          }
          return engine.handleRequest(req)
        })
      } catch (error) {
        if (Number.isInteger(error.status)) return {status:error.status,body:{error:error.message}}
        throw error
      }
    }
    return {handleRequest,reconcile:now=>transaction(()=>engine.reconcile(now)),
      getPublicState:()=>transaction(()=>engine.getPublicState())}
  }
  return {...views,wrap,exclusive,afterCommit:send=>notices.push(send)}
}