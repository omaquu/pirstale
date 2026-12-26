import * as T from 'three';
import {height,terrain} from './land.mjs';
const U=value=>({value});
export const air={packSnow:U(0),standingWater:U(0),riderPoint:U(new T.Vector2()),mapCenter:U(new T.Vector2()),hoofMask:U(null)};
const size=1024,scale=size/16,marks=[];
let stamp,lastTime=0,lastStep=-1,lastSeed,serial=0,mode;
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
 const cos=Math.cos(p.angle), sin=Math.sin(p.angle);
 const x0=Math.max(0,Math.floor(cx-5)),x1=Math.min(size,Math.ceil(cx+5));
 const y0=Math.max(0,Math.floor(cy-5)),y1=Math.min(size,Math.ceil(cy+5));
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const dx=x+.5-cx,dy=y+.5-cy;
  const along=(dx*cos+dy*sin)/1.17, across=dy*cos-dx*sin;
  const radius=Math.sqrt(along*along+across*across);
  // Soft rim and a flattened heel, equivalent to the original clipped arc.
  if(radius>=4.2||along< -4.15)continue;
  const t=Math.max(0,(radius-.4)/3.8);
  const relief=t<.51 ? 153+102*t/.51 : 255*(1-t)/.49;
  const index=y*size+x;
  stamp[index]=Math.max(stamp[index],Math.round(relief*Math.min(1,along+4.15)));
 }
}
export function climate(now,weather,walk,x,y,seed,ox,oy,override){
 if(!stamp)init();
 const dt=Math.min(.25,Math.max(0,now-lastTime));lastTime=now;
 const snow=air.packSnow,wet=air.standingWater;
 if(seed!==lastSeed){marks.length=0;lastSeed=seed;snow.value=wet.value=0;mode=null;lastStep=-1;serial=0}
 snow.value=T.MathUtils.clamp(snow.value+dt*(weather==='snow'?.115:weather==='sleet'?(.37-snow.value)*.72:weather==='rain'?-.235:weather==='dust'?-.36:-.051),0,1);
 wet.value=T.MathUtils.clamp(wet.value+dt*(weather==='rain'?.16:weather==='sleet'?(.71-wet.value)*.62:weather==='dust'?-.38:-.074),0,1);
 // Explicit developer previews switch together with the route costs.
 // Natural fronts retain their settling and drying time.
 if(override==='clear'||override==='rain'||override==='snow'){
  wet.value=Number(override==='rain');snow.value=Number(override==='snow');
 }
 air.riderPoint.value.set(x-ox,y-oy);
 const mx=Math.round(x/3)*3,my=Math.round(y/3)*3;air.mapCenter.value.set(mx-ox,my-oy);
 let dirty=mode!==mx+','+my;mode=mx+','+my;
 if(!walk)lastStep=-1;
 else {
  const step=Math.floor(walk.phase*5);
  if(step!==lastStep){
   lastStep=step;
   const k=terrain(x,y,seed),sand=k==='sand'||k==='dune';
   if(height(x,y,seed)>0&&(sand||snow.value>.17||k==='snow')){
    const angle=Math.atan2(walk.dy,walk.dx),side=(++serial%2?1:-1)*.082;
    marks.push({x:x-side*Math.sin(angle),y:y+side*Math.cos(angle),angle,sand,until:now+28});dirty=true;
   }
  }
 }
 while(marks.length>128||marks[0]?.until<now){marks.shift();dirty=true}
 if(dirty){
  stamp.fill(0);
  for(const p of marks)imprint(p,mx,my);
  air.hoofMask.value.needsUpdate=true;
 }
 return {snow:snow.value,wet:wet.value,prints:marks.length,sand:marks.filter(m=>m.sand).length};
}