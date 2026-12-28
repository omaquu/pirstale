import test from 'node:test';
import assert from 'node:assert/strict';
import {begin53,panel53,offset53,read53,dialog53} from '../../src/katko/layout53.mjs';
import {bindLayout53,overlay53} from '../../src/katko/layoutInput53.mjs';
import {deck53,drop53} from '../../src/katko/layoutDeck53.mjs';
import {create46} from '../../src/katko/realm42.mjs';

// Record only the outer transform and the hits; use the game's own deck,
// drawer, city geometry, troop rules and tool callbacks below.
function fixture(saved={}){
 const s={g:create46(100000,14),areas:[],mx:350,my:300,layout53:{saved},focus:-1};
 const ops=[],c=new Proxy({
   translate:(...a)=>ops.push(['translate',...a]),scale:(...a)=>ops.push(['scale',...a]),
   measureText:t=>({width:t.length*8}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
 },{get:(t,k)=>t[k]??(()=>{})});
 const u={W:1200,H:800,c,txt(){},face(){},plate(){},rect:(...a)=>ops.push(['rect',...a]),
   sprite:(...a)=>ops.push(['sprite',...a]),hit:(x,y,w,h,title,fn,contains)=>s.areas.push({x,y,w,h,title,fn,contains})};
 begin53(s,u);
 return {s,u,ops};
}
const r={x:0,y:500,w:1200,h:300};
test('scaled deck maps pointer, frozen drag, lifted badge, slider and callbacks both ways',()=>{
 const {s,u,ops}=fixture({deck:[.5,.5,.5]});
 const data={print:{x:140,y:570,w:85}},drag=s.drag40={data,x:380,y:315,startX:370,startY:310};
 let action;
 const hit={x:80,y:530,w:60,h:40,contains:(x,y)=>x===100&&y===550,
   fn:(...p)=>action=p,slider:{set:x=>action=x},drag40:data};
 panel53(s,u,'deck','Joukot',r,()=>{
   assert.deepEqual([s.mx,s.my],[100,450]);
   assert.deepEqual(s.drag40,{data,x:160,y:480,startX:140,startY:470});
   s.areas.push(hit);s.raisedHit41={...hit,info:hit};
 });
 assert.deepEqual(ops,[['translate',300,75],['scale',.5,.5]]);
 assert.equal(s.drag40,drag);assert.deepEqual([s.mx,s.my],[350,300]);
 for(const a of [s.areas[0],s.raisedHit41,s.raisedHit41.info]){
   assert.deepEqual([a.x,a.y,a.w,a.h],[340,340,30,20]);assert.ok(a.contains(350,350));
   a.fn(350,350);assert.deepEqual(action,[100,550]);a.fn();assert.deepEqual(action,[]);
   a.slider.set(350);assert.equal(action,100);assert.equal(a.drag40,data);
 }
 assert.equal(hit.x,80);
});
function drawDeck(s,u){
 s.areas=[];begin53(s,u);deck53(s,u);
 return title=>s.areas.find(a=>a.title===title);
}
test('one raised table: tools, journal, reserve, hover and troop drops share its transform',t=>{
 globalThis.ART={};globalThis.Path2D=class {};t.after(()=>{delete globalThis.ART;delete globalThis.Path2D});
 const {s,u,ops}=fixture({deck:[.5,.63,.75]});
 const g=s.g;g.ready[0]=g.troops42[0]=2;g.bag[0]=1;g.army.push(0);
 const sent=[];s.send=(...p)=>sent.push(p);s.open=tab=>s.m={tab};
 let hit=drawDeck(s,u);
 assert.equal(ops.filter(a=>a[0]==='sprite'&&a[1]==='table42').length,0);
 const {scale,dx,dy}=offset53(s,'deck'),v=s.deck43;
 const center=r=>[dx+scale*(r.x+r.w/2),dy+scale*(r.y+r.h/2)];
 const check=(a,r)=>{
   assert.ok(Math.abs(a.x-dx-r.x*scale)<.001);assert.ok(Math.abs(a.y-dy-r.y*scale)<.001);
   assert.ok(Math.abs(a.w-r.w*scale)<.001);assert.ok(Math.abs(a.h-r.h*scale)<.001);
 };
 check(hit('Reservi'),v.reserve);
 check(hit('Rakenna'),{...v.nav,w:v.nav.w/4});
 const p=s.areas.find(a=>a.drag40?.from===1);check(p,v.rows[1].slots[0]);
 [s.mx,s.my]=center(v.rows[1].slots[0]);hit=drawDeck(s,u);assert.equal(s.hover37?.id,0);
 s.drag40={data:p.drag40};drop53(s,...center(v.reserve));s.drag40=null;
 assert.equal(sent[0][0],'transfer43');assert.deepEqual(sent[0][1].slice(0,4),[1,-1,0,0]);
 hit('Reservi').fn();hit=drawDeck(s,u);check(hit('Reservi'),v.reserve);
 check(hit('Koulutus 1'),s.deck43.reserveSlots[0]);
 assert.equal(s.areas.filter(a=>a.title==='Rakenna').length,1);
 check(hit('Rakenna'),{...v.nav,w:v.nav.w/4});
 hit('Reservi').fn();hit=drawDeck(s,u);hit('Päiväkirja').fn();assert.equal(s.m.tab,'report');
});
function editor(t,raw){
 const {s,u,ops}=fixture(),events={},game={style:{},hasPointerCapture:()=>true,setPointerCapture(){},releasePointerCapture(){}};
 const frameElement={dataset:{layoutEdit:'1'}};
 const win={frameElement,addEventListener:(k,fn)=>events[k]=fn};
 const store={getItem:()=>raw,setItem:(k,v)=>raw=v,removeItem:()=>raw=null};
 for(const [k,v] of Object.entries({window:win,localStorage:store,MutationObserver:class {observe(){}}})){
   const old=Object.getOwnPropertyDescriptor(globalThis,k);
   Object.defineProperty(globalThis,k,{configurable:true,value:v});
   t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
 }
 bindLayout53(s,game,()=>{});
 const fire=(type,x,y,extra={})=>{
   let blocked=false;
   events[type]({type,clientX:x,clientY:y,isPrimary:true,pointerId:1,button:0,cancelable:true,
     stopImmediatePropagation(){blocked=true},preventDefault(){blocked=true},...extra});
   return blocked;
 };
 return {s,u,ops,fire,game,raw:()=>raw};
}
test('wheel and resize corner: persist by viewport, retain old settings and native Tab',t=>{
 const {s,u,fire,game,raw}=editor(t,'{"deck":[0,0.8],"mapNav":[0.3,1]}');
 const draw=()=>{
   begin53(s,u);panel53(s,u,'deck','Joukot',r,()=>{});overlay53(s,u);return offset53(s,'deck');
 };
 const start=draw();assert.equal(start.y,400);
 for(const shiftKey of [true,false])assert.equal(fire('keydown',0,0,{key:'Tab',shiftKey}),false);
 assert.ok(fire('wheel',600,580,{deltaY:100}));const small=draw();
 assert.ok(small.scale<1&&small.w<start.w);
 fire('wheel',600,580,{deltaY:-100});assert.equal(draw().scale,1);
 const x=start.w-8,y=start.y+start.h-8;
 fire('pointermove',x,y);assert.equal(game.style.cursor,'nwse-resize');
 fire('pointerdown',x,y);fire('pointermove',x-300,y-75);
 const resized=draw();assert.equal(resized.scale,.75);assert.equal(resized.y,start.y);
 fire('pointerup',x-300,y-75);assert.equal(draw().scale,.75);
 fire('pointerdown',350,500);fire('pointermove',450,400);assert.equal(draw().x,100);
 fire('pointerup',450,400);assert.equal(draw().scale,.75);
 // A detached tool or quest control should not override the phone defaults.
 panel53(s,u,'guide','Tehtävät',{x:40,y:550,w:130,h:60,parent:offset53(s,'deck')},()=>{});
 const q=offset53(s,'guide');fire('pointerdown',q.x+5,q.y+5);fire('pointerup',q.x+35,q.y+5);
 const snapshot=raw();assert.deepEqual(read53(snapshot).mapNav,[.3,1]);
 u.W=800;assert.equal(draw().scale,1);assert.equal(s.layout53.saved.guide,undefined);
 u.W=1200;assert.equal(draw().x,100);assert.ok(s.layout53.saved.guide);
 fire('pointerdown',350,500);fire('pointermove',-900,1200);const edge=draw();
 assert.ok(edge.x>=0&&edge.y+edge.h<=u.H);fire('pointercancel');assert.equal(raw(),snapshot);
 assert.equal(draw().x,100);
 fire('dblclick',350,500);assert.equal(draw().scale,1);
});
test('Päiväkirja is the sole edit target; translated close and full-screen dimmer stay live',async t=>{
 const {s,u,fire,ops}=editor(t,'{}');
 // The browser starts unrelated terrain decoding when importing menus35.
 // No map images are needed to lay out the actual report menu.
 globalThis.ART={};globalThis.document={querySelector(){},addEventListener(){}};globalThis.Path2D=class {};
 globalThis.Image=class {decode(){return new Promise(()=>{})}};
 t.after(()=>{delete globalThis.ART;delete globalThis.document;delete globalThis.Image;delete globalThis.Path2D});
 const {menu}=await import('../../src/katko/menus35.mjs');
 Object.assign(s,{m:{tab:'report',page:0},stack:[],log:[],close(){s.m=null}});
 const draw=()=>{
   s.areas=[];begin53(s,u);panel53(s,u,'deck','Joukot',r,()=>{});
   dialog53(s,u,v=>menu(s,v));
   assert.deepEqual(s.layout53.panels.map(p=>p.key),['menu:report']);
   return offset53(s,'menu:report');
 };
 const start=draw();assert.equal(start.label,'Päiväkirja');
 const x=start.x+22,y=start.y+30;
 fire('pointerdown',x,y);fire('pointermove',x-115,y);fire('pointerup',x-115,y);
 const moved=draw();assert.equal(moved.x,start.x-115);
 fire('wheel',moved.x+30,moved.y+20,{deltaY:100});ops.length=0;const zoomed=draw();
 assert.ok(zoomed.scale<1);
 const dim=ops.find(a=>a[0]==='rect'&&a.at(-1)==='#0a090952');
 const {scale,dx,dy}=zoomed;
 assert.ok(Math.abs(dim[1]*scale+dx)<1e-6&&Math.abs(dim[2]*scale+dy)<1e-6);
 assert.ok(Math.abs(dim[3]*scale-u.W)<1e-6&&Math.abs(dim[4]*scale-u.H)<1e-6);
 const outside=s.areas.find(a=>a.title==='Sulje');
 assert.ok(outside.contains(1,1));assert.ok(!outside.contains(zoomed.x+40,zoomed.y+80));
 const close=s.areas.find(a=>a.title==='×');assert.ok(close.x>=zoomed.x&&close.x+close.w<=zoomed.x+zoomed.w);
 close.fn();assert.equal(s.m,null);
});
