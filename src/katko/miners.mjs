import * as T from 'three';
import {minerPose} from './haul43.mjs';
import {cargo} from './rail36wagon.mjs';
import {mesh,position,texture} from './quarry.mjs';
import {outcrop,occlusion,stone} from './town39Stone.mjs';
import {built} from './plant.mjs';
import {full} from './depot.mjs';
import {minerSheet,kinds,W,H} from './minerRig.mjs';
function sprite(parent,name,map,w,h){map.magFilter=T.LinearFilter;
 const m=mesh(parent,name,new T.PlaneGeometry(w,h).translate(0,h/2,0),new T.MeshStandardMaterial({map,alphaTest:.49,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.42,side:T.DoubleSide}));return m}
// Ajastin on pelkkä animaatio: se ei jaa saalista tai muuta tuotantokelloa.
function team(){
  return kinds.map(([key],i)=>({key,i,x:i?797:696,y:i?505:506,elapsed:i?2.45:.32,state:'off'}));
}
function pose(m,g,dt,empty){
  const {key,i,x,y}=m;
  if(empty||!built(g,'dock')||!g.rates[key]){m.state='off';return false}
  const working=g.on.dock&&!g.jam&&!full(g,'dock');
  if(working)m.elapsed=(m.elapsed+dt)%10;
  const t=m.elapsed,walk=t<2.6,carry=t>=7.4,dir=i?-1:1;
  const distance=walk?1-t/2.6:carry?(t-7.4)/2.6:0;
  const frame=walk?Math.floor(t*9)%8:carry?24+Math.floor(t*8)%8:8+Math.floor((t-2.6)*16/1.2)%16;
  m.u=x-dir*(39+distance*29);m.v=y-1-distance*(y-481);
  m.facing=dir*(carry?-1:1);
  m.col=frame%8;m.row=i*4+Math.floor(frame/8);
  m.state=working?(walk?'walk':carry?'haul':'strike'):'pause';
  return true;
}
const scale=.29;
export function mineCrew(scene,tile){
  const crew=team(),atlas=texture(minerSheet());
  atlas.repeat.set(1/8,1/8);
  for(const m of crew){
    const {x,y,i}=m;
    m.map=atlas.clone();
    m.rock=sprite(scene,'Mineraalisuoni',texture(outcrop(i)),74,36.5);
    m.worker=sprite(scene,'Louhija · '+m.key,m.map,W*scale,H*scale);
    m.rock.position.set(...position(x,y,tile(x,y)));
  }
  atlas.dispose();
  function tick(g,dt,empty){
    for(const m of crew){
      m.worker.visible=m.rock.visible=pose(m,g,dt,empty);
      if(!m.worker.visible)continue;
      const {worker,u,v}=m;
      worker.position.set(...position(u,v,tile(u,v)+.3));worker.scale.x=m.facing;
      m.map.offset.set(m.col/8,(7-m.row)/8);
    }
  }
  return {crew,tick};
}
// Panoramic town: share the clock and handoff point with the inbound wagon.
// The older yard and the 3D study still use their own survey and sprite rig.
function dockCrew(ctx,g,workers,haul){
  const tr=ctx.getTransform();
  for(const [i,[key]] of kinds.entries()){
    const m=minerPose(haul,i,tr.a/tr.d);
    if(!g.rates[key]&&!g.cargo?.[key]&&!haul.batch.includes(m.kind))continue;
    const dir=i?-1:1, x=744-102*dir, y=495;
    occlusion(ctx,x+3,y-4,42,8,.93);
    // A cold HUD can draw before the stone atlas has decoded. Never cache
    // a transparent first frame as the working face of the mine.
    stone(ctx,key,x-34,y-33.5,68,33.5);
    if(!g.rates[key]&&m.action==='strike'){
      m.action='pause';m.tool=false;
    }
    const h=Math.max(17,m.h*tr.d);
    workers.push({...m,x:m.u*tr.a+tr.e,y:m.v*tr.d+tr.f,h,
      paused:haul.paused,loadX:(haul.cart.x+(i?4:-4))*tr.a+tr.e,
      loadY:(haul.cart.y-19)*tr.d+tr.f,heap:m.carry?cargo(m.kind):null});
  }
}
export function canvasMiners(){
  const crew=team();
  let last;
  return (ctx,g,t,empty,project,workers,haul)=>{
    if(g.realm40&&workers)return haul&&dockCrew(ctx,g,workers,haul);
    const dt=Math.max(0,Math.min(.15,t-(last??t)));last=t;
    for(const m of crew){
      if(!pose(m,g,dt,empty))continue;
      const [x,y]=project(m.x,m.y),[u,v]=project(m.u,m.v);
      occlusion(ctx,x+3,y-4,46,9,.88);
      stone(ctx,m.key,x-37,y-36.5,74,36.5);
      if(workers){
        const tr=ctx.getTransform(),going=m.elapsed>7.4||m.elapsed<2.6;
        // Face the rock while mining, then turn the long way around at the loading bay.
        const ramp=(a,b)=>{const s=Math.max(0,Math.min(1,(m.elapsed-a)/(b-a)));return s*s*(3-2*s)};
        const facing=ramp(7.05,7.63)-ramp(9.42,10);
        const angle=(m.i?1-facing:facing)*Math.PI;
        workers.push({x:u*tr.a+tr.e,y:v*tr.d+tr.f,h:Math.max(17,30*tr.d),angle,action:m.state,
          phase:going?(m.elapsed*1.6)%1:((m.elapsed-2.6)/1.2)%1});
        continue;
      }
      occlusion(ctx,u,v-1,10,3,.78);
      ctx.save();ctx.translate(u,v);ctx.scale(m.facing*scale,scale);
      ctx.drawImage(minerSheet(),W*m.col,H*m.row,W,H,-W/2,-H,W,H);ctx.restore();
    }
  };
}