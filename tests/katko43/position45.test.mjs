import test from 'node:test';
import assert from 'node:assert/strict';
import {create43,dispatch42} from '../../src/katko/realm42.mjs';
import {plan43,transfer43} from '../../src/katko/muster43.mjs';
import {reserve42} from '../../src/katko/roster42.mjs';
import {begin,cards,speedOf,turnOrder38} from '../../src/katko/combat.mjs';

const run=(g,k,a,b=g.home)=>dispatch42(g,{rev:g.rev,k,a,b},g.last).reply;
const move=(g,...a)=>run(g,'transfer43',a);
const reload=g=>JSON.parse(JSON.stringify(g));
function world(guard=[],party=[]){
  const g=create43(0,731);
  for(const [h,groups] of [[g.posts42[0],guard],[g,party]])for(const [id,n=1,rune] of groups){
    g.bag[id]=(g.ready[id]+=n)+1;
    h.army.push(id);h.troops42[id]=n;
    if(rune){h.runes[id]=rune;if(!g.owned.includes(rune))g.owned.push(rune)}
  }
  return g;
}

test('Empty slot seven is a real target even for the first two identical recruits',()=>{
  let g=world();g.bag[24]=3;g.ready[24]=2;
  move(g,-1,0,24,0);move(g,-1,1,24,0);
  assert.equal(reserve42(g,24),0);
  assert.equal(plan43(g,[0,0,24,6],g.home).error,undefined);
  move(g,0,0,24,6);move(g,1,1,24,3);
  g=reload(g);
  const b=begin(structuredClone(g),false);
  assert.equal(b.units.find(u=>!u.side).cell,36);
  g.walls=1;g.level.castle=2;
  g.pending=[{id:'a',at:g.home,attacker:'Testi',name:'Kotipiha',owner:'npc',attackerId:'enemy',hero:null}];
  run(g,'defend','a',null);
  assert.equal(g.battle.units.find(u=>!u.side).cell,57);
  assert.deepEqual(g.troops42,{24:1});
  assert.deepEqual(g.posts42[0].troops42,{24:1});
});
test('The last single soldier can swap with a different stack, never abandon its post',()=>{
  const g=world([[24,1,'guard']],[[0,3,'swift'],[25]]);
  const before=structuredClone(g);
  assert.throws(()=>move(g,0,1,24,6),/viimeinen|jätä/i);
  assert.deepEqual(g,before);
  move(g,0,1,24,0);
  assert.deepEqual(g.troops42,{24:1,25:1});assert.deepEqual(g.runes,{24:'guard'});
  assert.deepEqual(g.posts42[0].troops42,{0:3});assert.deepEqual(g.posts42[0].runes,{0:'swift'});
  move(g,1,0,25,6);
  assert.deepEqual(g.army,[24]);assert.deepEqual(g.posts42[0].army,[0,25]);
  move(g,1,0,24,6);
  assert.deepEqual(g.troops42,{25:1});assert.deepEqual(g.posts42[0].runes,{0:'swift',24:'guard'});
});

test('Last stack can split, merge with its twin in either direction and keep the original rune',()=>{
  const g=world([[24,3,'guard']],[[24],[0]]);
  move(g,0,1,24,0);
  assert.equal(g.posts42[0].troops42[24],2);assert.equal(g.troops42[24],2);
  move(g,1,0,24,5);
  assert.deepEqual(g.army,[0]);assert.deepEqual(g.posts42[0].troops42,{24:4});
  move(g,0,1,24,6);
  assert.equal(g.posts42[0].troops42[24],3);assert.equal(g.troops42[24],1);
  assert.deepEqual(g.posts42[0].runes,{24:'guard'});assert.deepEqual(g.runes,{});
  assert.equal(reserve42(g,24),0);
});

test('Merging cannot discard a second attached rune, even when the target row is full',()=>{
  const g=world([[24,2,'guard'],[0]],[[24,1,'swift'],[1],[2],[3],[4],[5],[6]]);
  const before=structuredClone(g);
  assert.throws(()=>move(g,0,1,24,0),/riimu/i);assert.deepEqual(g,before);
  move(g,0,1,0,6);
  assert.equal(g.army.length,7);assert.deepEqual(g.posts42[0].army,[24,6]);
  assert.deepEqual(g.runes,{24:'swift'});assert.deepEqual(g.posts42[0].runes,{24:'guard'});
});

test('Two single identical guards cannot become a ghost or an empty army',()=>{
  const g=world([[24]],[[24]]),old=structuredClone(g);
  for(const a of [[0,1,24,0],[1,0,24,0],[1,0,24,6],[0,-1,24,0],[0,0,24,7],[1,1,0,1]]){
    assert.throws(()=>move(g,...a));assert.deepEqual(g,old);
  }
});
test('Full garrison and scout use their own slots; the faster rear group still plays first',()=>{
  const g=world([[0],[1],[2],[3],[4],[5],[6]],[[6,1,'swift'],[5],[4],[3],[2],[1],[0]]);
  move(g,0,0,6,0);move(g,1,1,6,1);
  const b=begin(structuredClone(g),false);
  const allies=b.units.filter(u=>!u.side);
  assert.deepEqual(allies.map(u=>u.cell),[12,33,56,36,24,46,34]);
  assert.deepEqual(allies.map(u=>u.type),[5,6,4,3,2,1,0]);
  assert.equal(new Set(b.units.map(u=>u.cell)).size,b.units.length);
  const order=turnOrder38(b,b.units.length+1).filter(i=>i>=0).map(i=>b.units[i]);
  assert.equal(order[0].type,6);assert.equal(speedOf(order[0]),6);
  assert.ok(order.every((u,i)=>!i||speedOf(order[i-1])>=speedOf(u)));
  g.walls=2;g.level.castle=3;
  g.pending=[{id:'a',at:g.home,attacker:'Testi',name:'Kotipiha',owner:'npc',attackerId:'enemy',hero:null}];
  run(g,'defend','a',null);
  const guard=g.battle.units.filter(u=>!u.side);
  assert.deepEqual(guard.map(u=>u.cell),[12,33,56,13,24,46,57]);
  assert.deepEqual(guard.map(u=>u.type),[6,1,2,3,4,5,0]);
  assert.ok(guard.every(u=>!g.battle.blocks.includes(u.cell)));
});
import {deckPlan41,fan42,slotHit43} from '../../src/katko/deck41.mjs';
test('Fixed hit lanes contain their own centres, lifted cards clear the next row and open drawer',()=>{
  for(const [w,h] of [[320,640],[390,844],[540,390],[640,360],[844,390],[1280,720],[1440,900],[2560,1080]]){
    const v=deckPlan41(w,h);v.drawerOpen=true;
    for(const [j,row] of v.rows.entries())for(const [i,r] of row.slots.entries()){
      const lane=slotHit43(row,i),base=fan42(v,j,i,0),peak=fan42(v,j,i,1);
      assert.ok(lane.x>=row.header.x-1e-6&&lane.x+lane.w<=row.header.x+row.header.w+1e-6);
      assert.ok(r.x>=row.header.x-1e-6 && r.x+r.w<=row.header.x+row.header.w+1e-6);
      assert.ok(Math.abs((base.x+base.w/2)-(r.x+r.w/2))<.01);
      assert.ok(peak.y>=row.header.y-.01,`${w}×${h} slot ${i} covers drawer or other row`);
      assert.ok(peak.w>=base.w);
      assert.ok(lane.w>0 && lane.h>0);
    }
  }
});
import {slots45} from '../../src/katko/slots45.mjs';
import {rng} from '../../src/katko/rules.mjs';
test('Stale, duplicated and fallen position hints cannot deploy ghosts',()=>{
  const g=world([[24]],[[0],[1],[2]]);
  g.troops42[1]=0;g.ready[1]=0;
  g.posts42[0].scoutSlots45=[1,2,2,24,1,1,1];
  const b=begin(g,false);
  assert.deepEqual(b.units.filter(u=>!u.side).map(u=>[u.type,u.cell]),[[0,12],[2,33]]);
});
test('10,000 seeded legal orders conserve trained counts, slots and equipped runes across both rows',()=>{
  const rand=rng(731),pick=a=>a[Math.floor(rand()*a.length)];
  let g=world([[0,4,'guard'],[1,2],[2,2],[3],[4],[5],[6]],[[0,2],[1,1,'swift'],[7,4],[8],[9],[10],[11]]);
  const trained=g.ready.slice(),owned=g.bag.slice();
  for(let n=0,steps=0;n<10000;){
    assert.ok(++steps<50000);
    const from=pick([0,1]),to=pick([0,1]),id=pick((from?g:g.posts42[0]).army),index=pick([0,1,2,3,4,5,6]);
    const a=[from,to,id,index],plan=plan43(g,a,g.home);
    if(plan.error)continue;
    assert.equal(transfer43(g,a,g.home),plan.label);
    if(++n%100===0)g=reload(g);
    const p=g.posts42[0];
    for(const h of [p,g]){
      const slots=slots45(h,h===p?p.slots45:p.scoutSlots45);
      assert.deepEqual(slots.filter(i=>i!=null),h.army);
      assert.ok(h.army.length&&h.army.length<=7);
      assert.deepEqual(Object.keys(h.troops42).map(Number),h.army.slice().sort((a,b)=>a-b));
      assert.ok(h.army.every(i=>h.troops42[i]>0&&h.troops42[i]<=cards[i].cap));
      assert.ok(Object.keys(h.runes).every(i=>h.army.includes(+i)));
    }
    assert.deepEqual([...Object.values(p.runes),...Object.values(g.runes)].sort(),['guard','swift']);
    assert.deepEqual(g.ready,trained);assert.deepEqual(g.bag,owned);
    trained.forEach((v,i)=>assert.equal((g.troops42[i]??0)+(p.troops42[i]??0),v));
  }
});
test('Cap-limited merge leaves the remainder with its original rune and frees no phantom reserve',()=>{
  const g=world([[24,3,'guard'],[0]],[[24,11,'swift']]);
  const p=plan43(g,[0,1,24,6],g.home);
  assert.equal(p.index,0);assert.equal(g.posts42[0].troops42[24],3);
  move(g,0,1,24,6);
  assert.equal(g.troops42[24],12);assert.equal(g.posts42[0].troops42[24],2);
  assert.equal(g.runes[24],'swift');assert.equal(g.posts42[0].runes[24],'guard');
  assert.equal(reserve42(g,24),0);
  assert.throws(()=>move(g,0,1,24,6),/täysi/);
});
test('Reserve exchanges disclose rune removal and retain the owned rune',()=>{
  const g=world([[24,3,'guard'],[0]],[[1]]);
  assert.match(move(g,0,-1,24,0),/riimu/i);
  assert.deepEqual(g.posts42[0].runes,{});assert.ok(g.owned.includes('guard'));
  assert.equal(reserve42(g,24),3);
  move(g,-1,1,24,6);run(g,'rune',24,'guard');
  assert.equal(g.runes[24],'guard');assert.equal(reserve42(g,24),0);
});
