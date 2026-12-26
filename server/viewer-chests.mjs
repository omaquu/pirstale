import { randomInt, randomUUID } from 'node:crypto'
import { normalizeProfile } from './workshop-core.mjs'
import { normalizeOverlayRules } from '../src/cards/gameRules.mjs'
import { availableHeroPacks } from '../src/cards/heroPacks.mjs'
import { packHasCards } from '../src/cards/packPools.mjs'
import { raidBosses } from '../src/cards/raidBosses.mjs'
import { shopStock } from '../src/player/trading.mjs'
import { allConsumables, freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { createCardProvenance, tiers } from '../src/cards/heroes.mjs'
import { usvavala, usvaPack } from '../src/cards/usvavala.mjs'

export const MAX_PERSONAL_CHESTS = 3
export const FOUND_ALERT_MS = 10000
export const OPEN_ITEM_MS = 3000
export const OPEN_BASE_MS = 4500
const ACTIVE_CHATTER_MS = 30 * 60 * 1000
const COMMAND_COOLDOWN_MS = 3000
const ACTIVITY_BUFFER_MS = 5 * 60 * 1000
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000
const DAILY_CENTS = 25
const DUEL_TTL_MS = 2 * 60 * 1000
const REPAIR_COST_PER_USE = 0.1

const formatCoins = value => new Intl.NumberFormat('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
const displayName = name => String(name ?? '').replace(/[\r\n\t\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, 25)
const roundGold = value => Math.round(Number(value ?? 0) * 100) / 100
function formatDuration(ms) {
  const mins = Math.max(1, Math.ceil(ms / 60000))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? `${h} t ${m} min` : `${m} min`
}

export function createViewerChests({
  db,
  chat,
  profileId,
  clock = Date.now,
  pick = randomInt,
  exclude = [],
  homepageUrl = 'https://pirstale.omaquu.com/',
  isDropActive = () => false,
  openPack = null,
  lockedHeroes = () => new Set(),
} = {}) {
  const selectProfile = db.prepare('SELECT data FROM profiles WHERE id=?')
  const selectAllProfiles = db.prepare('SELECT id, data FROM profiles')
  const upsertProfile = db.prepare('INSERT INTO profiles(id,data,updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at')
  const bannedStmt = db.prepare('SELECT 1 FROM player_bans WHERE profile_id=?')
  const tableStmt = db.prepare("SELECT data FROM table_state WHERE id='main'")

  const muted = new Set(exclude.map(s => String(s).trim().toLowerCase()).filter(Boolean))
  const activeChatters = new Map() // key -> { id, name, provider, seenAt }
  const commandCooldown = new Map() // key -> lastAt
  const pendingDuels = new Map() // targetLower -> { challengerKey, challengerName, targetKey, targetName, wagerCents, expiresAt }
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
    if (!currentAlert && !isDropActive()) {
      currentAlert = { ...alert, changedAt: now, endsAt: now + alert.durationMs }
    } else if (alertQueue.length < 12) {
      alertQueue.push(alert)
    }
  }

  function advanceAlertQueue(now) {
    if (currentAlert && currentAlert.endsAt <= now) {
      currentAlert = null
    }
    if (!currentAlert && alertQueue.length > 0 && !isDropActive()) {
      const next = alertQueue.shift()
      currentAlert = { ...next, changedAt: now, endsAt: now + next.durationMs }
    }
  }

  async function noteActivity({ id, name, provider = 'twitch' } = {}) {
    if (!id) return
    const clean = displayName(name)
    if (!clean) return
    const lowName = clean.toLowerCase()
    if (muted.has(lowName) || muted.has(String(id))) return
    const key = await resolveKey(id, provider)
    activeChatters.set(key, { id: String(id), name: clean, provider: provider === 'kick' ? 'kick' : 'twitch', seenAt: clock() })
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
    const cents = coinTier < 36 ? 100 : coinTier < 66 ? 150 : coinTier < 84 ? 200 : coinTier < 94 ? 250 : 300
    return { kind: 'coin', cents, label: cents === 100 ? '1 kulta' : `${formatCoins(cents / 100)} kultaa` }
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

    const pool = [...eligible]
    while (pool.length > 0) {
      const idx = pick(pool.length)
      const [chosen] = pool.splice(idx, 1)
      const awarded = awardChestTo(chosen.key, chosen.name, chosen.provider)
      if (awarded.ok) {
        const msg = `📦 @${awarded.name} LÖYSI ARKUN! (${awarded.chests}/${MAX_PERSONAL_CHESTS}) Kirjoita !open avataksesi tai avaa selaimessa: ${homepageUrl}play/#inventory`
        try { await chat?.send?.(msg) } catch {}
        return { ok: true, status: 200, winner: awarded.name, chests: awarded.chests, alert: publicAlert() }
      }
      if (!awarded.full) continue
    }
    if (testFallback) {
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
    return { ok: false, status: 404, error: 'Ei aktiivisia katsojia, joilla olisi tilaa arkulle (<3/3).' }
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
    const revealEv = activeId === 'mimic' ? round?.timeline?.find(e => e.kind === 'mimic_reveal') : null
    const mimicRevealed = activeId === 'mimic' && round?.phase === 'REVEAL_AND_BATTLE' && revealEv
      ? now >= (round.startedAt ?? 0) + (revealEv.atMs ?? 0)
      : false
    const disguisedAsJackpot = activeId === 'jackpot' || (activeId === 'mimic' && !mimicRevealed)
    const bossName = disguisedAsJackpot ? 'Onnenpotti' : (raidBosses[activeId]?.name || activeId || 'Bossi')
    if (round && round.phase === 'PLAY_CARD') {
      const secs = Math.max(0, Math.ceil((round.phaseEndsAt - now) / 1000))
      if (disguisedAsJackpot) {
        return `🎰 Onnenpotti on saapunut! Kirjoita !join tai valitse korttisi ${secs}s kuluessa: ${homepageUrl}play/#battle`
      }
      return `⚔️ ${bossName} on saapunut! Valitse korttisi ${secs}s kuluessa: ${homepageUrl}play/#battle`
    }
    if (round && round.phase === 'REVEAL_AND_BATTLE') {
      if (disguisedAsJackpot) return '🎰 Onnenpotti pyörii parhaillaan!'
      return `🔥 Taistelu ${bossName}a vastaan on juuri käynnissä!`
    }
    const nextHour = Math.floor(now / 3600000) + 1
    const mins = Math.max(1, Math.ceil((nextHour * 3600000 - now) / 60000))
    return `⏳ Seuraava bossiraidi saapuu noin ${mins} min kuluttua! Liity valmiiksi: ${homepageUrl}play/#battle`
  }

  function claimStarterChest(key, name, provider = 'twitch') {
    if (bannedStmt.get(key)) return { granted: false, banned: true }
    const clean = displayName(name) || 'Seikkailija'
    const now = clock()
    const commons = usvavala.filter(h => h.tier === 0)
    if (!commons.length) return { granted: false }
    db.exec('BEGIN IMMEDIATE')
    let grantedRow = null
    try {
      const profile = loadProfile(key)
      if (profile.starterChestClaimed || (profile.heroes?.length ?? 0) > 0) {
        db.exec('ROLLBACK')
        return { granted: false }
      }
      const chosen = commons[pick(commons.length)]
      const hero = {
        id: randomUUID(),
        name: chosen.name,
        tier: 0,
        prefix: pick(12),
        suffix: pick(12),
        skill: '',
        affinity: chosen.affinity,
        packId: 'usvavala',
        provenance: createCardProvenance(clean, now, 'Starter-arkku'),
      }
      const cond = { ...freshCondition }
      grantedRow = {
        hero,
        draft: { ...starterDraft, player: clean, background: usvaPack.background, hero },
        condition: cond,
      }
      const next = {
        ...profile,
        player: profile.player || clean,
        starterChestClaimed: true,
        heroes: [grantedRow],
        active: hero.id,
        condition: cond,
      }
      upsertProfile.run(key, JSON.stringify(next), now)
      db.exec('COMMIT')
    } catch {
      try { db.exec('ROLLBACK') } catch {}
      return { granted: false }
    }
    if (grantedRow) {
      alertQueue.push({
        id: randomUUID(),
        kind: 'opened',
        name: clean,
        provider,
        count: 1,
        items: [{ kind: 'usvavala', packId: 'usvavala', label: `Starter-arkku: ${grantedRow.hero.name} (Common)` }],
        durationMs: 6500,
      })
      advanceAlertQueue(now)
    }
    return { granted: true, row: grantedRow, hero: grantedRow.hero }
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
    const parts = trimmed.split(/\s+/)
    const cmd = parts[0].toLowerCase()
    const known = [
      '!chests', '!arkut', '!open', '!avaa', '!pack', '!pakka', '!openpack', '!avaapakka',
      '!gold', '!kolikot', '!rahat', '!balance',
      '!kortit', '!stats', '!boss', '!raid', '!pirstale', '!komennot', '!help',
      '!top', '!leaderboard', '!rikkaimmat', '!daily', '!päivä', '!shop', '!kauppa',
      '!repair', '!korjaa', '!duel', '!kaksintaistelu', '!accept', '!hyväksy',
    ]
    if (!known.includes(cmd)) {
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

    if (cmd === '!pack' || cmd === '!pakka' || cmd === '!openpack' || cmd === '!avaapakka') {
      const profile = loadProfile(key)
      const inv = profile.heroPackInventory ?? {}
      const arg = (parts[1] ?? '').toLowerCase()
      const heroPacks = availableHeroPacks(catalogRules())
      const heroPackIds = new Set(heroPacks.map(p => p.id))
      const candidates = []
      if (arg) {
        if (arg === 'usvavala' || arg === 'hahmo' || arg === 'hero') candidates.push({ packId: 'usvavala', isHeroPack: true, label: 'Usvavala-pakan' })
        else if (arg === 'weapons' || arg === 'arsenal' || arg === 'ase' || arg === 'aseet') candidates.push({ packId: 'weapons', isHeroPack: false, label: 'Arsenal-pakan' })
        else if (arg === 'equipment' || arg === 'varuste' || arg === 'varusteet') candidates.push({ packId: 'equipment', isHeroPack: false, label: 'Equipment-pakan' })
        else {
          for (const hp of heroPacks) {
            if (hp.id === arg) candidates.push({ packId: hp.id, isHeroPack: true, label: `${hp.name}-pakan` })
          }
        }
      } else {
        for (const hp of heroPacks) {
          if ((inv[hp.id] ?? 0) > 0) candidates.push({ packId: hp.id, isHeroPack: true, label: `${hp.name}-pakan` })
        }
        if ((inv.weapons ?? 0) > 0) candidates.push({ packId: 'weapons', isHeroPack: false, label: 'Arsenal-pakan' })
        if ((profile.packs ?? 0) > 0) candidates.push({ packId: 'equipment', isHeroPack: false, label: 'Equipment-pakan' })
        for (const [id, count] of Object.entries(inv)) {
          if (Number(count) > 0 && !candidates.some(c => c.packId === id)) {
            candidates.push({ packId: id, isHeroPack: heroPackIds.has(id), label: `${id}-pakan` })
          }
        }
      }
      const chosen = candidates.find(c => c.packId === 'equipment' ? (profile.packs ?? 0) > 0 : (inv[c.packId] ?? 0) > 0)
      if (!chosen) {
        const msg = arg
          ? `🃏 @${clean}: Sinulla ei ole avaamattomia "${arg}"-korttipakkoja! Tarkista pakkasi: !kortit`
          : `🃏 @${clean}: Sinulla ei ole avaamattomia korttipakkoja! Nappaa arkku (!claim) tai käy kaupassa: ${homepageUrl}play/#shop`
        await chat?.send?.(msg).catch(() => {})
        return true
      }
      if (typeof openPack !== 'function') {
        await chat?.send?.(`🃏 @${clean}: Korttipakkojen avaaminen chatista ei ole käytössä tässä tilassa. Avaa selaimessa: ${homepageUrl}play/#inventory`).catch(() => {})
        return true
      }
      const res = await openPack({ key, name: clean, packId: chosen.packId, isHeroPack: chosen.isHeroPack })
      if (!res || res.status !== 200) {
        const errText = res?.body?.error || 'Pakan avaaminen epäonnistui — kokeile selaimessa.'
        await chat?.send?.(`🃏 @${clean}: ${errText}`).catch(() => {})
        return true
      }
      const drawnParts = []
      const heroesDrawn = res.body?.characterLoot ? [res.body.characterLoot] : (Array.isArray(res.body?.characterLoots) ? res.body.characterLoots : [])
      for (const h of heroesDrawn) {
        const tierLabel = tiers[h.tier]?.label ?? ''
        drawnParts.push(`✨ ${h.name}${tierLabel ? ` (${tierLabel})` : ''}`)
      }
      const gearIds = Array.isArray(res.body?.loot) ? res.body.loot : []
      if (gearIds.length) {
        const labels = gearIds.map(id => allConsumables.find(item => item.id === id)?.label ?? id)
        drawnParts.push(labels.join(', '))
      }
      const summary = drawnParts.length ? drawnParts.join(' + ') : 'uusia kortteja'
      await chat?.send?.(`🃏 @${clean} avasi ${chosen.label}: ${summary}! (${homepageUrl}play/#inventory)`).catch(() => {})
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

    if (cmd === '!top' || cmd === '!leaderboard' || cmd === '!rikkaimmat') {
      const rows = []
      for (const row of selectAllProfiles.all()) {
        if (bannedStmt.get(row.id)) continue
        try {
          const p = JSON.parse(row.data)
          const g = roundGold(p?.gold ?? 0)
          const pname = displayName(p?.player)
          if (pname && g > 0) rows.push({ name: pname, gold: g })
        } catch {}
      }
      rows.sort((a, b) => b.gold - a.gold)
      const top5 = rows.slice(0, 5)
      const msg = top5.length
        ? `🏆 Top 5 kolikot: ${top5.map((r, i) => `${i + 1}. ${r.name} (${formatCoins(r.gold)}🪙)`).join(' · ')}`
        : '🏆 Ei vielä kolikoita tilastoissa — nappaa arkku komennolla !claim!'
      await chat?.send?.(msg).catch(() => {})
      return true
    }

    if (cmd === '!daily' || cmd === '!päivä') {
      let msg = ''
      db.exec('BEGIN IMMEDIATE')
      try {
        const profile = loadProfile(key)
        const lastDaily = Number(profile.lastDailyAt ?? 0)
        if (lastDaily > 0 && now < lastDaily + DAILY_COOLDOWN_MS) {
          db.exec('ROLLBACK')
          msg = `⏳ @${clean}: Olet jo lunastanut päiväbonuksen! Seuraava ${formatDuration(lastDaily + DAILY_COOLDOWN_MS - now)} kuluttua.`
        } else {
          const nextGold = roundGold((profile.gold ?? 0) + DAILY_CENTS / 100)
          upsertProfile.run(key, JSON.stringify({ ...profile, player: profile.player || clean, gold: nextGold, lastDailyAt: now }), now)
          db.exec('COMMIT')
          msg = `🪙 @${clean} lunasti päiväbonuksen: +${formatCoins(DAILY_CENTS / 100)} kolikkoa! (Saldo: ${formatCoins(nextGold)}🪙)`
        }
      } catch {
        try { db.exec('ROLLBACK') } catch {}
        return false
      }
      await chat?.send?.(msg).catch(() => {})
      return true
    }

    if (cmd === '!shop' || cmd === '!kauppa') {
      const profile = loadProfile(key)
      const stock = shopStock(now, profile.shopPurchases, catalogRules())
      const list = (stock?.offers ?? []).map(o => `${o.title} (${formatCoins((o.priceCents ?? 0) / 100)}🪙, ${o.left} jälj.)`).join(' · ')
      const msg = list
        ? `🛒 Päivän kauppa (@${clean}): ${list} → ${homepageUrl}play/#shop`
        : `🛒 Kauppa: ${homepageUrl}play/#shop`
      await chat?.send?.(msg).catch(() => {})
      return true
    }

    if (cmd === '!repair' || cmd === '!korjaa') {
      let msg = ''
      db.exec('BEGIN IMMEDIATE')
      try {
        const profile = loadProfile(key)
        const locked = lockedHeroes(key)
        const heroes = (profile.heroes ?? []).filter(r => !locked.has(r.hero.id))
        if (!heroes.length) {
          db.exec('ROLLBACK')
          msg = `🔧 @${clean}: Sinulla ei ole vielä hahmokortteja korjattavaksi.`
        } else {
          const activeHero = heroes.find(r => r.hero?.id === profile.active)
          const target = (activeHero && (activeHero.condition?.spent ?? 0) > 0)
            ? activeHero
            : heroes.find(r => (r.condition?.spent ?? 0) > 0) ?? activeHero ?? heroes[0]
          const spent = Math.max(0, Number(target.condition?.spent ?? 0))
          if (spent <= 0) {
            db.exec('ROLLBACK')
            msg = `🔧 @${clean}: Korttisi (${target.hero.name}) on jo täydessä kunnossa!`
          } else if ((target.condition?.repairingRounds ?? 0) > 0) {
            db.exec('ROLLBACK')
            msg = `🔧 @${clean}: Kortti (${target.hero.name}) on jo korjauksessa.`
          } else {
            const cost = roundGold(spent * REPAIR_COST_PER_USE)
            const curGold = roundGold(profile.gold ?? 0)
            if (curGold + 0.0001 < cost) {
              db.exec('ROLLBACK')
              msg = `🔧 @${clean}: Korjaus (${target.hero.name}) maksaa ${formatCoins(cost)}🪙, saldosi on ${formatCoins(curGold)}🪙.`
            } else {
              const nextGold = roundGold(Math.max(0, curGold - cost))
              const nextCond = { ...target.condition, wounds: 0, fallen: false, spent: 0, repairingRounds: 0, repairingTotal: 0 }
              const nextHeroes = profile.heroes.map(r => (r.hero.id === target.hero.id ? { ...r, condition: nextCond } : r))
              const nextProfile = {
                ...profile,
                player: profile.player || clean,
                gold: nextGold,
                condition: profile.active === target.hero.id ? nextCond : profile.condition,
                heroes: nextHeroes,
              }
              upsertProfile.run(key, JSON.stringify(nextProfile), now)
              db.exec('COMMIT')
              msg = `🔧 @${clean} korjasi kortin ${target.hero.name} (${formatCoins(cost)}🪙 · saldo ${formatCoins(nextGold)}🪙)!`
            }
          }
        }
      } catch {
        try { db.exec('ROLLBACK') } catch {}
        return false
      }
      await chat?.send?.(msg).catch(() => {})
      return true
    }

    if (cmd === '!duel' || cmd === '!kaksintaistelu') {
      const targetRaw = (parts[1] ?? '').replace(/^@/, '').trim()
      if (!targetRaw) {
        await chat?.send?.(`⚔️ Käyttö: !duel @käyttäjä <panos> (esim. !duel @Nimi 1)`).catch(() => {})
        return true
      }
      const targetLower = targetRaw.toLowerCase()
      if (targetLower === lowName) {
        await chat?.send?.(`⚔️ @${clean}: Et voi haastaa itseäsi!`).catch(() => {})
        return true
      }
      const wagerRaw = parts[2] ? Number(parts[2].replace(',', '.')) : 1
      if (!Number.isFinite(wagerRaw) || wagerRaw < 0.25 || wagerRaw > 50) {
        await chat?.send?.(`⚔️ @${clean}: Panoksen tulee olla 0,25–50,00 kolikkoa.`).catch(() => {})
        return true
      }
      const wagerCents = Math.round(wagerRaw * 100)
      const challenger = loadProfile(key)
      if (Math.round((challenger.gold ?? 0) * 100) < wagerCents) {
        await chat?.send?.(`⚔️ @${clean}: Saldosi (${formatCoins(challenger.gold ?? 0)}🪙) ei riitä ${formatCoins(wagerCents / 100)}🪙 panokseen.`).catch(() => {})
        return true
      }
      // Find target display name from active chatters or profiles
      let targetDisplay = targetRaw
      let targetKey = null
      for (const [ck, info] of activeChatters) {
        if (info.name.toLowerCase() === targetLower) { targetDisplay = info.name; targetKey = ck; break }
      }
      if (!targetKey) {
        for (const row of selectAllProfiles.all()) {
          try {
            const p = JSON.parse(row.data)
            if (typeof p?.player === 'string' && p.player.toLowerCase() === targetLower) {
              targetDisplay = p.player; targetKey = row.id; break
            }
          } catch {}
        }
      }
      pendingDuels.set(targetLower, {
        challengerKey: key,
        challengerName: clean,
        targetKey,
        targetName: targetDisplay,
        wagerCents,
        expiresAt: now + DUEL_TTL_MS,
      })
      await chat?.send?.(`⚔️ @${clean} haastoi @${targetDisplay} kaksintaisteluun (${formatCoins(wagerCents / 100)}🪙)! @${targetDisplay}: kirjoita !accept 2 min kuluessa.`).catch(() => {})
      return true
    }

    if (cmd === '!accept' || cmd === '!hyväksy') {
      const challenge = pendingDuels.get(lowName)
      if (!challenge || challenge.expiresAt <= now) {
        pendingDuels.delete(lowName)
        await chat?.send?.(`⚔️ @${clean}: Sinulla ei ole avointa kaksintaisteluhaastetta.`).catch(() => {})
        return true
      }
      if (challenge.challengerKey === key) return false
      pendingDuels.delete(lowName)
      let msg = ''
      db.exec('BEGIN IMMEDIATE')
      try {
        const p1 = loadProfile(challenge.challengerKey)
        const p2 = loadProfile(key)
        const g1 = Math.round((p1.gold ?? 0) * 100)
        const g2 = Math.round((p2.gold ?? 0) * 100)
        if (g1 < challenge.wagerCents) {
          db.exec('ROLLBACK')
          msg = `⚔️ Haaste peruuntui: @${challenge.challengerName} kolikot eivät enää riittäneet.`
        } else if (g2 < challenge.wagerCents) {
          db.exec('ROLLBACK')
          msg = `⚔️ @${clean}: Saldosi (${formatCoins(g2 / 100)}🪙) ei riitä ${formatCoins(challenge.wagerCents / 100)}🪙 panokseen.`
        } else {
          const bonus = (id, p) => lockedHeroes(id).has(p.active) ? 0
            : Number(p.heroes?.find(r => r.hero?.id === p.active)?.hero?.tier ?? 0) * 3
          const b1 = bonus(challenge.challengerKey,p1)
          const b2 = bonus(key,p2)
          let r1 = pick(100) + 1 + b1
          let r2 = pick(100) + 1 + b2
          if (r1 === r2) r1 += 1
          const p1Wins = r1 > r2
          const nextG1 = roundGold((g1 + (p1Wins ? challenge.wagerCents : -challenge.wagerCents)) / 100)
          const nextG2 = roundGold((g2 + (p1Wins ? -challenge.wagerCents : challenge.wagerCents)) / 100)
          upsertProfile.run(challenge.challengerKey, JSON.stringify({ ...p1, player: p1.player || challenge.challengerName, gold: nextG1 }), now)
          upsertProfile.run(key, JSON.stringify({ ...p2, player: p2.player || clean, gold: nextG2 }), now)
          db.exec('COMMIT')
          const winnerName = p1Wins ? challenge.challengerName : clean
          const loserName = p1Wins ? clean : challenge.challengerName
          const winScore = p1Wins ? r1 : r2
          const loseScore = p1Wins ? r2 : r1
          msg = `⚔️ Kaksintaistelu: @${winnerName} (🎲${winScore}) voitti @${loserName} (🎲${loseScore}) ja nappasi ${formatCoins(challenge.wagerCents / 100)}🪙!`
        }
      } catch {
        try { db.exec('ROLLBACK') } catch {}
        return false
      }
      await chat?.send?.(msg).catch(() => {})
      return true
    }

    if (cmd === '!pirstale' || cmd === '!komennot' || cmd === '!help') {
      await chat?.send?.(`⚔️ Pirstale: ${homepageUrl} · Komennot: !claim, !open, !pack, !chests, !grab, !gamble, !gold, !daily, !top, !duel, !shop, !repair, !kortit, !boss, !join`).catch(() => {})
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
    noteActivity,
    triggerRandomChest,
    awardChestTo,
    openChestsByKey,
    claimStarterChest,
    publicAlert,
    tick,
  }
}