import {tilt} from './routing.mjs';
import {built} from './plant.mjs';
import {full} from './depot.mjs';

// A short quarry siding on the dry east bank. Switch 15 leads across the
// surveyed bridge, 16 leads up the east street. Reuse the public line from
// the switch onwards, including all of its curves and relocated thresholds.
export function haulPath(network,plot){
  const east=plot===2||plot===6;
  const line=network(east?16:15,plot);
  const [x,y,a]=line.sample(0), sign=east?1:-1;
  const start=[744-22*sign,472/tilt], end=[x,y];
  const controls=[start,[start[0]+sign*75,start[1]],
    [x-42*Math.cos(a),y-42*Math.sin(a)],end];
  const arc=[start], lengths=[0];
  for(let i=1;i<=80;i++){
    const t=i/80,s=1-t, [p,q,r,h]=controls;
    const pt=[0,1].map(j=>p[j]*s**3+3*q[j]*s*s*t+3*r[j]*s*t*t+h[j]*t**3);
    lengths.push(lengths[i-1]+Math.hypot(pt[0]-arc[i-1][0],pt[1]-arc[i-1][1]));
    arc.push(pt);
  }
  const length=lengths.at(-1);
  function sample(d){
    if(d>=length)return line.sample(d-length);
    let i=1,j=arc.length-1;
    while(i<j){const m=(i+j)>>1;if(lengths[m]<d)i=m+1;else j=m;}
    const [x,y]=arc[i-1],dx=arc[i][0]-x,dy=arc[i][1]-y;
    const t=(Math.max(0,d)-lengths[i-1])/(lengths[i]-lengths[i-1]);
    return [x+t*dx,y+t*dy,Math.atan2(dy,dx)];
  }
  return {sample,total:length+line.total};
}
export const minerals=['Ore','Shards'];
const clamp=x=>Math.min(1,Math.max(0,x));
export const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const leave=3.55, arrive=6.55, empty=7.25, home=9.65;

// One presentation per observed reservation. `loads` is the factory's serial,
// not a timer: identical consecutive batches replace the game object on sync.
// A receipt may arrive mid-trip. Finish that trip, never synthesize missed
// batches, and never infer a delivery merely from a positive production rate.
export function haulClock(){
  let last,paused=false,seed,serial=-1,batch=[],elapsed=home,work=0,forward,bin,pickup;
  return (g,t)=>{
    const count=g.loads??0,job=g.jobs?.dock;
    const stop=!built(g,'dock')||!g.on.dock?'off':g.jam?'jam':full(g,'dock')?'full':null;
    const reset=seed!==g.seed||count<serial||t<last||(serial>=0&&count>serial+1)||!built(g,'dock');
    const dt=stop||paused||reset||last==null?0:t-last;
    last=t;paused=!!stop;seed=g.seed;
    if(reset){serial=-1;batch=[];elapsed=home;work=0;forward=null;bin=pickup=null;}
    // Remember the observed shelf contents, not a balance delta (the forge
    // may spend ore on this very tick). A vanished bin is a collection.
    if(bin&&!g.bins.dock)pickup=bin;
    bin=g.bins.dock&&minerals.filter(k=>g.bins.dock.out?.[k.toLowerCase()]>0);
    work+=dt;
    if(forward){forward.age+=dt;if(forward.age>=9.6)forward=null;}
    // Withdrawal without a receipt is not a shipment.
    if(serial===count&&batch.some(k=>!(job?.[k.toLowerCase()]>0))){batch=[];serial=-1;elapsed=home;}
    const was=elapsed;
    elapsed=Math.min(home,elapsed+dt);
    if(was<empty&&elapsed>=empty&&g.collectors.dock&&count>serial)pickup=batch.slice();
    if(!stop&&!forward&&pickup?.length&&(elapsed>=empty||count===serial)){
      forward={age:0,cargo:pickup};pickup=null;
    }
    if(!stop&&elapsed>=home&&job&&count!==serial){
      const available=minerals.filter(k=>job[k.toLowerCase()]>0);
      if(available.length){serial=count;batch=available;elapsed=0;}
    }
    const phase=elapsed<1.12?'strike':elapsed<2.86?'haul':elapsed<leave?'load':
      elapsed<arrive?'travel':elapsed<empty?'unload':elapsed<home?'return':'waiting';
    const unload=clamp((elapsed-arrive)/(empty-arrive));
    const cargo=batch.filter(k=>elapsed>=3.29+.17*minerals.indexOf(k)&&elapsed<empty);
    const progress=phase==='return'?1-(elapsed-empty)/(home-empty):clamp((elapsed-leave)/(arrive-leave));
    return {state:stop||(phase==='waiting'?'waiting':'running'),paused:!!stop,phase,elapsed,work,
      serial,batch:elapsed<home?batch:[],cargo,unload,progress,forward:forward&&{...forward}};
  };
}

// Feet travel in ground units. The last part of the transfer is the bucket
// tipping over the rim, not the miner walking through the wagon.
export function minerPose(frame,i,aspect){
  const kind=minerals[i], dir=i?-1:1, {elapsed,work,batch}=frame;
  const t=batch.includes(kind)?elapsed-.17*i:home;
  const out=smooth((t-1.42)/1.44), back=smooth((t-3.85)/1.65);
  const q=out-back, lift=smooth((t-1.12)/.35), tip=smooth((t-2.86)/.43);
  const carry=t>=1.12&&t<3.29;
  const swing=smooth((t-1.04)/.5)-smooth((t-3.34)/.54);
  const action=t<1.12||t>=5.5?'strike':carry?'haul':'walk';
  const movement=Math.max(0,4*q*(1-q));
  const slope=Math.atan2(13/.365,49*aspect);
  const angle=(i?0:Math.PI)-dir*(swing*(Math.PI+slope)+movement*slope*(1-swing));
  const h=37, stride=Math.hypot(49*aspect,13/.365)/(.64*h);
  return {id:'mine:'+kind,kind,u:744-dir*(69-49*q),v:493-13*q,
    angle,action,carry,lift,tip,movement,pivot:Math.sin(swing*Math.PI),
    phase:action==='strike'?work/1.12+i*.19:(out+back)*stride,
    h,tool:action==='strike'};
}
