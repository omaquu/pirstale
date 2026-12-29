import {allConsumables,heroUpgradeLevel} from './equipment.mjs'

// Only loose workshop cards. Gear stock excludes equipped and auctioned copies.
// A physical Hero id must remain visible to the campaign lock check as sacrificeId.
export function freeForgeHero(row, active, pending) {
  const id = row?.hero?.id
  return !!id && !['starter','lilith',active,pending].includes(id) &&
    !row.condition?.repairingRounds && !heroUpgradeLevel(row.hero) &&
    !row.draft?.weapon && !Object.values(row.draft?.parts ?? {}).some(Boolean)
}

// Plan against a snapshot. No mutation until the caller has also checked the cost.
export function planGearMaterial(profile, awakened, base, rerollId, rules, input, raidIds) {
  const gearStock = {...profile.gearStock}
  const plan = {gearStock, awakenedGear:awakened, heroes:profile.heroes}
  if (!rerollId && !(gearStock[base.id] >= 1)) return null
  if (!rules.anyMaterial) {
    const count = gearStock[base.id] ?? 0
    if (count < rules.sacrificeCopies + (rerollId ? 0 : 1)) return null
    gearStock[base.id] = count - rules.sacrificeCopies
    return plan
  }
  const id = input.sacrificeId
  if (typeof id !== 'string' || !id) return null
  switch (input.sacrificeKind) {
    case 'gear': {
      if (!allConsumables.some(item=>item.id===id)) return null
      const reserved = !rerollId && id === base.id ? 1 : 0
      if (!(gearStock[id] > reserved)) return null
      gearStock[id]--
      break
    }
    case 'awakened': {
      if (id === rerollId || !awakened.some(card=>card.id===id)) return null
      plan.awakenedGear = awakened.filter(card=>card.id!==id)
      break
    }
    case 'hero': {
      const row = profile.heroes.find(r=>r.hero.id===id)
      if (profile.heroes.length < 2 || raidIds.includes(id) ||
          !freeForgeHero(row, profile.active, profile.pendingUpgrade?.targetId)) return null
      plan.heroes = profile.heroes.filter(r=>r.hero.id!==id)
      break
    }
    default: return null
  }
  return plan
}
