// Town overlay, logical 960 x 540. The simulation owns jobs and stock;
// the animation clock never settles, awards, reserves or moves inventory.
import {art} from './relief.mjs';
import {links, townNetwork, tilt} from './routing.mjs';
import {townBounds,sites} from './town35layout.mjs';
import {full} from './depot.mjs';
import {lines} from './data.mjs';
import {built,lacking} from './plant.mjs';
import {haulClock,haulPath,smooth} from './haul43.mjs';
import {trackBed, onRail, gauge} from './rail36bed.mjs';
import {wagon} from './rail36wagon.mjs';

let last={carts:[],workers:[],routes:[]}, terrain, signature, network, siding;
export function trafficStats(){return last}
const {sin,cos,PI}=Math;
function status(g,r){
  const k=r.key;
  if(!g.on[k])return 'off';
  if(k==='dock'&&g.jam)return 'jam';
  if(g.bins&&g.collectors&&full(g,k))return 'full';
  if(r.active&&r.loads.length)return 'running';
  const short=g.stock&&g.keep&&lacking(g,lines[k][2]);
  return short?(g.keep[short]?'reserve':'input'):'waiting';
}

// One return trip per input. The two forge deliveries share a single
// parking bay. An idle dock is at the origin, not at the castle gate.
// Stagger arrivals at the shared switches on a common timetable. Two
// shuttles traverse the short branches while one covers the outer loop.
const departure=[.10,.66,.89,.77,.16,.38];
// A mine feeds the dock every second tick. Freeze between batches instead
// of sending the wagon back to the origin and jumping ahead on the next job.
// Track visual time per canvas (the host replaces the game snapshot on sync).
const clocks=new WeakMap();
function dockTime(c,path,t,state,period){
  const prev=clocks.get(c);
  let time=t;
  if(prev?.path===path&&t>=prev.t)time=prev.time+(prev.running?t-prev.t:0);
  if(state!=='running'&&(state!=='waiting'||prev?.path!==path||t<prev.t))time=-departure[0]*period;
  clocks.set(c,{path,time,t,running:state==='running'});
  return time;
}
function trip(c,r,t,state){
  const {path,key,id,from,to}=r,active=state==='running';
  const start=Math.min(21,path.total*.22),end=path.total-start;
  const seconds=path.total<390?5:Math.max(10,path.total/84);
  const clock=key==='dock'?dockTime(c,path,t,state,2*seconds):t;
  const cycle=clock/(seconds*2)+departure[id];
  const f=cycle-Math.floor(cycle), returning=f>=.5;
  // Brief stops and easing at both doors. Only the outbound leg has cargo.
  const u=Math.min(1,Math.max(0,((returning?1-f:f)*2-.035)/.93));
  const ramp=.08, rampIn=v=>v*v/(2*ramp*(1-ramp));
  const fraction=u<ramp?rampIn(u):u>1-ramp?1-rampIn(1-u):(u-ramp*.5)/(1-ramp);
  const distance=active||key==='dock'?start+fraction*(end-start):end;
  const cargo=active&&!returning?r.loads[Math.max(0,Math.floor(cycle))%r.loads.length]:null;
  const [x,y,a]=onRail(path,distance);
  return {id,key,from,to,x,y,a,distance,active,loaded:!!cargo,cargo,state,
    direction:!active||!u||u===1?0:returning?-1:1};
}

function walkers(c,g,t,routes,items){
  if(!art.crew?.naturalWidth)return;
  const paths=routes.length?routes.map(r=>r.path):[network(5,4),network(5,g.realm40?9:10)];
  const count=g.realm40?Math.min(5,routes.length):Math.min(10,Object.keys(g.plots).length+2);
  const w=art.crew.width/8,h=art.crew.height/8;
  for(let i=0;i<count;i++){
    const path=paths[i%paths.length];
    const q=(i*.337+t*(20+i%4*3)/path.total)%2,dir=q>1?-1:1;
    const [u,v,a]=onRail(path,(1-Math.abs(q-1))*path.total,17);
    const side=(i%2?17:-17)*gauge(v), x=u-side*sin(a), y=v+side*cos(a)*tilt;
    const frame=Math.floor(t*10+i*3)%8,face=(Math.round(Math.atan2(dir*cos(a),dir*sin(a))*4/PI)+8)%8;
    const z=(.27+y*.002)*(g.realm40?.8:1);
    last.workers.push({x,y,frame,face});
    items.push([y,()=>{
      c.save();c.fillStyle='#21182775';c.beginPath();c.ellipse(x,y,6*z,1.8*z,0,0,2*PI);c.fill();
      c.drawImage(art.crew,frame*w,face*h,w,h,x-11*z,y-25*z,22*z,26*z);c.restore();
    }]);
  }
}


// Incoming mine wagon and the yard's onward transfer never display the
// same load at the same time. The latter takes only a confirmed collection.
// It first rolls empty down from the castle to meet the incoming wagon.
const shifts=new WeakMap();
function mineTrip(path,frame,plot){
  const {phase,paused,progress,unload,cargo,state}=frame;
  const u=progress, ramp=.09;
  const speed=v=>v*v/(2*ramp*(1-ramp));
  const f=u<ramp?speed(u):u>1-ramp?1-speed(1-u):(u-ramp*.5)/(1-ramp);
  const distance=22+f*(path.total-42),[x,y,a]=onRail(path,distance);
  const [dx,dy]=onRail(path,path.total);
  return {id:'mine',key:'dock',from:'mine',to:plot,x,y,a,distance,state,
    active:state==='running',loaded:!!cargo.length,cargo:cargo[0]||null,contents:cargo,
    direction:paused||u<=0||u>=1?0:phase==='return'?-1:1,
    unload:phase==='unload'?unload:0,dx:dx-x,dy:dy-y};
}
function onward(r,frame,state){
  const {path,key,id,from,to}=r,{forward,paused}=frame;
  const approaching=!forward&&frame.serial>=0&&frame.work<7.25;
  const age=forward?.age??(approaching?4.8+4.8*frame.work/7.25:9.6),going=age<4.8;
  const u=smooth((going?age:9.6-age)/4.8);
  const start=Math.min(path.total*.4,78),distance=start+(path.total-start-21)*u;
  const [x,y,a]=onRail(path,distance),contents=going&&forward?forward.cargo:[];
  return {id,key,from,to,x,y,a,distance,state,active:(!!forward||approaching)&&!paused,
    direction:paused||(!forward&&!approaching)?0:going?1:-1,loaded:!!contents.length,cargo:contents[0]||null,contents};
}

export function traffic(c,g,t,items,list=sites(g),aspect=1){
  const routes=links(g),people=g.people||'vale';
  last={carts:[],workers:[],routes:[]};
  let haul=null;
  if(g.realm40&&g.rates&&built(g,'dock')){
    if(!shifts.has(c))shifts.set(c,haulClock());
    const frame=shifts.get(c)(g,t);
    if(g.rates.ore||g.rates.shards||g.cargo?.ore||g.cargo?.shards||g.jobs.dock||frame.batch.length||frame.forward)
      last.haul=haul=frame;
  }else shifts.delete(c);
  const sig=[people,!!g.realm40,haul?g.plots.dock:'-',aspect,list.map(s=>s.key+s.stage).join(),routes.map(r=>r.from+'>'+r.to).join()].join(':');
  if(signature!==sig)network=townNetwork(townBounds(list,people,aspect));
  for(const r of routes)r.path=network(r.from,r.to);
  if(routes.length||haul){
    if(signature!==sig){
      siding=haul&&haulPath(network,g.plots.dock);
      terrain=trackBed(siding?[...routes,{path:siding}]:routes,people);
    }
    c.drawImage(terrain,0,246,960,250);
  }
  signature=sig;
  if(haul){
    const cart=haul.cart=mineTrip(siding,haul,g.plots.dock);
    items.push([cart.y,()=>wagon(c,siding,cart,haul.work)]);
  }
  const parked=new Set();
  for(const r of routes){
    const state=status(g,r);
    last.routes.push({key:r.key,id:r.id,state});
    if(state!=='running'){
      if(parked.has(r.key))continue;
      parked.add(r.key);
    }
    const cart=haul&&r.key==='dock'?onward(r,haul,state):trip(c,r,t,state);
    last.carts.push(cart);
    items.push([cart.y,()=>wagon(c,r.path,cart,t)]);
  }
  if(!g.realm40)walkers(c,g,t,routes,items);
  return haul;
}