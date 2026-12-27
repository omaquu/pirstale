import test from 'node:test';
import assert from 'node:assert/strict';
import {create46,dispatch42} from '../../src/katko/realm42.mjs';
import {scout39,beginDefense} from '../../src/katko/game.mjs';
import {moves,canReach} from '../../src/katko/combat.mjs';
import {commander49} from '../../src/katko/artillery49.mjs';
import {coords,site,startSites} from '../../src/katko/land.mjs';
import {reveal} from '../../src/katko/vision.mjs';
import {station37} from '../../src/katko/nav37.mjs';
import {quarry39} from '../../src/katko/arena39-stone.mjs';
import {isWall,lens39} from '../../src/katko/arena39-camera.mjs';
import {wallPlan46} from '../../src/katko/idle.mjs';
const order=(g,k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
function start(){
 const g=create46(1800000123456,731);
 order(g,'build46',0,1);order(g,'hire46',24,5,g.last+20000);
 order(g,'transfer43',[-1,1,24,0],g.home);
 return g;
}
test('Muuri murtuu vain oikean retkisankarin linnanvalloituksessa',()=>{
 const g=start(),fort=startSites(g.seed).find(t=>t.kind==='fort'), id=commander49(g);
 reveal(g,...coords(fort.id));
 const at=station37(g,fort.id),plain=structuredClone(g);plain.at=at;
 assert.throws(()=>order(plain,'catapult49',id,g.home));
 const normal=scout39(plain,fort.id);assert.ok(normal.blocks.includes(18));
 order(g,'catapult49',id,g.home);g.at=at;
 const before=structuredClone(g),preview=scout39(g,fort.id);assert.deepEqual(g,before);
 order(g,'fight',fort.id);
 const b=JSON.parse(JSON.stringify(g.battle));
 assert.deepEqual(b.siege,preview.siege);
 assert.equal(b.siege.breach,18);assert.ok(!isWall(b,18));assert.equal(b.blocks.length,5);
 assert.ok(b.units.find(u=>u.side).shield<normal.units.find(u=>u.side).shield);
 for(const upright of [true,false]){
   const l=lens39(1280,720,{upright,top:40,bottom:650,field:1100,x:0},null,1,b);
   const mesh=quarry39(b,l),intact=quarry39(normal,l);
   assert.notEqual(mesh.count,intact.count);
   assert.ok(mesh.data.every(Number.isFinite));
 }
 const archer={type:25,side:0};
 assert.equal(canReach(archer,17,19,normal.siege),false);
 assert.equal(canReach(archer,17,19,b.siege),true);
 b.command=false;b.turn=0;b.units[0].cell=17;b.units=b.units.slice(0,1);
 assert.ok(moves(b).has(18));assert.ok(!moves(b).has(29));
});
test('Valmis kivimuuri suojaa omassa puolustuksessa, ei keskeneräinen työmaa',()=>{
 const g=start();g.level.castle=2;
 Object.assign(g.stock,{gold:1000,ore:380,crystal:50,food:280});
 order(g,'transfer43',[1,0,24,0],g.home);
 const shield=()=>{
   const clone=structuredClone(g);
   beginDefense(clone,site(...coords(g.home),g.seed),{id:'siege',owner:'enemy',name:'Piirittäjä'});
   return clone.battle.units.find(u=>!u.side).shield;
 };
 const base=shield();
 for(const [tier,bonus,hours] of [[1,5,2],[2,15,24]]){
   const prev=shield();order(g,'walls',tier);
   const end=wallPlan46(g).job.end;
   assert.equal(end-g.last,3600000*hours);
   order(g,'sync',null,null,end-1);assert.equal(shield(),prev);
   order(g,'sync',null,null,end);assert.equal(shield(),base+bonus);
 }
});

test('Muurioppaan yhteenveto näyttää valmiin tason ja todellisen alkukilven',async()=>{
 const g=create46(1800000123456,731);
 const api=await import('../../src/katko/fort39.mjs');
 assert.equal(typeof api.wallSummary49,'function');
 assert.match(api.wallSummary49(g),/Ei muuria/);
 g.walls=2;assert.match(api.wallSummary49(g),/Kivimuuri.*15/);
});
