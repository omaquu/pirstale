// The real raid resolver, no hosted traffic, identities or rewards.
import { createWorkshopEngine } from '../server/workshop-core.mjs'
let saved
const engine = createWorkshopEngine({
  allowPreviewBosses:true, storage:{getTable:async()=>saved,setTable:async t=>{saved=t},getProfile:async()=>undefined,setProfile:async()=>{}},
})
// The hourly recruitment window may be open on a fresh fixture.
let idle = await engine.getPublicState()
if(idle.round.phase==='PLAY_CARD') {
  saved.round.phaseEndsAt=Date.now()-1
  idle = await engine.getPublicState()
}
if(idle.round.phase!=='IDLE')throw Error('Missing idle state')
const raid = await engine.handleRequest({method:'POST',query:new URLSearchParams('demoRaid=1'),input:{bossId:'spider',count:3}})
if(!raid.body?.round || raid.body.round.phase==='IDLE')throw Error('Missing local raid')
saved.round.phaseEndsAt=Date.now()-1
const battle = await engine.getPublicState()
if(battle.round.phase!=='REVEAL_AND_BATTLE' || !battle.round.timeline.length)throw Error('Missing battle')
process.stdout.write(JSON.stringify({idle,raid:battle}))
