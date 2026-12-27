import { backup, DatabaseSync } from 'node:sqlite'
import { chmodSync, mkdtempSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { advanceSeason43, strategyActive43 } from './season.mjs'

function number(db) {
  return db.prepare('SELECT number FROM katko43_season WHERE singleton=1').get()?.number
}

// Only the hosted updater can call this, after its normal owner-token check.
// Never accept a database path, mode or target season from the browser.
export function createSeasonAdmin(db,env,databasePath) {
  const enabled=()=>env.PIRSTALE_KATKO43==='1' && !!env.katko43
  function current() {
    return enabled() ? {number:number(db),strategy:strategyActive43(db,env)} : null
  }
  async function change(input) {
    if (!enabled()) return {status:503,error:'Kätkö ei ole käytössä.'}
    const expected=input?.expected
    if (!Number.isSafeInteger(expected) || expected<1 || !Number.isSafeInteger(expected+1) ||
        Object.keys(input).length!==2 || input.confirmation!==`VAIHDA ${expected}`) {
      return {status:400,error:'Tarkista nykyisen kauden numero ja vahvistusteksti.'}
    }
    return env.katko43.exclusive(async()=>{
      if (number(db)!==expected) return {status:409,error:'Kausi on jo vaihtunut. Päivitä näkymä.'}
      // Private sibling directory, not the web root. No changes until SQLite verifies it.
      const folder=mkdtempSync(join(dirname(databasePath),`season-${expected}-`))
      const file=join(folder,'before.sqlite')
      await backup(db,file)
      chmodSync(file,0o600)
      const copy=new DatabaseSync(file,{readOnly:true})
      try {
        if (number(copy)!==expected || copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok' ||
            copy.prepare('PRAGMA foreign_key_check').get()) throw Error('Season backup invalid')
      } finally { copy.close() }
      const next=advanceSeason43(db,expected,{strategy:true})
      return {status:200,number:next,strategy:true}
    })
  }
  return {current,change}
}
