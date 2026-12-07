import { closeSync, linkSync, mkdtempSync, openSync, readFileSync, readdirSync, rmdirSync, rmSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const [target, exportPath, mode, ...extra] = process.argv.slice(2)
if (!target || !isAbsolute(target) || (mode !== undefined && mode !== '--data-only') || extra.length) {
  throw new Error('Usage: node scripts/create-hosted-database.mjs /absolute/game.sqlite [export.sql [--data-only]]')
}

const staging = mkdtempSync(join(dirname(target), '.pirstale-sqlite-'))
const stagingFile = join(staging, 'game.sqlite')
try {
  closeSync(openSync(stagingFile, 'wx', 0o600))
  const database = new DatabaseSync(stagingFile)
  try {
    if (!exportPath || mode === '--data-only') {
      const migrations = new URL('../migrations/', import.meta.url)
      for (const file of readdirSync(migrations).filter(file => /^\d{4}_.+\.sql$/.test(file)).sort()) {
        database.exec(readFileSync(new URL(file, migrations), 'utf8'))
      }
    }
    if (exportPath) database.exec(readFileSync(exportPath, 'utf8'))

    const integrity = database.prepare('PRAGMA integrity_check').get()
    if (integrity.integrity_check !== 'ok') throw new Error('SQLite integrity check failed.')
    const counts = {}
    for (const table of ['profiles', 'table_state', 'attendance', 'pack_listings', 'economy_receipts', 'duel_players', 'duel_matches']) {
      counts[table] = database.prepare(`SELECT count(*) AS rows FROM ${table}`).get().rows
    }
    database.close()
    // Install the validated database atomically and fail if the destination already exists.
    linkSync(stagingFile, target)
    console.log(JSON.stringify(counts))
  } finally {
    if (database.isOpen) database.close()
  }
} finally {
  rmSync(stagingFile, { force: true })
  rmdirSync(staging)
}
