import {buildSeaFurniture} from './seaFurniture.js';

const TAU=Math.PI*2;
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const ocean=[0x142035,0x192a3e,0x1c3147,0x20384f,0x244258,0x284a5e];
const foam=[0x537987,0x6b95a1,0x84aeb6,0xa9cbd0,0xd1e4dc];
const stone=[0x243849,0x354b5a,0x455b67,0x213346,0x2a4354];

export function buildSeaBoard([rx,rz],rafts,buoys,boss) {
  const centers=[],radii=[],pigments=[],modes=[],anchors=[];
  // The float transform array starts with 12 card transforms, then the rafts and buoys.
  let seed=8263491,floating,floatIndex=11;
  const rng=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const jitter=()=>rng()-.5;
  const inside=(x,z,margin=1)=>(x/rx)**2+(z/rz)**2<margin**2;
  function splat([x,y,z],[sx,sy,sz],color,alpha=.96,normal,mode=0) {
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
      mode=kind==='raft'?7:8;
      ax=ox;
      az=oz;
    }
    const moon=normal ? .60+.40*Math.max(0,-.58*normal[0]+.66*normal[1]+.48*normal[2])+.10*Math.max(0,normal[1]) : 1;
    const gain=moon*(1+jitter()*.095);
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
  function ellipsoid(p,r,basis,color,detail=.041,alpha=.98) {
    const rows=Math.max(6,Math.ceil(Math.PI*Math.max(...r)/detail));
    const size=.56*detail;
    for (let j=0;j<rows;j++) {
      const angle=Math.PI*(j+.5)/rows,ring=Math.sin(angle);
      const cols=Math.max(5,Math.ceil(TAU*ring*Math.max(r[0],r[2])/detail));
      for (let i=0;i<cols;i++) {
        const a=TAU*(i+.5*(j%2))/cols;
        const n=[Math.cos(a)*ring,Math.cos(angle),Math.sin(a)*ring];
        const at=p.map((component,k)=>component+n.reduce((sum,v,j)=>sum+basis[j][k]*r[j]*v,0));
        splat(at,[size,size,size],color,alpha,n);
      }
    }
  }

  // The cut basalt rim, built in bands like the standalone storm table.
  for (let k=0;k<12;k++) {
    const row=k/11,y=-.103-row*.655,n=750;
    for (let i=0;i<n;i++) {
      const a=TAU*(i+.33*(k%2))/n+row*.003;
      const r=1-.023*row+.0035*Math.sin(i*.62+k)+jitter()*.003;
      const hue=stone[(Math.floor((i%75)/15)+k)%stone.length];
      splat([rx*r*Math.sin(a),y+jitter()*.024,rz*r*Math.cos(a)],[.035,.037,.036],
        hue,.97,[Math.sin(a),.22,Math.cos(a)]);
    }
  }

  const sx=rx/6.9,sz=rz/8.6;
  const world=(x,z)=>[x*sx,(z-2.1)*sz];
  for (let iz=-34;iz<=56;iz++) for (let ix=-34;ix<=34;ix++) {
    const x=(ix+jitter()*.81)*.205,z=(iz+jitter()*.81)*.205;
    const [px,pz]=world(x,z);
    if (!inside(px,pz,.994)) continue;
    const current=Math.sin(x*.53+z*.70+.82*Math.sin(z*.39))*.66+Math.sin(-x*1.82+z*1.29)*.38;
    const rough=Math.sin(x*5.2+z*2.9+jitter()*1.7);
    const tint=ocean[limit(Math.floor(2.32+current*1.52+rough*.52+jitter()*1.2),0,5)];
    const size=.205*(.58+rng()*.18);
    splat([px,-.100+jitter()*.007,pz],[size*sx,.013,size*.86*sz],tint,.975,undefined,1);
  }
  for (let patch=0;patch<95;patch++) {
    const a=TAU*rng(),r=3+7.3*rng()**1.5;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    const length=.32+rng()*1.5,width=.06+rng()*.16;
    for (let i=0;i<Math.ceil(length*34);i++) {
      const offset=jitter()*length;
      const [px,pz]=world(x+offset,z-offset*.62+jitter()*width+Math.sin(offset*3)*.10);
      if (!inside(px,pz,.965)) continue;
      const s=.012+rng()*.036;
      splat([px,-.087,pz],[s*1.15,.010,s*.52],[0x527888,0x729ba2,0x9abdc5][i%3],.50+rng()*.32,undefined,4);
    }
  }
  for (let band=0;band<3;band++) for (let i=0;i<1560;i++) {
    const a=TAU*rng(),breakup=Math.sin(a*8+band*2.8)+.68*Math.cos(a*17-1.6*band);
    if (breakup<-.35+band*.32 && rng()<.91) continue;
    const r=(2.22+.46*band+breakup*.15+.12*Math.sin(a*3)+rng()**2*.23)*.38;
    const x=boss[0]+Math.cos(a)*r,z=boss[2]+Math.sin(a)*r;
    if (!inside(x,z,.99)) continue;
    const s=(.012+rng()*.026)*.58;
    splat([x,-.078+Math.sin(a*11)*.016+rng()*.038,z],[s*1.7,.009,s*1.2],
      foam[limit(Math.floor(1.7+breakup*.69+rng()*2.6-band*.58),0,4)],.55+rng()*.35,undefined,5);
  }
  for (let i=0;i<350;i++) {
    const x=jitter()*rx*1.95,z=jitter()*rz*1.95;
    if (!inside(x,z,.93)) continue;
    const size=.007+rng()*.013;
    for (let j=0;j<12;j++) splat([x,-.065,z],[size,.007,size],0x8db7c7,.61,undefined,10+j);
  }

  const float=(x,z,yaw,scale,y,kind)=>{
    floatIndex++;
    floating={x,z,c:Math.cos(yaw),s:Math.sin(yaw),scale,y,kind};
  };
  buildSeaFurniture({splat,line,ellipsoid,jitter,float},rafts,buoys);
  floating=undefined;
  for (let i=0;i<680;i++) {
    const x=jitter()*rx*2,z=jitter()*rz*2;
    if (!inside(x,z,.98)) continue;
    splat([x,rng()*5,z],[.004,.047+rng()*.065,.005],0x6c91af,lerp(.14,.37,rng()),undefined,9);
  }
  return {
    centers:new Float32Array(centers),radii:new Float32Array(radii),
    pigments:new Float32Array(pigments),modes:new Float32Array(modes),anchors:new Float32Array(anchors),
  };
}
