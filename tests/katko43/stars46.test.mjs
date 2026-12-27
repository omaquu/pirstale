import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { addCopies42 } from '../../server/katko43/drops.mjs'
import { freeUnits43, checkUnitLocks43, joinUnit43, raidLocks46 } from '../../server/unitRaid43.mjs'
import assert from 'node:assert/strict'
import { stars46, starOffer46, upgradeStar46 } from '../../src/katko/stars46.mjs'

function game(id, n) {
  const bag = Array(30).fill(0)
  bag[id] = n
  return { bag, strategy46: { stars: {} }, terms42: { number: 1 } }
}

test('Pirstalepöytä sitoo albumin lisäksi ensin 2 ja sitten 5 eri kopiota kuluttamatta kokoelmaa', () => {
  const g = game(0, 3)
  assert.equal(stars46(g, 1), 0)
  assert.equal(stars46(g, 0), 1)
  assert.deepEqual(starOffer46(g, 0), { stars: 1, extra: 2, cost: 2, reason: '' })
  assert.deepEqual(g.strategy46.stars, {})
  assert.match(upgradeStar46(g, 0, 2), /2/)
  assert.equal(g.bag[0], 3)
  assert.equal(stars46(g, 0), 2)
  g.bag[0] = 7
  assert.ok(starOffer46(g, 0).reason)
  assert.throws(() => upgradeStar46(g, 0, 3))
  g.bag[0]++
  assert.deepEqual(starOffer46(g, 0), { stars: 2, extra: 5, cost: 5, reason: '' })
  assert.match(upgradeStar46(g, 0, 3), /3/)
  assert.equal(g.bag[0], 8)
  assert.deepEqual(g.strategy46.stars, { 0: 3 })
  const top = starOffer46(JSON.parse(JSON.stringify(g)), 0)
  assert.equal(top.stars, 3)
  assert.equal(top.extra, 0)
  assert.equal(top.cost, 0)
  assert.ok(top.reason)
  assert.throws(() => upgradeStar46(g, 0, 4))
})

test('Vain omistettu kortti ja seuraava taso kelpaavat, ei vanhaa kampanjaa tai taistelua', () => {
  const g = game(29, 10)
  const old = { bag: g.bag }
  assert.ok(starOffer46(old, 29).reason)
  assert.throws(() => upgradeStar46(old, 29, 2), /Pirstalepöytä/)
  const before = structuredClone(g)
  for (const id of [null, 0, '29', -1, 30, 29.5, '__proto__']) {
    assert.equal(stars46(g, id), 0)
    assert.throws(() => upgradeStar46(g, id, 2))
  }
  for (const level of [undefined, 1, '2', 3, 4]) assert.throws(() => upgradeStar46(g, 29, level))
  assert.throws(() => upgradeStar46({ ...g, battle: {} }, 29, 2), /taistelun/)
  assert.deepEqual(g, before)
  upgradeStar46(g, 29, 2)
  assert.throws(() => upgradeStar46(g, 29, 2))
  assert.equal(stars46(g, 29), 2)
  g.bag[29] = 0
  assert.equal(stars46(g, 29), 0)
})

function setup(t, g) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const dir = new URL('../../migrations/', import.meta.url)
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(new URL(f, dir), 'utf8'))
  }
  db.exec(`INSERT INTO profiles VALUES('sini','{}',1)`)
  g.bag.forEach((n, i) => { if (n) addCopies42(db, 'sini', i, n) })
  db.prepare('INSERT INTO katko42_seasons VALUES(?,?,1,?)').run('sini', 1, JSON.stringify(g))
  return db
}

test('Raidissa sotajoukot eivät enää sido kortteja, mutta tähtiin sidotut kopiot eivät vapaudu kausien välissä', t => {
  const g = game(24, 8)
  g.bag[0] = 4
  g.bag[1] = 1
  g.ready = [99, 60]
  g.drills = [{ type: 0, n: 9 }]
  upgradeStar46(g, 0, 2)
  upgradeStar46(g, 24, 2)
  upgradeStar46(g, 24, 3)
  const db = setup(t, g)
  const free = () => freeUnits43(db, 'sini', 1)
  assert.equal(free()[24], 1)
  assert.equal(free()[0], 2)
  assert.equal(free()[1], 1)
  db.exec('UPDATE katko43_season SET number=3')
  assert.equal(free()[24], 1)
  assert.equal(free()[0], 2)
  addCopies42(db, 'sini', 24, 2)
  assert.equal(free()[24], 3)
})

test('Varattua kopiota ei sidota tähteen; muut saman lajin kopiot ovat käytössä', () => {
  const g = game(24, 3)
  g.raidLocks46 = { 24: 1 }
  const offer = starOffer46(g, 24)
  assert.equal(offer.extra, 1)
  assert.match(offer.reason, /raidi/i)
  assert.throws(() => upgradeStar46(g, 24, 2), /raidi/i)
  assert.deepEqual(g.strategy46.stars, {})
  g.bag[24]++
  upgradeStar46(g, 24, 2)
  assert.equal(starOffer46(g, 24).extra, 0)
  g.bag[24] = 8
  assert.throws(() => upgradeStar46(g, 24, 3), /raidi/i)
  g.raidLocks46 = {}
  upgradeStar46(g, 24, 3)
  assert.equal(stars46(g, 24), 3)
})

test('Palvelimen tarjous ja raidi näkevät samat omat jonopaikat, taistelut ja vapautukset', async t => {
  const g = game(0, 3)
  const db = setup(t, g)
  const seat = { profile: 'sini', draft: { hero: { katkoUnit: 0 } } }
  const others = [{ ...seat, bot: true }, { ...seat, profile: 'aino' }, { profile: 'sini', draft: { hero: {} } }]
  function sync(phase, queue = false) {
    const table = { round: { phase, slots: queue ? others : [...others, seat] }, waitlist: queue ? [seat] : [] }
    db.prepare(`INSERT OR REPLACE INTO table_state VALUES('main',?,1)`).run(JSON.stringify(table))
    g.raidLocks46 = raidLocks46(table, 'sini')
  }
  for (const [phase, queue] of [['PLAY_CARD'], ['REVEAL_AND_BATTLE'], ['REWARD', true]]) {
    sync(phase, queue)
    assert.equal(freeUnits43(db, 'sini', 1)[0], 2)
    assert.equal(starOffer46(g, 0).extra, 1)
    assert.throws(() => upgradeStar46(g, 0, 2), /raidi/i)
  }
  sync('REWARD')
  upgradeStar46(g, 0, 2)
  db.prepare('UPDATE katko42_seasons SET game=?').run(JSON.stringify(g))
  assert.equal(freeUnits43(db, 'sini', 1)[0], 1)
  sync('PLAY_CARD')
  assert.equal(freeUnits43(db, 'sini', 1)[0], 0)
  checkUnitLocks43(db, 'sini', g, 1)
  assert.throws(() => checkUnitLocks43(db, 'sini', { ...g, bag: [2] }, 1), { status: 409 })
  db.exec('BEGIN IMMEDIATE')
  await assert.rejects(joinUnit43(db, 'sini', 0, 1, () => assert.fail('Sidottu kortti pääsi raidiin')), /Vapaata/)
  db.exec('ROLLBACK')
})

test('Vanhassa tallenteessa joukot ja koulutus sitovat kortteja vain kauden loppuun', t => {
  const g = game(0, 5)
  delete g.strategy46
  g.ready = [2]
  g.drills = [{ type: 0, n: 2 }]
  const db = setup(t, g)
  assert.equal(freeUnits43(db, 'sini', 1)[0], 1)
  db.exec('UPDATE katko43_season SET number=2')
  assert.equal(freeUnits43(db, 'sini', 2)[0], 5)
})

test('Virheellinen tallennettu tähtitaso ei avaa ilmaisia korotuksia tai raidikopioita', t => {
  const g = game(0, 10)
  g.strategy46.stars[0] = 4
  const db = setup(t, g)
  assert.throws(() => upgradeStar46(g, 0, 5), /tähtitaso/)
  assert.throws(() => freeUnits43(db, 'sini', 1), /tähtitaso/)
})

test('Kaikki 30 lajia: 10 000 siirtoa säilyttää albumin, varaukset ja sidotut kopiot erillään', () => {
  const g = game(0, 0)
  const levels = Array(30).fill(0)
  g.raidLocks46 = {}
  let seed = 46
  const roll = n => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) % n
  for (let turn = 0; turn < 10000; turn++) {
    const id = roll(30)
    const action = roll(3)
    const bound = [0, 0, 2, 7][levels[id]]
    if (!levels[id] || action === 0) {
      g.bag[id]++
      levels[id] ||= 1
    } else if (action === 1) {
      g.raidLocks46[id] = g.raidLocks46[id] ? 0 : 1
    }
    const spare = Math.max(0, g.bag[id] - 1 - bound - (g.raidLocks46[id] ?? 0))
    const cost = [0, 2, 5, 0][levels[id]]
    const offer = starOffer46(g, id)
    assert.equal(offer.stars, levels[id])
    assert.equal(offer.extra, spare)
    assert.equal(!offer.reason, cost > 0 && spare >= cost)
    if (action === 2 && !offer.reason) {
      const owned = g.bag[id]
      upgradeStar46(g, id, ++levels[id])
      assert.equal(g.bag[id], owned)
      assert.equal(starOffer46(g, id).extra, spare - cost)
    }
  }
  assert.ok(levels.every(n => n === 3))
})
