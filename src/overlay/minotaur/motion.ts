import { Euler, Matrix4, Vector3 } from 'three'
import { type Vec } from './geometry'

export const minotaurHome:Vec=[0,.012,-2.36]
export const minotaurScale=.83
export const moves={
  charge:{name:'Sarvirynnäkkö',impact:1.04,duration:2.25,damage:16},
  axe:{name:'Labryksen isku',impact:1.24,duration:2.62,damage:22},
} as const
export type MinotaurMove=keyof typeof moves
export type Trial={move:MinotaurMove;at:number;target:Vec}
const smooth=(t:number)=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
const pivot=new Vector3(),rot=new Matrix4(),euler=new Euler()
function joint(pose:Float32Array,index:number,origin:Vec,rx:number,ry:number,rz:number,parent?:Matrix4){
  const m=rot.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ'))
  pivot.fromArray(origin).applyMatrix4(m)
  m.setPosition(origin[0]-pivot.x,origin[1]-pivot.y,origin[2]-pivot.z)
  if(parent)m.premultiply(parent)
  m.toArray(pose,index*16)
}
const contact = new Vector3(), socket = new Matrix4()
const core=new Matrix4(),left:Vec=[-.55,1.96,0],right:Vec=[.55,1.96,0]
export function samplePose(pose:Float32Array,time:number,trial:Trial|undefined,age:number,reduced:boolean){
  const idle=reduced?0:Math.sin(time*1.65)
  const move=trial && moves[trial.move],attack=Boolean(move&&age>=0&&age<=move.duration)
  let push=0,swing=0,rear=0,bearing=0,aimX=0,aimZ=0
  if(attack&&trial&&move){
    const dx=trial.target[0]-minotaurHome[0],dz=trial.target[2]-minotaurHome[2]
    const retreat=1-smooth((age-move.impact-.17)/(move.duration-move.impact-.17))
    push=smooth((age-.34)/(move.impact-.34))*retreat
    rear=smooth(age/.36)*(1-smooth((age-.34)/.43))
    swing=smooth((age-.55)/(move.impact-.55))*retreat
    bearing=Math.atan2(dx,dz)*smooth(age/.37)*retreat
    aimX = dx * push
    aimZ = dz * push
  }
  const rushing=trial?.move==='charge'
  joint(pose,1,[0,1.11,0],idle*.016-.12*rear+(rushing?.68:.19)*push,(rushing?.02:.29)*(rear-swing),0)
  core.fromArray(pose,16)
  joint(pose,2,[0,2.14,-.04],.035*idle+(rushing?1.49:.16)*push,0,0,core)
  joint(pose,3,left,.035*idle+.34*rear-.52*swing,0,-.08*rear,core)
  joint(pose,4,right,-.04*idle-(rushing?.35:1.62)*rear+(rushing?.43:1.56)*swing,.21*(swing-rear),-.20*rear,core)
  if (push && trial) {
    // At impact the actual horn or blade meets the target even on the two outermost seats.
    if (rushing) contact.set(.704,3.14,.159)
    else contact.set(1.472,2.14,.36)
    contact.applyMatrix4(socket.fromArray(pose, (rushing ? 2 : 4) * 16)).multiplyScalar(minotaurScale)
    const cosine = Math.cos(bearing), sine = Math.sin(bearing)
    aimX -= push * (contact.x * cosine + contact.z * sine)
    aimZ -= push * (contact.z * cosine - contact.x * sine)
  }
  return {x:minotaurHome[0]+aimX,y:minotaurHome[1]+(reduced?0:.012*idle),z:minotaurHome[2]+aimZ,yaw:bearing}
}
