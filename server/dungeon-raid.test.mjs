import test from 'node:test'
import assert from 'node:assert/strict'
import { bossName, eventAt, maze, party, routes, simulate, spacing } from '../src/dungeon/simulation.mjs'
import { partyModels, partyTracks } from '../src/dungeon/partyModels.mjs'
import { starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { battleJointCount, createPlayerBattlePose, releaseMs, weaponJoint } from '../src/overlay/playerBattlePose.js'

const seeds = Array.from({length: 1000}, (_, i) => i)

test('public slots take priority; blank tables use three distinct fitted example loadouts', () => {
  const examples = partyModels({draft:{...starterDraft,hero:starterHero}})
  assert.equal(examples.length,3)
  assert.ok(examples.every(m=>m.example && m.draft.appearance.body==='perusasu'))
  assert.equal(new Set(examples.map(m=>m.draft.parts.clothing)).size,3)
  assert.equal(new Set(examples.map(m=>m.draft.weapon)).size,3)
  const draft = { ...starterDraft, player:'Pelaaja', hero:{ ...starterHero, tier:4 },
    appearance:{body:'perusasu-m',face:'face-male',color:'silver',hair:1},
    parts:{...starterDraft.parts, clothing:'goth', wings:'bat'}, weapon:'bow' }
  const snapshot = {draft:{...draft,weapon:'wand'},round:{slots:[null,{draft},{draft:{...draft,weapon:'invalid'}}]}}
  const before = structuredClone(snapshot)
  const models = partyModels(snapshot)
  assert.deepEqual(snapshot,before)
  assert.deepEqual(models[0].draft.appearance,draft.appearance)
  assert.deepEqual(models[0].draft.parts,draft.parts)
  assert.equal(models[0].draft.weapon,'bow')
  assert.equal(models[0].draft.player,'')
  assert.equal(models[0].name,'Pelaaja')
  assert.equal(models[1].example,true)
  assert.equal(partyModels({draft:snapshot.draft})[0].draft.weapon,'wand')
})

test('seekable rig tracks preserve overlapping attacks, hits, walking and victory', () => {
  const run = simulate(55), sample = partyTracks(run)
  const at = (i,t) => sample(i,eventAt(run,t),t)
  const before = at(0,2450)
  assert.ok(before.walkAge>0)
  assert.equal(at(0,12556).attackAt,12556-releaseMs)
  assert.equal(at(1,12550).hurtAt,12520)
  assert.equal(at(1,13640).attackAt,13626-releaseMs)
  assert.equal(at(0,49500).hurtAt,49267)
  assert.equal(at(1,49500).attackAt,49425-releaseMs)
  assert.equal(at(2,50500).attackAt,50335-releaseMs)
  assert.equal(at(2,57500).danceAt,run.events.at(-1).start)
  assert.deepEqual(at(0,2450),before)
  assert.equal(at(0,0).hurtAt,-Infinity)
})

test('the real battle rig walks with a moving hand socket and replays exactly after a seek', () => {
  const rig = createPlayerBattlePose()
  const pose = (walk=-1) => {
    const bones = new Float32Array(battleJointCount*16)
    rig(bones,'shield',false,false,Infinity,0,null,0,Infinity,Infinity,walk)
    assert.ok(bones.every(Number.isFinite))
    return bones
  }
  const walking = pose(.31)
  assert.notDeepEqual(walking.slice(13*16,16*16),pose().slice(13*16,16*16))
  assert.notDeepEqual(walking.slice(weaponJoint*16),pose(.81).slice(weaponJoint*16))
  assert.deepEqual(walking,pose(.31))
})

test('all chambers reachable through cardinal doors, one final nest and a separate treasure branch', () => {
  const layouts = new Set()
  for (const seed of seeds) {
    const {rooms, path, boss} = maze(seed)
    layouts.add(rooms.map(r=>r.parent).join(','))
    const seen = new Set([0])
    assert.equal(rooms[0].kind, 'entry')
    assert.ok(rooms[0].exits.length > 1)
    for (const id of seen) {
      const r = rooms[id]
      for (const next of r.exits) {
        assert.ok(!seen.has(next))
        seen.add(next)
        const to = rooms[next]
        assert.equal(to.parent, id)
        assert.equal(to.depth, r.depth + 1)
        assert.equal(Math.abs(to.x-r.x)+Math.abs(to.y-r.y), spacing)
      }
    }
    assert.equal(seen.size, rooms.length)
    assert.equal(rooms.filter(r=>r.kind==='boss').length,1)
    assert.equal(rooms[boss].depth, Math.max(...rooms.map(r=>r.depth)))
    assert.equal(path.at(-1), boss)
    assert.equal(rooms[path.at(-2)].kind, 'spring')
    assert.ok(rooms.some(r=>r.kind==='loot' && !path.includes(r.id)))
  }
  assert.ok(layouts.size > 950)
})

test('seed 55: stable replay, time boundaries and strategies share the same maze', () => {
  const run = simulate(55)
  assert.deepEqual(run.path,[0,1,6,11,16,17,18,19])
  assert.deepEqual(run,simulate(55))
  assert.equal(run.duration,61835)
  assert.ok(run.events.some((e,i) => e.kind === 'strike' && run.events[i-1]?.kind === 'strike'))
  assert.equal(run.events.at(-1).kind,'win')
  assert.equal(run.events.at(-1).cents,20)
  assert.deepEqual(run.events.at(-1).shares,[7,7,6])
  for (const e of run.events) {
    assert.equal(eventAt(run,e.start),e)
    assert.equal(eventAt(run,e.end-1),e)
  }
  assert.equal(eventAt(run,run.duration),run.events.at(-1))
  for (const route of routes.keys()) {
    const other = simulate(55,route)
    assert.deepEqual(other.rooms,run.rooms)
    assert.equal(other.events.at(-1).chests,[0,1,run.rooms.filter(r=>r.kind==='loot').length][route])
  }
})

test('each walk uses an exit, loot and fights resolve once, fallen heroes cannot act or revive', () => {
  for (const route of routes.keys()) {
    let wins = 0, earlyLosses = 0
    for (const seed of seeds) {
      const run = simulate(seed,route)
      const fights = new Set(), loot = new Set()
      let previous = run.events[0]
      for (const e of run.events.slice(1)) {
        assert.equal(e.start,previous.end)
        assert.ok(previous.hp.some(Boolean) || e.kind==='loss')
        assert.ok(e.hp.every((hp,i)=>hp>=0 && hp<=party[i].hp && (!hp || previous.hp[i])))
        if (e.kind==='walk') {
          assert.equal(e.from,previous.room)
          const to = run.rooms[e.room]
          assert.ok(to.parent===e.from || to.exits.includes(e.from))
        }
        if (e.kind==='loot') {
          assert.ok(!loot.has(e.room)); loot.add(e.room)
          assert.equal(e.cents,previous.cents+e.amount)
          assert.equal(e.amount,20)
        } else assert.equal(e.cents,previous.cents)
        assert.equal(e.shares.reduce((a,b)=>a+b),e.cents)
        if (e.kind==='encounter') {
          assert.ok(!fights.has(e.room)); fights.add(e.room)
          assert.ok(e.hp.some(Boolean))
        }
        if (e.kind==='strike') {
          assert.ok(e.hp[e.actor] > 0)
          assert.equal(e.enemyHp,previous.enemyHp-e.amount)
        }
        if (e.kind==='hurt') assert.equal(e.hp[e.actor],previous.hp[e.actor]-e.amount)
        previous=e
      }
      assert.equal(previous.chests,loot.size)
      assert.equal(previous.kind,run.won?'win':'loss')
      assert.equal(run.won,previous.hp.some(Boolean))
      if (run.won) {
        wins++
        assert.equal(previous.room,run.boss)
        assert.equal(previous.enemyHp,0)
        assert.equal(previous.foe,bossName)
      } else if (previous.room!==run.boss) {
        earlyLosses++
        assert.ok(!fights.has(run.boss))
      }
    }
    assert.ok(wins && wins<seeds.length)
    if (route===2) assert.ok(earlyLosses>0)
    console.log(`${routes[route]}: ${wins}/${seeds.length} voittoa, ${earlyLosses} tappiota ennen pesää`)
  }
})

test('seed 22: a detour can cost victory; wiping before the nest never starts the boss', () => {
  assert.equal(simulate(22,0).won,true)
  assert.equal(simulate(22,1).won,false)
  const full = simulate(22,2)
  assert.equal(full.events.at(-1).kind,'loss')
  assert.ok(!full.events.some(e=>e.room===full.boss))
})
