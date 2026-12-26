// Offline owner operation only. No HTTP, client command or scheduler calls this.
import { DatabaseSync } from 'node:sqlite'
import { isAbsolute } from 'node:path'
import { statSync } from 'node:fs'

export function advanceSeason43(db, expected) {
  if (!Number.isSafeInteger(expected + 1) || expected < 1) throw Error('Tarkista nykyinen kausi.')
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = db.prepare(`UPDATE katko43_season SET number=number+1
      WHERE singleton=1 AND number=? AND EXISTS (SELECT 1 FROM katko43_clock)
      AND NOT EXISTS (SELECT 1 FROM katko42_seasons WHERE season>?)`).run(expected,expected)
    if (result.changes !== 1) throw Error('Kausi ei täsmää tai Kätkö ei ole käytössä.')
    // Archived worlds, collections and active raid seats are not deleted.
    db.exec('DELETE FROM katko43_locks; COMMIT')
    return expected + 1
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw e
  }
}
if (import.meta.main) {
  const [path,action,number]=process.argv.slice(2)
  if (!path || !isAbsolute(path) || !statSync(path).isFile()) throw Error('Anna olemassa olevan kannan absoluuttinen polku.')
  const db=new DatabaseSync(path,{readOnly: !action,timeout:5000})
  try {
    if (!action) console.log('Kausi:',db.prepare('SELECT number FROM katko43_season WHERE singleton=1').get().number)
    else if (action==='--confirm-next-from' && /^[1-9][0-9]*$/.test(number)) console.log('Uusi kausi:',advanceSeason43(db,Number(number)))
    else throw Error('Anna --confirm-next-from ja nykyisen kauden numero.')
  } finally {db.close()}
}
