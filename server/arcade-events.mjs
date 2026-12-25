import { randomInt, randomUUID } from 'node:crypto'
import { normalizeProfile } from './workshop-core.mjs'
import { availableHeroPacks } from '../src/cards/heroPacks.mjs'
import { packHasCards } from '../src/cards/packPools.mjs'
import { normalizeClawRules, rollClawAttempt, spinWheelOfFortune } from '../src/player/arcadeMachines.mjs'
import { activeSlotMultiplier } from '../src/player/slotMachine.mjs'

const WHEEL_SPIN_MS = 7600
const WHEEL_REVEAL_MS = 5100
const CLAW_CLOSE_NOTICE_MS = 9000
const CHAT_ANNOUNCE_DELAY_MS = 10_000
const ACTIVITY_BUFFER_MS = 5 * 60 * 1000
const COMMAND_COOLDOWN_MS = 2000

const formatCoins = value => new Intl.NumberFormat('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
const displayName = name => String(name ?? '').replace(/[\r\n\t\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, 25)
const roundGold = value => Math.round(Number(value ?? 0) * 100) / 100

/**
 * Manages live OBS + chat arcade machines:
 * - Kourakone (Claw Machine, `!grab`): timed session with queue, 40/60 grab, configurable prizes,
 *   and automatic atomic coin refund for queued players who didn't get a turn before time ran out.
 * - Onnenpyörä (Wheel of Fortune, `!gamble <amount|all>`): instant wager + queued OBS Gaussian-splat wheel spin.
 */
export function createArcadeEvents({
  db,
  chat,
  profileId,
  clock = Date.now,
  rand = () => randomInt(1_000_000) / 1_000_000,
  exclude = [],
  homepageUrl = 'https://pirstale.omaquu.com/',
  chatAnnounceDelayMs = CHAT_ANNOUNCE_DELAY_MS,
  isDropActive = () => false,
} = {}) {
  const selectProfile = db.prepare('SELECT data FROM profiles WHERE id=?')
  const upsertProfile = db.prepare('INSERT INTO profiles(id,data,updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at')
  const bannedStmt = db.prepare('SELECT 1 FROM player_bans WHERE profile_id=?')
  const tableStmt = db.prepare("SELECT data FROM table_state WHERE id='main'")

  const muted = new Set(exclude.map(s => String(s).trim().toLowerCase()).filter(Boolean))
  const cooldown = new Map()

  let clawSession = null
  let wheelCurrent = null
  let nextAutoClawAt = 0
  let autoClawChecking = false
  const wheelQueue = []
  const pendingNotices = []

  function isActivityBlocked(now) {
    if (isDropActive()) return true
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

  function queueDelayedNotice(text, sendAt) {
    pendingNotices.push({ text, sendAt })
  }

  async function flushNotices(now = clock()) {
    while (pendingNotices.length > 0) {
      const idx = pendingNotices.findIndex(n => now >= n.sendAt)
      if (idx < 0) break
      const [item] = pendingNotices.splice(idx, 1)
      await chat?.send?.(item.text).catch(() => {})
    }
  }

  function readTable() {
    try {
      const raw = tableStmt.get()?.data
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }

  function readClawRules() {
    return normalizeClawRules(readTable()?.rules?.casino?.claw)
  }

  function readCasinoBoost(now = clock()) {
    const tbl = readTable()
    if (!tbl) return 1
    return activeSlotMultiplier(tbl.rules?.casino?.slotBoost, now, tbl.lastRaidWinAt).multiplier
  }

  function availablePacks() {
    const catalog = readTable()?.rules?.catalog
    return {
      usvavala: availableHeroPacks(catalog).some(p => p.id === 'usvavala'),
      weapons: packHasCards('weapons', catalog),
      equipment: packHasCards('equipment', catalog),
    }
  }

  function loadProfile(key) {
    const row = selectProfile.get(key)
    return normalizeProfile(row ? JSON.parse(row.data) : undefined)
  }

  async function resolveKey(id, provider) {
    const src = provider === 'kick' ? 'kick' : 'twitch'
    return profileId(src === 'kick' ? 'kick:' + id : String(id))
  }

  function grantRewardAtomic(key, name, reward, now) {
    if (!reward) return
    db.exec('BEGIN IMMEDIATE')
    try {
      const profile = loadProfile(key)
      const next = { ...profile, player: profile.player || name, heroPackInventory: { ...(profile.heroPackInventory ?? {}) } }
      if (reward.kind === 'usvavala' || reward.kind === 'weapons') {
        next.heroPackInventory[reward.kind] = (next.heroPackInventory[reward.kind] ?? 0) + 1
      } else if (reward.kind === 'equipment') {
        next.packs = (next.packs ?? 0) + 1
      } else if (reward.kind === 'coin') {
        const cents = Math.round((profile.gold ?? 0) * 100) + Math.max(0, Math.round(reward.cents ?? 100))
        next.gold = roundGold(cents / 100)
      }
      upsertProfile.run(key, JSON.stringify(next), now)
      db.exec('COMMIT')
    } catch (err) {
      try { db.exec('ROLLBACK') } catch {}
      throw err
    }
  }

  function refundQueuedAtomic(queueItems, now) {
    if (!queueItems.length) return []
    const byKey = new Map()
    for (const item of queueItems) {
      const cur = byKey.get(item.key) ?? { key: item.key, name: item.name, cents: 0, count: 0 }
      cur.cents += item.costCents
      cur.count += 1
      byKey.set(item.key, cur)
    }
    const refunded = []
    db.exec('BEGIN IMMEDIATE')
    try {
      for (const entry of byKey.values()) {
        const profile = loadProfile(entry.key)
        const nextCents = Math.round((profile.gold ?? 0) * 100) + entry.cents
        const next = { ...profile, player: profile.player || entry.name, gold: roundGold(nextCents / 100) }
        upsertProfile.run(entry.key, JSON.stringify(next), now)
        refunded.push({ name: entry.name, cents: entry.cents, count: entry.count })
      }
      db.exec('COMMIT')
    } catch (err) {
      try { db.exec('ROLLBACK') } catch {}
      throw err
    }
    return refunded
  }

  function scheduleClawAnnouncement(attempt) {
    if (!attempt || attempt.announced) return
    attempt.announced = true
    const sendAt = attempt.revealAt + chatAnnounceDelayMs
    if (attempt.grabbed && attempt.reward) {
      const r = attempt.reward
      const icon = r.kind === 'usvavala' ? '✨' : r.kind === 'weapons' ? '⚔️' : r.kind === 'equipment' ? '🛡️' : '🪙'
      const tail = r.kind === 'coin' ? '' : ` (${homepageUrl}play/#inventory)`
      queueDelayedNotice(`🦾🎉 @${attempt.name} nappasi Kourakoneesta palkinnon: ${icon} ${r.label}!${tail}`, sendAt)
    } else {
      queueDelayedNotice(`🦾💨 @${attempt.name}: Koura lipsahti tyhjin käsin!`, sendAt)
    }
  }

  async function advanceClaw(now = clock()) {
    if (!clawSession) return
    if (clawSession.phase === 'closed') {
      if (now >= clawSession.noticeEndsAt) clawSession = null
      return
    }

    const cur = clawSession.currentAttempt
    if (cur) {
      if (!cur.announced && now >= cur.revealAt) {
        scheduleClawAnnouncement(cur)
      }
      if (now >= cur.endsAt) {
        clawSession.currentAttempt = null
      }
    }

    if (!clawSession.currentAttempt) {
      if (now < clawSession.endsAt && clawSession.queue.length > 0) {
        const nextEntry = clawSession.queue.shift()
        const rules = readClawRules()
        const outcome = rollClawAttempt(rules, availablePacks(), rand, readCasinoBoost(now))
        if (outcome.grabbed && outcome.reward) {
          grantRewardAtomic(nextEntry.key, nextEntry.name, outcome.reward, now)
        }
        clawSession.completedCount += 1
        clawSession.currentAttempt = {
          id: nextEntry.id,
          name: nextEntry.name,
          provider: nextEntry.provider,
          startedAt: now,
          revealAt: now + Math.round(clawSession.attemptMs * 0.62),
          endsAt: now + clawSession.attemptMs,
          announced: false,
          grabbed: outcome.grabbed,
          reward: outcome.reward,
          targetX: Math.round(((rand() - 0.5) * 0.68) * 100) / 100,
          targetZ: Math.round(((rand() - 0.5) * 0.44) * 100) / 100,
        }
      } else if (now >= clawSession.endsAt) {
        const remaining = clawSession.queue.splice(0)
        const refunded = refundQueuedAtomic(remaining, now)
        clawSession.phase = 'closed'
        clawSession.refunded = refunded
        clawSession.noticeEndsAt = now + CLAW_CLOSE_NOTICE_MS
        if (refunded.length > 0) {
          const names = refunded.map(r => `@${r.name} (${formatCoins(r.cents / 100)}🪙)`).join(', ')
          await chat?.send?.(`⏱️ Kourakone sulkeutui! Aika loppui kesken — rahat palautettu niille jotka eivät ehtineet nostaa: ${names}.`).catch(() => {})
        } else {
          await chat?.send?.(`⏱️ Kourakone sulkeutui! Yhteensä ${clawSession.completedCount} nostoa.`).catch(() => {})
        }
      }
    }
  }

  function scheduleWheelAnnouncement(spin) {
    if (!spin || spin.announced || spin.preview) return
    spin.announced = true
    const sendAt = spin.revealAt + chatAnnounceDelayMs
    const bet = formatCoins(spin.betCents / 100)
    const payout = formatCoins(spin.payoutCents / 100)
    if (spin.multiplier <= 0) {
      queueDelayedNotice(`🎡💀 @${spin.name} pyöräytti Onnenpyörää (${bet}🪙) — 0× HÄVIÖ! Kaikki meni.`, sendAt)
    } else if (spin.multiplier === 1) {
      queueDelayedNotice(`🎡🤝 @${spin.name} osui 1× sektoriin — sait omat takaisin (${payout}🪙)!`, sendAt)
    } else if (spin.jackpot) {
      queueDelayedNotice(`🎡✨ JÄTTIVOITTO ${spin.label}! @${spin.name} panosti ${bet}🪙 ja voitti ${payout}🪙 Onnenpyörässä!`, sendAt)
    } else {
      queueDelayedNotice(`🎡🎉 @${spin.name} osui ${spin.label} sektoriin ja voitti ${payout}🪙 (panos ${bet}🪙)!`, sendAt)
    }
  }

  async function advanceWheel(now = clock()) {
    if (wheelCurrent) {
      if (!wheelCurrent.announced && now >= wheelCurrent.revealAt) {
        scheduleWheelAnnouncement(wheelCurrent)
      }
      if (now >= wheelCurrent.endsAt) {
        wheelCurrent = null
      }
    }
    if (!wheelCurrent && wheelQueue.length > 0) {
      const next = wheelQueue.shift()
      wheelCurrent = {
        ...next,
        startedAt: now,
        revealAt: now + WHEEL_REVEAL_MS,
        endsAt: now + WHEEL_SPIN_MS,
      }
    }
  }

  async function triggerClawNow() {
    const now = clock()
    await advanceClaw(now)
    if (clawSession && clawSession.phase === 'open') {
      return { status: 409, ok: false, error: 'Kourakone on jo käynnissä!', claw: publicClaw(now) }
    }
    const rules = readClawRules()
    const costCents = Math.max(10, Math.round(rules.costCoins * 100))
    clawSession = {
      id: randomUUID(),
      phase: 'open',
      startedAt: now,
      endsAt: now + rules.durationSeconds * 1000,
      durationSeconds: rules.durationSeconds,
      costCoins: costCents / 100,
      costCents,
      attemptMs: rules.attemptSeconds * 1000,
      grabChancePercent: rules.grabChancePercent,
      queue: [],
      currentAttempt: null,
      completedCount: 0,
      refunded: [],
      noticeEndsAt: 0,
    }
    await chat?.send?.(
      `🦾 Kourakone saapui! Hinta: ${formatCoins(costCents / 100)} kolikko · Kirjoita !grab (${rules.durationSeconds} s aikaa) — ${rules.grabChancePercent}% mahdollisuus nostaa korttipakka tai kolikko!`
    ).catch(() => {})
    return { status: 200, ok: true, claw: publicClaw(now) }
  }

  async function triggerWheelPreview() {
    const now = clock()
    const betCents = 100
    const spin = spinWheelOfFortune(betCents, rand)
    wheelQueue.push({
      id: randomUUID(),
      name: 'Testipyöräytys',
      provider: 'both',
      preview: true,
      announced: true,
      ...spin,
    })
    await advanceWheel(now)
    return { status: 200, ok: true, wheel: publicWheel(now) }
  }

  async function handleMessage({ id, name, text, provider = 'twitch' } = {}) {
    const clean = displayName(name)
    if (!id || !clean || typeof text !== 'string') return false
    const lowName = clean.toLowerCase()
    if (muted.has(lowName) || muted.has(String(id))) return false

    const trimmed = text.trim()
    if (!trimmed.startsWith('!')) return false
    const parts = trimmed.split(/\s+/)
    const cmd = parts[0].toLowerCase()
    if (!['!grab', '!koura', '!gamble', '!onnenpyörä', '!onnenpyora', '!wheel'].includes(cmd)) return false

    const key = await resolveKey(id, provider)
    if (bannedStmt.get(key)) return false
    const now = clock()
    const last = cooldown.get(key) ?? 0
    if (now - last < COMMAND_COOLDOWN_MS) return true
    cooldown.set(key, now)

    if (cmd === '!grab' || cmd === '!koura') {
      await advanceClaw(now)
      if (!clawSession || clawSession.phase !== 'open' || now >= clawSession.endsAt) {
        await chat?.send?.(`🦾 @${clean}: Kourakone ei ole tällä hetkellä auki.`).catch(() => {})
        return true
      }
      const costCents = clawSession.costCents
      let failMsg = ''
      db.exec('BEGIN IMMEDIATE')
      try {
        const profile = loadProfile(key)
        const goldCents = Math.round((profile.gold ?? 0) * 100)
        if (goldCents < costCents) {
          db.exec('ROLLBACK')
          failMsg = `🦾 @${clean}: Saldosi (${formatCoins(goldCents / 100)}🪙) ei riitä Kourakoneeseen (hinta ${formatCoins(costCents / 100)}🪙).`
        } else {
          const next = { ...profile, player: profile.player || clean, gold: roundGold((goldCents - costCents) / 100) }
          upsertProfile.run(key, JSON.stringify(next), now)
          db.exec('COMMIT')
        }
      } catch {
        try { db.exec('ROLLBACK') } catch {}
        return false
      }
      if (failMsg) {
        await chat?.send?.(failMsg).catch(() => {})
        return true
      }
      clawSession.queue.push({ id: randomUUID(), key, name: clean, provider, costCents, queuedAt: now })
      await advanceClaw(now)
      if (clawSession.queue.length > 0 && clawSession.currentAttempt?.name !== clean) {
        const pos = clawSession.queue.length
        await chat?.send?.(`🦾 @${clean} liittyi Kourakoneen jonoon (#${pos}, -${formatCoins(costCents / 100)}🪙). Jos aika loppuu ennen vuoroasi, rahat palautetaan!`).catch(() => {})
      }
      return true
    }

    if (cmd === '!gamble' || cmd === '!onnenpyörä' || cmd === '!onnenpyora' || cmd === '!wheel') {
      const arg = (parts[1] ?? '').trim().toLowerCase()
      if (!arg) {
        await chat?.send?.(`🎡 @${clean}: Kirjoita !gamble <summa> tai !gamble all — kuinka paljon haluat pelata Onnenpyörässä? (Sektorit: 0×, 2×, 3×, Jätti 5×, Super 10×)`).catch(() => {})
        return true
      }
      const isAll = arg === 'all' || arg === 'kaikki' || arg === 'max'
      let parsedCoins = 0
      if (!isAll) {
        const normalized = arg.replace(',', '.')
        parsedCoins = Number(normalized)
        if (!Number.isFinite(parsedCoins) || parsedCoins < 0.1) {
          await chat?.send?.(`🎡 @${clean}: Anna kelvollinen summa (väh. 0,10) tai kirjoita !gamble all.`).catch(() => {})
          return true
        }
      }
      let spin = null
      let errorMsg = ''
      db.exec('BEGIN IMMEDIATE')
      try {
        const profile = loadProfile(key)
        const goldCents = Math.round((profile.gold ?? 0) * 100)
        const betCents = isAll ? goldCents : Math.round(parsedCoins * 100)
        if (betCents < 1 || goldCents < 1) {
          db.exec('ROLLBACK')
          errorMsg = `🎡 @${clean}: Sinulla ei ole kolikoita Onnenpyörään! Nappaa arkku (!claim) tai !daily.`
        } else if (betCents > goldCents) {
          db.exec('ROLLBACK')
          errorMsg = `🎡 @${clean}: Saldosi (${formatCoins(goldCents / 100)}🪙) ei riitä ${formatCoins(betCents / 100)}🪙 panokseen. Kokeile !gamble all.`
        } else {
          spin = spinWheelOfFortune(betCents, rand, readCasinoBoost(now))
          const nextCents = goldCents - betCents + spin.payoutCents
          const next = { ...profile, player: profile.player || clean, gold: roundGold(nextCents / 100) }
          upsertProfile.run(key, JSON.stringify(next), now)
          db.exec('COMMIT')
        }
      } catch {
        try { db.exec('ROLLBACK') } catch {}
        return false
      }
      if (errorMsg) {
        await chat?.send?.(errorMsg).catch(() => {})
        return true
      }
      wheelQueue.push({
        id: randomUUID(),
        name: clean,
        provider,
        preview: false,
        announced: false,
        ...spin,
      })
      await advanceWheel(now)
      return true
    }

    return false
  }

  function publicClaw(now = clock()) {
    if (!clawSession) return null
    return {
      id: clawSession.id,
      phase: clawSession.phase,
      startedAt: clawSession.startedAt,
      endsAt: clawSession.endsAt,
      noticeEndsAt: clawSession.noticeEndsAt,
      costCoins: clawSession.costCoins,
      grabChancePercent: clawSession.grabChancePercent,
      queueCount: clawSession.queue.length,
      queueNames: clawSession.queue.slice(0, 5).map(q => q.name),
      completedCount: clawSession.completedCount,
      refunded: clawSession.refunded,
      currentAttempt: clawSession.currentAttempt ? {
        id: clawSession.currentAttempt.id,
        name: clawSession.currentAttempt.name,
        startedAt: clawSession.currentAttempt.startedAt,
        revealAt: clawSession.currentAttempt.revealAt,
        endsAt: clawSession.currentAttempt.endsAt,
        grabbed: clawSession.currentAttempt.grabbed,
        reward: clawSession.currentAttempt.reward,
        targetX: clawSession.currentAttempt.targetX,
        targetZ: clawSession.currentAttempt.targetZ,
      } : null,
      now,
    }
  }

  function publicWheel(now = clock()) {
    if (!wheelCurrent) return null
    return {
      id: wheelCurrent.id,
      name: wheelCurrent.name,
      startedAt: wheelCurrent.startedAt,
      revealAt: wheelCurrent.revealAt,
      endsAt: wheelCurrent.endsAt,
      betCents: wheelCurrent.betCents,
      payoutCents: wheelCurrent.payoutCents,
      sectorIndex: wheelCurrent.sectorIndex,
      multiplier: wheelCurrent.multiplier,
      label: wheelCurrent.label,
      shortLabel: wheelCurrent.shortLabel,
      jackpot: wheelCurrent.jackpot,
      queuedCount: wheelQueue.length,
      now,
    }
  }

  async function maybeAutoSpawnClaw(now) {
    if (autoClawChecking || clawSession) return
    const rules = readClawRules()
    if (rules.spawnIntervalMinutes <= 0 || rules.spawnChancePercent <= 0) {
      nextAutoClawAt = 0
      return
    }
    const intervalMs = rules.spawnIntervalMinutes * 60_000
    if (nextAutoClawAt > 0 && now < nextAutoClawAt) return
    autoClawChecking = true
    try {
      const live = typeof chat?.isLive === 'function' ? await chat.isLive().catch(() => false) : false
      if (!live) {
        nextAutoClawAt = 0
        return
      }
      if (!nextAutoClawAt) {
        nextAutoClawAt = now + intervalMs
        return
      }
      if (isActivityBlocked(now)) {
        nextAutoClawAt = now + ACTIVITY_BUFFER_MS
        return
      }
      nextAutoClawAt = now + intervalMs
      if (rand() * 100 < rules.spawnChancePercent) {
        await triggerClawNow()
      }
    } finally {
      autoClawChecking = false
    }
  }

  async function tick() {
    const now = clock()
    await advanceClaw(now)
    await advanceWheel(now)
    await flushNotices(now)
    await maybeAutoSpawnClaw(now)
  }

  return {
    handleMessage,
    triggerClawNow,
    triggerWheelPreview,
    tick,
    publicState: () => {
      const now = clock()
      return { claw: publicClaw(now), wheel: publicWheel(now) }
    },
  }
}
