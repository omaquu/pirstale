import * as T from 'three';
import {hash} from './land.mjs';
import {known} from './vision.mjs';
import {footing} from './travel35.mjs';

// Both textures track the resident 64×64 terrain patch. The chart remains independent.
export function fieldMaps(){
 const make=n=>new T.DataTexture(new Uint8Array(n*n),n,n,T.RedFormat);
 const wheel=make(1024),pools=make(64);
 wheel.magFilter=wheel.minFilter=pools.magFilter=pools.minFilter=T.LinearFilter;
 let lastRoads, originX, originY, climate;
 // Keep dry samples as well as puddles; the texture itself cannot
 // distinguish unpriced fog from a surveyed dry cell.
 const priced=new Uint8Array(4096);
 function refresh(g,x,y,roads,survey){
  const r=wheel.image.data,p=pools.image.data;
  const moved=x!==originX||y!==originY;
  if(!survey||moved||lastRoads!==roads){
   r.fill(0);
   // Maximum of overlapping soft stamps: junctions don't get darker or show seams.
   for(const line of roads)for(const [a,b] of line){
    const u=(a-x+32)*16-.5,v=(b-y+32)*16-.5;
    for(let j=Math.max(1,Math.ceil(v-5));j<=Math.min(1022,v+5);j++){
     for(let i=Math.max(1,Math.ceil(u-5));i<=Math.min(1022,u+5);i++){
      const k=j*1024+i;
      r[k]=Math.max(r[k],255-52*Math.sqrt((i-u)**2+(j-v)**2));
     }
    }
   }
   wheel.needsUpdate=true;
   lastRoads=roads;originX=x;originY=y;
  }
  const weather=[g.seed,g.day,g.devWeather,g.campaign].join('/');
  const reuse=survey&&!moved&&climate===weather;
  climate=weather;
  if(!reuse)priced.fill(0);
  p.fill(0);
  let count=0;
  if(g.devWeather==='rain'||(g.campaign&&g.devWeather!=='clear'&&g.devWeather!=='snow'))for(let k=0;k<p.length;k++){
   const i=x+(k&63)-32,j=y+(k>>6)-32;
   if(!(survey?survey[k]:known(g,i,j)))continue;
   if(!priced[k])priced[k]=footing(g,i,j).puddle?2:1;
   if(priced[k]===2){p[k]=1+Math.floor(hash(i,j,g.seed^321)*255);count++}
  }
  pools.needsUpdate=true;
  return count;
 }
 return {refresh,uniforms:{trackField:{value:wheel},poolField:{value:pools}}};
}