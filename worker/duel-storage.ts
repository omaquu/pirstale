import { collectionMetrics } from '../server/duels.mjs'
import { normalizeProfile } from '../server/workshop-core.mjs'

type Metrics = ReturnType<typeof collectionMetrics>
type Person = {profile:string;handle:string;name:string}
type Stored = { id:string;from:string;to:string;status:string;createdAt:number;expiresAt:number;
  sides:unknown[]; replay?:{durationMs:number}; [key:string]:unknown }

export function createDuelStorage(db: Pick<D1Database, 'prepare' | 'batch'>) {
  const playing = 'NOT EXISTS (SELECT 1 FROM player_bans WHERE profile_id = duel_players.profile)'
  const upsert = (profile:string, metrics:Metrics) => {
    const handle=crypto.randomUUID()
    return db.prepare(`INSERT INTO duel_players(profile,handle,name,collection,power)
      VALUES(?,?,?,?,?) ON CONFLICT(profile) DO UPDATE SET
      name=CASE WHEN ?='' THEN duel_players.name ELSE excluded.name END,collection=excluded.collection,power=excluded.power`)
      .bind(profile,handle,metrics.name || 'Pelaaja '+handle.slice(0,5),metrics.collection,metrics.power,metrics.name)
  }
  async function fillExisting() {
    // Bound D1 bindings, subrequests and CPU even when upgrading a busy installation.
    const {results}=await db.prepare(`SELECT p.id,p.data FROM profiles p LEFT JOIN duel_players d ON p.id=d.profile
      WHERE d.profile IS NULL AND substr(p.id,15,1)='5' LIMIT 33`).all<{id:string;data:string}>()
    if (!results.length) return false
    const rows=results.slice(0,32).map(p=>{
      const handle=crypto.randomUUID(), metrics=collectionMetrics(normalizeProfile(JSON.parse(p.data)))
      return [p.id,handle,metrics.name || 'Pelaaja '+handle.slice(0,5),metrics.collection,metrics.power]
    })
    await db.prepare(`INSERT OR IGNORE INTO duel_players(profile,handle,name,collection,power)
      SELECT value->>0,value->>1,value->>2,value->>3,value->>4 FROM json_each(?)`).bind(JSON.stringify(rows)).run()
    return results.length>32
  }
  return {
    profileWrite:(key:string,profile:unknown) => key[14]==='5' ? [upsert(key,collectionMetrics(normalizeProfile(profile)))] : [],
    async join(profile:string,metrics:Metrics) {
      await upsert(profile,metrics).run()
      return db.prepare('SELECT handle,name,profile FROM duel_players WHERE profile=?').bind(profile).first<Person>()
    },
    fillExisting,
    async opponents(key:string,q:string) {
      const rows=await db.prepare(`SELECT handle,name FROM duel_players WHERE profile!=? AND ${playing} AND instr(lower(name),lower(?))>0 ORDER BY name COLLATE NOCASE,handle LIMIT 80`).bind(key,q).all<Person>()
      return rows.results
    },
    byHandle: (handle:string) => typeof handle==='string' ? db.prepare(`SELECT profile,handle,name FROM duel_players WHERE handle=? AND ${playing}`).bind(handle).first<Person>() : null,
    async read(id:string) {
      const row=await db.prepare('SELECT details FROM duel_matches WHERE id=?').bind(id).first<{details:string}>()
      return row && JSON.parse(row.details)
    },
    async pending(from:string,to:string,now:number) {
      return Boolean(await db.prepare("SELECT 1 FROM duel_matches WHERE sender=? AND recipient=? AND status='pending' AND expires>? LIMIT 1").bind(from,to,now).first())
    },
    async history(key:string,cursor:{stamp:number;id:string}|null) {
      const fields='SELECT summary FROM duel_matches WHERE (sender=? OR recipient=?)'
      const order=' ORDER BY created DESC,id DESC LIMIT 101'
      const rows=await (cursor ? db.prepare(fields+' AND (created,id)<(?,?)'+order).bind(key,key,cursor.stamp,cursor.id)
        : db.prepare(fields+order).bind(key,key)).all<{summary:string}>()
      return rows.results.map(r=>JSON.parse(r.summary))
    },
    async store(row:Stored,expected?:string) {
      const {sides,replay,...summary}=row
      const headers=JSON.stringify({...summary,durationMs:replay?.durationMs})
      const details=JSON.stringify(row)
      const stmt=expected
        ? db.prepare('UPDATE duel_matches SET status=?,summary=?,details=? WHERE id=? AND status=?').bind(row.status,headers,details,row.id,expected)
        : db.prepare('INSERT OR IGNORE INTO duel_matches(id,sender,recipient,status,created,expires,summary,details) VALUES(?,?,?,?,?,?,?,?)').bind(row.id,row.from,row.to,row.status,row.createdAt,row.expiresAt,headers,details)
      return (await stmt.run()).meta.changes>0
    },
    async ranks(owner:string) {
      const metrics=['wins','collection','power']
      const tables=await db.batch<{handle:string;name:string;score:number;rank:number;own:number}>(metrics.map(metric=>
        db.prepare(`WITH eligible AS (SELECT * FROM duel_players WHERE ${playing}),
        leaders AS (SELECT * FROM eligible ORDER BY ${metric} DESC,handle LIMIT 50),
        shown AS (SELECT * FROM leaders UNION SELECT * FROM eligible WHERE profile=?1)
        SELECT handle,name,${metric} AS score,1+(SELECT COUNT(*) FROM eligible p WHERE p.${metric}>shown.${metric}) AS rank,
        profile=?1 AS own FROM shown ORDER BY score DESC,handle`).bind(owner)))
      return Object.fromEntries(metrics.map((m,i)=>[m,tables[i].results]))
    },
  }
}
