import { Surface, tau, type Vec } from './geometry'

const hide = 0x8e7664, warm = 0xa38e79, flank = 0x5d564f
const mane = 0x454643, fur = 0x5c5a51, hoof = 0x514b42
export const shoulders: Vec[] = [[-.54, 2.01, -.025], [.54, 2.01, -.025]]
export const rightHorn: Vec = [.652, 3.18, .234]
export const rightKnuckle: Vec = [.907, 1.16, .327]
type Section = [height:number, x:number, z:number, width:number, depth:number]

function mix(a:number,b:number,t:number) {
  t=Math.min(1,Math.max(0,t))
  const channel=(shift:number)=>Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)
  return (channel(16)<<16)|(channel(8)<<8)|channel(0)
}

// Cross sections run in anatomical height order; local displacements sculpt a single continuous hide.
function skin(s:Surface, knots:Section[], space:number, pigment:(x:number,y:number,z:number,angle:number)=>number,
  relief?:(y:number,a:number)=>number) {
  function sample(y:number,a:number):Vec {
    let j=0
    while(j<knots.length-2 && knots[j+1][0]<y)j++
    const lo=knots[j],hi=knots[j+1],before=knots[Math.max(0,j-1)],after=knots[Math.min(knots.length-1,j+2)]
    const span=hi[0]-lo[0], t=Math.max(0,Math.min(1,(y-lo[0])/span))
    const smooth=(k:number)=>{
      const m=(hi[k]-before[k])*span/(hi[0]-before[0])
      const n=(after[k]-lo[k])*span/(after[0]-lo[0])
      return (2*t*t*t-3*t*t+1)*lo[k]+(t*t*t-2*t*t+t)*m+(-2*t*t*t+3*t*t)*hi[k]+(t*t*t-t*t)*n
    }
    const bump=relief?.(y,a)??0
    return [smooth(1)+(smooth(3)+bump)*Math.sin(a),y,smooth(2)+(smooth(4)+bump)*Math.cos(a)]
  }
  const low=knots[0][0],high=knots[knots.length-1][0],rows=Math.ceil((high-low)/space)
  for(let i=0;i<=rows;i++){
    const y=low+(high-low)*i/rows
    const radius=(Math.abs(sample(y,Math.PI/2)[0]-sample(y,-Math.PI/2)[0])+Math.abs(sample(y,0)[2]-sample(y,Math.PI)[2]))*.25
    const n=Math.max(8,Math.ceil(tau*radius/space))
    for(let k=0;k<n;k++){
      const a=tau*(k+.5*(i%2))/n, p=sample(y,a)
      const du=sample(y,a+.008),dv=sample(Math.min(high,y+.002),a),base=sample(Math.max(low,y-.002),a)
      const tx=du[0]-p[0],tz=du[2]-p[2],dx=dv[0]-base[0],dy=dv[1]-base[1],dz=dv[2]-base[2]
      s.dot(p,[-tz*dy,tz*dx-tx*dz,tx*dy],space*.96,pigment(...p,a),1,.40)
    }
  }
}

export function buildMinotaur(){
  const s=new Surface()
  let seed=3187
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const grain=(x:number,y:number,z:number)=>.5+.17*Math.sin(19*x+9*y+12*z)*Math.sin(17*y-11*z)+.16*(rand()-.5)
  function bodyColour(x:number,y:number,z:number,a:number){return mix(flank,warm,.44+.29*Math.cos(a)+.29*grain(x,y,z))}
  for(const sign of [-1,1]){
    const f=sign===1?-.15:.24
    const leg:Section[]=[
      [.07,.405*sign,-.04+f,.12,.19],[.24,.405*sign,-.08+f,.116,.14],
      [.44,.40*sign,-.13+f,.137,.137],[.63,.37*sign,.005+f,.16,.17],
      [.78,.36*sign,.08+f,.151,.165],[.90,.32*sign,.08+f,.196,.206],
      [1.12,.262*sign,-.013+f,.224,.247],[1.33,.217*sign,-.046+f,.179,.19]]
    skin(s,leg,.030,(x,y,z,a)=>{
      const quadriceps=Math.sin(a*3+sign*(y-.88)*3)
      const muscle=Math.max(0,1-Math.abs(y-.96)*4)
      return mix(0x48443d,mix(bodyColour(x,y,z,a),flank,muscle*(.20+.18*quadriceps)),Math.min(1,y*1.45))
    },(y,a)=>.018*Math.cos(a*3+sign*3*(y-.88))*Math.max(0,1-Math.abs(y-.94)*3.2))
    s.oval([sign*.361,.775,.188+f],[.090,.103,.057],0x8c7967,.024)
    s.shape=1
    for(const toe of [-1,1]){
      const x=sign*.406+toe*.063
      skin(s,[[.012,x,.015+f,.071,.172],[.045,x,.02+f,.076,.178],[.127,x,-.018+f,.067,.135],[.196,x,-.052+f,.043,.095]],.022,
        (x,y,z)=>mix(hoof,0x84806d,.20+.24*Math.cos((x+z*.31)*98)+.18*Math.cos(y*18)))
    }
    s.shape=0
  }

  s.joint=1
  const torso:Section[]=[[1.07,0,-.045,.24,.18],[1.26,0,-.048,.395,.235],[1.44,0,-.045,.31,.215],[1.61,0,-.055,.345,.223],
    [1.80,0,-.068,.465,.26],[1.97,0,-.066,.568,.285],[2.075,0,-.048,.527,.261],[2.177,0,-.018,.29,.198],[2.29,0,.013,.21,.18]]
  skin(s,torso,.024,(x,y,z,a)=>{
    const g=(v:number)=>Math.exp(-v*v)
    const front=Math.max(0,Math.cos(a)), side=Math.abs(Math.sin(a))
    const fold=.39*g((y-1.865-.048*side)/.036)*g((side-.46)/.51)
    const sternum=.24*g(x/.043)*g((y-1.94)/.18)
    const abs=.22*g((y-1.62)/.12)*(.5+.5*Math.cos((y-1.61)*58))*g((side-.25)/.29)
    return mix(bodyColour(x,y,z,a),0x433d38,front*(fold+sternum+abs))
  },(y,a)=>{
    const x=Math.abs(Math.sin(a)),front=Math.max(0,Math.cos(a))
    const bell=(v:number)=>Math.exp(-v*v)
    const pec=.117*bell((y-1.955+.039*x)/.101)*Math.sin(Math.PI*x)**.80
    const abs=.044*bell((y-1.635)/.17)*bell((x-.32)/.25)*(.62+.38*Math.cos((y-1.64)*55))
    const serratus=.030*bell((y-1.77)/.13)*bell((x-.76)/.19)*Math.cos(60*y+5*x)
    return (pec+abs+serratus)*front + .027*(1-front)*bell((y-1.92)/.17)
  })
  // A single stitched hide, falling from the hip rather than a solid cylindrical skirt.
  for(const front of [-1,1]){
    for(let i=0;i<=30;i++)for(let j=0;j<=32;j++){
      const t=i/30,v=j/16-1
      const hem=(front===1?.59:.77)+.12*Math.abs(v)+.048*Math.sin(v*7+.8)+.023*Math.sin(v*21)
      const y=1.38+(hem-1.38)*t, x=.032*Math.sin(3*t)+v*(.282-.064*t)
      const z=front*(.194+.095*(1-v*v)+t*.054+.026*Math.cos(v*10+2*t))-.02
      s.dot([x,y,z],[v*.30,.02,front],.025,mix(0x645442,0xb4a38a,.48+.27*Math.cos(v*9+t*2)+.18*Math.sin(v*21-t*3)),1,.29)
    }
  }
  skin(s,[[1.31,0,-.038,.37,.277],[1.355,0,-.035,.373,.281],[1.395,0,-.036,.357,.269]],.024,
    (x,y,z)=>mix(0x422f28,0x76513b,.42+.25*Math.sin(x*77+y*17+z*11)))
  s.oval([.122,1.353,.234],[.055,.041,.018],0x87755a,.014)
  skin(s,[[2.04,0,-.05,.30,.239],[2.20,0,-.038,.31,.25],[2.38,0,.01,.238,.20]],.033,()=>fur)
  s.joint=2
  // Bull skull: a broad poll, pinched eye sockets, long sloping bridge and a fleshy nose pad.
  skin(s,[[2.252,0,.33,.104,.09],[2.32,0,.301,.157,.172],[2.395,0,.226,.183,.23],
    [2.484,0,.14,.212,.243],[2.575,0,.072,.237,.207],[2.658,0,.035,.224,.177],[2.714,0,.018,.12,.107]],.021,
    (x,y,z,a)=>mix(mane,0x89887e,.20+.35*grain(x,y,z)+.20*Math.max(0,Math.cos(a))))
  s.oval([0,2.369,.443],[.164,.076,.092],0x706759,.018)
  for(const sign of [-1,1]){
    s.oval([sign*.086,2.396,.506],[.040,.020,.023],0x251e1d,.012)
    s.oval([sign*.167,2.527,.308],[.051,.023,.043],0x352e26,.013)
    s.oval([sign*.185,2.527,.335],[.019,.011,.018],0x99805d,.008)
    s.oval([sign*.19,2.528,.344],[.009,.008,.013],0x201c1a,.007)
    s.tube(t=>[sign*(.09+.137*t),2.555+.036*t,.349-.108*t],t=>.033-.011*t,fur,.016)
    s.tube(t=>[sign*(.177+.235*t),2.526+.005*Math.sin(Math.PI*t)-.057*t,.026-.053*t],t=>.014+.067*Math.sin(Math.PI*t)**.7,
      (_t,a)=>Math.cos(a)>.05?0x5c4a3e:fur,.020)
    s.tube(t=>[sign*(.178+.427*t+.105*Math.sin(Math.PI*t)+.047*t*t),2.588+.116*t+.476*t*t,.003-.12*Math.sin(Math.PI*t)+.231*t*t],
      t=>(.104*(1-t)**.81+.003)*(1+.045*Math.cos(76*t)),(t,a)=>mix(0x514f47,0xd4c9ad,.12+.80*t+.042*Math.cos(58*t)+.095*Math.cos(a)),.017,t=>t<.22 && Math.cos(t*76)>.6 ? 1 : 0)
  }
  // The split upper lip and tapered lower jaw join the nose to the chin in profile.
  s.oval([0,2.285,.407],[.125,.048,.095],0x544e47,.016)
  for(const sign of [-1,1]){
    s.tube(t=>[sign*(.018+.12*t),2.321-.014*Math.sin(t*Math.PI)+.022*t,.481-.067*t*t],
      t=>.006+.002*Math.sin(Math.PI*t),0x312f2d,.012)
    s.tube(t=>[sign*(.13+.074*t),2.375+.112*t,.358-.114*t],t=>.024*Math.sin(Math.PI*t)+.010,fur,.018)
  }
  // Wool along the poll and cheeks has a directional lay. Tips overlap the base coat and ear roots.
  for(let i=0;i<148;i++){
    const a=rand()*tau, c=Math.cos(a), sn=Math.sin(a)
    const x=.191*sn,z=.047+.164*c,h=2.635+.061*rand(), length=.064+.045*rand()
    s.tube(t=>[x+sn*.050*t,h+.037*Math.sin(t*Math.PI)-t*length,z+c*.047*t],t=>.019*(1-t)+.003,mix(mane,0x787566,rand()*.78),.018)
  }
  for(const sign of [-1,1])for(let i=0;i<34;i++){
    const x=sign*(.169+rand()*.053),y=2.455+rand()*.126,z=.067+rand()*.134
    s.tube(t=>[x+sign*t*.039,y-t*(.057+.008*Math.cos(i)),z-.033*t],t=>.023*(1-t)+.003,mix(mane,fur,rand()),.017)
  }
  // Wisps on the nape, the underside of the jaw and the cheeks break up the short dark coat.
  for(let i=0;i<92;i++){
    const a=rand()*tau,h=2.40+rand()*.21
    if(Math.cos(a)>.57)continue
    const x=.209*Math.sin(a),z=.055+.19*Math.cos(a),length=.09+.13*rand()
    s.tube(t=>[x+Math.sin(a)*.044*t,h-length*t,z+.04*Math.cos(a)*t],t=>.022*(1-t)+.003,mix(mane,fur,rand()),.017)
  }

  for(const [index,sign] of [-1,1].entries()){
    s.joint=index+3
    const reach=sign===1?.13:0
    const arm:Section[]=[
      [sign<0?1.138:1.10,.868*sign,.16+reach,.072,.062],[1.17,.889*sign,.148+reach,.114,.098],
      [1.26,.891*sign,.115+reach,.098,.096],[1.38,.868*sign,.078+reach,.098,.112],
      [1.52,.849*sign,.034+reach,.135,.153],[1.64,.809*sign,-.011+reach,.123,.123],
      [1.72,.76*sign,-.026+reach,.14,.145],[1.83,.715*sign,-.033+.6*reach,.164,.186],
      [1.968,.609*sign,-.041+.36*reach,.194,.207],[2.053,.57*sign,-.05,.178,.182],[2.129,.55*sign,-.067,.099,.111],[2.15,.537*sign,-.07,.037,.057]]
    skin(s,arm,.026,(x,y,z,a)=>{
      if(y>1.405&&y<1.545 || sign<0&&y>1.76&&y<1.80)return mix(0x412f29,0x825c40,.46+.25*Math.sin(y*116+Math.sin(a)*1.5))
      return bodyColour(x,y,z,a)
    })
    for(let j=0;j<4;j++){
      const x=(.832+.035*j)*sign, y=1.145+.019*Math.abs(j-1),z=.193+reach
      const loose=sign<0
      s.tube(t=>[x+sign*((j-1.5)*(loose?.018:.007)-.012)*t,y-(loose?.134:.093)*Math.sin(Math.PI*.68*t),
        z+.033*Math.sin(Math.PI*t)-(loose?.031:.053)*t],t=>.023-.008*t,hide,.013)
    }
    s.tube(t=>[sign*(.81-.041*Math.sin(Math.PI*t)),1.225-.082*t,.17+reach+.036*t],t=>.035-.014*t,hide,.015)
  }
  return s.finish(5)
}


