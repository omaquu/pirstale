import {cards} from './combat.mjs';
import {step42,strike42} from './rig42-motion.mjs';
import {quillWaves42} from './rig42-quills.mjs';
import {Quarry} from './arena39-stone.mjs';
const {min,max,sin,cos,PI,atan2,hypot}=Math;
const smooth=t=>(t=min(1,max(0,t)),t*t*(3-2*t));
const turn=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t;
const bearing=([x,z],[u,v])=>atan2(v-z,u-x);
function unit39(l,v,idx,r,t,p){
  const card=cards[v.type],actor=r?.actor,acting=!!actor&&r.old.units.indexOf(actor)===idx;
  const split=r?.split||0, clock=p;
  const walking=acting&&!!r.walk&&(!split||p<split), fly=card.moveMode==='fly';
  if(split)p=walking?p/split:max(0,(p-split)/(1-split));
  const pos=l.cell(acting?(walking?actor.cell:r.walk?.cell??actor.cell):v.cell),target=r?.target!=null?l.cell(r.target):pos;
  let [x,z]=pos;
  const direction=l.upright?(v.side?1.31:-1.31):v.side?PI-.43:.43;
  const pulse=t*1.83+idx*1.61;
  let heading=direction+.08*sin(pulse),nod=.023*sin(pulse*1.27),flash=0,anticipate=0;
  const beast=card.kind==='Beast'||card.kind==='Soldier';
  let motion,lift=fly?.052+.02*sin(pulse):0, reach=0;
  if(walking){
    const path=[pos,...r.walk.route.map(l.cell)],step=min(1,max(0,(p-.09)/.81))*(path.length-1),j=min(path.length-2,step|0),f=step-j;
    const a=path[j],b=path[j+1];
    x=a[0]+(b[0]-a[0])*f;z=a[1]+(b[1]-a[1])*f;
    let yaw=bearing(a,b);
    if(j&&f<.22)yaw=turn(bearing(path[j-1],a),yaw,smooth(.5+f/.44));
    if(j+2<path.length&&f>.78)yaw=turn(yaw,bearing(b,path[j+2]),smooth((f-.78)/.44));
    // Pivot while planted, never slide away from the destination while facing home.
    heading=turn(heading,yaw,smooth(p/.09));
    const end=split?bearing(path.at(-1),target):direction+.08*sin(pulse);
    heading=turn(heading,end,smooth((p-.90)/.10));
    if(beast)motion=step42(v.type,p,step,path.length-1);
    else nod+=.072*sin(PI*step*4);
    // Clear the parapet even when the wall is the first or last crossed hex.
    const overWall=fly&&r.old.field50&&r.old.siege?.walls&&r.walk.route.some(i=>r.old.blocks.includes(i));
    lift+=overWall?1.65*smooth(min(step,path.length-1-step)*1.5):fly?.99*sin(PI*p):beast?0:.048*sin(PI*step*2)**2;
  }else if(acting){
    const gap=hypot(target[0]-x,target[1]-z),near=gap>.01&&gap<1.35;
    if(beast)motion=strike42(v.type,p,near,r.events,r.fx?.key==='brace');
    const close=(card.style==='close'||near&&(v.type===1||v.type===3))&&gap>.01;
    const combo=r.events.filter(e=>e.cell===r.target&&['hit','charge'].includes(e.op));
    const end=combo.at(-1)?.local??combo.at(-1)?.at??.43;
    anticipate=smooth(p/.16)*smooth((.34-p)/.18);
    reach=smooth((p-.135)/.295)*smooth((1-p)/(1-end));
    if(gap>.01){
      heading=turn(heading,bearing(pos,target),(split?1:smooth(p/.11))*smooth((1-p)/.21));
      const forward=close?max(.26,gap-(v.type===24?.55:.62)):.065;
      const advance=forward*reach-anticipate*.065;
      x+=(target[0]-x)*advance/gap;z+=(target[1]-z)*advance/gap;
    }
    lift+=(fly?.2:beast?0:close?.115:.045)*sin(PI*smooth((p-.11)/.48));
    nod+=.16*anticipate-.09*reach;
  }else if(r?.fx){
    for(const e of r.events)if(e.cell===v.cell&&['hit','charge','sunder'].includes(e.op)){
      const u=(clock-e.at)/((1-split)*.32);
      if(u<0||u>=1)continue;
      if(beast&&!e.dodge&&!e.miss)motion={clip:'hit',time:u,mix:smooth(u/.08)*smooth((1-u)/.15)};
      const recoil=sin(PI*u)*(1-u),a=actor?bearing(l.cell(r.walk?.cell??actor.cell),pos):direction+PI;
      flash=max(flash,(1-u)**5);x+=.14*recoil*cos(a);z+=.14*recoil*sin(a);
      nod+=.21*recoil;heading=turn(heading,a+PI,recoil);
    }
  }
  const scale=v.type===1?.79:[8,15,16,23].includes(v.type)?.82:1.02;
  // IDOL uses lift for both camera and solar roots, including release poses.
  const ground=l.ground?.(x,z)??0;
  lift+=ground;
  const [sx,sy,d]=l.project(x,z,ground);
  // The workbench already articulates the full trunk and feet. Keep the
  // board's heading and recoil, but don't pitch planted paws into the floor.
  if(beast)nod*=v.type===8||v.type===21?0:.18;
  return {x,z,heading,nod,lift,flash,anticipate,reach,scale,v,idx,d,sx,sy,acting,walking,motion,phase:acting&&!walking?p:1};
}
export function poses39(l,visible,r,t,p){
  const list=[];
  visible.forEach((v,i)=>{
    if(v.hp<=0)return;
    const a=unit39(l,v,i,r,t,p);
    if(a.acting&&!a.walking&&a.phase>=.11&&a.phase<.43){
      const release=.11+.89*(r.split||0);
      a.release=unit39(l,v,i,r,t-(p-release)*r.duration/1000,release);
    }
    if(v.type===13&&a.acting&&!a.walking&&r.fx?.key==='unit:13'&&a.phase<.69){
      a.quills=quillWaves42(r.events);
      for(const wave of a.quills)for(const lane of wave.lanes){
        if(a.phase<lane.release||a.phase>=wave.contact)continue;
        const release=lane.release+(1-lane.release)*(r.split||0);
        lane.root=unit39(l,v,i,r,t-(p-release)*r.duration/1000,release);
      }
    }
    list.push(a);
  });
  return list;
}
// Guards don't have IDOL files. Give them solid mail, tabards and weapons
// instead of orienting their card paintings toward the lens.
export function guard39(actors,t){
  const m=new Quarry();
  for(const a of actors){
    const {v,heading,reach,walking,idx}=a;
    if(cards[v.type].kind!=='Soldier')continue;
    const medic=v.type===26,bow=v.type===25,steel=0xa9bac8,leather=0x4a2d23,trim=0xe6b563;
    const cloth=medic?0xeed9a2:bow?0x366540:v.side?0x95222c:0x245679;
    const step=walking?.107*sin(t*16):0,lift=a.lift+.009*sin(t*3+idx),yaw=heading-.24*reach;
    m.local=(x,y,z)=>[a.x+x*cos(yaw)-z*sin(yaw),y+lift,a.z+x*sin(yaw)+z*cos(yaw)];
    for(const s of [-1,1]){
      const x=s*(.05+step+.054*reach);
      m.drum(x,s*.061,0,.29,.036,.049,leather,7);
      m.box(x+.019,s*.061,0,.129,.072,.062,0x2a2022);
      m.drum(x,s*.061,.12,.133,.043,.049,steel,8);
    }
    m.drum(0,0,.158,.284,.158,.081,cloth,10);
    m.drum(0,0,.164,.023,.163,.16,trim,10);
    m.drum(0,0,.383,.223,.086,.128,medic?cloth:steel,10);
    m.drum(0,0,.372,.062,.105,.103,leather,10);
    m.drum(0,0,.602,.156,.082,.088,0xbd8151,10);
    m.drum(-.012,0,.676,.103,.119,.065,medic||bow?cloth:steel,10);
    m.drum(-.012,0,.67,.026,.123,.119,trim,10);
    m.drum(-.012,0,.778,.042,.065,.028,cloth,10);
    m.box(.079,0,.645,.03,.118,.028,0x2f1e23);
    for(const s of [-1,1]){
      m.drum(0,s*.138,.503,.109,.083,.061,bow?leather:steel,8);
      m.box(.117+reach*.034,s*.154,.461,.273+reach*.11,.071,.074,leather);
      m.drum(0,s*.138,.491,.024,.087,.089,trim,8);
    }
    if(medic){
      m.drum(.235,.144,.02,.884,.016,.018,leather,7);
      m.drum(.235,.144,.83,.09,.062,.009,0x79ffea,6,4);
      m.box(.14,-.138,.275,.13,.171,.17,leather);m.box(.21,-.138,.34,.02,.14,.026,trim);
    }else if(bow){
      const pt=j=>[.295-.17*(j/5)**2,.48+j*.073,.145];
      for(let j=-5;j<5;j++){
        const p=pt(j),q=pt(j+1);m.quad(p,q,[q[0]-.023,q[1],q[2]],[p[0]-.023,p[1],p[2]],trim);
      }
      m.box(.121,.145,.12,.008,.009,.73,0xefe3d5);
      m.box(.196,.13,.488,.54,.016,.016,steel);
    }else{
      const shaft=m.local;
      const angle=.76*(1-reach);
      const shaftPoint=(x,y,z)=>[x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle),z];
      m.local=(x,y,z)=>shaft(...shaftPoint(x,y,z).map((q,i)=>q+[.21+reach*.12,.5,0][i]));
      m.box(0,.15,0,.99,.023,.025,0x985e2c);
      m.tri([.48,-.04,.15],[.48,.06,.15],[.64,0,.15],steel);
      m.local=shaft;
      m.box(.19,-.134,.25,.053,.27,.39,cloth);m.box(.22,-.134,.419,.015,.29,.041,trim);m.box(.22,-.134,.255,.016,.035,.38,trim);
    }
  }
  return m.data;
}