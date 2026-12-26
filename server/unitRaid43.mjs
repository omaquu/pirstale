import { createHash } from 'node:crypto'
import { unitTicket43 } from './workshop-core.mjs'
import { raidUnit43, raidUnits43, unitHero43 } from '../src/cards/unitRaid43.mjs'
import { inventory42 } from './katko43/drops.mjs'
import { registerSoldiers42 } from '../src/katko/catalog42.mjs'
import guard from '../src/katko/soldier42.json' with { type: 'json' }
import { waiting } from '../src/katko/recruit.mjs'

registerSoldiers42(guard)

function check(ok, message, status = 409) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

function campaign(db, id, now) {
  const row = db.prepare('SELECT version,game FROM katko42_seasons WHERE owner=? AND season=(SELECT number FROM katko43_season WHERE singleton=1)').get(id)
  if (!row) return null
  const g = JSON.parse(row.game)
  check(row.version === 1 && Number.isSafeInteger(g.terms42?.number), 'Tuntematon kausitallenne.')
  return g
}

// ready is the realm-wide muster, including every deployment. Unlike recruitment,
// a raid may use the album copy, so there is no separate album deduction here.
function available(db, id, g, updatedBag) {
  return inventory42(db, id).map((owned, i) => {
    const trained = g?.ready?.[i] ?? 0
    const queued = g ? waiting(g, i) : 0
    check([trained, queued].every(n => Number.isSafeInteger(n) && n >= 0), 'Virheellinen joukkovaraus.')
    // A just-committed game must also balance its own inventory. Older seasonal
    // snapshots can predate packs opened outside the campaign; use the DB then.
    return Math.min(owned, updatedBag?.[i] ?? owned) - trained - queued
  })
}

// The authenticated Workshop seat itself is the durable reservation. No second
// ledger to expire: admin reset, removal, queue cancellation and REWARD release it.
function reservations(db, id) {
  const row = db.prepare(`SELECT json_extract(data,'$.round.phase') phase,
    json_extract(data,'$.round.slots') slots, json_extract(data,'$.waitlist') queue
    FROM table_state WHERE id='main'`).get()
  if (!row) return []
  const seats = ['PLAY_CARD', 'REVEAL_AND_BATTLE'].includes(row.phase) ? JSON.parse(row.slots) : []
  return [...seats, ...JSON.parse(row.queue ?? '[]')].filter(s => !s.bot && s.profile === id)
}

function subtractLocks(db, id, g, strict, updatedBag) {
  const seats = reservations(db, id)
  if (strict && !seats.length) return
  const free = available(db, id, g, updatedBag)
  for (const seat of seats) {
    const card = raidUnit43(seat.draft?.hero)
    if (!card) continue
    free[card.id]--
    if (strict) check(free[card.id] >= 0, `${card.name} on sidottu bossiraidiin.`)
  }
  return free.map(n => Math.max(0, n))
}

export function freeUnits43(db, id, now) {
  return subtractLocks(db, id, campaign(db, id, now), false)
}

export function checkUnitLocks43(db, id, g, now) {
  subtractLocks(db, id, g ?? campaign(db, id, now), true, g?.bag)
}

// Called only by the enabled, authenticated adapter inside its writer transaction.
export async function joinUnit43(db, id, unit, now, workshop) {
  check(Number.isInteger(unit) && raidUnits43[unit], 'Tuntematon joukkokortti.', 400)
  check(db.isTransaction, 'Raidi vaatii kirjoitusvarauksen.')
  check(freeUnits43(db, id, now)[unit] > 0, 'Vapaata joukkokorttia ei ole.')
  // Ownership is count-based. Copy #1 is the album print; recruitment uses
  // extras. Its stable public ID must not reveal the private profile UUID.
  const token = createHash('sha256').update(`katko43:${id}:${unit}:1`).digest('hex').slice(0, 32)
  const hero = unitHero43(unit, `katko43-${token}`)
  return workshop('join', { [unitTicket43]: { owner: id, hero } })
}