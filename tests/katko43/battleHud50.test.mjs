import test from 'node:test';
import assert from 'node:assert/strict';
import {arenaLayout} from '../../src/katko/arena38.mjs';

const inside=(p,r)=>Math.hypot(Math.max(0,r.x-p.x,p.x-r.x-r.w),Math.max(0,r.y-p.y,p.y-r.y-r.h))<p.d/2;
test('original arena stays on the original camera without field50',()=>{
  const l=arenaLayout(1200,720,null,1,{});
  assert.equal(l.commanders50,undefined);
  assert.equal(l.top,71);
});
test('both commanders clear HUDs and projected hexes in CSS pixels, own side is the spell origin',()=>{
  for(const [W,H] of [[320,480],[320,568],[390,844],[430,932],[768,1024],[568,320],[667,375],[844,390],[1024,630],[1440,900],[2560,1080]]){
    const b={field50:{name:'Laakso'},siege:{walls:2,defender:1}};
    const l=arenaLayout(W,H,null,1,b);
    assert.equal(l.commanders50?.length,2,`${W}x${H}`);
    const [own,rival]=l.commanders50;
    assert.deepEqual(l.portraitXY,[own.x,own.y]);
    assert.ok(W<H?own.y>l.bottom&&rival.y<l.top:own.x<l.x&&rival.x>l.x+l.field);
    assert.ok(l.sw>15,`${W}x${H} tile ${l.sw}`);
    for(const p of l.commanders50){
      assert.ok(p.d>=32 && p.x>=p.d/2 && p.x+p.d/2<=W && p.y>=p.d/2 && p.y+p.d/2<=H);
      for(const r of [l.terrain50,l.queue,l.actions,l.skills50,l.header50])assert.ok(!inside(p,r),`${W}x${H} HUD overlap`);
      for(let i=0;i<77;i++)for(const [x,y] of l.hex(i)){
        assert.ok(Math.hypot(p.x-x,p.y-y)>p.d/2,`${W}x${H} hex ${i}`);
        assert.ok(y<l.queue.y && y>l.skills50.y+l.skills50.h,`${W}x${H} hex ${i} covered`);
      }
    }
  }
});
test('strategy field is centered between the edge commanders; terrain belongs to the skill band',()=>{
  for(const [W,H] of [[320,568],[390,844],[768,1024],[568,320],[667,375],[844,390],[955,545],[1440,900],[2560,1080]]){
    const l=arenaLayout(W,H,null,1,{field50:{}}),t=l.terrain50,s=l.skills50;
    assert.equal(l.x*2+l.field,W,`${W}x${H}: no separate left card column`);
    assert.ok(l.x<=l.commanders50[0].d+14);
    assert.ok(t.x>=s.x&&t.x+t.w<=s.x+s.w&&t.y>=s.y&&t.y+t.h<=s.y+s.h);
    assert.ok(t.y+t.h<l.top&&l.header50.y+l.header50.h<s.y);
  }
});
