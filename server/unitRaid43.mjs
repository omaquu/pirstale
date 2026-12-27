import { createHash } from 'node:crypto'
import { unitTicket43 } from './workshop-core.mjs'
import { raidUnit43, raidUnits43, unitHero43 } from '../src/cards/unitRaid43.mjs'
import { inventory42 } from './katko43/drops.mjs'
import { registerSoldiers42 } from '../src/katko/catalog42.mjs'
import guard from '../src/katko/soldier42.json' with { type: 'json' }
import { waiting } from '../src/katko/recruit.mjs'
import { boundCopies46 } from '../src/katko/stars46.mjs'

registerSoldiers42(guard)

function check(ok, message, status = 409) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

function campaign(db, id) {
  // Stars outlive the season, even before re-enlistment. Legacy armies do not.
  const row = db.prepare(`SELECT version,game,season,number FROM katko42_seasons
    JOIN katko43_season ON singleton=1 AND season<=number
    WHERE owner=? ORDER BY season DESC LIMIT 1`).get(id)
  if (!row) return null
  const g = JSON.parse(row.game)
  if (row.season !== row.number && !g.strategy46) return null
  check(row.version === 1 && g.terms42?.number === row.season, 'Tuntematon kausitallenne.')
  return g
}

// A raid may use the album copy. Only pre-strategy troops use physical copies.
function available(db, id, g, updatedBag) {
  return inventory42(db, id).map((owned, i) => {
    // Packs opened outside the campaign can postdate the saved bag.
    const copies = Math.min(owned, updatedBag?.[i] ?? owned)
    if (g?.strategy46) return copies - boundCopies46(g, i)
    const trained = g?.ready?.[i] ?? 0
    const queued = g ? waiting(g, i) : 0
    check([trained, queued].every(n => Number.isSafeInteger(n) && n >= 0), 'Virheellinen joukkovaraus.')
    return copies - trained - queued
  })
}

// The authenticated Workshop seat itself is the durable reservation. No second
// ledger to expire: admin reset, removal, queue cancellation and REWARD release it.
export function raidLocks46(table, owner) {
  const active = ['PLAY_CARD', 'REVEAL_AND_BATTLE'].includes(table?.round?.phase)
  const seats = active ? table.round.slots ?? [] : []
  const locks = {}
  for (const seat of [...seats, ...(table?.waitlist ?? [])]) {
    if (seat.bot || seat.profile !== owner) continue
    const card = raidUnit43(seat.draft?.hero)
    if (card) locks[card.id] = (locks[card.id] ?? 0) + 1
  }
  return locks
}

function subtractLocks(db, id, g, strict, updatedBag) {
  const row = db.prepare(`SELECT json_extract(data,'$.round.phase') phase,
    json_extract(data,'$.round.slots') slots, json_extract(data,'$.waitlist') queue
    FROM table_state WHERE id='main'`).get()
  const locks = raidLocks46(row && {
    round: { phase: row.phase, slots: JSON.parse(row.slots ?? '[]') },
    waitlist: JSON.parse(row.queue ?? '[]'),
  }, id)
  if (strict && !Object.keys(locks).length) return
  const free = available(db, id, g, updatedBag)
  for (const [i, count] of Object.entries(locks)) {
    free[i] -= count
    if (strict) check(free[i] >= 0, `${raidUnits43[i].name} on sidottu bossiraidiin.`)
  }
  return free.map(n => Math.max(0, n))
}

export function freeUnits43(db, id, now) {
  return subtractLocks(db, id, campaign(db, id), false)
}

export function checkUnitLocks43(db, id, g, now) {
  subtractLocks(db, id, g ?? campaign(db, id), true, g?.bag)
}

// Called only by the enabled, authenticated adapter inside its writer transaction.
export async function joinUnit43(db, id, unit, now, workshop) {
  check(Number.isInteger(unit) && raidUnits43[unit], 'Tuntematon joukkokortti.', 400)
  check(db.isTransaction, 'Raidi vaatii kirjoitusvarauksen.')
  check(freeUnits43(db, id, now)[unit] > 0, 'Vapaata joukkokorttia ei ole.')
  // Copy #1 is the album print. Its stable public ID must not reveal the profile UUID.
  const token = createHash('sha256').update(`katko43:${id}:${unit}:1`).digest('hex').slice(0, 32)
  const hero = unitHero43(unit, `katko43-${token}`)
  return workshop('join', { [unitTicket43]: { owner: id, hero } })
}