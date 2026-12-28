import test from 'node:test';
import assert from 'node:assert/strict';
import {air,climate} from '../../src/katko/traces.mjs';
import {terrain} from '../../src/katko/land.mjs';

const seed=732;
const beat=(at,phase=0,weather='clear',now=1,ox=0)=>
  climate(now,weather,{dx:1,dy:0,phase},...at,seed,ox,0,weather);
const reset=()=>climate(0,'clear',null,0,0,seed+1,0,0);
const version=()=>air.hoofMask.value?.version;

test('hard ground and sea need no hoof field or texture uploads even across rebases',()=>{
  const before=version();
  reset();
  for(const [i,[kind,point]] of Object.entries({plain:[0,0],wood:[-12,-5],peak:[-11,-10],ash:[-5,4],sea:[-18,-15]}).entries()){
    assert.equal(terrain(...point,seed),kind);
    assert.equal(beat(point,i).prints,0,kind);
    assert.equal(version(),before,kind);
  }
  assert.equal(beat([3,3],6,'snow').prints,0);
  assert.equal(version(),before);
});

test('sand, dunes and native snow take contacts, anchored until expiry',()=>{
  for(const [kind,point] of Object.entries({sand:[-13,-5],dune:[0,5],snow:[-11,-13]})){
    reset();
    assert.equal(terrain(...point,seed),kind);
    const state=beat(point);
    assert.equal(state.prints,1);
    assert.equal(state.sand,Number(kind!=='snow'));
    const tex=air.hoofMask.value, before=version(), center=air.mapCenter.value.x;
    assert.ok(tex.image.data.some(v=>v>230));
    assert.equal(beat(point,0,'clear',2,6).prints,1);
    assert.equal(air.mapCenter.value.x,center-6);
    assert.equal(version(),before);
    assert.equal(beat([0,0],1,'clear',3).prints,1);
    assert.equal(version(),before,'return to hard ground must not shift the texture');
    assert.equal(climate(30,'clear',null,0,0,seed,0,0).prints,0);
    assert.ok(!tex.image.data.some(Boolean));
  }
});

test('settled snow takes relief but melted snow leaves no impressions in grass',()=>{
  reset();
  assert.equal(beat([0,0],0,'snow').prints,1);
  assert.equal(beat([0,0],1,'clear',2).prints,0);
  assert.ok(!air.hoofMask.value.image.data.some(Boolean));
});
