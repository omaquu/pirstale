import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DUNGEON_COOLDOWN_MS, DUNGEON_RECRUIT_MS, DUNGEON_RESULT_MS, handleDungeonRequest, reconcileDungeon } from './dungeon-group.mjs'
import { createWorkshopEngine } from './workshop-core.mjs'
import { dungeonMemberFromDraft, simulateTieredRun } from '../src/dungeon/simulation.mjs'
import { starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'

function makeProfile(id, { gold = 5, tier = 3, geared = true } = {}) {
  const hero = { ...starterHero, id: `h-${id}`, name: tier >= 3 ? 'Pihka' : tier === 2 ? 'Sointu' : 'Sumu', tier, packId: 'usvavala' }
  const draft = {
    ...starterDraft,
    player: `Pelaaja${id}`,
    hero,
    weapon: geared ? 'blade' : undefined,
    parts: geared ? { ...starterDraft.parts, clothing: 'armor', ears: 'cat', wings: 'angel', glasses: 'visor' } : { ...starterDraft.parts },
  }
  return {
    player: `Pelaaja${id}`,
    gold,
    packs: 0,
    heroPackInventory: {},
    heroes: [{ hero, draft, condition: { spent: 0, repairingRounds: 0, generation: 1 } }],
    active: hero.id,
  }
}

function harness(initialProfiles = {}) {
  const profiles = new Map(Object.entries(initialProfiles))
  let table = { dungeon: null }
  let now = 1_700_000_000_000
  const notices = []
  const call = (method, input, actorProfile) => handleDungeonRequest({
    method,
    input,
    actorProfile,
    requestingProfile: actorProfile,
    now,
    state: table,
    saveState: async next => { table = next; return next },
    getProfile: async key => profiles.get(key) ?? makeProfile(key, { gold: 0 }),
    setProfile: async (key, value) => { profiles.set(key, value) },
    isBanned: async () => false,
    pick: max => 0 % max,
    onNotice: text => { notices.push(text) },
  })
  return { profiles, call, notices, advance: ms => { now += ms }, getTable: () => table }
}

test('dungeon group charges 1 coin, allows leader tier config, and refunds on cancel without cooldown', async () => {
  const h = harness({
    p1: makeProfile('1', { gold: 2 }),
    p2: makeProfile('2', { gold: 1.5 }),
    poor: makeProfile('3', { gold: 0.5 }),
  })
  // Poor player cannot create
  assert.equal((await h.call('POST', { action: 'create', maxTier: 1 }, 'poor')).status, 409)
  // Leader creates Tier 2 group
  const created = await h.call('POST', { action: 'create', maxTier: 2, biome: 'forest' }, 'p1')
  assert.equal(created.status, 200)
  assert.equal(created.body.dungeon.phase, 'recruiting')
  assert.equal(created.body.dungeon.maxTier, 2)
  assert.equal(h.profiles.get('p1').gold, 1)
  assert.match(h.notices[0], /!join/)
  assert.match(h.notices[0], /1 kolikon/)

  // Second player joins (!join)
  const joined = await h.call('POST', { action: 'join', fromChat: true, name: 'Pelaaja2' }, 'p2')
  assert.equal(joined.status, 200)
  assert.equal(joined.body.dungeon.members.length, 2)
  assert.equal(h.profiles.get('p2').gold, 0.5)

  // Non-leader cannot configure or cancel
  assert.equal((await h.call('POST', { action: 'configure', maxTier: 3 }, 'p2')).status, 403)
  assert.equal((await h.call('POST', { action: 'cancel' }, 'p2')).status, 403)

  // Leader upgrades to Tier 3 then cancels -> full 1 coin refund and no cooldown!
  const cfg = await h.call('POST', { action: 'configure', maxTier: 3 }, 'p1')
  assert.equal(cfg.body.dungeon.maxTier, 3)
  const cancelled = await h.call('POST', { action: 'cancel' }, 'p1')
  assert.equal(cancelled.status, 200)
  assert.equal(cancelled.body.dungeon, null)
  assert.equal(h.profiles.get('p1').gold, 2)
  assert.equal(h.profiles.get('p2').gold, 1.5)
  assert.equal(h.profiles.get('p1').lastDungeonAt, undefined)
})

test('launched dungeon enforces 24h per-player cooldown even when another player starts a new group, and awards Tier 3 Usvavala pack on victory', async () => {
  const initial = {}
  for (let i = 1; i <= 7; i++) initial[`p${i}`] = makeProfile(String(i), { gold: 3, tier: 3, geared: true })
  const h = harness(initial)

  assert.equal((await h.call('POST', { action: 'create', maxTier: 3, biome: 'vault' }, 'p1')).status, 200)
  for (let i = 2; i <= 6; i++) {
    assert.equal((await h.call('POST', { action: 'join' }, `p${i}`)).status, 200)
  }
  const started = await h.call('POST', { action: 'start' }, 'p1')
  assert.equal(started.status, 200)
  assert.equal(started.body.dungeon.phase, 'running')
  assert.equal(started.body.dungeon.run.maxTier, 3)

  // Fast-forward past run completion
  h.advance(started.body.dungeon.run.totalDuration + 100)
  const settled = await h.call('GET', null, 'p1')
  assert.equal(settled.body.dungeon.phase, 'finished')
  assert.equal(settled.body.cooldown.available, false)
  if (settled.body.dungeon.run.won) {
    assert.ok(h.profiles.get('p1').gold > 5)
    assert.equal(h.profiles.get('p1').heroPackInventory.usvavala, 1)
  }

  // Wait for finished banner to clear
  h.advance(30000)
  // p7 (who did NOT play) starts a new group
  assert.equal((await h.call('POST', { action: 'create', maxTier: 1 }, 'p7')).status, 200)
  // p1 (who played < 24h ago) CANNOT join p7's group!
  const blocked = await h.call('POST', { action: 'join' }, 'p1')
  assert.equal(blocked.status, 409)
  assert.match(blocked.body.error, /kerran päivässä/)

  // After 24h + 1ms, p1 can play again!
  h.advance(DUNGEON_COOLDOWN_MS + 1)
  // Note: p7's expired unfilled group refunded automatically; now p1 can create a fresh one!
  const fresh = await h.call('POST', { action: 'create', maxTier: 1 }, 'p1')
  assert.equal(fresh.status, 200)
  assert.equal(h.profiles.get('p7').gold, 3) // p7's 1 coin was refunded on unfilled timeout!
})

test('unfilled group refunds everyone after 5-minute recruitment timeout', async () => {
  const h = harness({ p1: makeProfile('1', { gold: 2 }), p2: makeProfile('2', { gold: 2 }) })
  await h.call('POST', { action: 'create', maxTier: 1 }, 'p1')
  await h.call('POST', { action: 'join' }, 'p2')
  h.advance(DUNGEON_RECRUIT_MS + 1000)
  const check = await h.call('GET', null, 'p1')
  assert.equal(check.body.dungeon, null)
  assert.equal(h.profiles.get('p1').gold, 2)
  assert.equal(h.profiles.get('p2').gold, 2)
})

test('Tier 1-3 difficulty calibration: Common fails Tier 2, 3x Epic clears Tier 1, Rare fails Tier 3, 6x Epic clears Tier 3', () => {
  const mk = (n, tier) => Array.from({ length: n }, (_, i) => {
    const p = makeProfile(String(i), { tier, geared: true })
    return dungeonMemberFromDraft(p.heroes[0].draft, `P${i}`, i)
  })
  const wins = (roster, maxTier) => {
    let w = 0
    for (let seed = 1; seed <= 15; seed++) if (simulateTieredRun({ seed, route: 1, biome: 'vault', maxTier, roster }).won) w++
    return w
  }
  assert.equal(wins(mk(6, 0), 2), 0, 'Common party must not clear Tier 2')
  assert.ok(wins(mk(3, 3), 1) >= 12, '3x Epic party should be able to clear Tier 1')
  assert.ok(wins(mk(6, 2), 2) >= 12, '6x Rare party should clear Tier 2')
  assert.equal(wins(mk(6, 2), 3), 0, 'Rare party must not clear Tier 3')
  assert.ok(wins(mk(6, 3), 3) >= 10, '6x Epic party should be able to clear Tier 3')
})

test('dungeon cannot be created during an active boss raid or within 5 minutes after raid ends', async () => {
  const h = harness({ p1: makeProfile('1', { gold: 3 }) })
  // Simulate active boss raid
  h.getTable().round = { phase: 'PLAY_CARD' }
  const duringRaid = await h.call('POST', { action: 'create', maxTier: 1 }, 'p1')
  assert.equal(duringRaid.status, 409)
  assert.match(duringRaid.body.error, /Bossiraidi/)

  // Simulate raid just ended 2 minutes ago
  h.getTable().round = { phase: 'IDLE' }
  h.getTable().lastRaidEndedAt = 1_700_000_000_000
  h.advance(2 * 60_000)
  const tooSoon = await h.call('POST', { action: 'create', maxTier: 1 }, 'p1')
  assert.equal(tooSoon.status, 409)
  assert.match(tooSoon.body.error, /Bossiraidi päättyi juuri/)

  // 3 more minutes (= 5 min after raid end) -> allowed!
  h.advance(3 * 60_000)
  const ok = await h.call('POST', { action: 'create', maxTier: 1 }, 'p1')
  assert.equal(ok.status, 200)
})

test('reconcileDungeon works without explicit pick (auto-launch + settle) and pays 1.75 gold per player on Tier 1 win', async () => {
  const profiles = new Map()
  for (let i = 1; i <= 6; i++) profiles.set(`p${i}`, makeProfile(String(i), { gold: 3, tier: 3, geared: true }))
  let table = { dungeon: null }
  let now = 1_700_000_000_000
  const getProfile = async key => profiles.get(key)
  const setProfile = async (key, value) => { profiles.set(key, value) }

  // Fill 6-player Tier 1 party
  await handleDungeonRequest({
    method: 'POST', input: { action: 'create', maxTier: 1, biome: 'vault', route: 0 }, actorProfile: 'p1', requestingProfile: 'p1',
    now, state: table, saveState: async next => { table = next; return next }, getProfile, setProfile, isBanned: async () => false,
  })
  for (let i = 2; i <= 6; i++) {
    await handleDungeonRequest({
      method: 'POST', input: { action: 'join' }, actorProfile: `p${i}`, requestingProfile: `p${i}`,
      now, state: table, saveState: async next => { table = next; return next }, getProfile, setProfile, isBanned: async () => false,
    })
  }
  for (let i = 1; i <= 6; i++) assert.equal(profiles.get(`p${i}`).gold, 2)

  // Recruitment expires with full 6-player party: reconcileDungeon without `pick` must auto-launch cleanly
  now += DUNGEON_RECRUIT_MS + 100
  const launched = await reconcileDungeon(table.dungeon, now, { getProfile, setProfile })
  assert.equal(launched.changed, true)
  assert.equal(launched.dungeon.phase, 'running')
  assert.equal(launched.dungeon.run.won, true)

  // Run finishes: reconcileDungeon without `pick` must settle cleanly without throwing TypeError
  now = launched.dungeon.endsAt + 100
  const settled = await reconcileDungeon(launched.dungeon, now, { getProfile, setProfile })
  assert.equal(settled.changed, true)
  assert.equal(settled.dungeon.phase, 'finished')
  assert.equal(settled.dungeon.endsAt, now + DUNGEON_RESULT_MS)
  assert.equal(DUNGEON_RESULT_MS, 10_000)
  // Every single participant gets the full 1.75 gold Tier 1 reward per person (2.00 + 1.75 = 3.75)
  assert.equal(settled.dungeon.rewards.length, 6)
  for (let i = 1; i <= 6; i++) {
    assert.equal(profiles.get(`p${i}`).gold, 3.75)
    assert.equal(settled.dungeon.rewards[i - 1].coinsCents, 175)
  }

  // Finished banner clears right after DUNGEON_RESULT_MS
  const cleared = await reconcileDungeon(settled.dungeon, now + DUNGEON_RESULT_MS, { getProfile, setProfile })
  assert.equal(cleared.changed, true)
  assert.equal(cleared.dungeon, null)
})

test('workshop engine reconcile settles finished winning dungeon without breaking profile or snapshot fetches', async (t) => {
  const fixedNow = Date.UTC(2026, 11, 20, 12, 30, 0)
  t.mock.method(Date, 'now', () => fixedNow)
  const p1 = '11111111-1111-5111-8111-111111111111'
  const p2 = '22222222-2222-5222-8222-222222222222'
  const p3 = '33333333-3333-5333-8333-333333333333'
  const profiles = new Map([
    [p1, makeProfile('1', { gold: 4, tier: 3, geared: true })],
    [p2, makeProfile('2', { gold: 4, tier: 3, geared: true })],
    [p3, makeProfile('3', { gold: 4, tier: 3, geared: true })],
  ])
  let savedTable = null
  const engine = createWorkshopEngine({
    storage: {
      getTable: async () => savedTable,
      setTable: async next => { savedTable = next },
      getProfile: async key => profiles.get(key) ?? null,
      setProfile: async (key, value) => { profiles.set(key, value) },
    },
  })

  // Create, join, and start a Tier 1 dungeon with 3x Epic (guaranteed Tier 1 win)
  const created = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('dungeon=1'),
    input: { action: 'create', maxTier: 1, biome: 'vault', route: 0, profile: p1 }, actorProfile: p1,
  })
  assert.equal(created.status, 200)
  for (const pid of [p2, p3]) {
    const joined = await engine.handleRequest({
      method: 'POST', query: new URLSearchParams('dungeon=1'),
      input: { action: 'join', profile: pid }, actorProfile: pid,
    })
    assert.equal(joined.status, 200)
  }
  const started = await engine.handleRequest({
    method: 'POST', query: new URLSearchParams('dungeon=1'),
    input: { action: 'start', profile: p1 }, actorProfile: p1,
  })
  assert.equal(started.status, 200)
  assert.equal(started.body.dungeon.run.won, true)

  // Reconcile past dungeon end (the exact path that crashed on HP705)
  const afterEnd = started.body.dungeon.endsAt + 1000
  const state = await engine.reconcile(afterEnd)
  assert.equal(state.dungeon.phase, 'finished')
  for (const pid of [p1, p2, p3]) {
    assert.equal(profiles.get(pid).gold, 4.75) // 4 - 1 entry + 1.75 per person
  }

  // Snapshot and profile requests must succeed cleanly
  const snap = await engine.handleRequest({ method: 'GET', query: new URLSearchParams('snapshot=1') })
  assert.equal(snap.status, 200)
  const prof = await engine.handleRequest({ method: 'GET', query: new URLSearchParams(`profile=${p1}`), actorProfile: p1 })
  assert.equal(prof.status, 200)
  assert.equal(prof.body.gold, 4.75)
})
