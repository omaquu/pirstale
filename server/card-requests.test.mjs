import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createEconomyLedger} from './economy-ledger.mjs'
import {createWorkshopEngine,makeInitialTableState,normalizeProfile} from './workshop-core.mjs'
import {starterDraft,freshCondition} from '../src/cards/equipment.mjs'

function market(){
  const a=randomUUID(),b=randomUUID(),c=randomUUID()
  const row = (id,name,tier) => {
    const hero={id,name,tier,packId:'usvavala',affinity:'Taikuri'}
    return {hero,draft:{...starterDraft,hero},condition:{...freshCondition}}
  }
  let table=makeInitialTableState(), store=new Map([a,b,c].map((id,i)=>[id,normalizeProfile({
    player:'Koe'+i,active:'active'+i,heroes:[row('active'+i,'Sumu',0),row('spare'+i,'Kaiku',3)],gold:20,gearStock:{fieldwork:1,ax_soot_head:2},
  })]))
  const storage={...createEconomyLedger(()=>store,v=>{store=v}),getTable:async()=>table,setTable:async v=>{table=v},
    getProfile:async id=>store.get(id),setProfile:async(id,v)=>store.set(id,v)}
  const engine=createWorkshopEngine({storage})
  const send=async(profile,input,action=randomUUID())=>engine.handleRequest({method:'POST',actorProfile:profile,query:new URLSearchParams('economy=1'),input:{profile,action,...input}})
  const list=async id=>(await engine.handleRequest({method:'GET',actorProfile:id,query:new URLSearchParams({profile:id,market:1})})).body
  return {a,b,c,send,list,read:id=>store.get(id)}
}
const order={kind:'request_card',wanted:'hero:Kaiku:3',priceCents:1250}
test('Gold request escrows the exact quote, never a normal sale, settles once less tax',async()=>{
  const {a,b,c,send,list,read}=market()
  const key=randomUUID()
  for(const priceCents of [-1,0,1.5,100001])assert.equal((await send(a,{...order,priceCents})).status,400)
  assert.equal((await send(a,{...order,wanted:'hero:Kaiku:0'})).status,400)
  assert.equal((await send(a,order,key)).status,200)
  assert.equal((await send(a,order,key)).status,200)
  assert.equal(read(a).gold,7.5)
  assert.equal((await send(a,order)).status,409)
  const board=await list(b);assert.equal(board.marketListings.length,0)
  const [offer]=board.cardRequests;assert.equal(offer.own,false);assert.ok(!JSON.stringify(offer).includes(a))
  const listingId=offer.id
  for(const kind of ['buy','cancel','bid','discount','cancel_request'])assert.notEqual((await send(b,{kind,listingId,expectedPriceCents:1250,bidCents:1500})).status,200)
  const deal={kind:'fill_request',listingId,heroId:'spare1'}
  for(const [who,args] of [[a,{heroId:'spare0'}],[b,{heroId:'active1'}],[b,{heroId:null,itemId:'fieldwork'}],[b,{heroId:'spare2'}]])assert.notEqual((await send(who,{...deal,...args})).status,200)
  const receipt=randomUUID()
  assert.equal((await send(b,deal,receipt)).status,200)
  assert.equal((await send(b,deal,receipt)).status,200)
  assert.equal((await send(c,{...deal,heroId:'spare2'})).status,409)
  assert.equal(read(b).gold,31.25);assert.equal(read(a).gold,7.5)
  assert.equal(read(b).heroes.length,1);assert.ok(read(a).heroes.some(r=>r.hero.id==='spare1'))
  assert.equal((await list(a)).cardRequests.length,0)
})
test('Cancel refunds the owner, and a card-for-card exchange transfers both assets once',async()=>{
  const {a,b,send,list,read}=market()
  const cancel=async()=>{
    const [mine]=(await list(a)).cardRequests;assert.ok(mine.own)
    const payload={kind:'cancel_request',listingId:mine.id}
    assert.equal((await send(b,payload)).status,403)
    assert.equal((await send(a,payload)).status,200)
    assert.equal((await send(a,payload)).status,409)
  }
  await send(a,order);await cancel();assert.equal(read(a).gold,20)
  const swap={kind:'request_card',wanted:'gear:fieldwork',heroId:'spare0'}
  assert.equal((await send(a,{...swap,priceCents:123})).status,400)
  assert.equal((await send(a,swap)).status,200);assert.equal(read(a).heroes.length,1)
  await cancel();assert.equal(read(a).heroes.length,2)
  assert.equal((await send(a,swap)).status,200)
  const [r]=(await list(b)).cardRequests;assert.equal(r.offered,'hero:Kaiku:3')
  assert.equal((await send(b,{kind:'fill_request',listingId:r.id,itemId:'fieldwork'})).status,200)
  assert.equal(read(a).gearStock.fieldwork,2);assert.equal(read(b).gearStock.fieldwork??0,0)
  assert.ok(read(b).heroes.some(r=>r.hero.id==='spare0'));assert.equal(read(b).gold,20)
})

test('Bundle offers reserve and return every card and cent, including stacked copies',async()=>{
  const {a,b,c,send,list,read}=market()
  const h={heroId:'spare0'},axe={itemId:'ax_soot_head'}
  const bid={kind:'request_card',wanted:'gear:fieldwork',cards:[h,axe,axe],priceCents:1250}
  const before=structuredClone(read(a))
  for(const cards of [[h,h],[axe,axe,axe],[h,null],[h,{heroId:'active0'}],[{...h,...axe}],[h,{itemId:'fieldwork'}],Array(11).fill(axe)]) {
    assert.notEqual((await send(a,{...bid,cards})).status,200)
    assert.deepEqual(read(a),before)
  }
  assert.equal((await send(a,{...bid,priceCents:2001})).status,409)
  assert.deepEqual(read(a),before)
  const post=async()=>{
    assert.equal((await send(a,bid)).status,200)
    const [row]=(await list(b)).cardRequests
    assert.equal(row.priceCents,1250);assert.deepEqual(row.cards,['hero:Kaiku:3','gear:ax_soot_head','gear:ax_soot_head'])
    assert.ok(!JSON.stringify(row).includes('spare0'))
    assert.equal(read(a).gold,7.5);assert.equal(read(a).heroes.length,1);assert.equal(read(a).gearStock.ax_soot_head??0,0)
    return row.id
  }
  const cancel={kind:'cancel_request',listingId:await post()}
  assert.equal((await send(a,cancel)).status,200);assert.equal((await send(a,cancel)).status,409)
  assert.equal(read(a).gold,20);assert.equal(read(a).gearStock.ax_soot_head,2);assert.equal(read(a).heroes.length,2)
  const deal={kind:'fill_request',listingId:await post(),itemId:'fieldwork'}
  assert.equal((await send(b,deal)).status,200);assert.equal((await send(c,deal)).status,409)
  assert.equal(read(b).gold,31.25);assert.equal(read(b).gearStock.ax_soot_head,4)
  assert.equal(read(b).heroes.filter(r=>r.hero.id==='spare0').length,1)
  assert.equal(read(b).gearStock.fieldwork??0,0);assert.equal(read(a).gearStock.fieldwork,2)
})
