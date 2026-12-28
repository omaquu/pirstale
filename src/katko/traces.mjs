import * as T from 'three';
import {height,terrain} from './land.mjs';
const U=value=>({value});
export const air={packSnow:U(0),standingWater:U(0),riderPoint:U(new T.Vector2()),mapCenter:U(new T.Vector2()),hoofMask:U(null),hoofBounds:U(new T.Vector4())};
const size=1024,scale=size/16,marks=[];
let stamp,lastTime=0,lastStep=-1,lastSeed,mx=0,my=0,sandCount=0;
function init(){
 // The ground samples only red. Avoid a new GPU raster pipeline for the
 // first rotated gradient, and avoid copying a full RGBA canvas per stride.
 stamp=new Uint8Array(size*size);
 const tex=new T.DataTexture(stamp,size,size,T.RedFormat);
 tex.magFilter=tex.minFilter=T.LinearFilter;
 air.hoofMask.value=tex;
}
function imprint(p,mx,my){
 const cx=size/2+scale*(p.x-mx), cy=size/2+scale*(p.y-my);
 // Bound the shader's first lookup to the stamped area, including a
 // bilinear border. Bounds are relative to the field, not the camera.
 const bounds=air.hoofBounds.value;
 bounds.x=Math.min(bounds.x,p.x-mx-.125);bounds.y=Math.min(bounds.y,p.y-my-.125);
 bounds.z=Math.max(bounds.z,p.x-mx+.125);bounds.w=Math.max(bounds.w,p.y-my+.125);
 const cos=Math.cos(p.angle), sin=Math.sin(p.angle);
 const x0=Math.max(0,Math.floor(cx-7)),x1=Math.min(size,Math.ceil(cx+7));
 const y0=Math.max(0,Math.floor(cy-7)),y1=Math.min(size,Math.ceil(cy+7));
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const dx=x+.5-cx,dy=y+.5-cy;
  const along=(dx*cos+dy*sin)/1.17, across=dy*cos-dx*sin;
  const radius=Math.sqrt(along*along+across*across);
  // Press a rounded toe and two heels, with a shallower frog between them.
  if(radius>=5.2||along< -3.8)continue;
  const shoe=Math.min(1,(5.2-radius)*.81,along+3.8);
  const frog=Math.min(1,Math.max(0,2.1-.52*along-Math.abs(across)));
  const relief=shoe*(1-.66*frog*Math.max(0,Math.min(1,(2.3-along)*.56)));
  const index=y*size+x;
  stamp[index]=Math.max(stamp[index],Math.round(255*relief));
 }
}
export function climate(now,weather,walk,x,y,seed,ox,oy,override){
 const dt=Math.min(.25,Math.max(0,now-lastTime));lastTime=now;
 const snow=air.packSnow,wet=air.standingWater;
 let rebuild=false,contact;
 if(seed!==lastSeed){rebuild=marks.length>0;marks.length=0;lastSeed=seed;snow.value=wet.value=0;lastStep=-1}
 const hadPack=snow.value>=.48;
 snow.value=T.MathUtils.clamp(snow.value+dt*(weather==='snow'?.115:weather==='sleet'?(.37-snow.value)*.72:weather==='rain'?-.235:weather==='dust'?-.36:-.051),0,1);
 wet.value=T.MathUtils.clamp(wet.value+dt*(weather==='rain'?.16:weather==='sleet'?(.71-wet.value)*.62:weather==='dust'?-.38:-.074),0,1);
 // Explicit developer previews switch together with the route costs.
 // Natural fronts retain their settling and drying time.
 if(override==='clear'||override==='rain'||override==='snow'){
  wet.value=Number(override==='rain');snow.value=Number(override==='snow');
 }
 air.riderPoint.value.set(x-ox,y-oy);
 // At the midpoint of the ground's snow blend, the snowpack, not the
 // underlying turf or stone, can take an impression. Remove it on thaw.
 const packed=snow.value>=.48;
 if(hadPack&&!packed)for(let i=marks.length-1;i>=0;i--)if(marks[i].temporary){marks.splice(i,1);rebuild=true}
 if(!walk)lastStep=-1;
 else {
  // Same distance clock as gait37. Snap to contacts, not frame positions.
  const beats=4*1.3,step=Math.floor(walk.phase*beats);
  if(step!==lastStep){
   lastStep=step;
   const angle=Math.atan2(walk.dy,walk.dx),side=(step%2?-1:1)*.081;
   const lag=walk.phase-step/beats,cos=Math.cos(angle),sin=Math.sin(angle);
   const a=x-lag*cos-side*sin,b=y-lag*sin+side*cos;
   const h=height(a,b,seed);
   if(h>0){
    const k=terrain(a,b,h,seed),sand=k==='sand'||k==='dune';
    const temporary=!sand&&k!=='snow';
    if((!temporary||packed)&&height(x,y,seed)>0){
     // Keep the field stationary when riding off the sand. A hard-ground
     // step must not shift, clear, allocate or upload a 1 MiB mask.
     const u=Math.round(x/3)*3,v=Math.round(y/3)*3;
     if(!marks.length||mx!==u||my!==v){mx=u;my=v;rebuild=true}
     contact={x:a,y:b,angle,sand,temporary,until:now+28};marks.push(contact);
    }
   }
  }
 }
 air.mapCenter.value.set(mx-ox,my-oy);
 while(marks.length>128||marks[0]?.until<now){marks.shift();rebuild=true}
 if(rebuild){
  if(!stamp)init();
  stamp.fill(0);
  air.hoofBounds.value.set(8,8,-8,-8);sandCount=0;
  for(const p of marks){imprint(p,mx,my);if(p.sand)sandCount++}
 }else if(contact){
  imprint(contact,mx,my);if(contact.sand)sandCount++;
 }
 if(marks.length&&(rebuild||contact))air.hoofMask.value.needsUpdate=true;
 return {snow:snow.value,wet:wet.value,prints:marks.length,sand:sandCount};
}