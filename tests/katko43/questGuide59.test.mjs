import test from 'node:test';
import assert from 'node:assert/strict';
import {create43, create46, dispatch42} from '../../src/katko/realm42.mjs';
import {chaptersFor} from '../../src/katko/chronicle40.mjs';
import {SPEAR43} from '../../src/katko/recruit43.mjs';
import {book46} from '../../src/katko/book46.mjs';
import {ink} from '../../src/katko/ink35.mjs';
import {begin53,panel53} from '../../src/katko/layout53.mjs';
import {guide59,openQuest59, questMark59} from '../../src/katko/questGuide59.mjs';

const priorArt=globalThis.ART;
test.before(()=>{ globalThis.ART={}; });
test.after(()=>{ globalThis.ART=priorArt; });
const start = 1800000123456;
function session(g = create46(start,125)) {
  const s = {g, stack:[], mx:-500, my:-500, reduce:true,
    open(tab,key,plot){ if(s.m)s.stack.push(s.m); s.m={tab,key,plot,page:0}; },
    back(){s.m=s.stack.pop()}, close(){s.m=null;s.stack=[]},
    send(k,a,b,after,now=g.last){dispatch42(g,{rev:g.rev,k,a,b},now); after?.()}
  };
  return s;
}

test('The current chapter, not a future completion or a reward click, controls the badge',()=>{
  const s=session(), {g}=s;
  assert.equal(questMark59(session(create43(start,125))),'');
  assert.equal(questMark59(s),'active');
  s.send('build46',0,1);
  assert.equal(questMark59(s),'active');
  s.send('hire46',SPEAR43,2,null,g.strategy46.wings[0].end);
  assert.equal(questMark59(s),'ready');
  const before=structuredClone(g);
  openQuest59(s);
  assert.equal(s.m.tab,'guide40');
  assert.deepEqual(g,before);
  s.send('claim40','recruit');
  assert.equal(questMark59(s),'active');
  g.chronicle.next=chaptersFor(g).length;
  assert.equal(questMark59(s),'');
});

// Use real menu, layout, hit filtering and command handlers. Only canvas
// painting is recorded; no DOM, image downloads or GPU in the node suite.
function frame(s,width=1440,height=900) {
  const calls=[];
  const c=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:t.length*8})},
    {get:(obj,key)=>obj[key]??((...args)=>calls.push([key,...args]))});
  const u=ink({width,height,getContext:()=>c},s);
  u.face=()=>{};
  begin53(s,u);
  return {u,calls};
}

test('Guidance follows the enabled, moved, real recruitment controls and pauses at the server timer',()=>{
  const s=session(), {g}=s;
  s.layout53={saved:{'menu:train41':[1,1]}};
  s.open('train41');
  function step(label,click=true){
    const {u}=frame(s);
    panel53(s,u,'menu:train41','Ikkuna',{x:175,y:60,w:1090,h:780},()=>book46(s,u));
    const controls=s.areas.slice(), before=structuredClone(g);
    const a=guide59(s,u);
    assert.deepEqual(g,before);
    assert.equal(a?.title,label);
    if(!label)return;
    assert.ok(controls.includes(a));
    assert.equal(a.panel53,'menu:train41');
    if(click)a.fn();
  }
  step('Valitse kansa');
  assert.equal(s.m.tab,'people46');
  guide59(s,frame(s).u);
  s.send('people','iron',null,s.back);
  step('Avaa · Keihäsmies');
  step('Rakenna Kasarmi T1');
  step(undefined);
  s.send('sync',null,null,null,g.strategy46.wings[0].end);
  step('+');
  step('Värvää × 2');
  step('Sulje kirja');
  assert.equal(g.ready[SPEAR43],2);
  assert.equal(questMark59(s),'ready');
});

function controls(s,names,w,h) {
  const {u,calls}=frame(s,w,h);
  for(const [i,title] of names.entries()) u.hit(16+i*90,170,80,40,title,()=>{});
  const a=guide59(s,u);
  return {a,calls};
}

test('Dim and pulse follow town hits, not a blocking curtain; dismissal is local, reduced motion static',()=>{
  const s=session(), before=structuredClone(s.g);
  const names=['Värvää','Kylä','Tehtävät'];
  const {a,calls}=controls(s,names,320,480);
  assert.equal(a,s.areas[0]);
  assert.equal(s.areas.length,names.length+1);
  const hide=s.areas.at(-1);
  assert.equal(hide.title,'Piilota opastus');
  assert.ok(hide.x>=0&&hide.y>=0&&hide.x+hide.w<=320&&hide.y+hide.h<=480);
  assert.ok(calls.some(([f,rule])=>f==='fill'&&rule==='evenodd'));
  assert.deepEqual(controls(s,names,320,480).calls,calls);
  hide.fn();
  assert.equal(controls(s,names).a,undefined);
  assert.equal(questMark59(s),'active');
  openQuest59(s);
  assert.equal(s.m.tab,'guide40');
  assert.deepEqual(s.g,before);
});

test('Both rows, reserve and quest claim follow transfers rather than a click counter',()=>{
  const s=session(),{g}=s;
  const target=names=>controls(s,names).a?.title;
  s.send('build46',0,1);
  s.send('hire46',SPEAR43,2,null,g.strategy46.wings[0].end);
  assert.equal(target(['Värvää','Tehtävät']),'Tehtävät');
  s.send('claim40','recruit');
  assert.equal(target(['Reservi','Värvää']),'Reservi');
  const card='Reservi · Keihäsmies · 2',castle='Linna · Vapaa paikka 1',party='Retki · Vapaa paikka 1';
  s.reserveOpen43=true;
  assert.equal(target([card,castle,party]),card);
  s.exchange40={from:-1,id:SPEAR43};
  assert.equal(target([card,castle,party]),castle);
  s.send('transfer43',[-1,0,SPEAR43,0],g.home);
  s.exchange40=null;
  assert.equal(target(['Sulje reservi',party]),'Sulje reservi');
  s.send('claim40','reserve');
  s.exchange40={from:-1,id:SPEAR43};
  assert.equal(target([castle,party]),party);
  s.send('transfer43',[-1,1,SPEAR43,0],g.home);
  s.send('claim40','rows');
  s.exchange40=null;s.reserveOpen43=false;
  assert.equal(target(['Retkikartta','Tehtävät']),'Retkikartta');
});

test('Plot +, building selector, preview, timer and claim stay tied to the same building',()=>{
  const s=session(),{g}=s;
  const chapter=id=>g.chronicle.next=chaptersFor(g).findIndex(q=>q.id===id);
  for(const [id,name,plot] of [['dock','Kuormapiha',4],['smelt','Sulatto',0]]) {
    chapter(id);
    const title=`Tontti ${plot+1}`, choices=['Tontti 3',title,'Rakenna'];
    const {a,calls}=controls(s,choices);
    assert.equal(a?.title,title);
    assert.ok(calls.some(([f,text])=>f==='fillText'&&text.includes(name)));
    s.open('build',undefined,plot);
    assert.equal(controls(s,['Yrttitarha',name]).a?.title,name);
    s.open('confirm','grove',plot);
    assert.equal(controls(s,['Rakenna']).a,undefined);
    s.back();s.open('confirm',id,plot);
    assert.equal(controls(s,['Peru','Rakenna']).a?.title,'Rakenna');
    s.send('build',id,plot,s.close);
    assert.equal(controls(s,choices).a,undefined);
    s.send('sync',null,null,null,g.construction[0].end);
    assert.equal(controls(s,['Tehtävät',title]).a?.title,'Tehtävät');
  }
});

test('Other views, active drags, split dialog, editing and missing hits never get a curtain',()=>{
  for(const extra of [{map:true},{drag40:{}},{amount59:{}},{layout53:{editing:true}},{m:{tab:'market'}},{}]) {
    const s=Object.assign(session(),extra);
    const {calls}=controls(s,Object.keys(extra).length?['Värvää']:['Sulje']);
    assert.equal(calls.length,0);
  }
});

test('The named + hint and its dismiss target fit between existing controls on portrait screens',()=>{
  const s=session();
  s.g.chronicle.next=chaptersFor(s.g).findIndex(q=>q.id==='dock');
  const {u,calls}=frame(s,320,490);
  u.hit(6,6,131,39,'Tehtäväopas',()=>{});
  u.hit(198,6,116,76,'Retkikartta',()=>{});
  u.hit(-29,89,64,52,'Kyläkeskus',()=>{});
  u.hit(0,94,320,396,'',()=>{});
  u.hit(64,153,56,56,'Tontti 1',()=>{});
  assert.equal(guide59(s,u).title,'Tontti 1');
  const close=s.areas.at(-1);
  assert.equal(close.title,'Piilota opastus');
  assert.ok(close.y>=45 && close.y+close.h<=94 && close.x+close.w<=198);
  assert.ok(calls.some(([f,text])=>f==='fillText'&&text.includes('Kuormapiha')));
});

test('Never point through a moved HUD panel or a viewport edge to a blocked plot',()=>{
  const s=session();
  s.g.chronicle.next=chaptersFor(s.g).findIndex(q=>q.id==='dock');
  const {u}=frame(s,390,840);
  u.hit(0,220,56,56,'Tontti 5',()=>{});
  u.hit(320,220,56,56,'Tontti 1',()=>{});
  u.hit(370,230,56,56,'Tontti 2',()=>{});
  u.hit(0,210,90,90,'Päiväkirja',()=>{});
  assert.equal(guide59(s,u).title,'Tontti 1');
});
