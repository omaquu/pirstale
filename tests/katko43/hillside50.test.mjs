import test from 'node:test';
import assert from 'node:assert/strict';
import {arenaLayout} from '../../src/katko/arena38.mjs';
import {region39} from '../../src/katko/arena39-camera.mjs';
import {poses39} from '../../src/katko/arena39-motion.mjs';
import {quarry39} from '../../src/katko/arena39-stone.mjs';
const ids=Array.from({length:77},(_,i)=>i);
const field=(heights,kind='pass',seed=372)=>({blocks:[],biome:{id:'grass'},field50:{heights,kind,seed}});
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,`${x} != ${y}`);
const hill=ids.map(i=>i===38?2:Math.abs(i-38)<3?1:0);
test('unit contacts and targeting share the elevated field; siege stays planar',()=>{
 for(const [w,h] of [[1440,900],[390,844]]){
  const l=arenaLayout(w,h,null,1,field(hill));
  const flat=l.project(...l.cell(38));
  assert.ok(l.point(38)[1]<flat[1]-l.sw*.12,'peak must rise above the plain');
  const [pose]=poses39(l,[{type:0,cell:38,side:0,hp:1}],null,0,1);
  assert.ok(pose.lift>=.36&&pose.lift<=.54);
  near(pose.sy,l.point(38)[1]);near(pose.sx,l.point(38)[0]);
  for(const b of [field(hill,'siege'),{...field(hill),siege:{walls:2,defender:1,breach:18}},{}]){
   const s=arenaLayout(w,h,null,1,b);assert.deepEqual(s.point(38),s.project(...s.cell(38)));
  }
 }
});

// Read back the triangle soup, independent of the runtime height sampler.
function sample({land,data},x,z){
 let height=-Infinity;
 for(let t=0;t<land*9;t+=27){
  const a=data[t],b=data[t+2],c=data[t+9]-a,d=data[t+11]-b,e=data[t+18]-a,f=data[t+20]-b;
  const u=((x-a)*f-(z-b)*e)/(c*f-d*e),v=(c*(z-b)-d*(x-a))/(c*f-d*e);
  if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)height=Math.max(height,(1-u-v)*data[t+1]+u*data[t+10]+v*data[t+19]);
 }
 return height;
}
test('terrain triangles meet contacts, corners, movement and release roots',()=>{
 for(const [w,h] of [[1440,900],[390,844]]){
  const b=field(hill),l=arenaLayout(w,h,null,1,b),m=quarry39(b,l);
  for(const i of ids){
   near(sample(m,...l.cell(i)),hill[i]*.21);
   l.outline(i).forEach(([x,z],k)=>near(l.project(x,z,sample(m,x,z))[1],l.hex(i)[k][1]));
  }
  const actor={type:0,cell:35,hp:3,side:0};
  const r={actor,old:{units:[actor]},walk:{route:[36,37,38],cell:38},split:.5,target:39,events:[],duration:1000};
  for(let i=0;i<=100;i++){
   const [pose]=poses39(l,[actor],r,0,i/100);
   for(const a of [pose,pose.release].filter(Boolean))near(a.lift,sample(m,a.x,a.z));
  }
 }
});
test('all cells stay disjoint, pickable and in bounds on steep terrain',()=>{
 for(const [w,h] of [[1440,900],[390,844],[844,390],[2560,720],[320,568],[768,1024]]){
  for(const heights of [hill,ids.map(i=>i%3),ids.map(i=>2*(i%2)),ids.map(i=>2*((i/11|0)%2)),ids.map(()=>2)]){
   const b=field(heights),l=arenaLayout(w,h,null,1,b),areas=ids.map(i=>region39(l.hex(i)));
   for(const i of ids){
    const p=l.point(i),poly=l.hex(i),label=`${w}x${h}: ${i}`;
    assert.deepEqual(ids.filter(j=>areas[j].contains(...p)),[i],label);
    for(const [x,y] of poly)assert.ok(x>=l.x&&x<=w&&y>=l.top&&y<=l.bottom,label+' clipped');
    for(let k=0;k<6;k++){
     const [a,b]=poly[k],[c,d]=poly[(k+1)%6],[e,f]=poly[(k+2)%6];
     assert.ok((c-a)*(f-d)-(d-b)*(e-c)<0,label+' folded');
    }
   }
  }
 }
});

test('scenery is repeatable and keyed by seed and kind, even with identical heights',()=>{
 const terrain=(kind,seed)=>{const b=field(hill,kind,seed);return quarry39(b,arenaLayout(1440,900,null,1,b)).data};
 const sample=terrain('grove',0),same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 assert.ok(same(sample,terrain('grove',0)));
 assert.ok(!same(sample,terrain('grove',4294967295)));
 assert.ok(!same(sample,terrain('shore',0)));
});
