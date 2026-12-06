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
const shroudTint=[0x535d62,0x5e686b,0x485355,0x676e70,0x505c5b];
const root=[0,1.18,.04], skullPivot=[-.03,3.97,.23];
const headScale=.86, headAnchor=[-.03,3.60,.11];
const handJoints=[[LEFT,LEFT_HAND],[RIGHT,RIGHT_HAND]];
const ghostPlaces=skullOffsets.map(offset=>add(castingPalm,offset));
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
function pose(time,out,fold,fx,clip='intro') {
  const {wake,strike,lift,death}=actionState(time,clip);
  const t=time, breathe=.042*Math.sin(t*1.63), sway=.09*Math.sin(t*.73);
  const bodyDrop=-(1-wake)*4.00-death*2.83;
  const drift=[sway+death*.18,bodyDrop+breathe,death*.30+strike*.23];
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
    const z=sign*(sway*.36 + lift*(sign<0?.43:.34)-strike*(sign<0?.17:.30));
    const armAxes=axes(-.04+Math.sin(t*1.12+j)*.035-strike*(sign<0?.44:.37)-lift*.14,
      sway*.29+strike*(sign<0?-.22:.08),z);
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
    const cast=add(hover,[strike*(1.25+i*.26),strike*.14,strike*(1.67-i*.17)]);
    put(out,GHOST+i,axes(.05*Math.cos(t+i),Math.sin(t*.92+i*2)*.30-.12,.13*Math.sin(t*1.1+i)),
      ghostPlaces[i],cast,apparition);
  }
  for (let i=0;i<8;i++) {
    const p=[0,1.38+i*.12,.07], v=t*.91+i*1.09;
    const dest=add(rootPose(p),[.10*Math.sin(v), .032*Math.cos(v*1.5),.05*Math.cos(v)]);
    put(out,TENDRIL+i,axes(.09*Math.sin(v),.13*Math.cos(v),.054*Math.sin(v*.73)),p,dest,dissolve);
  }

}

export function buildScene() {
  let seed=294132;
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const jitter=()=>rng()-.5;
  const pick=a=>a[Math.floor(rng()*a.length)];
  const points=[],skin=[],rotations=[],normals=[];
  let joint=0;
  let frostedBone=false;
  const iceField=p=>.50*Math.sin(p[0]*26+p[1]*16)*Math.cos(p[2]*18-p[1]*20)+
    .29*Math.sin(p[0]*64-p[1]*59+p[2]*45)+.21*Math.sin(p[2]*112+p[1]*85);
  function splat(p,sig,tint,alpha=.96,n=null,t=null,variation=.14) {
    const k=n?.length ? .72+.18*Math.max(0,dot(n,moon))+.14*Math.max(0,dot(n,fill)) : 1;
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
    if (joint===SKULL || joint===VEIL) {
      p=mix(headAnchor,p,headScale);
      s=times(s,headScale);
    }
    points.push(...p,...s,...rgb,alpha);
    skin.push(joint);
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
        splat(p,[detail*(.70+.14*(1-edge)),Math.max(.009,1.05*r/rows),detail*.32],color(t,u),a,n,tangent,.19);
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
        splat(transformPoint(center,basis,local),[detail*.63,detail*.63,detail*.22],pick(tints),.96,times(basis[axis],sign),basis[u]);
      }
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
  buildAnatomy({bone:bones,tube,ellipsoid,axes,setPart:part=>{joint=anatomyParts[part];}});
  // The head is a carved cavity mesh sampled into oriented Gaussians.
  joint=SKULL;
  const skullAxes=axes(-.075,.035,.026);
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
      splat(p,[.0135,.015,.0065],edge?0xa4a8a8:pick(iron),.98,n,[-Math.sin(a),0,Math.cos(a)],.38);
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
  return {points:new Float32Array(points),skin:new Float32Array(skin),rotations:new Float32Array(rotations),
    normals:new Float32Array(normals),jointCount:JOINTS,animate:pose};
}
