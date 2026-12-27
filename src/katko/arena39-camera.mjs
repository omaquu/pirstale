// Ground is XZ, +Y up, +Z near. Keep stagger parity in board space, not screen space.
import {hillside50} from './hillside50.mjs';
import {gate39} from './siege39.mjs';
const {min,max,sin,cos,PI}=Math;
const ease=t=>(t=max(0,min(1,t)),t*t*(3-2*t));
export const wallColumn=b=>b.siege?.walls>0?gate39(b.siege.defender)%11:-1;
export const isWall=(b,i)=>i!==b.siege?.breach&&i%11===wallColumn(b)&&(i/11|0)!==3;
export function lens39(W,H,l,r,p,b){
  const {upright,top,bottom,field,x}=l;
  const tile=(x,z)=>upright?[z*1.04,-x]:[x,z*1.07];
  const cell=i=>{const row=i/11|0;return tile(i%11-5.25+.5*(row&1),row-3)};
  const outline=i=>{
    const [x,z]=cell(i);
    return Array.from({length:6},(_,j)=>{
      const a=j*PI/3, [u,v]=tile(sin(a)/Math.sqrt(3),cos(a)*2/3);
      return [x+u,z+v];
    });
  };
  const hills=hillside50(b,upright,tile);
  const side=b?.siege?.defender===0?-1:1;
  const room=max(50,bottom-top),aspect=room/field;
  const pitch=max(hills?.pitch??0,upright?min(1.09,max(.56,aspect*.68)):min(.89,max(.408,aspect*1.18)));
  const yaw=-side*(upright ? .038 : b?.siege?.walls ? (side===1 ? .143 : .102) : .04);
  const distance=upright?24:17;
  // Fit the interactive surface once. During a replay orbit about the strike,
  // never use the previous frame: seeking a cue lands on exactly the same ray.
  let fit=hills?.fit;
  if(!fit||fit.pitch!==pitch||fit.yaw!==yaw){
    const corners=hills?.bounds??[0,10,11,21,55,65,66,76].flatMap(i=>outline(i));
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const [x,z,y=0] of corners){
      const u=x*cos(yaw)-z*sin(yaw),v=x*sin(yaw)+z*cos(yaw),k=distance/(distance-v*cos(pitch)-y*sin(pitch));
      const xx=u*k,zz=(v*sin(pitch)-y*cos(pitch))*k;
      x0=min(x0,xx);x1=max(x1,xx);z0=min(z0,zz);z1=max(z1,zz);
    }
    fit={pitch,yaw,cx:(x1+x0)/2,cz:(z1+z0)/2,dx:x1-x0,dz:z1-z0};
    if(hills)hills.fit=fit;
  }
  const {cx,cz,dx,dz}=fit;
  const unit=min((field-6)/(dx+.22),(room-5)/(dz+.62));
  const target=r?.target!=null?cell(r.target):[0,0], from=r?.actor?cell(r.split?r.walk.cell:r.actor.cell):target;
  const focus=target.map((v,i)=>.67*v+.33*from[i]);
  const strike=r?.split?(p-r.split)/(1-r.split):p;
  const motion=r?ease(strike/.44)*ease((1-strike)/.49):0;
  const melee=r?.actor&&(!r.walk||r.split)&&r?.target!==r.actor.cell&&Math.hypot(target[0]-from[0],target[1]-from[1])<1.6;
  const push=motion*(r?.walk&&!r.split ? .06 : melee ? .154 : .09), angle=yaw+side*motion*(melee ? .071 : .037), tilt=pitch-motion*(melee ? .074 : .032);
  const ca=cos(angle),sa=sin(angle),ct=cos(tilt),st=sin(tilt);
  const d=distance/(1+push), focal=unit*distance;
  const ox=x+field/2-unit*cx,oy=top+room/2-unit*(cz-.25);
  const clip=(x,y,z,k)=>{
    x-=k*focus[0]*push;z-=k*focus[1]*push;
    const a=ca*x-sa*z,q=sa*x+ca*z,depth=k*d-q*ct-y*st;
    return [(2*ox/W-1)*depth+2*focal*a/W,(1-2*oy/H)*depth+2*focal*(y*ct-q*st)/H,depth*1.08-4*k,depth];
  };
  const matrix=new Float32Array([...clip(1,0,0,0),...clip(0,1,0,0),...clip(0,0,1,0),...clip(0,0,0,1)]);
  const project=(x,z,y=0)=>{const [u,v,,w]=clip(x,y,z,1);return [(1+u/w)*W/2,(1-v/w)*H/2,focal/w]};
  const screen=([x,y,z])=>project(x,z,y);
  const point=i=>hills&&hills.cells[i]?screen(hills.cells[i].center):project(...cell(i));
  const hex=i=>hills?hills.cells[i].ring.map(screen):outline(i).map(v=>project(...v));
  return {W,H,upright,tile,cell,outline,hills,ground:hills?.ground,matrix,project,point,hex,angle,tilt,sw:unit*(1+push),sy:unit*(1+push)*sin(tilt),focal};
}
export function region39(poly){
  const xx=poly.map(p=>p[0]), yy=poly.map(p=>p[1]);
  const x=min(...xx),y=min(...yy);
  return {x,y,w:max(...xx)-x,h:max(...yy)-y,contains(a,b){
    let sign=0;
    for(let i=0;i<6;i++){
      const [x,y]=poly[i],[u,v]=poly[(i+1)%6],e=(a-x)*(v-y)-(b-y)*(u-x);
      if(e*sign<0)return false;
      if(e)sign=e;
    }
    return true;
  }};
}