import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { createViewerChests, FOUND_ALERT_MS, MAX_PERSONAL_CHESTS } from './viewer-chests.mjs'
import { twitchIdToUuid } from '../worker/workshop-api.ts'

function setup(t, pickFn, { roster, isDropActive } = {}) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const dir = new URL('../migrations/', import.meta.url)
  for (const name of readdirSync(dir).sort()) db.exec(readFileSync(new URL(name, dir), 'utf8'))
  const sent = []
  let now = 10_000_000
  let live = true
  const chat = {
    isLive: async () => live,
    roster: async () => roster ?? [{ id: '101', name: 'Aava', provider: 'twitch' }],
    send: async text => { sent.push(text) },
  }
  const vc = createViewerChests({
    db,
    chat,
    profileId: twitchIdToUuid,
    clock: () => now,
    pick: pickFn ?? (() => 0),
    isDropActive,
  })
  const advance = ms => { now += ms }
  const profile = async id => JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(await twitchIdToUuid(id))?.data ?? '{}')
  return { db, vc, sent, advance, profile, setLive: v => { live = v }, now: () => now }
}

test('random chest caps at 3/3, emits 10s found alert, and !chests / !open opens all at once', async t => {
  // pick: 0 for eligible[0], then roll=30 (equipment), roll=5 (usvavala)
  const picks = [0, 0, 0, 30, 5]
  const f = setup(t, n => (picks.length ? picks.shift() % n : 0))

  // Initially 0/3
  await f.vc.handleMessage({ id: '101', name: 'Aava', text: '!chests', provider: 'twitch' })
  assert.match(f.sent.at(-1), /0\/3 avaamatonta arkkua/)

  // Award 1st, 2nd, 3rd chests (cap at 3)
  const r1 = await f.vc.triggerRandomChest()
  assert.equal(r1.ok, true)
  assert.equal(r1.chests, 1)
  assert.equal(r1.alert.kind, 'found')
  assert.equal(r1.alert.endsAt - r1.alert.changedAt, FOUND_ALERT_MS)
  assert.match(f.sent.at(-1), /LÖYSI ARKUN! \(1\/3\)/)

  f.advance(11000)
  const r2 = await f.vc.triggerRandomChest()
  assert.equal(r2.chests, 2)
  f.advance(11000)
  const r3 = await f.vc.triggerRandomChest()
  assert.equal(r3.chests, MAX_PERSONAL_CHESTS)

  // 4th attempt: Aava is full (3/3), no eligible viewers left
  f.advance(11000)
  const r4 = await f.vc.triggerRandomChest()
  assert.equal(r4.ok, false)

  // !chests reports 3/3
  f.advance(4000)
  await f.vc.handleMessage({ id: '101', name: 'Aava', text: '!chests', provider: 'twitch' })
  assert.match(f.sent.at(-1), /3\/3 avaamatonta arkkua/)

  // !open opens all 3 chests at once and queues sequential OBS alert
  f.advance(4000)
  await f.vc.handleMessage({ id: '101', name: 'Aava', text: '!OPEN', provider: 'twitch' })
  const prof = await f.profile('101')
  assert.equal(prof.personalChests, 0)
  assert.equal((prof.packs ?? 0) + (prof.heroPackInventory?.usvavala ?? 0) + (prof.heroPackInventory?.weapons ?? 0) > 0, true)
  const alert = f.vc.publicAlert()
  assert.equal(alert.kind, 'opened')
  assert.equal(alert.count, 3)
  assert.equal(alert.items.length, 3)
  assert.match(f.sent.at(-1), /avasi 3 arkkua/)
})

test('!gold, !kortit, !boss, !pirstale commands and periodic promo message work', async t => {
  const f = setup(t)
  const key = await twitchIdToUuid('202')
  f.db.prepare('INSERT INTO profiles VALUES (?, ?, ?)').run(key, JSON.stringify({ gold: 4.5, packs: 2, personalChests: 1 }), f.now())

  await f.vc.handleMessage({ id: '202', name: 'Kajo', text: '!gold', provider: 'twitch' })
  assert.match(f.sent.at(-1), /4,50 kolikkoa/)

  f.advance(4000)
  await f.vc.handleMessage({ id: '202', name: 'Kajo', text: '!kortit', provider: 'twitch' })
  assert.match(f.sent.at(-1), /2 korttipakkaa.*1\/3 arkkua/)

  f.advance(4000)
  await f.vc.handleMessage({ id: '202', name: 'Kajo', text: '!pirstale', provider: 'twitch' })
  assert.match(f.sent.at(-1), /https:\/\/omaquu\.github\.io\/pirstale\//)

  // Periodic promo fires after default 150 minutes while live
  await f.vc.tick()
  f.advance(151 * 60 * 1000)
  await f.vc.tick()
  assert.ok(f.sent.some(m => m.includes('https://omaquu.github.io/pirstale/') && m.includes('!open')))
})

test('!daily, !top, !shop, !repair, and !duel / !accept work atomically', async t => {
  // Duel rolls: challenger gets 80 (+1=81), target gets 20 (+1=21) -> challenger wins
  const picks = [80, 20]
  const f = setup(t, n => (picks.length ? picks.shift() % n : 0))
  const k1 = await twitchIdToUuid('301')
  const k2 = await twitchIdToUuid('302')
  const hero = { id: 'usva-kaiku', name: 'Kaiku', tier: 1, affinity: 'Taikuri', packId: 'usvavala' }
  f.db.prepare('INSERT INTO profiles VALUES (?, ?, ?)').run(k1, JSON.stringify({
    player: 'Aava', gold: 5, active: hero.id,
    heroes: [{ hero, draft: { player: 'Aava', hero, weapon: null, background: 'forest', parts: {} }, condition: { spent: 3, wounds: 1, fallen: false, generation: 1, ult: 0 } }],
  }), f.now())
  f.db.prepare('INSERT INTO profiles VALUES (?, ?, ?)').run(k2, JSON.stringify({ player: 'Kajo', gold: 3 }), f.now())

  // !daily grants +0.25 once per 24h
  await f.vc.handleMessage({ id: '302', name: 'Kajo', text: '!daily', provider: 'twitch' })
  assert.match(f.sent.at(-1), /\+0,25 kolikkoa/)
  assert.equal((await f.profile('302')).gold, 3.25)
  f.advance(4000)
  await f.vc.handleMessage({ id: '302', name: 'Kajo', text: '!daily', provider: 'twitch' })
  assert.match(f.sent.at(-1), /jo lunastanut/)

  // !top lists richest players
  f.advance(4000)
  await f.vc.handleMessage({ id: '301', name: 'Aava', text: '!top', provider: 'twitch' })
  assert.match(f.sent.at(-1), /1\. Aava.*2\. Kajo/)

  // !shop shows packs
  f.advance(4000)
  await f.vc.handleMessage({ id: '301', name: 'Aava', text: '!shop', provider: 'twitch' })
  assert.match(f.sent.at(-1), /Päivän kauppa/)

  // !repair repairs spent=3 for 0.30 gold
  f.advance(4000)
  await f.vc.handleMessage({ id: '301', name: 'Aava', text: '!repair', provider: 'twitch' })
  assert.match(f.sent.at(-1), /korjasi kortin Kaiku/)
  const repaired = await f.profile('301')
  assert.equal(repaired.gold, 4.7)
  assert.equal(repaired.heroes[0].condition.spent, 0)

  // !duel + !accept transfers 1.00 gold atomically
  f.advance(4000)
  await f.vc.handleMessage({ id: '301', name: 'Aava', text: '!duel @Kajo 1', provider: 'twitch' })
  assert.match(f.sent.at(-1), /haastoi @Kajo kaksintaisteluun/)
  f.advance(4000)
  await f.vc.handleMessage({ id: '302', name: 'Kajo', text: '!accept', provider: 'twitch' })
  assert.match(f.sent.at(-1), /@Aava.*voitti @Kajo/)
  assert.equal((await f.profile('301')).gold, 5.7)
  assert.equal((await f.profile('302')).gold, 2.25)
})

test('random chest skips players already at 3/3 and rolls over to next random viewer, holding OBS alert during active !claim drop', async t => {
  let dropActive = true
  const f = setup(t, () => 0, {
    roster: [
      { id: '401', name: 'Taysi', provider: 'twitch' },
      { id: '402', name: 'Seuraava', provider: 'twitch' },
    ],
    isDropActive: () => dropActive,
  })
  const fullKey = await twitchIdToUuid('401')
  f.db.prepare('INSERT INTO profiles VALUES (?, ?, ?)').run(fullKey, JSON.stringify({ player: 'Taysi', personalChests: 3 }), f.now())

  const res = await f.vc.triggerRandomChest()
  assert.equal(res.ok, true)
  assert.equal(res.winner, 'Seuraava')
  assert.equal((await f.profile('401')).personalChests, 3)
  assert.equal((await f.profile('402')).personalChests, 1)

  // Held while !claim drop is active so OBS never misses its 10s window
  assert.equal(f.vc.publicAlert(), null)
  f.advance(20_000)
  dropActive = false
  const shown = f.vc.publicAlert()
  assert.equal(shown?.kind, 'found')
  assert.equal(shown?.name, 'Seuraava')
  assert.equal(shown?.endsAt - shown?.changedAt, FOUND_ALERT_MS)
})

test('!boss disguises Mimic as Onnenpotti during PLAY_CARD and before mimic_reveal', async t => {
  const f = setup(t)
  const writeTable = (round) => {
    f.db.prepare('INSERT OR REPLACE INTO table_state (id, data, updated_at) VALUES (?, ?, ?)').run(
      'main',
      JSON.stringify({ bossId: 'mimic', round }),
      f.now(),
    )
  }

  // During PLAY_CARD, Mimic must appear as Onnenpotti
  writeTable({ bossId: 'mimic', bossName: 'Mimic', phase: 'PLAY_CARD', startedAt: f.now(), phaseEndsAt: f.now() + 60_000, timeline: [] })
  await f.vc.handleMessage({ id: '101', name: 'Aava', text: '!boss', provider: 'twitch' })
  assert.match(f.sent.at(-1), /Onnenpotti/i)
  assert.doesNotMatch(f.sent.at(-1), /Mimic/i)

  // During REVEAL_AND_BATTLE before mimic_reveal fires, still disguised as Onnenpotti
  f.advance(4000)
  const battleStart = f.now()
  writeTable({
    bossId: 'mimic',
    bossName: 'Mimic',
    phase: 'REVEAL_AND_BATTLE',
    startedAt: battleStart,
    phaseEndsAt: battleStart + 60_000,
    timeline: [{ kind: 'mimic_reveal', atMs: 12_000 }],
  })
  await f.vc.handleMessage({ id: '101', name: 'Aava', text: '!boss', provider: 'twitch' })
  assert.match(f.sent.at(-1), /Onnenpotti/i)
  assert.doesNotMatch(f.sent.at(-1), /Mimic/i)

  // Once mimic_reveal timestamp is reached, !boss reveals Mimic
  f.advance(13_000)
  await f.vc.handleMessage({ id: '101', name: 'Aava', text: '!boss', provider: 'twitch' })
  assert.match(f.sent.at(-1), /Mimic/i)
})
