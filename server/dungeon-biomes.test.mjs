import test from 'node:test'
import assert from 'node:assert/strict'
import * as dungeon from '../src/dungeon/simulation.mjs'

const {simulate, routes} = dungeon
const biomes = ['vault','forest','desert']

for (const name of biomes.slice(1)) test(`${name}: all routes share one connected map; no attacks after death`,()=>{
  const layouts=new Set()
  for(let seed=0;seed<250;seed++) {
    const {rooms,boss}=dungeon.maze(seed,name)
    const seen=new Set([0])
    for (const id of seen) for(const child of rooms[id].exits) seen.add(child)
    assert.equal(seen.size,rooms.length)
    layouts.add(rooms.map(r=>r.parent).join())
    for (const route of routes.keys()) {
      const run=simulate(seed,route,name)
      assert.deepEqual(run.rooms,rooms)
      const opened=new Set()
      for (const [i,e] of run.events.entries()) {
        if(e.kind==='walk') assert.ok(rooms[e.room].parent===e.from || rooms[e.from].parent===e.room)
        if(e.kind==='loot') { assert.ok(!opened.has(e.room)); opened.add(e.room) }
        if(e.kind==='hurt'||e.kind==='strike') assert.ok(run.events[i-1].units[e.unit]>0)
        if(e.kind==='strike') assert.ok(e.hp[e.actor]>0)
      }
      if(run.won){
        assert.equal(run.events.at(-1).room,boss)
        assert.equal(opened.size,route===2?rooms.filter(r=>r.kind==='loot').length:route)
      }
    }
  }
  assert.ok(layouts.size>225)
})

test('biomes own the route, encounters and final boss; vault replays stay compatible',()=>{
  const runs=biomes.map(name=>simulate(55,1,name))
  assert.deepEqual(runs[0],simulate(55))
  assert.deepEqual(runs[0],simulate(55,1,'unknown'))
  assert.deepEqual(runs.map(run=>run.events.at(-1).foe),['Varjolukki','Minotaurus','Hiekkamato'])
  assert.equal(new Set(runs.map(run=>run.path.join())).size,3)
  for(const run of runs){
    assert.ok(run.won)
    assert.equal(run.events.at(-1).chests,1)
    assert.ok(run.events.some(e=>e.kind==='encounter' && e.units.length===8))
  }
})

test('all biomes: 20 cents per chest total, credited once and split fairly across roster slots',()=>{
  assert.deepEqual(dungeon.splitChest(1,0),[20])
  assert.deepEqual(dungeon.splitChest(3,0),[7,7,6])
  assert.deepEqual(dungeon.splitChest(3,1),[6,7,7])
  assert.deepEqual(dungeon.splitChest(3,2),[7,6,7])
  assert.deepEqual(dungeon.splitChest(12,0),[2,2,2,2,2,2,2,2,1,1,1,1])
  assert.throws(()=>dungeon.splitChest(0,0),RangeError)
  assert.equal(dungeon.coins(20),'0,20')
  assert.equal(dungeon.coins(7),'0,07')
  assert.equal(dungeon.coins(120),'1,20')
  for(const name of biomes) for (const route of routes.keys()) {
    const run=simulate(55,route,name)
    let paid=0
    for(const [i,e] of run.events.entries()) {
      if(e.kind==='loot') {
        const before=dungeon.eventAt(run,e.start-1)
        assert.equal(before.kind,'open')
        assert.equal(e.amount,20)
        assert.equal(e.cents-before.cents,20)
        assert.deepEqual(e.shares.map((v,j)=>v-before.shares[j]),dungeon.splitChest(3,paid))
        assert.match(e.text,/0,20/)
        paid++
      } else if (i) assert.deepEqual(e.shares,run.events[i-1].shares)
      assert.equal(e.cents,paid*20)
      assert.ok(e.shares.every(Number.isInteger))
      assert.equal(e.shares.reduce((a,b)=>a+b),e.cents)
      assert.ok(Math.max(...e.shares)-Math.min(...e.shares)<=1)
    }
    assert.equal(dungeon.eventAt(run,0).cents,0)
    assert.equal(dungeon.eventAt(run,run.duration).cents,paid*20)
  }
})

test('a fallen participant still gets their cents without being revived',()=>{
  for(const name of biomes) {
    const run=simulate(1,2,name)
    const loot=run.events.find(e=>e.kind==='loot' && e.hp.includes(0))
    const before=dungeon.eventAt(run,loot.start-1)
    const fallen=loot.hp.indexOf(0)
    assert.equal(before.hp[fallen],0)
    assert.ok(loot.shares[fallen]>before.shares[fallen])
    assert.equal(loot.cents-before.cents,20)
    assert.deepEqual(dungeon.eventAt(run,loot.start-1).shares,before.shares)
  }
})

test('chest stays open on the entire return walk; arrival, dissolve and backwards seeks use the same clock',()=>{
  for(const name of biomes) for(const route of [1,2]) {
    const run=simulate(55,route,name), sample=dungeon.chestTrack(run)
    for (const [i,open] of run.events.entries()) {
      if(open.kind!=='open') continue
      const loot=run.events[i+1], walk=run.events[i+2]
      assert.equal(walk.kind,'walk')
      assert.equal(walk.from,open.room)
      assert.equal(sample(open.start-1).lid,0)
      assert.ok(sample(open.start+560).lid>0)
      const full=sample(loot.start-1)
      assert.equal(full.lid,1.72)
      assert.equal(full.opacity,1)
      assert.equal(full.room,open.room)
      for(const t of [loot.start,loot.end,walk.start+1200,walk.end-1,walk.end]) assert.deepEqual(sample(t),full)
      const halfway=sample(walk.end+700)
      assert.equal(halfway.lid,full.lid)
      assert.equal(halfway.opacity,.5)
      assert.equal(sample(walk.end+1400),null)
      assert.deepEqual(sample(walk.end+700),halfway)
      assert.deepEqual(sample(loot.start),full)
      assert.equal(sample(open.start).lid,0)
    }
  }
})
