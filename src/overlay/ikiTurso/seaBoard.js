import {buildSeaFurniture} from './seaFurniture.js';
import {IKI_SCALE} from './placement.js';

const TAU=Math.PI*2;
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
const ocean=[0x142035,0x192a3e,0x1c3147,0x20384f,0x244258,0x284a5e];
const foam=[0x537987,0x6b95a1,0x84aeb6,0xa9cbd0,0xd1e4dc];
const stone=[0x243849,0x354b5a,0x455b67,0x213346,0x2a4354];

export function buildSeaBoard([rx,rz],rafts,buoys,boss,berths=[]) {
  const centers=[],radii=[],pigments=[],modes=[],anchors=[];
  // The float transform array starts with 12 card transforms, then the rafts and buoys.
  // RNG checkpoints of Iki-Turso-Meripoyta's rim, sea, impact droplets and rain.
  let seed=1209872059,floating,floatIndex=11-berths.length;
  const rng=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const jitter=()=>rng()-.5;
  const sx=rx/6.9,sz=rz/8.6;
  const mappedY=y=>-.10+(y+.18)*.54;
  const world=(x,y,z)=>[x*sx,mappedY(y),(z-2.1)*sz];
  const scale=([x,y,z])=>[x*sx,y*.54,z*sz];
  function splat([x,y,z],[sx,sy,sz],color,alpha=.96,normal,mode=0,variance=.095,emitter=0) {
    let ax=0,az=0;
    if (floating) {
      const {x:ox,z:oz,c,s,scale:[fx,fy,fz],y:oy,kind}=floating;
      const u=x*fx,v=z*fz;
      x=ox+c*u+s*v;
      y=oy+y*fy;
      z=oz-s*u+c*v;
      sx*=fx;
      sy*=fy;
      sz*=fz;
      mode=kind==='berth'?6:kind==='raft'?7:8;
      ax=emitter;
      az=oz;
    }
    const moon=normal ? .60+.40*Math.max(0,-.58*normal[0]+.66*normal[1]+.48*normal[2])+.10*Math.max(0,normal[1]) : 1;
    const gain=moon*(1+jitter()*variance);
    centers.push(x,y,z);
    radii.push(sx,sy,sz);
    pigments.push(((color>>16)&255)*gain/255,((color>>8)&255)*gain/255,(color&255)*gain/255,alpha);
    modes.push(mode);
    anchors.push(ax,az,floating ? floatIndex : 0);
  }
  function line(a,b,r,color,alpha=.96) {
    const delta=b.map((value,i)=>value-a[i]);
    const n=Math.max(1,Math.ceil(Math.hypot(...delta)/(r*1.07)));
    for (let i=0;i<=n;i++) splat(a.map((value,k)=>value+delta[k]*i/n),[r,r,r],color,alpha);
  }
  function ellipsoid(p,r,basis,color,detail=.041,alpha=.98,emitter=0) {
    const rows=Math.max(6,Math.ceil(Math.PI*Math.max(...r)/detail));
    const size=.56*detail;
    for (let j=0;j<rows;j++) {
      const angle=Math.PI*(j+.5)/rows,ring=Math.sin(angle);
      const cols=Math.max(5,Math.ceil(TAU*ring*Math.max(r[0],r[2])/detail));
      for (let i=0;i<cols;i++) {
        const a=TAU*(i+.5*(j%2))/cols;
        const n=[Math.cos(a)*ring,Math.cos(angle),Math.sin(a)*ring];
        const at=p.map((component,k)=>component+n.reduce((sum,v,j)=>sum+basis[j][k]*r[j]*v,0));
        splat(at,[size,size,size],color,alpha,n,0,.095,emitter);
      }
    }
  }

  // The cut basalt rim, built in bands like the standalone storm table.
  for (let k=0;k<12;k++) {
    const row=k/11,y=-.24-row*.66,n=750;
    for (let i=0;i<n;i++) {
      const a=TAU*(i+.33*(k%2))/n+row*.003;
      const r=1-.023*row+.0035*Math.sin(i*.62+k)+jitter()*.003;
      const hue=stone[(Math.floor((i%75)/15)+k)%stone.length];
      splat(world(6.9*r*Math.sin(a),y+jitter()*.054,2.1+8.6*r*Math.cos(a)),scale([.067,.049,.069]),
        hue,.97,[Math.sin(a),.22,Math.cos(a)]);
    }
  }

  seed=2334260607;
  for (const [inner,outer,step] of [[1.63,16.3,.205],[16,33,.43],[32.5,62,.87]]) {
    const cells=Math.ceil(outer/step);
    for (let iz=-cells;iz<=cells;iz++) for (let ix=-cells;ix<=cells;ix++) {
      const x=(ix+jitter()*.81)*step,z=(iz+jitter()*.81)*step;
      const distance2=x*x+z*z;
      if (distance2<inner*inner||distance2>outer*outer||(x/6.86)**2+((z-2.1)/8.54)**2>1) continue;
      const current=Math.sin(x*.53+z*.70+.82*Math.sin(z*.39))*.66+Math.sin(-x*1.82+z*1.29)*.38;
      const rough=Math.sin(x*5.2+z*2.9+jitter()*1.7);
      const tint=ocean[limit(Math.floor(2.32+current*1.52+rough*.52+jitter()*1.2),0,5)];
      const size=step*(.58+rng()*.18);
      splat(world(x,-.18+jitter()*.013,z),scale([size,.022,size*.86]),tint,.975,undefined,1,.08);
    }
  }
  for (let patch=0;patch<95;patch++) {
    const a=TAU*rng(),r=3+7.3*rng()**1.5;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if ((x/6.6)**2+((z-2.1)/8)**2>1) continue;
    const length=.32+rng()*1.5,width=.06+rng()*.16;
    for (let i=0;i<Math.ceil(length*34);i++) {
      const offset=jitter()*length;
      const s=.012+rng()*.036;
      splat(world(x+offset,-.16,z-offset*.62+jitter()*width+Math.sin(offset*3)*.10),scale([s*2.2,.014,s]),
        [0x527888,0x729ba2,0x9abdc5][i%3],.50+rng()*.32,undefined,4);
    }
  }
  for (let band=0;band<3;band++) for (let i=0;i<1560;i++) {
    const a=TAU*rng(),breakup=Math.sin(a*8+band*2.8)+.68*Math.cos(a*17-1.6*band);
    if (breakup<-.35+band*.32 && rng()<.91) continue;
    const r=(2.22+.46*band+breakup*.15+.12*Math.sin(a*3)+rng()**2*(.33-band*.05))*IKI_SCALE;
    const x=boss[0]+Math.cos(a)*r,z=boss[2]+Math.sin(a)*r;
    const tint=foam[limit(Math.floor(1.7+breakup*.69+rng()*2.6-band*.58),0,4)];
    const s=.012+rng()*.026;
    const y=-.10+(.05+Math.sin(a*11)*.034+rng()*.073)*IKI_SCALE;
    splat([x,y,z],[s*1.7,(.012+s*.31),s*1.2].map(n=>n*IKI_SCALE),tint,.65+rng()*.33,undefined,5);
  }
  seed=3242023597;
  for (let i=0;i<630;i++) {
    const x=(rng()-.5)*26,z=(rng()-.38)*25;
    if (x*x+z*z<2.65**2 || (x/6.5)**2+((z-2.1)/7.9)**2>1) continue;
    const size=.018+rng()*.024;
    for (let j=0;j<13;j++) splat(world(x,-.151,z),scale([size,.011,size]),i%4===0 ? 0xb7d4da : 0x7dabbc,.54,undefined,10+j);
    if (i%2===0) splat(world(x,-.15,z),scale([.019,.053,.019]),0xb0d1d9,.74,undefined,23);
  }

  const float=(x,z,yaw,scale,y,kind)=>{
    floatIndex++;
    floating={x,z,c:Math.cos(yaw),s:Math.sin(yaw),scale,y,kind};
  };
  buildSeaFurniture({splat,line,ellipsoid,jitter,float},rafts,buoys,berths);
  floating=undefined;
  seed=4102725507;
  for (let i=0;i<800;i++) {
    const x=jitter()*13,y=rng()*8,z=jitter()*15+2.1;
    if ((x/6.5)**2+((z-2.1)/7.9)**2>1) continue;
    splat([x*sx,y*IKI_SCALE,(z-2.1)*sz],scale([.010,.061+rng()*.064,.01]),0x6085a4,.16+rng()*.26,undefined,9);
  }
  return {
    centers:new Float32Array(centers),radii:new Float32Array(radii),
    pigments:new Float32Array(pigments),modes:new Float32Array(modes),anchors:new Float32Array(anchors),
  };
}
