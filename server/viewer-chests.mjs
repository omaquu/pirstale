import { randomInt, randomUUID } from 'node:crypto'
import { normalizeProfile } from './workshop-core.mjs'
import { normalizeOverlayRules } from '../src/cards/gameRules.mjs'
import { availableHeroPacks } from '../src/cards/heroPacks.mjs'
import { packHasCards } from '../src/cards/packPools.mjs'
import { raidBosses } from '../src/cards/raidBosses.mjs'

export const MAX_PERSONAL_CHESTS = 3
export const FOUND_ALERT_MS = 10000
export const OPEN_ITEM_MS = 3000
export const OPEN_BASE_MS = 4500
const ACTIVE_CHATTER_MS = 30 * 60 * 1000
const COMMAND_COOLDOWN_MS = 3000
const ACTIVITY_BUFFER_MS = 5 * 60 * 1000

const formatCoins = value => new Intl.NumberFormat('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
const displayName = name => String(name ?? '').replace(/[\r\n\t\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, 25)

export function createViewerChests({
  db,
  chat,
  profileId,
  clock = Date.now,
  pick = randomInt,
  exclude = [],
  homepageUrl = 'https://omaquu.github.io/pirstale/',
} = {}) {
  const selectProfile = db.prepare('SELECT data FROM profiles WHERE id=?')
  const upsertProfile = db.prepare('INSERT INTO profiles(id,data,updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at')
  const bannedStmt = db.prepare('SELECT 1 FROM player_bans WHERE profile_id=?')
  const tableStmt = db.prepare("SELECT data FROM table_state WHERE id='main'")

  const muted = new Set(exclude.map(s => String(s).trim().toLowerCase()).filter(Boolean))
  const activeChatters = new Map() // key -> { id, name, provider, seenAt }
  const commandCooldown = new Map() // key -> lastAt
  const alertQueue = [] // queued OBS chest alerts (found / opened)
  let currentAlert = null
  let nextRandomDropAt = 0
  let nextPromoAt = 0
  let ticking = false

  function readTable() {
    try {
      const raw = tableStmt.get()?.data
      return raw ? JSON.parse(raw) : null
    } catch { return null }
  }

  function overlayRules() {
    return normalizeOverlayRules(readTable()?.rules?.overlay)
  }

  function catalogRules() {
    return readTable()?.rules?.catalog
  }

  function isActivityBlocked(now) {
    const tbl = readTable()
    if (!tbl) return false
    const round = tbl.round
    if (round && round.phase && round.phase !== 'IDLE') return true
    if (Number.isFinite(tbl.lastRaidEndedAt) && now < tbl.lastRaidEndedAt + ACTIVITY_BUFFER_MS) return true
    const dg = tbl.dungeon
    if (dg && ['recruiting', 'running', 'finished'].includes(dg.phase)) return true
    if (Number.isFinite(tbl.lastDungeonEndedAt) && now < tbl.lastDungeonEndedAt + ACTIVITY_BUFFER_MS) return true
    return false
  }

  function resolveKey(id, provider) {
    const src = provider === 'kick' ? 'kick' : 'twitch'
    return profileId(src === 'kick' ? 'kick:' + id : String(id))
  }

  function loadProfile(key) {
    const row = selectProfile.get(key)
    return normalizeProfile(row ? JSON.parse(row.data) : undefined)
  }

  function enqueueAlert(alert) {
    const now = clock()
    advanceAlertQueue(now)
    if (!currentAlert) {
      currentAlert = { ...alert, changedAt: now, endsAt: now + alert.durationMs }
    } else if (alertQueue.length < 12) {
      alertQueue.push(alert)
    }
  }

  function advanceAlertQueue(now) {
    if (currentAlert && currentAlert.endsAt <= now) {
      currentAlert = null
    }
    if (!currentAlert && alertQueue.length > 0) {
      const next = alertQueue.shift()
      currentAlert = { ...next, changedAt: now, endsAt: now + next.durationMs }
    }
  }

  function publicAlert() {
    const now = clock()
    advanceAlertQueue(now)
    if (!currentAlert) return null
    const { durationMs: _d, ...pub } = currentAlert
    return pub
  }

  function rollSingleChestLoot() {
    const rules = catalogRules()
    const roll = pick(100)
    const usvavalaOk = availableHeroPacks(rules).some(p => p.id === 'usvavala')
    if (roll < 8 && usvavalaOk) {
      return { kind: 'usvavala', packId: 'usvavala', label: 'Usvavala-hahmopakka' }
    }
    if (roll < 25 && packHasCards('weapons', rules)) {
      return { kind: 'weapons', packId: 'weapons', label: 'Arsenal-korttipakka' }
    }
    if (roll < 45 && packHasCards('equipment', rules)) {
      return { kind: 'equipment', packId: 'equipment', label: 'Equipment-korttipakka' }
    }
    const coinTier = pick(100)
    const cents = coinTier < 45 ? 25 : coinTier < 80 ? 50 : coinTier < 95 ? 75 : 100
    return { kind: 'coin', cents, label: `${formatCoins(cents / 100)} kolikkoa` }
  }

  function awardChestTo(key, name, provider = 'twitch') {
    const now = clock()
    const clean = displayName(name) || 'Seikkailija'
    if (bannedStmt.get(key)) return { ok: false, error: 'Pelaaja on estetty.' }
    let nextCount = 0
    db.exec('BEGIN IMMEDIATE')
    try {
      const profile = loadProfile(key)
      const current = profile.personalChests ?? 0
      if (current >= MAX_PERSONAL_CHESTS) {
        db.exec('ROLLBACK')
        return { ok: false, full: true, chests: current, error: 'Pelaajalla on jo 3/3 arkkua.' }
      }
      nextCount = current + 1
      upsertProfile.run(key, JSON.stringify({ ...profile, player: profile.player || clean, personalChests: nextCount }), now)
      db.exec('COMMIT')
    } catch (err) {
      try { db.exec('ROLLBACK') } catch {}
      throw err
    }
    enqueueAlert({
      id: randomUUID(),
      kind: 'found',
      name: clean,
      provider,
      chests: nextCount,
      maxChests: MAX_PERSONAL_CHESTS,
      items: [],
      durationMs: FOUND_ALERT_MS,
    })
    return { ok: true, name: clean, chests: nextCount, maxChests: MAX_PERSONAL_CHESTS }
  }

  async function triggerRandomChest({ testFallback = false } = {}) {
    const now = clock()
    // Prune stale chatters
    for (const [k, info] of activeChatters) {
      if (now - info.seenAt > ACTIVE_CHATTER_MS) activeChatters.delete(k)
    }
    const candidates = new Map()
    for (const [key, info] of activeChatters) {
      candidates.set(key, info)
    }
    if (typeof chat?.roster === 'function') {
      try {
        const list = await chat.roster()
        for (const row of list ?? []) {
          const clean = displayName(row?.name)
          if (!clean || muted.has(clean.toLowerCase()) || muted.has(String(row.id))) continue
          const key = await resolveKey(row.id, row.provider || 'twitch')
          if (!candidates.has(key)) candidates.set(key, { id: String(row.id), name: clean, provider: row.provider || 'twitch' })
        }
      } catch { /* roster optional */ }
    }

    const eligible = []
    for (const [key, info] of candidates) {
      if (bannedStmt.get(key)) continue
      const profile = loadProfile(key)
      if ((profile.personalChests ?? 0) < MAX_PERSONAL_CHESTS) {
        eligible.push({ key, ...info })
      }
    }

    if (!eligible.length) {
      if (!testFallback) return { ok: false, status: 404, error: 'Ei aktiivisia katsojia, joilla olisi tilaa arkulle (<3/3).' }
      // Admin preview/test trigger: show a 10s visual alert even if chat is empty
      enqueueAlert({
        id: randomUUID(),
        kind: 'found',
        name: 'Katsoja',
        provider: 'twitch',
        chests: 1,
        maxChests: MAX_PERSONAL_CHESTS,
        items: [],
        durationMs: FOUND_ALERT_MS,
      })
      return { ok: true, status: 200, previewOnly: true, alert: publicAlert() }
    }

    const chosen = eligible[pick(eligible.length)]
    const awarded = awardChestTo(chosen.key, chosen.name, chosen.provider)
    if (!awarded.ok) return { ok: false, status: 409, error: awarded.error }
    const msg = `📦 @${awarded.name} LÖYSI ARKUN! (${awarded.chests}/${MAX_PERSONAL_CHESTS}) Kirjoita !open avataksesi tai avaa selaimessa: ${homepageUrl}play/#inventory`
    try { await chat?.send?.(msg) } catch {}
    return { ok: true, status: 200, winner: awarded.name, chests: awarded.chests, alert: publicAlert() }
  }

  function openChestsByKey(key, fallbackName = 'Seikkailija', provider = 'twitch') {
    const now = clock()
    if (bannedStmt.get(key)) return { ok: false, status: 403, error: 'Pelaaja on estetty.' }
    let items = []
    let display = displayName(fallbackName) || 'Seikkailija'
    let updatedProfile = null
    db.exec('BEGIN IMMEDIATE')
    try {
      const profile = loadProfile(key)
      const count = profile.personalChests ?? 0
      if (count <= 0) {
        db.exec('ROLLBACK')
        return { ok: false, status: 409, count: 0, error: 'Sinulla ei ole avaamattomia arkkuja (0/3).' }
      }
      display = displayName(fallbackName || profile.player) || 'Seikkailija'
      let addCents = 0
      let addEquipPacks = 0
      const heroPacks = { ...(profile.heroPackInventory ?? {}) }
      for (let i = 0; i < count; i++) {
        const loot = rollSingleChestLoot()
        items.push(loot)
        if (loot.kind === 'coin') addCents += loot.cents
        else if (loot.kind === 'equipment') addEquipPacks += 1
        else if (loot.kind === 'weapons') heroPacks.weapons = (heroPacks.weapons ?? 0) + 1
        else if (loot.kind === 'usvavala') heroPacks.usvavala = (heroPacks.usvavala ?? 0) + 1
      }
      updatedProfile = {
        ...profile,
        player: profile.player || display,
        personalChests: 0,
        gold: Math.round(((profile.gold ?? 0) * 100 + addCents)) / 100,
        packs: (profile.packs ?? 0) + addEquipPacks,
        heroPackInventory: heroPacks,
      }
      upsertProfile.run(key, JSON.stringify(updatedProfile), now)
      db.exec('COMMIT')
    } catch (err) {
      try { db.exec('ROLLBACK') } catch {}
      throw err
    }
    const durationMs = OPEN_BASE_MS + items.length * OPEN_ITEM_MS
    enqueueAlert({
      id: randomUUID(),
      kind: 'opened',
      name: display,
      provider,
      count: items.length,
      items,
      durationMs,
    })
    return {
      ok: true,
      status: 200,
      name: display,
      count: items.length,
      items,
      gold: updatedProfile.gold,
      personalChests: 0,
      alert: publicAlert(),
    }
  }

  function formatBossStatus(now) {
    const tbl = readTable()
    if (!tbl) return '⚔️ Bossiraidi: käynnissä pian! Katso tilanne: ' + homepageUrl + 'play/#battle'
    const round = tbl.round
    const activeId = round?.bossId || tbl.bossId
    const bossName = raidBosses[activeId]?.name || activeId || 'Bossi'
    if (round && round.phase === 'PLAY_CARD') {
      const secs = Math.max(0, Math.ceil((round.phaseEndsAt - now) / 1000))
      return `⚔️ ${bossName} on saapunut! Valitse korttisi ${secs}s kuluessa: ${homepageUrl}play/#battle`
    }
    if (round && round.phase === 'REVEAL_AND_BATTLE') {
      return `🔥 Taistelu ${bossName}a vastaan on juuri käynnissä!`
    }
    const nextHour = Math.floor(now / 3600000) + 1
    const mins = Math.max(1, Math.ceil((nextHour * 3600000 - now) / 60000))
    return `⏳ Seuraava bossiraidi saapuu noin ${mins} min kuluttua! Liity valmiiksi: ${homepageUrl}play/#battle`
  }

  async function handleMessage({ id, name, text, provider = 'twitch' }) {
    const clean = displayName(name)
    if (!id || !clean || typeof text !== 'string') return false
    const lowName = clean.toLowerCase()
    if (muted.has(lowName) || muted.has(String(id))) return false
    const key = await resolveKey(id, provider)
    const now = clock()
    activeChatters.set(key, { id: String(id), name: clean, provider, seenAt: now })

    const trimmed = text.trim()
    if (!trimmed.startsWith('!')) return false
    const cmd = trimmed.split(/\s+/)[0].toLowerCase()
    if (!['!chests', '!arkut', '!open', '!avaa', '!gold', '!kolikot', '!rahat', '!balance', '!kortit', '!stats', '!boss', '!raid', '!pirstale', '!komennot', '!help'].includes(cmd)) {
      return false
    }
    if (bannedStmt.get(key)) return false
    const last = commandCooldown.get(key) ?? 0
    if (now - last < COMMAND_COOLDOWN_MS) return false
    commandCooldown.set(key, now)

    if (cmd === '!chests' || cmd === '!arkut') {
      const profile = loadProfile(key)
      const count = profile.personalChests ?? 0
      const msg = count > 0
        ? `📦 @${clean}: ${count}/${MAX_PERSONAL_CHESTS} avaamatonta arkkua — kirjoita !open avataksesi kaikki!`
        : `📦 @${clean}: 0/${MAX_PERSONAL_CHESTS} avaamatonta arkkua.`
      await chat?.send?.(msg).catch(() => {})
      return true
    }

    if (cmd === '!open' || cmd === '!avaa') {
      const res = openChestsByKey(key, clean, provider)
      if (!res.ok) {
        await chat?.send?.(`📦 @${clean}: ${res.error}`).catch(() => {})
        return true
      }
      const summary = res.items.map(it => {
        if (it.kind === 'coin') return `🪙 ${it.label}`
        if (it.kind === 'usvavala') return `✨ ${it.label}`
        if (it.kind === 'weapons') return `⚔️ ${it.label}`
        return `🛡️ ${it.label}`
      }).join(' + ')
      const verb = res.count === 1 ? 'avasi laatikon' : `avasi ${res.count} arkkua`
      await chat?.send?.(`🎁 @${clean} ${verb}: ${summary}! (${homepageUrl}play/#inventory)`).catch(() => {})
      return true
    }

    if (cmd === '!gold' || cmd === '!kolikot' || cmd === '!rahat' || cmd === '!balance') {
      const profile = loadProfile(key)
      await chat?.send?.(`🪙 @${clean}: ${formatCoins(profile.gold ?? 0)} kolikkoa.`).catch(() => {})
      return true
    }

    if (cmd === '!kortit' || cmd === '!stats') {
      const profile = loadProfile(key)
      const heroes = profile.heroes?.length ?? 0
      const extraPacks = Object.values(profile.heroPackInventory ?? {}).reduce((a, b) => a + Number(b || 0), 0)
      const totalPacks = (profile.packs ?? 0) + extraPacks
      const chests = profile.personalChests ?? 0
      await chat?.send?.(`🃏 @${clean}: ${heroes} hahmokorttia · ${totalPacks} korttipakkaa · ${chests}/${MAX_PERSONAL_CHESTS} arkkua · ${formatCoins(profile.gold ?? 0)} kolikkoa.`).catch(() => {})
      return true
    }

    if (cmd === '!boss' || cmd === '!raid') {
      await chat?.send?.(formatBossStatus(now)).catch(() => {})
      return true
    }

    if (cmd === '!pirstale' || cmd === '!komennot' || cmd === '!help') {
      await chat?.send?.(`⚔️ Pirstale: ${homepageUrl} · Komennot: !claim, !open, !chests, !gold, !kortit, !boss, !join`).catch(() => {})
      return true
    }

    return false
  }

  async function tick() {
    if (ticking) return
    ticking = true
    try {
      const now = clock()
      advanceAlertQueue(now)
      const rules = overlayRules()
      const chestIntervalMs = (rules.randomChestIntervalMinutes ?? 25) * 60000
      const promoIntervalMs = (rules.promoIntervalMinutes ?? 150) * 60000
      if (chestIntervalMs <= 0 && promoIntervalMs <= 0) return

      const live = typeof chat?.isLive === 'function' ? await chat.isLive().catch(() => false) : false
      if (!live) {
        nextRandomDropAt = 0
        nextPromoAt = 0
        return
      }

      if (chestIntervalMs > 0) {
        if (!nextRandomDropAt) {
          nextRandomDropAt = now + chestIntervalMs
        } else if (now >= nextRandomDropAt && !isActivityBlocked(now)) {
          nextRandomDropAt = now + chestIntervalMs
          await triggerRandomChest({ testFallback: false }).catch(() => {})
        }
      }

      if (promoIntervalMs > 0) {
        if (!nextPromoAt) {
          nextPromoAt = now + promoIntervalMs
        } else if (now >= nextPromoAt) {
          nextPromoAt = now + promoIntervalMs
          const promo = `⚔️ Pelaa Pirstaletta selaimessa ja kerää Usvavala-kortteja: ${homepageUrl} · Komennot: !claim, !open, !chests, !gold, !join`
          await chat?.send?.(promo).catch(() => {})
        }
      }
    } finally {
      ticking = false
    }
  }

  return {
    handleMessage,
    triggerRandomChest,
    awardChestTo,
    openChestsByKey,
    publicAlert,
    tick,
  }
}
