import {switches40,ways40} from './town40survey.mjs';
import {plots,built} from './plant.mjs';
export const anchor=i=>[Math.round(plots[i].x*9.6),Math.round(plots[i].y*5.4)];
// One transport per input. The warehouse receives alternating ore and shard loads.
export const feeds=[['dock','castle','Ore'],['dock','smelt','Ore'],['smelt','forge','Ingots'],['dock','forge','Shards'],['grove','brew','Herb'],['grove','cook','Herb']];
// The surveyed cartways are a single ground network, not an arc per production recipe.
// First 12 nodes are door thresholds. Other nodes are track switches on the painted ruts.
export const tilt=.298;
// Every door has a dead-end spur. Through traffic stays on the three public streets.
// Route solids share this metric with the rendered lots and vehicle axles.
export const streets=[[[91,310],[208,311],[288,307],[359,297],[509,291],[607,288],[739,296],[880,303]],
 [[91,382],[160,385],[257,387],[365,382],[509,385],[657,382],[801,389],[880,384]],
 [[91,471],[262,470],[422,469],[509,473],[577,474],[737,470],[880,462]]];
const nodes=plots.map((_,i)=>[anchor(i)[0],anchor(i)[1]+8]);const paths=[];
const ends=[];
for(const road of streets){const s=nodes.length;nodes.push(...road);for(let i=1;i<road.length;i++)paths.push([s+i-1,s+i]);ends.push([s,s+road.findIndex(([x])=>x===509),nodes.length-1])}
paths.push([ends[0][0],ends[1][0],[82,340]],[ends[1][0],ends[2][0],[104,414],[89,443]],
 [ends[0][1],ends[1][1],[497,306],[523,329],[521,359]],[ends[1][1],ends[2][1],[501,407],[507,429],[510,452]],
 [ends[0][2],ends[1][2],[874,329],[894,359]],[ends[1][2],ends[2][2],[873,423]]);
for(const [i,n] of [1,3,5,4,1,1,6,2,6,5,3,5].entries()){
 const row=[2,1,1,2,1,0,1,2,0,0,0,2][i];paths.push([i,ends[row][0]+n]);
}
const edges=paths.map(([a,b,...p],id)=>({a,b,id,way:[nodes[a],...p,nodes[b]]}));
function metric(a,b){return Math.hypot(a[0]-b[0],(a[1]-b[1])/tilt)}
function spline(way){
 // Round only internal bends; all branches share their exact junction coordinates.
 let v=[],total=0;function add([x,h]){const y=h/tilt,last=v.at(-1);if(last)total+=Math.hypot(x-last.x,y-last.y);v.push({x,y,total})}
 add(way[0]);for(let i=1;i<way.length-1;i++){const m=way[i],a=way[i-1],b=way[i+1];for(let j=0;j<=10;j++){const f=j/10;add(m.map((q,k)=>q+.5*((a[k]-q)*(1-f)**2+(b[k]-q)*f*f)))}} add(way.at(-1));
 function sample(t){const s=Math.max(0,Math.min(total,t));let a=1,b=v.length-1;while(a<b){const m=(a+b)>>1;if(v[m].total<s)a=m+1;else b=m}const l=v[a-1],r=v[a],u=(s-l.total)/Math.max(.00001,r.total-l.total);return [l.x+u*(r.x-l.x),l.y+u*(r.y-l.y),Math.atan2(r.y-l.y,r.x-l.x)]}
 return {sample,total};
}
for(let edge of edges)Object.assign(edge,spline(edge.way));
const cache=new Map();
export function routeLine(from,to){return shortest(nodes,edges,cache,from,to)}
function shortest(nodes,edges,cache,from,to,radius=10){const key=from+'>'+to;if(cache.has(key))return cache.get(key);
 let cost=nodes.map(()=>Infinity),via=[],done=new Set();cost[from]=0;
 while(!done.has(to)){let n=-1;for(let i=0;i<cost.length;i++)if(!done.has(i)&&cost[i]<(cost[n]??Infinity))n=i;if(n<0)throw Error('Missing track');done.add(n);
 for(const e of edges){if(e.a!==n&&e.b!==n)continue;const v=e.a===n?e.b:e.a;let d=cost[n]+e.total+(v<12&&v!==to?140:0);if(d<cost[v]){via[v]={e,n};cost[v]=d}}}
 const steps=[];for(let i=to;i!==from;){const {e,n}=via[i];steps.unshift({e,forward:n===e.a});i=n}
 // Fit a short quadratic turnout at each switch. Both wheels and the track painter use this centreline.
 const way=[];for(let {e,forward} of steps){const seq=forward?e.way:[...e.way].reverse();if(!way.length)way.push(seq[0]);way.push(...seq.slice(1))}
 const rounded=[way[0]];for(let i=1;i<way.length-1;i++){const m=way[i],a=way[i-1],b=way[i+1];const blend=(p)=>{const t=Math.min(.45,radius/metric(m,p));return m.map((v,k)=>v+(p[k]-v)*t)};rounded.push(blend(a),m,blend(b))}rounded.push(way.at(-1));
 const path={...spline(rounded),from,to,steps};cache.set(key,path);return path}
// The old 3D yard above uses lot.siting(). In the painted town the door can sit
// well off centre and a wing can be wider than its plot. Survey the displayed
// eaves, not the old lot widths. Keep the entire rolling envelope (both axles,
// flanges, bed and the diagonal of a loaded body) off the resulting plinths.
const rows=[2,1,1,2,1,0,1,2,0,0,0,2];
function riverNetwork(){
 const cache=new Map();
 const edges=ways40.map(([a,b,...p],id)=>{
  const way=[switches40[a],...p,switches40[b]];
  return {a,b,id,way,total:spline(way).total};
 });
 return (from,to)=>shortest(switches40,edges,cache,from,to,27);
}
export function townNetwork(bounds){
 if(bounds.realm40)return riverNetwork();
 const nodes=[],edges=[],cache=new Map(),roads=[[],[],[]];
 const link=(a,b,...p)=>{
  const way=[nodes[a],...p,nodes[b]];
  let total=0;
  for(let i=1;i<way.length;i++)total+=metric(way[i-1],way[i]);
  edges.push({a,b,way,total,id:edges.length});
 };
 // Aisles follow the natural fall of the terrain. There is always room in
 // front of a row, even when the largest castle is moved to the next row.
 function grade(row,x){
  if(!row)return 296+17*Math.min(1,Math.max(0,(490-x)/180));
  if(row===1)return 387+4*Math.cos(x*.015);
  // Climb away from the scree before the quarry, keeping both crystal
  // tips and the worker path clear of the near flange.
  const bank=Math.max(0,Math.min(1,(x-570)/100));
  return (470-3*Math.sin(x*.015))*(1-bank)+462*bank;
 }
 for(let i=0;i<plots.length;i++){
  const [x,y]=anchor(i);let u=x;
  // If a rehoused keep abuts another doorstep, put the short loading apron
  // just to that door's open side rather than tunnelling under the corner.
  for(const b of bounds)if(b.plot!==i&&b.top-8<y+14&&b.bottom+8>y+14&&x>b.left-24&&x<b.right+24)
   u=x<(b.left+b.right)/2?b.left-24:b.right+24;
  nodes.push([u,y+14]);
 }
 function junction(row,x){
  const road=roads[row];
  let id=road.find(i=>Math.abs(nodes[i][0]-x)<.1);
  if(id==null){id=nodes.push([x,grade(row,x)])-1;road.push(id)}
  return id;
 }
 for(let i=0;i<plots.length;i++)link(i,junction(rows[i],nodes[i][0]));
 // Only cut cross streets into uninterrupted gaps. Re-evaluate the switches
 // on a plot change, never as a function of cargo or the animation clock.
 for(let row=1;row<=2;row++){
  let left=49;
  function opening(right){
   if(right<left)return;
   const x=Math.min(right,Math.max(left,Math.round((left+right)/2)));
   const a=junction(row-1,x),b=junction(row,x);
   const drift=Math.min(8,(right-left)*.40)*(x%2?1:-1);
   const y=nodes[a][1],h=nodes[b][1]-y;
   link(a,b,[x+drift,y+h*.34],[x+drift*.64,y+h*.71]);
  }
  for(const b of bounds.filter(b=>rows[b.plot]===row).sort((a,b)=>a.left-b.left)){
   opening(b.left-27);left=Math.max(left,b.right+27);
  }
  opening(913);
 }
 for(const ids of roads){
  ids.sort((i,j)=>nodes[i][0]-nodes[j][0]);
  for(let i=1;i<ids.length;i++)link(ids[i-1],ids[i]);
 }
 return (from,to)=>shortest(nodes,edges,cache,from,to,47);
}
export function links(g){return feeds.flatMap(([a,b,load],id)=>{if(!built(g,a)||!built(g,b))return [];const key=b==='castle'?'dock':b,job=g.jobs[key];return [{id,from:g.plots[a],to:g.plots[b],key,active:!!(g.on[key]&&job&&!(key==='dock'&&g.jam)),loads:key!=='dock'?[load]:[...(job?.ore?['Ore']:[]),...(job?.shards?['Shards']:[])]}]})}