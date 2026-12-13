import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { raidBosses } from '../src/cards/raidBosses.mjs'
import { reconcileHudOrder, findBossSkill, bossCastKey } from '../src/overlay/raidHudOrder.mjs'

test('HUD cast timeline ignores subsequent hits and cosmetic callouts', () => {
  assert.equal(bossCastKey({kind:'iki_move', move:'dive'}), 'dive')
  assert.equal(bossCastKey({kind:'iki_hit', move:'dive'}), undefined)
  assert.equal(bossCastKey({kind:'wow_player_move', wowPlayerMove:'mic_rage'}), 'mic_rage')
  assert.equal(bossCastKey({kind:'mimic_reveal'}), 'reveal')
  assert.equal(bossCastKey({kind:'spider_bite'}), 'spider_bite')
  assert.equal(bossCastKey({kind:'card_down'}), undefined)
})

test('HUD preserves real rotations and resets after changing the preview party', () => {
  const ids = Array.from({length: 12}, (_, i) => `seat-${i}`)
  const five = ids.slice(3,8)
  const rotated = [...five.slice(2),...five.slice(0,2)]
  assert.deepEqual(reconcileHudOrder([],[]), [])
  assert.deepEqual(reconcileHudOrder([ids[5]], five), five)
  assert.deepEqual(reconcileHudOrder(rotated, five), rotated)
  assert.deepEqual(reconcileHudOrder(rotated,ids), ids)
  assert.deepEqual(reconcileHudOrder(ids,ids.toReversed()),ids.toReversed())
})

test('HUD selects the specific move, not the first partial match', () => {
  const skills = [{ name:'Piippusavu', matchKeys:['piippu'] }, {name:'Tuplapiippu',matchKeys:['double_barrel']}]
  assert.equal(findBossSkill(skills,'💥 TUPLAPIIPPU!'),1)
  assert.equal(findBossSkill(skills,'double_barrel'),1)
  assert.equal(findBossSkill(skills,'Piippusavu'),0)
  for(const key of [undefined, 'intro', 'death', 'shatter', '']) assert.equal(findBossSkill(skills,key),-1)
})

test('Every combat boss has a distinct verified ImageGen painting in the card aperture', () => {
  const manifest = JSON.parse(readFileSync(new URL('../docs/boss-art.json', import.meta.url), 'utf8'))
  const ids = Object.keys(raidBosses).filter(id => id !== 'jackpot').sort()
  assert.deepEqual(Object.keys(manifest).sort(), ids)
  const hashes = new Set()
  for (const id of ids) {
    const record = manifest[id]
    assert.equal(record.runtime, `public/cards/boss-art/${id}.webp`)
    const bytes = readFileSync(new URL(`../${record.runtime}`, import.meta.url))
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert.equal(record.provider, 'openai-codex')
    assert.equal(createHash('sha256').update(bytes).digest('hex'), record.webp_sha256, id)
    hashes.add(record.webp_sha256)
  }
  assert.equal(hashes.size, ids.length)
})

test('Every combat boss has a distinct self-contained engraved icon', () => {
  const icons = new Set()
  for (const id of new Set([...Object.keys(raidBosses), 'kela'])) {
    if (id === 'jackpot') continue
    const art = readFileSync(new URL(`../public/cards/boss-seals/${id}.svg`,import.meta.url),'utf8')
    assert.match(art, /<svg [^>]+viewBox="0 0 306 200"/)
    assert.doesNotMatch(art, /<script|<image|href=/)
    assert.ok(!icons.has(art), id)
    icons.add(art)
  }
})
