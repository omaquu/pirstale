import {biteTarget,biteTiming,clips,cue,diveProgress,fallTiming,sweepAngle,sweepTiming,timing} from './cinematic.js';
import {aimWaterSkull} from './waterAim.js';

const WING_YAW=.33-70*Math.PI/180;
const TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const bearing=v=>Math.atan2(v[0],v[2]);
const shortTurn=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
const normalize=a=>mul(a,1/(Math.hypot(...a)||1));
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function softMax(a,b,width) {
  const blend=Math.max(0,1-Math.abs(a-b)/width);
  return Math.max(a,b)+.25*width*blend*blend;
}
const UP=[0,1,0];
const moon=normalize([-.58,.66,.48]);
const lantern=[0,5.63,0];
const BODY_JOINTS=96;
const bodyJoint=t=>1+clamp(t,0,1)*BODY_JOINTS;
const HEAD_JOINT=BODY_JOINTS+2;
const JAW_JOINT=HEAD_JOINT+1;
const WING_START=JAW_JOINT+1;
const WING_SECTIONS=[0,.79,1.67];
const TOWER_START=WING_START+2*WING_SECTIONS.length;
const SHOULDER=.924;
const WING_AXIS=[Math.cos(WING_YAW),0,-Math.sin(WING_YAW)];
const WING_BACK=cross(WING_AXIS,UP);
const GLIDE_ROLL=29*Math.PI/180;
const MEMBRANE_PITCH=40*Math.PI/180;
const fractureHeight=angle=>3.13+.14*Math.sin(3*angle+.38)+.079*Math.sin(7*angle-.55);
const masonryIndex=([x,y,z])=>y<=1.09 ? 0 :
  TOWER_START+(y<fractureHeight(Math.atan2(z,x)) ? 0 : (y>=4.77 || x-.24*z>0 ? 1 : 2));
const shaftRadius=y=>clamp(1.055-(y-.62)*.080,.665,1.12)+
  .30*(cue(y,4.76,5.13)-cue(y,5.50,5.71));

function dragonPose(spine,bodyRadius,head,wings,jawHinge,jawAxis,lips,aim,raidLane) {
  const route=t=>{
    if (t<0) {
      const theta=2.68+11.93*t/(1-.55*t),radius=2.43-.65*t+3.1*t*t;
      return [Math.cos(theta)*radius,.39+4.85*t-.60*t*t,Math.sin(theta)*radius];
    }
    const p=spine(t),lift=t**1.19;
    const x=p[0]-.45*lift,y=p[1]+3.23*lift,z=p[2]+.81*lift;
    const radius=Math.hypot(x,z);
    const towerClearance=1.39+.40*(cue(y,4.62,5.08)-cue(y,5.61,6.17));
    const near=cue(t,.03,.19)*(1-cue(t,.82,.92));
    const contact=shaftRadius(y)+bodyRadius(t)*.84+.018;
    const scale=mix(Math.max(radius,towerClearance),contact,near)/Math.max(radius,.01);
    return [x*scale,y,z*scale];
  };
  function frame(path,t) {
    const p=path(t),tangent=normalize(sub(path(t+.001),path(t-.001)));
    const across=normalize(cross(tangent,UP));
    return {p,tangent,across,up:normalize(cross(across,tangent))};
  }
  const align=(v,from,to)=>add(add(mul(to.tangent,dot(from.tangent,v)),mul(to.across,dot(from.across,v))),
    mul(to.up,dot(from.up,v)));
  const rest=Array.from({length:BODY_JOINTS+1},(_,i)=>frame(spine,i/BODY_JOINTS));
  const shoulderRest=frame(spine,SHOULDER);
  const sweepHinge=.54;
  const sweepRestHead=route(1);
  const sweepRestAngle=Math.atan2(sweepRestHead[2],sweepRestHead[0])+2*TAU;
  const lastPlayer=raidLane.at(-1), previousPlayer=raidLane.at(-2);
  const exitDirection=normalize([lastPlayer[0]-previousPlayer[0],0,lastPlayer[2]-previousPlayer[2]]);
  const runout=(distance,drop)=>add(lastPlayer,add(mul(exitDirection,distance),[0,-drop,0]));
  const outbound=[
    [1,route(1)],[1.13,[-3.40,6.45,3.22]],[1.29,[-4.85,3.43,4.25]],
    [1.50,[-6.65,-1.40,5.55]],[1.75,[-7.65,-2.30,6.10]],
    [1.98,[-7.20,-1.60,raidLane[0][2]-.98]],[2.055,[-6.56,-.30,raidLane[0][2]-.48]],
    ...raidLane.map((point,index)=>[2.12+.60*index/(raidLane.length-1),point]),
    [2.79,runout(1.38,0)], [2.85,runout(2.42,.19)], [2.93,runout(3.12,3.55)],
    [3.04,[6.7,-2.6,4.2]],[3.29,[1.15,-1.81,3.15]],[3.38,route(0)]
  ];
  const slopes=outbound.map(([t],i)=>{
    if (i===0) return mul(sub(route(1),route(.996)),1/.004);
    if (i===outbound.length-1) return mul(sub(route(.004),route(0)),1/.004);
    const [a,p]=outbound[i-1],[b,q]=outbound[i+1];
    return mul(sub(q,p),1/(b-a));
  });
  function swimPath(t) {
    if (t<=1) return route(t);
    if (t>=3.38) return route(t-3.38);
    for (let i=1;i<outbound.length;i++) {
      const [b,q]=outbound[i];
      if (t>b) continue;
      const [a,p]=outbound[i-1], length=b-a, u=(t-a)/length;
      const u2=u*u,u3=u*u2;
      return add(lerp(p,q,3*u2-2*u3),mul(add(mul(slopes[i-1],u3-2*u2+u),mul(slopes[i],u3-u2)),length));
    }
    return route(0);
  }
  const rotate=(v,axis,angle)=>{
    const sn=Math.sin(angle),cs=Math.cos(angle);
    return add(add(mul(v,cs),mul(cross(axis,v),sn)),mul(axis,dot(axis,v)*(1-cs)));
  };
  const closedLip=sub(lerp(lips[0],lips[1],.53),head);
  function put(out,index,x,y,z,t) {
    out.set([...x,0,...y,0,...z,0,...t,1],index*16);
  }
  function transform(out,index,from,to,map) {
    put(out,index,map([1,0,0]),map(UP),map([0,0,1]),sub(to,map(from)));
  }
  function moveJaw(out,angle) {
    const sn=Math.sin(angle),cs=Math.cos(angle);
    const rotate=v=>add(add(mul(v,cs),mul(cross(jawAxis,v),sn)),mul(jawAxis,dot(jawAxis,v)*(1-cs)));
    const k=HEAD_JOINT*16;
    const headVector=([x,y,z])=>[0,1,2].map(i=>out[k+i]*x+out[k+4+i]*y+out[k+8+i]*z);
    const position=add(headVector(sub(jawHinge,rotate(jawHinge))),[out[k+12],out[k+13],out[k+14]]);
    put(out,JAW_JOINT,headVector(rotate([1,0,0])),headVector(rotate(UP)),headVector(rotate([0,0,1])),position);
  }
  const towerMotion=[
    {pivot:[0,1.12,0],axis:normalize([.28,0,1]),offset:[-1.42,0,-.17],torque:1.04,delay:.21,gravity:2.20},
    {pivot:[.23,3.10,0],axis:normalize([.22,0,-1]),offset:[1.49,0,.50],torque:1.17,delay:.06,gravity:2.62},
    {pivot:[-.24,3.17,.09],axis:normalize([1,0,.30]),offset:[-.57,0,1.68],torque:.94,delay:0,gravity:2.49}
  ];
  function moveTower(out,time,death) {
    for (let i=0;i<towerMotion.length;i++) {
      const {pivot,axis,offset,torque,delay,gravity}=towerMotion[i];
      let destination=pivot,angle=0;
      if (death) {
        const age=clamp(time-fallTiming.fracture-delay,0,4.0);
        const stress=cue(time,.91,1.77)*(1-cue(time,1.83,2.1));
        const split=cue(time,fallTiming.crack,fallTiming.fracture+.10);
        angle=stress*Math.sin(time*(36+i*3))*.031+torque*(.069*split+.59*age+.23*age*age);
        destination=add(pivot,add(mul(offset,age+.074*split),[0,.13*age-gravity*age*age,0]));
      }
      transform(out,TOWER_START+i,pivot,destination,v=>rotate(v,axis,angle));
    }
  }
  return (time,out,heldFold=0,effects,clip='intro',target,effectsOnly=false)=>{
    const intro=clip==='intro',attack=clip==='attack',dive=clip==='dive',death=clip==='death';
    const bite=clip==='bite',sweeping=clip==='sweep';
    const bitePoint=target??[biteTarget.x,biteTarget.height,biteTarget.z];
    const biteYaw=bearing(bitePoint)-bearing(aim);
    const bitePitch=target ? -.76 : -1.13;
    const biteHead=sub(bitePoint,rotate(rotate(closedLip,jawAxis,-bitePitch),UP,biteYaw));
    const biteRadius=Math.hypot(biteHead[0],biteHead[2]);
    const biteAngle=Math.atan2(biteHead[2],biteHead[0]);
    const biteDrop=route(1)[1]+.49-biteHead[1];
    const swing=sweeping ? sweepAngle(time) : 0;
    const lean=sweeping ? cue(time,sweepTiming.lean,sweepTiming.start)*(1-cue(time,sweepTiming.return,sweepTiming.settle)) : 0;
    const lanePoint=(swing/Math.PI+.5)*(raidLane.length-1);
    const laneIndex=Math.min(raidLane.length-2,Math.floor(lanePoint));
    const lane=lerp(raidLane[laneIndex],raidLane[laneIndex+1],lanePoint-laneIndex);
    const sweepHead=[lane[0],1.11,lane[2]];
    // Unwind one turn in cylindrical coordinates. Interpolating world positions would cut through the tower.
    const strikeAngle=Math.atan2(sweepHead[2],sweepHead[0])+TAU;
    const unwind=(strikeAngle-sweepRestAngle)*lean;
    const drop=(sweepRestHead[1]-sweepHead[1])*lean;
    const reach=(Math.hypot(sweepHead[0],sweepHead[2])-Math.hypot(sweepRestHead[0],sweepRestHead[2]))*lean;

    const lead=intro ? time<timing.climbStart ? mix(-.30,0,cue(time,0,timing.climbStart)) :
      cue(time,timing.climbStart,timing.climbEnd) : dive ? diveProgress(time) : 1;
    const lunge=attack ? -.33*cue(time,.13,.69)*(1-cue(time,.71,1.06))+
      1.24*cue(time,.73,1.22)*(1-cue(time,1.75,2.48)) : 0;
    const aimWeight=attack&&target ? cue(time,.20,.94)*(1-cue(time,1.77,2.65)) : 0;
    const neckTurn=aimWeight ? clamp(shortTurn(bearing(target)-bearing(sweepRestHead)),-.8,.8)*aimWeight : 0;
    const strike=normalize([aim[0],0,aim[2]]);
    const squeeze=death ? cue(time,.28,1.73)*(1-cue(time,2.00,2.94)) : 0;
    const falling=death ? cue(time,fallTiming.fall,fallTiming.lost) : 0;
    const gather=bite ? cue(time,.09,biteTiming.coil)*(1-cue(time,biteTiming.release,2.78)) : 0;
    const snap=bite ? cue(time,biteTiming.coil,biteTiming.contact)*(1-cue(time,biteTiming.release,2.77)) : 0;
    const activePath=t=>{
      let p=dive ? swimPath(t) : route(t);
      if (sweeping&&t>sweepHinge) {
        const follow=cue(t,sweepHinge,1);
        const trailing=sweepAngle(time-(1-follow)*.34);
        const angle=Math.atan2(p[2],p[0])+(unwind+(swing-trailing)*lean)*follow;
        const level=(sweepRestHead[1]-p[1])*lean*cue(t,.85,.995);
        const height=p[1]-drop*follow+level;
        const radius=Math.hypot(p[0],p[2])+follow*(reach-.82*Math.sin(Math.PI*lean));
        p=[Math.cos(angle)*radius,height,Math.sin(angle)*radius];
      }
      const neck=bite ? cue(t,.66,1) : 0;
      const atTower=t>=0&&t<.89 || dive&&t>=3.38&&t<4.27;
      if(atTower) {
        const local=dive&&t>=3.38 ? t-3.38 : t;
        const r=Math.hypot(p[0],p[2]);
        const wrap=cue(local,.05,.22)*(1-cue(local,.79,.89));
        const thickness=bodyRadius(clamp(t-lead+1,0,1));
        const floor=shaftRadius(p[1])+.81*thickness;
        const grip=squeeze*(.21+.047*Math.sin(time*16))*wrap;
        const radius=Math.max(r,floor*wrap)-grip;
        if(r>.01) { p[0]*=radius/r;p[2]*=radius/r; }
      }
      if (death) {
        const down=falling**(.83+.25*clamp(t,0,1));
        p[0]-=down*(.33+.73*t);
        p[2]+=down*(.78+1.25*t);
        p[1]=mix(p[1],-1.53-.81*t,down);
      }
      if (neck>0) {
        const q=clamp((t-.66)/.34,0,1);
        const arc=Math.sin(q*Math.PI);
        const angle=Math.atan2(p[2],p[0]);
        const turn=angle+snap*neck*shortTurn(biteAngle-angle);
        const tucked=mix(Math.hypot(p[0],p[2]),1.26+.54*arc,gather*neck);
        const radius=mix(tucked,biteRadius+1.04*arc,snap*neck);
        p[0]=radius*Math.cos(turn);
        p[2]=radius*Math.sin(turn);
        p[1]+=.49*gather*neck-biteDrop*snap*q**1.63;
      }
      if (neckTurn && t>.66) p=rotate(p,UP,neckTurn*cue(t,.66,.98));
      const above=cue(p[1],-.45,.85)*(1-snap*neck),phase=t*12-time*2.18;
      p=add(add(p,[.050*above*Math.sin(phase),.054*above*Math.sin(phase+.73),.051*above*Math.cos(phase)]),
        mul(strike,lunge*cue(t,.67,1)));
      if (sweeping) {
        const thickness=bodyRadius(clamp(t,0,1))*1.12+.09;
        const lower=p[1]-thickness;
        const rocks=3.24-1.52*cue(lower,.53,.78)-.55*cue(lower,.88,1.43);
        const masonry=shaftRadius(p[1])+.24;
        const r=Math.hypot(p[0],p[2]);
        const finClearance=.26*cue(t,sweepHinge,.65)*(1-cue(t,.83,.98))*Math.sin(Math.PI*lean);
        const scale=(softMax(r,Math.max(rocks,masonry)+thickness,.20)+finClearance)/Math.max(.01,r);
        p[0]*=scale;
        p[2]*=scale;
      }
      return p;
    };
    if (!out) { effects.head=activePath(lead); return; }
    if (!effectsOnly) {
      moveTower(out,time,death);
      for (let i=0;i<=BODY_JOINTS;i++) {
        const source=rest[i],next=frame(activePath,i/BODY_JOINTS+lead-1);
        transform(out,i+1,source.p,next.p,v=>align(v,source,next));
      }
    }
    const routeHead=frame(activePath,lead);
    const restYaw=bearing(routeHead.tangent)-bearing(rest.at(-1).tangent)+.096*Math.sin(time*1.51);
    const yaw=restYaw+(gather*.78+snap*.22)*shortTurn(biteYaw-restYaw);
    const raised=intro ? cue(time,8.05,9.17)*(1-cue(time,9.87,10.66)) : 0;
    const swimPitch=dive ? clamp(Math.asin(routeHead.tangent[1])*.81,-.83,.80)*
      cue(time,.17,1.05)*(1-cue(time,12.15,13.85)) : 0;
    const restPitch=.09+(intro?.13*(1-cue(time,1.3,3.1))+1.01*raised:swimPitch)-lunge*.018-
      (death?.61*cue(time,1.85,3.5):0)+
      .037*Math.sin(time*2.1);
    const pitch=mix(restPitch+.33*gather,bitePitch,snap);
    const looseSkull=v=>rotate(rotate(v,jawAxis,-pitch),UP,yaw);
    const lock=sweeping ? cue(time,0,.92)*(1-cue(time,6.42,sweepTiming.settle)) : 0;
    let skull=aimWaterSkull(looseSkull,aim,routeHead.p,closedLip,target,aimWeight);
    if (lock) {
      // Orthonormalise the transitional bases so the skull cannot shrink during the blend.
      // Attach the snout to the last full neck segment, using the authored muzzle axis.
      // An infinitesimal tangent at the end of the eased arc whips around while the neck is turning.
      const lastNeck=normalize(sub(routeHead.p,activePath(lead-1/32)));
      const sourceSide=normalize(cross(aim,UP)), distalSide=normalize(cross(lastNeck,UP));
      const sourceFrame={tangent:aim,across:sourceSide,up:cross(sourceSide,aim)};
      const distalFrame={tangent:lastNeck,across:distalSide,up:cross(distalSide,lastNeck)};
      const rigid=v=>align(v,sourceFrame,distalFrame);
      const x=normalize(lerp(looseSkull([1,0,0]),rigid([1,0,0]),lock));
      const z=normalize(cross(x,lerp(looseSkull(UP),rigid(UP),lock)));
      const y=cross(z,x);
      skull=v=>add(add(mul(x,v[0]),mul(y,v[1])),mul(z,v[2]));
    }
    transform(out,HEAD_JOINT,head,routeHead.p,skull);
    const call=intro ? cue(time,8.29,8.94)*(1-cue(time,9.86,10.30)) :
      attack ? cue(time,.76,1.08)*(1-cue(time,1.67,2.11)) :
      death ? .75*cue(time,1.1,1.82)*(1-cue(time,2.40,3.28)) :
      bite ? 1.54*cue(time,.31,.83)*(1-cue(time,1.02,biteTiming.contact-.015)) : 0;
    const idle=Math.max(0,time-(intro?timing.settle:clips[clip].duration-1));
    const breathe=.144*(.5-.5*Math.cos(idle*TAU/2.48))**1.25;
    const gape=sweeping ? .018 : (intro?.071*Math.sin(Math.PI*lead)**2:.019)+.37*call+breathe*.86;
    moveJaw(out,gape);
    if (effects) {
      effects.head=routeHead.p;
      const sample=(index,[x,y,z])=>[0,1,2].map(i=>{
        const k=index*16+i;
        return x*out[k]+y*out[k+4]+z*out[k+8]+out[k+12];
      });
      const lowerAim=[out[JAW_JOINT*16]*aim[0]+out[JAW_JOINT*16+4]*aim[1]+out[JAW_JOINT*16+8]*aim[2],
        out[JAW_JOINT*16+1]*aim[0]+out[JAW_JOINT*16+5]*aim[1]+out[JAW_JOINT*16+9]*aim[2],
        out[JAW_JOINT*16+2]*aim[0]+out[JAW_JOINT*16+6]*aim[1]+out[JAW_JOINT*16+10]*aim[2]];
      effects.mouth=lerp(sample(HEAD_JOINT,lips[0]),sample(JAW_JOINT,lips[1]),.53);
      if (sweeping) effects.sweepTip=lerp(routeHead.p,effects.mouth,.68);
      effects.jet=attack&&target ? normalize(sub(target,effects.mouth)) : normalize(lerp(skull(aim),lowerAim,.51));
    }
    if (effectsOnly) return;
    const shoulder=frame(activePath,SHOULDER+lead-1);
    const alongYaw=bearing(shoulder.tangent)-bearing(shoulderRest.tangent);
    const side=mul(shoulder.across,Math.sign(dot(shoulderRest.across,WING_AXIS)));
    const collarYaw=bearing(shoulder.p)-bearing(WING_BACK);
    const flight=intro ? cue(time,7.44,8.22) : dive ? 1-cue(time,.60,2.20)+cue(time,11.50,13.70) :
      death ? 1-cue(time,.62,2.20) : sweeping ? 1-.92*cue(time,.38,1.78)*(1-cue(time,5.35,7.45)) : 1-.13*snap;
    const beat=(time-timing.jet)*TAU/3.62;
    const open=(.94+.06*Math.cos(beat))*(1-heldFold)*flight*(1-.78*lean);
    const turn=alongYaw+(attack?.23:.12)-collarYaw;
    const shoulderYaw=collarYaw+shortTurn(turn)*flight*cue(open,.02,.72);
    const turnWing=v=>rotate(v,UP,shoulderYaw);
    const sweep=mul(WING_BACK,mix(.39,1,open));
    const up=add(mul(UP,mix(.33,1,open)),mul(WING_BACK,-.20*(1-open)));
    for (const {root,firstJoint,span} of wings) {
      const bank=v=>rotate(v,cross(UP,span),GLIDE_ROLL*open**.72);
      const tilt=v=>turnWing(rotate(bank(v),WING_AXIS,MEMBRANE_PITCH*flight*cue(open,0,.58)));
      const sign=Math.sign(dot(span,WING_AXIS));
      let end=add(shoulder.p,add(mul(side,sign*.282),mul(shoulder.up,.088)));
      for (let i=0;i<WING_SECTIONS.length;i++) {
        const start=WING_SECTIONS[i];
        const across=mix([.52,.23,-.33][i],1,open);
        const stroke=Math.sin(beat-i*.16);
        const down=mix([-.18,-.42,-.25][i],.085*stroke,open);
        const back=mix([.30,.47,.35][i],.032*stroke,open);
        const along=add(add(mul(span,across),mul(UP,down)),mul(WING_BACK,back));
        const from=add(root,mul(span,start));
        const map=v=>tilt(add(add(mul(along,dot(span,v)),mul(up,v[1])),mul(sweep,dot(WING_BACK,v))));
        put(out,firstJoint+i,map([1,0,0]),map(UP),map([0,0,1]),sub(end,map(from)));
        if (i+1<WING_SECTIONS.length) end=add(end,mul(tilt(along),WING_SECTIONS[i+1]-start));
      }
    }
  };
}

export function buildScene(raidLane) {
  let seed=8263491;
  const rng=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const jitter=()=>rng()-.5;
  const points=[],modes=[],skin=[],normals=[],shapes=[];
  let joint=0,wingSkin=null,towerSkin=false;
  function splat(p,s,color,a=.96,normal=null,mode=0,variance=.095,faceted=false) {
    const moonlight=normal ? .60+.40*Math.max(0,dot(normal,moon))+.10*Math.max(0,normal[1]) : 1;
    const light=normal ? sub(lantern,p) : UP;
    const gold=normal ? .23*Math.max(0,dot(normal,normalize(light)))*Math.exp(-dot(light,light)/3.2) : 0;
    const gain=moonlight*(1+jitter()*variance);
    points.push(...p,...s,
      clamp((color>>16)/255*gain+gold,0,1),
      clamp(((color>>8)&255)/255*gain+gold*.70,0,1),
      clamp((color&255)/255*gain+gold*.24,0,1),a);
    modes.push(mode);
    shapes.push(faceted || towerSkin || (mode===0 && joint===0 && a>.7) || mode===10 ? 1 : 0);
    normals.push(...(normal??[0,0,0]));
    skin.push(towerSkin ? masonryIndex(p) : wingSkin ? wingSkin(p) : joint);
  }
  function line(a,b,r,color,alpha=.96) {
    const count=Math.max(1,Math.ceil(Math.hypot(...sub(b,a))/(r*1.07)));
    for (let i=0;i<=count;i++) splat(lerp(a,b,i/count),[r,r,r],color,alpha,null,0,.13);
  }
  function triangle(a,b,c,detail,color,normal,alpha=.95) {
    const columns=Math.max(1,Math.ceil(Math.hypot(...sub(b,a))/detail));
    const rows=Math.max(1,Math.ceil(Math.hypot(...sub(c,a))/detail));
    const s=detail*.55;
    for (let i=0;i<rows;i++) for (let j=0;j<columns;j++) {
      const u=(j+.33+jitter()*.44)/columns,v=(i+.33+jitter()*.44)/rows;
      if (u+v>=1) continue;
      const p=add(a,add(mul(sub(b,a),u),mul(sub(c,a),v)));
      splat(p,[s,s,s],typeof color==='function'?color(u,v):color,alpha,normal);
    }
  }
  function ellipsoid(p,radii,basis,color,detail=.041,alpha=.98) {
    const rows=Math.max(6,Math.ceil(Math.PI*Math.max(...radii)/detail));
    for (let j=0;j<rows;j++) {
      const v=Math.PI*(j+.5)/rows,ring=Math.sin(v);
      const cols=Math.max(5,Math.ceil(TAU*ring*Math.max(radii[0],radii[2])/detail));
      for (let i=0;i<cols;i++) {
        const u=TAU*(i+.5*(j%2))/cols;
        const n=[Math.cos(u)*ring,Math.cos(v),Math.sin(u)*ring];
        const offset=n.reduce((sum,value,k)=>add(sum,mul(basis[k],value*radii[k])),[0,0,0]);
        const normal=normalize(n.reduce((sum,value,k)=>add(sum,mul(basis[k],value/radii[k])),[0,0,0]));
        const shade=typeof color==='function'?color(n,i,j):color;
        splat(add(p,offset),[detail*.56,detail*.56,detail*.56],shade,alpha,normal);
      }
    }
  }
  function band(y,radius,tint,thickness=.026) {
    const count=Math.ceil(TAU*radius/(thickness*.92));
    for (let i=0;i<count;i++) {
      const angle=i*TAU/count;
      splat([Math.cos(angle)*radius,y,Math.sin(angle)*radius],
        [thickness,thickness,thickness],tint,.97,[Math.cos(angle),.1,Math.sin(angle)]);
    }
  }
  const axes=[[1,0,0],UP,[0,0,1]];

  // Layered basalt and waterline.
  const rock=[0x243b52,0x293d53,0x3c5163,0x394857,0x4b5a65,0x586579,0x35434c];
  for (let row=0;row<36;row++) {
    const t=row/35;
    const r=mix(2.42,.97,Math.pow(t,.63));
    const count=Math.ceil(TAU*r/.055);
    for (let i=0;i<count;i++) {
      const angle=TAU*(i+.47*(row%2))/count;
      const ridge=1+.09*Math.sin(angle*5.0+.3)+.09*Math.cos(angle*8.0+t*.3);
      const ledge=.09*Math.sin(t*23+angle)+.053*Math.cos(t*42+angle*5.8);
      const radius=r*ridge+ledge+jitter()*.060;
      const p=[Math.cos(angle)*radius,-.15+1.30*t+jitter()*.06,Math.sin(angle)*radius];
      const color=rock[clamp(Math.floor(3.2+Math.cos(angle*9.1+t*38)*1.6+jitter()*4),0,6)];
      splat(p,[.052,.035,.048],color,.976,[Math.cos(angle)*.8,.46,Math.sin(angle)*.8]);
    }
  }
  for (let i=0;i<34;i++) {
    const theta=i*2.3999,r=1.84+rng()*.91,y=.02+rng()*.18;
    const width=.16+rng()*.36;
    ellipsoid([Math.cos(theta)*r,y,Math.sin(theta)*r],[width,.15+rng()*.29,width*.72],
      axes,rock[i%rock.length],.076);
  }

  // The tapered masonry lighthouse. Each stone has a raised face and recessed seams.
  towerSkin=true;
  const stone=[0x344256,0x435369,0x48566a,0x556176,0x57616f,0x646e75,0x667380];
  for (let course=0;course<25;course++) {
    const low=.62+course*.181;
    const n=course<10?18:16;
    for (let i=0;i<n;i++) {
      const slot=(i+.5*(course%2))*TAU/n;
      const tone=stone[Math.floor(rng()*stone.length)];
      const bulge=.017+rng()*.041;
      for (let j=0;j<5;j++) for (let k=0;k<8;k++) {
        const angle=slot+((k+.48+jitter()*.33)/8)*TAU/n;
        const y=low+.008+(j+.50+jitter()*.45)*.033;
        const r=mix(1.02,.66,(y-.62)/4.52)+bulge;
        const seam=j===0||k===0;
        splat([Math.cos(angle)*r,y,Math.sin(angle)*r],
          [.033,.020,.033],seam?0x2d3e51:tone,.975,[Math.cos(angle),.19,Math.sin(angle)]);
      }
    }
  }
  for (const [y,r,c] of [[.72,1.05,0x778686],[.83,1.01,0x617678],[1.08,1.0,0x637681],[4.77,.76,0x6a7c7b],[4.93,.79,0x748185],[5.08,.94,0x617675],[5.22,1.03,0x645f55]]) {
    band(y,r,c,.048);
  }
  for (const [a,y] of [[.95,2.77],[1.42,4.35],[3.1,3.83],[5.65,2.30]]) {
    const out=[Math.cos(a),0,Math.sin(a)], tangent=[-out[2],0,out[0]];
    const r=mix(1.02,.66,(y-.62)/4.52)+.065;
    const base=add(mul(out,r),[0,y,0]);
    for (let j=0;j<14;j++) for (let i=-3;i<=3;i++) {
      const p=add(base,add(mul(tangent,.032*i),[0,.031*(j-7),0]));
      const edge=Math.abs(i)===3 || j===0 || j===13;
      splat(p,[.025,.022,.025],edge?0xa9a493:j>8?0x765844:0x326074,.98,null);
    }
    line(add(base,[-.09,-.22,.06]),add(base,[.09,-.22,.06]),.026,0x7d8c87);
  }
  for (let ring=0;ring<19;ring++) band(5.15,.095+ring*.049,ring%3===0?0x8c8170:0x515350,.034);
  for (const y of [5.20,5.39,5.51]) band(y,1.02,y===5.51?0x817568:0x695e59,.023);
  for (let i=0;i<24;i++) {
    const a=TAU*i/24,p=[Math.cos(a)*1.02,5.17,Math.sin(a)*1.02];
    line(p,add(p,[0,.36,0]),.018,i%3?0x685d55:0xb1a188);
  }

  // Brass window frames, a Fresnel lens and a sea-green copper roof.
  const panes=8, panePalette=[0xffd480,0xffe6a2,0xffefb8,0xfff1c7,0xf5c681];
  for (let face=0;face<panes;face++) {
    const a=TAU*face/panes,b=TAU*(face+1)/panes;
    const left=[.62*Math.cos(a),5.31,.62*Math.sin(a)];
    const right=[.62*Math.cos(b),5.31,.62*Math.sin(b)];
    line(left,add(left,[0,.72,0]),.034,0x8e744d);
    line(add(left,[0,.02,0]),add(right,[0,.02,0]),.031,0xbe9b5b);
    line(add(left,[0,.73,0]),add(right,[0,.73,0]),.029,0xd1a870);
    for (let row=1;row<=23;row++) for (let col=1;col<=14;col++) {
      const fx=(col+.5)/16,fy=row/24;
      const p=add(lerp(left,right,fx),[0,fy*.724,0]);
      const brightness=Math.sin(fx*Math.PI)*Math.sin(fy*Math.PI);
      const color=panePalette[clamp(Math.floor(brightness*4.4+face%3-1),0,4)];
      splat(p,[.027,.023,.027],0x293a3e,.94,null,0,.065);
      splat([p[0]*1.035,p[1],p[2]*1.035],[.027,.023,.027],color,.78,null,15,.065);
    }
  }
  for (let row=0;row<24;row++) {
    const t=row/23,r=mix(.75,.032,t**.76);
    const n=Math.max(8,Math.ceil(TAU*r/.033));
    for (let i=0;i<n;i++) {
      const angle=TAU*i/n;
      const rib=Math.abs(Math.sin(angle*4))<.13;
      const face=Math.floor((angle+.01)*8/TAU)%4;
      splat([Math.cos(angle)*r,6.06+t*.64,Math.sin(angle)*r],[.029,.026,.029],
        rib?0x628688:[0x3a6a72,0x315a68,0x2d5365,0x426876][face],.98,[Math.cos(angle)*.7,.58,Math.sin(angle)*.7],14,.065,true);
    }
  }
  // The copper soffit closes the cap behind the windows. The roof and soffit use opaque splat cores.
  for (let row=0;row<=21;row++) {
    const r=row*.035;
    const steps=Math.max(1,Math.ceil(TAU*r/.033));
    for (let i=0;i<steps;i++) {
      const angle=TAU*(i+.5*(row%2))/steps;
      splat([r*Math.cos(angle),6.046,r*Math.sin(angle)],[.028,.013,.028],
        row%4===0 ? 0x3f5159 : 0x344951,1,[0,-1,0],14,.055,true);
    }
  }
  band(6.063,.755,0x566a70,.039);
  line([0,6.63,0],[0,6.91,0],.024,0x74928b);
  splat([0,6.79,0],[.052,.06,.053],0x8fa39a);
  towerSkin=false;

  // Broken stone faces, revealed when the masonry separates.
  for (let ring=0;ring<=19;ring++) {
    const r=ring*.045;
    const count=Math.max(1,Math.ceil(TAU*r/.039));
    for (let i=0;i<count;i++) {
      const a=i*TAU/count,p=[r*Math.cos(a),fractureHeight(a),r*Math.sin(a)];
      const rip=.047*Math.sin(a*16+ring*.45)+jitter()*.039;
      const tone=rock[(ring+i)%rock.length];
      joint=TOWER_START;
      splat([p[0],p[1]-.036+rip,p[2]],[.036,.025,.036],tone,.92,UP,9);
      joint=TOWER_START+(p[0]-.24*p[2]>0?1:2);
      splat([p[0],p[1]+.037+rip,p[2]],[.036,.025,.036],tone,.91,[0,-1,0],9);
    }
  }
  joint=0;
  for (let ring=0;ring<=24;ring++) {
    const radius=ring*.042;
    const count=Math.max(1,Math.ceil(radius*TAU/.039));
    for (let i=0;i<count;i++) {
      const a=i*TAU/count;
      const p=[Math.cos(a)*radius,1.094+.055*Math.sin(a*8+radius*7)+jitter()*.039,Math.sin(a)*radius];
      splat(p,[.035,.030,.035],stone[(i+ring)%stone.length],.97,UP,9);
    }
  }
  for (let i=0;i<402;i++) {
    const a=TAU*i/402,y=fractureHeight(a);
    const r=mix(1.02,.66,(y-.62)/4.52)+.052;
    splat([Math.cos(a)*r,y+jitter()*.037,Math.sin(a)*r],[.019,.025,.019],0x191927,.93,null,13);
  }
  for (let i=0;i<2050;i++) {
    const a=rng()*TAU,r=.19+.81*rng();
    const size=.023+rng()**2*.077;
    splat([Math.cos(a)*r,rng()*.49,Math.sin(a)*r],
      [size,size*(.58+rng()*.57),size],rock[i%rock.length],.76+rng()*.20,null,11);
  }

  // Gilded treasure chest on the surviving foundation.
  const wood=[0x4e2f2c,0x62382b,0x78492d,0x885738,0x9a6541];
  const brass=[0x927039,0xb38a47,0xd1a65a,0xecc477,0xf6d994];
  const chest=(p,s,tint,normal)=>splat(p.map((v,i)=>v+(i===2?.18:0)),s,tint,.98,normal,10);
  const strip=x=>Math.abs(Math.abs(x)-.492)<.057;
  for (let col=0;col<=66;col++) {
    const x=(col/66-.5)*1.31;
    for (const sign of [-1,1]) {
      for (let row=0;row<=21;row++) {
        const y=1.135+.374*row/21,z=.374*sign;
        const band=row%7===0;
        const tone=strip(x) ? brass[clamp(Math.round(1.65+jitter()*2+(row%7===0?1:0)),0,4)] :
          wood[band?0:clamp(Math.round(2.4+Math.sin(col*.54+row*.88)+jitter()*1.7),0,4)];
        chest([x,y,z],[.014,.015,.013],tone,[0,0,sign]);
      }
    }
    for (let k=0;k<=54;k++) {
      const a=k*Math.PI/54;
      const p=[x,1.505+.282*Math.sin(a),.378*Math.cos(a)];
      const band=strip(x)||k<2||k>52||col<2||col>64;
      const tone=band ? brass[clamp(Math.round(2+jitter()*2.2+Math.sin(a)),0,4)] :
        wood[k%12===0?0:clamp(Math.round(2.45+Math.cos(k*.73+col*.61)+jitter()),0,4)];
      chest(p,[.014,.014,.014],tone,[0,Math.sin(a),Math.cos(a)]);
    }
  }
  for (const sign of [-1,1]) {
    for (let row=0;row<=33;row++) for (let col=0;col<=40;col++) {
      const y=1.132+row*.020,z=(col/40-.5)*.753;
      const arched=1.506+.282*Math.sqrt(Math.max(0,1-(z/.38)**2));
      if (y>arched) continue;
      const trim=y>arched-.037||col<2||col>38||row<2||row===18;
      chest([sign*.658,y,z],[.015,.014,.014],
        trim?brass[(row+col)%5]:wood[(Math.floor(row*.24)+(col%3))%5],[sign,0,0]);
    }
  }
  for (let ix=-11;ix<=11;ix++) for (let iy=-12;iy<=12;iy++) {
    const x=ix*.012,y=iy*.010+1.488;
    if (Math.abs(ix)+Math.abs(iy)*.50>15) continue;
    const keyhole=x*x+(y-1.511)**2<.024**2||Math.abs(x)<.012&&y<1.516&&y>1.449;
    chest([x,y,.392],[.013,.011,.014],keyhole?0x342535:brass[(ix+iy+25)%5],[0,.1,1]);
  }
  for (let i=0;i<195;i++) {
    const a=rng()*TAU,r=.37+rng()*.53;
    const p=[Math.cos(a)*r,1.2+rng()*.77,.18+Math.sin(a)*r];
    const size=.012+.024*rng()**2;
    splat(p,[size,size*1.3,size],brass[3+i%2],.70,null,12);
  }

  // Coiling sea dragon. Rings are sampled along a helical spine.
  function spine(t) {
    const theta=2.68+t*11.93;
    const radius=1.47+.96*Math.max(0,1-t)**1.76+.11*Math.sin(t*TAU*1.5);
    const y=.39+3.66*t+.10*Math.sin(t*TAU*1.9) + .16*t**8;
    const stretch=clamp((t-.927)/.073,0,1);
    const shoulder=clamp((t-.69)/.233,0,1);
    const advance=shoulder*shoulder*(3-2*shoulder);
    return [Math.cos(theta)*radius-.46*advance,y,Math.sin(theta)*radius+1.20*advance+.35*stretch*stretch*(3-2*stretch)];
  }
  function frame(t) {
    const p=spine(t),tangent=normalize(sub(spine(t+.0001),spine(t-.0001)));
    const side=normalize(cross(tangent,UP));
    return {p,tangent,side,up:normalize(cross(side,tangent))};
  }
  function bodyRadius(t) {
    return .039 + .377*Math.sin(Math.min(1,t*1.72)*Math.PI*.52)**.75 - .155*t**5;
  }
  const scales=[0x234859,0x2d5a70,0x336d88,0x40849e,0x5698ae,0x70b0c1,0x8bc4ce];
  const belly=[0x39616d,0x547884,0x6a949b,0x85aeb0,0xa9cbca];
  const rows=710;
  for (let row=0;row<rows;row++) {
    const t=(row+.5)/rows;
    const {p,side,up}=frame(t);
    joint=bodyJoint(t);
    const radius=bodyRadius(t);
    const ringCount=Math.max(11,Math.ceil(TAU*radius/.033));
    for (let i=0;i<ringCount;i++) {
      const a=TAU*(i+.5*(row%2)+jitter()*.27)/ringCount;
      const v=Math.cos(a),w=Math.sin(a);
      const normal=normalize(add(mul(side,v),mul(up,w)));
      const scute=row*.172+v*.12;
      const band=Math.floor(scute),along=scute-band;
      const stripe=a*14/TAU+.5*(band%2);
      const across=Math.abs(stripe-Math.floor(stripe)-.5);
      const edge=along+.8*across**1.18;
      const ridge=clamp(1-4*Math.abs(edge-.79),0,1);
      const seam=edge>.93 || across>.47;
      const plate=w<-.47;
      const relief=plate ? .024*Math.sin(along*Math.PI) : seam ? -.045 : .039*ridge+.011;
      const r=radius*(1+relief+jitter()*.026);
      const offset=add(mul(side,v*r),mul(up,w*r*.90));
      const mottle=.67*Math.sin(band*1.94+Math.floor(stripe)*2.12)+.42*Math.sin(a*7-t*18);
      const tint=plate ? belly[clamp(Math.floor(1.7+2.55*Math.sin(along*Math.PI)+w*.75+jitter()),0,4)] :
        scales[clamp(Math.floor((seam?1.05:2.08+ridge*2.7)+mottle+jitter()*1.23),0,6)];
      const d=Math.min(.024,Math.max(.013,r*.12));
      splat(add(p,offset),[d,d,d],tint,.979,normal,0,.095,!seam && ridge>.44);
      if (ridge>.68 && !seam && w>-.28 && rng()>.70) {
        splat(add(p,mul(offset,1.027)),[d*.61,d*.53,d*.76],0x8bc4ce,.84,normal);
      }
    }
  }
  // One connected dorsal sail with a scalloped edge and raised fin rays.
  for (let i=0;i<604;i++) {
    const t=.045+.935*i/603;
    joint=bodyJoint(t);
    const {p,tangent,up,side}=frame(t);
    const radius=bodyRadius(t);
    const broad=Math.sin(Math.PI*(t-.045)/.935)**.58;
    const phase=t*TAU*23.5;
    const lobe=.42+.58*(.5+.5*Math.cos(t*TAU*4.3+.6))**1.3;
    const h=.031+broad*(.23+.40*lobe+.062*Math.cos(phase));
    const foot=add(p,mul(up,radius*.81));
    const tip=add(foot,add(mul(up,h),add(mul(tangent,-h*.19),mul(side,.059+broad*.053))));
    const n=Math.max(2,Math.ceil(h/.025));
    const tint=[0x644744,0x855047,0xa35f4f,0xbe7657,0xd18c63,0xe0aa72];
    for (let j=0;j<=n;j++) {
      const v=j/n;
      const ray=(.5+.5*Math.cos(phase-v*1.1))**6;
      const color=v>=.97 ? tint[5] : tint[clamp(Math.floor(.56+v*3.4+ray*1.5+jitter()*.65),0,4)];
      const p=add(lerp(foot,tip,v),mul(side,.018*Math.sin(v*Math.PI)+.027*v*ray));
      const d=v>=.97?.015:.018;
      splat(p,[d,d,d],color,.976,normalize(add(side,mul(up,.23))));
    }
  }
  // A forked tail fin emerges near the wash.
  const tail=spine(.025);
  joint=bodyJoint(.025);
  for (const sign of [-1,1]) {
    const base=add(tail,[.17,.02,.02]);
    const a=add(tail,[-.34,.19,sign*.15]), b=add(tail,[-.56,.52,sign*.28]);
    triangle(base,a,b,.027,(u,v)=>v>.54?0xb56e42:0x743f32,UP);
    line(a,b,.024,0xd19359);
  }

  const headBase=spine(1);
  joint=HEAD_JOINT;
  const direction=normalize([-.93,.12,.32]);
  const sides=normalize(cross(UP,direction));
  const crown=normalize(cross(direction,sides));
  const headAxes=[direction,crown,sides];
  const place=(long,y,lateral)=>add(headBase,add(mul(direction,long),add(mul(crown,y),mul(sides,lateral))));
  const jawHinge=place(-.13,-.126,0);
  const skullSections=[
    [-.35,.181,-.185,.198],[-.15,.282,-.201,.304],[.13,.263,-.207,.336],[.39,.175,-.159,.284],
    [.61,.148,-.145,.246],[.93,.115,-.135,.207],[1.145,.074,-.115,.167]
  ];
  const jawSections=[
    [-.22,-.126,-.232,.177],[.01,-.134,-.257,.246],[.39,-.163,-.243,.250],
    [.71,-.152,-.220,.218],[1.09,-.139,-.185,.159]
  ];
  const eyeX=.229,eyeHalf=.143;
  const eyeLevel=x=>.102-(x-eyeX)*.27;
  const eyeHeight=x=>.056*Math.max(0,1-Math.abs((x-eyeX)/eyeHalf)**1.37);
  const eyeOpen=(x,y)=>Math.abs(x-eyeX)<eyeHalf && Math.abs(y-eyeLevel(x))<eyeHeight(x);
  function faceShell(sections,palette,sectionColor,cutEye=false) {
    const rings=sections.map(([x,top,bottom,w])=>{
      const bevel=Math.min(.058,(top-bottom)*.27);
      return [
        [x,top,-w*.64],[x,top,w*.64],[x,top-bevel,w],[x,bottom+bevel,w],
        [x,bottom,w*.69],[x,bottom,-w*.69],[x,bottom+bevel,-w],[x,top-bevel,-w]
      ];
    });
    for (let i=0;i<rings.length-1;i++) {
      for (let j=0;j<8;j++) {
        const next=(j+1)%8;
        const a=rings[i][j],b=rings[i][next],c=rings[i+1][j],d=rings[i+1][next];
        const length=Math.ceil((c[0]-a[0])/.013);
        const width=Math.max(2,Math.ceil(Math.max(Math.hypot(...sub(b,a)),Math.hypot(...sub(d,c)))/.013));
        const tangent=sub(place(...c),place(...a));
        const normal=normalize(cross(tangent,sub(place(...b),place(...a))));
        for (let col=0;col<length;col++) {
          for (let row=0;row<width;row++) {
            const u=(col+.5+jitter()*.25)/length,v=(row+.5+jitter()*.25)/width;
            const local=lerp(lerp(a,c,u),lerp(b,d,u),v);
            const [x,y,z]=local;
            if (cutEye && j!==0 && j!==4 && eyeOpen(x,y)) continue;
            const texture=Math.sin(x*93+Math.cos(y*82+z*38))+Math.cos((y-z)*105);
            const tint=texture<-1.30 ? sectionColor : palette[j];
            splat(place(...local),[.0091,.0091,.0091],tint,.98,normal,0,.16);
          }
        }
      }
    }
    const tip=rings.at(-1).map(p=>place(...p));
    for (let i=1;i<tip.length-1;i++) triangle(tip[0],tip[i],tip[i+1],.012,sectionColor,direction);
  }
  const skullPaint=[0x477f97,0x649cab,0x386f89,0x274c62,0x264456,0x274c62,0x386f89,0x649cab];
  const jawPaint=[0x422c39,0x4c3a45,0x638d95,0x7ca9ad,0x649199,0x7ca9ad,0x638d95,0x4c3a45];
  faceShell(skullSections,skullPaint,0x42738a,true);
  ellipsoid(place(.07,-.152,0),[.265,.074,.189],headAxes,0x26202e,.018);
  joint=JAW_JOINT;
  faceShell(jawSections,jawPaint,0x4c7180);
  ellipsoid(place(.59,-.145,0),[.32,.014,.078],headAxes,0x763e53,.015);
  for (const sign of [-1,1]) {
    line(place(.36,-.166,sign*.234),place(.72,-.155,sign*.204),.010,0x4e3b46);
    for (let i=0;i<5;i++) {
      const x=.44+.119*i,z=sign*(.212-i*.012);
      triangle(place(x-.025,-.155,z),place(x+.021,-.155,z),place(x+.008,-.124,z),.009,0x9abab6,mul(sides,sign));
    }
  }
  joint=HEAD_JOINT;
  function eyeWall(x) {
    const [a,b]=x<.13 ? skullSections.slice(1,3) : skullSections.slice(2,4);
    return mix(a[3],b[3],(x-a[0])/(b[0]-a[0]));
  }
  for (const sign of [-1,1]) {
    for (let col=0;col<=48;col++) {
      const x=eyeX+(2*col/48-1)*eyeHalf;
      const center=eyeLevel(x),height=eyeHeight(x);
      const shallow=eyeWall(x);
      for (let row=0;row<=16;row++) {
        const side=2*row/16-1;
        const y=center+side*height*1.04;
        const depth=mix(shallow-.034,shallow-.010,Math.abs(side)**3);
        const r=Math.hypot((x-.244)/.059,(y-center)/.042);
        let tint=0x1b2c3b;
        if (r<1 && Math.abs(side)<.73) {
          tint=Math.abs(x-.251)<.011 ? 0x101a24 : r<.78 ? 0xd79c56 : 0x876052;
        }
        if (Math.abs(x-.233)<.008 && Math.abs(y-center-.010)<.008) tint=0xffdb9c;
        splat(place(x,y,sign*depth),[.006,.006,.006],tint,.99,null,0,.04);
      }
    }
    const brow=[[.087,.153],[.157,.183],[.254,.166],[.360,.083]];
    for (let i=1;i<brow.length;i++) {
      const edge=([x,y])=>place(x,y,sign*(eyeWall(x)-.020));
      line(edge(brow[i-1]),edge(brow[i]),.015,0x6399ac);
    }
    line(place(.22,-.131,sign*.308),place(.70,-.133,sign*.231),.011,0x172b3b);
    line(place(.70,-.133,sign*.231),place(1.107,-.116,sign*.157),.011,0x203446);
    ellipsoid(place(1.008,.026,sign*.197),[.047,.015,.006],headAxes,0x203341,.010);
    line(place(.852,.111,sign*.156),place(1.145,.070,sign*.102),.013,0x6da7b7);
    for (let i=0;i<7;i++) {
      const long=.39+i*.089;
      const tooth=place(long,-.132,sign*(.258-Math.max(0,i-2)*.016));
      const tip=add(tooth,[.017,-.029-.051*(i%3===0?1:0),-.004*sign]);
      triangle(add(tooth,mul(direction,.026)),sub(tooth,mul(direction,.021)),tip,.011,0xb7d2cb,mul(sides,sign));
    }
    for (let i=0;i<5;i++) {
      const start=place(.16-i*.061,-.019+i*.019,sign*(.332-i*.009));
      const end=place(-.068-i*.020,-.128+i*.024,sign*(.313-i*.010));
      line(start,end,.008,0x507f97);
    }
    const hornA=place(-.13,.31,sign*.195);
    const hornB=place(-.41,.48,sign*.32);
    const hornC=place(-.71,.59,sign*.38);
    for (let k=0;k<35;k++) {
      const t=k/34;
      const p=t<.51?lerp(hornA,hornB,t/.51):lerp(hornB,hornC,(t-.51)/.49);
      const r=.009+(1-t)*.069;
      splat(p,[r,r,r],k<10?0x8b614e:k<25?0xac8060:0xd9b286,.95);
    }
    const gill=place(-.04,-.006,sign*.257);
    for (let i=0;i<5;i++) {
      const cut=place(-.37-i*.083,.33-i*.148,sign*(.61+.027*i));
      const next=place(-.30-(i+1)*.083,.33-(i+1)*.148,sign*(.53+.026*i));
      triangle(gill,cut,next,.024,(u,v)=>u+v>.71?0xd89a62:i%2?0xa86142:0x99533c,normalize([.2,.3,sign*.84]));
      line(gill,cut,.014,0xaa6843);
      line(cut,next,.015,0xc17a4d);
    }
  }

  // Shoulder bones, scalloped membranes and the exposed wing fingers.
  const shoulder=spine(SHOULDER);
  const wingTips=[[3.54,1.67,-.57],[3.39,.50,-.44],[2.87,-.25,-.30],[2.14,-.57,-.16],[1.23,-.52,-.09]];
  const wings=[-1,1].map((sign,i)=>{
    const span=mul(WING_AXIS,sign);
    const root=add(shoulder,add(mul(span,.168),[0,.145,.096]));
    const p=(x,y,z)=>add(root,add(mul(span,x),add(mul(UP,y),mul(WING_BACK,z))));
    return {
      root,span,firstJoint:WING_START+i*WING_SECTIONS.length,
      elbow:p(.79,.52,-.09),wrist:p(1.67,1.05,-.25),
      tips:wingTips.map(coords=>p(...coords))
    };
  });
  const membranes=[
    [0x29435e,0x345570,0x406984,0x538099,0x6a97a9],
    [0x231e35,0x46364c,0x624758,0x855762,0xa96d6a]
  ];
  for (const {root,elbow,wrist,tips,firstJoint,span} of wings) {
    const wingVector=(x,y,z)=>add(mul(span,x),add(mul(UP,y),mul(WING_BACK,z)));
    wingSkin=point=>{
      const outward=dot(span,sub(point,root));
      const section=outward>=WING_SECTIONS[2] ? 2 : outward>=WING_SECTIONS[1] ? 1 : 0;
      return firstJoint+section;
    };
    const rib=(tip,t)=>{
      const arc=Math.sin(t*Math.PI);
      return add(lerp(wrist,tip,t),wingVector(.08*arc,.105*arc,.17*arc));
    };
    const web=(a,b,t,u)=>{
      const p=lerp(rib(a,t),rib(b,t),u);
      const arc=Math.sin(u*Math.PI);
      return add(lerp(p,wrist,.235*arc*t**3),wingVector(0,-.071*arc*t,.14*arc*Math.sin(t*Math.PI)));
    };
    for (let panel=0;panel<tips.length-1;panel++) {
      const a=tips[panel],b=tips[panel+1];
      const tint=membranes[panel%2];
      const rows=Math.ceil(Math.max(Math.hypot(...sub(a,wrist)),Math.hypot(...sub(b,wrist)))/.040);
      const cols=Math.ceil(Math.hypot(...sub(a,b))/.045);
      for (let i=0;i<rows;i++) {
        const t=(i+.5)/rows;
        const segments=Math.max(2,Math.ceil(cols*t));
        for (let j=0;j<segments;j++) {
          const u=(j+.5+jitter()*.25)/segments;
          const p=web(a,b,t,u);
          const wrinkle=Math.sin(u*19+t*11+panel)*.48+Math.sin(t*35-u*17)*.24;
          const edge=Math.abs(u-.5)*2;
          const shade=t>.965 ? 2 : clamp(Math.floor(1.23+1.50*edge+.57*t+wrinkle+jitter()*.48),0,4);
          splat(p,[.027,.026,.018],tint[shade],.91,[0,.44,.90]);
        }
      }
      let prev=a;
      for (let i=1;i<=27;i++) {
        const p=web(a,b,1,i/27);
        line(prev,p,.011,panel%2===0?0x517790:0x9d675f,.91);
        prev=p;
      }
    }
    triangle(root,elbow,wrist,.033,0x36536f,[0,.44,.90]);
    triangle(root,wrist,tips.at(-1),.033,(u,v)=>u+v>.8?0x604958:0x354e6b,[0,.44,.90]);
    triangle(root,tips.at(-1),add(root,wingVector(.16,-.52,.04)),.035,0x374b63,[0,.44,.90]);
    for (let arm=0;arm<2;arm++) {
      const begin=arm===0?root:elbow;
      const end=arm===0?elbow:wrist;
      const n=Math.ceil(Math.hypot(...sub(end,begin))/.026);
      for (let s=0;s<=n;s++) {
        const t=s/n,p=lerp(begin,end,t);
        const r=mix(arm===0?.092:.046,arm===0?.046:.033,t);
        splat(p,[r,r,r],0x3c6484,.99,UP);
        splat(add(p,wingVector(0,r*.54,r*.52)),[r*.56,r*.51,r*.48],0x719dac,.95);
      }
    }
    for (const [i,tip] of tips.entries()) {
      for (let j=0;j<=60;j++) {
        const t=j/60,p=rib(tip,t);
        const r=mix(i===0?.046:.034,.008,t);
        splat(p,[r,r,r],i%2===0?0x50758a:0x875b58,.985);
        splat(add(p,wingVector(0,r*.44,r*.72)),[r*.50,r*.47,r*.48],i%2===0?0x89b0be:0xb98472,.93);
      }
    }
    ellipsoid(root,[.20,.17,.16],axes,0x477f96,.031);
    const claw=add(wrist,wingVector(.12,.22,.05));
    const tip=add(claw,wingVector(-.047,.12,.07));
    triangle(add(wrist,wingVector(.072,0,.026)),add(wrist,wingVector(-.048,.05,-.015)),tip,.014,0xbf977a,[0,.52,.85]);
    line(wrist,claw,.024,0x906953);
    line(claw,tip,.010,0xdfb889);
  }
  joint=0;
  wingSkin=null;

  const foam=[0x537987,0x6b95a1,0x84aeb6,0xa9cbd0,0xd1e4dc];
  for (let i=0;i<180;i++) {
    const r=.72+i*.081,radius=r*.054;
    for (let j=0;j<5;j++) {
      const p=[r,5.67+r*.032+jitter()*radius*1.4,jitter()*radius*1.9];
      splat(p,[.16+radius*.29,.10+radius*.38,.10+radius*.50],0xe8c78b,
        Math.max(.008,.025-r*.001),null,3,.28);
    }
  }
  for (let i=0;i<1760;i++) {
    const a=[.12,1.52,2.38,4.27][i%4]+jitter()*.78;
    const r=2.20+rng()*.62;
    const p=[Math.cos(a)*r,-.12+rng()**3*.76,Math.sin(a)*r];
    const s=.012+rng()**2*.029;
    splat(p,[s,s*1.17,s],foam[Math.floor(rng()*5)],.51+rng()*.36,null,2);
  }
  for (let i=0;i<2500;i++) {
    const a=TAU*rng(),r=.14+.9*rng();
    const size=.023+rng()**2*.069;
    splat([Math.cos(a)*r,rng()*.42,Math.sin(a)*r],[size,size*1.35,size],
      foam[i%foam.length],.62+rng()*.29,null,8);
  }

  return {
    points:new Float32Array(points),modes:new Uint8Array(modes),skin:new Float32Array(skin),
    normals:new Float32Array(normals),shapes:new Uint8Array(shapes),
    hullRings:Array.from({length:BODY_JOINTS+1},(_,i)=>{
      const t=i/BODY_JOINTS, {p,side,up}=frame(t),radius=bodyRadius(t)*.83;
      return {p,side:mul(side,radius),up:mul(up,radius*.90),joint:bodyJoint(t)};
    }),
    shadowBody:Array.from({length:33},(_,i)=>{
      const t=i/32;
      return {p:spine(t),joint:bodyJoint(t),radius:bodyRadius(t)};
    }),
    shadowHead:[{p:place(.25,0,0),joint:HEAD_JOINT,radius:.28},
      {p:place(.65,-.04,0),joint:HEAD_JOINT,radius:.255},
      {p:place(1.03,-.09,0),joint:HEAD_JOINT,radius:.165}],
    jointCount:TOWER_START+3,
    animate:dragonPose(spine,bodyRadius,headBase,wings,jawHinge,sides,
      [place(1.145,-.132,0),place(1.122,-.153,0)],direction,raidLane)
  };
}
