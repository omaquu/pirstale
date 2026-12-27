// Pirstale / Kolmen kruunun sola. Dimensions in hex pitches, Y up. Static
// masonry, trees and terrain share one buffer. No baked screen-facing props.
import {wallColumn,isWall} from './arena39-camera.mjs';
const {cos,sin,PI,min,max,abs}=Math,tau=2*PI;
const color=(n,k=1)=>[(n>>16)*k/255,(n>>8&255)*k/255,(n&255)*k/255];
const shades={
 ember:[0x241d2a,0x714338,0x9d5030,0x43252a,0x47343e,'siege'],
 grass:[0x49572e,0xacc065,0x967446,0x24432e,0x7b7565,'court'],
 forest:[0x142f29,0x829e47,0x755434,0x113f2d,0x555d46,'elfCourt'],
 swamp:[0x162b31,0x637452,0x514439,0x183932,0x4e4c4a,'glade'],
 desert:[0xa3613c,0xf5c675,0xaa6234,0x856132,0xb46038,'highSky'],
 ash:[0x292431,0x755450,0x703529,0x37252c,0x4d3e42,'siege'],
 snow:[0x5e7593,0xe3f6ff,0x85909b,0x38556a,0x586776,'court'],
 cave:[0x162230,0x435360,0x544442,0x1a3244,0x434356,'ironCourt'],
};
export const zone39=b=>b.siege?.people==='ember'?'ember':b.siteKind==='cave'?'cave':b.biome?.id??'grass';
const localShades={
 grove:shades.forest,dune:shades.desert,snow:shades.snow,
 shore:[0x46685d,0xc0ba83,0xb39362,0x235647,0x636e6f,'glade'],
 pass:[0x464e3c,0xa7b36d,0x967955,0x23433b,0x77757b,'court'],
 crag:[0x403943,0x897755,0x865434,0x414037,0x615762,'ironCourt'],
};
export const palette39=b=>{
 const zone=zone39(b),kind=b.field50?.kind;
 if(!b.siege&&zone!=='cave'&&zone!=='ember'&&zone!=='ash'&&localShades[kind])return localShades[kind];
 return shades[zone]??shades.grass;
};
export const rgb39=color;
export class Quarry{
  // Keep the staging buffer in its final VBO layout, without a growing
  // 1.5M-element boxed array and a second conversion on first encounter.
  constructor(tris=768){this.buffer=new Float32Array(tris*27);this.used=0;this.local=null}
  get data(){return this.buffer.subarray(0,this.used)}
  tri(a,b,c,paint,kind=1,uv=[0,0,1,0,0,1]){
    const col=typeof paint==='number'?color(paint):paint;
    if(this.used+27>this.buffer.length){
      const larger=new Float32Array(this.buffer.length*2);larger.set(this.buffer);this.buffer=larger;
    }
    const out=this.buffer;let at=this.used;
    for(let j=0;j<3;j++){
      let p=j===0?a:j===1?b:c;
      if(this.local)p=this.local(p[0],p[1],p[2]);
      out[at++]=p[0];out[at++]=p[1];out[at++]=p[2];
      out[at++]=col[0];out[at++]=col[1];out[at++]=col[2];
      out[at++]=kind;out[at++]=uv[j*2];out[at++]=uv[j*2+1];
    }
    this.used=at;
  }
  quad(a,b,c,d,paint,k=1,u=0,v=0,w=1,h=1){
    this.tri(a,b,c,paint,k,[u,v,u+w,v,u+w,v+h]);this.tri(a,c,d,paint,k,[u,v,u+w,v+h,u,v+h]);
  }
  drum(x,z,y,h,r,s,paint,n=12,k=1,turn=0,ratio=1){
    const at=(a,t,d)=>[x+d*cos(a),t,z+d*sin(a)*ratio];
    for(let i=0;i<n;i++){
      const a=i*tau/n+turn,b=a+tau/n,c=at(b,y+h,s),d=at(a,y+h,s);
      this.quad(at(a,y,r),at(b,y,r),c,d,paint,k,i*r*tau/n,y,r*tau/n,h);
      if(s)this.tri(d,c,[x,y+h,z],paint,k===2?1:k);
    }
  }
  box(x,z,y,w,d,h,paint,k=1,a=0){
    const v=(u,v,t)=>[x+u*cos(a)-v*sin(a),t,z+u*sin(a)+v*cos(a)];
    const p=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
    const bot=p.map(([u,t])=>v(u,t,y)),top=p.map(([u,t])=>v(u,t,y+h));
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(bot[i],bot[j],top[j],top[i],paint,k,x+z,y,i%2?d:w,h)}
    this.quad(...top,paint,k===2?1:k);
  }
}
function fortress(m,b,l,col){
  const {people,level,walls}=b.siege,elf=people==='elf',ember=people==='ember',iron=people==='iron'||ember;
  const stone=ember?0x493543:iron?0x716966:elf?0xb7b8a2:0xb5a290, cap=ember?0xad5828:iron?0x403943:elf?0xe8cb8c:0xe1ccaa;
  const roof=ember?0x302033:iron?0x593329:elf?0x215643:0x9b2a28,metal=ember?0xff842f:0xc58b40,shadow=0x302636;
  const side=b.siege.defender?1:-1,origin=col-5;
  const point=(x,z)=>l.tile(origin+x*side,z);
  const wallY=(.33+.071*walls+.022*level)*(l.upright?.68:1);
  m.local=(x,y,z)=>{const [u,v]=point(x,z);return [u,y,v]};
  const ring=(x,z,y,r,mat,n,h=.045)=>m.drum(x,z,y,h,r,r,mat,n);
  function tower(z,gate=false){
    const n=iron?8:16,x=gate?-.03:side<0&&z>0?-.176:0,r=gate?.235:.315;
    const y=wallY+(gate?.101:.23)+.023*level;
    m.drum(x,z,-.05,.19,r*1.14,r*1.05,stone,n,2);
    m.drum(x,z,.12,y-.12,r,r*.94,stone,n,2);
    for(const y0 of [.14,y-.26,y-.045])ring(x,z,y0,r*1.02,cap,n,.032);
    for(let i=0;i<8;i++){
      const a=i*PI/4+PI/8,u=x+r*cos(a),v=z+r*sin(a);
      m.box(u,v,y-.23,.026,.057,.144,shadow,1,a);
      m.box(u+cos(a)*.015,v+sin(a)*.015,y-.211,.01,.021,.104,0xff9832,4,a);
      m.box(u,v,y-.05,.108,.073,.128,cap,1,a);
    }
    m.drum(x,z,y+.04,.08,r*1.19,r*1.26,stone,n,2);
    ring(x,z,y+.12,r*1.29,cap,n,.04);
    if(ember){
      m.drum(x,z,y+.098,.023,r*1.265,r*1.265,0xff6216,n,4);
      for(let j=0;j<5;j++)m.drum(x+.09*cos(j*2.4),z+.09*sin(j*2.4),y+.16,.25+.12*j,.082,0,j%2?0xff7c19:0xff3610,5,4);
    }
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      m.box(x+r*1.125*cos(a),z+r*1.125*sin(a),y+.155,.086,.093,.113,stone,2,a);
    }
    let top=y+.15;
    if(!ember&&(!gate||elf&&level>=4)){
      const high=gate?.24:.33+level*.039;
      m.drum(x,z,top,.147,r*.84,r*.84,shadow,n,2);
      top+=.143;
      for(let j=0;j<(iron?3:5);j++){
        const steps=iron?3:5,u=j/steps,v=(j+1)/steps,t=elf?1.8:1;
        const width=a=>r*(.09+1.06*(1-a)**t);
        m.drum(x,z,top+high*u,high/steps,width(u)+.024,width(v),color(roof,1+.07*j),iron?4:n,3,PI/4);
        if(!j||elf&&j===2)ring(x,z,top+high*u,width(u)+.024,metal,iron?4:n,.019);
      }
      top+=high;
    }
    m.drum(x,z,top,.34,.014,.009,metal,6);
    m.drum(x,z,top+.33,.07,.029,0,metal,6);
    if(gate)return;
    const flag=ember?0xff4716:iron?0xd86725:elf?0x19a97b:0xc4242e;
    for(let j=0;j<7;j++){
      const edge=(q,k)=>[x-q*.056,top+.3-k*(.13-.006*q)+.028*sin(q),z+.035*sin(q*1.2)];
      m.quad(edge(j,0),edge(j+1,0),edge(j+1,1),edge(j,1),j===1?0xffc64a:flag,5,j/7,0,1/7,1);
    }
  }
  for(const s of [-1,1]){
    const end=side<0&&s>0?3.16:3.4;
    const broken=b.siege.breach!=null&&s===-1;
    for(const [z,len] of broken?[[1.11,.58],[2.99,.70]]:[[2.08,2.52]]){
      m.box(0,s*z,-.035,.345,len,wallY+.035,stone,2);
      m.box(0,s*z,-.035,.46,len+.02,.18,stone,2);
      m.box(0,s*z,wallY-.064,.42,len+.02,.082,cap);
    }
    if(broken)for(const edge of [1.4,2.64])for(let n=0;n<11;n++){
      const x=.22*sin(n*5),z=-edge+.11*cos(n*4);
      m.box(x,z,-.022,.09+.07*abs(x),.104,.06+.064*(n%3),n%3?stone:cap,2,n*1.7);
    }
    for(let i=0;i<12;i++){
      const z=s*(.87+.216*i);
      if(broken&&abs(z)>1.4&&abs(z)<2.64)continue;
      for(const q of [-1,1])m.box(.155*q,z,wallY,.102,.127,.142,stone,2);
      if(i%3===0){m.box(-.181,z,0,.146,.122,wallY-.09,stone,2);m.box(-.19,z,wallY-.134,.16,.135,.05,cap)}
    }
    tower(s*end);tower(s*.969,true);
    // Mortised gate cheeks and a recessed, iron-bound timber jamb.
    m.box(0,s*.667,-.02,.37,.229,wallY+.067,stone,2);
    m.box(0,s*.554,.005,.258,.049,wallY+.04,0x552f1f);
    for(const y of [.05,wallY*.43,wallY-.064])m.box(0,s*.555,y,.32,.067,.046,0x342f31);
    for(const x of [-.198,.198]){
      m.box(x,s*.655,.007,.052,.155,wallY+.03,cap,2);
      m.box(x,s*.661,wallY-.04,.088,.202,.085,cap);
      m.box(x,s*.661,.005,.1,.211,.106,cap,2);
    }
    for(const row of broken?[1.32,2.77]:[1.53,2.77]){
      const x=-.246,z=s*row;
      m.box(x,z,.1,.068,.134,wallY*.69,stone,2);
      m.box(x,z,.04,.113,.163,.118,cap,2);
      m.box(x-.034,z,wallY*.45,.025,.05,.134,shadow);
      m.box(x-.037,z,wallY*.52,.031,.087,.021,shadow);
    }
  }
  // Raised portcullis. The arch consists of individual through-stones; the
  // middle hex remains open underneath it even at maximum wall strength.
  for(let i=0;i<15;i++){
    const stoneAt=(j,r,x)=>[x,wallY+.02+r*sin(j*PI/15)*.59,r*cos(j*PI/15)];
    const span=i===7?.769:.711;
    for(const x of [-.18,.18])m.quad(stoneAt(i,.55,x),stoneAt(i+1,.55,x),stoneAt(i+1,span,x),stoneAt(i,span,x),i===7?metal:i%2?cap:stone);
    for(const r of [.55,span])m.quad(stoneAt(i,r,-.18),stoneAt(i+1,r,-.18),stoneAt(i+1,r,.18),stoneAt(i,r,.18),r===span?(i%2?stone:cap):shadow);
  }
  for(let i=-4;i<=4;i++)m.drum(0,i*.104,wallY+.133-.032*abs(i),.232,0,.028,shadow,4);
  m.box(0,0,wallY+.192,.069,.826,.027,shadow);
  for(const x of [-.224,.224]){
    m.box(x,0,wallY+.31,.036,.165,.118,roof);
    m.box(x,0,wallY+.276,.045,.045,.183,metal);
  }
  m.local=null;
}
export function quarry39(b,l){
  const m=new Quarry(70000),zone=zone39(b),[,grass,,tree,rock]=palette39(b);
  const kind=b.siege?null:b.field50?.kind,shore=kind==='shore',crag=kind==='crag',grove=kind==='grove';
  const cave=zone==='cave',snow=zone==='snow'||kind==='snow',dry=kind==='dune'||zone==='desert'||zone==='ash'||zone==='ember';
  const col=wallColumn(b),wide=l.upright?4:6.1,deep=l.upright?6:3.85;
  let seed=kind&&kind!=='siege'?b.field50.seed>>>0:1234567; const rand=()=>((seed=Math.imul(seed,1664525)+1_013_904_223>>>0)/4294967296);
  const baseHeight=(x,z)=>{
    if(shore&&(l.upright?x:z)<-3.5)return -.017;
    const d=min(1,max(0,abs(x)-wide,-z-deep));
    return d*d*(.24+.19*sin(x*2+z)+.12*sin(z*1.87-x*3))-.017;
  };
  for(let j=-Math.ceil((deep+1.07)*4);j<38;j++)for(let i=-60;i<60;i++){
    if(l.hills&&abs(i+.5)<wide*4&&abs(j+.5)<deep*4)continue;
    const at=(u,v)=>[u/4,baseHeight(u/4,v/4),v/4];
    m.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),0xffffff,0);
  }
  if(l.hills)for(const {center,ring} of l.hills.mesh){
    for(let k=0;k<6;k++)m.tri(center,ring[k],ring[(k+1)%6],0xffffff,0);
  }
  const height=l.hills?(x,z)=>abs(x)<=wide&&abs(z)<=deep?l.ground(x,z):baseHeight(x,z):baseHeight;
  const land=m.data.length/9;
  function outcrop(x,z,y,r,h,gem=false){
    const n=gem?5:9,turn=rand()*6,dx=(rand()-.5)*r;
    const ring=(j,t)=>{
      const a=j*tau/n+turn, k=r*(1-.51*t)*(.88+sin(a*5)*.16);
      return [x+k*cos(a)+dx*t,y+h*(t?.84+.23*sin(a*3+1):0),z+k*sin(a)];
    };
    const base=gem?(b.siteKind==='ore'?0xc57836:cave?0x40b8fc:0x9d68ef):rock;
    for(let i=0;i<n;i++){
      const a=ring(i,1),d=ring(i+1,1);
      m.quad(ring(i,0),ring(i+1,0),d,a,color(base,.76+.47*rand()),gem?6:7);
      m.tri(a,d,[x+dx*1.7,y+h*(gem?1.53:1.13),z],gem?color(base,1.36):snow?0xf5fbff:color(rock,1.3),gem?6:7);
    }
  }
  function pine(x,z,y,h){
    m.drum(x,z,y,h*.82,h*.048,.008,0x453123,5);
    for(let i=0;i<5;i++){
      const r=h*(.261-.039*i),g=y+h*(.12+.16*i),a=rand()*6;
      for(let j=0;j<10;j++){
        const q=j*tau/10+a,sz=r*(.71+.37*rand()),k=g+rand()*.067*h;
        const branch=(a,r,y)=>[x+cos(a)*r,y,z+sin(a)*r];
        const t=branch(q,.018*r,g+h*(.34-.022*i));
        const mid=branch(q,sz*.74,k+h*.087);
        const col=color(snow&&i>0?0xd9e6ef:tree,(.89+.61*rand())*(.7+.13*i));
        for(const side of [-1,1]){
          const e=branch(q+side*.382,sz*.66,k);
          m.tri(t,mid,e,col,8);
          m.tri(mid,e,branch(q,sz,k-.056*h),col,8);
        }
      }
    }
  }
  // Keep the skyline broken: shadowed stands flank an open pass, with cropped
  // rock shelves in the near corners, well outside the interactive cells.
  const density=shore?114:grove?254:kind==='meadow'?148:211;
  const stoneRate=crag?.95:kind==='pass'?.65:shore?.48:grove?.085:.19;
  for(let i=0;i<density;i++){
    const rear=i<119,x=rear?(rand()-.5)*24:(wide+.4+rand()*3.8)*(rand()<.5?1:-1),z=rear?-deep-.47-rand()*.98:(rand()-.55)*12;
    const y=height(x,z)-.105, k=rear?.116+.47*abs(sin(x*.51)):.36+rand()*.82;
    if(shore&&(l.upright?x:z)<-3.68&&rand()<.88)continue;
    if(cave||dry||rand()<stoneRate)outcrop(x,z,y,.21+rand()*.39,k*(.35+rand()*(cave?1.74:dry||crag?1.2:.49)),(cave||b.siteKind==='shards'||b.siteKind==='ore')&&rand()<.27);
    else pine(x,z,y,k*(.58+rand()*(grove||zone==='forest'?1.64:.98)));
  }
  if(dry){
    // Distant terraced red sandstone beyond the lip of the dune.
    for(let i=0;i<31;i++){
      const x=-15+i+rand(),z=-deep-1.6-rand()*.52;
      const y=.44+.64*(.5+.5*cos(x*.87))+.53*rand();
      m.drum(x,z,-.21,y,.95,.56,rock,8,7);
      m.drum(x,z,y-.229,.099,.6,.62,color(rock,1.24),8,7);
      if(i%3===0)m.drum(x,z,y-.16,.33,.41,.35,rock,8,7);
    }
  }
  if(b.siege||b.siteKind==='fort'){
    const side=b.siege?.defender===0?-1:1,iron=b.siege?.people==='iron'||zone==='ember',elf=b.siege?.people==='elf';
    for(let j=0;j<5;j++){
      const x=side*(4.4+j*.7),z=-deep-1.07+.19*cos(j*3),h=.44+(.16*(b.siege?.level||1)+.4)*(j===2?1:.6)+rand()*.27;
      if(j<4){
        m.box(x+.347*side,z,-.16,.71,.37,.667,iron?0x55464a:0x877363,2);
        for(let k=0;k<4;k++)m.box(x+.185*k*side,z+.113,.48,.1,.15,.13,0xb7a58d,2);
      }
      m.drum(x,z,-.14,h,.39,.33,iron?0x5f5153:0x927969,8,2);
      for(const k of [.48,.91])m.drum(x,z,h*k-.14,.052,.379,.389,0xc0ad8e,8);
      for(let f=0;f<6;f++){
        const a=f*PI/6;
        m.box(x+cos(a)*.333,z+sin(a)*.333,h-.396,.027,.063,.151,0x231e21,1,a);
      }
      m.drum(x,z,h-.17,.13,.416,.416,0xb4a287,8,2);
      for(let k=0;k<4;k++)m.drum(x,z,h-.04+k*.119,elf?.19:.132,.45-k*.102,.327-k*.101,iron?0x634138:elf?0x1c493d:0x78282a,iron?4:8,3);
      m.drum(x,z,h+.421,.37,.025,.006,0xd99047,6);
    }
  }
  for(let j=0;j<2000;j++){
    const x=(rand()-.5)*(2*wide+3),z=(rand()-.5)*(2*deep+2);
    if(shore&&(l.upright?x:z)<-3.35)continue;
    if(abs(z)<.39||abs(x)<wide-.4&&abs(z)<deep-.33&&rand()<.85)continue;
    const y=height(x,z),h=(.033+rand()*.086)*(dry||snow||crag?.48:1);
    if(kind==='meadow'&&rand()<.22){
      const bud=rand()<.6?0xffdc82:0xf2e5e2;
      m.tri([x-.026,y+h,z],[x+.026,y+h,z],[x,y+h+.056,z],bud);
    }
    for(let i=0;i<4;i++){
      const a=rand()-.5;
      m.tri([x-.018,y,z],[x+.018,y,z+.024],[x+a*h*1.78,y+h*(1+rand()),z+.04],color(grass,.57+rand()*.56));
    }
  }
  const scenery=m.data.length/9;
  for(const i of b.blocks){
    if(isWall(b,i))continue;
    const [x,z]=l.cell(i);
    for(let j=0;j<11;j++){
      const u=j?tau*j/10:0,r=j?.19+rand()*.134:0;
      outcrop(x+r*cos(u),z+r*sin(u),(l.ground?.(x+r*cos(u),z+r*sin(u))??0)-.028,j?.08+rand()*.09:.263,j?.1+rand()*.17:.49,j<3&&['ore','shards','cave'].includes(b.siteKind));
    }
  }
  if(col!==-1)fortress(m,b,l,col);
  return {data:m.data,land,scenery,count:m.data.length/9};
}