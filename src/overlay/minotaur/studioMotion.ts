import { Euler, Matrix4, Vector3 } from 'three'
import { minotaurJoints as J, studyPoint } from './sculpt'
import type { Vec } from './geometry'

export type StudioAction='idle'|'gore'|'strike'|'recoil'
const pivots:Vec[]=[studyPoint(220,204,0),studyPoint(220,192,-3),studyPoint(220,62,-7)]
for(const [x,y,z] of [[278,98,0],[304,155,0],[252,217,0],[267,292,9],[283,409,5]]){
 for(const sign of [-1,1]) pivots.push(studyPoint(220+sign*(x-220)*1.24,y,z*1.12))
}
const parent=[-1,0,1,1,1,3,4,0,0,7,8,9,10]
const transforms=pivots.map(()=>new Matrix4())
const point=new Vector3(), rotation=new Euler()
function ease(t:number){const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
function hit(t:number,windup:number,impact:number,returnAt:number){
 return ease((t-windup)/(impact-windup))*(1-ease((t-impact)/(returnAt-impact)))
}
export function poseMinotaur(pose:Float32Array,time:number,action:StudioAction,age:number,reduced:boolean,chargeCrouch=0,strikeReach=0){
 const breath=reduced?0:Math.sin(time*1.72)
 const aim=action==='gore'?hit(age,0,.52,1.05):0
 const gore=action==='gore'?hit(age,.47,.86,1.7):0
 const windup=action==='strike'?hit(age,0,.58,.96):0
 const strike=action==='strike'?hit(age,.52,.85,1.75):0
 const recoil=action==='recoil'?hit(age,0,.18,1.12):0
 const angles:Vec[]=[
  [0,0,0],[.025+.015*breath+.22*aim-.20*gore-.12*recoil+1.86*chargeCrouch+.77*strikeReach,-.09+.37*windup-.49*strike,-.024],
  [.035+.022*breath+.39*aim-.38*gore-.19*recoil+.34*chargeCrouch,.045+.025*breath,.015],
  [.06-.035*breath-.13*gore,-.02,.04-.04*recoil],
  [-.085+.02*breath+.62*windup-.94*strike+.16*recoil+.55*strikeReach,-.08-.32*strike,-.06-.18*windup],
  [-.17-.022*breath,0,.025],[-.12-.54*windup+.1*strike,.20*strike,0],
  [-.065-.05*gore-.76*chargeCrouch,0,-.013],[.07+.06*gore-.81*chargeCrouch,0,.01],
  [.095+1.45*chargeCrouch,0,0],[-.035+1.51*chargeCrouch,0,0],
  [-.025-.67*chargeCrouch,0,0],[.012-.72*chargeCrouch,0,0],
 ]
 for(let j=J.hips;j<transforms.length;j++){
  const m=transforms[j],v=pivots[j],[x,y,z]=angles[j]
  m.makeRotationFromEuler(rotation.set(x,y,z,'YXZ'))
  point.fromArray(v).applyMatrix4(m)
  m.setPosition(v[0]-point.x,v[1]-point.y,v[2]-point.z)
  if(parent[j]>=0)m.premultiply(transforms[parent[j]])
  m.toArray(pose,j*16)
 }
}

