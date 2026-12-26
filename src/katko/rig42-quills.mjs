// LuuPaja 0.44 quills43: registered spearhead / shaft splats in the low block.
// Keep those indices, the painted shafts and the two snaps, but land at the
// actual victim and at each replay cue instead of at an editor marker.
import fletching from './rig42-quill-art.mjs';
import {pose35} from './rig42.mjs';
const barbs=[[6190,24774],[27630,14246],[1226,29040],[15861,31707],[26281,18894]];
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
let art;
export function warmQuills42(){
 if(!art&&typeof Image!=='undefined'){art=new Image();art.src=fletching}
}
export function quillWaves42(events){
 return events.filter(e=>e.op==='hit').slice(0,2).map((e,wave)=>{
  const contact=e.local??e.at;
  return {wave,contact,cell:e.cell,lanes:barbs.map(([head,base],lane)=>({head,base,lane,release:contact-.24-.009*lane}))};
 });
}
function skin(entry,pose,i,v){
 const p=[0,2,4].map(o=>v.getInt16(20*i+o,true)/32767),j=4*i,s=entry.packed;
 const a=pose.point(s[j],p),b=pose.point(s[j+1],p),w=(s[j+2]+256*s[j+3])/65535;
 return b.map((n,k)=>mix(n,a[k],w));
}
// All positions here are world XYZ; project only after sampling the arc.
function world(p,root,floor){
 const c=Math.cos(root.heading),s=Math.sin(root.heading),k=root.scale;
 const x=p[0]*Math.cos(root.nod)-p[1]*Math.sin(root.nod)-root.anticipate*.075;
 const y=p[0]*Math.sin(root.nod)+p[1]*Math.cos(root.nod);
 return [root.x+k*(c*x-s*p[2]),root.lift+k*(y-floor),root.z+k*(s*x+c*p[2])];
}
export function shots42(entry,a,lens){
 const shots=[],view=new DataView(entry.bytes.buffer,entry.bytes.byteOffset,entry.bytes.byteLength);
 const project=([x,y,z])=>lens.project(x,z,y);
 for(const {wave,contact,cell,lanes} of a.quills){
  const [tx,tz]=lens.cell(cell);
  for(const {lane,head,base,release,root} of lanes){
   const u=(a.phase-release)/(contact-release);if(!root||u<0||u>=1)continue;
   const pose=pose35(entry.last,'attack',root.motion.time);
   const tip=world(skin(entry,pose,head,view),root,entry.bottom),shaft=world(skin(entry,pose,base,view),root,entry.bottom);
   const side=(lane-2)*.098,loft=.58-.066*lane+.035*wave;
   const target=[tx-side*Math.sin(root.heading),.37-.055*lane,tz+side*Math.cos(root.heading)];
   const axis=tip.map((x,k)=>x-shaft[k]),len=Math.max(.001,Math.hypot(...axis));
   const path=t=>{
    const turn=Math.min(t,.16),out=turn*(1-.5*turn/.16),f=(t-out)/.92;
    return tip.map((x,k)=>mix(x,target[k],k===1?t:f)+(k===1?4*loft*t*(1-t):axis[k]*.63*(out-f*.08)/len));
   };
   const point=path(u),v=path(u+.002).map((n,j)=>n-point[j]),speed=Math.max(.001,Math.hypot(...v));
   const bend=smooth(u/.15),dir=axis.map((n,j)=>mix(n/len,v[j]/speed,bend));
   const span=mix(len,.31-.012*lane,bend)/Math.max(.001,Math.hypot(...dir));
   shots.push({wave,lane,u,tip:project(point),tail:project(point.map((x,j)=>x-span*dir[j])),trail:project(path(Math.max(0,u-.19)))});
  }
 }
 return shots;
}
export function drawQuills42(ctx,shots){
 if(!art?.naturalWidth)return;
 ctx.save();ctx.lineCap='round';
 for(const {lane,u,tip:[x,y,d],tail:[a,b],trail} of shots){
  const h=Math.max(5,d*.065),w=Math.max(.82*h,Math.hypot(x-a,y-b));
  ctx.save();ctx.globalAlpha=1-smooth((u-.82)/.18);
  ctx.strokeStyle='#cdff8f9c';ctx.lineWidth=d*.012;
  ctx.beginPath();ctx.moveTo(trail[0],trail[1]);ctx.lineTo(x,y);ctx.stroke();
  ctx.translate(x,y);ctx.rotate(Math.atan2(y-b,x-a));
  ctx.drawImage(art,0,56*(lane%2),192,56,-w*187/182,-h/2,w*192/182,h);
  ctx.restore();
 }
 ctx.restore();
}
