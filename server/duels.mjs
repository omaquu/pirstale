import { allConsumables, cardStats, conditionOf, enforceDraftLimits } from '../src/cards/equipment.mjs'
import { missesStrike } from '../src/cards/rarityPerks.mjs'

const itemIds = new Set(allConsumables.map(item => item.id))
const isUuid = value => typeof value === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value)
const life = 72 * 60 * 60 * 1000
const effectiveStatus = (duel, now) => duel.status === 'pending' && duel.expiresAt <= now ? 'expired' : duel.status
const publicPlayer = player => ({ handle: player.handle, name: player.name })
const failure = (status, error) => ({ status, body: { error } })

export function collectionMetrics(profile, fallbackName, rules) {
  const rows = profile.heroes ?? []
  const name = rows.find(row => row.hero?.id === profile.active)?.draft?.player || rows.find(row => row.draft?.player)?.draft.player || fallbackName
  let count = rows.length
  for (const [id, n] of Object.entries(profile.gearStock ?? {})) {
    if (itemIds.has(id) && Number.isSafeInteger(n) && n > 0) count += n
  }
  const ratings = []
  for (const row of rows) {
    if (!row.draft) continue
    const draft = enforceDraftLimits({ ...row.draft, hero: row.hero })
    count += Object.values(draft.parts).filter(Boolean).length + Number(Boolean(draft.weapon))
    const s = cardStats(draft, rules)
    ratings.push(s.attack + s.shield + s.heal + s.vitality / 5 + s.speed)
  }
  return { name: String(name || '').trim().slice(0, 40), collection: count, power: Math.round(ratings.sort((a,b) => b-a).slice(0,3).reduce((a,b) => a+b, 0) * 10) / 10 }
}

function snapshot(profile, ids, rules) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 3 || new Set(ids).size !== ids.length) return null
  const cards = []
  for (const id of ids) {
    const row = profile.heroes.find(r => r.hero.id === id)
    if (!row || !row.draft || row.condition?.repairingRounds > 0) return null
    const draft = enforceDraftLimits({ ...row.draft, hero: row.hero })
    const condition = { ...row.condition }
    if (conditionOf(draft, condition, rules).uses <= 0 || condition.fallen) return null
    const stats = cardStats(draft, rules)
    cards.push({ draft: structuredClone(draft), condition, hp: stats.vitality, stats })
  }
  return cards
}

export const DUEL_HEAL_TARGET_COOLDOWN_TURNS = 2

export function resolveDuel(sides, seed, rules) {
  let bits = seed >>> 0
  function random() {
    bits = (Math.imul(bits, 1664525) + 1013904223) >>> 0
    return bits / 4294967296
  }
  const teams = sides.map(side => side.cards.map(card => ({
    hp: card.hp,
    max: card.hp,
    healReadyTurn: 0,
    stats: card.stats ?? cardStats(card.draft, rules),
  })))
  const events = []
  function emit(actorSide, actorIndex, targetIndex, kind, amount, hp, critical = false) {
    events.push({ atMs: 1100 + events.length * 620, actorSide, actorIndex, targetIndex, kind, amount, hp, critical })
  }
  for (let turn = 0; turn < 30 && teams.every(team => team.some(c => c.hp > 0)); turn++) {
    const order = teams.flatMap((team, side) => team.map((c,index) => ({ side, index, speed: c.stats.speed + random()*6 }))).sort((a,b) => b.speed - a.speed)
    for (const { side, index } of order) {
      const source = teams[side][index]
      if (source.hp <= 0) continue
      const enemies = teams[1-side]
      const attacks = 1 + Number(random()*100 < source.stats.doubleAttack)
      for (let hit = 0; hit < attacks; hit++) {
        const living = enemies.map((c,i) => c.hp > 0 ? i : -1).filter(i => i >= 0)
        if (!living.length) break
        const target = living[Math.floor(random()*living.length)], enemy = enemies[target]
        if (missesStrike(source.stats, random)) { emit(side,index,target,'miss',0,enemy.hp); continue }
        if (random()*100 < enemy.stats.dodge) { emit(side,index,target,'dodge',0,enemy.hp); continue }
        const crit = source.stats.guaranteedCritical || random()*100 < source.stats.critical
        const raw = source.stats.attack * (.9 + random()*.2) * (crit ? 1.5 : 1)
        const amount = Math.min(enemy.hp, Math.max(1, Math.round(raw - enemy.stats.shield*.5)))
        enemy.hp -= amount
        emit(side,index,target,'hit',amount,enemy.hp,crit)
      }
      if (!enemies.some(c => c.hp > 0)) break
      const team = teams[side]
      const target = team.reduce((best,c,i) => (
        c.hp > 0 && c.hp < c.max && turn >= c.healReadyTurn
        && (best < 0 || c.hp/c.max < team[best].hp/team[best].max)
      ) ? i : best, -1)
      if (target >= 0 && source.stats.heal > 0) {
        const ally = team[target], amount = Math.min(ally.max-ally.hp,source.stats.heal)
        ally.hp += amount
        ally.healReadyTurn = turn + 1 + DUEL_HEAL_TARGET_COOLDOWN_TURNS
        emit(side,index,target,'heal',amount,ally.hp)
      }
    }
  }
  const fraction = teams.map(team => team.reduce((n,c)=>n+c.hp,0) / team.reduce((n,c)=>n+c.max,0))
  const winner = fraction[0] === fraction[1] ? 'draw' : fraction[0] > fraction[1] ? 0 : 1
  return { ruleVersion: 3, seed, events, durationMs: (events.at(-1)?.atMs ?? 0)+650, winner }
}

export async function handleDuels({ method, query, input }, storage, getProfile, now, rules) {
  const key = method === 'GET' ? query.get('profile') : input?.profile
  if (!isUuid(key)) return failure(401, 'Kirjaudu kaksintaistelua varten.')
  const db = storage.duels
  if (!db) return failure(503, 'Kaksintaistelupalvelu ei ole käytössä.')
  const profile = await getProfile(key)
  const self = await db.join(key, collectionMetrics(profile, query.get('name') || input?.player, rules))
  const ok = body => ({ status: 200, body })
  const id = method === 'GET' ? query.get('match') : input?.id
  if (id && !isUuid(id)) return failure(400, 'Virheellinen ottelutunnus.')
  const duel = id ? await db.read(id) : null
  if (id && (!duel || (duel.from !== key && duel.to !== key))) return failure(404, 'Ottelua ei löytynyt.')
  if (method === 'GET' && id) {
    if (duel.status !== 'accepted') return failure(409, 'Haastetta ei ole hyväksytty.')
    return ok({ id, startedAt:duel.startedAt, serverNow:now, ruleVersion:duel.replay.ruleVersion, sides:duel.sides,
      events:duel.replay.events, durationMs:duel.replay.durationMs, winner:duel.replay.winner })
  }
  if (method === 'GET') {
    const rawCursor = query.get('before')
    let cursor = null
    if (rawCursor) {
      const [stamp, id] = rawCursor.split(':')
      if (!Number.isSafeInteger(Number(stamp)) || !isUuid(id)) return failure(400, 'Virheellinen sivutunnus.')
      cursor = { stamp:Number(stamp), id }
    }
    const indexing = db.fillExisting ? await db.fillExisting() : false
    const [players, history, leaderboards] = await Promise.all([db.opponents(key, query.get('search')?.slice(0,40) ?? ''), db.history(key,cursor), db.ranks(key)])
    const page = history.slice(0,100), tail = page.at(-1)
    const nextCursor = history.length>page.length && tail ? tail.createdAt+':'+tail.id : null
    const challenges = page.map(row => {
      const sent = row.from === key
      const winner = row.winner === 'draw' ? 'draw' : row.winner === (sent ? 0 : 1) ? 'self' : 'opponent'
      return { id:row.id, direction:sent?'outgoing':'incoming', opponent:sent?row.defender:row.challenger,
        count:row.count, status:effectiveStatus(row,now), createdAt:row.createdAt, expiresAt:row.expiresAt,
        ...(row.status === 'accepted' ? { startedAt:row.startedAt, durationMs:row.durationMs ?? row.replay?.durationMs, winner } : {}) }
    })
    return ok({ self:publicPlayer(self), opponents:players.map(publicPlayer), challenges, leaderboards, indexing, nextCursor, serverNow:now })
  }
  if (method !== 'POST') return failure(405, 'Tuntematon toiminto.')
  const action = input?.action
  if (action === 'create') {
    if (!isUuid(input.requestId)) return failure(400, 'Haasteen tunnus puuttuu.')
    const before = await db.read(input.requestId)
    if (before) return before.from === key ? ok({id:before.id}) : failure(409,'Tunnus on jo käytössä.')
    const opponent = await db.byHandle(input.opponent)
    if (!opponent || opponent.profile === key) return failure(400, 'Valitse toinen pelaaja.')
    const cards = snapshot(profile, input.heroes, rules)
    if (!cards) return failure(400, 'Valitse 1–3 omistamaasi käyttökelpoista korttia.')
    const pending = await db.pending(key,opponent.profile,now)
    if (pending) return failure(409,'Tälle pelaajalle on jo avoin haaste.')
    const record = { id:input.requestId, from:key, to:opponent.profile, challenger:publicPlayer(self), defender:publicPlayer(opponent),
      status:'pending', count:cards.length, createdAt:now, expiresAt:now+life, sides:[{name:self.name,cards}] }
    if (!await db.store(record)) return failure(409,'Haasteen tunnus on jo käytössä.')
    return ok({id:record.id})
  }
  if (!duel) return failure(404,'Haastetta ei löytynyt.')
  const status = effectiveStatus(duel, now)
  const accept = action === 'accept' && key === duel.to
  const cancel = action === 'cancel' && key === duel.from
  const decline = action === 'decline' && key === duel.to
  if (!accept && !cancel && !decline) return failure(403,'Toiminto ei kuulu tälle pelaajalle.')
  const next = accept ? 'accepted' : cancel ? 'cancelled' : 'declined'
  if (status === next) return ok({id})
  if (status !== 'pending') return failure(409,'Haaste ei ole enää avoin.')
  if (accept) {
    const cards = snapshot(profile,input.heroes,rules)
    if (!cards || cards.length !== duel.count) return failure(400,'Valitse yhtä monta käyttökelpoista korttia kuin haastaja.')
    duel.sides.push({name:self.name,cards})
    duel.startedAt = now
    duel.replay = resolveDuel(duel.sides, crypto.getRandomValues(new Uint32Array(1))[0], rules)
    duel.winner = duel.replay.winner
  }
  const changed = await db.store({...duel,status:next},'pending')
  return changed === false ? failure(409,'Haaste on jo käsitelty.') : ok({id})
}
