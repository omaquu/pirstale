import { castStart, makeRig, poseAt, raidYaw } from '../../src/katko-actors/motion.mjs'
import { readFile } from 'node:fs/promises'
import { decode42 } from '../../src/katko/rig42-skin.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { raidUnit, modelFiles, portraitFile } from '../../src/katko-actors/units.mjs'

test('only an integer roster ID selects a raid replacement, including zero', () => {
  for (const id of [null, undefined, true, '', '0', '24', NaN, Infinity, -1, 0.5, 29.5, 30, {}, [5]]) {
    assert.equal(raidUnit({ katkoUnit: id }), null)
  }
  assert.equal(raidUnit(null), null)
  assert.equal(raidUnit({ name: 'Kekälesusi' }), null)
  for (let id = 0; id < 30; id++) assert.equal(raidUnit({ katkoUnit: id }), id)
  assert.deepEqual(modelFiles(5), ['5.low', '5.high', 'rig42-5.bin'])
  assert.deepEqual(modelFiles(29), ['soldier42-29.low', 'soldier42-29.high', 'soldier42-29.bin'])
  assert.deepEqual([0, 12, 24].map(portraitFile), ['0.webp', 'beast42_12.webp', 'soldier42_24.webp'])
})

test('all 30 original rigs have independent seekable attack, hit and idle poses', () => {
  for (let id = 0; id < 30; id++) {
    const rig = makeRig(id)
    const slot = { id: 'seat', attackAt: 1000, yaw: Math.PI, position: [0, 0, 2], aimAt: [0, 1, -2] }
    const sample = (ms, changes = {}) => poseAt(rig, { ...slot, ...changes }, ms, false)
    const rest = sample(999)
    const strike = sample(1580)
    assert.equal(rest.pose.clip, 'idle')
    assert.notEqual(strike.pose.clip, 'idle')
    assert.notDeepEqual(strike.pose.flat, rest.pose.flat)
    assert.ok(strike.pose.flat.every(Number.isFinite))
    assert.equal(sample(1700, { hurtAt: 1640 }).pose.clip, 'hit')
    assert.equal(sample(3000).pose.clip, 'idle')
    assert.deepEqual(strike.pose.flat, sample(1580).pose.flat)
    assert.notEqual(sample(3680, { ultAt: 3000 }).pose.clip, 'idle')
    assert.equal(poseAt(rig, slot, 1580, true).pose.clip, 'idle')
    assert.ok(Math.abs(raidYaw(id, Math.PI) - ([8, 21].includes(id) ? Math.PI : Math.PI / 2)) < 1e-6)
  }
})

test('440 ms later, a second hit continues the same Kätkö take; unrelated attacks restart', () => {
  for (const id of [0, 13]) {
    assert.equal(castStart(id, 1000, 1440), 1000)
    assert.equal(castStart(id, 1000, 4000), 4000)
    const slot = { attackAt: 1000, position: [0, 0, 1], aimAt: [0, 0, -2], yaw: Math.PI }
    const rig = makeRig(id)
    const first = poseAt(rig, slot, 1580, false)
    const second = poseAt(rig, slot, 2020, false)
    assert.ok(Math.abs(second.pose.time - first.pose.time - .23) < 1e-5)
    assert.ok(Math.abs(second.z - first.z) < .02)
  }
  assert.equal(castStart(24, 1000, 1440), 1440)
})
test('shipped LOD halves, packed weights, corrected splats and full-window portraits match each unit', async () => {
  const art = new URL('../../public/katko43/art/', import.meta.url)
  for (let id = 0; id < 30; id++) {
    const files = [...modelFiles(id), portraitFile(id)]
    const [low, high, bin, portrait] = await Promise.all(files.map(name => readFile(new URL(name, art))))
    assert.equal(portrait.toString('ascii', 8, 12), 'WEBP')
    assert.equal(low.length, 32768 * 20)
    assert.equal(high.length, 32768 * 20)
    const doc = makeRig(id)
    const points = Buffer.concat([low, high])
    const { bottom, skin } = decode42(points, doc, bin)
    assert.ok(Number.isFinite(bottom))
    assert.equal(skin.length, 65536 * 4)
    assert.ok(doc.bones.length <= 32)
    for (let i = 0; i < skin.length; i += 4) {
      if (Math.max(skin[i], skin[i + 1]) >= doc.bones.length) assert.fail(`invalid joint: ${id}, ${i / 4}`)
    }
  }
})
