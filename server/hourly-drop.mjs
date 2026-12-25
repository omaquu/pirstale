import { randomInt, randomUUID } from 'node:crypto'
import { normalizeProfile } from './workshop-core.mjs'
import { availableHeroPacks } from '../src/cards/heroPacks.mjs'
import { appendActivity, formatCentsFi } from './activity-log.mjs'
import { packHasCards } from '../src/cards/packPools.mjs'
import { normalizeOverlayRules } from '../src/cards/gameRules.mjs'

const HOUR = 3600000, OPEN = 120000, NOTICE = 15000, ACTIVITY_BUFFER_MS = 5 * 60 * 1000
const USVAVALA_WEIGHT = 5
const ARSENAL_WEIGHT = 5
const EQUIPMENT_WEIGHT = 5
const display = value => String(value ?? '').replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').trim().slice(0, 25)
const active = d => d?.phase === 'open' || d?.phase === 'reserved'

const PACK_META = {
  usvavala: { kind: 'usvavala', label: 'Usvavala-hahmopakka', genitive: 'Usvavala-hahmokorttipakan', icon: '✨' },
  weapons: { kind: 'weapons', label: 'Arsenal-korttipakka', genitive: 'Arsenal-korttipakan', icon: '⚔️' },
  equipment: { kind: 'equipment', label: 'Equipment-korttipakka', genitive: 'Equipment-korttipakan', icon: '🛡️' },
}
const packMeta = kind => PACK_META[kind] ?? PACK_META.equipment

function normalizeEntry(key, raw) {
  if (raw && typeof raw === 'object') {
    return {
      key,
      name: String(raw.name || 'Seikkailija'),
      roll: Number.isFinite(raw.roll) ? Math.max(1, Math.min(100, Math.round(raw.roll))) : 0,
      rolledAt: Number.isFinite(raw.rolledAt) ? raw.rolledAt : 0,
    }
  }
  return { key, name: String(raw || 'Seikkailija'), roll: 0, rolledAt: 0 }
}

function resolveDiceWinner(rawEntries, pick) {
  const rolled = rawEntries.map(([key, raw]) => {
    const e = normalizeEntry(key, raw)
    return { key: e.key, name: e.name, roll: e.roll >= 1 ? e.roll : (pick(100) + 1) }
  })
  // Break any tie at the top cleanly so one highest dice roll wins.
  let maxRoll = Math.max(...rolled.map(r => r.roll))
  let tied = rolled.filter(r => r.roll === maxRoll)
  if (tied.length > 1) {
    const winnerIdx = pick(tied.length)
    const winner = tied[winnerIdx]
    for (const entry of tied) {
      if (entry !== winner && entry.roll > 1) entry.roll -= 1
      else if (entry === winner && entry.roll < 100) entry.roll += 1
    }
  }
  rolled.sort((a, b) => b.roll - a.roll)
  const winner = rolled[0]
  const topRolls = rolled.slice(0, 3).map(({ name, roll }) => ({ name, roll }))
  // Build a compact roll-in feed (up to 6 rolls ending with top 3) so the UI can animate live finale rolls.
  const rest = rolled.slice(3)
  const step = Math.max(1, Math.floor(rest.length / 3))
  const samples = rest.filter((_, i) => i % step === 0).slice(0, 3).map(({ name, roll }) => ({ name, roll }))
  const feed = [...samples.reverse(), ...topRolls.slice().reverse()]
  return {
    winnerKey: winner.key,
    winnerName: winner.name,
    winningRoll: winner.roll,
    totalRollers: rolled.length,
    topRolls,
    feed,
  }
}

// One channel (or combined Twitch + Kick multistream) per hosted installation.
// SQLite and the signed-in game share profile IDs. A pending round and its entries are bounded to one row.
export function createDrops({ db, provider, chat, clock = Date.now, pick = randomInt, profileId, exclude = [] }) {
  if (!['twitch', 'kick', 'both'].includes(provider)) throw new Error('Unsupported chat provider')
  db.exec('CREATE TABLE IF NOT EXISTS hourly_pack (channel TEXT PRIMARY KEY, payload TEXT NOT NULL)')
  const read = db.prepare('SELECT payload FROM hourly_pack WHERE channel=?')
  const save = db.prepare('INSERT INTO hourly_pack VALUES(?,?) ON CONFLICT(channel) DO UPDATE SET payload=excluded.payload')
  const banned = db.prepare('SELECT 1 FROM player_bans WHERE profile_id=?')
  const state = () => JSON.parse(read.get(provider)?.payload ?? '{"due":0,"drop":null}')
  const write = s => save.run(provider, JSON.stringify(s))
  const readTableState = () => {
    try {
      const data = db.prepare("SELECT data FROM table_state WHERE id='main'").get()?.data
      return data ? JSON.parse(data) : undefined
    } catch { return undefined }
  }
  const readTableRules = () => readTableState()?.rules
  // Defer scheduled lootboxes until 5 minutes after any active or recently finished Boss Raid or Dungeon.
  const activityBlockedUntil = now => {
    const tbl = readTableState()
    if (!tbl) return 0
    let blockedUntil = 0
    const round = tbl.round
    if (round && round.phase && round.phase !== 'IDLE') {
      const endEstimate = Number.isFinite(round.phaseEndsAt) && round.phaseEndsAt > now ? round.phaseEndsAt : now
      blockedUntil = Math.max(blockedUntil, endEstimate + ACTIVITY_BUFFER_MS)
    } else if (Number.isFinite(tbl.lastRaidEndedAt)) {
      blockedUntil = Math.max(blockedUntil, tbl.lastRaidEndedAt + ACTIVITY_BUFFER_MS)
    }
    const dg = tbl.dungeon
    if (dg && ['recruiting', 'running', 'finished'].includes(dg.phase)) {
      const dgEnd = Math.max(now, Number(dg.endsAt || 0), Number(dg.expiresAt || 0))
      blockedUntil = Math.max(blockedUntil, dgEnd + ACTIVITY_BUFFER_MS)
    } else if (Number.isFinite(tbl.lastDungeonEndedAt)) {
      blockedUntil = Math.max(blockedUntil, tbl.lastDungeonEndedAt + ACTIVITY_BUFFER_MS)
    }
    return blockedUntil > now ? blockedUntil : 0
  }
  const catalogRules = () => readTableRules()?.catalog
  const overlayRules = () => normalizeOverlayRules(readTableRules()?.overlay)
  const intervalMs = () => overlayRules().dropIntervalMinutes * 60000
  const spawnChance = () => overlayRules().dropChancePercent
  const openMs = () => (overlayRules().dropClaimSeconds ?? 120) * 1000
  const usvavalaAvailable = () => availableHeroPacks(catalogRules()).some(p => p.id === 'usvavala')
  const packAvailable = id => packHasCards(id, catalogRules())
  const muted = new Set(exclude.map(s => s.trim().toLowerCase()).filter(Boolean))
  const resolveProfileKey = (id, sourceProvider) => {
    const src = sourceProvider === 'kick' || sourceProvider === 'twitch'
      ? sourceProvider
      : (provider === 'kick' ? 'kick' : 'twitch')
    return profileId(src === 'kick' ? 'kick:' + id : String(id))
  }
  let checking = false, nextCheck = 0

  function note(_session) {
    // Open hourly lootbox accepts any authenticated Twitch or Kick chat !claim without pre-selecting a viewer.
  }

  function pickPackKind() {
    const o = overlayRules()
    const pool = []
    const wUsva = Math.max(0, Number(o.dropUsvavalaPercent ?? USVAVALA_WEIGHT))
    const wArs = Math.max(0, Number(o.dropArsenalPercent ?? ARSENAL_WEIGHT))
    const wEq = Math.max(0, Number(o.dropEquipmentPercent ?? EQUIPMENT_WEIGHT))
    if (usvavalaAvailable() && wUsva > 0) pool.push({ kind: 'usvavala', weight: wUsva })
    if (packAvailable('weapons') && wArs > 0) pool.push({ kind: 'weapons', weight: wArs })
    if (packAvailable('equipment') && wEq > 0) pool.push({ kind: 'equipment', weight: wEq })
    if (!pool.length) {
      if (usvavalaAvailable()) pool.push({ kind: 'usvavala', weight: 1 })
      if (packAvailable('weapons')) pool.push({ kind: 'weapons', weight: 1 })
      if (packAvailable('equipment')) pool.push({ kind: 'equipment', weight: 1 })
    }
    if (!pool.length) return 'equipment'
    const total = pool.reduce((sum, p) => sum + p.weight, 0)
    let cursor = pick(Math.max(1, Math.round(total)))
    for (const p of pool) {
      cursor -= p.weight
      if (cursor < 0) return p.kind
    }
    return pool[pool.length - 1].kind
  }

  function publicState() {
    const now = clock(), d = state().drop
    const overlay = overlayRules()
    if (!d || d.endsAt <= now) return { now, drop: null, overlay }
    const { id, phase, name, endsAt, changedAt, reward } = d
    const kind = d.packKind || reward?.kind || 'equipment'
    const meta = packMeta(kind)
    const entryList = Object.entries(d.entries ?? {}).map(([k, v]) => normalizeEntry(k, v))
    const validRolls = entryList.filter(e => e.roll >= 1)
    const topRolls = [...validRolls].sort((a, b) => b.roll - a.roll).slice(0, 3).map(({ name: n, roll }) => ({ name: n, roll }))
    const latest = d.latestRoll ?? [...validRolls].reverse().sort((a, b) => b.rolledAt - a.rolledAt)[0]
    const latestRoll = latest ? { name: latest.name, roll: latest.roll, rolledAt: latest.rolledAt } : null
    return {
      now,
      overlay,
      drop: {
        provider,
        id,
        phase,
        name,
        endsAt,
        changedAt,
        entries: entryList.length,
        packKind: meta.kind,
        packLabel: meta.label,
        topRolls,
        latestRoll,
        reward: reward ?? null,
      },
    }
  }

  async function announce(s, keepOnFailure = false) {
    const d = s.drop
    const seconds = Math.ceil((d.endsAt - clock()) / 1000)
    const meta = packMeta(d.packKind || d.reward?.kind)
    let text = ''
    if (d.phase === 'open') {
      text = `🎲 ${meta.icon} ${meta.label} ilmestyi! Kirjoita chattiin !roll ${seconds} sekunnin kuluessa — korkein noppa (1–100) voittaa paketin! Yksi heitto per tili.`
    } else if (d.phase === 'won') {
      text = `🎲 ${d.reward?.winningRoll ?? 100} · ${meta.icon} @${d.name} heitti korkeimman nopan ja voitti ${meta.genitive}! Avaa Varasto samalla tilillä: https://pirstale.omaquu.com/play/#inventory`
    } else {
      text = `${meta.icon} ${meta.label} katosi ilman nopanheittäjiä.`
    }
    try { await chat.send(text) }
    catch {
      console.warn('drop_chat_notice_failed', provider, d.phase)
      if (!keepOnFailure) {
        const current = state()
        if (current.drop?.id === d.id && current.drop.phase === d.phase && active(d)) {
          current.drop = null; current.due = clock() + 60000; write(current)
        }
      }
    }
  }

  async function resolve(s, entries) {
    const now = clock(), d = s.drop
    const packKind = d.packKind || pickPackKind()
    const meta = packMeta(packKind)
    const upsert = db.prepare('INSERT INTO profiles(id,data,updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at')
    const loadProfile = key => {
      const row = db.prepare('SELECT data FROM profiles WHERE id=?').get(key)
      return normalizeProfile(row ? JSON.parse(row.data) : undefined)
    }
    db.exec('BEGIN IMMEDIATE')
    try {
      const current = state().drop
      if (current?.id !== d.id || !active(current)) { db.exec('ROLLBACK'); return false }
      if (!entries.length) {
        s.drop = { id: d.id, name: '', phase: 'expired', packKind, endsAt: now + NOTICE, changedAt: now, entries: {}, reward: null }
        write(s); db.exec('COMMIT')
        await announce(s, Boolean(d.manual))
        return false
      }
      const dice = resolveDiceWinner(entries, pick)
      const player = loadProfile(dice.winnerKey)
      if (packKind === 'equipment') {
        player.packs = (player.packs ?? 0) + 1
      } else {
        player.heroPackInventory[packKind] = (player.heroPackInventory[packKind] ?? 0) + 1
      }
      const updatedPlayer = appendActivity(player, {
        category: 'loot',
        icon: '🎲',
        title: `Korttipakkajako (!roll): voitit ${meta.genitive}!`,
        detail: `Noppa ${dice.winningRoll} (${dice.totalRollers} heittäjää)`,
        offline: true,
      }, now)
      upsert.run(dice.winnerKey, JSON.stringify(updatedPlayer), now)
      const winnerName = dice.winnerName
      const reward = {
        kind: packKind,
        packId: packKind,
        label: meta.label,
        winners: 1,
        winningRoll: dice.winningRoll,
        totalRollers: dice.totalRollers,
        rolls: dice.topRolls,
        feed: dice.feed,
      }
      const winNoticeMs = reward.feed.length ? Math.max(NOTICE, reward.feed.length * 1650 + 6000) : NOTICE
      s.drop = { id: d.id, name: winnerName, phase: 'won', packKind, endsAt: now + winNoticeMs, changedAt: now, entries: {}, reward }
      write(s); db.exec('COMMIT')
    } catch (error) { db.exec('ROLLBACK'); throw error }
    await announce(s, Boolean(d.manual))
    return true
  }

  async function expire(s, now) {
    const d = s.drop
    if (!d || d.endsAt > now) return
    if (!active(d)) { s.drop = null; write(s); return }
    if (!d.manual && now - d.endsAt >= openMs() && !await chat.isLive()) {
      s.drop = null; s.due = 0; write(s); return
    }
    const entries = Object.entries(d.entries ?? {}).filter(([key]) => !banned.get(key))
    await resolve(s, entries)
  }

  async function triggerNow() {
    const s = state(), at = clock()
    if (active(s.drop) && s.drop.endsAt > at) {
      return { ok: false, status: 409, error: 'Korttipakkajako (!roll) on jo käynnissä.' }
    }
    const packKind = pickPackKind()
    s.due = at + intervalMs()
    s.drop = { id: randomUUID(), phase: 'open', name: '', packKind, changedAt: at, endsAt: at + openMs(), entries: {}, reward: null, manual: true }
    write(s)
    await announce(s, true)
    return { ok: true, status: 200, drop: publicState().drop }
  }

  async function tick() {
    if (checking) return
    checking = true
    try {
      const s = state(), now = clock()
      if (active(s.drop) || (s.drop && now >= s.drop.endsAt)) {
        await expire(s, now)
        if (s.drop) return
      }
      const interval = intervalMs()
      if (s.due > now + interval) {
        s.due = now + interval
        write(s)
      }
      if (now < nextCheck && !(s.due > 0 && now >= s.due)) return
      nextCheck = Math.min(now + 60000, s.due > now ? s.due : Infinity)
      if (!await chat.isLive()) { if (s.due) { s.due = 0; write(s) }; return }
      if (!s.due) { s.due = now + interval; write(s); return }
      if (now < s.due) return
      const blockedUntil = activityBlockedUntil(now)
      if (blockedUntil > now) {
        s.due = blockedUntil
        nextCheck = Math.min(now + 60000, blockedUntil)
        write(s)
        return
      }
      const at = clock()
      s.due = at + interval
      const chance = spawnChance()
      if (chance < 100 && pick(100) >= chance) {
        write(s)
        return
      }
      const packKind = pickPackKind()
      s.drop = { id: randomUUID(), phase: 'open', name: '', packKind, changedAt: at, endsAt: at + openMs(), entries: {}, reward: null }
      write(s); await announce(s)
    } finally { checking = false }
  }

  // Called only by an authenticated chat transport (Twitch or Kick). Name is cosmetic, never the identity.
  async function claim({ id, name, at, messageId, provider: sourceProvider }) {
    if (!/^\d+$/.test(id) || !messageId || !Number.isSafeInteger(at) || muted.has(String(id))) return false
    const key = await resolveProfileKey(id, sourceProvider), now = clock()
    const label = display(name)
    if (!label || muted.has(label.toLowerCase()) || banned.get(key)) return false
    db.exec('BEGIN IMMEDIATE')
    try {
      const s = state(), d = s.drop
      // Allow reasonable Twitch/Kick clock skew and Kick's whole-second created_at truncation!
      if (!active(d) || now >= d.endsAt || at < d.changedAt - 15000 || at > Math.max(now, d.endsAt) + 30000) {
        if (active(d)) console.warn('drop_claim_rejected', { provider: sourceProvider, id, label, at, now, changedAt: d.changedAt, endsAt: d.endsAt })
        db.exec('ROLLBACK')
        return false
      }
      if (Object.hasOwn(d.entries, key)) {
        db.exec('ROLLBACK')
        return false
      }
      const roll = pick(100) + 1
      d.entries[key] = { name: label, roll, rolledAt: now }
      d.latestRoll = { name: label, roll, rolledAt: now }
      write(s)
      db.exec('COMMIT')
      return true
    } catch (error) {
      try { db.exec('ROLLBACK') } catch {}
      throw error
    }
  }

  /** Direct roll from an authenticated web/extension player session (same profile UUID as chat !roll -> 1 roll per account). */
  function claimByProfileKey({ key, name }) {
    if (typeof key !== 'string' || !/^[0-9a-f-]{36}$/i.test(key)) {
      return { ok: false, status: 400, error: 'Virheellinen pelaajaprofiili.' }
    }
    const label = display(name) || 'Seikkailija'
    if (muted.has(label.toLowerCase()) || banned.get(key)) {
      return { ok: false, status: 403, error: 'Tili ei voi osallistua.' }
    }
    const now = clock()
    db.exec('BEGIN IMMEDIATE')
    try {
      const s = state(), d = s.drop
      if (!active(d) || now >= d.endsAt) {
        db.exec('ROLLBACK')
        return { ok: false, status: 409, error: 'Korttipakkajakoa ei ole juuri nyt käynnissä.' }
      }
      if (Object.hasOwn(d.entries, key)) {
        const existing = normalizeEntry(key, d.entries[key])
        db.exec('ROLLBACK')
        return { ok: true, status: 200, alreadyClaimed: true, roll: existing.roll, entries: Object.keys(d.entries).length, drop: publicState().drop }
      }
      const roll = pick(100) + 1
      d.entries[key] = { name: label, roll, rolledAt: now }
      d.latestRoll = { name: label, roll, rolledAt: now }
      write(s)
      db.exec('COMMIT')
      return { ok: true, status: 200, alreadyClaimed: false, roll, entries: Object.keys(d.entries).length, drop: publicState().drop }
    } catch (error) {
      try { db.exec('ROLLBACK') } catch {}
      throw error
    }
  }

  return { claim, claimByProfileKey, tick, triggerNow, publicState, note }
}
