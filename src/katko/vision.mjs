import {trail} from './travel35.mjs';
import {coords,terrain} from './land.mjs';
// Persistent chart in signed 16×16 chunks, one bit per discovered cell.
const chunk=(x,y)=>`${Math.floor(x/16)},${Math.floor(y/16)}`;
export const known=(g,x,y)=>!!(g.chart?.[chunk(x,y)]?.[y&15] & (1<<(x&15)));
export function sightRadius(g,x,y){
 return g.nav37 && terrain(x,y,g.seed)==='wood' ? 3.1 : 5.35;
}
// Woodland shortens the observer's view and conceals distant moving parties.
export function perceives(g,x,y,a,b){
 return Math.hypot(a-x,b-y)<=Math.min(sightRadius(g,x,y),sightRadius(g,a,b));
}
export function reveal(g,x,y,r=sightRadius(g,x,y)){
 g.chart??={};
 for(let j=Math.ceil(y-r);j<=y+r;j++)for(let i=Math.ceil(x-r);i<=x+r;i++){
  if((i-x)**2+(j-y)**2>r*r)continue;
  const rows=g.chart[chunk(i,j)]??=Array(16).fill(0);
  rows[j&15]|=1<<(i&15);
 }
}
export function initSight(g){
 if(!g.chart){reveal(g,...coords(g.home||'0,0'));for(const id of [...g.mines,...g.cleared])reveal(g,...coords(id),2.6)}
 reveal(g,...coords(g.at));
 if(g.nav37)for(const h of g.wings)if(!h.paused)reveal(g,...coords(h.at));
}
export function scout(g,from,path=trail(g,from,g.at)){
 for(const p of path)reveal(g,p.x,p.y);
}
export function visibility(g,x,y){
 const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
 return (+known(g,a,b)*(1-u)+known(g,a+1,b)*u)*(1-v)+(+known(g,a,b+1)*(1-u)+known(g,a+1,b+1)*u)*v;
}