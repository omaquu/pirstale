import * as T from 'three';
import {fort39} from './fort39.mjs';
import {flora37} from './nav37.mjs';
import {hash,noise,terrain,height,around} from './land.mjs';
import {coords} from './land.mjs';
import {known} from './vision.mjs';
import {roads51} from './road51.mjs';
import {footpaths} from './map36-paths.mjs';
import {visibleInvaders} from './rival35.mjs';

export const inks={sea:0x155679,sand:0xc2a36f,wood:0x475f36,plain:0x839450,peak:0x756557,snow:0xb5cddd,dune:0xb29b6c,ash:0x783c36,swamp:0x376855};
export function altitude(x,y,seed,h=height(x,y,seed)){
 const ridge=noise(x*.45,y*.47,seed^123);
 return Math.max(.005,Math.max(h,0)*.83+Math.max(0,h)*Math.pow(Math.max(0,ridge),2)*.79);
}

export const span=6;
// World-space samples, tile-local vertices. The old 36×36 terrain was rebuilt on every third step.
function tile(x,y,seed,quality){
 const res=quality==='low'?4:7,N=span*res;
 const geometry=new T.PlaneGeometry(span,span,N,N).rotateX(-Math.PI/2).translate(span/2,0,span/2);
 const p=geometry.attributes.position,color=new Float32Array(p.count*3),mix=new Float32Array(p.count*4),tone=new T.Color();
 const meadow=[],flora=[];
 for(let i=0;i<p.count;i++){
  const a=i%(N+1),b=Math.floor(i/(N+1)),u=x+a/res,v=y+b/res;
  const h=height(u,v,seed),k=terrain(u,v,h,seed),grass=k==='wood'||k==='plain';
  const swamp=grass&&Math.hypot(u,v)>2&&noise(u/7,v/8,seed^104)<-.35;
  const r=hash(x*res+a,y*res+b,seed^314),m=noise(u*1.35,v*1.35,seed^742);
  tone.setHex(inks[swamp?'swamp':k]??inks.plain).multiplyScalar(.92+.17*r+.25*m).toArray(color,3*i);
  mix[4*i]=h;mix[4*i+1]=+(k==='sand'||k==='dune');mix[4*i+2]=+(k==='peak'||k==='ash');mix[4*i+3]=+(k==='snow');
  p.setY(i,altitude(u,v,seed,h));
  if(a<N&&b<N&&grass&&h>.1&&r<.28+.32*m){
   const dx=hash(x*res+a,y*res+b,seed^14)/res,dy=hash(x*res+a,y*res+b,seed^15)/res;
   meadow.push([u+dx,altitude(u+dx,v+dy,seed),v+dy,hash(x*res+a,y*res+b,seed^16)]);
  }
 }
 geometry.setAttribute('color',new T.BufferAttribute(color,3));geometry.setAttribute('blend31',new T.BufferAttribute(mix,4));
 geometry.computeVertexNormals();
 // Shared edge normals use both neighbours even if the adjacent geometry is not resident yet.
 const n=geometry.attributes.normal,s=1/res,V=new T.Vector3();
 for(let j=0;j<=N;j++)for(const i of [j,j+N*(N+1),j*(N+1),j*(N+1)+N]){
  const u=x+i%(N+1)*s,v=y+Math.floor(i/(N+1))*s;
  V.set(altitude(u-s,v,seed)-altitude(u+s,v,seed),2*s,altitude(u,v-s,seed)-altitude(u,v+s,seed)).normalize();n.setXYZ(i,V.x,V.y,V.z);
 }
 for(const f of flora37(seed,x,y,span,span))flora.push({...f,alt:altitude(f.x,f.y,seed)});
 return {x,y,geometry,meadow,flora};
}
export function districts(){
 const cache=new Map(),prepared=new Map();
 // A paid edge can reveal several districts at once. Prepare CPU geometry
 // in spare time, one district per callback. Never put unseen tiles in the
 // live window or evict resident meshes to make space for speculation.
 function prepare(seed,x,y){
  const queue=[];
  for(let j=Math.floor((y-7)/span);j<=Math.floor((y+7)/span);j++){
   for(let i=Math.floor((x-7)/span);i<=Math.floor((x+7)/span);i++){
    const key=`${seed}/high/${i},${j}`,a=i*span,b=j*span;
    if(cache.has(key)||prepared.has(key))continue;
    const distance=Math.hypot(Math.max(a-x,0,x-a-span),Math.max(b-y,0,y-b-span));
    if(distance<=7)queue.push({key,a,b,distance});
   }
  }
  return queue.sort((a,b)=>b.distance-a.distance);
 }
 function warm(seed,{key,a,b}){
  if(cache.has(key)||prepared.has(key))return;
  if(prepared.size>=16)prepared.delete(prepared.keys().next().value);
  prepared.set(key,tile(a,b,seed,'high'));
 }
 return {prepare,warm,get size(){return cache.size},window(g,x,y,r,quality,survey){
  const active=[];
  for(let j=Math.floor((y-r)/span);j<=Math.floor((y+r)/span);j++)for(let i=Math.floor((x-r)/span);i<=Math.floor((x+r)/span);i++){
   const key=`${g.seed}/${quality}/${i},${j}`,a=i*span,b=j*span;
   let t=cache.get(key);
   // The geometry may already be cached from a larger, older chart.
   let discovered=false;
   for(let v=b;v<=b+span&&!discovered;v++)for(let u=a;u<=a+span;u++){
    if(survey?survey[(v-y+32)*64+u-x+32]:known(g,u,v)){discovered=true;break}
   }
   if(!discovered)continue;
   if(!t){t=prepared.get(key)??tile(a,b,g.seed,quality);prepared.delete(key)}
   cache.delete(key);cache.set(key,t);active.push(t);
  }
  while(cache.size>Math.max(81,active.length)){
   const key=cache.keys().next().value; cache.get(key).geometry.dispose();cache.delete(key);
  }
  return active;
 }};
}

export const visible=(g,x,y)=>known(g,Math.round(x),Math.round(y));
export function partiesInView(g,x,y,r){
 const near=q=>Math.abs(q.x-x)<=r&&Math.abs(q.y-y)<=r&&visible(g,q.x,q.y);
 const observed=g.at?new Set(visibleInvaders(g).map(q=>q.at)):null;
 return (g.invaders||[]).filter(q=>!observed||observed.has(q.at)).map(q=>{const [x,y]=coords(q.at);return {...q,x,y}}).filter(near);
}
export function chartScene(g,x,y,r,roadCache){
 const near=q=>Math.abs(q.x-x)<=r&&Math.abs(q.y-y)<=r&&visible(g,q.x,q.y);
 const invaders=partiesInView(g,x,y,r);
 const points=around(x,y,r,r,g.seed).filter(q=>near(q)&&!g.treasures.includes(q.id)).map(q=>({...q}));
 for(const a of points){
  a.people=a.kind==='castle'||a.kind==='fort'?fort39(g,a).people:['vale','elf','iron'][Math.floor(hash(a.x,a.y,g.seed^31)*3)];
  a.owner=g.owners?.[a.id]??(a.kind==='castle'||g.cleared.includes(a.id)||g.mines.includes(a.id)?'player':null);
 }
 const roads=g.strategy46?roads51(g,x,y,r,altitude):footpaths(g,points,altitude,roadCache);
 return {points,roads,invaders};
}