import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { createRaidEngine, workshopRequest } from '../worker/workshop-api.ts'
import {
  canEquipSlot,
  cardStats,
  maxGearSlotsForTier,
  rollDynamicUpgradeChance,
  starterDraft,
  upgradeChanceRange,
  upgradeDurationMs,
  upgradeSlotCostCoins,
  upgradeSuccessChance,
} from '../src/cards/equipment.mjs'
import { appendCardTransfer, createCardProvenance, rollUpgradeStatGain } from '../src/cards/heroes.mjs'
import { readGameRules, updateGameRules } from '../src/cards/gameRules.mjs'

const SECRET = 'test-upgrade-secret-123456'
const b64u = (bytes) => Buffer.from(bytes).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')

function makeEnv() {
  const raw = new DatabaseSync(':memory:')
  const migrations = new URL('../migrations/', import.meta.url)
  for (const migration of readdirSync(migrations).sort()) {
    raw.exec(readFileSync(new URL(migration, migrations), 'utf8'))
  }
  const DB = createSqliteD1(raw)
  const env = { DB, PLAYER_SESSION_SECRET: SECRET }
  const engine = createRaidEngine(env)
  return { raw, env, engine }
}

async function authHeader(profileId, name) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const data64 = b64u(enc.encode(JSON.stringify({ profileId, name, provider: 'twitch', exp: Date.now() + 60000 })))
  const sig = b64u(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data64))))
  return { Authorization: `Player ${data64}.${sig}`, 'Content-Type': 'application/json' }
}

test('upgrade chances scale down by tier & step, costs are 1/2/3/4 gold, durations grow 1h->24h, and slots/stats unlock without changing rarity', () => {
  assert.equal(upgradeSlotCostCoins(1), 1)
  assert.equal(upgradeSlotCostCoins(2), 2)
  assert.equal(upgradeSlotCostCoins(3), 3)
  assert.equal(upgradeSlotCostCoins(4), 4)
  assert.equal(upgradeDurationMs(1), 1 * 3600 * 1000)
  assert.equal(upgradeDurationMs(2), 4 * 3600 * 1000)
  assert.equal(upgradeDurationMs(3), 12 * 3600 * 1000)
  assert.equal(upgradeDurationMs(4), 24 * 3600 * 1000)

  // Common is harder than Uncommon, and gets much harder per slot
  assert.ok(upgradeSuccessChance(0, 1) < upgradeSuccessChance(1, 1))
  assert.ok(upgradeSuccessChance(0, 1) > upgradeSuccessChance(0, 2))
  assert.ok(upgradeSuccessChance(0, 2) > upgradeSuccessChance(0, 3))
  assert.ok(upgradeSuccessChance(0, 3) > upgradeSuccessChance(0, 4))

  const baseHero = { id: 'c1', name: 'Kajo', tier: 0, affinity: 'Taikuri', skill: '', upgradeLevel: 0 }
  const up1Hero = { ...baseHero, upgradeLevel: 1 }
  const up4Hero = { ...baseHero, upgradeLevel: 4 }

  assert.equal(maxGearSlotsForTier(baseHero), 1)
  assert.equal(canEquipSlot('glasses', baseHero), false)
  assert.equal(maxGearSlotsForTier(up1Hero), 2)
  assert.equal(canEquipSlot('glasses', up1Hero), true)
  assert.equal(canEquipSlot('wings', up4Hero), true)
  assert.equal(up4Hero.tier, 0) // Rarity stays Common!

  const baseStats = cardStats({ ...starterDraft, hero: baseHero })
  const up1Stats = cardStats({ ...starterDraft, hero: up1Hero })
  assert.ok(up1Stats.attack > baseStats.attack)
  assert.ok(up1Stats.vitality > baseStats.vitality)
  assert.ok(up1Stats.shield > baseStats.shield)

  // Dynamic chance range varies ±5% on 50% and ±2% on 6%
  assert.deepEqual(upgradeChanceRange(0, 1), { base: 50, spread: 5, min: 45, max: 55 })
  assert.deepEqual(upgradeChanceRange(0, 4), { base: 6, spread: 2, min: 4, max: 8 })
  const lowRoll = rollDynamicUpgradeChance(0, 1, () => 0.0)
  const highRoll = rollDynamicUpgradeChance(0, 1, () => 0.999)
  assert.equal(lowRoll.effective, 45)
  assert.equal(highRoll.effective, 55)

  // Dynamic stat rolls vary (e.g. can hit 0 shield/crit on low roll, much bigger ceiling on Rare/Epic!)
  const commonLow = rollUpgradeStatGain({ id: 'v', name: 'Vaski', tier: 0, affinity: 'Taikuri', skill: '' }, () => 0.0)
  const epicHigh = rollUpgradeStatGain({ id: 'k', name: 'Kaiku', tier: 3, affinity: 'Taikuri', skill: '' }, () => 0.999)
  assert.equal(commonLow.shield, 0)
  assert.ok(commonLow.vitality >= 2)
  assert.ok(epicHigh.vitality >= 25 && epicHigh.attack >= 10)

  // Maxed Common (+4) < Rare (+2) < Epic (+1) < Legendary (native) < Unique (native)!
  const vaskiMax = cardStats({ ...starterDraft, hero: { id: 'v', name: 'Vaski', tier: 0, affinity: 'Taikuri', skill: '', prefix: 0, suffix: -1, upgradeLevel: 4 } })
  const sointuMax = cardStats({ ...starterDraft, hero: { id: 's', name: 'Sointu', tier: 2, affinity: 'Taikuri', skill: '', prefix: 0, suffix: 1, upgradeLevel: 2 } })
  const kaikuMax = cardStats({ ...starterDraft, hero: { id: 'k', name: 'Kaiku', tier: 3, affinity: 'Taikuri', skill: '', prefix: 0, suffix: 1, upgradeLevel: 1 } })
  const otavaLeg = cardStats({ ...starterDraft, hero: { id: 'o', name: 'Otava', tier: 4, affinity: 'Parantaja', skill: 'aura', prefix: 0, suffix: 1 } })
  const hallaUnq = cardStats({ ...starterDraft, hero: { id: 'h', name: 'Halla', tier: 5, affinity: 'Taikuri', skill: 'nova', prefix: 0, suffix: 1 } })
  assert.ok(vaskiMax.attack < sointuMax.attack && sointuMax.attack < kaikuMax.attack && kaikuMax.attack < otavaLeg.attack && otavaLeg.attack < hallaUnq.attack)
  assert.ok(vaskiMax.vitality < sointuMax.vitality && sointuMax.vitality < kaikuMax.vitality && kaikuMax.vitality < otavaLeg.vitality)
  assert.ok(vaskiMax.critical < sointuMax.critical && sointuMax.critical < kaikuMax.critical && kaikuMax.critical < otavaLeg.critical && otavaLeg.critical < hallaUnq.critical)
  assert.ok(kaikuMax.doubleAttack < otavaLeg.doubleAttack && otavaLeg.doubleAttack < hallaUnq.doubleAttack)
})

test('upgrade_hero enforces same hero & rarity, consumes sacrifice + gold, and unlocks slot on success', async () => {
  const { raw, env, engine } = makeEnv()
  const profileId = '44444444-4444-5444-8444-444444444444'
  const headers = await authHeader(profileId, 'omaquu')

  const h1 = { id: 'kajo-1', name: 'Kajo', tier: 0, affinity: 'Taikuri', skill: '', upgradeLevel: 0 }
  const h2 = { id: 'kajo-2', name: 'Kajo', tier: 0, affinity: 'Taikuri', skill: '', upgradeLevel: 0 }
  const hOther = { id: 'sara-1', name: 'Sara', tier: 0, affinity: 'Tankki', skill: '', upgradeLevel: 0 }
  const cond = { generation: 1, spent: 0, wounds: 0, ult: 0, fallen: false, repairingRounds: 0 }

  const equippedDraft = {
    ...starterDraft,
    hero: h1,
    player: 'omaquu',
    weapon: 'wand',
    parts: { ...starterDraft.parts, clothing: 'hoodie' },
  }

  raw.prepare('INSERT INTO profiles (id, data, updated_at) VALUES (?, ?, ?)').run(
    profileId,
    JSON.stringify({
      player: 'omaquu',
      gold: 10,
      active: h1.id,
      starterChestClaimed: true,
      heroes: [
        { hero: h1, draft: equippedDraft, condition: cond },
        { hero: h2, draft: { ...starterDraft, hero: h2, player: 'omaquu' }, condition: cond },
        { hero: hOther, draft: { ...starterDraft, hero: hOther, player: 'omaquu' }, condition: cond },
      ],
    }),
    Date.now(),
  )

  // Different hero name rejected (409)
  const wrong = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?upgrade_hero=1', {
      method: 'POST',
      headers,
      body: JSON.stringify({ profile: profileId, targetId: h1.id, sacrificeId: hOther.id }),
    }),
    env,
    engine,
  )
  assert.equal(wrong.status, 409)

  // Force deterministic success roll — starts timed forge, hides outcome until completesAt, then claims cleanly!
  const origRandom = Math.random
  Math.random = () => 0.01
  try {
    const startRes = await workshopRequest(
      new Request('https://pirstale.test/api/workshop/table?upgrade_hero=1', {
        method: 'POST',
        headers,
        body: JSON.stringify({ profile: profileId, targetId: h1.id, sacrificeId: h2.id }),
      }),
      env,
      engine,
    )
    assert.equal(startRes.status, 200)
    const startBody = await startRes.json()
    assert.equal(startBody.gold, 9)
    assert.equal(startBody.heroes.length, 2)
    assert.ok(startBody.pendingUpgrade)
    assert.equal(startBody.pendingUpgrade.ready, false)
    assert.equal(startBody.pendingUpgrade.succeeded, undefined) // never leaked early!
    assert.equal(startBody.pendingUpgrade.durationMs, 3600 * 1000)
    assert.ok(startBody.pendingUpgrade.sacrificeSnapshot)

    // Early claim is rejected (409)
    const earlyClaim = await workshopRequest(
      new Request('https://pirstale.test/api/workshop/table?claim_upgrade=1', {
        method: 'POST',
        headers,
        body: JSON.stringify({ profile: profileId }),
      }),
      env,
      engine,
    )
    assert.equal(earlyClaim.status, 409)

    // Fast-forward completesAt in DB to simulate timer finishing
    const rowDb = raw.prepare('SELECT data FROM profiles WHERE id = ?').get(profileId)
    const parsedDb = JSON.parse(rowDb.data)
    parsedDb.pendingUpgrade.completesAt = Date.now() - 1000
    raw.prepare('UPDATE profiles SET data = ? WHERE id = ?').run(JSON.stringify(parsedDb), profileId)

    // Claim finished upgrade -> applies +1 & preserves previously attached weapon & gear!
    const claimRes = await workshopRequest(
      new Request('https://pirstale.test/api/workshop/table?claim_upgrade=1', {
        method: 'POST',
        headers,
        body: JSON.stringify({ profile: profileId }),
      }),
      env,
      engine,
    )
    assert.equal(claimRes.status, 200)
    const body = await claimRes.json()
    assert.equal(body.pendingUpgrade, null)
    assert.equal(body.upgradeResult.succeeded, true)
    assert.equal(body.upgradeResult.newLevel, 1)
    assert.equal(body.upgradeResult.cost, 1)
    assert.equal(body.upgradeResult.unlockedSlot, 'glasses')
    const upgraded = body.heroes.find((r) => r.hero.id === h1.id)
    assert.equal(upgraded.hero.tier, 0)
    assert.equal(upgraded.hero.upgradeLevel, 1)
    assert.ok(upgraded.hero.upgradeStats && upgraded.hero.upgradeStats.vitality >= 2)
    // Previously attached weapon & gear MUST be preserved!
    assert.equal(upgraded.draft.weapon, 'wand')
    assert.equal(upgraded.draft.parts.clothing, 'hoodie')
  } finally {
    Math.random = origRandom
  }
})

test('admin crafting rules override chances, spread, costs, and forge duration, and ?admin=1 includes activeHero', async () => {
  const updated = updateGameRules(readGameRules(), {
    crafting: {
      chances: { common: [70, 45, 25, 12], uncommon: [75, 50, 30], rare: [60, 35], epic: [40] },
      chanceMultiplier: 1.25,
      maxSpreadPercent: 8,
      stepCosts: [0.5, 1.5, 2.5, 5],
      stepDurationHours: [0, 2, 6, 12],
    },
  })
  assert.equal(updated.crafting.chanceMultiplier, 1.25)
  assert.equal(upgradeSlotCostCoins(1, updated.crafting), 0.5)
  assert.equal(upgradeDurationMs(1, updated.crafting), 0)
  const range = upgradeChanceRange(0, 1, updated.crafting)
  assert.equal(range.base, 88)
  assert.equal(range.min, 80)
  assert.equal(range.max, 95)

  const { raw, env, engine } = makeEnv()
  env.PIRSTALE_ADMIN_TOKEN = 'test-admin-token'
  const profileId = '55555555-5555-5555-8555-555555555555'
  const h1 = { id: 'kajo-main', name: 'Kajo', tier: 2, affinity: 'Taikuri', skill: '', upgradeLevel: 1 }
  const cond = { generation: 1, spent: 0, wounds: 0, ult: 0, fallen: false, repairingRounds: 0 }
  raw.prepare('INSERT INTO profiles (id, data, updated_at) VALUES (?, ?, ?)').run(
    profileId,
    JSON.stringify({
      player: 'TestPelaaja',
      gold: 42,
      active: h1.id,
      gearStock: { wand: 2 },
      heroes: [{ hero: h1, draft: { ...starterDraft, hero: h1, player: 'TestPelaaja' }, condition: cond }],
    }),
    Date.now(),
  )
  const adminRes = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?admin=1', {
      headers: { 'X-Pirstale-Admin': 'test-admin-token' },
    }),
    env,
    engine,
  )
  assert.equal(adminRes.status, 200)
  const adminJson = await adminRes.json()
  const row = adminJson.profiles.find((p) => p.id === profileId)
  assert.ok(row)
  assert.equal(row.activeHero?.hero?.name, 'Kajo')
  assert.equal(row.gearTotal, 2)
})

test('card provenance preserves original finder and tracks buy-now, auction, and merchant ownership transfers', () => {
  const t0 = 1700000000000
  const base = {
    id: 'prov-1',
    name: 'Kaiku',
    tier: 3,
    prefix: 0,
    suffix: 0,
    skill: '',
    affinity: 'Taikuri',
    provenance: createCardProvenance('Omaquu', t0, 'Usvavala'),
  }
  assert.equal(base.provenance.foundBy, 'Omaquu')
  assert.equal(base.provenance.currentOwner, 'Omaquu')
  assert.equal(base.provenance.transfers, 0)

  const sold = appendCardTransfer(base, {
    toOwner: 'Kalle',
    fromOwner: 'Omaquu',
    event: 'buy_now',
    at: t0 + 3600_000,
    priceCents: 450,
  })
  assert.equal(sold.provenance.foundBy, 'Omaquu')
  assert.equal(sold.provenance.foundAt, t0)
  assert.equal(sold.provenance.currentOwner, 'Kalle')
  assert.equal(sold.provenance.transfers, 1)

  const auctioned = appendCardTransfer(sold, {
    toOwner: 'Matti',
    fromOwner: 'Kalle',
    event: 'auction',
    at: t0 + 7200_000,
    priceCents: 800,
  })
  assert.equal(auctioned.provenance.foundBy, 'Omaquu')
  assert.equal(auctioned.provenance.currentOwner, 'Matti')
  assert.equal(auctioned.provenance.transfers, 2)
  assert.equal(auctioned.provenance.history.length, 3)
  assert.equal(auctioned.provenance.history[0].event, 'found')
  assert.equal(auctioned.provenance.history[2].event, 'auction')
  assert.equal(auctioned.provenance.history[2].priceCents, 800)
})
