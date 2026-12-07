import { collectionMetrics } from './duels.mjs'

const columns = ['wins','collection','power']
const keyFor = key => 'duel:player:'+key
const idFor = id => 'duel:match:'+id
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
export function createDuelLedger(read, write, normalize, profiles = read) {
  const people = () => [...read()].filter(([id]) => id.startsWith('duel:player:')).map(([,row]) => row)
  const matches = () => [...read()].filter(([id]) => id.startsWith('duel:match:')).map(([,row]) => row)
  return {
    join(profile, metrics) {
      const ledger = new Map(read())
      // Refresh metrics on demand from the exact profile records, including non-duellists.
      for (const [id, raw] of [...profiles(), [profile,null]]) {
        if (!uuid.test(id)) continue
        const key = keyFor(id), old = ledger.get(key), handle = old?.handle ?? crypto.randomUUID()
        const values = id === profile ? metrics : collectionMetrics(normalize(raw))
        ledger.set(key,{profile:id,handle,wins:old?.wins ?? 0,...values,name:values.name || old?.name || 'Pelaaja '+handle.slice(0,5)})
      }
      write(ledger)
      return ledger.get(keyFor(profile))
    },
    opponents(key, search) {
      return people().filter(p => p.profile !== key && p.name.toLowerCase().includes(search.toLowerCase()))
        .sort((a,b) => a.name.localeCompare(b.name) || a.handle.localeCompare(b.handle)).slice(0,80)
    },
    byHandle: handle => people().find(p => p.handle === handle),
    read: id => structuredClone(read().get(idFor(id))),
    pending: (from,to,now) => matches().some(m => m.from===from && m.to===to && m.status==='pending' && m.expiresAt>now),
    history: (key,cursor) => matches().filter(m => (m.from === key || m.to === key) &&
      (!cursor || m.createdAt < cursor.stamp || (m.createdAt === cursor.stamp && m.id < cursor.id)))
      .sort((a,b) => b.createdAt-a.createdAt || b.id.localeCompare(a.id)).slice(0,101),
    store(row, expected) {
      const ledger = new Map(read()), key = idFor(row.id)
      if (expected ? ledger.get(key)?.status !== expected : ledger.has(key)) return false
      ledger.set(key,structuredClone(row))
      if (row.status === 'accepted' && row.winner !== 'draw') {
        const k = keyFor(row.winner === 0 ? row.from : row.to), p = ledger.get(k)
        ledger.set(k,{...p,wins:p.wins+1})
      }
      write(ledger)
      return true
    },
    ranks(owner) {
      const table = people()
      return Object.fromEntries(columns.map(col => {
        let last,rank=0
        const rows = [...table].sort((a,b) => b[col]-a[col] || a.handle.localeCompare(b.handle)).map((row,i) => {
          if (row[col] !== last) { last=row[col];rank=i+1 }
          return {handle:row.handle,name:row.name,score:row[col],rank,own:row.profile===owner}
        })
        return [col,rows.filter((row,i) => i<50 || row.own)]
      }))
    },
  }
}
