import test from 'node:test'
import assert from 'node:assert/strict'
import { simulate } from '../src/dungeon/simulation.mjs'

test('every route meets a real swarm; independent clocks, damage and kill cancellation', () => {
  const attackers = new Set()
  for (let seed=0; seed<100; seed++) {
    const {events} = simulate(seed)
    assert.ok(events.some(e => e.kind==='encounter' && e.units.length>=8))
    for (const [i,e] of events.entries()) {
      assert.equal(e.units.reduce((n,h)=>n+h,0),e.enemyHp)
      if (e.kind!=='strike' && e.kind!=='hurt') continue
      const before=events[i-1].units
      assert.ok(before[e.unit]>0)
      if(e.kind==='hurt') {
        attackers.add(e.unit)
        assert.deepEqual(e.units,before)
      } else {
        assert.equal(e.hits.reduce((n,h)=>n+h.damage,0),e.amount)
        for (const h of e.hits) assert.equal(before[h.unit]-e.units[h.unit],h.damage)
      }
    }
  }
  assert.ok(attackers.size>=6)
})

test('the chest opens before the reward and no new gold appears on the opening frame',()=>{
  const {events}=simulate(55)
  const i=events.findIndex(e=>e.kind==='loot')
  assert.equal(events[i-1].kind,'open')
  assert.ok(events[i].start-events[i-1].start>=880)
  assert.equal(events[i-1].cents,0)
  assert.equal(events[i].cents,20)
})
