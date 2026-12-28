import test from 'node:test';
import assert from 'node:assert/strict';
import {air,climate} from '../../src/katko/traces.mjs';
import {terrain} from '../../src/katko/land.mjs';
import {track,sample} from '../../src/katko/motion37.mjs';

test('snow-covered turf takes alternating hoofprints; rebasing, rest and sea never drag the trail',()=>{
  const seed=731, route=track([0,0],[{x:1,y:0,n:1},{x:2,y:0,n:2}]);
  const step=(ms,ox=0)=>{
    const walk=sample(route,ms);
    return climate(ms/1000,'snow',walk,walk.x,walk.y,seed,ox,0,'snow');
  };
  assert.equal(terrain(0,0,seed),'plain');
  step(0);
  for(let ms=16;ms<=368;ms+=16)step(ms);
  const first=step(380);
  assert.equal(first.prints,6); // initial contact and four beats per 1.3 cycles/cell
  const tex=air.hoofMask.value, before=tex.image.data.slice(), version=tex.version;
  assert.ok(before.some(v=>v>230));
  assert.equal(step(380,6).prints,first.prints);
  assert.equal(tex.version,version);
  assert.equal(air.mapCenter.value.x,-6);
  step(route.duration,6);
  assert.equal(air.mapCenter.value.x,-3);
  // The resident texture shifted three cells; old soil samples remain identical.
  for(let row=500;row<524;row++) {
    const start=row*1024+503;
    assert.deepEqual(tex.image.data.slice(start-192,start-192+56),before.slice(start,start+56));
  }
  const idle=climate(2,'clear',null,2,0,seed,0,0);
  assert.equal(terrain(3,3,seed),'sea');
  assert.equal(climate(3,'snow',{phase:0,dx:1,dy:0},3,3,seed,0,0).prints,idle.prints);
  assert.equal(climate(33,'clear',null,2,0,seed,0,0).prints,0);
  assert.ok(!tex.image.data.some(Boolean));
});
