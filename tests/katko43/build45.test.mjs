import test from 'node:test';
import assert from 'node:assert/strict';
import {create43,dispatch42} from '../../src/katko/realm42.mjs';
import {buildTime} from '../../src/katko/depot.mjs';
import {wallLevels39} from '../../src/katko/fort39.mjs';
const now=1800000000000, hour=3600000;
test('Muuri valmistuu vasta määräajalla, myös vanhoissa tallennuksissa',()=>{
  for(const old of [false,true]){
    const g=create43(now,125);
    dispatch42(g,{rev:g.rev,k:'walls',a:1},now);
    const job=g.construction.find(j=>j.k==='walls');
    if(old)job.end=now+10*60000;
    const end=now+(old?600000:2*hour);
    assert.equal(job.end,end);
    const saved=structuredClone(g);
    dispatch42(saved,{k:'sync'},end-1);
    assert.equal(saved.walls||0,0);
    dispatch42(saved,{k:'sync'},end);
    assert.equal(saved.walls,1);
  }
  assert.deepEqual(wallLevels39.map(w=>w.minutes),[120,360,720]);
});
test('Kylän kehitys ja tuotantorakennukset vievät tunteja',()=>{
  for(const [key,hours] of Object.entries({dock:1,grove:1,smelt:2,cook:2,brew:3,forge:4,rune:6,flame:12,frost:24})){
    assert.equal(buildTime(key,1),hours*hour,key);
    for(let i=2;i<=5;i++)assert.ok(buildTime(key,i)>buildTime(key,i-1),key);
  }
  assert.deepEqual([2,3,4,5].map(i=>buildTime('castle',i)/hour),[2,8,16,32]);
});

import { plans } from '../../src/katko/plant.mjs';
import { building45 } from '../../src/katko/building45.mjs';
test('Rakennusvalinta näyttää myös lukitun rakennuksen hyödyn, reseptin ja hinnan',()=>{
  const g=create43(now,125), prev=structuredClone(g);
  const all=Object.keys(plans).filter(k=>k!=='castle').map(k=>building45(g,k,0));
  for(const card of all){
    assert.ok(card.benefit.length>15 && card.recipe && card.price && card.duration,card.name);
  }
  const forge=building45(g,'forge',0);
  assert.match(forge.reason,/Sulatto/);
  assert.equal(forge.recipe,'2 harkkoa + 2 sirpaletta → 1 voimakide / 20 s');
  assert.equal(forge.price,'2 harkkoa');
  assert.equal(building45(g,'dock',0).price,'Maksuton');
  assert.match(building45(g,'flame',0).recipe,/murtajat \+7/i);
  assert.deepEqual(g,prev);
});
