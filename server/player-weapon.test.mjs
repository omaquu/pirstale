import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fitWeaponFingers } from '../src/overlay/playerGrip.js'
import { bodyJoint } from '../src/overlay/playerMotion.js'
import { Matrix4, Quaternion, Vector3 } from 'three'
import {
  battleJointCount, createPlayerBattlePose, offhandJoint, palms, releaseMs, weaponJoint,
} from '../src/overlay/playerBattlePose.js'

const aim = new Vector3(.9, 1.8, 4)
const aimedStyles = ['bow', 'wand', 'relic']
const position = (pose, bone, local = [0, 0, 0]) =>
  new Vector3(...local).applyMatrix4(new Matrix4().fromArray(pose, bone * 16))

test('grips follow the scan palms and forearms stay outside the torso throughout each attack', () => {
  const sample = createPlayerBattlePose()
  const pose = new Float32Array(battleJointCount * 16)
  for (const style of [null, 'blade', 'trident', 'shield', ...aimedStyles]) {
    for (const followup of [false, true]) {
      for (let frame = 0; frame < 110; frame++) {
        sample(pose, style, followup, !followup, frame / 60, 0, aim)
        for (const side of [0, 1]) {
          const palm = position(pose, 7 + 4 * side, palms[side])
          const grip = position(pose, side ? offhandJoint : weaponJoint)
          assert.ok(grip.distanceTo(palm) < 1e-5, `${style} lost its grip at frame ${frame}`)
          const restElbow = side ? [-.222, 1.148, -.026] : [.232, 1.151, -.025]
          const elbow = position(pose, 6 + 4 * side, restElbow)
          for (let k = 0; k <= 10; k++) {
            const point = elbow.clone().lerp(palm, k / 10)
            if (point.y < 1.01 || point.y > 1.41) continue
            const radialDistance = Math.hypot(point.x / .142, (point.z + .035) / .115)
            assert.ok(radialDistance > 1.12, `${style} clipped the torso at frame ${frame}`)
          }
        }
      }
    }
  }
})

test('an unarmed follow-up drives the other hand and ranged weapons face the target at release', () => {
  const sample = createPlayerBattlePose()
  const pose = new Float32Array(battleJointCount * 16)
  for (const followup of [false, true]) {
    sample(pose, null, followup, false, releaseMs / 1000, 0, aim)
    const side = Number(followup)
    assert.ok(position(pose, 7 + side * 4, palms[side]).z > position(pose, 7 + (1 - side) * 4, palms[1 - side]).z + .12)
  }
  for (const style of aimedStyles) {
    sample(pose, style, false, false, releaseMs / 1000, 0, aim)
    const bone = style === 'bow' ? offhandJoint : weaponJoint
    const matrix = new Matrix4().fromArray(pose, bone * 16)
    const axis = (style === 'bow' ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0)).transformDirection(matrix)
    assert.ok(axis.angleTo(aim.clone().sub(position(pose, bone))) < Math.PI / 180)
  }
})


test('both claws inherit a hinged elbow and nearly neutral wrist through the entire swipe', () => {
  const sample = createPlayerBattlePose()
  const pose = new Float32Array(battleJointCount * 16)
  const matrix = new Matrix4()
  const axes = [new Quaternion(), new Quaternion(), new Quaternion()]
  for (const followup of [false, true]) {
    const arm = followup ? 8 : 4
    let largestFlexion = 0
    for (let frame=0; frame<=106; frame++) {
      sample(pose, null, followup, false, frame/120)
      for (let i=0; i<3; i++) axes[i].setFromRotationMatrix(matrix.fromArray(pose, (arm+1+i)*16))
      const hinge=axes[0].clone().invert().multiply(axes[1])
      assert.ok(Math.hypot(hinge.y,hinge.z)<1e-5, 'elbow swung out of its hinge plane')
      const flexion=-2*Math.atan2(hinge.x,hinge.w)*180/Math.PI
      largestFlexion=Math.max(largestFlexion,flexion)
      assert.ok(flexion >= -.001 && flexion <= 51, 'elbow hyperextended')
      assert.ok(axes[1].angleTo(axes[2]) < 14*Math.PI/180, 'wrist folded relative to forearm')
    }
    assert.ok(largestFlexion>48, 'claw windup missing')
  }
})

test('posed scan surface keeps a continuous wrist on both sides for every weapon', () => {
  const packed=gunzipSync(readFileSync(new URL('../public/cards/actors/player-base.splat.gz',import.meta.url)))
  const count=packed.readUInt32LE(0)
  const sections=[0,1].map(()=>[[],[],[]])
  for (let i=0;i<count;i++) {
    const x=packed.readInt16LE(4+i*2)/8192,y=packed.readInt16LE(4+(count+i)*2)/8192
    const z=packed.readInt16LE(4+(2*count+i)*2)/8192
    if (Math.abs(x)<.245 || y<.908 || y>1.085) continue
    const level=[1.077,1.005,.925].findIndex(h=>Math.abs(h-y)<.008)
    if (level>=0) sections[Number(x<0)][level].push({point:new Vector3(x,y,z),skin:bodyJoint(x,y,false)})
  }
  const sample=createPlayerBattlePose(),pose=new Float32Array(16*battleJointCount)
  const matrices=Array.from({length:battleJointCount},()=>new Matrix4())
  const a=new Vector3(),b=new Vector3()
  for (const style of [null,'blade','trident','wand','relic','shield','bow']) {
    for (let frame=0;frame<100;frame+=3) {
      sample(pose,style,true,true,frame/60,0,aim)
      matrices.forEach((m,j)=>m.fromArray(pose,j*16))
      for (const side of sections) {
        const [arm,wrist,palm]=side.map(points=>{
          const center=new Vector3()
          assert.ok(points.length>12)
          for (const {point,skin} of points) {
            const j=Math.floor(skin),fraction=skin-j
            a.copy(point).applyMatrix4(matrices[j])
            b.copy(point).applyMatrix4(matrices[j+1])
            center.add(a.lerp(b,fraction))
          }
          return center.divideScalar(points.length)
        })
        assert.ok(wrist.clone().sub(arm).angleTo(palm.sub(wrist))<Math.PI/4, `${style} wrist surface folds at frame ${frame}`)
      }
    }
  }
})

test('passive hand stays down and idle, hit and dance animate the body and feet', () => {
  const sample=createPlayerBattlePose(),pose=new Float32Array(16*battleJointCount)
  const read=(clock=0,hurt=Infinity,dance=Infinity)=>{
    sample(pose,null,false,false,Infinity,0,aim,clock,hurt,dance)
    return {hand:position(pose,11,palms[1]),head:position(pose,3,[0,1.65,0]),
      feet:[0,1].map(s=>position(pose,15+s*4,[s?-.116:.116,.085,-.021]))}
  }
  const rest=read()
  const inhale=read(.95)
  assert.ok(rest.head.distanceTo(inhale.head)>.001 && rest.head.distanceTo(inhale.head)<.007)
  assert.ok(rest.hand.distanceTo(inhale.hand)<.006)
  assert.ok(rest.feet[0].distanceTo(inhale.feet[0])<1e-6)
  assert.ok(rest.head.distanceTo(read(0,.1).head)>.075)
  assert.ok(read(0,1).head.distanceTo(rest.head)<1e-5)
  const beat=read(0,Infinity,.21),opposite=read(0,Infinity,.63)
  assert.ok(beat.feet[0].y-beat.feet[1].y>.035)
  assert.ok(opposite.feet[1].y-opposite.feet[0].y>.035)
  for(const style of [null,'blade','wand','relic','trident']) {
    sample(pose,style,false,false,.58,0,aim)
    assert.ok(position(pose,11,palms[1]).distanceTo(rest.hand)<.035)
  }
})

test('weapon hold curls the fingers on the scan and leaves the free hand and wrist intact', () => {
  const packed=gunzipSync(readFileSync(new URL('../public/cards/actors/player-base.splat.gz',import.meta.url)))
  const count=packed.readUInt32LE(0)
  const points=new Float32Array(count*10), rotations=new Float32Array(count*4), skin=new Float32Array(count)
  const tips=[]
  for(let i=0;i<count;i++) {
    for(let k=0;k<3;k++) points[10*i+k]=packed.readInt16LE(4+(k*count+i)*2)/8192
    const x=points[10*i], y=points[10*i+1]
    skin[i]=bodyJoint(x,y,false)
    rotations[4*i+3]=1
    if(skin[i]===7 && y<.823) tips.push(i)
  }
  const original=points.slice()
  fitWeaponFingers(points,rotations,undefined,skin,false)
  assert.ok(tips.length>30)
  const grip=new Vector3(...palms[0]), finger=new Vector3()
  for(const i of tips) {
    const before=finger.fromArray(original,i*10).distanceTo(grip)
    const after=finger.fromArray(points,i*10).distanceTo(grip)
    assert.ok(after<before*.77,'finger remains extended below the handle')
  }
  for(let i=0;i<count;i++) {
    if(skin[i]!==7 || original[10*i+1]>1.0) {
      for(let k=0;k<3;k++) assert.equal(points[10*i+k],original[10*i+k])
    }
  }
})

test('wand and sword wind-up stays below the face with a straight wrist and relaxed free hand', () => {
  const sample=createPlayerBattlePose(),pose=new Float32Array(16*battleJointCount)
  for(const style of ['wand','relic','blade','trident']) {
    sample(pose,style,false,false,Infinity)
    const free=position(pose,11,palms[1])
    for(let i=0;i<100;i++) {
      sample(pose,style,false,false,i/60,0,aim)
      const shoulder=position(pose,5,[.161,1.357,-.057]), elbow=position(pose,6,[.232,1.151,-.025])
      const grip=position(pose,weaponJoint)
      assert.ok(grip.y<1.46,style+' overshot its wind-up')
      assert.ok(elbow.clone().sub(shoulder).angleTo(grip.clone().sub(elbow))<114*Math.PI/180)
      assert.ok(position(pose,11,palms[1]).distanceTo(free)<1e-5)
      const fore=new Quaternion().setFromRotationMatrix(new Matrix4().fromArray(pose,6*16))
      const palm=new Quaternion().setFromRotationMatrix(new Matrix4().fromArray(pose,7*16))
      assert.ok(fore.angleTo(palm)<.002)
    }
  }
})
