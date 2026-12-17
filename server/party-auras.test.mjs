import { test } from 'node:test'
import assert from 'node:assert/strict'
import { equipment, freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { addPartyLoot, partyAuras } from '../src/cards/partyAuras.mjs'
import { bosses, resolveBattle, rollChestDrops } from './workshop-core.mjs'

const bossId = bosses['iki-turso'] ? 'iki-turso' : 'warden'

function lineup(...clothing) {
  return clothing.map((item, index) => ({
    id: 'seat-' + index, profile: 'profile-' + index, startHp: 400, maxHp: 400, startUlt: 0,
    condition: freshCondition,
    draft: { ...starterDraft, player: 'Ally ' + index, hero: starterHero, parts: { ...starterDraft.parts, clothing: item } },
  }))
}

test('round snapshot activates each equipped aura once, ignoring inventory, unrecognised gear and empty seats', () => {
  assert.deepEqual(partyAuras(lineup(null, 'unknown', 'eclipse-regalia')), { shield: 0, lootQuantity: 0 })
  assert.deepEqual(partyAuras(lineup('dawnweave', 'dawnweave', 'yobrokadi', 'yobrokadi')), { shield: 2, lootQuantity: 10 })
  assert.deepEqual(partyAuras([]), { shield: 0, lootQuantity: 0 })
})

test('10% bonus copies the recipient and kind without rerolling or changing ordinary drops', t => {
  const slots = lineup('yobrokadi', null)
  const sim = slots.map(slot => ({ slot, stats: {}, hero: starterHero }))
  const drops = ['hero', 'equipment'].map((kind, i) => ({
    kind, id: 'base-' + i, profile: slots[i].profile, slotId: slots[i].id, launchAtMs: 750 + i * 480, landAtMs: 1600 + i * 480,
  }))
  const values = [.1, .099999]
  const enhanced = addPartyLoot(drops, 10, () => values.shift())
  assert.deepEqual(enhanced.map(d => [d.kind, d.profile]), [['hero', 'profile-0'], ['equipment', 'profile-1'], ['equipment', 'profile-1']])
  assert.equal(new Set(enhanced.map(d => d.id)).size, 3)
  assert.ok(enhanced[2].partyLootBonus && enhanced[2].launchAtMs > enhanced[1].launchAtMs)
  assert.deepEqual(addPartyLoot(drops, 0), drops)
  // Guaranteed equipment only, non-wearer wins, then increase that non-wearer's quantity.
  const draws = [.5, .99, .99999, .99999, .02]
  t.mock.method(Math, 'random', () => draws.shift() ?? .99999)
  const resolved = rollChestDrops({ bossId, slots }, sim)
  assert.equal(resolved.length, 2)
  assert.ok(resolved.every(drop => drop.kind === 'equipment' && drop.profile === 'profile-1'))
})

test('finalized victory gives all players a share of increased gold and reports every extra pack', t => {
  t.mock.method(Math, 'random', () => .05)
  const slots = lineup(null, 'yobrokadi', 'yobrokadi')
  const victory = resolveBattle({ bossId, bossName: bossId, bossMaxHp: 1, slots }, () => 1)
  assert.equal(victory.winner, 'party')
  assert.equal(victory.combatReport.reduce((sum, r) => sum + Math.round(100 * r.goldWon), 0), 110)
  assert.ok(victory.combatReport.every(r => r.goldWon > 0))
  assert.ok(victory.chestDrops.some(d => d.partyLootBonus))
  const defeated = resolveBattle({ bossId, bossName: bossId, bossMaxHp: 1e6, slots: slots.map(s => ({ ...s, startHp: 1 })) }, () => 1)
  assert.equal(defeated.winner, 'boss')
  assert.deepEqual(defeated.chestDrops, [])
  assert.ok(defeated.combatReport.every(report => report.goldWon === 0))
  for (const seat of slots) {
    const allocated = victory.outcomes[seat.id]
    assert.equal(allocated.equipPacksWon + allocated.heroPacksWon, victory.chestDrops.filter(d => d.slotId === seat.id).length)
  }
})

test('legendary passive changes actual incoming damage on an unarmored teammate', t => {
  t.mock.method(Math, 'random', () => .72)
  const slots = lineup(null, null, 'dawnweave')
  const fight = () => resolveBattle({ bossId, bossName: bossId, bossMaxHp: 10000, slots }, () => 1)
  const ordinaryDamage = result => result.timeline.flatMap(event => event.hits ?? [event])
    .filter(hit => hit.targetId && hit.targetId !== 'seat-2' && hit.damage > 0).map(hit => hit.damage)
  const withAura = ordinaryDamage(fight())
  // Match all other stats, the wearer and the encounter exactly.
  const armor = equipment.clothing.find(item => item.id === 'dawnweave')
  assert.ok(armor)
  const shield = armor.partyShield
  try {
    armor.partyShield = 0
    const without = ordinaryDamage(fight())
    assert.ok(withAura.some((damage, i) => damage < without[i]), 'some boss damage to an ally is reduced')
  } finally { armor.partyShield = shield }
})

test('rain and the raid loot aura compose without rounding away either reward', t => {
  t.mock.method(Math, 'random', () => .05)
  const duoSlots = lineup('yobrokadi', null)
  const duoBattle = resolveBattle({ bossId, bossName: bossId, weather: 'rain', bossMaxHp: 1, slots: duoSlots }, () => 1)
  // Solo/duo (1-2 players) raids receive 50% reduced gold loot (round(143 * 0.5) = 72).
  assert.equal(duoBattle.combatReport.reduce((sum, r) => sum + Math.round(100 * r.goldWon), 0), 72)
  const trioSlots = lineup('yobrokadi', null, null)
  const battle = resolveBattle({ bossId, bossName: bossId, weather: 'rain', bossMaxHp: 1, slots: trioSlots }, () => 1)
  assert.equal(battle.combatReport.reduce((sum, r) => sum + Math.round(100 * r.goldWon), 0), 143)
  const copy = battle.chestDrops.find(drop => drop.weatherBonus && drop.partyLootBonus)
  assert.ok(copy)
  assert.equal(battle.chestDrops.filter(drop => drop.profile === copy.profile && drop.kind === copy.kind).length % 4, 0)
})
