import { check } from './idle.mjs'
import { raidUnits43 } from '../cards/unitRaid43.mjs'

// Cumulative, excluding the album copy. The bag always counts all owned cards.
const bound = [0, 0, 2, 2 + 5]

function savedStars(g, id) {
  const level = g.strategy46?.stars?.[id] ?? 1
  check(Number.isInteger(level) && level >= 1 && level <= 3, 'Virheellinen tähtitaso.')
  return level
}

export function stars46(g, id) {
  if (!Number.isInteger(id) || !raidUnits43[id] || !(g.bag[id] > 0)) return 0
  return savedStars(g, id)
}

export function boundCopies46(g, id) {
  // Raid inventory comes from the DB, not the possibly stale campaign bag.
  return bound[savedStars(g, id)]
}

export function starOffer46(g, id) {
  const stars = stars46(g, id)
  // Server projection of active seats and waitlist; never a second ledger.
  const reserved = g.raidLocks46?.[id] ?? 0
  const extra = stars ? Math.max(0, g.bag[id] - 1 - bound[stars] - reserved) : 0
  const cost = stars && stars < 3 ? bound[stars + 1] - bound[stars] : 0
  const reason = !g.strategy46?.stars ? 'Pirstalepöytä ei ole käytössä.'
    : g.battle ? 'Et voi nostaa tähtitasoa taistelun aikana.'
    : !stars ? 'Hanki ensin kortti.'
    : stars === 3 ? 'Kortilla on jo kolme tähteä.'
    : extra < cost && reserved ? 'Kortti on varattu bossiraidiin.'
    : extra < cost ? `Vapaita lisäkopioita: ${extra}/${cost}.` : ''
  return { stars, extra, cost, reason }
}

export function upgradeStar46(g, id, target) {
  const { stars, reason } = starOffer46(g, id)
  check(!reason, reason)
  check(target === stars + 1, 'Tarkista seuraava tähtitaso.')
  g.strategy46.stars[id] = target
  return `${raidUnits43[id].name} · ${target} tähteä`
}
