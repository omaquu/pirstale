import { DatabaseSync } from 'node:sqlite'
import { allConsumables } from '../src/cards/equipment.mjs'
import { releasedPack } from '../src/cards/packRelease.mjs'
import { fixedHero } from '../src/cards/usvavala.mjs'
import { normalizeProfile } from '../server/workshop-core.mjs'

const gearItemIds = new Set(allConsumables.map((item) => item.id))

const dbPath = process.argv[2]
if (!dbPath) {
  throw new Error('Usage: node scripts/cleanup-non-usvavala.mjs <sqlite-db>')
}

const database = new DatabaseSync(dbPath, { timeout: 5000 })
database.exec('BEGIN IMMEDIATE')
let profilesUpdated = 0
let listingsRemoved = 0
try {
  const rows = database.prepare('SELECT id, data FROM profiles').all()
  const updateProfile = database.prepare('UPDATE profiles SET data = ?, updated_at = ? WHERE id = ?')
  const now = Date.now()
  for (const row of rows) {
    const raw = JSON.parse(row.data)
    const cleaned = normalizeProfile(raw)
    const nextJson = JSON.stringify(cleaned)
    if (nextJson !== row.data) {
      updateProfile.run(nextJson, now, row.id)
      profilesUpdated++
    }
  }
  const hasListings = database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pack_listings'").get()
  if (hasListings) {
    const listings = database.prepare('SELECT id, pack_id, details FROM pack_listings').all()
    const deleteListing = database.prepare('DELETE FROM pack_listings WHERE id = ?')
    for (const listing of listings) {
      let remove = false
      if (listing.pack_id === 'card') {
        const details = listing.details ? JSON.parse(listing.details) : null
        const heroName = details?.escrow?.hero?.name ?? details?.escrow?.draft?.hero?.name
        if (!heroName || !fixedHero(heroName)) remove = true
      } else if (!gearItemIds.has(listing.pack_id) && !releasedPack(listing.pack_id)) {
        remove = true
      }
      if (remove) {
        deleteListing.run(listing.id)
        listingsRemoved++
      }
    }
  }
  database.exec('COMMIT')
} catch (error) {
  database.exec('ROLLBACK')
  throw error
} finally {
  database.close()
}

console.log(`cleanup-non-usvavala: updated ${profilesUpdated} profiles, removed ${listingsRemoved} legacy listings`)
