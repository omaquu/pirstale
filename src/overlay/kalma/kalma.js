import {actionState} from './kalma-motion.js';
import {arms,buildAnatomy,castingPalm,floatingSkullOffset,skullOffsets} from './kalma-skeleton.js';

const TAU=Math.PI*2;
const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
const EYE=1, LEFT=2, RIGHT=3, SKULL=4, RIBS=5, VEIL=6, LEFT_HAND=7, RIGHT_HAND=8;
const GHOST=9, TENDRIL=12, JOINTS=20;
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const times=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>times(a,1/(Math.hypot(...a)||1));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const shade=(color,value)=>[
  clamp((color>>16)/255*value),clamp(((color>>8)&255)/255*value),clamp((color&255)/255*value)
];
const moon=unit([-.58,.81,-.43]), fill=unit([-.27,.47,.86]), teal=unit([.80,.36,-.18]);
const boneTint=[0xc9c1a8,0xbfb597,0xa79d86,0xd4cbb2,0xa79e8a];
const groundTint=[0x333b37,0x373d36,0x303736,0x3c4038,0x343936];
const shroudTint=[0x535d62,0x5e686b,0x485355,0x676e70,0x505c5b];
const root=[0,1.18,.04], skullPivot=[-.03,3.97,.23];
const headScale=.86, headAnchor=[-.03,3.60,.11];
const handJoints=[[LEFT,LEFT_HAND],[RIGHT,RIGHT_HAND]];
const ghostPlaces=skullOffsets.map(offset=>add(castingPalm,offset));
export const mistOrigins=[
  [-5.8,-4.1],[-2.8,-3.6],[.4,-5.7],[3.3,-4.9],[5.3,-2.8],[-4.5,-1.7],
  [-1.4,-1.8],[1.7,-2.0],[-5.0,1.7],[-2.2,2.5],[1.1,1.8],[3.9,3.0]
];
const radial=(a)=>[Math.cos(a),0,Math.sin(a)];
const rotX=(p,a)=>[p[0],Math.cos(a)*p[1]-Math.sin(a)*p[2],Math.sin(a)*p[1]+Math.cos(a)*p[2]];
const rotY=(p,a)=>[Math.cos(a)*p[0]+Math.sin(a)*p[2],p[1],-Math.sin(a)*p[0]+Math.cos(a)*p[2]];
const rotZ=(p,a)=>[Math.cos(a)*p[0]-Math.sin(a)*p[1],Math.sin(a)*p[0]+Math.cos(a)*p[1],p[2]];
function axes(a,b,c) { const apply=p=>rotY(rotX(rotZ(p,c),a),b); return [X,Y,Z].map(apply); }
function frameQuaternion(x,y,z) {
  const xx=x[0], yy=y[1], zz=z[2], tr=xx+yy+zz;
  if (tr>0) {
    const s=Math.sqrt(tr+1)*2;
    return [(y[2]-z[1])/s,(z[0]-x[2])/s,(x[1]-y[0])/s,s*.25];
  }
  if (xx>=yy&&xx>=zz) {
    const s=Math.sqrt(1+xx-yy-zz)*2;
    return [s*.25,(x[1]+y[0])/s,(x[2]+z[0])/s,(y[2]-z[1])/s];
  }
  if (yy>=zz) {
    const s=Math.sqrt(1+yy-xx-zz)*2;
    return [(x[1]+y[0])/s,s*.25,(y[2]+z[1])/s,(z[0]-x[2])/s];
  }
  const s=Math.sqrt(1+zz-xx-yy)*2;
  return [(x[2]+z[0])/s,(y[2]+z[1])/s,s*.25,(x[1]-y[0])/s];
}
function put(out,joint,basis,from,to,scale=1) {
  const [a,b,c]=basis.map(v=>times(v,scale));
  const delta=sub(to,add(times(a,from[0]),add(times(b,from[1]),times(c,from[2]))));
  out.set([...a,0,...b,0,...c,0,...delta,1],joint*16);
}
function pose(time,out,fold,fx,clip='intro',impact=0,motion=1) {
  const {wake,strike,lift,death}=actionState(time,clip);
  const t=time, breathe=.042*Math.sin(t*1.63), sway=.09*Math.sin(t*.73);
  const pulse=(a,b,c,d)=>{const sm=(a,b)=>{const v=clamp((t-a)/(b-a));return v*v*(3-2*v);};return sm(a,b)*(1-sm(c,d));};
  const winding=clip==='attack'?clamp((t-.18)/3.48):0;
  const spin=TAU*2*(winding*winding*(3-2*winding))*motion;
  const cast=clip==='bite'?pulse(.07,.38,.42,1.52):0;
  const fling=clip==='bite'?pulse(.37,.75,.89,1.91):0;
  const bodyDrop=-(1-wake)*4.00-death*2.83;
  const drift=[sway+death*.18+impact*.10,bodyDrop+breathe+Math.sin(winding*Math.PI)*.14,death*.30+strike*.23-impact*.21];
  const rootPose=(p)=>add(p,drift);
  const dissolve=Math.max(.08,1-death*.86);
  put(out,0,[X,Y,Z],[0,0,0],[0,0,0]);
  put(out,EYE, axes(.027*Math.sin(t*1.1), sway*.32, sway*.38), root, rootPose(root),dissolve);
  put(out,RIBS,[X,Y,Z],root,rootPose(root),dissolve);
  put(out,SKULL,axes(.05*Math.sin(t*1.47)+.14*strike,-.1+.08*Math.sin(t*.81),-.025+sway*.62),skullPivot,rootPose(skullPivot),dissolve);
  put(out,VEIL,axes(.019*Math.sin(t*1.2),sway*1.8+strike*.13,sway*.18),skullPivot,rootPose(skullPivot),dissolve);
  let palmPosition;
  for (const [i,{shoulder:s,wrist:w}] of arms.entries()) {
    const [j,h]=handJoints[i], sign=i===0?-1:1;
    const z=sign*(.09*Math.sin(t*1.1+i)+lift*.68+cast*(i===0?-.63:-.20)+fling*(i===0?.85:.34)+impact*.21);
    const armAxes=axes(-.04+Math.sin(t*1.12+j)*.035-strike*(sign<0?.44:.37)-lift*.14,
      sway*.29+cast*(i===0?.76:-.31)+fling*(i===0?-.98:.52),z);
    put(out,j,armAxes,s,rootPose(s),dissolve);
    const armOffset=sub(w,s);
    const p=add(rootPose(s),times(add(times(armAxes[0],armOffset[0]),add(times(armAxes[1],armOffset[1]),times(armAxes[2],armOffset[2]))),dissolve));
    put(out,h,armAxes,w,p,dissolve);
    if (i===0) {
      const local=sub(castingPalm,w);
      palmPosition=add(p,times(add(times(armAxes[0],local[0]),
        add(times(armAxes[1],local[1]),times(armAxes[2],local[2]))),dissolve));
    }
  }
  const apparition=Math.max(.002,wake*(1-death)**2);
  for (let i=0;i<3;i++) {
    const hover=add(palmPosition,times(floatingSkullOffset(i,t),dissolve));
    const cast=hover;
    put(out,GHOST+i,axes(.05*Math.cos(t+i),Math.sin(t*.92+i*2)*.30-.12,.13*Math.sin(t*1.1+i)),
      ghostPlaces[i],cast,apparition*(clip==='bite'?Math.max(.002,1-pulse(.41,.70,2.50,3.8)):1));
  }
  for (let i=0;i<8;i++) {
    const p=[0,1.38+i*.12,.07], v=t*.91+i*1.09;
    const dest=add(rootPose(p),[.10*Math.sin(v), .032*Math.cos(v*1.5),.05*Math.cos(v)]);
    put(out,TENDRIL+i,axes(.09*Math.sin(v),.13*Math.cos(v),.054*Math.sin(v*.73)),p,dest,dissolve);
  }
  // Apply a shared world-space gesture after individual joints so the hands remain attached.
  // Fully reduced motion uses a short shoulder rotation instead of two complete revolutions.
  const roll=impact*.14;
  const rootYaw=spin+(motion<1?lift*.25:0)+cast*.22-fling*.42;
  if (rootYaw || roll || impact) {
    for(let j=1;j<JOINTS;j++){
      const offset=j*16;
      for(let k=0;k<4;k++){
        const c=offset+4*k, point=[out[c],out[c+1],out[c+2]];
        const v=rotY(rotX(rotZ(point,roll),impact*.09),rootYaw);
        out[c]=v[0];out[c+1]=v[1];out[c+2]=v[2];
      }
    }
  }
}

// The projectile starts at the same skinned palm that is rendered at its release frame.
export function castingPalmAt(time) {
  const transforms = new Float32Array(JOINTS * 16);
  pose(time, transforms, 0, undefined, 'bite');
  const joint = LEFT_HAND * 16;
  return castingPalm.map((_, axis) => transforms[joint + 12 + axis] +
    castingPalm.reduce((value, coordinate, column) => value + coordinate * transforms[joint + column * 4 + axis], 0));
}

export function buildScene(part='boss') {
  // The standalone generator emits 128465 cemetery splats before starting the boss.
  let seed=part==='terrain' ? 294132 : part==='mist' ? 2794553519 : 77097386;
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const jitter=()=>rng()-.5;
  const pick=a=>a[Math.floor(rng()*a.length)];
  const points=[],skin=[],rotations=[],normals=[],shapes=[],fragments=[];
  let joint=0;
  let frostedBone=false;
  const iceField=p=>.50*Math.sin(p[0]*26+p[1]*16)*Math.cos(p[2]*18-p[1]*20)+
    .29*Math.sin(p[0]*64-p[1]*59+p[2]*45)+.21*Math.sin(p[2]*112+p[1]*85);
  function splat(p,sig,tint,alpha=.96,n=null,t=null,variation=.14,shape=0) {
    const k=!n?.length ? 1 : part==='terrain'
      ? .47+.38*Math.max(0,dot(n,moon))+.25*Math.max(0,dot(n,fill))
      : .72+.18*Math.max(0,dot(n,moon))+.14*Math.max(0,dot(n,fill));
    let rgb=shade(tint,k*(1+jitter()*variation));
    if (n) {
      const rim=.064*Math.max(0,dot(n,teal))**2;
      rgb[1]=clamp(rgb[1]+rim);
      rgb[2]=clamp(rgb[2]+rim*.91);
    }
    if (frostedBone) {
      const field=iceField(p);
      const freeze=.13+.33*clamp((field-.12)/.65);
      const value=rgb[0]*.26+rgb[1]*.51+rgb[2]*.23;
      rgb=mix([value*.94,value*1.04,value*1.13],
        [value*.89+.08,value*.91+.18,value*.96+.27],freeze).map(value=>clamp(value));
    }
    let s=typeof sig==='number'?[sig,sig,sig]:sig;
    if (part==='boss' && (joint===SKULL || joint===VEIL)) {
      p=mix(headAnchor,p,headScale);
      s=times(s,headScale);
    }
    points.push(...p,...s,...rgb,alpha);
    skin.push(joint); shapes.push(shape);
    if (n&&t) {
      const x=unit(t),y=unit(cross(n,x)),z=unit(cross(x,y));
      rotations.push(...frameQuaternion(x,y,z));
      normals.push(dot(n,x),dot(n,y),dot(n,z));
    } else {
      rotations.push(0,0,0,1);
      normals.push(...(n || [0,0,0]));
    }
  }
  function transformPoint(p,basis,local) {
    return add(p,add(times(basis[0],local[0]),add(times(basis[1],local[1]),times(basis[2],local[2]))));
  }
  function ellipsoid(p,radii,basis,color,detail=.035,skip=null) {
    const rows=Math.max(9,Math.ceil(Math.PI*radii[1]/detail)*2);
    for (let j=0;j<rows;j++) {
      const theta=Math.PI*(j+.5)/rows, level=Math.cos(theta),r=Math.sin(theta);
      const resolution=Math.max(7,Math.ceil(TAU*r*Math.max(radii[0],radii[2])/detail));
      for (let i=0;i<resolution;i++) {
        const a=TAU*(i+.48*(j%2))/resolution;
        const u=[r*Math.cos(a),level,r*Math.sin(a)];
        const local=u.map((v,k)=>v*radii[k]);
        if (skip?.(u,local)) continue;
        const world=transformPoint(p,basis,local);
        const n=unit(transformPoint([0,0,0],basis,u.map((v,k)=>v/radii[k])));
        const tangent=transformPoint([0,0,0],basis,[-Math.sin(a)*radii[0],0,Math.cos(a)*radii[2]]);
        splat(world,[detail*.63,detail*.63,detail*.22],typeof color==='function'?color(u,local):color,.96,n,tangent);
      }
    }
  }
  function tube(path,radius,detail,color,squash=1,alpha=.95) {
    let length=0,prev=path(0);
    for (let i=1;i<=16;i++) {const p=path(i/16);length+=Math.hypot(...sub(p,prev));prev=p;}
    const rows=Math.max(4,Math.ceil(length/detail));
    for (let j=0;j<=rows;j++) {
      const u=j/rows,p=path(u);
      const tangent=unit(sub(path(Math.min(1,u+.001)),path(Math.max(0,u-.001))));
      const guide=Math.abs(dot(tangent,Y))>.90?Z:Y;
      const side=unit(cross(tangent,guide)),up=unit(cross(side,tangent));
      const r=typeof radius==='function'?radius(u):radius;
      const count=Math.max(5,Math.ceil(TAU*r/detail));
      for (let i=0;i<count;i++) {
        const a=TAU*(i+.50*(j%2))/count, c=Math.cos(a),s=Math.sin(a);
        const n=unit(add(times(side,c),times(up,s/squash)));
        const point=add(p,add(times(side,r*c),times(up,r*s*squash)));
        splat(point,[detail*.70,detail*.68,detail*.27],typeof color==='function'?color(u,i,j):color,alpha,n,tangent);
      }
    }
  }
  function bones(a,b,r,detail=.026,tint=null) {
    const side=unit(cross(sub(b,a),Z));
    const color=tint??pick(boneTint);
    tube(t=>add(mix(a,b,t),times(side,.1*r*Math.sin(t*Math.PI))),v=>r*(.62+.38*Math.abs(Math.cos(Math.PI*v))**6),detail,color,.89);
    const axis=unit(sub(b,a)),perp=unit(cross(side,axis));
    for (const p of [a,b]) ellipsoid(p,[r*1.19,r*.84,r*.83],[side,axis,perp],color,detail*1.12);
  }
  function panel(path,width,detail,color,steps=34,rows=9) {
    for (let j=0;j<=steps;j++) {
      const t=j/steps,m=path(t),tangent=unit(sub(path(Math.min(1,t+.005)),path(Math.max(0,t-.005))));
      const side=unit(cross(tangent,[.1,.08,1]));
      const n=unit(cross(tangent,side));
      const r=width(t);
      for (let i=0;i<=rows;i++) {
        const u=i/rows*2-1;
        const rise=(.26*Math.cos(u*2.7)+.09*Math.sin(13*t+u*5))*r;
        const edge=Math.abs(u),a=edge>.91?.58:.93;
        const p=add(m,add(times(side,r*u),times(n,rise)));
        splat(p,[detail*(.70+.14*(1-edge)),Math.max(.009,1.05*r/rows),detail*.32],color(t,u),a,n,tangent,.19,edge>.76?1:0);
        if (edge>.85) splat(add(p,times(n,.007)),detail*.39,0x859091,.73,null,null,.28);
      }
    }
  }
  function cuboid(center,extent,basis,tints,detail=.077) {
    for (let axis=0;axis<3;axis++) for (const sign of [-1,1]) {
      const u=(axis+1)%3,v=(axis+2)%3;
      const rows=Math.ceil(extent[u]*2/detail),cols=Math.ceil(extent[v]*2/detail);
      for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
        const local=[0,0,0];
        local[axis]=sign*extent[axis];
        local[u]=extent[u]*(2*(i+.5+jitter()*.44)/rows-1);
        local[v]=extent[v]*(2*(j+.5+jitter()*.44)/cols-1);
        splat(transformPoint(center,basis,local),[detail*.63,detail*.63,detail*.22],pick(tints),.96,times(basis[axis],sign),basis[u],.14,1);
      }
    }
  }
  function ground(x,z) {
    const d=Math.hypot(x,z*.90);
    return -.025+.061*Math.sin(x*1.06+z*.70)*Math.sin(z*1.28-x*.35)+.10*Math.sin(d*1.9)*Math.max(0,Math.min(1,(d-2.8)/2.04));
  }
  function grave(x,z,h,yaw,slant,type) {
    const base=ground(x,z),orientation=axes(slant*.30,yaw,slant);
    const center=[x,base+.075,z];
    const stone=[0x4f5654,0x575e59,0x65706b,0x48524f,0x64645b];
    cuboid(center,[.54,.12,.43],orientation,stone,.085);
    const p=(u,v,w)=>transformPoint(center,orientation,[u,v,w]);
    const block=type===1?.41:.47;
    cuboid(p(0,h*.36,0),[block,h*.40,.12],orientation,stone,.057);
    if (type===1) {
      cuboid(p(0,h*.75,0),[.14,h*.36,.11],orientation,stone,.051);
      cuboid(p(0,h*.81,0),[.46,.096,.11],orientation,stone,.051);
    } else {
      ellipsoid(p(0,h*.75,0),[block,h*.25,.117],orientation,()=>pick(stone),.052,(u)=>u[1]<0);
      for (let i=0;i<4;i++) {
        const y=h*(.34+i*.074), w=.24-.024*i;
        tube(t=>p((2*t-1)*w,y+.006*Math.sin(t*11+i),.124),.012,.025,0x323d38);
      }
      tube(t=>p(.21*t-.12,h*(.45+.50*t),.124),.009,.017,0x2d3732);
    }
    for (let i=0;i<24;i++) {
      const y=ground(x+jitter()*.55,z+.28)+.12+rng()*.07;
      splat([x+jitter()*.69,y,z+.25+jitter()*.16],[.09,.029,.08],pick([0x4a5340,0x444638,0x555d46]),.67);
    }
  }
  function skull(p,s,basis,ghost=false,broken=false) {
    const P=(x,y,z)=>transformPoint(p,basis,[x*s,y*s,z*s]);
    const tint=ghost?[0x749d91,0x98bcb0,0x839893,0x66867d]:
      broken?[0x827d72,0xa59f94,0x686865,0xb5b0a5,0x7d7a73]:boneTint;
    const socket=(x,y)=>Math.abs((Math.abs(x)-.245)/(.168+.023*y))**2+((y-.045)/.174)**2<1;
    const nose=(x,y)=>Math.abs(x)<.076*(1+(y+.13))&&y<-.059&&y>-.265+Math.abs(x)*.62;
    ellipsoid(P(0,.105,-.050),[.505*s,.550*s,.375*s],basis,(u,l)=>{
      const grain=Math.sin(l[0]*67+l[1]*173)*Math.sin(l[1]*217-l[2]*44);
      if (u[2]>.5&&grain>.68) return ghost?0x597789:0xa0927d;
      return pick(tint);
    },Math.max(.022,s*.043),(u,l)=>{
      const cutoff=.175-.086*u[2]+.057*u[0]+.019*Math.sin(u[2]*18+u[0]*22);
      return broken&&u[1]>cutoff||u[2]>.49&&(socket(l[0]/s,l[1]/s+.105)||nose(l[0]/s,l[1]/s+.105));
    });
    for (const sign of [-1,1]) {
      const S=(x,y,z)=>P(sign*x,y,z);
      ellipsoid(S(.235,.035,.207),[.172*s,.150*s,.035*s],basis,0x111a20,Math.max(.016,s*.032));
      tube(t=>S(.10+.303*t,.100+.127*Math.sin(Math.PI*t)+.038*t,.303-.035*t),.047*s,Math.max(.018,s*.035),()=>pick(tint),.82);
      tube(t=>S(.10+.335*t,-.074-.056*Math.sin(Math.PI*t)-.022*t,.317-.088*t),.038*s,Math.max(.018,s*.035),()=>pick(tint),.79);
      ellipsoid(S(.339,-.196,.104),[.105*s,.109*s,.106*s],basis,()=>pick(tint),Math.max(.018,s*.04));
      const glint=ghost?0x9efed2:0xb8ffdc;
      const dark=ghost?0x589d92:0x5ba38e;
      if (!broken) {
        splat(S(.234,.052,.248),[s*.030,s*.021,s*.026],dark,.82);
        splat(S(.233,.060,.250),[s*.012,s*.012,s*.013],glint,.98);
      }
      if (s>.33) {
        tube(t=>S(.32-.09*t,-.60+.36*t,-.02+.195*t),.056*s,Math.max(.021,s*.04),()=>pick(tint),.83);
        tube(t=>S(.036+.30*t,-.64+.10*t,.236-.236*t*t),.058*s,Math.max(.021,s*.04),()=>pick(tint),.85);
      }
    }
    ellipsoid(P(0,-.151,.252),[.080*s,.107*s,.037*s],basis,0x151e20,Math.max(.014,s*.031));
    ellipsoid(P(0,-.385,.197),[.280*s,.101*s,.087*s],basis,0x141d20,Math.max(.018,s*.037));
    tube(t=>P(.25*(2*t-1),-.350+.051*(2*t-1)**2,.294-.087*(2*t-1)**2),.034*s,Math.max(.020,s*.04),()=>pick(tint));
    for (let i=-3;i<=3;i++) for (let row=0;row<2;row++) {
      if (s<.33&&row===1) continue;
      const u=i/3,y=row?-.476+.039*u*u:-.367+.039*u*u;
      const pos=P(u*.219,y,.309-.099*u*u);
      cuboid(pos,[s*.022,s*(row?.038:.043),s*.022],basis,tint,Math.max(.015,s*.040));
    }
    if (broken) {
      const rim=t=>{
        const a=t*TAU,x=Math.cos(a),z=Math.sin(a);
        return P(.498*x,.199-.047*z+.031*x+.0105*Math.sin(z*18+x*22),.371*z-.05);
      };
      tube(rim,s*.024,s*.027,()=>pick([0x9d978c,0x6f6b64,0xa6a39a,0xcac0ad]));
      ellipsoid(P(0,.15,-.052),[.47*s,.037*s,.347*s],basis,()=>pick([0x242729,0x343338,0x393631]),s*.032);
      for (let i=0;i<1300;i++) {
        const r=.89*Math.sqrt(rng()),a=rng()*TAU,rib=Math.sin(a*7+r*21)**2;
        const x=.473*r*Math.cos(a),z=.355*r*Math.sin(a)-.05;
        const h=.154+.018*rib+.034*r**4+rng()*.024;
        splat(P(x,h,z),s*(.009+rng()*.012),pick([0x544e45,0x6c6555,0x777368,0x413c35,0x8c8270]),.93);
      }
      for (const sign of [-1,1]) {
        for (let i=0;i<4;i++) {
          tube(t=>P(sign*(.34+.007*i-.045*t+.014*Math.sin(t*7.9+i)),
            .153-.433*t,.238-.025*i+.057*Math.sin(t*2.7)),s*.007,s*.018,0x373734,.64);
        }
      }
    }
  }
  function deathFace(basis) {
    const p=skullPivot,P=(x,y,z)=>transformPoint(p,basis,[x,y,z]);
    const colors=[0xbab39a,0xd1c9b2,0xa8a290,0xc0bca7,0xb3af99];
    const ridge=[0xbab39a,0xd1c9b2,0xc0bca7,0xb3af99];
    // Skull cross sections narrow at the temples, hollow cheeks, and jaw hinge.
    const profile=[
      [-.50,.095,.16,.12],[-.47,.147,.206,.122],[-.41,.211,.232,.089],[-.31,.246,.233,.044],
      [-.22,.243,.226,.003],[-.12,.256,.240,-.006],[-.02,.332,.290,-.027],[.09,.333,.295,-.036],
      [.17,.316,.311,-.028],[.25,.331,.337,-.031],[.36,.282,.312,-.022],[.43,.189,.244,-.022],[.47,.035,.080,-.023]
    ];
    function surface(y,a) {
      let end=1;
      while (end<profile.length-1 && y>profile[end][0]) end++;
      const next=profile[end],last=profile[end-1],prev=profile[Math.max(0,end-2)],after=profile[Math.min(profile.length-1,end+1)];
      const step=next[0]-last[0],t=clamp((y-last[0])/step),t2=t*t,t3=t2*t;
      const smooth=i=>(2*t3-3*t2+1)*last[i]+(t3-2*t2+t)*step*(next[i]-prev[i])/(next[0]-prev[0])
        +(-2*t3+3*t2)*next[i]+(t3-t2)*step*(after[i]-last[i])/(after[0]-last[0]);
      return [smooth(1)*Math.cos(a),y,smooth(2)*Math.sin(a)+smooth(3)];
    }
    function socket(x,y) {
      return ((Math.abs(x)-.163)/.110)**2+((y-.056-.09*(Math.abs(x)-.163))/.081)**2;
    }
    function nasal(x,y) {
      return y<.015&&y>-.194&&Math.abs(x)<.066*Math.sin((y+.194)/.209*Math.PI)**.72;
    }
    function mouth(x,y) {
      return (x/.171)**2+((y+.297-.048*(x/.171)**2)/.085)**2;
    }
    for (let j=0;j<93;j++) {
      const y=-.497+.968*j/92;
      const count=Math.max(16,Math.ceil(TAU*Math.abs(surface(y,0)[0])/.013));
      for (let i=0;i<count;i++) {
        const a=TAU*(i+.48*(j%2))/count,[x,Y,z]=surface(y,a);
        const front=Math.sin(a)>.28,eye=socket(x,Y),lips=mouth(x,Y);
        if (front&&(eye<1||lips<1||nasal(x,Y))) continue;
        const n=unit(cross(sub(surface(y+.001,a),surface(y-.001,a)),sub(surface(y,a+.001),surface(y,a-.001))));
        const tangent=unit(sub(surface(y,a+.001),surface(y,a-.001)));
        const scar=Math.sin(x*125+y*18+2.35*Math.sin(y*24+z*13))*Math.sin(z*22-y*30);
        const shade=front&&eye<1.53?0x969789:front&&lips<1.38?0x929184:scar>.55?0x939183:pick(colors);
        const normal=unit(transformPoint([0,0,0],basis,n));
        splat(P(x,Y,z),[.013,.011,.005],shade,.98,normal,transformPoint([0,0,0],basis,tangent),.26);
      }
    }
    // The fossil-dark cavities reveal the separate milky eyes and carved orbital rims.
    for (const sign of [-1,1]) {
      const S=(x,y,z)=>P(sign*x,y,z);
      ellipsoid(S(.157,.049,.182),[.113,.081,.038],basis,0x23252a,.020);
      const eyeOutline=t=>{
        const a=t*TAU,x=.163+.086*Math.cos(a),y=.054+.050*Math.sin(a)*(1-.14*Math.cos(a))+.085*(x-.163);
        return S(x,y,.237+.011*Math.sin(a)-.035*(Math.abs(x-.16)/.10)**2);
      };
      ellipsoid(S(.157,.055,.22),[.076,.042,.034],basis,(u)=>u[1]<-.21?0x97b1c2:0xd9f4ff,.012);
      tube(eyeOutline,.010,.012,()=>pick([0x666d6a,0x9eaaa5,0x9a9c92,0xb7bbb0]),.71);
      tube(t=>S(.051+.254*t,.107+.075*Math.sin(t*2.72),.259-.079*t*t),t=>.027+.009*Math.sin(t*Math.PI),.013,()=>pick(ridge),.77);
      tube(t=>S(.062+.243*t,-.029-.048*Math.sin(t*3.09),.253-.060*t*t),t=>.020+.006*Math.sin(t*Math.PI),.014,
        ()=>pick([0xc2c3b9,0xa6a6a0,0x8a908e]),.79);
      tube(t=>S(.153+.138*Math.sin(t*3.05),-.109-.061*t,.264-.067*Math.sin(t*2.44)),.035,.015,()=>pick(ridge),.74);
      tube(t=>S(.022+.036*t,.127-.289*t,.321-.058*t+.008*Math.sin(t*6)),t=>.021+.014*Math.sin(t*Math.PI),.014,()=>pick(ridge),.82);
      for (let k=0;k<4;k++) {
        tube(t=>S(.205+.024*k+.060*Math.sin(t*2.88)-.069*t,
          -.111-.295*t+.013*k,.261-.055*Math.sin(t*3.32)-.018*k),
        t=>.010+.006*Math.sin(t*3.14),.014,()=>pick([0x8b908a,0x91968f,0x9d9f98,0xb6b8aa]),.77);
      }
      tube(t=>S(.10+.139*Math.sin(t*2.00),-.456+.265*t,.284-.124*t),t=>.023-.008*t,.014,()=>pick(ridge),.70);
      for (let k=0;k<4;k++) {
        tube(t=>S(.047+.064*k+.027*Math.sin(t*3.8),.169+.135*t,.296-.032*k+.023*Math.sin(t*4.9+k)),
          t=>.009+.006*Math.sin(t*2.5),.016,()=>pick(colors),.73);
      }
    }
    ellipsoid(P(0,-.093,.204),[.064,.099,.042],basis,0x181b1e,.018);
    ellipsoid(P(0,-.293,.162),[.172,.092,.057],basis,0x181c1e,.018);
    for (let i=0;i<10;i++) {
      const u=(i-4.5)/4.5,x=u*.156,y=-.270+.047*u*u,z=.254-.060*u*u;
      const tint=i%2===0?0xc0bdb0:0xa8aaa1, skew=(i%3-1)*.07;
      ellipsoid(P(x,y+.011*Math.cos(i),z),[.014,.028-.006*Math.abs(u),.022],
        axes(.08,.14*u,skew),tint,.012);
      ellipsoid(P(x*.92,y-.068+.012*u*u,z-.010),[.013,.023,.019],
        axes(-.04,.15*u,-skew),tint,.012);
    }
    for (const side of [-1,1]) {
      tube(t=>P(side*(.023+.14*t),-.366+.047*t**2,.262-.054*t*t),.013,.014,()=>pick(ridge),.76);
    }
  }
  function ribcage(anchor,s,basis,pale=boneTint) {
    const P=(x,y,z)=>transformPoint(anchor,basis,[x*s,y*s,z*s]);
    tube(t=>P(.035*Math.sin(t*4.4),.15-.91*t,-.177),s*.067,s*.036,pick(pale));
    for (let i=0;i<10;i++) ellipsoid(P(.022*Math.sin(i),.18-.092*i,-.202),[s*.090,s*.048,s*.070],basis,pick(pale),s*.047);
    for (let i=0;i<7;i++) {
      const f=i/6,r=.30+.23*Math.sin((.10+.76*f)*Math.PI);
      const y=.035-.117*i;
      for (const sign of [-1,1]) tube(t=>P(sign*(.065+r*Math.sin(t*2.93)),y-.13*Math.sin(t*1.55),-.17+.46*(1-Math.cos(t*Math.PI))*.50),
        u=>s*(.035-.016*u), s*.031,()=>pick(pale),.76);
    }
    tube(t=>P(0,-.12-.62*t,.281-.026*t),s*.048,s*.028,pick(pale));
  }
  function torsoSkeleton(p,s,yaw,emerging=false) {
    const basis=axes(.08,yaw,emerging?.16:-.048),P=(x,y,z)=>transformPoint(p,basis,[x*s,y*s,z*s]);
    ribcage(P(0,.66,0),.74*s,basis);
    skull(P(-.065,1.08,-.035),.33*s,basis);
    for (const sign of [-1,1]) {
      const a=P(.38*sign,.68,.01),b=P(.65*sign,.43,.21),c=P(.87*sign,.23,.49);
      bones(a,b,s*.048,s*.026);
      bones(b,c,s*.037,s*.024);
      for (let i=0;i<4;i++) bones(c,P((.98+i*.033)*sign,.20-i*.022,.54+i*.022),s*.012,s*.019);
      bones(P(.06*sign,.61,-.09),a,s*.037,s*.023);
    }
  }

  if (part==='mist') {
    // Low coherent banks curl and expand as their independent lifetimes carry them upward.
  
    for(let i=0;i<mistOrigins.length;i++){
      joint=i;
      const [x0,z0]=mistOrigins[i];
      for(let k=0;k<146;k++){
        const strand=k%5, along=jitter()*2, cloud=Math.sqrt(Math.max(0,1-along*along));
        const x=x0+along*(1.12+i%4*.125),zz=z0+jitter()*.57*cloud+.22*Math.sin(along*4.4+strand*1.5);
        const y=ground(x,zz)+.046+(rng()**2*.16+.028*strand)*cloud;
        const s=(.21+rng()*.29)*(.64+.36*cloud);
        splat([x,y,zz],[s*1.7,s*(.36+.08*strand),s*.77],pick([0x929e9f,0x849798,0x819093,0x9ea9ac,0x95a3a6]),
          (.026+rng()*.036)*(.54+.46*cloud));
      }
    }
  
    for(let i=0;i<4;i++){
      joint=mistOrigins.length+i;
      for(let k=0;k<112;k++){
        const a=TAU*rng(),r=.59+rng()*5.28,x=r*Math.cos(a),z=r*Math.sin(a);
        const y=.039+rng()**2*(1.23+i*.27);
        const s=.015+rng()*.033;
        splat([x,y,z],[s,s*1.65,s],pick([0x879385,0x8d9982,0xb0a38b]),.20+rng()*.38);
      }
    }
    return {shapes:Uint8Array.from(shapes),fragments,points:new Float32Array(points),skin:new Float32Array(skin),rotations:new Float32Array(rotations),
      normals:new Float32Array(normals),jointCount:16,animate:pose};
  }
  if (part==='terrain') {
    // Distinct soft-edged ground plane and two decayed paths, with sparse silhouettes behind it.
    for (let i=0;i<22000;i++) {
      const x=jitter()*28,z=jitter()*26;
      const d=Math.hypot(x,z*.82);
      const path=Math.min(Math.abs(x-.42*Math.sin(z*.7)),Math.abs(z-2.66+.28*Math.sin(x*.76)));
      const tint=d>8?pick([0x252f30,0x293534,0x2f3937]):path<.83?pick([0x53534c,0x494e47,0x52534e,0x434942]):pick(groundTint);
      splat([x,ground(x,z),z],[d>7?.18:.105,d>7?.18:.105,.016],tint,.94,Y,X,.28);
    }
    for(let i=0;i<850;i++) {
      const x=jitter()*15,z=jitter()*14;
      const p=[x,ground(x,z)+.022,z];
      const s=.05+rng()*.12;
      if (Math.abs(x)<.79&&z>-.8&&z<5.34) {
        const xTile=Math.round((x+.05)*3.7)/3.7;
        const zTile=Math.round(z*3.1)/3.1;
        const bump=.031*Math.sin(xTile*55+zTile*39);
        splat([x,ground(x,z)+.047+bump,z],[.092,.073,.016],pick([0x5c5b50,0x5b625b,0x484d47]),.93,Y,X,.14,1);
      } else splat(p,[s*.82,s*.68,s*.19],pick([0x4d5246,0x545848,0x53594e]),.91,Y,X);
    }
    for(const [x,z,h,y,s,t] of [
      [-3.35,.20,1.40,.19,-.12,0],[3.81,.20,1.23,-.33,.18,0],[-4.83,1.8,1.01,.53,.06,1],[4.75,2.51,.99,.14,-.25,1],
      [-2.4,-1.83,1.4,-.15,-.13,1],[3.16,-2.62,1.37,.19,.14,1],[-3.61,-2.24,1.36,-.13,.14,0],[4.37,-2.01,1.09,-.34,.12,0],
      [-1.47,-3.39,1.09,.10,.10,0],[1.34,-3.25,.84,-.23,-.14,0],[-4.77,-4.26,1.54,.16,-.10,1],[4.82,-4.79,1.29,.34,.09,0],
      [-5.98,-1.04,1.53,.39,-.06,0],[6.1,-.82,1.47,-.68,.22,1],[1.31,4.67,.67,.10,.52,0],[-2.57,4.47,.56,.58,-.52,0]
    ])grave(x,z,h,y,s,t);
    // Iron fence and a broken arched gate behind the raised center.
    for(let i=0;i<3;i++)for(let j=0;j<2;j++) {
      const sign=j===0?-1:1, x=sign*(2.14+i*1.68),z=-4.92+i*.047,y=ground(x,z)+.68;
      cuboid([x,y,z],[.21,.68,.19],[X,Y,Z],[0x434b47,0x505750,0x5d6359],.082);
      cuboid([x,y+.68,z],[.27,.065,.25],[X,Y,Z],[0x58635a,0x5f655d],.069);
      if(i===2)continue;
      for(let k=1;k<=8;k++) {
        const XX=x+sign*k*.181;
        tube(t=>[XX+(.028*Math.sin(k*7))*t,ground(XX,z)+.109+t*(.96+.16*Math.sin(k*.7)),z],.025,.072,pick([0x2c3638,0x3d4746,0x525b50]));
      }
      for(const level of [.38,.82])tube(t=>[x+sign*t*1.68,ground(x,z)+level,z+.048*t],.026,.061,0x394342);
    }
    for(const side of [-1,1]){
      const p=[side*1.14,.03,-5.06];
      cuboid(add(p,[0,.90,0]),[.18,.9,.20],[X,Y,Z],[0x46504b,0x59645b,0x64675a],.082);
      for(let i=0;i<5;i++) {
        const a=.1+i*.12;
        tube(t=>[side*(1.13-1.13*Math.sin(t*a*3.15)),1.78+.98*Math.sin(t*a*2.02),-5.06],.049,.055,0x505952);
      }
    }
    // Bare elder branches frame the silhouette without obscuring the playable strip.
    for (const [x,z,h] of [[-5.43,-3.73,3.28],[5.49,-4.76,3.79],[-7.40,-1.70,4.74],[7.54,-2.9,4.23],[-3.78,-7.22,3.91],[4.55,-8.33,4.63]]) {
      const y=ground(x,z), bend=jitter()*.38;
      const trunk=t=>[x+bend*t+Math.sin(t*4.3)*.10,y+h*t,z+.29*t*t];
      tube(trunk,u=>.20*(1-u)**1.35+.027,.073,()=>pick([0x343834,0x3e4037,0x464941,0x343f3b]));
      for(let i=0;i<8;i++){
        const branch=trunk(.39+i*.071);
        const ang=i*2.31, reach=.42+rng()*.74;
        const crown=add(branch,[Math.cos(ang)*reach,.36+rng()*.45,Math.sin(ang)*reach]);
        tube(t=>add(mix(branch,crown,t),[.08*Math.sin(t*3),-.14*Math.sin(t*3),0]),v=>.069*(1-v)+.014,.064,0x424a40);
        for(let k=0;k<2;k++){
          const p=mix(branch,crown,.41+.30*k), twig=add(crown,[jitter()*.41,.18+rng()*.39,jitter()*.57]);
          tube(t=>mix(p,twig,t),v=>.027*(1-v)+.012,.075,0x3d4742);
        }
      }
    }
    for(let i=0;i<320;i++) {
      const x=jitter()*14,z=jitter()*12;
      if(Math.abs(x)<1.17&&z>-.8&&z<5.35)continue;
      const y=ground(x,z)+.023;
      for(let k=0;k<6;k++){
        const ang=rng()*TAU,len=.03+rng()*.17;
        for(let j=1;j<=4;j++){
          const t=j/4;
          splat([x+Math.cos(ang)*len*t*t,y+len*t,z+Math.sin(ang)*len*t*t],[.016,.031,.015],pick([0x535a47,0x405246,0x454738,0x626046]),.67);
        }
      }
    }

    // Fallen bones and markers on the graveyard floor. Separate actors below are raised by an attack.
    torsoSkeleton([-3.73,ground(-3.73,2.17)-.18,2.17],.89,.72,true);
    torsoSkeleton([3.68,ground(3.68,2.58)-.23,2.58],.94,-.66,true);
    for (const [x,z,s,a] of [[-1.54,2.20,.20,1.07],[1.76,3.61,.20,-.61],[-3.10,3.97,.23,.13],[2.11,-.72,.19,-1.17],[-2.21,-.85,.19,1.44],[-4.83,-.06,.22,-.34]]) {
      const p=[x,ground(x,z)+.14,z];
      skull(p,s,axes(.35,a,.22));
      const q=add(p,[.31,.014,.20]);
      bones(q,add(q,[.29,-.036,-.32]),.029,.034);
    }
    for(const x of [-2.70,2.66]){
      const z=3.12,y=ground(x,z);
      cuboid([x,y+.19,z],[.14,.18,.14],[X,Y,Z],[0x454a42,0x53574c],.052);
      for(let k=0;k<4;k++){
        const p=[x+jitter()*.24,y+.28,z+jitter()*.24];
        tube(t=>add(p,[.019*Math.sin(t*3),.17*t,0]),.039,.044,0x776a51);
        for(let i=0;i<7;i++)splat(add(p,[jitter()*.035,.16+i*.011,jitter()*.035]),[.026,.042,.026],i<4?0xf9bd72:0xea8754,.66);
        splat(add(p,[0,.21,0]),[.14,.12,.14],0xe9a560,.060);
      }
    }
      for(let i=0;i<1180;i++){
      const x=jitter()*28,z=-10.3-rng()*4.1,y=.32+rng()**1.65*5.25;
      const wave=Math.sin(x*.45+y*.87)+.3*Math.sin(x*1.03-y*2.7);
      if(wave>.49&&rng()<.76)continue;
      const s=.24+rng()*.86;
      splat([x,y,z],[s*1.50,s*.44,s*.70],pick([0x4c6066,0x596c73,0x3e555a,0x5c6e71]),.033+rng()*.055);
    }
    for(const [x,z,height,s] of [[-8.3,-7.10,5.75,-1],[-5.7,-8.2,5.02,1],[6.79,-7.22,5.63,1],[7.95,-9.13,5.38,-1]]){
      const from=[x,ground(x,z),z];
      tube(t=>add(from,[s*.25*t+.15*Math.sin(t*7),height*t,.3*t*t]),q=>.19*(1-q)+.012,.12,0x253234);
      for(let i=0;i<7;i++){
        const a=add(from,[s*.25*(.29+i*.09),height*(.35+i*.078),.05]);
        const d=(i%2===0?-1:1)*(.58+rng()*.76),climb=.48+rng()*.02;
        tube(t=>add(a,[d*t,climb*t+.83*t*t,.07*t]),q=>.049*(1-q)+.01,.12,0x243134);
      }
    }
    return {shapes:Uint8Array.from(shapes),fragments,points:new Float32Array(points),skin:new Float32Array(skin),rotations:new Float32Array(rotations),
      normals:new Float32Array(normals),jointCount:1,animate:pose};
  }

  // Pass 1: the spiraling ash column and its loose, layered funeral cloth.
  joint=EYE;
  for(let i=0;i<1900;i++){
    const t=rng(),a=rng()*TAU,r=(.19+.57*(1-t)**1.13)*(.32+.68*rng());
    const p=[.20*Math.sin(t*4)+r*Math.sin(a+t*7),.20+t*2.31,.06+r*Math.cos(a+t*7)];
    const shade=pick([0x3d494b,0x536468,0x657476,0x526561,0x495b60]);
    const s=.026+rng()*.084;
    splat(p,[s,s*1.77,s],shade,.30+rng()*.28,null,null,.32);
  }
  for(let i=0;i<8;i++){
    joint=TENDRIL+i;
    const a=TAU*i/8,phase=i*1.76;
    panel(t=>{
      const r=.26+.36*t+.68*t*t,angle=a+1.9*t+.45*Math.sin(t*2.1+phase);
      return add([.067*Math.sin(t*7),2.72-2.58*t,.13+.10*Math.sin(t*3)],times(radial(angle),r));
    },t=>.053+(.143+.021*(i%3))*Math.sin(Math.PI*t)**.54,.037,
    (t,u)=>{
      if(Math.abs(u)>.77)return 0x72817e;
      return pick(shroudTint);
    },71,13);
    for(let k=0;k<49;k++){
      const t=k/48,angle=a+1.9*t+.45*Math.sin(t*2.1+phase);
      const trail=add([.068*Math.sin(t*7),2.73-2.52*t,.13],times(radial(angle),.27+.34*t+.63*t*t));
      splat(trail,[.013,.044,.019],0x819992,.46);
    }
  }
  for(let i=0;i<4;i++){
    joint=TENDRIL+i;
    skull([-.34+i*.21,.65+i*.37,.63-.08*i],.146+(i%2)*.028,axes(.06,.64+i*.49,.16),true);
  }
  const anatomyParts={trunk:RIBS,left:LEFT,right:RIGHT,leftHand:LEFT_HAND,rightHand:RIGHT_HAND};
  frostedBone=true;
  // Each emitted rib, vertebra, phalanx and long bone is one fracture island.
  function fragment(emit) {
    return (...args)=>{
      const start=skin.length;
      emit(...args);
      if(skin.length>start) fragments.push({start,end:skin.length,joint});
    };
  }
  buildAnatomy({bone:fragment(bones),tube:fragment(tube),ellipsoid:fragment(ellipsoid),axes,setPart:part=>{joint=anatomyParts[part];}});
  // The head is a carved cavity mesh sampled into oriented Gaussians.
  joint=SKULL;
  const skullAxes=axes(-.075,.035,.026);
  const craniumStart=skin.length;
  deathFace(skullAxes);
  frostedBone=false;
  const K=(x,y,z)=>transformPoint(skullPivot,skullAxes,[x,y,z]);
  // The broad iron diadem has a double beaded rim and tall asymmetric peaks.
  const iron=[0x4e5053,0x73767a,0x82858a,0x7c7e80,0x585a5c,0x909290];
  const peakAngles=[.32,.93,1.52,2.18,2.78,3.74,4.71,5.51],peakHeights=[.32,.61,.45,.52,.33,.13,.21,.14];
  const belt=(a)=>.211+.047*Math.abs(Math.cos(a))+.012*Math.sin(2*a);
  const crownPoint=(a,y)=>K((.365+.014*y)*Math.cos(a),y,(.342+.049*y)*Math.sin(a)-.036);
  const crownHeight=a=>{
    for (let k=0;k<peakAngles.length;k++) {
      const gap=Math.min(Math.abs(a-peakAngles[k]),TAU-Math.abs(a-peakAngles[k]));
      if (gap<.27) return .076+peakHeights[k]*(1-gap/.27)**1.39;
    }
    return .076;
  };
  for (let i=0;i<208;i++) {
    const a=TAU*i/208,base=belt(a),h=crownHeight(a),n=[Math.cos(a),.04,Math.sin(a)];
    for (let y=base+.016;y<base+h;y+=.016) {
      const v=(y-base)/h, curved=(.029+.035*Math.max(0,Math.sin(a)))*v*v;
      const p=add(crownPoint(a,y),times(n,curved)),edge=y-base>h-.024;
      splat(p,[.0135,.015,.0065],edge?0xa4a8a8:pick(iron),.98,n,[-Math.sin(a),0,Math.cos(a)],.38,1);
      splat(sub(p,times(n,.018)),.013,0x4a4b4d,.95,n);
    }
  }
  for (const lift of [0,.054]) {
    tube(t=>crownPoint(t*TAU,belt(t*TAU)+lift),.014,.016,
      ()=>pick([0x898d8e,0xb7bbb9,0x777a78,0x818583]),.73);
  }
  for (let k=0;k<peakAngles.length;k++) {
    const a=peakAngles[k],h=crownHeight(a);
    tube(t=>add(crownPoint(a,belt(a)+.045+(h-.045)*t),times(radial(a),(.029+.035*Math.max(0,Math.sin(a)))*t*t)),
      t=>.012-.007*t,.015,()=>pick([0x8b908e,0x9ea0a0,0x636869]),.75);
  }
  for (let i=0;i<23;i++) {
    const a=.31+i*.113;
    const p=add(crownPoint(a,belt(a)+.028),times(radial(a),.016));
    ellipsoid(p,[.014,.015,.013],skullAxes,i%3===0?0xa2a39b:0x616664,.016);
  }
  fragments.push({start:craniumStart,end:skin.length,joint:SKULL});
  joint=VEIL;
  const hairTints=[0xbabebd,0xcbd0cc,0xa9b1b2,0xd4dad8,0xa2a8a7,0xa0a5a6,0xc2cacc,0x858e91];
  ellipsoid(K(0,.177,-.081),[.367,.365,.303],skullAxes,
    ()=>pick([0x969d9c,0xc6cdca,0x9ba3a2,0xaeb5b3]),.024,
    (u)=>u[2]>.07&&Math.abs(u[0])<.77&&u[1]<.84);
  // Hair flows from the scalp in separate locks; lighter leading strands outline the face.
  for (let lock=0;lock<35;lock++) {
    const angle=TAU*lock/35,front=Math.sin(angle)>.1;
    if (front&&Math.abs(Math.cos(angle))<.61) continue;
    const side=Math.sign(Math.cos(angle)),phase=lock*.93,length=1.38+rng()*.52;
    const x=Math.cos(angle),z=Math.sin(angle);
    for (let strand=0;strand<12;strand++) {
      const jitterX=jitter()*.057,jitterZ=jitter()*.062,shift=jitter()*.20;
      const strandPath=t=>{
        const swing=.038*Math.sin(phase+t*8.6)+.025*Math.sin(t*25.3+strand);
        const bulge=.29+.18*Math.sin(t*2.65)+.06*t;
        const f=.24+(z>0?.11:.13)*Math.sin(t*2.2);
        return K(x*bulge+side*(.015+.05*t)+t*swing+jitterX,
          .42-(length+shift)*t+.041*Math.sin(t*4+phase),
          -.08+z*f+(front?.17:-.05)*t+.046*Math.sin(t*6.92+phase)+jitterZ);
      };
      const c=pick(hairTints);
      for (let j=0;j<90;j++) {
        const t=j/90;
        const d=strandPath(t),norm=unit([x,.24*Math.cos(t*2.9),z]), tangent=unit(sub(strandPath(t+.004),d));
        const brush=j>74?Math.max(.32,1-(j-74)*.035):1;
        splat(d,[.015,.0095*brush,.005],c,(front?.94:.85)*brush,norm,tangent,.13);
      }
    }
  }
  // Torn side and back cloth leave the breastbone and the rib openings visible.
  joint=RIBS;
  for (const side of [-1,1]) {
    const {shoulder:p}=arms[side<0?0:1];
    const plate=axes(.08,-side*.22,side*.26);
    skull(add(p,[side*.02,.136,.096]),.162,plate);
    for (let i=0;i<3;i++) panel(t=>[side*(.54-i*.09+(.11+i*.09)*t),3.29-1.56*t,
      .08-.27*Math.sin(t*Math.PI*.71)-i*.072],t=>.09+.035*t,.026,
      (t,u)=>Math.abs(u)>.76?0x737879:pick(shroudTint),64,9);
  }
  function chain(path,links) {
    for (let i=0;i<links;i++) {
      const t=(i+.5)/links,p=path(t),along=unit(sub(path(t+.01),path(t-.01)));
      const turn=unit(cross(along,Z));
      const across=unit(add(times(turn,i%2===0?.89:-.34),times(Z,i%2===0?.46:.94)));
      tube(v=>add(p,add(times(along,.035*Math.cos(v*TAU)),times(across,.021*Math.sin(v*TAU)))),
        .007,.011,()=>pick([0x2d3031,0x777a77,0x464a49,0x626662]),.92);
    }
  }
  chain(t=>[(2*t-1)*.579,3.30-.36*Math.sin(t*Math.PI)**.98,.37+.11*Math.sin(t*Math.PI)],29);
  for (const s of [-1,1]) {
    chain(t=>[s*(.582+.049*t+.055*Math.sin(t*3.4)),3.288-.91*t,.368-.093*t+.031*Math.sin(t*6.4)],20);
  }
  for (let i=0;i<3;i++){
    joint=GHOST+i;
    const p=ghostPlaces[i];
    skull(p,[.328,.363,.300][i],axes(.07,-.20+i*.18,i*.06),true);
    for(let k=0;k<64;k++){
      const t=rng(),a=TAU*rng(),r=.14*(1-t);
      splat(add(p,[r*Math.cos(a)+.26*t*t,.10+t*.61,r*Math.sin(a)-.16*t]),[.032,.073,.031],pick([0x557670,0x87a9a0,0x6c9c8c]),.07+rng()*.10);
    }
  }
  return {shapes:Uint8Array.from(shapes),fragments,points:new Float32Array(points),skin:new Float32Array(skin),rotations:new Float32Array(rotations),
    normals:new Float32Array(normals),jointCount:JOINTS,animate:pose};
}
