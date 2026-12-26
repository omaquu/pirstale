import test from 'node:test';
import assert from 'node:assert/strict';
import {complete} from '../../src/katko/plant.mjs';
import {fort39} from '../../src/katko/fort39.mjs';
import {village44,workItems44} from '../../src/katko/village44.mjs';
import {sites,townLayout} from '../../src/katko/town35layout.mjs';

const home={kind:'castle',id:'0,0',x:0,y:0};
const base=()=>({realm40:true,people:'vale',level:{castle:1},plots:{castle:5},last:100,construction:[]});
const materials=['foot','deck','hoist','rope','stones'];
const site={site:home,x:200,y:300,w:250,h:250,im:{gate:.22}};

test('Each village has its own town and expedition cell and a fixed threshold through T2',()=>{
 const cells=new Set();
 for(const people of ['vale','elf','iron','ember']){
  const g={...base(),people},v=village44[people];cells.add(v.cell);
  assert.ok(v.townX>0 && v.townX<1 && v.townY>0 && v.townY<1);
  assert.ok(v.mapX>0 && v.mapX<1 && v.mapY>0 && v.mapY<1);
  for(const [w,h] of [[1560,800],[2430,810],[390,844]]){
   g.level.castle=1;const a=townLayout(w,h,g)[5];
   g.level.castle=2;const b=townLayout(w,h,g)[5];
   assert.deepEqual([a.x,a.y],[b.x,b.y]);
  }
 }
 assert.deepEqual([...cells],[0,1,2,3]);
});

test('Work is drawn over the paid tier; at 100% it waits for settlement, then clears',()=>{
 const g=base(),items=[site,{tree:true}];
 assert.equal(workItems44(g,items,materials,0),items);
 g.construction=[{k:'castle',start:100,end:200,to:2}];
 for(const [now,art] of [[100,'foot'],[150,'deck'],[180,'hoist'],[200,'hoist']]){
  g.last=now;
  assert.equal(sites(g)[5].stage,1);
  assert.equal(fort39(g,home).level,1);
  const layers=workItems44(g,items,materials,0);
  assert.equal(layers[0],site);assert.equal(layers.at(-1),items[1]);
  assert.equal(layers[1].im,art);
  assert.ok(layers[1].x+layers[1].w/2<site.x+site.im.gate*site.w);
  assert.equal(items.length,2);
 }
 const lift=time=>workItems44(g,items,materials,time).find(q=>q.im==='stones').y;
 assert.notEqual(lift(0),lift(1));
 g.towers={};complete(g,g.last);
 assert.equal(workItems44(g,items,materials,0),items);
 assert.equal(sites(g)[5].stage,2);
});

test('Curtain, keep and captured district work can coexist in surveyed depth order',()=>{
 const g=base(),fort={...home,id:'2,3',x:2,y:3,kind:'fort'},wall={im:'palisade'};
 const items=[{...site,curtain:wall},wall,{...site,site:fort}];
 const job={k:'castle',start:90,end:190,to:2};
 g.construction=[job,{...job,k:'walls',start:50,end:150}];
 g.posts42=[{id:fort.id,work43:job}];
 const layers=workItems44(g,items,materials,1);
 assert.deepEqual(layers.map(q=>q.im),[site.im,'foot','palisade','deck',site.im,'foot']);
 g.posts42=[];g.construction=[];
 assert.equal(workItems44(g,items,materials,1),items);
});
