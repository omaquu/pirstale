import { expandPlayerChest, playerBreathing } from './playerBreathing.js';

export const playerClips={walk:1.04,scratch:.92};
export const playerJointCount=20;
export const playerHeadJoint=3;

const rad=Math.PI/180;
const smooth=(a,b,value)=>{
  const t=Math.max(0,Math.min(1,(value-a)/(b-a)));
  return t*t*(3-2*t);
};
const pelvis=[0,.978,-.026];
const waist=[0,1.10,-.032];
const shoulders=[[.161,1.357,-.057],[-.161,1.357,-.060]];
const elbows=[[.232,1.151,-.025],[-.222,1.148,-.026]];
const wrists=[[.312,1.004,.020],[-.305,.999,.013]];
const hips=[[.085,.942,-.031],[-.085,.942,-.031]];
const knees=[[.098,.507,-.020],[-.098,.507,-.020]];
const ankles=[[.116,.085,-.021],[-.116,.085,-.021]];

export function bodyJoint(x,y,garment) {
  const side=x>0?0:1, radius=Math.abs(x);
  const arm=4+side*4;
  const leg=12+side*4;
  const armBoundary=.139+Math.max(0,1.279-y)*.34+Math.max(0,1.09-y)*.12;
  if (y>.735 && y<.968 && radius>.274) return arm+3;
  if (y>.785 && y<1.420 && radius>armBoundary) {
    if (y>1.203) return arm+smooth(0,.028,radius-armBoundary)*(1-smooth(1.379,1.419,y));
    if (y>1.045) return arm+1+(1-smooth(1.105,1.202,y));
    return arm+2+(1-smooth(.974,1.036,y));
  }
  if (!garment || y<.738 || y<.785 && radius<.128) {
    if (y<.650) {
      if (y>.23) return leg+1+(1-smooth(.457,.554,y));
      return leg+2+(1-smooth(.079,.117,y));
    }
    if (y<.968 && radius>.016) return leg+(1-smooth(.838,.968,y))*smooth(.016,.039,radius);
  }
  return 1+smooth(.930,1.235,y);
}

// [seconds, pelvis yaw, chest yaw, shoulder X/Y/Z, elbow X, wrist Y/Z].
const sweep=[
  [0,0,0,0,0,0,0,0,0],
  [.18,12,24,-32,23,29,-67,22,-11],
  [.33,16,30,-38,30,30,-69,25,-12],
  [.47,-13,-32,-83,-18,-33,-17,-18,22],
  [.60,-16,-37,-59,-38,-33,-24,-27,29],
  [.92,0,0,0,0,0,0,0,0]
];

export function makePlayerPose({Euler,Matrix4,Vector3}) {
  const bones=Array.from({length:playerJointCount},()=>new Matrix4());
  const euler=new Euler(0,0,0,'YXZ');
  const pivot=new Vector3(), shift=new Vector3();
  const translate=new Matrix4();
  const scratch=new Float32Array(8);
  function rotate(index,parent,at,x=0,y=0,z=0) {
    const matrix=bones[index].makeRotationFromEuler(euler.set(x*rad,y*rad,z*rad));
    pivot.fromArray(at);
    shift.copy(pivot).sub(pivot.applyMatrix4(matrix));
    matrix.setPosition(shift).premultiply(bones[parent]);
  }
  return (clip,time,fit,target)=>{
    if (clip==='idle' || clip==='dance' || clip==='hit') {
      const breathing=playerBreathing(time)
      const beat=time*2*Math.PI/.84, step=Math.sin(beat)
      const dance=clip==='dance' ? smooth(0,.15,time)*(1-smooth(2.12,2.4,time)) : 0
      const recoil=clip==='hit' ? smooth(0,.085,time)*(1-smooth(.11,.54,time)) : 0
      rotate(1,0,pelvis,0,7*dance*step,3*dance*step)
      bones[1].premultiply(translate.makeTranslation(.038*dance*step,-.025*recoil-.016*dance*Math.abs(step),-.040*recoil))
      rotate(2,1,waist,breathing.pitch-17*recoil,-19*dance*step+11*recoil,breathing.sway+4*dance*step)
      bones[2].elements[13]+=breathing.lift
      bones[playerHeadJoint].multiplyMatrices(bones[2],fit)
      for (let side=0;side<2;side++) {
        const arm=4+4*side,leg=12+4*side,sign=side ? -1 : 1
        const lift=dance*Math.max(0,sign*step)
        bones[arm].copy(bones[2])
        rotate(arm+1,arm,shoulders[side],-2-22*dance*(1+sign*step)-11*recoil,0,sign*(-14+breathing.shoulder+9*dance))
        rotate(arm+2,arm+1,elbows[side],-5-23*dance-15*recoil)
        bones[arm+3].copy(bones[arm+2])
        bones[leg].copy(bones[1])
        rotate(leg+1,leg,hips[side],-25*lift-8*recoil,3*sign*lift,-sign*7*lift)
        rotate(leg+2,leg+1,knees[side],50*lift+16*recoil)
        rotate(leg+3,leg+2,ankles[side],-18*lift-8*recoil)
      }
      expandPlayerChest(bones[2],breathing)
      for (let i=0;i<bones.length;i++) target.set(bones[i].elements,16*i)
      return
    }
    const walk=clip==='walk';
    const phase=time*2*Math.PI/playerClips.walk;
    const active=walk?smooth(0,.18,time):0;
    scratch.fill(0);
    if (clip==='scratch') {
      const end=sweep.findIndex(frame=>frame[0]>=time);
      if (end>0) {
        const a=sweep[end-1], b=sweep[end];
        const t=smooth(a[0],b[0],time);
        for (let i=0;i<8;i++) scratch[i]=a[i+1]+(b[i+1]-a[i+1])*t;
      }
    }
    const [hipTurn,chestTurn,sx,sy,sz,ex,wy,wz]=scratch;
    rotate(1,0,pelvis,0,active*5*Math.sin(phase)+hipTurn,active*2*Math.cos(phase));
    const bob=active*(.006-.012*Math.cos(phase*2));
    const lunge=clip==='scratch'?smooth(.29,.48,time)*(1-smooth(.54,.91,time)):0;
    bones[1].premultiply(translate.makeTranslation(active*.012*Math.cos(phase),bob-.021*lunge,.055*lunge));
    rotate(2,1,waist,active*3+9*lunge,-active*8*Math.sin(phase)+chestTurn,active*1.6*Math.cos(phase)+3*lunge);
    bones[playerHeadJoint].multiplyMatrices(bones[2],fit);
    for (let side=0;side<2;side++) {
      const arm=4+side*4, leg=12+side*4;
      const sign=side===0?1:-1;
      const swing=sign*Math.cos(phase)*active;
      const lift=Math.max(0,sign*Math.sin(phase))*active;
      bones[arm].copy(bones[2]);
      bones[leg].copy(bones[1]);
      rotate(arm+1,arm,shoulders[side],22*swing+(side===0?sx:12*lunge),side===0?sy:15*lunge,
        -9*sign*active+(side===0?sz:10*lunge));
      rotate(arm+2,arm+1,elbows[side],-active*10+5*swing+(side===0?ex:-18*lunge));
      rotate(arm+3,arm+2,wrists[side],4*swing,side===0?wy:0,side===0?wz:0);
      rotate(leg+1,leg,hips[side],-24*swing-3*lift+(side===0?-8*lunge:5*lunge));
      rotate(leg+2,leg+1,knees[side],33*lift+7*lunge);
      rotate(leg+3,leg+2,ankles[side],7*swing-18*lift);
    }
    for (let i=0;i<bones.length;i++) target.set(bones[i].elements,16*i);
  };
}
