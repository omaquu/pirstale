import test from 'node:test';
import assert from 'node:assert/strict';
import {begin53,panel53,place53,read53,dialog53,offset53} from '../../src/katko/layout53.mjs';
function fixture(){
 const g={strategy46:{}}, s={g,areas:[],mx:244,my:120,layout53:{saved:{nav:[.5,.25]}}};
 const ops=[],u={W:600,H:500,c:{save(){},restore(){},translate(...p){ops.push(p)}},rect(...p){ops.push(p)}};
 begin53(s,u);return {s,u,ops};
}
const rect={x:390,y:6,w:200,h:100};
test('grabbing a saved panel keeps it still until the first move',()=>{
 const {s,u}=fixture();s.layout53.drag={box:{key:'nav'}};
 panel53(s,u,'nav','Valikko',rect,()=>{});assert.equal(offset53(s,'nav').x,200);
});
test('keep default map navigation beside the moved minimap, not behind it',()=>{
 const {s,u}=fixture();s.layout53.saved.sidebar=[.75,0];
 const r={x:350,y:80,w:140,h:200,railWidth:100};
 panel53(s,u,'mapNav','Valikko',r,()=>{});
 const a=offset53(s,'mapNav');assert.ok(a.x+a.w<=375);
 assert.equal(s.layout53.saved.mapNav,undefined);
});
test('scaled position, clamp, invalid storage and no drift on resize',()=>{
 assert.deepEqual(place53(rect,600,500,[.5,.25]),{x:200,y:100});
 assert.deepEqual(place53(rect,300,120,[.5,.25]),{x:50,y:5});
 assert.deepEqual(place53(rect,300,120,[2,-1]),{x:100,y:0});
 assert.deepEqual(read53('{broken'),{});
 assert.deepEqual(read53('{"nav":[0,1],"m":null,"bad":[1,"a"]}'),{nav:[0,1]});
});
test('translated panel carries pointer, hit, clip predicate, slider and keyboard together',()=>{
 const {s,u,ops}=fixture();let action;
 const hit={...rect,contains:(x,y)=>x===434&&y===26,fn:(...p)=>action=p,slider:{set:x=>action=x}};
 panel53(s,u,'nav','Valikko',rect,()=>{assert.equal(s.mx,434);assert.equal(s.my,26);s.areas.push(hit)});
 assert.deepEqual(ops,[[-190,94]]);assert.equal(s.mx,244);assert.equal(s.my,120);
 const a=s.areas.at(-1);assert.equal(a.x,200);assert.equal(a.y,100);assert.ok(a.contains(244,120));assert.equal(hit.x,390);
 a.fn(244,120);assert.deepEqual(action,[434,26]);a.fn();assert.deepEqual(action,[]);a.slider.set(244);assert.equal(action,434);
 assert.deepEqual(s.g,{strategy46:{}});assert.equal(offset53(s,'nav').dy,94);
});
test('default and classic drawing do not move anything',()=>{
 const {s,u,ops}=fixture();panel53(s,u,'plain','Test',rect,()=>s.areas.push(rect));assert.equal(s.areas[0],rect);
 delete s.g.strategy46;begin53(s,u);panel53(s,u,'nav','Test',rect,()=>s.areas.push(rect));assert.deepEqual(ops,[]);
 assert.equal(s.layout53.panels.length,0);
});
test('modal dimmer and outside click stay full screen after moving',()=>{
 const {s,u,ops}=fixture();s.m={tab:'train'};s.layout53.saved['menu:train']=[0,0];
 const draw=v=>{v.rect(0,0,600,500,'dim');s.areas.push({x:0,y:0,w:600,h:500,title:'Sulje'},rect)};
 dialog53(s,u,draw);begin53(s,u);s.areas=[];dialog53(s,u,draw);
 assert.equal(s.areas[0].x,0);assert.equal(s.areas[0].w,600);assert.equal(s.areas.at(-1).x,0);
 assert.deepEqual(ops.at(-1),[390,6,600,500,'dim']);
});
