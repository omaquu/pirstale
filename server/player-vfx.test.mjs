import test from 'node:test'
import assert from 'node:assert/strict'
import { Camera, Matrix4, Mesh, Vector3 } from 'three'
import { weapons } from '../src/cards/equipment.mjs'
import { heroUltimates } from '../src/cards/heroes.mjs'
import { attackEffectFor } from '../src/cards/skillEffects.ts'
import { bindActors, coveredBySpotlight, drawDefense, shotTime } from '../src/overlay/playerFx/actors.ts'
import { Brush } from '../src/overlay/playerFx/Brush.ts'
import { playerFxEnabled, playerSpell, lifetime } from '../src/overlay/playerFx/catalog.ts'
import { drawSpell } from '../src/overlay/playerFx/cast.ts'
import { drawSpotlight, victoryTrack } from '../src/overlay/playerFx/victory.ts'

const mesh = new Mesh(), camera = new Camera()
const origin = new Vector3(-1, .7, 2), target = new Vector3(0, 1, -2)
const b = new Brush(320)
function verify(fx) {
  const spell = playerSpell(fx.from ? { ...fx, to: target } : { ...fx, position: target })
  assert.ok(spell, fx.effect)
  assert.ok(lifetime(spell, fx)>0)
  let visible = false
  for (const t of [.07,.24,.41,.52,.79,.99]) {
    b.reset(mesh,camera)
    drawSpell(b,spell,fx.palette,t,target,fx.from ? origin : undefined)
    b.finish()
    const n=b.geometry.drawRange.count
    assert.ok(n<320*3, `batch overflow: ${spell}`)
    if (t===.52) visible=n>0
    for (const attr of Object.values(b.geometry.attributes)) {
      assert.ok(attr.array.subarray(0,n*attr.itemSize).every(Number.isFinite),spell)
    }
  }
  assert.ok(visible,`reduced-motion pose missing for ${spell}`)
  return spell
}

test('all equipped variants, bare hands and elemental casts produce finite, bounded geometry', () => {
  assert.equal(playerFxEnabled,false)
  const attacks=[...weapons,{id:null},...['fire','ice','water','lightning','shadow'].map(element=>({id:'wand',element}))]
  for (const {id,element} of attacks) {
    const fx=attackEffectFor(id,element)
    const spell=verify({...fx,id:'turn-atk',sourceSlot:'seat',from:fx.travel ? origin : undefined})
    if (fx.beam) assert.equal(spell,'beam')
    if (id===null) assert.equal(spell,'punch')
  }
  assert.equal(verify({...attackEffectFor('shield','gold',false),id:'s-atk'}),'sword')
})

test('each ultimate has a distinct primary and a drawable secondary', () => {
  const seen=new Set()
  for (const ult of Object.values(heroUltimates)) {
    seen.add(verify({...ult,id:'event-ult'}))
    verify({id:ult.effect==='shadow/eclipse' ? 'event-ult-boom2' : 'event-ult2',effect:ult.secondaryEffect,palette:ult.secondaryPalette,groundPlane:ult.secondaryGround})
  }
  assert.equal(seen.size,Object.keys(heroUltimates).length)
})

test('boss effects sharing IDs stay on their original renderer', () => {
  for (const fx of [
    {effect:'melee/punch',palette:'gold'}, {effect:'holy/divine-shield',palette:'gold'},
    {effect:'water/geyser',size:'large'}, {effect:'ice/frost-nova',size:'medium'},
    {effect:'fire/fireball',from:origin,to:target,loop:false}, {effect:'projectiles/arrow',from:origin,to:target},
    {effect:'water/splash',from:origin,to:target,beam:true}, {effect:'explosions/plasma-explosion'},
  ]) assert.equal(playerSpell({id:'boss-boom',...fx}),null,fx.effect)
})

test('scene clocks isolate overlapping shots, payouts and reaction windows', () => {
  const scene={}, local={}, reward={id:'fx-1',size:'medium',palette:'gold',effect:'explosions/small-explosion'}
  const slot={id:'a',position:[0,0,1],scale:1,attackAt:220,guardAt:1100,lootWon:'hero'}
  const release=bindActors(scene,[slot,{id:'b',attackAt:270}])
  assert.equal(shotTime(scene,{id:'1-atk',sourceSlot:'a'}),800)
  assert.equal(shotTime(scene,{id:'2-atk',sourceSlot:'b'}),850)
  assert.equal(coveredBySpotlight(local,reward),false)
  assert.equal(coveredBySpotlight(scene,reward),true)
  assert.equal(coveredBySpotlight(scene,{...reward,id:'raid-mimic'}),false)
  for (const at of [1000,1300,1800]) {
    b.reset(mesh,camera); drawDefense(b,slot,at,false); b.finish()
    assert.equal(b.geometry.drawRange.count>0,at===1300)
  }
  release()
  assert.equal(coveredBySpotlight(scene,reward),false)
})

test('victory transforms are rigid, deterministic and skip active or fallen heroes', () => {
  const moves=new Set()
  for (const id of ['a','b','c','d']) {
    const apply=victoryTrack(id), pose=new Float32Array(24*16)
    for (let i=0;i<24;i++) new Matrix4().toArray(pose,16*i)
    const bind=pose.slice()
    apply(pose,{cheerAt:100,attackAt:120},420)
    apply(pose,{cheerAt:100,fallen:true},420)
    assert.deepEqual(pose,bind)
    apply(pose,{cheerAt:100},420)
    assert.deepEqual(pose.slice(0,16),pose.slice(20*16,21*16))
    assert.ok(Math.abs(new Matrix4().fromArray(pose).determinant()-1)<1e-5)
    moves.add(pose.join(','))
  }
  assert.equal(moves.size,4)
})

test('loot honours arrivals, reduced motion, elimination, expiry and a full 12-seat batch', () => {
  const batch=new Brush(2400), slot={position:[0,.03,1],scale:1,cheerAt:1000,lootWon:'hero'}
  const render=(at,mods={},reduced=false,n=1)=>{
    batch.reset(mesh,camera)
    for (let i=0;i<n;i++) drawSpotlight(batch,{...slot,...mods},at,reduced)
    batch.finish()
    return batch.geometry.attributes.position.array.slice(0,batch.geometry.drawRange.count*3)
  }
  assert.equal(render(900).length,0)
  assert.equal(render(1150,{fallen:true}).length,0)
  assert.deepEqual(render(1400,{},true),render(1900,{},true))
  assert.ok(render(1400).length>render(3400).length)
  assert.equal(render(3400,{lootWon:null,goldAt:1100}).length,0)
  assert.ok(render(1400,{},false,12).length<2400*9)
  batch.geometry.dispose()
})
