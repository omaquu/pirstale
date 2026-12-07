import assert from 'node:assert/strict'
import test from 'node:test'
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
