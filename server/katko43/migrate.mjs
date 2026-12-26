// Offline, while the service is stopped. Never normalize or rewrite a profile.
import { statSync, readFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export function migrate43(db) {
  db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE')
  try {
    for (const table of ['profiles','table_state','economy_receipts','duel_matches','player_bans']) {
      db.prepare(`SELECT 1 FROM ${table} LIMIT 0`).all()
    }
    db.exec(readFileSync(new URL('../../migrations/0006_katko43.sql',import.meta.url),'utf8'))
    // Reject partial / experimental schemas, including pilot databases.
    for (const [table,fields] of Object.entries({
      katko43_season:'singleton,number', katko43_clock:'singleton,epoch', katko43_wallet:'owner,Beast,Soldier',
      katko42_actions:'owner,action,payload,result', katko42_cards:'owner,card,kind,name,copies',
      katko42_transfer:'owner,migrated,original,settled', katko42_seasons:'owner,season,version,game',
      katko43_locks:'owner,hero,ends', katko42_packs:'owner,source,event,kind,created',
    })) db.prepare(`SELECT ${fields} FROM ${table} LIMIT 0`).all()
    if (db.prepare('PRAGMA foreign_key_check').get() ||
        db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok') throw Error('SQLite integrity check failed')
    db.exec('COMMIT')
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

if (import.meta.main) {
  const path=process.argv[2]
  if (!path || !isAbsolute(path) || !statSync(path).isFile()) throw Error('Expected an existing absolute SQLite path.')
  const db=new DatabaseSync(path,{timeout:5000})
  try {
    if (process.argv[3]==='--require-legacy') {
      if (db.prepare('SELECT 1 FROM katko43_clock').get()) throw Error('Kätkö was activated: refusing a legacy rollback.')
    } else {
      migrate43(db)
      console.log('0006_katko43 verified; no profile rewrites.')
    }
  } finally {db.close()}
}