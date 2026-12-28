import test from 'node:test';
import assert from 'node:assert/strict';
import {create46,dispatch42} from '../../src/katko/realm42.mjs';
import * as artillery from '../../src/katko/artillery49.mjs';
import {leaders} from '../../src/katko/combat.mjs';
import {wallsView49} from '../../src/katko/wallsView49.mjs';
import {layout50} from '../../src/katko/battleHud50.mjs';

function start(){
  const g=create46(1800000123456,731);
  g.strategy46.wings[0].level=1;
  return g;
}
test('Ostolukko ei poista jo maksettua kalustoa eikä palaa Kasarmin päivityksen aikana',()=>{
  const g=create46(1800000123456,731);
  g.strategy46.reserve51=1;
  assert.match(artillery.enginePlan49(g).buy,/Rakenna Kasarmi T1/);
  artillery.orderEngine51(g,'load51',artillery.commander49(g),g.home);
  artillery.orderEngine51(g,'unload51',artillery.commander49(g),g.home);
  const wing=g.strategy46.wings[0];wing.end=g.last+10000;
  assert.match(artillery.enginePlan49(g).buy,/rakenteilla/);
  wing.level=1;assert.equal(artillery.enginePlan49(g).buy,'');
});
const reload=g=>JSON.parse(JSON.stringify(g));
const order=(g,k,id=artillery.commander49(g),castle=g.home)=>artillery.orderEngine51(g,k,id,castle);
const plan=g=>artillery.enginePlan49(g);

test('Osto reserviin, kuormaus kahteen paikkaan ja purku säilyvät latauksessa',()=>{
  let g=start();
  const {gold,ore}=g.stock;
  assert.equal(typeof artillery.orderEngine51,'function');
  assert.throws(()=>order(g,'load51'),/reserv/i);
  for(let n=1;n<=2;n++){
    order(g,'buy51');
    assert.equal(plan(g).reserve,1);
    assert.equal(plan(g).loaded,n-1);
    order(g,'load51');g=reload(g);
    assert.equal(plan(g).loaded,n);
    assert.equal(plan(g).reserve,0);
  }
  assert.equal(g.stock.gold,gold-240);assert.equal(g.stock.ore,ore-48);
  assert.throws(()=>order(g,'buy51'),/tarvik/i);
  assert.throws(()=>order(g,'load51'),/täynnä/i);
  order(g,'unload51');order(g,'unload51');
  assert.throws(()=>order(g,'unload51'),/mukana/i);
  assert.equal(plan(g).loaded,0);assert.equal(plan(g).reserve,2);
  assert.equal(artillery.equipped49(g),false);
  assert.equal(g.stock.gold,gold-240);assert.equal(g.stock.ore,ore-48);
});

test('Komennot vaativat oikean fyysisen sankarin oman vapaan portin strategiassa',()=>{
  const g=start();
  const old=()=>dispatch42(g,{rev:g.rev,k:'catapult49',a:artillery.commander49(g),b:g.home},g.last);
  old();
  order(g,'buy51');
  assert.throws(old,/mukana/);
  for(const k of ['buy51','load51','unload51']){
    const assertDenied=(alter,id=artillery.commander49(g),castle=g.home)=>{
      const x=structuredClone(g);x.stock.gold=x.stock.ore=1000;alter(x);
      const before=structuredClone(x);
      assert.throws(()=>order(x,k,id,castle),e=>e.constructor===Error&&!!e.message,k+' '+alter);
      assert.deepEqual(x,before);
    };
    assertDenied(x=>x.at='0,0');
    assertDenied(x=>x.pending.push({at:g.home}));
    assertDenied(x=>x.pending.push({hero:g.leader}));
    assertDenied(x=>x.battle={});
    assertDenied(x=>x.owners[g.home]='enemy');
    assertDenied(x=>x.posts42[0].scout=null);
    assertDenied(()=>{},'other');
    assertDenied(()=>{},undefined,'wrong');
    assertDenied(x=>x.heroIds42=[null,'sold'],'sold');
    assertDenied(x=>x.lost=true);
    assertDenied(x=>delete x.strategy46);
  }
});

test('Vanha katapultti ja uusi kuorma eivät seuraa vaihdettua sankaripaikkaa',()=>{
  const g=start(),i=g.leader,old=leaders[i];
  try{
    leaders[i]={...old,instance:'A'};g.heroIds42=[];g.heroIds42[i]='A';
    g.strategy46.catapults=['A'];
    order(g,'buy51');order(g,'load51');
    assert.equal(plan(g).loaded,2);
    leaders[i]={...old,instance:'B'};g.heroIds42[i]='B';
    assert.equal(plan(g).loaded,0);
    assert.throws(()=>order(g,'unload51','A'));
    leaders[i]={...old,instance:'A'};g.heroIds42[i]='A';
    order(g,'unload51');
    leaders[i]={...old,instance:'B'};g.heroIds42[i]='B';
    order(g,'load51');assert.equal(plan(g).loaded,1);
    assert.deepEqual(g.strategy46.catapults,['A','B']);
  }finally{leaders[i]=old}
});

function field(g,walls=3,defender=1){
  const b={leader:g.leader,round:1,siege:{walls,defender},log:[],units:[
    {type:24,cell:12,side:0,hp:30,shield:0},
    {type:25,cell:40,side:1,hp:20,shield:2}
  ]};
  artillery.equipSiege51(g,b);
  return b;
}
function pair(){
  const g=start();
  for(let i=0;i<2;i++){order(g,'buy51');order(g,'load51')}
  return g;
}
test('Kaksi katapulttia vähentää kaksi muuritasoa ja suojaa hyökkääjiä myös paalumuurilla',()=>{
  const g=pair(),snapshot=structuredClone(g);
  assert.equal(typeof artillery.equipSiege51,'function');
  const both=field(g);
  assert.equal(both.siege.cover,5);assert.equal(both.siege.breach,18);
  assert.equal(both.units[1].shield,7);
  assert.equal(field(g,1).units[0].shield,5);
  assert.match(both.log.join(' '),/2 katapulttia/i);
  assert.deepEqual(g,snapshot);
  order(g,'unload51');
  assert.equal(field(g).siege.cover,15);assert.equal(field(g,1).units[0].shield,0);
  order(g,'unload51');assert.equal(field(g).siege.cover,30);
  const classic=start();delete classic.strategy46;
  const old=field(classic,2);
  assert.equal(old.units[1].shield,12);assert.equal(old.siege.cover,undefined);
});

const advance=g=>{g.battle.round++;artillery.counter51(g,g.battle)};
test('Elävä ampuja tuhoaa joka toisen kierroksen lopussa vain yhden aktiivisen retkeläisen katapultin',()=>{
  let g=pair();
  g.strategy46.catapults.unshift('B');g.strategy46.reserve51=1;
  g.battle=field(g);
  assert.equal(typeof artillery.counter51,'function');
  advance(g);assert.equal(plan(g).loaded,2);
  advance(g);assert.equal(plan(g).loaded,1);
  assert.match(g.battle.log[0],/tuhosi.*katapultin/i);
  g=reload(g);artillery.counter51(g,g.battle);
  assert.equal(plan(g).loaded,1);assert.equal(g.battle.siege.engines51.left,1);
  advance(g);advance(g);g=reload(g);
  assert.deepEqual(g.strategy46.catapults,['B']);assert.equal(plan(g).reserve,1);
  assert.equal(g.battle.siege.breach,18);assert.equal(g.battle.siege.cover,5);
  assert.equal(g.battle.siege.engines51.left,0);
  g.battle=null;assert.equal(field(g).siege.cover,30);
});
test('Kuolleet ja lähitaistelijat eivät ammu. Kenttä, puolustus ja päättynyt piiritys eivät kuluta kalustoa.',()=>{
  for(const set of [b=>b.units[1].hp=0,b=>b.units[1].type=24,b=>b.result='Voitto',
    b=>delete b.siege,b=>delete b.siege.engines51,b=>b.siege.defender=0]){
    const g=pair();g.battle=field(g);set(g.battle);
    advance(g);advance(g);assert.equal(plan(g).loaded,2);
  }
  const g=pair();
  assert.equal(field(g,3,0).siege.engines51,undefined);
  assert.equal(field(g,0).siege.engines51,undefined);
});

test('Muurit näyttää kaksi paikkaa, hinnan, reservin ja pysyvän vaaran sekä lähettää fyysisen tunnuksen',()=>{
  const g=start(),sent=[];
  const s={g,m:{tab:'walls'},open(tab,key,plot){s.m={tab,key,plot}},send(...args){sent.push(args);order(g,...args)}};
  function rows(){
    const list=[];
    wallsView49(s,(title,desc,fn)=>list.push({title,desc,fn}),cost=>Object.values(cost).join('/'));
    return list;
  }
  const link=rows().find(r=>r.title.startsWith('Katapult'));
  assert.match(link.title,/0\/2/);link.fn();
  const by=key=>rows().find(r=>r.title.includes(key));
  assert.match(by('Osta').desc,/120\/24/);
  assert.equal(rows().filter(r=>r.title.includes('paikka')).length,2);
  assert.match(rows().map(r=>r.desc).join(' '),/pysyvästi/);
  assert.ok(!by('1. paikka').fn);by('Osta').fn();by('1. paikka').fn();
  by('Osta').fn();by('2. paikka').fn();
  assert.match(by('Osta').desc,/Puuttuu: 60\/12/);
  assert.match(by('2. paikka').title,/Pura/);by('2. paikka').fn();
  assert.deepEqual(sent.map(args=>args[0]),['buy51','load51','buy51','load51','unload51']);
  for(const [,id,castle] of sent){assert.equal(id,artillery.commander49(g));assert.equal(castle,g.home)}
  assert.equal(plan(g).reserve,1);
  s.m.key='stale';assert.ok(rows().every(r=>!r.fn));
});

test('Vastatulen varoitus ja tuhot näkyvät pelialueen ulkopuolella',async()=>{
  const {artilleryView51}=await import('../../src/katko/siege51View.mjs');
  const g=pair(),b=g.battle=field(g);
  for(const [w,h] of [[1440,900],[390,844],[844,390],[568,320]]){
    const l=layout50(w,h),lines=[];
    const c=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
    const u={c,txt:(text,x,y)=>{lines.push(text);assert.ok(x>0&&x<w&&y>0&&y<l.queue.y);assert.ok(l.portrait?y>l.bottom:x<l.x)},
      plate:(x,y,width,height)=>{assert.ok(x>=0&&y>=l.top&&y+height<l.queue.y);assert.ok(l.portrait?y>l.bottom:x+width<=l.x)}};
    artilleryView51({},u,l,b);
    assert.match(lines.join(' '),/2\/2.*2/);
    const after=reload(b);after.siege.engines51.left=0;
    artilleryView51({},u,l,after);assert.match(lines.join(' '),/tuhottu/i);
  }
});

test('Hyökkäysvahvistus kertoo koneet, suojat ja vastatulen ennen hyökkäystä',async()=>{
  const {siegeDetail51}=await import('../../src/katko/siege51View.mjs');
  const b=field(pair());
  assert.equal(typeof siegeDetail51,'function');
  assert.match(siegeDetail51(b),/2 katapulttia.*\+5.*\+5.*vastatuli/i);
  b.units[1].hp=0;
  assert.doesNotMatch(siegeDetail51(b),/vastatuli/i);
});
