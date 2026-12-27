import test from 'node:test';
import assert from 'node:assert/strict';
import {create46,dispatch42} from '../../src/katko/realm42.mjs';
import {beginDefense,scout39} from '../../src/katko/game.mjs';
import * as C from '../../src/katko/combat.mjs';
import {startSites,coords,site} from '../../src/katko/land.mjs';
import {station37} from '../../src/katko/nav37.mjs';
import {reveal} from '../../src/katko/vision.mjs';
const order=(g,k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
function start(){
 const g=create46(1800000123456,125);
 order(g,'build46',0,1);order(g,'hire46',24,6,g.last+20000);
 order(g,'transfer43',[-1,1,24,0],g.home);
 return g;
}
test('Encounter snapshot from site, no imaginary hero at an unled quarry, real expedition hero on either side',()=>{
 const g=start(), mine=startSites(g.seed).find(t=>t.kind==='ore');
 g.at=station37(g,mine.id);reveal(g,...coords(mine.id));
 const plain=scout39(g,mine.id);assert.ok(plain);assert.ok(plain.field50);
 assert.equal(plain.rival50,undefined);
 const live=structuredClone(g);order(live,'fight',mine.id);
 assert.deepEqual(live.battle.field50,plain.field50);
 assert.deepEqual(JSON.parse(JSON.stringify(plain.field50)),plain.field50);
 const rival=g.invaders[0];rival.at=mine.id;
 const duel=scout39(g,mine.id);assert.equal(duel.rival50.name,rival.name);
 assert.equal(duel.rival50.profile,rival.leader);
 beginDefense(g,{x:mine.x,y:mine.y,id:mine.id,danger:0,name:'Partio'}, {...rival,hero:g.leader});
 assert.equal(g.battle.rival50.name,rival.name);
 assert.equal(g.battle.leader,g.leader);
});

function duel(side,from=33,to=37,type=25){
 const unit=(side,type,cell,n)=>({side,type,cell,hp:C.cards[type].hp*n,max:C.cards[type].hp*n,shield:0,rank46:1});
 return {field50:{heights:Array(77).fill(0)},units:[unit(side,type,from,4),unit(1-side,24,to,10)],turn:0,command:false,round:1,blocks:[],leader:0};
}
test('Higher ground reduces ranged hits before shields on both sides; no random rerolls or close penalties',()=>{
 start();
 for(const side of [0,1])for(const step of [0,1,2]){
  const b=duel(side);b.field50.heights[37]=step;b.units[1].shield=3;
  assert.ok(C.act(b,37));assert.equal(b.events[0].n,17-step*5);
  assert.equal(b.events[0].absorb,3);
  const down=duel(side);down.field50.heights[33]=step;
  assert.ok(C.act(down,37));assert.equal(down.events[0].n,20);
  const close=duel(side,33,34,24);close.field50.heights[34]=step;
  assert.ok(C.act(close,34));assert.equal(close.events[0].n,C.cards[24].atk*4);
 }
});
test('Location profiles: stable, reachable, no summit at spawn and no two-tier cliffs',async()=>{
 const {field50}=await import('../../src/katko/ground50.mjs');
 const kinds=new Set();
 for(let x=-70;x<=70;x++)for(let y=-15;y<=15;y+=2){
  const m={x,y,kind:'npc'},f=field50(m,991,'grass');kinds.add(f.kind);
  assert.deepEqual(field50(m,991,'grass'),f);
  assert.equal(f.heights.length,77);assert.ok(f.heights.includes(2));
  for(const c of [...C.allyCells,20,42,64,40])assert.ok(f.heights[c]<2);
  for(let i=0;i<77;i++)for(const j of C.adjacent(i))assert.ok(Math.abs(f.heights[i]-f.heights[j])<=1);
 }
 assert.equal(kinds.size,7);
});

test('Selected unit tactic travels through the real command queue and cannot be forged',()=>{
 const g=start();g.battle={...duel(0),log:[],events:[],serial:0,speedOrder38:true};
 g.battle.units[1].shield=12;
 const moves=C.unitMoves50?.(g.battle);assert.equal(moves?.length,2);
 const orig=structuredClone(g.battle);
 for(const c of [-1,2,1.3,'1']){
   assert.throws(()=>order(g,'act',37,c));assert.deepEqual(g.battle,orig);
 }
 const standard=structuredClone(orig);assert.ok(C.act(standard,37));
 order(g,'act',37,1);
 assert.equal(g.battle.events[0].op,'sunder');
 assert.ok(g.battle.units[1].hp<standard.units[1].hp);
 assert.ok(g.battle.log[0].includes(moves[1].name));
 assert.equal(g.battle.serial,1);
});
test('First aid and protective wrap have distinct results and share the charge cap',()=>{
 start();const b=duel(0,33,34,26),u=b.units[1];
 u.side=0;u.hp=u.max-6;b.units.push({...u,cell:39,side:1});
 const prev=u.hp;b.units[0].used=2;
 assert.ok(C.act(b,34,1));assert.ok(u.shield>0&&u.hp>prev);
 assert.equal(b.units[0].used,3);
 b.command=false;b.turn=0;u.hp--;assert.equal(C.act(b,34,1),false);
});

test('30 printed units keep their original and gain one valid alternate tactic, no catalogue mutation',()=>{
 start();const cards=structuredClone(C.cards);assert.equal(cards.length,30);
 for(const c of C.cards){
  const ally=c.target==='ally',to=c.range===1?34:35;
  const b=duel(0,33,to,c.id),actor=b.units[0];
  if(ally){b.units[1].side=0;b.units[1].hp-=7;b.units.push({...b.units[1],side:1,cell:64})}
  const list=C.unitMoves50(b);assert.equal(list[0].name,c.skill);assert.ok(list[1].desc);
  assert.ok(C.act(b,to,1),c.name);assert.ok(b.events.length);
  for(const u of b.units)assert.ok(Number.isFinite(u.hp+u.shield)&&u.hp>=0&&u.shield>=0);
  assert.ok(actor.hp>0);
 }
 assert.deepEqual(C.cards,cards);
});
test('Melee splash on a hill stays melee, while commander projectiles use elevation',()=>{
 start();const b=duel(0,33,34,2);b.units.push({...b.units[1],cell:35});b.field50.heights[35]=1;
 assert.ok(C.act(b,34,1));assert.equal(b.events.find(e=>e.cell===35).uphill,undefined);
 const shot=duel(0);shot.leader=1;shot.command=true;shot.field50.heights[37]=2;
 assert.ok(C.cast(shot,0,37));assert.equal(shot.events[0].uphill,50);
});

test('AI plays 48 encounters through to a result, including after JSON round trips',()=>{
 const g=start();
 for(let n=0;n<48;n++){
   const x=n-24,y=n*5-120,m={x,y,id:`${x},${y}`,danger:n%7,name:'Partio'};
   const field=structuredClone(g);field.at=m.id;
   beginDefense(field,m,{...field.invaders[0],hero:field.leader});
   let b=field.battle;
   for(let j=0;!b.result&&j<600;j++){
     if(j%7===0)b=JSON.parse(JSON.stringify(b));
     if(b.command)assert.ok(C.cast(b,0,C.targets(b,0)[0].cell));
     else assert.ok(C.act(b,C.ai(b).to));
     const positions=new Set();
     for(const unit of b.units.filter(u=>u.hp>0)){
       assert.ok(!positions.has(unit.cell)&&!b.blocks.includes(unit.cell));positions.add(unit.cell);
     }
   }
   assert.ok(b.result);
 }
});
