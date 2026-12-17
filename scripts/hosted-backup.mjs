// Only the HP705 operator runs this. Copy the live SQLite database using SQLite's backup API.
import { backup, DatabaseSync } from 'node:sqlite'
import { existsSync, chmodSync } from 'node:fs'
import { isAbsolute } from 'node:path'
const [source, target] = process.argv.slice(2)
if (!source || !target || !isAbsolute(source) || !isAbsolute(target) || !existsSync(source) || existsSync(target)) {
  throw Error('Expected an existing absolute database path and an unused absolute backup path.')
}
process.umask(0o077)
const live = new DatabaseSync(source,{readOnly:true})
try { await backup(live,target) } finally { live.close() }
chmodSync(target,0o600)
const copy = new DatabaseSync(target,{readOnly:true})
try {
  if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok') throw Error('Backup failed integrity check')
  for(const name of ['profiles','table_state','attendance','player_bans','pack_listings','economy_receipts','duel_players','duel_matches']) {
    copy.prepare(`SELECT 1 FROM ${name} LIMIT 0`).all()
  }
  console.log('SQLite backup validated; schema present.')
} finally {copy.close()}
