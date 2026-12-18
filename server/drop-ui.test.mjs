import test from 'node:test'
import assert from 'node:assert/strict'
import * as ui from '../src/overlay/drop/timing.mjs'

const now = 1_800_000_000_000
const drop = { id: 'one', phase: 'reserved', name: 'Säde', provider: 'twitch', entries: 0, changedAt: now - 1000, endsAt: now + 9000 }

test('reservation ticks from server time, never advertises !claim past the deadline', () => {
  assert.equal(ui.frame(null, now), null)
  assert.equal(ui.frame(drop, now).seconds, 9)
  assert.equal(ui.frame(drop, now + 8999).seconds, 1)
  assert.equal(ui.frame(drop, now + 9000), null)
  assert.equal(ui.frame({ ...drop, phase: 'open', name: '' }, now + 9000), null)
})

test('terminal displays age out even when polling stops or the same result repeats', () => {
  for (const phase of ['won', 'expired']) {
    const result = { ...drop, phase, changedAt: now, endsAt: now - 1 }
    assert.equal(ui.frame(result, now).seconds, 0)
    assert.ok(ui.frame(result, now + 6500).leaving)
    assert.equal(ui.frame(result, now + 7000), null)
  }
})

test('only recent unseen phases chime, never a repeated poll, reload or expiry', () => {
  const seen = new Map()
  const storage = { getItem: key => seen.get(key), setItem: (key, value) => seen.set(key, value) }
  assert.ok(ui.firstCue(drop, now, storage))
  assert.ok(!ui.firstCue({ ...drop, entries: 4 }, now, storage))
  assert.ok(ui.firstCue({ ...drop, phase: 'won' }, now, storage))
  assert.ok(!ui.firstCue({ ...drop, phase: 'expired' }, now, storage))
  assert.ok(!ui.firstCue({ ...drop, id: 'old' }, now + 6000, storage))
})

test('pack wins with dice feed stay visible long enough for every 3D Gaussian-Splat dice roll', () => {
  const feed = Array.from({ length: 6 }, (_, i) => ({ name: `P${i}`, roll: 40 + i * 10 }))
  const diceDrop = { ...drop, phase: 'won', changedAt: now, endsAt: now - 1, reward: { kind: 'usvavala', feed } }
  const expectedMs = feed.length * ui.DICE_STEP_MS + 4800
  assert.ok(ui.frame(diceDrop, now + expectedMs - 1000))
  assert.ok(ui.frame(diceDrop, now + expectedMs - 400).leaving)
  assert.equal(ui.frame(diceDrop, now + expectedMs), null)
})
