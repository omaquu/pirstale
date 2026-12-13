import { Surface, tau, type Vec } from './geometry'
import { loadMinotaur, studyPoint, minotaurJoints as J } from './sculpt'
import type { GaussianModel } from '../GaussianActor'

const { sin, cos, abs, PI }=Math
const gold=0xe2953d, light=0xffda84, iron=0x392136, bronze=0x904321
const p=(x:number,y:number,z:number)=>studyPoint(220+x,y,z)
const metal=(a:number)=>cos(a*3)>.62?light:sin(a*5)>.15?gold:bronze
const plate=(t:number,a:number)=>{
  const u=(a/tau*10)%1
  if(t<.12||t>.86)return metal(a)
  if(t<.19||t>.79)return 0x210f19
  return abs(t-.5)<.065&&u<.72||abs(u-.68)<.09&&t>.49||abs(u-.19)<.08&&t<.49 ? gold : cos(a*4)>.4?0x823820:iron
}

// Fit to the original anatomy and its thirteen joints, not to the camera. The existing
// horn cores remain inside the cast bronze shells. All layers share a single sort/draw.
function dress(base:GaussianModel):GaussianModel {
  const s=new Surface()
  const oval=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,step=1.6)=>s.oval(p(x,y,z),[w/115,h/115,d/115],c,step/115)
  for(const [i,b] of [-1,1].entries()){
    s.joint=J.head
    const horn:Vec[]=[[20,27,-4],[38,31,-6],[55,35,-7],[69,32,-2],[78,24,3],[82,12,8],[79,2,13],[71,-9,18]]
    s.tube(t=>{
      const f=t*(horn.length-1),k=Math.min(horn.length-2,Math.floor(f)),a=horn[k],q=horn[k+1],u=f-k
      return p(b*(a[0]+u*(q[0]-a[0])),a[1]+u*(q[1]-a[1]),a[2]+u*(q[2]-a[2]))
    },t=>(13*(1-t)**.65+.25)*(1+.04*cos(97*t)+(t>.55&&t<.79?.23:0))/115,
      (t,a)=>t<.14||t>.56?abs(t-.59)<.022||abs(t-.77)<.025?light:metal(a+t):cos(t*82)>.69?0x99512c:sin(a)>.12?0xffdda1:0xdd994f,.011)
    // Ember eyes under a dark, angled brow, and braided cheek locks.
    s.tube(t=>p(b*(7+14*t),46-6*t,34-13*t),t=>(2+2*sin(PI*t))/115,0x1e0e16,.009)
    s.tube(t=>p(b*(8+12*t),46-5*t,37-12*t),t=>(.7+1.9*sin(PI*t))/115,0xff5605,.007)
    oval(b*13,44,33,1.9,1.4,1.8,0xfffa72,.8)
    s.tube(t=>p(b*(4+19*t),41-9*t,36-16*t),t=>(5-2*t)/115,0x622620,.012)
    for(let n=0;n<11;n++)oval(b*(23+1.7*sin(n*2)),50+n*4,14+n*1.35,4.6,4.7,5,n%6===1?gold:n%2?0x4c201f:0x321321,1.7)
    for(let n=0;n<17;n++){
      const x=2+n*1.12,y=10+4*cos(n*4),z=18*sin(n*14)
      s.tube(t=>p(b*(x+6*t*t),y-13*sin(PI*t)+7*t,z-30*t),t=>(.4+5*(1-t))/115,n%3?0x381a20:0x642821,.016)
    }
    for(let n=0;n<8;n++){
      s.tube(t=>p(b*(2+n)*(1-.45*t),77+(25-n)*t,40-6*t+4*sin(PI*t)),t=>(.3+4*(1-t))/115,n%3?0x421920:0x7d3726,.016)
    }
    s.joint=J.upperArm+i
    s.shape=1
    // Domed pauldrons with raised key frieze, rolled rims and studs.
    s.tube(t=>p(b*(52+17*t),61+53*t,-2),t=>(6+27*Math.sin(t*PI*.58)**.65)/115,plate,.016)
    oval(b*52,62,-2,9,5,9,gold)
    for(let n=-2;n<=2;n++)oval(b*(65+32*sin(n*.55)),100,-2+32*cos(n*.55),2.6,2.6,2.6,light,1.3)
    s.joint=J.forearm+i
    s.tube(t=>p(b*(88+12*t),165+48*t,2-b*9),t=>(23-5*t+1.7*cos(t*tau))/115,plate,.015)
    s.joint=J.shin+i
    s.tube(t=>p(b*(47+5*t),291+35*t,10-12*t+b*9),t=>(22+2*sin(t*PI))/115,plate,.017)
    s.shape=0
    s.joint=J.chest
    for(let j=0;j<=72;j++)for(let k=0;k<=32;k++){
      const v=j/72,u=k/32,x=b*(u*(64+v*15)+v*3),y=80+v*(195-37*u+7*sin(11*u+b))
      const fold=sin(u*18+v*2+b),z=-43-26*v+7*fold+u*u*8
      s.dot(p(x,y,z),[b*fold,.12,-1],.026,j===69||k===31?gold:fold>.45?0xd22131:fold<-.35?0x550f24:0x921429,1,.45)
    }
  }
  s.joint=J.head
  oval(0,68,56,14,7,9,0x40202a,1.15)
  for(const b of [-1,1])oval(b*7,67,63,3.8,2.9,2.3,0x1d0f18,1)
  s.tube(t=>p(6.6*sin(t*tau),75+7.5*cos(t*tau),64+2*cos(t*tau)),()=>1.55/115,(_,a)=>metal(a),.008)
  s.joint=J.hips
  s.shape=1
  for(let i=-2;i<=2;i++){
    const a=i*.43,h=105-abs(i)*21
    for(let j=0;j<=h;j+=2)for(let k=-6;k<=6;k++){
      const t=j/h,angle=a+k*.035*(1-.23*t),border=abs(k)===6||j>h-6
      s.dot(p((51+17*t)*sin(angle),205+j-abs(k)*t,(42+t*6)*cos(angle)+4*cos(k*.38)),[sin(angle),.1,cos(angle)],.019,
        border?bronze:cos(k*.65+i)>.1?0xc5222b:0x700f22,1,.4)
    }
  }
  s.tube(t=>p(49*sin(t*tau),200,36*cos(t*tau)),()=>.073,0x482322,.022)
  oval(0,200,43,17,17,8,gold);oval(0,200,49,12,12,5,iron)
  for(const b of [-1,1])s.tube(t=>p(b*10*t,207-13*t,54),()=>.018,gold,.013)
  const trim=s.finish(base.jointCount)
  function join(a:Float32Array,b:Float32Array){const out=new Float32Array(a.length+b.length);out.set(a);out.set(b,a.length);return out}
  const points=join(base.points,trim.points)
  const shapes=new Uint8Array(base.skin.length+trim.skin.length)
  shapes.set(base.shapes!);shapes.set(trim.shapes!,base.skin.length)
  // Broad ribcage, spread stance, weight in the knuckles and a swept crown.
  for(let i=0;i<points.length;i+=10){
    const y=points[i+1],joint=i<base.points.length?base.skin[i/10]:trim.skin[(i-base.points.length)/10]
    const head=joint===J.head
    // Tuck the original horn tips into the thicker, wider bronze sheaths.
    if(head&&i<base.points.length&&Math.abs(points[i])>.38&&y>3.44){
      points[i]*=.85
      points[i+1]=3.5
      points[i+2]=-.055
    }
    points[i]*=head?1.52:1.24
    points[i+2]*=head?1.18:1.12
    if(head)points[i+1]=3.29+(points[i+1]-3.29)*1.14
    points[i+3]*=1.2;points[i+5]*=1.2
    if(i<base.points.length){
      const hoof=joint>=J.foot?.32:1
      points[i+6]*=1.25*hoof;points[i+7]*=1.08*hoof;points[i+8]*=1.08*hoof
    }
  }
  return {points,skin:join(base.skin,trim.skin),normals:join(base.normals!,trim.normals!),rotations:join(base.rotations!,trim.rotations!),shapes,jointCount:base.jointCount}
}
let model:Promise<GaussianModel>|undefined
export function loadBullKing(){return model??=loadMinotaur().then(dress).catch(e=>{model=undefined;throw e})}
