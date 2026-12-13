import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { makePlayerPose, playerHeadJoint, playerJointCount } from './playerMotion.js'

export const weaponScale = 1.35
export const weaponJoint = 20
export const offhandJoint = 21
export const stringJoint = 22
export const arrowJoint = 23
export const battleJointCount = 24
export const releaseMs = 580
export const playerModelScale = .67
const shoulder = [[.161,1.357,-.057],[-.161,1.357,-.060]]
const elbow = [[.232,1.151,-.025],[-.222,1.148,-.026]]
const wrist = [[.312,1.004,.020],[-.305,.999,.013]]
export const palms = [[.332,.884,.058],[-.332,.884,.044]]
const up = new Vector3(0,1,0), front = new Vector3(0,0,1)

// Seconds, upper-arm forward swing, shoulder abduction, shoulder yaw, elbow flexion, palm roll.
// Rotations are relative to the parent segment in the scan's bind pose.
const clawAngles = [
  [0,0,0,0,0,0],
  [.24,15,23,12,43,9],
  [.38,21,29,17,50,12],
  [.58,57,10,-17,18,-6],
  [.69,49,6,-23,14,-9],
  [.88,0,0,0,0,0],
]

const blade = [
  [.31,.34,1.35,.17], [.43,.34,1.41,.18],
  [.58,.10,1.29,.34], [.73,.02,1.18,.32],
  [.91,.23,1.08,.22],
]
const thrust = [
  [.33,.30,1.21,.015], [.47,.33,1.23,.04],
  [.58,.19,1.32,.37], [.74,.20,1.29,.34],
]
const shield = [
  [.32,.25,1.26,.17], [.58,.15,1.32,.37],
  [.73,.17,1.28,.33],
]
const staff = [
  [.31,.34,1.28,.19], [.45,.31,1.31,.24],
  [.58,.20,1.28,.40], [1.44,.20,1.28,.40],
]
const bowHand = [
  [.30,.18,1.27,.23], [.49,.085,1.36,.355],
  [.58,.085,1.36,.355], [.76,.092,1.35,.35],
]
const drawHand = [
  [.22,.23,1.22,.27], [.48,.27,1.37,.19],
  [.58,.27,1.37,.19], [.69,.27,1.37,.19],
]

const rad = Math.PI / 180
const smooth = value => { const t=Math.max(0,Math.min(1,value)); return t*t*(3-2*t) }
const ramp = (time,a,b) => smooth((time-a)/(b-a))

function sampleHand(track,time,end,side,position) {
  const rest = palms[side], sign = side ? -1 : 1
  let a, b
  for (const key of track) {
    if (time <= key[0]) { b=key; break }
    a=key
  }
  const u = ramp(time,a?.[0] ?? 0,b?.[0] ?? end)
  const av = a ? [a[1]*sign,a[2],a[3]] : rest
  const bv = b ? [b[1]*sign,b[2],b[3]] : rest
  position.set(av[0]+(bv[0]-av[0])*u,av[1]+(bv[1]-av[1])*u,av[2]+(bv[2]-av[2])*u)

}

export function createPlayerBattlePose() {
  const base = makePlayerPose({Euler,Matrix4,Vector3})
  const idlePose = new Float32Array(playerJointCount*16)
  const head = new Matrix4().makeRotationX(-11*rad)
  const neck = new Vector3(.003,1.516,-.041)
  head.setPosition(neck.clone().add(new Vector3(0,-.0135,.032)).sub(neck.applyMatrix4(head)))
  const joints = Array.from({length:battleJointCount},()=>new Matrix4())
  const jointsPos = [shoulder,elbow,wrist,palms].map(pair=>pair.map(v=>new Vector3(...v)))
  const upper = [0,1].map(s=>jointsPos[1][s].clone().sub(jointsPos[0][s]))
  const fore = [0,1].map(s=>jointsPos[3][s].clone().sub(jointsPos[1][s]))
  const hand = new Vector3(), dir = new Vector3(), pole = new Vector3()
  const elbowAt = new Vector3(), palmAt = new Vector3(), start = new Vector3(), bind = new Vector3()
  const desired = new Vector3(), axis = new Vector3(), gap = new Vector3(), nock = new Vector3()
  const rightPalm = new Vector3(), leftPalm = new Vector3(), e = new Euler()
  const handQ = new Quaternion(), q = new Quaternion(), tmpQ = new Quaternion(), weaponQ = new Quaternion()
  const shoulderRoll = new Matrix4()
  const gripRotation = new Quaternion().setFromEuler(new Euler(106*rad,0,-8*rad))
  const shieldGrip = new Quaternion().setFromEuler(new Euler(24*rad,0,-17*rad))
  const bowRest = new Quaternion().setFromEuler(new Euler(0,0,9*rad))
  const one = new Vector3(1,1,1)
  const restMatrix = new Matrix4()
  const restQ = new Quaternion(), activeQ = new Quaternion()
  const restParentQ = new Quaternion(), activeParentQ = new Quaternion(), blendedQ = new Quaternion()
  const activeAt = new Vector3()
  function easeArmIn(arm, side, amount, pose) {
    // Interpolate local rotations so each elbow remains on its hinge.
    restParentQ.setFromRotationMatrix(restMatrix.fromArray(pose,arm*16))
    activeParentQ.setFromRotationMatrix(joints[arm])
    blendedQ.copy(activeParentQ)
    for (let i=1;i<=3;i++) {
      const joint = arm+i, pivot = jointsPos[i-1][side]
      restQ.setFromRotationMatrix(restMatrix.fromArray(pose,joint*16))
      activeQ.setFromRotationMatrix(joints[joint])
      restParentQ.invert().multiply(restQ)
      activeParentQ.invert().multiply(activeQ)
      blendedQ.multiply(restParentQ.slerp(activeParentQ,amount))
      restParentQ.copy(restQ)
      activeParentQ.copy(activeQ)
      activeAt.copy(pivot).applyMatrix4(joints[joint-1])
      transformAt(joints[joint],blendedQ,pivot,activeAt)
    }
  }
  function transformAt(matrix,rotation,rest,posed) {
    matrix.makeRotationFromQuaternion(rotation)
    matrix.setPosition(start.copy(rest).applyQuaternion(rotation).multiplyScalar(-1).add(posed))
  }
  function poseClaw(side, time, turnAmount, pose, transition) {
    const sign = side ? -1 : 1, arm = 4+4*side
    let i = 1
    while (i<clawAngles.length-1 && time>clawAngles[i][0]) i++
    const a=clawAngles[i-1], b=clawAngles[i]
    const fraction = ramp(time,a[0],b[0])
    const channel = index => a[index]+(b[index]-a[index])*fraction
    const shoulderX = channel(1)
    const shoulderZ = channel(2)
    const shoulderY = channel(3)
    const elbowX = channel(4)
    const roll = channel(5)
    // Each child inherits the parent's rotation. Keep the elbow a single flexion
    // hinge; rotating the palm in world space previously folded the wrist backwards.
    function rotateChild(joint, parent, pivot, x, y, z) {
      q.setFromEuler(e.set(x*rad,y*rad,z*rad,'YXZ'))
      transformAt(joints[joint],q,pivot,pivot)
      joints[joint].premultiply(parent)
    }
    joints[arm].copy(shoulderRoll)
    rotateChild(arm+1,joints[arm],jointsPos[0][side],-shoulderX,sign*shoulderY,sign*shoulderZ)
    rotateChild(arm+2,joints[arm+1],jointsPos[1][side],-elbowX,0,0)
    rotateChild(arm+3,joints[arm+2],jointsPos[2][side],-turnAmount,0,sign*roll*.28)
    if (transition<1) easeArmIn(arm,side,transition,pose)
    const grip = (side ? leftPalm : rightPalm).copy(jointsPos[3][side]).applyMatrix4(joints[arm+3])
    q.setFromRotationMatrix(joints[arm+3]).multiply(gripRotation)
    joints[side ? offhandJoint : weaponJoint].compose(grip,q,one)
  }
  /** @param {Vector3 | null} aim Target in the player's local coordinates. */
  return (pose,weapon,followup,bash,age,sway=0,aim=null,clock=0,hurtAge=Infinity,danceAge=Infinity,walkAge=-1,stride=1) => {
    const style = weapon || 'claw'
    const caster = style==='wand' || style==='relic'
    const end = caster ? 1.78 : style==='claw' ? .88 : 1.08
    const t = age>=0 && age<end ? age : 0
    const hit = hurtAge>=0 && hurtAge<.54
    const dance = danceAge>=0 && danceAge<2.4 && !t
    const walking = walkAge >= 0 && !t
    base(hit ? 'hit' : dance ? 'dance' : walking ? 'walk' : 'idle',
      hit ? hurtAge : dance ? danceAge : walking ? walkAge : clock,head,pose)
    if (walking && !hit && !dance && stride<1) {
      base('idle',clock,head,idlePose)
      for(let j=0;j<idlePose.length;j++) pose[j]=idlePose[j]+(pose[j]-idlePose[j])*stride
    }
    for (let j=0;j<playerJointCount;j++) joints[j].fromArray(pose,j*16)
    const amount = ramp(t,0,.24)*(1-ramp(t,end-.22,end))
    const transition = ramp(t,0,.16)*(1-ramp(t,end-.16,end))
    const turn = (style==='claw' ? (followup?-1:1)*.15 : style==='blade' ? .2 : .055)*(ramp(t,0,.33)-1.9*ramp(t,.40,.65)) * (1-ramp(t,.73,end))
    shoulderRoll.makeRotationY(turn)
    const at = start.set(0,1.10,-.032)
    shoulderRoll.setPosition(bind.copy(at).sub(at.applyMatrix4(shoulderRoll)))
    joints[playerHeadJoint].premultiply(shoulderRoll)
    shoulderRoll.multiply(joints[2])
    joints[2].copy(shoulderRoll)
    for (let side=0;side<2;side++) {
      const isLead = style==='claw' ? side===Number(followup) : side===0
      const attacks = style==='bow' || (style==='shield' && bash ? side===1 : isLead)
      if (!t || !attacks) {
        const arm=4+side*4
        const grip=(side ? leftPalm : rightPalm).copy(jointsPos[3][side]).applyMatrix4(joints[arm+3])
        q.setFromRotationMatrix(joints[arm+3]).multiply(side && style==='shield' ? shieldGrip : style==='bow' && side ? bowRest : gripRotation)
        joints[side ? offhandJoint : weaponJoint].compose(grip,q,one)
        continue
      }
      if (style==='claw') {
        poseClaw(side,t,amount,pose,transition)
        continue
      }
      const isBow = style==='bow'
      const track = isBow ? (side ? bowHand : drawHand)
        : style==='shield' && bash ? shield
        : caster ? staff : style==='trident' ? thrust : blade
      sampleHand(track,t,end,side,hand)
      const weaponBind = side && style==='shield' ? shieldGrip : isBow && side ? bowRest : gripRotation
      const s=jointsPos[0][side], el=jointsPos[1][side]
      const shoulderAt = bind.copy(s).applyMatrix4(shoulderRoll)
      // Solve through the actual palm contact. A separately targeted wrist can
      // overshoot the authored palm height when the hand is straightened.
      dir.subVectors(hand,shoulderAt)
      const l1=upper[side].length(), l2=fore[side].length()
      const minReach=Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(112*rad))
      const reach=Math.min(l1+l2-.0001,Math.max(minReach,dir.length()))
      dir.normalize()
      const along=(l1*l1-l2*l2+reach*reach)/(2*reach)
      pole.copy(el).sub(s)
      // Preserve the scanned elbow plane at rest, bend outboard as the palm advances.
      pole.lerp(axis.set(side ? -.53 : .53,-.90,-.18),amount)
      pole.addScaledVector(dir,-pole.dot(dir)).normalize()
      elbowAt.copy(shoulderAt).addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)))
      palmAt.copy(shoulderAt).addScaledVector(dir,reach)
      const arm=4+side*4
      joints[arm].copy(shoulderRoll)
      q.setFromUnitVectors(axis.copy(upper[side]).normalize(),desired.subVectors(elbowAt,shoulderAt).normalize())
      transformAt(joints[arm+1],q,s,shoulderAt)
      q.setFromUnitVectors(axis.copy(fore[side]).normalize(),desired.subVectors(palmAt,elbowAt).normalize())
      transformAt(joints[arm+2],q,el,elbowAt)
      joints[arm+3].copy(joints[arm+2])
      if (transition<1) easeArmIn(arm,side,transition,pose)
      const grip = (side ? leftPalm : rightPalm).copy(jointsPos[3][side]).applyMatrix4(joints[arm+3])
      handQ.setFromRotationMatrix(joints[arm+3])
      weaponQ.copy(handQ).multiply(weaponBind)
      if (aim && ((caster && !side) || (isBow && side))) {
        desired.subVectors(aim,grip).normalize()
        axis.copy(isBow ? front : up).applyQuaternion(weaponQ)
        tmpQ.setFromUnitVectors(axis,desired).multiply(weaponQ)
        weaponQ.slerp(tmpQ,ramp(t,.31,.565)*(1-ramp(t,caster?1.44:.74,end)))
      }
      joints[side ? offhandJoint : weaponJoint].compose(grip,weaponQ,one)
    }
    const bow=joints[offhandJoint]
    joints[stringJoint].copy(bow)
    joints[arrowJoint].copy(bow)
    if (style==='bow') {
      nock.set(.014*weaponScale,.012*weaponScale,-.145*weaponScale).applyMatrix4(bow)
      gap.subVectors(rightPalm,nock).multiplyScalar(ramp(t,.13,.30)*(1-ramp(t,.58,.635)))
      joints[stringJoint].elements[12]+=gap.x
      joints[stringJoint].elements[13]+=gap.y
      joints[stringJoint].elements[14]+=gap.z
      joints[arrowJoint].copy(joints[stringJoint])
      const visible=1-ramp(t,.58,.61)+ramp(t,.88,1.06)
      joints[arrowJoint].scale(axis.setScalar(visible))
    }
    for (let j=1;j<battleJointCount;j++) joints[j].toArray(pose,j*16)
    for (let j=1;j<battleJointCount;j++) pose[j*16+13]+=sway
  }
}
