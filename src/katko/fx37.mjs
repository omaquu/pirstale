// RustLab ClassicFX technique ports, adapted to a seekable 0..1 combat clock.
// Functions marked by source stem use the matching Rust technique (see NOTICE).
import { V,X,Y,Z,eye,up,add,sub,mul,cross,lerp,warm37 } from './fx37-mesh.mjs';
export {warm37};
const {sin,cos,sqrt,PI,max,min,abs,floor}=Math, TAU=2*PI, white=[1,.98,.92];
const sat=x=>min(1,max(0,x)),fract=x=>x-floor(x),smooth=x=>(x=sat(x),x*x*(3-2*x)),
 radial=(a,r=1)=>V(cos(a)*r,0,sin(a)*r),turn=(p,axis,a)=>V().copy(p).applyAxisAngle(axis,a);
// classicfx sample() – wrapping u32, independent of previous frames/particle count.
function random(i){let x=Math.imul(i,0x9e3779b9);x=Math.imul(x^(x>>>16),0x85ebca6b);return ((x^(x>>>13))>>>8)/16777216}
function line(m,p,q,width,c,k,tile=1){
 const edge=cross(sub(q,p),eye).normalize().multiplyScalar(width);
 m.strip(add(p,edge),add(q,edge),sub(p,edge),sub(q,edge),tile,c,k);
}
// impact_flash: launch in solid angle, streak axes follow velocity and gravity.
function sparks(m,o,t,f,n=48,speed=8){
 const {seed,a,b}=f,axis=V(f.dir*.8,.48,.36).normalize(),side=cross(Y,axis).normalize(),depth=cross(axis,side);
 for(let i=0;i<n;i++){
  const j=seed+78737+11*i,life=.12+.26*random(j+2)**2;
  if(t<0||t>=life)continue;
  const z=1-1.6*random(j),az=TAU*random(j+1),r=sqrt(1-z*z);
  const dir=add(add(mul(axis,z),side,cos(az)*r),depth,sin(az)*r),v=mul(dir,speed*(.134+.065*random(j+3))/life);
  const pos=add(add(o,v,t),Y,-4.905*t*t),across=cross(eye,add(v,Y,-9.81*t));
  const w=.026+.054*random(j+4),span=max(across.length()*.023,w*1.3);
  across.normalize();m.sprite(21,pos,mul(cross(across,eye),span),mul(across,w),i%3?a:b,1.8*(1-t/life)**1.4);
 }
}
function flash(m,o,t,f){
 const power=smooth(t/.018)*smooth((.09-t)/.072),r=.35+.76*sqrt(power)+2.5*t;
 m.glow(o,1.55,f.a,power*.46);m.glow(o,r*1.34,f.b,power*1.86,20,r*.73);
 m.glow(o,r,white,power*2.7,20,r*.56);
}
// crescent_slash::Sector: fixed inclined fan; only the two UV masks slide.
function slash(m,o,t,f,tilt,sign,radius){
 const age=t+.065,swing=.115,after=max(0,(age-swing)/.26);
 if(age<=0||after>=1)return;
 const head=min(1,age/swing),params=[age*3.5,head,head-1.6*(1-.68*after),.085];
 const light=min(1,age/.025)*(1-after)**2*(1+.66*max(0,1-abs(age-swing)/.024));
 const plane=p=>turn(turn(p,X,.43),Z,tilt),pivot=add(o,plane(Z),-radius*.55),axis=plane(Y);
 const ray=u=>plane(radial(PI/2-sign*2.83*(u-.5)));
 let outer,inner,last=0;
 for(let i=0;i<=64;i++){
  const u=.5-.5*cos(PI*i/64),dir=ray(u),rim=add(pivot,dir,radius),band=mul(add(dir,axis,-.12),.56*max(0,sin(PI*u))**.77);
  const p=add(rim,band,.187),q=add(rim,band,-.813);
  if(i){m.strip(outer,p,inner,q,4,f.a,light,last,u,params);m.strip(outer,p,inner,q,5,f.b,light*2,last,u,params)}
  outer=p;inner=q;last=u;
 }
 const tip=add(pivot,ray(head),radius);m.glow(tip,.5,f.a,light);m.glow(tip,.41,f.b,2*light,7);
}
// whirlwind::Vortex::ribbon: non-linear radius, precessing axis and wind crest.
function vortex(m,o,t,f,count,ratio=2.65,size=1){
 const phase=TAU*t,axis=u=>add(add(o,Y,2.8*u*size),radial(PI/2-6*u+phase),.26*u*(1-u)*size);
 for(let n=0;n<count;n++){
  const seed=n*2.4+random(f.seed)*TAU,start=phase*1.5+TAU*n/count,twist=TAU*(2.62+.1*sin(seed)),
   params=[t*(2+n%2)+n*.618034,4.1,-11,.15];
  function center(u){
   const wave=10*u-2*phase+seed,pulse=4*u*(1-u),a=start-twist*(u+.027*sin(TAU*u))+pulse*.14*sin(wave);
   const radius=.42*(1+(ratio-1)*u*(.58+.42*u));
   return add(axis(u),radial(PI/2-a),radius*(1+pulse*.104*cos(wave))*size);
  }
  let l,r,h,j,v=0,prev=center(0),p=prev;
  for(let i=0;i<=104;i++){
   const u=i/104,next=center(min(1,u+1/104)),taper=smooth(u*11)*smooth((1-u)*7),wave=10*u-2*phase+seed;
   const tangent=sub(next,prev).normalize(),edge=mul(cross(tangent,eye),(.17+u*.16)*sqrt(taper)*(1+.22*sin(wave+phase))*size);
   const front=smooth(.5+.5*(sub(p,axis(u)).normalize().dot(eye)+eye.y*(1.5*u-.6)));
   const gain=taper*(.68+.32*cos(wave*2+phase))*(.15+.85*front)*sqrt(3/max(3,count)),uv=u*(3.2+.8*u);
   const L=add(p,edge),R=sub(p,edge),H=add(p,edge,.3),J=add(p,edge,-.16);
   if(i){m.strip(l,L,r,R,32,f.a,gain,v,uv,params);m.strip(h,H,j,J,33,f.b,1.85*gain,v,uv,params)}
   l=L;r=R;h=H;j=J;v=uv;prev=p;p=next;
  }
 }
 for(let i=1;i<=38;i++){
  const age=fract(2*t+i*.618034),u=i<17?.02+age*.085:age;
  const p=add(axis(u),radial(phase+i*4.391+age*3),size*(.6+.62*u));
  m.glow(p,i<17?.46:.09,f.b,(i<17?.27:1.55)*4*age*(1-age),i<17?35:2);
 }
}
// chain_lightning::Noise::subdivide, independent interpolated ticks per fork.
function lightning(m,p,q,t,f,width=.078,forks=3,salt=0){
 const seed=f.seed+salt,tick=t*8+random(seed),blend=smooth(fract(tick)),key=i=>Math.imul(i,0x17ac1e93)^seed;
 const noise=i=>2*((1-blend)*random(i^key(floor(tick)))+blend*random(i^key(floor(tick)+1)))-1;
 const axis=sub(q,p).normalize(),side=cross(Z,axis).normalize(),depth=cross(axis,side);
 const path=[p],steps=forks?32:8;path[steps]=q;
 let jitter=min(.49,p.distanceTo(q)*.21);
 for(let step=steps/2;step>=1;step/=2,jitter*=.55){
  for(let i=step;i<steps;i+=2*step){
   const id=3*i+salt,mid=lerp(path[i-step],path[i+step],.5+noise(id)*.14);
   path[i]=add(add(mid,side,jitter*noise(id+1)),depth,jitter*noise(id+2));
  }
 }
 let a,b;
 for(let i=0;i<=steps;i++){
  const u=i/steps,gain=forks?1:1-u;
  const tangent=sub(path[min(steps,i+2)],path[max(0,i-2)]),e=mul(cross(tangent,eye).normalize(),width*(.54+.46*gain));
  const c=add(path[i],e),d=sub(path[i],e);
  if(i){m.strip(a,c,b,d,1,f.b,1.82*gain,u-1/steps,u);line(m,path[i-1],path[i],width*3.1,f.a,.39*gain)}
  a=c;b=d;
 }
 for(let i=0;i<forks;i++){
  const j=4+floor(23*random(seed+i)),root=path[j];
  lightning(m,root,add(add(root,axis,.38),radial(i*2.4+seed),.82),t,f,width*.55,0,119+i);
 }
}
// starwell::orbit and particle field, star trails cover 1.58 pi.
function orbit(m,o,phase,tilt,radius,c,k=1){
 const edge=turn(mul(Y,.22),Z,tilt);let a,b,p;
 for(let j=0;j<=48;j++){
  const u=j/48;p=add(o,turn(radial(phase-(1-u)*1.58*PI,radius),Z,tilt));
  const l=add(p,edge),r=sub(p,edge);
  if(j)m.strip(a,l,b,r,29,c,k,u-1/48,u);
  a=l;b=r;
 }
 m.glow(p,.31,c,1.8*k);m.glow(p,.22,c,4*k,31,.32);
}
function stars(m,o,t,f,n=52){
 for(let i=0;i<n;i++){
  const j=i+random(f.seed)*9,age=fract(t+j*.618034),r=.19+1.14*fract(j*.414214),angle=age*2.5+1.895*j;
  const p=add(add(o,radial(angle,r)),Y,age*2.08),k=sin(age*PI)**2*(1.3+.7*cos(j+age*19));
  m.glow(p,.045+.09*fract(j*.73205),i%3?f.b:f.a,1.45*k);if(i%8===0)m.glow(p,.15,f.b,k,31,.23);
 }
}
// ground_slam::wave: two rings with a fourfold repeating turbulent belt.
function wave(m,o,t,f,r=2){
 const radius=min(r,t*5.8),fade=smooth((r/5.8+.32-t)/.32)*smooth(radius/.12);
 for(let j=0;j<2&&fade>0;j++){
  const rr=j?radius*.87:radius,w=min(rr,j?.11:.36);
  for(let i=0;i<80;i++){
   const a=TAU*i/80,v=radial(a),z=radial(a+TAU/80),u=i%20/20;
   const glint=.88+.22*sin(a*13+t*15)+.29*random(f.seed+i+32);
   m.strip(add(o,v,rr+w),add(o,z,rr+w),add(o,v,rr-w),add(o,z,rr-w),8,j?f.a:f.b,fade*glint,u,u+.05);
  }
 }
}
// ice_spikes::Crystal::new, edge and six asymmetric shoulders. A secondary
// radial layout turns the same pointed mesh into basalt wards or briars.
const heights=[1.42,2.03,1.36,2.4,1.62,2.08,1.47,2.21,1.28,1.92,1.4];
function spires(m,o,t,f,count,ring=false){
 const time=t*2.5,spacing=min(.52,3.2/count),rock=['cairn','slam','briar'].includes(f.pattern);
 for(let i=0;i<count;i++){
  const j=f.seed+(i+1)*4096,offset=i-.5*(count-1),age=time-i*.057,growth=smooth((age-.04)/.14);
  if(!growth)continue;
  const a=TAU*(i/count+random(f.seed)),h=heights[i%11]*(rock?.53:1),split=max(0,time-1.93-random(j+2)*.11);
  const base=ring?add(o,radial(a),1.01):add(o,V(.88,0,-.475),offset*spacing);
  const axis=mul(V(offset*.46/(count-1)+(random(j)-.5)*.27,h,(random(j+1)-.5)*.68),growth);
  if(ring)axis.addScaledVector(radial(a),rock?.13:.65);
  const radius=min(.135+.047*h,spacing*.48)*sqrt(growth)*(rock?1.35:1),tip=add(base,axis);
  const edge=k=>{
   const ang=TAU*(k/6+random(j+3)),ray=radial(ang,radius),foot=add(base,ray),shoulder=.55+.11*sin(ang+TAU*random(j+4));
   return [foot,add(foot,add(axis,ray,-.28),shoulder)];
  };
  let [b,d]=edge(0);
  for(let k=1;k<=6;k++){
   const [e,g]=edge(k),light=.1+.44*max(0,cos(TAU*(k/6+random(j+3))+.9))**2;
   const drift=add(radial(a+k,split*1.5),Y,split*(.65-4.905*split)),crown=add(tip,drift,1.5);
   const lo=add(d,drift),hi=add(g,drift);
   m.strip(d,g,b,e,rock?11:16,f.a,light+.16);m.tri(lo,crown,hi,f.a,light*.55);
   m.tri(lo,crown,hi,f.b,light+.34,16);line(m,lo,crown,.024,f.b,.59);
   b=e;d=g;
  }
  m.glow(tip,.29,f.b,.86*(1-smooth(age/.56)),7);
 }
}
// poison_mist::Flow::smoke, two interleaved layers with plume lift.
function mist(m,o,t,f,bubbles=false){
 for(let i=0;i<48;i++){
  const high=i>=24,n=i%24,u=fract(t*3+(n+(high?.76:.26))/24),bearing=n*TAU/24;
  const roll=TAU*t+3*bearing,heading=11*bearing+.31*sin(roll),dir=radial(heading+(high?1.73*u:0));
  const size=random(f.seed+i+19),lit=random(f.seed+i+103),alpha=smooth(u/.16)*smooth((1-u)/.46);
  const lift=1.86*u*(.66+.29*size),r=high?(.39+u*.29)*(.84+.4*size):(.5+u*.54)*(.91+size*.32);
  const p=add(add(o,dir,high?.29+.42*u+.19*sin(5.3*u+4*bearing):.32+.67*u),Y,high?.12+lift:.11+.115*size);
  p.x+=u*.28;
  const wide=mul(X,r),tall=mul(up,r*(high?1.16:.57)),a=size*TAU+(lit-.5)*u*4+.24*cos(roll);
  m.sprite(high||i%2===0?25:24,p,add(mul(wide,cos(a)),tall,sin(a)),add(mul(tall,cos(a)),wide,-sin(a)),f.a,alpha*(high?.42:.23));
  if(high&&bubbles&&i%2)m.glow(p,.06+.145*size,f.b,1.24*alpha,27);
 }
}
// healing_light: the trunk seal and folded, fluttering leaves in a travelling gust.
function leaves(m,o,t,f,count){
 const phase=TAU*t;m.floor(12,o,1.41,f.a,.92+.18*cos(3*phase));
 for(let i=0;i<count;i++){
  const j=f.seed+i*91,age=fract(t+i*.618034+.18),angle=TAU*random(j+1),gust=phase-4*age;
  const a=angle+age*5.6+.34*sin(angle+gust),r=1.42*(.28+.65*random(j+2))*(.46+age*.58);
  const p=add(o,V(r*cos(a)+age*(.32+.53*sin(gust)),age*2.4+.07+.07*sin(gust+angle),r*sin(a)+age*.35*cos(gust)));
  const wave=angle+age*(14+16*random(j+3)),roll=age*3*(.45+random(j+4)),curl=sin(wave-1.1);
  const size=.41+.28*random(j+7),fade=smooth(min(age,1-age)*5),color=random(j+6)<.27?f.b:f.a;
  const section=(u,v)=>{
   const lift=(.115+curl*.048)*sin(PI*u),fold=-.076*abs(v)+curl*.145*v*(u-.25);
   const q=V(u-.5,v*.305,lift+curl*.13*u*u+fold).applyAxisAngle(X,angle-roll*.63+.54*cos(wave))
    .applyAxisAngle(Z,4*random(j+5)-2+.42*sin(wave)).applyAxisAngle(Y,angle+roll);
   return add(p,q,size);
  };
  for(let side=-1;side<=0;side++){
   let b=section(0,side),d=section(0,side+1);
   for(let l=1;l<=5;l++){
    const u=l/5,e=section(u,side),g=section(u,side+1);
    m.strip(b,e,d,g,13,color,fade,u-.2,u,undefined,(side+1)/2,(side+2)/2);
    m.strip(b,e,d,g,15,f.b,fade*.9,u-.2,u,undefined,(side+1)/2,(side+2)/2);b=e;d=g;
   }
  }
 }
 stars(m,o,t,f,38);
}
// fireball::wake, Plume::at and blast: use flame and wave masks, not flipbooks.
function wake(m,path,u,t,f){
 const extent=min(.58,u);
 for(let i=0;i<7;i++){
  const a=i*2.4+t*1.15,span=i?V(0,sin(a)*.18,cos(a)*.18):mul(Y,.34);
  let left,right;
  for(let j=0;j<=32;j++){
   const v=j/32,lag=1-v,twist=i*2.4+TAU*lag-t*5,ripple=sin(i*5+lag*15-t*12);
   const off=i?mul(V(0,cos(twist),sin(twist)),.72+ripple*.36):mul(Y,ripple*.15);
   const center=add(path(u-extent*lag*(1-.057*i)),off,.21),l=add(center,span),r=sub(center,span);
   const loss=lag*.62+random(f.seed+i)*.17+.09*sin(v*15+i*3+t*8);
   if(j)m.strip(left,l,right,r,6,white,(i?.85:1.55)*(1-.76*smooth((v-.68)/.29)),v-1/32,v,[1-loss,1,.45,-1]);
   left=l;right=r;
  }
 }
}
function flame(m,o,t,f,r){
 const fade=(1-t)**2,spread=1-(1-t)**4,loss=.94*t-.45*Math.exp(-t*12);
 m.sprite(10,o,mul(X,r*spread*1.15),mul(Z,r*spread*1.15),white,2.5*fade,[1-loss,1,.45,-1]);
 for(let i=0;i<17;i++){
  const j=f.seed+i,a=i*2.4+.17*sin(t*7+i),lift=random(j+59),dir=add(radial(a,1-lift*.87),Y,lift*1.3);
  const out=mul(dir,r*spread*(.68+.38*random(j+30))),p=add(o,out,.66),flank=cross(eye,dir).normalize();
  m.sprite(6,p,mul(out,-.8),mul(flank,r*(.12+.33*random(j+74))),white,1.9*fade,[1-loss-.14*random(j+93),1,.47,-1]);
  m.glow(add(p,Y,t*r),.08,f.b,fade*2);
 }
}
// Kätkö projectiles use real endpoints; point and fletching are joined faces.
function arrow(m,p,axis,w,f,feather){
 const side=cross(axis,eye).normalize(),depth=cross(axis,side).normalize();
 const foot=add(p,axis,-w),neck=add(p,axis,-w*.31);
 line(m,foot,neck,.032,f.b,1.34);line(m,foot,p,.13,f.a,.46);
 for(const a of [side,depth]){
  const b=add(neck,a,.083*w),c=add(neck,a,-.083*w);
  m.tri(p,b,neck,f.b,.88);m.tri(p,neck,c,f.a,.93);
  if(feather)m.tri(foot,add(foot,axis,.24*w),add(foot,a,.096*w),f.b,.75);
 }
}
function flight(m,f,p,src,dst){
 const {flight:k,n,a,b,seed,dir}=f;
 const t=sat((p-.11)/.32),phase=TAU*t,heat=smooth(p/.11)*(1-smooth((p-.11)/.14));
 if(k==='ground'){
  m.floor(f.pattern==='grove'?12:28,dst,.4+t*.83,a,smooth(p/.18)*.78);
  stars(m,dst,p,f,20);return;
 }
 m.glow(src,.25+.54*heat,a,heat);m.glow(src,.44,b,heat,31);
 if(!t)return;
 const end=add(dst,Y,.81),arc=['rain','arrows','hammer'].includes(k)?2.4:k==='fire'?.83:k==='gust'?.17:.44;
 const path=x=>add(lerp(src,end,x),Y,arc*4*x*(1-x)),o=path(t),axis=sub(o,path(t-.03)).normalize();
 const mid=sin(t*PI);
 if(k==='gust'){
  // Match two wing strokes to a single travelling, opening funnel.
  for(const s of [-1,1]){
   let last=src;
   for(let j=1;j<=16;j++){
    const u=j/16,next=add(lerp(src,o,u),V(s,.34,s*.4),sin(PI*u)*.73*mid);
    line(m,last,next,.075,b,.61);last=next;
   }
  }
  vortex(m,add(o,Y,-.83*t),t,f,2,2.4,.19+.76*t);return;
 }
 if(k==='bolt'||k==='dash'&&f.id===9){lightning(m,src,o,t,f);return}
 if(k==='dash'||k==='ram'||k==='rake'){
  if(k!=='ram')slash(m,src,t*.19,f,dir*(k==='rake'?.61:-.53),dir,.58);
  else m.floor(23,add(src,Y,-.59),.4+.68*t,a,.9*mid);
  return;
 }
 if(['spear','lance','arrow','arrows','rain','needles','shard'].includes(k)){
  const count=['spear','lance','arrow','shard'].includes(k)?1:n;
  for(let i=0;i<count;i++){
   const u=sat(t*(1+.015*count)-i*.015),offset=(i-(count-1)*.5)*.167,
    tip=add(path(u),V(offset,abs(offset)*sin(PI*u),offset*.36),u);
   arrow(m,tip,axis,k==='spear'||k==='lance'?1.65:k==='needles'?.68:1.04,f,k!=='needles');
   if(k==='lance')orbit(m,tip,phase,.46,.39,a);
  }
  return;
 }
 if(k==='fire')wake(m,path,t,t,f);
 else if(k==='disc'){m.sprite(0,o,mul(X,.58),turn(mul(up,.58),X,phase*1.65),b,1.3);orbit(m,o,phase,.31,.51,a)}
 else if(k==='hammer')spires(m,add(o,Y,-.46),t*.72,f,3);
 else if(k==='breath'||k==='venom'||k==='dust'||k==='mist'||k==='shade'){
  for(let i=0;i<36;i++){
   const u=random(i+seed),h=path(t*(1-u*.77)),r=(k==='breath'?.66:.29)*sqrt(u)*mid;
   const spot=add(h,V(0,sin(i*2.4+t*3),cos(i*2.4+t*3)),r);
   m.glow(spot,k==='dust'?.15:.34,a,.82*(1-u),k==='venom'?27:k==='dust'?31:25);
  }
 }else if(k==='dew'){m.glow(o,.52,b,2,27);orbit(m,o,phase,.4,.42,a)}
 else if(k==='mend'){orbit(m,o,phase,.65,.36,a);m.glow(o,.42,b,1.85,31)}
 else{
  const count=k==='tails'?3:['twins','wings'].includes(k)?2:1;
  for(let i=0;i<count;i++){
   const edge=u=>add(path(u),V(cos(phase+2.4*i),sin(phase+2.4*i),cos(phase+i)),count===1?0:.46*sin(PI*u));
   let last=edge(t);
   for(let j=1;j<=18;j++){
    const u=j/18,next=edge(t*(1-.64*u));line(m,last,next,.105*(1-u),a,.88*(1-u));last=next;
   }
   if(k==='wings')slash(m,o,t*.14,f,(i?1:-1)*.79,i?1:-1,.75);
   m.glow(edge(t),.51,b,1.63,k==='flare'?20:31);
  }
 }
 m.glow(o,.51,a,.86);m.glow(o,.21,b,1.52);
}
function contact(m,f,base,t,j,e){
 const {a,b,n,dir}=f,o=add(base,Y,.81),phase=TAU*t;
 if(e.miss||e.dodge){orbit(m,o,phase,dir*.41,.69,b,.55);return}
 if(e.op==='sunder'&&!e.weaken&&e.secondary){wave(m,base,t,f,1.19);sparks(m,o,t,f,20,6);return}
 if(e.op==='heal'&&e.secondary){leaves(m,base,t,{...f,a:[.19,.89,.48]},8);return}
 if(e.secondary&&(e.op==='shield'||e.op==='ward')){
  m.floor(0,base,1.26,b,.9);orbit(m,o,phase,.23,1,a);orbit(m,o,phase+PI,-.23,1,b);return;
 }
 if(!['heal','shield','brace','spark','ward'].includes(e.op)){
  flash(m,o,t*.68+.007,f);sparks(m,o,t*.57,f,e.critical?78:39,e.critical?12:7);
 }
 if(e.absorb)m.glow(o,1.1,[.39,.81,1],(1-t)**3,23);
 switch(f.pattern){
  case 'slash':case 'pincer':case 'crescent':
   for(let i=0;i<n;i++){
    const s=f.pattern==='pincer'?(i?1:-1):j%2?-1:1,tilt=f.pattern==='pincer'?s*.94:f.pattern==='slash'?s*.66:-.69;
    slash(m,add(o,Y,(i-(n-1)*.5)*.20),t*.46-i*.025,f,tilt,dir*s,1.28+i*.1);
   }break;
  case 'vortex':vortex(m,base,t,f,n);m.floor(17,base,1.38,b,.91);break;
  case 'geyser':wave(m,base,t,f);vortex(m,base,t,f,n,.82);break;
  case 'slam':case 'fracture':
   wave(m,base,t,f);spires(m,base,t,f,min(8,n),true);
   for(let i=0;i<n;i++){
    const r=radial(TAU*i/n),len=min(1.63,t*6);let p=base;
    for(let k=1;k<=7;k++){
     const q=add(add(base,r,k*len/7),Z,(random(f.seed+i*31+k)-.5)*.32);
     line(m,p,q,.133*(1-k/9),a,.81,9);p=q;
    }
   }break;
  case 'briar':case 'cairn':spires(m,base,t,f,n,true);m.floor(0,base,1.47,b,.85);
   if(f.pattern==='briar')leaves(m,base,t,f,8);else wave(m,base,t,f);break;
  case 'shatter':case 'frost':case 'ice':
   m.floor(17,base,1.75,a,1.31);spires(m,base,t,f,n,f.pattern==='frost');
   if(f.pattern==='shatter')sparks(m,o,t*.4,f,70,10);break;
  case 'storm':case 'thunder':
   m.floor(0,base,1.36,a,.89);
   lightning(m,add(o,V(.5*dir,3.8,0)),o,t,f,.088,n);
   if(f.pattern==='thunder')lightning(m,add(o,V(-dir,3.3,1)),o,t,f,.047,2,71);
   wave(m,base,t,f);break;
  case 'sun':case 'flame':case 'ember':
   flame(m,base,t,f,f.pattern==='ember'?1.16:1.82);
   if(f.pattern==='sun')for(let i=0;i<n;i++){
    const r=turn(X,eye,TAU*i/n+t*.52);line(m,o,add(o,r,1.67),.081,b,.85*(1-t),21);
   }
   if(f.pattern==='ember')stars(m,base,t,f,49);break;
  case 'acid':case 'mist':case 'sleep':case 'curse':case 'eclipse':
   mist(m,base,t*.57,f,f.pattern==='acid');
   if(f.pattern==='eclipse'||f.pattern==='curse'){
    m.glow(o,1.31,a,1.29,10);m.glow(o,1.18,b,.98,28);
    for(let i=0;i<3;i++)orbit(m,o,-phase+2.1*i,i*.63-.62,1.19,a);
   }else if(f.pattern==='sleep')stars(m,base,t,f,74);break;
  case 'grove':case 'sanctum':leaves(m,base,t,f,n);if(f.pattern==='sanctum')orbit(m,o,phase,.26,1.1,b);break;
  case 'bulwark':
   m.floor(0,base,1.27,b,.94);m.glow(o,1.04,a,1.11,27);
   for(let i=0;i<n;i++)orbit(m,o,phase+TAU*i/n,(i%2?1:-1)*.41,1.04,i%2?b:a,.72);break;
  case 'pierce':
   m.glow(o,1.04,b,(1-t)**2*1.42,23);sparks(m,o,t*.47,f,29+n*3,9);
   for(let i=0;i<n;i++){
    const r=turn(X,eye,(i-(n-1)/2)*.16+dir*.34);line(m,add(o,r,-1.2),add(o,r,.94),.09,a,1.25*(1-t)**2,21);
   }break;
  case 'spring':case 'ripple':case 'astral':
   m.floor(f.pattern==='astral'?28:23,base,1.47,a,.88,phase);
   if(f.pattern!=='astral'){wave(m,base,t,f,1.46);m.glow(o,.86,a,1,27)}
   for(let i=0;i<n;i++)orbit(m,o,phase*2+(i?PI:.3)+i*.21,i%2?-.72:.58,1.06-.14*i,i%2?b:a);
   stars(m,base,t,f);m.glow(o,.48,b,2.2,31,.7);break;
  default:throw Error('Missing FX pattern '+f.pattern);
 }
}
export function renderCast(ctx,cast,p,unit,origin,targets,actors){
 if(!(p>0&&p<1&&unit>0)||!targets.length)return 0;
 const m=warm37();if(!m?.ready)return 0;
 m.begin(ctx,unit,actors);
 const source=m.at(origin,.93),first=m.at(targets[0].xy),dir=first.x>=source.x?1:-1;
 const f={...cast,dir};
 if(p<.43&&!origin.quills42)flight(m,f,p,source,first);
 for(let j=0;j<targets.length;j++){
  const e=targets[j],start=e.at??.43,t=(p-start)/(1-start);
  if(t<0||t>=1)continue;
  const base=m.at(e.xy);
  m.gain=smooth((1-t)/.55)*(j&&!e.secondary?.79:1);
  if(j&&!e.secondary&&e.xy[0]!==targets[0].xy[0]&&t<.26)
   line(m,add(first,Y,.79),add(base,Y,.79),.096,f.a,1-t/.26);
  contact(m,{...f,seed:f.seed+j*137},base,t,j,e);
 }
 const n=m.finish(ctx);
 origin.quills42?.(ctx);
 return n;
}
