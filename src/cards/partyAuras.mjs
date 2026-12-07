import { equipment } from './equipment.mjs'

// A raid uses the equipped cards from its locked lineup. One copy activates
// the aura for every participant; more copies do not increase its strength.
export function partyAuras(slots) {
  let shield = 0
  let lootQuantity = 0
  for (const slot of slots) {
    const clothing = equipment.clothing.find(item => item.id === slot.draft?.parts?.clothing)
    shield = Math.max(shield, clothing?.partyShield ?? 0)
    lootQuantity = Math.max(lootQuantity, clothing?.partyLootQuantity ?? 0)
  }
  return { shield, lootQuantity }
}

export function addPartyLoot(drops, percent, random = Math.random) {
  if (!percent) return drops
  const result = []
  for (const drop of drops) {
    result.push(drop)
    if (random() < percent / 100) {
      result.push({ ...drop, id: crypto.randomUUID(), partyLootBonus: true })
    }
  }
  if (result.length === drops.length) return drops
  return result.map((drop, index) => {
    const launchAtMs = 750 + index * 480
    return { ...drop, launchAtMs, landAtMs: launchAtMs + (drop.landAtMs - drop.launchAtMs) }
  })
}
