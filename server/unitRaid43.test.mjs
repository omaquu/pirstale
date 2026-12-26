import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { createRaidEngine, workshopRequest } from '../worker/workshop-api.ts'
import { createKatko43 } from './katko43/adapter.mjs'
import { freeUnits43, checkUnitLocks43 } from './unitRaid43.mjs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { cardStats, conditionOf, freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import beasts from '../src/katko/beasts.json' with { type: 'json' }
import soldiers from '../src/katko/soldier35.json' with { type: 'json' }
import guard from '../src/katko/soldier42.json' with { type: 'json' }

const catalog = [...beasts, ...soldiers, ...guard]
const now = Date.UTC(2026, 11, 12, 12)
function setup(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const migrations = new URL('../migrations/', import.meta.url)
  for (const f of readdirSync(migrations).filter(f => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(new URL(f, migrations), 'utf8'))
  }
  const id = randomUUID()
  const hero = { id: randomUUID(), name: 'Sumu', tier: 0, packId: 'usvavala' }
  const draft = { ...starterDraft, player: 'Sini', hero, weapon: 'blade' }
  const profile = { active: hero.id, heroes: [{ hero, draft, condition: freshCondition }], gold: 2, packs: 1 }
  db.prepare('INSERT INTO profiles VALUES(?,?,?)').run(id, JSON.stringify(profile), now)
  const own = (unit, copies = 1) => db.prepare('INSERT INTO katko42_cards VALUES(?,?,?,?,?)')
    .run(id, unit, catalog[unit].kind ?? 'Beast', catalog[unit].name, copies)
  return { db, id, own, draft }
}

test('Albumi on käytettävissä; koko valtakunnan joukot ja koulutus lasketaan kerran, kauden rajaan asti', async t => {
  const { db, id, own } = setup(t)
  own(0, 5)
  own(27)
  const game = { terms42: { number: 1, ends: now + 1 }, ready: [2], army: [0], troops42: { 0: 1 }, drills: [{ type: 0, n: 2 }] }
  db.prepare('INSERT INTO katko42_seasons VALUES(?,?,1,?)').run(id, 1, JSON.stringify(game))
  const counts = freeUnits43(db, id, now)
  assert.equal(counts.length, 30)
  assert.equal(counts[0], 1)
  assert.equal(counts[27], 1)
  assert.equal(freeUnits43(db, id, now + 1)[0], 1)
  db.exec('UPDATE katko43_season SET number=2')
  assert.equal(freeUnits43(db, id, now + 1)[0], 5)
  assert.ok(freeUnits43(db, randomUUID(), now).every(n => n === 0))
})

async function raid(t) {
  const { db, id, own, draft } = setup(t)
  t.mock.method(Date, 'now', () => now)
  const secret = randomBytes(32).toString('hex')
  const raw = Buffer.from(JSON.stringify({profileId: id, name: 'Sini', exp: now + 86400000})).toString('base64url')
  const authorization = 'Player ' + raw + '.' + createHmac('sha256', secret).update(raw).digest('base64url')
  const env = { DB: createSqliteD1(db), PLAYER_SESSION_SECRET: secret, PIRSTALE_ADMIN_TOKEN: randomUUID() }
  env.PIRSTALE_KATKO43 = '1'
  env.katko43 = createKatko43(db, env, { random: () => 0 })
  let engine = createRaidEngine(env)
  async function workshop(route, input) {
    const headers = { authorization, 'content-type': 'application/json' }
    if (route === 'admin') headers['x-pirstale-admin'] = env.PIRSTALE_ADMIN_TOKEN
    const query = route === 'katko43' ? 'katko43=1' : `${route}=1&profile=${id}`
    const response = await workshopRequest(new Request(`https://local.invalid/api/workshop/table?${query}`, {
      method: 'POST', headers, body: JSON.stringify(route === 'katko43' ? input : { ...input, profile: id }),
    }), env, engine)
    if (!response.ok) throw Object.assign(new Error(await response.text()), { status: response.status })
    return response.json()
  }
  const admin = (action, bossId = 'kalma') => workshop('admin', { action, bossId })
  const table = () => JSON.parse(db.prepare("SELECT data FROM table_state WHERE id='main'").get().data)
  const profile = () => JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(id).data)
  const join = (unit, action = randomUUID()) => workshop('katko43', { op: 'unitJoin', args: { unit, action } })
  await admin('open_raid')
  return { db, id, own, draft, join, workshop, admin, table, profile,
    free: () => freeUnits43(db, id, now), check: g => checkUnitLocks43(db, id, g, now),
    restart: () => { engine = createRaidEngine(env) }, advance: ms => engine.reconcile(ms) }
}

test('Oma albumikortti käyttää yhden paikan ja vapautuu peruutuksessa; Hero ei muutu', async t => {
  const f = await raid(t)
  f.own(0)
  f.own(24)
  const before = f.profile()
  for (const bad of [null, -1, 30, '0', 0.1]) await assert.rejects(f.join(bad), { status: 400 })
  await assert.rejects(f.join(1), { status: 409 })
  const body = await f.join(0)
  const [slot] = body.round.slots
  assert.equal(slot.id, body.ownSlotId)
  assert.equal(slot.draft.hero.katkoUnit, 0)
  assert.equal(slot.draft.hero.name, 'Kekälesusi')
  assert.ok(slot.draft.hero.id && !slot.draft.hero.id.includes(f.id))
  assert.equal(slot.draft.weapon, null)
  assert.equal(slot.maxHp, 9)
  assert.equal(cardStats(slot.draft).attack, 4)
  assert.equal(conditionOf(slot.draft).infinite, true)
  assert.deepEqual(f.profile(), before)
  assert.equal(f.free()[0], 0)
  assert.equal(f.free()[24], 1)
  assert.throws(() => f.check({ ready: [1], drills: [] }), { status: 409 })
  assert.throws(() => f.check({ ready: [], drills: [{ type: 0, n: 1 }] }), { status: 409 })
  assert.throws(() => f.check({ bag: [0], ready: [], drills: [] }), { status: 409 })
  f.check({ ready: [], drills: [] })
  await assert.rejects(f.join(24), { status: 409 })
  await assert.rejects(f.workshop('join', f.draft), { status: 409 })
  await assert.rejects(f.workshop('battle_action', { action: 'ultimate' }), { status: 409 })
  assert.equal(f.table().round.slots.length, 1)
  await f.admin('reset_round')
  assert.equal(f.free()[0], 1)
  await f.admin('open_raid', 'jackpot')
  await assert.rejects(f.join(0), { status: 409 })
  await f.admin('open_raid')
  await assert.rejects(f.workshop('join', { unitTicket43: randomUUID(), ...slot.draft }), { status: 403 })
  await assert.rejects(f.workshop('join', slot.draft), { status: 403 })
  assert.equal((await f.join(0)).round.slots[0].draft.hero.id, slot.draft.hero.id)
})

function configure(f, bossBalance = {}) {
  const state = f.table()
  state.round.weather = 'clear'
  state.round.bossBalance = bossBalance
  f.db.prepare("UPDATE table_state SET data=? WHERE id='main'").run(JSON.stringify(state))
}

test('Oikea bossivoitto, taitotapahtumat ja yksi tilitys uudelleenkäynnistyksen yli', async t => {
  const f = await raid(t)
  f.own(5)
  configure(f, { hpMultiplier: 0.1, durabilityMultiplier: 0.5 })
  const before = f.profile()
  const { ownSlotId, round } = await f.join(5)
  t.mock.method(Math, 'random', () => 0.67)
  f.restart()
  await f.advance(round.phaseEndsAt)
  const battle = f.table()
  assert.equal(battle.round.phase, 'REVEAL_AND_BATTLE')
  assert.equal(f.free()[5], 0)
  assert.equal(battle.round.winner, 'party')
  const events = battle.round.timeline.filter(e => e.slotId === ownSlotId)
  for (const kind of ['charge', 'attack']) {
    const e = events.find(x => x.kind === kind)
    assert.equal(e.katkoUnit, 5)
    assert.equal(e.unitSkill, 'Auringonpalo')
  }
  assert.match(events.find(e => e.kind === 'attack').ticker, /Auringonpalo/)
  const [report] = battle.round.combatReport
  assert.equal(report.heroName, 'Päivänkehrä')
  assert.equal(report.directDamage, round.bossMaxHp)
  const outcome = battle.pendingOutcomes[ownSlotId]
  assert.ok(outcome.goldWon > 0)
  f.restart()
  await f.advance(battle.round.phaseEndsAt)
  assert.equal(f.table().round.phase, 'REWARD')
  assert.equal(f.free()[5], 1)
  const after = f.profile()
  assert.equal(after.lastSettledRoundId, round.id)
  assert.equal(after.gold, before.gold + outcome.goldWon)
  assert.equal(after.packs, before.packs + outcome.equipPacksWon)
  assert.equal(after.active, before.active)
  assert.deepEqual(after.heroes, before.heroes)
  assert.equal(after.activityLog.filter(a => a.category === 'battle').length, 1)
  // Replay the real pending table after the marker was committed (crash recovery).
  f.db.prepare("UPDATE table_state SET data=? WHERE id='main'").run(JSON.stringify(battle))
  await f.advance(battle.round.phaseEndsAt)
  assert.deepEqual(f.profile(), after)
  assert.equal(f.db.prepare('SELECT Beast FROM katko43_wallet WHERE owner=?').get(f.id).Beast, 1)
})

test('Raatelu osuu kahdesti yhdellä vuorolla; tappio vapauttaa kortin ilman saalista', async t => {
  const f = await raid(t)
  f.own(0)
  configure(f)
  const { ownSlotId } = await f.join(0)
  t.mock.method(Math, 'random', () => 0.67)
  const { round } = await f.admin('start_battle')
  assert.equal(round.winner, 'boss')
  const events = round.timeline.filter(e => e.slotId === ownSlotId && ['charge', 'attack'].includes(e.kind))
  assert.deepEqual(events.slice(0, 3).map(e => e.kind), ['charge', 'attack', 'attack'])
  assert.equal(events[1].unitSkill, 'Raatelu')
  assert.ok(events[1].atMs < events[2].atMs)
  assert.equal(round.combatReport[0].directDamage, events.reduce((n, e) => n + (e.damage ?? 0), 0))
  await f.advance(round.phaseEndsAt)
  assert.equal(f.profile().lastSettledRoundId, round.id)
  assert.equal(f.profile().gold, 2)
  assert.equal(f.profile().packs, 1)
  assert.equal(f.free()[0], 1)
  assert.equal((await f.workshop('join', { ...f.draft, nextBoss: true })).ownQueuePosition, 1)
})

test('Kaikkien 30 kortin taidot ja painetut arvot kulkevat oikeaan taisteluun, eivät Hero-bonukset', async t => {
  const { unitHero43 } = await import('../src/cards/unitRaid43.mjs')
  const { resolveBattle } = await import('./workshop-core.mjs')
  const f = await raid(t)
  const base = f.table().round
  t.mock.method(Math, 'random', () => 0.67)
  assert.equal(catalog.length, 30)
  for (const [unit, c] of catalog.entries()) {
    const draft = { ...starterDraft, hero: unitHero43(unit, randomUUID()) }
    const stats = cardStats(draft)
    assert.deepEqual([stats.attack, stats.vitality, stats.speed, stats.role], [c.atk, c.hp, c.step, c.class])
    const slot = { id: 'unit', profile: f.id, draft, condition: freshCondition, maxHp: c.hp, startHp: c.hp, startUlt: 100 }
    const ally = { ...slot, id: 'ally', profile: randomUUID(), draft: f.draft, startHp: 10, maxHp: 80, startUlt: 0 }
    const round = { ...base, slots: [slot, ally], weather: 'clear', bossMaxHp: 500, bossBalance: { damageMultiplier: 0.1 } }
    const battle = resolveBattle(round, () => 6)
    const actions = battle.timeline.filter(e => e.slotId === 'unit' && e.kind !== 'reveal')
    assert.ok(actions.every(e => !e.ultimate && e.kind !== 'ultimate' && !e.ultGain), c.name)
    const first = actions.filter(e => e.atMs < battle.timeline.find(x => x.kind === 'charge' && x.slotId === 'ally').atMs)
    assert.equal(first[0].unitSkill, c.skill)
    assert.equal(first.filter(e => e.kind === 'attack').length, c.ops.filter(([op]) => ['charge','hit'].includes(op)).length, c.name)
    for (const [op, n] of c.ops) {
      if (op === 'heal') {
        const heal = first.find(e => e.kind === 'heal')
        assert.equal(heal?.healed, n, c.name)
        assert.equal(heal.targetId, 'ally')
        if (c.uses) assert.equal(actions.filter(e => e.kind === 'heal').length, c.uses)
      }
      if (op === 'shield' || op === 'ward') {
        const shield = first.find(e => e.shieldGrant)
        assert.equal(shield?.shieldGrant, n, c.name)
        assert.equal(shield.targetId, op === 'shield' ? 'unit' : 'ally')
      }
      if (op === 'sunder') assert.ok(actions.some(e => e.kind === 'kalma_block' && e.damage === n), c.name)
    }
    const report = battle.combatReport.find(r => r.slotId === 'unit')
    assert.equal(report.healingDone, actions.reduce((sum,e) => sum + (e.healed ?? 0), 0))
    assert.equal(report.directDamage, actions.filter(e => e.kind === 'attack').reduce((sum,e) => sum + e.damage, 0))
    if (!c.atk) {
      const mimic = resolveBattle({ ...round, bossId: 'mimic' }, () => 6)
      assert.equal(mimic.combatReport.find(r => r.slotId === 'unit').directDamage, 0)
    }
  }
})

test('Täysi pöytä: yksi varaus läpi jonon, peruutuksen ja automaattisen istutuksen', async t => {
  const f = await raid(t)
  f.own(24, 2)
  const state = f.table()
  state.round.slots = Array.from({ length: 12 }, () => ({ id: randomUUID(), profile: randomUUID(),
    bot: true, draft: f.draft, condition: freshCondition, maxHp: 43, startHp: 43, startUlt: 0 }))
  f.db.prepare("UPDATE table_state SET data=? WHERE id='main'").run(JSON.stringify(state))
  const queued = await f.join(24)
  assert.equal(queued.ownSlotId, null)
  assert.equal(queued.ownQueuePosition, 1)
  assert.equal(f.free()[24], 1)
  await assert.rejects(f.join(24), { status: 409 })
  await f.workshop('join', { cancelQueue: true })
  assert.equal(f.free()[24], 2)
  await f.join(24)
  f.restart()
  await f.admin('open_raid', 'jackpot')
  assert.equal(f.table().waitlist.length, 1)
  assert.equal(f.free()[24], 1)
  const body = await f.admin('open_raid')
  assert.equal(f.table().waitlist.length, 0)
  assert.equal(body.round.slots.length, 1)
  assert.equal(body.round.slots[0].draft.hero.name, 'Keihäsmies')
  assert.equal(f.free()[24], 1)
  f.check({ ready: [], drills: [{ type: 24, n: 1 }] })
  await f.admin('start_battle')
  await assert.rejects(f.workshop('join', { ...f.draft, nextBoss: true }), { status: 409 })
})

test('Keskeytys peruu paikan, kahdella yhtäaikaisella pyynnöllä vain yksi osallistuja', async t => {
  const f = await raid(t)
  f.own(27)
  f.own(28)
  const action = randomUUID()
  f.db.exec(`CREATE TEMP TRIGGER failUnit BEFORE INSERT ON katko42_actions BEGIN SELECT RAISE(ABORT,'rollback'); END`)
  await assert.rejects(f.join(27, action), { status: 500 })
  assert.equal(f.table().round.slots.length, 0)
  assert.equal(f.free()[27], 1)
  f.db.exec('DROP TRIGGER failUnit')
  const both = await Promise.allSettled([f.join(27, action), f.join(28)])
  assert.equal(both.filter(r => r.status === 'fulfilled').length, 1)
  assert.equal(both.find(r => r.status === 'rejected').reason.status, 409)
  assert.equal(f.table().round.slots.length, 1)
  const unit = f.table().round.slots[0].draft.hero.katkoUnit
  assert.equal(f.free()[unit], 0)
  assert.equal(f.free()[27] + f.free()[28], 1)
})

test('Riittää, että tilillä on yksi Soldier eikä yhtään vapaata Heroa', async t => {
  const f = await raid(t)
  f.own(28)
  f.db.prepare('UPDATE profiles SET data=? WHERE id=?').run(JSON.stringify({ gold: 0, heroes: [], active: null }), f.id)
  const result = await f.join(28)
  assert.equal(result.round.slots[0].draft.hero.name, 'Varsijousimies')
  assert.equal(result.round.slots[0].startHp, 11)
  const { round } = await f.admin('start_battle')
  await f.advance(round.phaseEndsAt)
  assert.equal(f.profile().lastSettledRoundId, round.id)
  assert.deepEqual(f.profile().heroes, [])
  assert.equal(f.profile().active, null)
  assert.equal(f.free()[28], 1)
})