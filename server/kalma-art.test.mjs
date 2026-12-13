import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildScene, castingPalmAt } from '../src/overlay/kalma/kalma.js'
import { castingPalm } from '../src/overlay/kalma/kalma-skeleton.js'
import { flames } from '../src/overlay/kalma/grove.js'

function checkCloud(data, budget) {
  const n = data.skin.length
  assert.ok(n > 0 && n <= budget)
  for (const [channel, size] of [['points',10],['shapes',1],['normals',3],['rotations',4]]) {
    assert.equal(data[channel].length, size*n)
    assert.ok(data[channel].every(Number.isFinite))
  }
  assert.ok(data.skin.every(j => j >= 0 && j < data.jointCount))
  if (data.jointCount !== 17) assert.ok(data.shapes.includes(1) && data.shapes.includes(0))
}

test('Kalma keeps the death islands and throws from the animated left hand', () => {
  const rig = buildScene()
  checkCloud(rig,180000)
  assert.equal(rig.fragments.length,222)
  for (const {start,end,joint} of rig.fragments) {
    assert.ok(start >= 0 && start < end && end <= rig.skin.length)
    assert.ok(rig.skin.subarray(start,end).every(j => j === joint))
  }
  const pose = new Float32Array(16*rig.jointCount)
  for(const time of [0,.38,.55,.72,1.1,2.7]) {
    rig.animate(time,pose,0,undefined,'bite')
    const hand = pose.subarray(7*16,8*16)
    const point = castingPalm.map((_,i) => hand[12+i]+castingPalm.reduce((a,x,k) => a+x*hand[k*4+i],0))
    assert.deepEqual(castingPalmAt(time),point)
  }
})

test('The grove and its flickering lights use finite packed channels and share each flame position', () => {
  const terrain=buildScene('terrain'), mist=buildScene('mist')
  checkCloud(terrain,185000)
  checkCloud(mist,2500)
  const first = mist.skin.indexOf(16)
  assert.equal(mist.skin.length-first,3*flames.length)
  for (const [i,p] of flames.entries()) {
    const start=(first+3*i)*10
    assert.deepEqual(mist.points.slice(start,start+3),Float32Array.from(p))
  }
})
