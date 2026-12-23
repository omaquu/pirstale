import { randomInt, randomUUID } from 'node:crypto'
import { normalizeProfile } from './workshop-core.mjs'
import { availableHeroPacks } from '../src/cards/heroPacks.mjs'
import { appendActivity, formatCentsFi } from './activity-log.mjs'
import { packHasCards } from '../src/cards/packPools.mjs'
import { normalizeOverlayRules } from '../src/cards/gameRules.mjs'

const HOUR = 3600000, OPEN = 120000, NOTICE = 15000, ACTIVITY_BUFFER_MS = 5 * 60 * 1000
const COIN_CENTS = 100
const USVAVALA_CHANCE = 5
const ARSENAL_CHANCE = 5
const EQUIPMENT_CHANCE = 5
const display = value => String(value ?? '').replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').trim().slice(0, 25)
const active = d => d?.phase === 'open' || d?.phase === 'reserved'
const formatCoins = value => new Intl.NumberFormat('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)

function rollWinnerByDice(entries, pick) {
  const rolled = entries.map(([key, name]) => ({ key, name, roll: pick(100) + 1 }))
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
  // Build a compact roll-in feed (up to 6 rolls ending with top 3) so the UI can animate live rolls even with 100+ participants.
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

  function publicState() {
    const now = clock(), d = state().drop
    const overlay = overlayRules()
    if (!d || d.endsAt <= now) return { now, drop: null, overlay }
    const { id, phase, name, endsAt, changedAt, reward } = d
    return { now, overlay, drop: { provider, id, phase, name, endsAt, changedAt, entries: Object.keys(d.entries).length, reward: reward ?? null } }
  }

  async function announce(s, keepOnFailure = false) {
    const d = s.drop
    const seconds = Math.ceil((d.endsAt - clock()) / 1000)
    let text = ''
    if (d.phase === 'open') {
      text = `📦 Aarrearkku ilmestyi! Kirjoita chattiin !claim ${seconds} sekunnin kuluessa (1 kolikko jaettuna, tai noppa-arvonnalla Equipment-, Arsenal- tai Usvavala-korttipakka). Yksi osallistuminen per tili.`
    } else if (d.phase === 'won') {
      if (d.reward?.kind === 'usvavala') {
        text = `🎲 ${d.reward.winningRoll} · ✨ @${d.name} heitti korkeimman nopan ja voitti Usvavala-hahmokorttipakan! Avaa Varasto samalla tilillä: https://omaquu.github.io/pirstale/play/#inventory`
      } else if (d.reward?.kind === 'weapons') {
        text = `🎲 ${d.reward.winningRoll} · ⚔️ @${d.name} heitti korkeimman nopan ja voitti Arsenal-korttipakan! Avaa Varasto samalla tilillä: https://omaquu.github.io/pirstale/play/#inventory`
      } else if (d.reward?.kind === 'equipment') {
        text = `🎲 ${d.reward.winningRoll} · 🛡️ @${d.name} heitti korkeimman nopan ja voitti Equipment-korttipakan! Avaa Varasto samalla tilillä: https://omaquu.github.io/pirstale/play/#inventory`
      } else if ((d.reward?.winners ?? 1) === 1) {
        text = `🪙 @${d.name} avasi aarrearkun ja sai 1 kolikon!`
      } else {
        text = `🪙 Aarrearkusta tuli 1 kolikko, joka jaettiin ${d.reward.winners} pelaajan kesken (${formatCoins(d.reward.shareCents / 100)} kultaa/hlö)!`
      }
    } else {
      text = 'Aarrearkku katosi ilman lunastajia.'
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

  function rollReward() {
    const o = overlayRules()
    const usvavalaChance = o.dropUsvavalaPercent ?? USVAVALA_CHANCE
    const arsenalChance = o.dropArsenalPercent ?? ARSENAL_CHANCE
    const equipmentChance = o.dropEquipmentPercent ?? EQUIPMENT_CHANCE
    const roll = pick(100)
    if (roll < usvavalaChance && usvavalaAvailable()) return { kind: 'usvavala' }
    if (roll < usvavalaChance + arsenalChance && packAvailable('weapons')) return { kind: 'weapons' }
    if (roll < usvavalaChance + arsenalChance + equipmentChance && packAvailable('equipment')) return { kind: 'equipment' }
    return { kind: 'coin', totalCents: COIN_CENTS }
  }

  async function resolve(s, entries) {
    const now = clock(), d = s.drop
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
        s.drop = { id: d.id, name: '', phase: 'expired', endsAt: now + NOTICE, changedAt: now, entries: {}, reward: null }
        write(s); db.exec('COMMIT')
        await announce(s, Boolean(d.manual))
        return false
      }
      const rolled = rollReward()
      let winnerName = ''
      let reward = null
      if (rolled.kind === 'usvavala' || rolled.kind === 'weapons' || rolled.kind === 'equipment') {
        const dice = rollWinnerByDice(entries, pick)
        const player = loadProfile(dice.winnerKey)
        if (rolled.kind === 'equipment') {
          player.packs = (player.packs ?? 0) + 1
        } else {
          player.heroPackInventory[rolled.kind] = (player.heroPackInventory[rolled.kind] ?? 0) + 1
        }
        const label = rolled.kind === 'usvavala'
          ? 'Usvavala-pakka'
          : rolled.kind === 'weapons'
            ? 'Arsenal-pakka'
            : 'Equipment-pakka'
        const updatedPlayer = appendActivity(player, {
          category: 'loot',
          icon: '📦',
          title: `Tuntilöytö-arkku: voitit ${label}n!`,
          detail: `Noppa ${dice.winningRoll} (${dice.totalRollers} osallistujaa)`,
          offline: true,
        }, now)
        upsert.run(dice.winnerKey, JSON.stringify(updatedPlayer), now)
        winnerName = dice.winnerName
        reward = {
          kind: rolled.kind,
          packId: rolled.kind,
          label,
          winners: 1,
          winningRoll: dice.winningRoll,
          totalRollers: dice.totalRollers,
          rolls: dice.topRolls,
          feed: dice.feed,
        }
      } else {
        const count = entries.length
        const baseCents = Math.floor(COIN_CENTS / count)
        const remainder = COIN_CENTS % count
        const offset = remainder > 0 ? pick(count) : 0
        for (let i = 0; i < count; i++) {
          const [key] = entries[(offset + i) % count]
          const share = baseCents + (i < remainder ? 1 : 0)
          if (share <= 0) continue
          const player = loadProfile(key)
          player.gold = Math.round(player.gold * 100 + share) / 100
          const updatedPlayer = appendActivity(player, {
            category: 'loot',
            icon: '🪙',
            title: `Tuntilöytö-arkku: +${formatCentsFi(share)}`,
            detail: count > 1 ? `Jaettu ${count} osallistujan kesken (!claim)` : 'Koko aarrearkun kolikkopotti (!claim)',
            offline: true,
          }, now)
          upsert.run(key, JSON.stringify(updatedPlayer), now)
        }
        winnerName = count === 1 ? entries[0][1] : ''
        reward = { kind: 'coin', totalCents: COIN_CENTS, shareCents: baseCents, winners: count }
      }
      const winNoticeMs = reward?.feed?.length ? Math.max(NOTICE, reward.feed.length * 1650 + 6000) : NOTICE
      s.drop = { id: d.id, name: winnerName, phase: 'won', endsAt: now + winNoticeMs, changedAt: now, entries: {}, reward }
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
      return { ok: false, status: 409, error: 'Luuttiboksi on jo käynnissä.' }
    }
    s.due = at + intervalMs()
    s.drop = { id: randomUUID(), phase: 'open', name: '', changedAt: at, endsAt: at + openMs(), entries: {}, reward: null, manual: true }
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
      s.drop = { id: randomUUID(), phase: 'open', name: '', changedAt: at, endsAt: at + openMs(), entries: {}, reward: null }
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
      d.entries[key] = label
      write(s)
      db.exec('COMMIT')
      return true
    } catch (error) {
      try { db.exec('ROLLBACK') } catch {}
      throw error
    }
  }

  /** Direct claim from an authenticated web/extension player session (same profile UUID as chat !claim -> 1 entry per account). */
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
        return { ok: false, status: 409, error: 'Aarrearkkua ei ole juuri nyt auki.' }
      }
      if (Object.hasOwn(d.entries, key)) {
        db.exec('ROLLBACK')
        return { ok: true, status: 200, alreadyClaimed: true, entries: Object.keys(d.entries).length, drop: publicState().drop }
      }
      d.entries[key] = label
      write(s)
      db.exec('COMMIT')
      return { ok: true, status: 200, alreadyClaimed: false, entries: Object.keys(d.entries).length, drop: publicState().drop }
    } catch (error) {
      try { db.exec('ROLLBACK') } catch {}
      throw error
    }
  }

  return { claim, claimByProfileKey, tick, triggerNow, publicState, note }
}
