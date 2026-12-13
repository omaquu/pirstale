import { fallTiming } from '../overlay/ikiTurso/cinematic.js'
import { spiderDefeat } from './varjolukkiCinematic.mjs'
import { mimicDeath } from './mimicCombat.mjs'
import { kelaChestOpenMs } from './kelaCombat.mjs'

// Both epoch timestamps (raid state) and performance timestamps (scene playback)
// work here as long as all arguments use the same clock.
export function lootFlightStart(rewardStart, deathAt, authoredArena, bossId) {
  if (bossId === 'kela' && Number.isFinite(deathAt)) return Math.max(rewardStart, deathAt + kelaChestOpenMs)
  if (bossId === 'spider' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + spiderDefeat.chestOpen * 1000)
  }
  if (bossId === 'kitt' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + 3220)
  }
  if (bossId === 'sandworm' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + 5200)
  }
  if (bossId === 'gunslinger' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + 4250)
  }
  if (bossId === 'lilith' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + 4350)
  }
  if (bossId === 'godzilla' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + 4450)
  }
  if (bossId === 'muumipappa' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + 3850)
  }
  if (bossId === 'wow-player' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + 4000)
  }
  if (bossId === 'mimic' && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + mimicDeath.lootFlight * 1000)
  }
  // Onnenpotti already delivered every prize right after each spin.
  if (bossId === 'jackpot') return rewardStart
  if ((bossId === 'iki-turso' || bossId === 'kalma' || bossId === 'minotaur') && Number.isFinite(deathAt)) {
    return Math.max(rewardStart, deathAt + fallTiming.chestOpen * 1000)
  }
  return authoredArena && Number.isFinite(deathAt)
    ? Math.max(rewardStart, deathAt + fallTiming.treasure * 1000)
    : rewardStart
}

const coinArenas = new Set(['iki-turso', 'spider', 'kitt', 'sandworm', 'gunslinger', 'lilith', 'godzilla', 'muumipappa', 'wow-player', 'mimic', 'kela'])
export const showsGoldFlights = id => coinArenas.has(id)

export function spiderGoldFlights(round) {
  if (!showsGoldFlights(round?.bossId) || round.phase !== 'REWARD' || round.winner !== 'party') return []
  return (round.combatReport ?? []).filter(entry => entry.goldWon > 0).map((entry, index) => {
    const launchAtMs = 120 + index * 115
    return { slotId: entry.slotId, launchAtMs, landAtMs: launchAtMs + 740 }
  })
}

export function podiumStartsAt(round) {
  if (!round || round.phase !== 'REWARD' || !round.combatReport?.length) return Infinity
  const revealHold = 2200
  if (round.winner !== 'party' || round.bossId === 'jackpot') return round.startedAt + revealHold
  const deathAt = round.defeatedAt ?? round.startedAt
  const authoredArena = round.bossId === 'kalma' || round.bossId === 'iki-turso' || round.bossId === 'minotaur'
  const start = lootFlightStart(round.startedAt, deathAt, authoredArena, round.bossId)
  const lastLanding = Math.max(0, ...(round.chestDrops ?? []).map(drop => drop.landAtMs),
    ...spiderGoldFlights(round).map(coin => coin.landAtMs))
  const chestSettled = authoredArena ? deathAt + fallTiming.duration * 1000 : start
  return Math.max(start + lastLanding, chestSettled) + revealHold
}

export function creditedDamage(entry) {
  return entry.directDamage + entry.buffDamageGiven
}

export function contribution(entry) {
  return creditedDamage(entry) + entry.healingDone + entry.shieldBlocked
}

/** Damage is already apportioned between the striker and their buff providers. */
export function rankRaidCards(entries, slots) {
  const seats = new Map(slots.map((slot, index) => [slot.id, index]))
  return [...entries].sort((a, b) => creditedDamage(b) - creditedDamage(a)
    || (seats.get(a.slotId) ?? Infinity) - (seats.get(b.slotId) ?? Infinity)
    || a.slotId.localeCompare(b.slotId))
}
