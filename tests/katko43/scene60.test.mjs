import test from 'node:test';
import assert from 'node:assert/strict';
import {mapQuality60} from '../../src/katko/mapQuality60.mjs';
import {arenaCrop60} from '../../src/katko/backdrop60.mjs';

test('The dock samples the contiguous upper slice of the actual arena, with no mirrored village sky',()=>{
 for(const h of [124,440,931])for(const extra of [0,50,96]){
  const {cap,rest}=arenaCrop60(628,h,extra);
  assert.ok(Math.abs(cap+rest-628)<.00001);
  assert.ok(Math.abs(cap*h-rest*extra)<.001);
 }
});
test('Map limits only the world texture, scales down under sustained load, recovers and ignores pauses',()=>{
 const meter=mapQuality60();
 const size=(delta,moving=true)=>meter(3500,1900,2,delta,moving);
 const start=size(16);assert.ok(start<1 && start*start*3500*1900<=4000000);
 for(let i=0;i<80;i++)assert.equal(size(400),start);
 for(let i=0;i<80;i++)assert.equal(size(40,false),start);
 for(let i=0;i<90;i++)size(39);
 assert.ok(size(16)<start);
 for(let i=0;i<500;i++)size(10);
 assert.equal(size(10),start);
 assert.equal(meter(1440,900,1,16,true),1);
});
