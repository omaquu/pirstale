import {hash,height,terrain,noise} from './land.mjs';
import {known} from './vision.mjs';

// Scenic tracks only. Never feed these curves back into player pathfinding.
// Connect the nearest clear destinations, not a triangle around every chest.
export function footpaths(g,points,altitude,cache){
 const sites=points.filter(p=>p.kind!=='wreck'),edges=[],roads=[],seed=g.seed;
 // Reuse a road network only while every tested cell (including failed
 // bends) has the same visibility. Never keep a failed path through new fog.
 const key=cache&&seed+':'+sites.map(p=>p.id).join('/');
 if(cache?.roads&&cache.key===key&&cache.samples.every(([x,y,seen])=>known(g,x,y)===seen))return cache.roads;
 const samples=new Map();
 const keeps=sites.filter(p=>p.kind==='castle'||p.kind==='fort');
 const groups=sites.map((_,i)=>i),degree=sites.map(()=>0);
 const strong=p=>p.kind==='castle'||p.kind==='fort';
 for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++){
  const a=sites[i],b=sites[j],d=Math.hypot(a.x-b.x,a.y-b.y);
  if(d<8)edges.push({i,j,d,rank:d*((strong(a)||strong(b))?.76:1)});
 }
 function clear(x,y){
  const a=Math.round(x),b=Math.round(y),seen=known(g,a,b);
  if(cache){const id=a+','+b;if(!samples.has(id))samples.set(id,[a,b,seen])}
  if(!seen)return false;
  const h=height(x,y,seed),k=terrain(x,y,h,seed);
  return h>.038&&k!=='peak'&&k!=='ash';
 }
 function curve(a,b,d,bend){
  const dx=b.x-a.x,dy=b.y-a.y,n=Math.ceil(d*16),path=[];
  for(let i=0;i<=n;i++){
   const t=i/n,u=a.x+t*dx,v=a.y+t*dy;
   const sway=Math.sin(t*Math.PI)*(bend+.36*noise(u*.71,v*.68,seed^325)+.09*noise(u*1.6,v*1.6,seed^82));
   const x=u-dy*sway/d,y=v+dx*sway/d;
   if(!clear(x,y)||!clear(x-.13*dy/d,y+.13*dx/d)||!clear(x+.13*dy/d,y-.13*dx/d))return;
   // The north-west shelf is the keep itself; approach its bridge from the apron.
   for(const p of keeps){
    const scale=p.kind==='castle'?1:.77;
    if(((p.x-x)/scale-1.11)**2+((p.y-y)/scale-.74)**2<1.46)return;
   }
   for(const p of sites){
    if(p===a||p===b)continue;
    if((p.x-x)**2+(p.y-y)**2<(strong(p)?2.4:.38))return;
   }
   path.push([x,y]);
  }
  return path;
 }
 for(const {i,j,d} of edges.sort((a,b)=>a.rank-b.rank)){
  if(groups[i]===groups[j]||degree[i]>=3||degree[j]>=3)continue;
  const a=sites[i],b=sites[j],dir=hash(a.x+b.x,a.y+b.y,seed^56)<.5?-1:1;
  for(const bend of [.24,-.36,.63,-.76,1.04,-1.21,1.57,-1.72]){
   const track=curve(a,b,d,bend*dir);
   if(!track)continue;
   const old=groups[j];for(let k=0;k<groups.length;k++)if(groups[k]===old)groups[k]=groups[i];
   degree[i]++;degree[j]++;
   roads.push(track.map(([x,y])=>[x,y,altitude(x,y,seed)]));break;
  }
 }
 if(cache)Object.assign(cache,{roads,key,samples:[...samples.values()]});
 return roads;
}