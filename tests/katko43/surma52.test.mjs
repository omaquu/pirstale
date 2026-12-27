import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRig35,load35,pose35,key35,parse35} from '../../src/katko/rig42.mjs';
import {decode42} from '../../src/katko/rig42-skin.mjs';
import {strike42} from '../../src/katko/rig42-motion.mjs';
const read=name=>readFileSync(new URL('../../public/katko43/art/'+name,import.meta.url));
const doc=load35(4);

test('Surmapiikki: both pincers have working hinges parented to their own wrist at the real contact cue',()=>{
 const mobile=doc.bones.flatMap((b,i)=>b.name.startsWith('Liikkuva saksi')?[i]:[]);
 assert.equal(mobile.length,2);
 const touch=strike42(4,.43,false,[{local:.43}]);
 for(const i of mobile){
  const {pair,parent}=doc.bones[i];
  assert.ok(pair!==i && mobile.includes(pair));
  assert.equal(doc.bones[parent].pair,doc.bones[pair].parent);
  const relative=(clip,t)=>pose35(doc,clip,t).angles[i];
  assert.ok(Math.abs(relative('attack',.21)-relative(touch.clip,touch.time))>28);
  assert.notEqual(relative('idle',.25),relative('idle',.75));
  assert.notEqual(relative('walk',.25),relative('walk',.75));
  assert.equal(relative('attack',1),0);
 }
 assert.notEqual(key35(4),'Pirstale.Katko42.splat44.v1.4');
 assert.throws(()=>parse35(JSON.stringify({...doc,bindId:undefined})),/Surmapiikki/);
 assert.deepEqual(parse35(JSON.stringify(doc)),doc);
 assert.equal(makeRig35(4).bones.length,16); // original shared raid asset
});

import {loadUnits43} from '../../src/katko/units43.mjs';
import {bind35} from '../../src/katko/rig42.mjs';
import {packWeights42} from '../../src/katko/rig42-skin.mjs';
test('current arena fetches a complete new triple; tips close and reopen in both halves',async t=>{
 const old=globalThis.ART;globalThis.ART={};t.after(()=>{globalThis.ART=old});
 t.mock.method(globalThis,'fetch',async url=>new Response(read(url.split('/').pop())));
 await loadUnits43([4,4]);
 assert.deepEqual(Object.keys(ART).sort(),['surma52-4.bin','surma52-4.high','surma52-4.low']);
 const bytes=Buffer.concat(['low','high'].map(ext=>read('surma52-4.'+ext)));
 const {skin}=decode42(bytes,doc,read('surma52-4.bin'));
 assert.deepEqual(Buffer.from(skin),Buffer.from(packWeights42(bind35(doc,bytes))));
 for(const half of [0,32768])for(const side of [1,-1]){
  const tip=side===1?16:17,wrist=doc.bones[tip].parent;
  const ends=[[],[]];
  for(let i=half;i<half+32768;i++){
   const j=skin[4*i],x=bytes.readInt16LE(20*i)/32767;
   if((j!==wrist&&j!==tip)||x<.46||skin[4*i+3]<245)continue;
   const z=bytes.readInt16LE(20*i+4)/32767;
   assert.ok((z-.018)*side>.06);
   ends[+(j===tip)].push([x,bytes.readInt16LE(20*i+2)/32767,z]);
  }
  const points=ends.map(a=>{
   assert.ok(a.length>20,'missing tips');a.sort((a,b)=>b[0]-a[0]);
   return [0,1,2].map(j=>a.slice(0,12).reduce((s,p)=>s+p[j]/12,0));
  });
  function gap(time){
   const pose=pose35(doc,'attack',time),a=pose.point(wrist,points[0]),b=pose.point(tip,points[1]);
   return Math.hypot(...a.map((v,i)=>v-b[i]));
  }
  t.diagnostic(JSON.stringify({half,side,open:gap(.21),closed:gap(.38),rest:gap(1)}));
  assert.ok(gap(.21)>.09 && gap(.38)<.028 && gap(1)>.065);
 }
});

test('both cutting edges have a solid, bright cross-section at tactical LOD, not a few spikes',()=>{
 const points=read('surma52-4.low'),skin=read('surma52-4.bin');
 for(const joint of [3,9,16,17]){
  const band=[];
  for(let i=0;i<32768;i++){
   const x=points.readInt16LE(20*i)/32767;
   if(skin[8+4*i]===joint&&x>.432&&x<.455)band.push(i);
  }
  const z=band.map(i=>points.readInt16LE(20*i+4)/32767);
  assert.ok(band.length>50 && Math.max(...z)-Math.min(...z)>.024,`narrow jaw ${joint}: ${band.length}`);
  assert.ok(band.filter(i=>points[20*i+6]>165).length>18);
 }
});

test('hold pincers above the torso and stack strip, even when the head dips at contact',()=>{
 for(const [clip,time] of [['idle',0],['idle',.75],['attack',.21],['attack',.38],['walk',.3]]){
  const pose=pose35(doc,clip,time);
  for(const [wrist,s] of [[3,1],[9,-1]]){
   assert.ok(pose.point(wrist,[.5,-.043,.018+s*.21])[1]>.075,`${clip}: low jaw`);
   assert.deepEqual(pose.point(wrist).map(x=>x.toFixed(5)),pose.point(doc.bones[wrist].parent,doc.bones[wrist].p).map(x=>x.toFixed(5)));
  }
 }
});

test('idle presents both cutting edges above the arm rather than edge-on',()=>{
 const pose=pose35(doc,'idle',0);
 for(const [wrist,s] of [[3,1],[9,-1]]){
  const tip=pose.point(wrist,[.5,-.043,.018+s*.21]);
  const base=pose.point(wrist,[.30,-.043,.018+s*.21]);
  assert.ok(base[1]>.038 && tip[1]-base[1]<.074,`wrist pitch ${tip[1]-base[1]}`);
 }
});
