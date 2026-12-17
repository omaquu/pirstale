import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

const dbPath = process.argv[2]
const migrationPath = process.argv[3]
if (!dbPath || !migrationPath) {
  throw new Error('Usage: node scripts/ensure-player-bans.mjs <sqlite-db> <migration.sql>')
}

const database = new DatabaseSync(dbPath, { timeout: 5000 })
const hasBans = database.prepare(
  "SELECT 1 FROM sqlite_master WHERE type='table' AND name='player_bans'"
).get()

if (!hasBans) {
  database.exec(readFileSync(migrationPath, 'utf8'))
  console.log('applied 0005_player_bans.sql')
} else {
  console.log('player_bans already present; skipping migration')
}

const verified = database.prepare(
  "SELECT 1 FROM sqlite_master WHERE type='table' AND name='player_bans'"
).get()
if (!verified) throw new Error('player_bans verification failed')
database.close()
