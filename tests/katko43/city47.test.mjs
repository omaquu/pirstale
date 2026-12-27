import test from 'node:test';
import assert from 'node:assert/strict';
import {deckPlan41,deckHeight41} from '../../src/katko/deck41.mjs';
import {cityLayout46} from '../../src/katko/city46layout.mjs';
import {leaders} from '../../src/katko/combat.mjs';

test('The short tag follows the physical card, even for equal names and colliding IDs',async()=>{
  const {heroTag47}=await import('../../src/katko/city47.mjs');
  const ids=['physical-Aa-0000','physical-BB-0000','parallel-Aa-0000'];
  const g={heroIds42:ids};
  const tags=ids.map((_,i)=>heroTag47(g,i));
  assert.equal(new Set(tags).size,ids.length);
  for(const tag of tags)assert.match(tag,/^#[A-Z0-9-]{1,9}$/);
  const reversed={heroIds42:ids.toReversed()};
  assert.deepEqual(ids.map((_,i)=>heroTag47(reversed,i)),tags.toReversed());
  const saved=leaders.slice();
  try{
    leaders.splice(0,leaders.length,...ids.map(instance=>({...saved[0],instance})));
    assert.deepEqual(ids.map((_,i)=>heroTag47(null,i)),tags);
    assert.notEqual(heroTag47({heroIds42:['same','same']},0),heroTag47({heroIds42:['same','same']},1));
  }finally{leaders.splice(0,leaders.length,...saved)}
});
test('Compact tray: prints fan above the edge, with the scout foremost',()=>{
  for(const [w,h] of [[1440,900],[1280,720],[1920,1080],[390,844],[844,390],[320,568]]){
    const v=deckPlan41(w,h,false,true);
    cityLayout46(v);
    assert.equal(v.h,deckHeight41(w,h,false,true));
    assert.equal(v.h,deckHeight41(w,h));
    assert.equal(deckHeight41(w,h,true,true),deckHeight41(w,h,true));
    const [a,b]=v.heroes;
    assert.ok(a.angle<0 && b.angle>0 && a.x+a.w>b.x);
    assert.ok(a.y<v.y && b.y<v.y && a.y>=0);
    assert.ok(a.label.x+a.label.w<=v.swap.x && v.swap.x+v.swap.w<=b.label.x);
    assert.ok(a.contains(a.cx,a.cy)&&b.contains(b.cx,b.cy));
    assert.ok(!b.contains(a.cx,a.cy));
    assert.ok(a.contains((a.cx+b.cx)/2,a.cy)&&b.contains((a.cx+b.cx)/2,a.cy));
    for(const card of [a,b])assert.ok(!card.contains(v.swap.x+v.swap.w/2,v.swap.y+v.swap.h/2));
    assert.ok(v.reserve.x+v.reserve.w>w*.95 && v.reserve.y+v.reserve.h<=v.y);
    assert.ok(v.reserve.h<=36);
    if(w>=1280)assert.ok(a.printW>=140 && a.h>=220);
  }
});
test('New table uses the old log and fold space for larger prints and ranks',()=>{
  for(const [w,h,print,slotW,slotH] of [[1440,900,195,90,90],[1280,720,165,82,76],[390,844,110,53,64],[320,568,75,43,42]]){
    const v=deckPlan41(w,h,false,true);cityLayout46(v);
    assert.ok(v.heroes.every(a=>a.printW>=print),`${w}: ${v.heroes[0].printW}`);
    for(const row of v.rows)assert.ok(row.slots.every(a=>a.w>=slotW&&a.h>=slotH),JSON.stringify(row.area));
  }
});
test('Short embedded screens keep both Hero and utility hits usable',()=>{
  for(const [w,h] of [[320,280],[360,315],[390,350],[540,320],[430,312]]){
    const v=deckPlan41(w,h,false,true);
    cityLayout46(v);
    for(const box of [v.nav,v.log,v.tools,v.reserve,...v.heroes]){
      assert.ok(box.w>=36 && box.h>=22,JSON.stringify({w,h,box}));
    }
  }
});