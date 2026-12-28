import test from 'node:test';
import assert from 'node:assert/strict';
import {create46,dispatch42} from '../../src/katko/realm42.mjs';
import {commander49,enginePlan49,counter51} from '../../src/katko/artillery49.mjs';
import {leaders} from '../../src/katko/combat.mjs';
import {beginDefense} from '../../src/katko/game.mjs';
import {site,coords} from '../../src/katko/land.mjs';
import {siegeDetail51} from '../../src/katko/siege51View.mjs';
import {deckPlan41,slotHit43} from '../../src/katko/deck41.mjs';
import {cityLayout46} from '../../src/katko/city46layout.mjs';
import {drop40} from '../../src/katko/formation40.mjs';
import {begin53,panel53} from '../../src/katko/layout53.mjs';
import {engineSlot59} from '../../src/katko/engineSlot59.mjs';

const start=()=>create46(1800000123456,731);
const order=(g,k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
const reload=g=>JSON.parse(JSON.stringify(g));
function denied(g,...args){
  const before=structuredClone(g);
  assert.throws(()=>order(g,...args));
  assert.deepEqual(g,before);
}

test('Oma varustus kummallekin fyysiselle kortille, sama reservi ja lukittu tehtävä',t=>{
  const saved=leaders.slice();t.after(()=>leaders.splice(0,leaders.length,...saved));
  leaders[0]={...saved[0],instance:'A'};leaders[1]={...saved[0],instance:'B'};
  let g=start();g.heroIds42=['A','B'];
  const guard=commander49(g,g.gate),scout=commander49(g),castle=g.home,seat='guard:'+castle;
  assert.equal(enginePlan49(g,g.gate).id,guard);
  g.strategy46.wings[0].level=1;
  g.stock.gold=g.stock.ore=1000;
  for(const [id,b] of [[guard,seat],[scout,castle]]){
    for(let i=0;i<2;i++){
      order(g,'buy51',id,b);order(g,'load51',id,b);g=reload(g);
    }
    denied(g,'load51',id,b);
  }
  assert.deepEqual(g.strategy46.catapults,[guard,guard,scout,scout]);
  order(g,'unload51',guard,seat);
  assert.equal(enginePlan49(g,g.gate).loaded,1);
  assert.equal(enginePlan49(g).loaded,2);
  assert.equal(g.strategy46.reserve51,1);
  denied(g,'load51',scout,castle);
  order(g,'swap43',castle);
  assert.equal(enginePlan49(g).loaded,1);
  assert.equal(enginePlan49(g,g.gate).loaded,2);
  denied(g,'load51',guard,seat);
  denied(g,'unload51',scout,castle);
  order(g,'load51',guard,castle);
  assert.equal(g.strategy46.reserve51,0);
});

test('Poissa oleva partio ei voi kuormata, linnan oma vartija voi',()=>{
  const g=start(),id=commander49(g,g.gate),seat='guard:'+g.home;
  g.at='0,0';g.strategy46.reserve51=1;
  denied(g,'load51',commander49(g),g.home);
  denied(g,'load51',id,'guard:other');
  for(const alter of [x=>x.pending.push({at:x.home}),x=>x.pending.push({hero:x.gate}),
    x=>x.owners[x.home]='enemy',x=>x.revival51=[{heroId:id}],x=>x.posts42[0].guard=null,
    x=>x.battle={},x=>delete x.strategy46]){
    const copy=structuredClone(g);alter(copy);denied(copy,'load51',id,seat);
  }
  order(g,'load51',id,seat);assert.equal(enginePlan49(g,g.gate).loaded,1);
});

for(const walls of [0,2])test(`Vartijan avausisku osuu vain piirittäjiin, muuri T${walls}`,()=>{
  const g=start();
  order(g,'build46',0,1);order(g,'hire46',24,5,g.last+20000);
  order(g,'transfer43',[-1,0,24,0],g.home);
  g.walls=walls;g.level.castle=3;
  g.strategy46.reserve51=2;
  const id=commander49(g,g.gate),castle=site(...coords(g.home),g.seed);
  g.strategy46.catapults=[commander49(g)];
  const defend=()=>{
    const x=reload(g);x.at='0,0';
    beginDefense(x,castle,{id:'siege',owner:'enemy',name:'Piirittäjä'});
    return x.battle;
  };
  const plain=defend();assert.equal(plain.siege.engines51,undefined);
  const allies=b=>b.units.filter(u=>!u.side);
  const strength=b=>b.units.filter(u=>u.side).reduce((sum,u)=>sum+u.shield+u.hp,0);
  for(const n of [1,2]){
    order(g,'load51',id,'guard:'+g.home);
    const b=defend();
    assert.deepEqual(allies(b),allies(plain));
    assert.deepEqual(b.blocks,plain.blocks);assert.equal(b.siege.cover,plain.siege.cover);
    assert.equal(b.siege.breach,undefined);
    assert.equal(b.siege.engines51.id,id);assert.equal(b.siege.engines51.initial,n);
    assert.equal(strength(plain)-strength(b),12*n);
    assert.ok(b.units[b.turn].hp>0);
    assert.match(b.log.join(' '),/katapult/i);
    assert.match(siegeDetail51(b),/avausisku/i);
    assert.doesNotMatch(siegeDetail51(b),/vastatuli/i);
    const x=reload(g);x.battle=b;b.round=3;counter51(x,b);
    assert.deepEqual(x.strategy46.catapults,g.strategy46.catapults);
    assert.equal(strength(plain)-strength(b),12*n);
    order(x,'auto');
  }
});

test('Kahdeksas paikka on vain varusteille, reservi ja joukkorivit ovat seitsenpaikkaisia',()=>{
  const g=start();
  for(const [w,h] of [[320,568],[390,844],[844,390],[1280,720],[2560,1080]]){
    const v=deckPlan41(w,h,false,true);cityLayout46(v);
    assert.equal(v.reserveSlots.length,7);
    for(const row of v.rows){
      assert.equal(row.slots.length,7);
      const r=row.engine59,last=slotHit43(row,6);
      if(v.phone){
        assert.ok(r.w>=34 && r.h>=24 && r.x+r.w<=v.nav.x && r.y+r.h<=v.rows[0].header.y);
      }else{
        assert.ok(r&&Math.abs(r.x-last.x-last.w)<.001);
        assert.ok(Math.abs(r.w-last.w)<.001);
      }
      const s={g,deck43:v,drag40:{data:{id:24,from:-1,castleId:g.home}},send:()=>assert.fail()};
      drop40(s,r.x+r.w/2,r.y+r.h/2);assert.equal(s.notice40,null);
    }
  }
});

test('Siirretty varustepaikka: osto, kuormaus, purku ja vanhentunut painike',()=>{
  const g=start(),sent=[];
  const s={g,areas:[],layout53:{saved:{deck:[.5,.1,.75]}},send(...args){sent.push(args);order(g,...args)}};
  const c=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  const u={W:1280,H:720,c,txt(){},hit(x,y,w,h,title,fn){s.areas.push({x,y,w,h,title,fn})}};
  const v=deckPlan41(u.W,u.H,false,true);cityLayout46(v);
  function draw(){
    s.areas=[];begin53(s,u);
    panel53(s,u,'deck','Joukot',{x:0,y:v.previewBottom,w:u.W,h:u.H-v.previewBottom},()=>
      engineSlot59(s,u,v,{post:g.posts42[0],castleId:g.home}));
    return s.areas;
  }
  const hit=name=>draw().find(a=>a.title.includes(name));
  for(const [j,label] of ['Linna','Retki'].entries()){
    const area=hit(label),p=s.layout53.panels[0],r=v.rows[j].engine59;
    assert.equal(area.x,r.x*p.scale+p.dx);assert.equal(area.y,r.y*p.scale+p.dy);
    assert.equal(area.w,r.w*p.scale);
    g.strategy46.wings[0].level=0;
    area.fn();assert.ok(!hit('Osta'));assert.equal(sent.length,j*3);
    g.strategy46.wings[0].level=1;
    hit('Osta').fn();hit('Kuormaa').fn();hit('Pura').fn();
    assert.equal(sent.at(-1)[1],commander49(g,j?g.leader:g.gate));
  }
  const stale=hit('Kuormaa');order(g,'swap43',g.home);stale.fn();assert.equal(sent.length,6);
  v.rows[1].hidden=v.away47=true;
  assert.ok(!hit('Retki'));assert.ok(hit('Linna'));
  assert.ok(!draw().some(a=>a.drag40));
});
