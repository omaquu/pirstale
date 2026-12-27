import test from 'node:test';
import assert from 'node:assert/strict';
import {deckPlan41,slotHit43} from '../../src/katko/deck41.mjs';
import {cityLayout46} from '../../src/katko/city46layout.mjs';

const overlap=(a,b)=>a.x<b.x+b.w-.001 && b.x<a.x+a.w-.001 && a.y<b.y+b.h-.001 && b.y<a.y+a.h-.001;
for(const [w,h] of [[320,400],[390,460],[320,568],[360,640],[390,844],[430,810],[430,312],[844,285],[540,360],[667,375],[844,390],[768,1024],[1280,720],[1440,900],[2560,1080]]){
 test(`City ${w}×${h}: two equal ranks, separate controls, no geometry drift`,()=>{
   const v=deckPlan41(w,h,false,true),rows=v.rows;
   cityLayout46(v);
   assert.equal(v.rows,rows); // also held by s.rows40
   assert.equal(v.fold,undefined);
   assert.ok(v.log.x<=12 && v.log.y>=v.shelf.y && v.log.w<=116);
   assert.ok(v.reserve.y+v.reserve.h<=v.y && v.reserve.x>=v.nav.x);
   assert.ok(v.previewBottom<=v.reserve.y && v.heroes.every(a=>v.previewBottom<=a.y));
   const hits=[v.nav,v.tools,v.log,v.reserve,v.swap,v.shelf,...v.heroes.map(card=>card.label)];
   for(const row of rows){
     assert.equal(row.slots.length,7);
     hits.push(row.header);
     row.slots.forEach((slot,i)=>{
       assert.deepEqual(slotHit43(row,i),slot);
       const min=h<=320?25:34;
       assert.ok(slot.w>=min && slot.h>=min,JSON.stringify(slot));
       assert.equal(slot.x,rows[0].slots[i].x);
       hits.push(slot);
     });
   }
   assert.ok(rows[0].area.y<rows[1].area.y);
   assert.ok(v.drawer.y>=0&&v.drawer.y+v.drawer.h<=v.reserve.y);
   for(const [i,r] of hits.entries()){
     assert.ok(r.w>0 && r.h>0 && r.x>=0 && r.y>=(r===v.reserve?0:v.y) && r.x+r.w<=w+.001 && r.y+r.h<=h+.001,JSON.stringify(r));
     for(const a of hits.slice(0,i))assert.ok(!overlap(a,r),JSON.stringify({a,r}));
   }
 });
}