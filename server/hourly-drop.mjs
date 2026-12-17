import { randomInt, randomUUID } from 'node:crypto'
import { normalizeProfile } from './workshop-core.mjs'
import { availableHeroPacks } from '../src/cards/heroPacks.mjs'

const HOUR=3600000, RESERVED=90000, OPEN=60000, NOTICE=15000
const display = value => String(value??'').replace(/[^\p{L}\p{M}\p{N}_ -]/gu,'').trim().slice(0,25)
const active = d => d?.phase==='reserved' || d?.phase==='open'

// One channel per hosted installation. SQLite and the signed-in game share profile IDs.
// A pending round and its entries are bounded to one row, deleted after the final banner.
export function createDrops({db,provider,chat,clock=Date.now,pick=randomInt,profileId,exclude=[]}) {
  if (!['twitch','kick'].includes(provider)) throw new Error('Unsupported chat provider')
  db.exec('CREATE TABLE IF NOT EXISTS hourly_pack (channel TEXT PRIMARY KEY, payload TEXT NOT NULL)')
  const read=db.prepare('SELECT payload FROM hourly_pack WHERE channel=?')
  const save=db.prepare('INSERT INTO hourly_pack VALUES(?,?) ON CONFLICT(channel) DO UPDATE SET payload=excluded.payload')
  const banned=db.prepare('SELECT 1 FROM player_bans WHERE profile_id=?')
  const state=()=>JSON.parse(read.get(provider)?.payload??'{"due":0,"drop":null}')
  const write=s=>save.run(provider,JSON.stringify(s))
  const available=()=>{
    const data=db.prepare("SELECT data FROM table_state WHERE id='main'").get()?.data
    return availableHeroPacks(data?JSON.parse(data).rules?.catalog:undefined).some(p=>p.id==='usvavala')
  }
  const presence=new Map(), muted=new Set(exclude.map(s=>s.trim().toLowerCase()).filter(Boolean))
  const nowKey=id=>profileId(provider==='kick'?'kick:'+id:String(id))
  let checking=false, nextCheck=0
  function note(session) {
    if (provider==='kick' && session?.provider==='kick' && session.exp>clock()) {
      presence.set(session.profileId,{name:display(session.name),until:Math.min(session.exp,clock()+90000)})
    }
  }
  async function candidates() {
    const result = new Map()
    if(provider==='twitch') {
      for(const row of await chat.roster()) {
        if(!/^\d+$/.test(row.id) || muted.has(String(row.id))) continue
        result.set(await nowKey(row.id),display(row.name))
      }
    } else for(const [key,row] of presence) {
      if(row.until>clock()) result.set(key,row.name)
      else presence.delete(key)
    }
    return [...result].filter(([key,name])=>name && !muted.has(name.toLowerCase()) && !banned.get(key))
  }
  function publicState(){
    const now=clock(), d=state().drop
    if (!d || d.endsAt<=now) return {now,drop:null}
    const {id,phase,name,endsAt,changedAt}=d
    return {now,drop:{provider,id,phase,name,endsAt,changedAt,entries:Object.keys(d.entries).length}}
  }
  async function announce(s) {
    const d=s.drop
    const seconds=Math.ceil((d.endsAt-clock())/1000)
    const lines={
      reserved:`✨ @${d.name} löysi Usvavala-pakan! Kirjoita !claim ${seconds} sekunnin kuluessa.`,
      open:`🌙 Pakka vapautui! Muut voivat osallistua arvontaan: !claim (${seconds} s). Yksi osallistuminen per tili.`,
      won:`🎉 @${d.name} sai Usvavala-pakan! Avaa Varasto samalla tilillä: https://omaquu.github.io/pirstale/play/#inventory`,
      expired:'Usvavala-jako päättyi ilman voittajaa.'
    }
    try { await chat.send(lines[d.phase]) }
    catch {
      // A missed announcement must not cost a player a claim opportunity or roll back a prize.
      console.warn('drop_chat_notice_failed',provider,d.phase)
      const current=state()
      if(current.drop?.id===d.id && current.drop.phase===d.phase && active(d)) {
        current.drop=null;current.due=clock()+60000;write(current)
      }
    }
  }
  async function finish(s,key,name) {
    const now=clock(),d=s.drop
    db.exec('BEGIN IMMEDIATE')
    try {
      const current=state().drop
      if(current?.id!==d.id || !active(current)) {db.exec('ROLLBACK');return false}
      if(key && (banned.get(key) || !available())) key=null
      if(key){
        const row=db.prepare('SELECT data FROM profiles WHERE id=?').get(key)
        const player=normalizeProfile(row?JSON.parse(row.data):undefined)
        const packs=player.heroPackInventory
        packs.usvavala=(packs.usvavala??0)+1
        db.prepare('INSERT INTO profiles(id,data,updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at').run(key,JSON.stringify(player),now)
      }
      s.drop={id:d.id,name:key?name:'',phase:key?'won':'expired',endsAt:now+NOTICE,changedAt:now,entries:{}}
      write(s);db.exec('COMMIT')
    } catch(error) {db.exec('ROLLBACK');throw error}
    await announce(s)
    return Boolean(key)
  }
  async function expire(s,now) {
    const d=s.drop
    if(!d || d.endsAt>now) return
    if(!active(d)){s.drop=null;write(s);return}
    if(d.phase==='reserved') {
      if(now-d.endsAt>=OPEN || !await chat.isLive()) {
        s.drop=null;s.due=0;write(s);return
      }
      now=clock()
      d.phase='open';d.changedAt=now;d.endsAt=now+OPEN;d.name='';write(s)
      await announce(s)
    } else {
      const entries=Object.entries(d.entries).filter(([key])=>!banned.get(key))
      const [key,name]=entries.length?entries[pick(entries.length)]:[]
      await finish(s,key,name)
    }
  }
  async function tick(){
    if(checking) return
    checking=true
    try {
      const s=state(), now=clock()
      for (const [k,v] of presence) if(v.until<=now) presence.delete(k)
      if(active(s.drop) || (s.drop && now>=s.drop.endsAt)) {
        await expire(s,now)
        if(s.drop) return
      }
      if(now<nextCheck) return
      nextCheck=Math.min(now+60000,s.due>now?s.due:Infinity)
      if(!await chat.isLive()){ if(s.due){s.due=0;write(s)};return }
      if(!s.due){s.due=now+HOUR;write(s);return}
      if(now<s.due) return
      if(!available()){s.due=now+60000;write(s);return}
      const list=await candidates()
      if(!list.length){s.due=now+60000;write(s);return}
      const [owner,name]=list[pick(list.length)], at=clock()
      s.due=at+HOUR
      s.drop={id:randomUUID(),phase:'reserved',owner,name,changedAt:at,endsAt:at+RESERVED,entries:{}}
      write(s);await announce(s)
    } finally {checking=false}
  }
  // Called only by the authenticated chat transport. Name is cosmetic, never the identity.
  async function claim({id,name,at,messageId}) {
    if(!/^\d+$/.test(id) || !messageId || !Number.isSafeInteger(at) || muted.has(String(id))) return false
    const key=await nowKey(id), now=clock(), s=state(), d=s.drop
    if(!active(d) || at<d.changedAt || at>=d.endsAt || now>=d.endsAt || at>now+5000 || banned.get(key)) return false
    if(d.phase==='reserved') return key===d.owner ? finish(s,key,d.name) : false
    const label=display(name)
    if(d.owner===key || !label || muted.has(label.toLowerCase()) || Object.hasOwn(d.entries,key)) return false
    d.entries[key]=label;write(s);return true
  }
  return {claim,tick,publicState,note}
}
