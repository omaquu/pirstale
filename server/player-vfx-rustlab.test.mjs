import assert from 'node:assert/strict'
import test from 'node:test'
import * as fx from '../src/overlay/playerFx/catalog.ts'

test('raid VFX are on in browsers unless playerFx=0', async () => {
  assert.equal(fx.playerFxEnabled, false) // no browser globals on the server
  try {
    for (const [search, expected] of [['', true], ['?obs=1', true], ['?preview=1&playerFx=1', true], ['?playerFx=0', false]]) {
      globalThis.location = { search }
      const module = await import('../src/overlay/playerFx/catalog.ts?case=' + encodeURIComponent(search))
      assert.equal(module.playerFxEnabled, expected)
    }
  } finally { delete globalThis.location }
})

import { attackEffectFor } from '../src/cards/skillEffects.ts'
import { weapons, weaponStyle } from '../src/cards/equipment.mjs'
import { heroUltimateOf, heroUltimates } from '../src/cards/heroes.mjs'
import { usvavala } from '../src/cards/usvavala.mjs'
import { releaseMs } from '../src/overlay/playerBattlePose.js'

function attack(weapon, element, bash = true) {
  const spec = attackEffectFor(weapon, element, bash)
  return { ...spec, id: 'hit-2-atk', ...(spec.travel
    ? { sourceSlot: 's1', from: [0,1,1], to: [0,1,-1], travelDuration: spec.beam ? .85 : .72 }
    : { position: [0,1,-1] }) }
}

test('boss, unrelated local hits and loot cannot steal a player layer', () => {
  for (const id of ['boss-cnt', 'ev-mimic', 'fx-5281-abcd', 'ev-minotaur']) {
    assert.equal(fx.playerSpell({ ...attack('trident'), id }), null)
    assert.equal(fx.playerSpell({ ...attack('blade'), effect: 'impacts/crit-hit', palette: 'gold', id }), null)
  }
  assert.equal(fx.playerSpell({ ...attack('bow'), sourceSlot: undefined }), null)
  assert.equal(fx.playerSpell({ ...attack('bow'), to: undefined }), null)
  assert.equal(fx.playerSpell({ ...attack('blade'), effect: 'explosions/plasma-explosion', palette: 'arcane', id:'ev-boom' }), null)
})

import { readFileSync } from 'node:fs'

test('all 36 Rust Lab clips ship together with the original MIT notice', () => {
  const base = new URL('../src/overlay/playerFx/', import.meta.url)
  const sheet = readFileSync(new URL('rustlab.webp', base))
  assert.equal(sheet.toString('ascii', 8, 12), 'WEBP')
  const license = readFileSync(new URL('rustlab.LICENSE.txt', base), 'utf8').trim().replaceAll('\r','')
  assert.match(license, /Copyright \(c\) 2026 octopus7/)
  assert.ok(sheet.includes(license))
  assert.equal(new Set(fx.clips).size, 36)
})

const clip = spec => fx.clipFor(fx.playerSpell(spec), spec)

test('all real weapons, variants, follow-ups and spell elements use the event clock', () => {
  const expected = new Map([[null, 'airburst'], ['bow', 'jetstream'], ['trident','geyser'], ['relic','dawn-cross'],
    ['blade','thunderclaw'], ['shield','amber-aegis']])
  const wands = { fire:'fireball', ice:'glacial-spire', lightning:'ball-lightning', water:'splash-crown', shadow:'shroud-knot' }
  for (const {id,element} of [...weapons,{id:null},...Object.keys(wands).map(element=>({id:'wand',element}))]) {
    const spec = attack(id, element)
    const first = { ...spec, id:'hit-1-atk', startedAt:800 }
    fx.stampPlayerFx([first,spec], 1, 'attack', 1200, 's1', 'Kajo')
    assert.equal(first.startedAt, 800)
    assert.equal(spec.startedAt, 1200+releaseMs)
    const style = weaponStyle(id)
    assert.equal(clip(spec),style==='wand' ? wands[element] : expected.get(style),id)
    if (spec.travel && !spec.beam) assert.equal(spec.startedAt + spec.travelDuration*1000, 1200+960)
  }
  assert.equal(clip(attack('shield','gold',false)), 'wind-shear')
  const boss = attack('bow')
  fx.stampPlayerFx([boss], 0, 'wasp_sting', 500, 's1')
  assert.equal(boss.startedAt, undefined)
})

test('every ultimate and Usvavala variant has its own primary; heals keep the correct targets', () => {
  const primary = new Set()
  const printed = usvavala.filter(h=>h.ultimate)
  const variants = { Pihka:'miasma', Kaiku:'thunderbird', Otava:'renewal', Halla:'aurora' }
  for (const hero of [...Object.keys(heroUltimates),...printed.map(h=>h.name)]) {
    const ult = heroUltimateOf(hero), buff=ult.kind !== 'attack', shadow=ult.effect==='shadow/eclipse'
    const id = 'evt-'+(buff?'bult':'ult'), position=[0,.6,-1]
    const specs = [ {id, ...ult, position}, {id:id+(shadow?'-boom2':'2'), effect:ult.secondaryEffect,
      palette:ult.secondaryPalette, groundPlane:ult.secondaryGround, position} ]
    if (ult.healAll) for (let i=0;i<12;i++) specs.push({id:`evt-aheal-seat-${i}`,effect:'holy/heal',palette:'heal',position:[i,.55,0]})
    fx.stampPlayerFx(specs,0,buff?'buff_ultimate':'ultimate',5000,'slot',hero)
    assert.equal(specs[1].startedAt,shadow?5760:5000)
    assert.ok(fx.clips.includes(clip(specs[0])), hero)
    assert.ok(fx.clips.includes(clip(specs[1])), hero)
    if (hero in variants) assert.equal(clip(specs[0]), variants[hero])
    primary.add(clip(specs[0]))
    for (const [i,heal] of specs.slice(2).entries()) {
      assert.equal(clip(heal),'lifeline')
      assert.equal(heal.position[0],i)
      assert.equal(heal.startedAt,5000)
    }
  }
  assert.equal(primary.size, Object.keys(heroUltimates).length + printed.length)
})

test('all clips stay inside their own texels, even across row changes and a full party heal', async () => {
  const { AtlasBatch } = await import('../src/overlay/playerFx/AtlasBatch.ts')
  const { Camera, Mesh, Vector3 } = await import('three')
  const { Brush } = await import('../src/overlay/playerFx/Brush.ts')
  const b = new Brush(), batch = new AtlasBatch(14)
  b.reset(new Mesh(),new Camera())
  const target = new Vector3(1,.7,-2), from = new Vector3(-2,.4,2)
  for (let i=0;i<fx.clips.length;i++) for (const t of [0,.24,.52,.79,.999,1]) {
    batch.reset()
    for (let n=0;n<15;n++) batch.paint(b,i,n%2?'arrow':'heal',t,target,n%2?from:undefined,1)
    batch.finish()
    assert.equal(batch.drawRange.count,14*6)
    for(const attr of Object.values(batch.attributes)) assert.ok(attr.array.every(Number.isFinite))
    const tex = batch.attributes.frames
    for (let j=0;j<4;j++) {
      const u=Math.floor(tex.getX(j)*24), v=Math.floor(tex.getY(j)*24)
      const u2=Math.floor(tex.getZ(j)*24),v2=Math.floor(tex.getW(j)*24)
      const frame = Math.floor(t*15)
      for (const [x,y,f] of [[u,v,frame],[u2,v2,Math.min(frame+1,15)]]) {
        assert.equal(Math.floor(y/4)*6+Math.floor(x/4), i)
        assert.equal((y%4)*4+x%4, f)
      }
    }
  }
  batch.reset(); batch.finish(); assert.equal(batch.drawRange.count,0)
  batch.dispose(); b.geometry.dispose()
})

test('Tähtinova is an extra burst on a real proc, never a cloned follow-up, and heal is independent', () => {
  const hit = attack('bow'), pair = [hit, {id:'turn-crit', effect:'impacts/crit-hit',palette:'gold',position:hit.to}]
  fx.stampPlayerFx(pair,0,'attack',0,'s1','Lilith',true)
  assert.equal(pair.length,3)
  assert.equal(clip(pair[2]),'kilonova')
  assert.equal(pair[2].startedAt,960)
  assert.deepEqual(pair[2].position,hit.to)
  assert.equal(clip(pair[1]),'catalyst-flare')
  const heal = {id:'evt-heal',effect:'holy/heal',palette:'heal', position:[7,.6,3]}
  fx.stampPlayerFx([heal],0,'heal',340,'s7','Astra')
  assert.equal(clip(heal),'lifeline')
  assert.equal(heal.startedAt,340)
  assert.deepEqual(heal.position,[7,.6,3])
})

test('Aamukehä is passive, stationary under reduced motion, and stops on death', async () => {
  const { drawDefense } = await import('../src/overlay/playerFx/actors.ts')
  const { Brush } = await import('../src/overlay/playerFx/Brush.ts')
  const { Camera, Mesh } = await import('three')
  const b = new Brush(), slot = { draft:{hero:{skill:'aura'}},scale:1,position:[0,0,1] }
  function pose(now, fallen) {
    b.reset(new Mesh(),new Camera()); drawDefense(b,{...slot,fallen},now,true); b.finish()
    return b.geometry.attributes.position.array.slice(0,b.geometry.drawRange.count*3)
  }
  assert.ok(pose(100,false).length>0)
  assert.deepEqual(pose(100,false),pose(950,false))
  assert.equal(pose(100,true).length,0)
  b.geometry.dispose()
})
