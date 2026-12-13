import test from 'node:test'
import assert from 'node:assert/strict'
import { arc,choreography } from '../src/dungeon/movement.mjs'
import { tileKey,sightGrid,rangeAt,visibility,radius } from '../src/dungeon/sight.mjs'
import { simulate,eventAt } from '../src/dungeon/simulation.mjs'
import { partyTracks } from '../src/dungeon/partyModels.mjs'

test('shortest-arc facing is continuous across stops, corners, return trips and seeks',()=>{
  assert.ok(Math.abs(arc(3.13,-3.13))<.03)
  for(const seed of [22,55,359]) {
    const run=simulate(seed,2), move=choreography(run), sample=partyTracks(run)
    for(let i=0;i<3;i++) {
      const at=ms=>{const e=eventAt(run,ms);return move(sample(i,e,ms),i,e,ms)}
      const before=at(2300)
      for(const leg of run.events.filter(e=>e.kind==='walk')) {
        let last=at(leg.start-1)
        for(let ms=leg.start;ms<=leg.end+15;ms+=16){
          const next=at(ms)
          assert.ok(Math.abs(arc(last.yaw,next.yaw))<.14)
          assert.ok(Math.hypot(last.x-next.x,last.y-next.y)<6)
          last=next
        }
      }
      assert.deepEqual(at(2300),before)
    }
  }
})

test('occlusion follows carved exits, wraps across the angle seam, and fades to zero',()=>{
  for(const n of [128,192]){
    const tiles=new Set([0,1,2,3,4].map(x=>tileKey(x,0)))
    const cast=sightGrid(tiles,n), a=cast(0,0)
    assert.equal(rangeAt(a,Math.PI/4),radius)
    assert.ok(rangeAt(a,-Math.PI/4)<55)
    assert.equal(rangeAt(a,-Math.PI),rangeAt(a,Math.PI))
    assert.equal(visibility(0,40),1)
    assert.ok(visibility(80,40)<visibility(80,radius))
    assert.equal(visibility(165,40),0)
    assert.equal(visibility(radius,radius),0)
    assert.ok(visibility(radius-45,radius)>0)
    assert.deepEqual(a.slice(),cast(0,0))
  }
})
