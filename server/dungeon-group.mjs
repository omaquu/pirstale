import { biomeId, biomes, dungeonMemberFromDraft, DUNGEON_TIER_RULES, simulateTieredRun } from '../src/dungeon/simulation.mjs'
import { maxUsesForTier } from '../src/cards/equipment.mjs'
import { appendActivity, formatCentsFi } from './activity-log.mjs'

export const DUNGEON_ENTRY_CENTS = 100
export const DUNGEON_COOLDOWN_MS = 24 * 60 * 60 * 1000
export const DUNGEON_RECRUIT_MS = 5 * 60 * 1000
export const DUNGEON_RESULT_MS = 10 * 1000
export const DUNGEON_MAX_PLAYERS = 6
export const POST_ACTIVITY_BUFFER_MS = 5 * 60 * 1000

const roundGold = value => Math.round(Number(value ?? 0) * 100) / 100
const cleanName = value => String(value ?? '').replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').trim().slice(0, 25)
const defaultPick = max => Math.floor(Math.random() * max)
const defaultUuid = () => globalThis.crypto?.randomUUID?.() ?? `dg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

function formatCooldown(ms) {
  const mins = Math.max(1, Math.ceil(ms / 60000))
  const hours = Math.floor(mins / 60)
  const rem = mins % 60
  return hours > 0 ? `${hours} t ${rem} min` : `${rem} min`
}

function formatCoins(cents) {
  return new Intl.NumberFormat('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)
}

function packLabel(packId) {
  if (packId === 'usvavala') return 'Usvavala-hahmopakka'
  if (packId === 'weapons') return 'Arsenal-korttipakka'
  if (packId === 'equipment') return 'Equipment-korttipakka'
  return 'Korttipakka'
}

export function dungeonCooldownOf(profile, now) {
  const lastDungeonAt = Number.isFinite(profile?.lastDungeonAt) ? Number(profile.lastDungeonAt) : 0
  const remainingMs = lastDungeonAt > 0 ? Math.max(0, lastDungeonAt + DUNGEON_COOLDOWN_MS - now) : 0
  return { lastDungeonAt: lastDungeonAt || null, remainingMs, available: remainingMs === 0 }
}

function heroUsable(row) {
  if (!row?.hero) return false
  const cond = row.condition ?? {}
  if ((cond.repairingRounds ?? 0) > 0) return false
  const maxUses = maxUsesForTier(row.hero.tier)
  if (Number.isFinite(maxUses) && (cond.spent ?? 0) >= maxUses) return false
  return true
}

function buildMember(profileId, profile, row, fallbackName, index) {
  const draft = { ...row.draft, hero: row.hero }
  const displayName = cleanName(fallbackName || profile.player || draft.player || row.hero.name) || 'Seikkailija'
  const stats = dungeonMemberFromDraft(draft, displayName, index)
  return {
    profileId,
    name: displayName,
    heroId: row.hero.id,
    heroName: row.hero.name,
    tier: row.hero.tier,
    draft: { ...draft, player: displayName },
    stats,
  }
}

export function publicDungeonState(dungeon, now) {
  if (!dungeon) return null
  return {
    id: dungeon.id,
    phase: dungeon.phase,
    leaderId: dungeon.leaderId,
    leaderName: dungeon.leaderName,
    biome: dungeon.biome,
    biomeName: biomes[biomeId(dungeon.biome)].name,
    route: dungeon.route,
    maxTier: dungeon.maxTier,
    entryCostCents: DUNGEON_ENTRY_CENTS,
    maxPlayers: DUNGEON_MAX_PLAYERS,
    createdAt: dungeon.createdAt,
    expiresAt: dungeon.expiresAt ?? 0,
    startedAt: dungeon.startedAt ?? 0,
    endsAt: dungeon.endsAt ?? 0,
    elapsedMs: dungeon.phase === 'running' ? Math.max(0, now - (dungeon.startedAt ?? now)) : 0,
    members: (dungeon.members ?? []).map(m => ({
      profileId: m.profileId,
      name: m.name,
      heroId: m.heroId,
      heroName: m.heroName,
      tier: m.tier,
      draft: m.draft,
      stats: m.stats,
    })),
    run: dungeon.run ?? null,
    rewards: dungeon.rewards ?? null,
  }
}

async function refundAllMembers(dungeon, getProfile, setProfile, reason = 'Luolastoryhmä peruutettiin') {
  for (const member of dungeon.members ?? []) {
    const profile = await getProfile(member.profileId)
    const updated = appendActivity(
      { ...profile, gold: roundGold(profile.gold + DUNGEON_ENTRY_CENTS / 100) },
      {
        category: 'dungeon',
        icon: '🪙',
        title: `${reason} — 1,00 kultaa palautettiin`,
        detail: `${biomes[biomeId(dungeon.biome)].name} (Tier 1–${dungeon.maxTier})`,
        offline: true,
      },
    )
    await setProfile(member.profileId, updated)
  }
}

async function launchRun(dungeon, now, { getProfile, setProfile, pick = defaultPick, onNotice }) {
  const members = dungeon.members ?? []
  const roster = members.map((m, i) => dungeonMemberFromDraft(m.draft, m.name, i))
  const seed = (pick(900000) + 1000) >>> 0
  const sim = simulateTieredRun({
    seed,
    route: dungeon.route,
    biome: dungeon.biome,
    maxTier: dungeon.maxTier,
    roster,
  })
  // Lock 24-hour per-player dungeon cooldown for every participant once the run starts.
  for (const member of members) {
    const profile = await getProfile(member.profileId)
    profile.lastDungeonAt = now
    await setProfile(member.profileId, profile)
  }
  const next = {
    ...dungeon,
    phase: 'running',
    startedAt: now,
    endsAt: now + sim.totalDuration,
    rewardsGranted: false,
    rewards: null,
    run: {
      seed: sim.seed,
      route: sim.route,
      biome: sim.biome,
      maxTier: sim.maxTier,
      clearedTiers: sim.clearedTiers,
      won: sim.won,
      totalDuration: sim.totalDuration,
      chestShares: sim.chestShares,
      stages: sim.stages,
      roster,
    },
  }
  const bName = biomes[biomeId(next.biome)].name
  void Promise.resolve(onNotice?.(
    `⚔️ Luolastoretki alkoi! ${bName} (Tier 1–${next.maxTier}) · ${members.length} seikkailijaa matkassa!`,
  )).catch(() => {})
  return next
}

async function settleFinishedRun(dungeon, now, { getProfile, setProfile, pick = defaultPick, onNotice }) {
  const run = dungeon.run
  const members = dungeon.members ?? []
  let rewards = []
  if (run?.won && !dungeon.rewardsGranted) {
    const rule = DUNGEON_TIER_RULES[run.maxTier] ?? DUNGEON_TIER_RULES[1]
    for (let i = 0; i < members.length; i++) {
      const member = members[i]
      const profile = await getProfile(member.profileId)
      const chestCents = run.chestShares?.[i] ?? 0
      const totalCents = rule.rewardCoinsCents + chestCents
      profile.gold = roundGold(profile.gold + totalCents / 100)
      let packId = null
      if (rule.packChance >= 100 || pick(100) < rule.packChance) {
        packId = rule.packPool[pick(rule.packPool.length)]
        if (packId === 'equipment') {
          profile.packs = (profile.packs ?? 0) + 1
        } else {
          profile.heroPackInventory = {
            ...(profile.heroPackInventory ?? {}),
            [packId]: (profile.heroPackInventory?.[packId] ?? 0) + 1,
          }
        }
      }
      const packTxt = packId ? ` + ${packLabel(packId)}` : ''
      const bName = biomes[biomeId(run.biome)].name
      const updated = appendActivity(profile, {
        category: 'dungeon',
        icon: '🏆',
        title: `Luolasto Tier ${run.maxTier} voitettu (+${formatCentsFi(totalCents)}${packTxt})`,
        detail: `${bName} · ${members.length} pelaajan ryhmä`,
        offline: true,
      }, now)
      await setProfile(member.profileId, updated)
      rewards.push({
        profileId: member.profileId,
        name: member.name,
        coinsCents: totalCents,
        packId,
        packLabel: packId ? packLabel(packId) : null,
      })
    }
    const baseText = `🏆 Luolasto Tier ${run.maxTier} läpäisty (${members.length} pelaajaa)! Jokainen sai ${formatCoins(rule.rewardCoinsCents)}+ kolikkoa`
    const packCount = rewards.filter(r => r.packId).length
    const packNote = packCount > 0 ? ` ja ${packCount} korttipakkaa!` : '!'
    void Promise.resolve(onNotice?.(baseText + packNote)).catch(() => {})
  } else if (!run?.won && !dungeon.rewardsGranted) {
    const reached = (run?.clearedTiers ?? 0) + 1
    const bName = biomes[biomeId(run?.biome ?? dungeon.biome)].name
    for (const member of members) {
      const profile = await getProfile(member.profileId)
      const updated = appendActivity(profile, {
        category: 'dungeon',
        icon: '💀',
        title: `Luolasto päättyi tappioon (Tier ${reached}/${run?.maxTier ?? 1})`,
        detail: `${bName} · ${members.length} pelaajan ryhmä`,
        offline: true,
      }, now)
      await setProfile(member.profileId, updated)
    }
    void Promise.resolve(onNotice?.(`💀 Luolastoryhmä kaatui Tierillä ${reached}/${run?.maxTier ?? 1}.`)).catch(() => {})
  }
  return {
    ...dungeon,
    phase: 'finished',
    rewardsGranted: true,
    rewards,
    endsAt: now + DUNGEON_RESULT_MS,
  }
}

export async function reconcileDungeon(dungeon, now, helpers) {
  if (!dungeon) return { dungeon: null, changed: false }
  const resolvedHelpers = { ...helpers, pick: helpers?.pick ?? defaultPick }
  if (dungeon.phase === 'recruiting' && now >= dungeon.expiresAt) {
    if ((dungeon.members?.length ?? 0) >= DUNGEON_MAX_PLAYERS) {
      const started = await launchRun(dungeon, now, resolvedHelpers)
      return { dungeon: started, changed: true }
    }
    // Recruitment expired without a full party and leader didn't manually launch: refund 1 coin to everyone.
    await refundAllMembers(dungeon, resolvedHelpers.getProfile, resolvedHelpers.setProfile, 'Luolaston ryhmähaku umpeutui')
    void Promise.resolve(resolvedHelpers.onNotice?.('Luolastoryhmän haku päättyi vajaalla ryhmällä — 1 kolikko palautettiin kaikille osallistujille.')).catch(() => {})
    return { dungeon: null, changed: true }
  }
  if (dungeon.phase === 'running' && now >= dungeon.endsAt) {
    const finished = await settleFinishedRun(dungeon, now, resolvedHelpers)
    return { dungeon: finished, changed: true }
  }
  if (dungeon.phase === 'finished' && now >= dungeon.endsAt) {
    return { dungeon: null, changed: true }
  }
  return { dungeon, changed: false }
}

export async function handleDungeonRequest({
  method,
  input,
  actorProfile,
  requestingProfile,
  now,
  state,
  saveState,
  getProfile,
  setProfile,
  isBanned,
  pick = defaultPick,
  uuid = defaultUuid,
  onNotice,
}) {
  const helpers = { getProfile, setProfile, pick, onNotice }
  const rec = await reconcileDungeon(state.dungeon ?? null, now, helpers)
  let dungeon = rec.dungeon
  if (rec.changed) {
    state = await saveState({ ...state, dungeon }, true)
  }

  const profileKey = actorProfile ?? requestingProfile
  if (method === 'GET') {
    const profile = profileKey ? await getProfile(profileKey) : null
    return {
      status: 200,
      body: {
        now,
        dungeon: publicDungeonState(dungeon, now),
        cooldown: profile ? dungeonCooldownOf(profile, now) : null,
      },
    }
  }
  if (method !== 'POST') return { status: 405, headers: { Allow: 'GET, POST' } }
  if (!profileKey) return { status: 401, body: { error: 'Kirjaudu sisään osallistuaksesi luolastoon.' } }
  if (await isBanned?.(profileKey)) return { status: 403, body: { error: 'player_banned' } }

  const action = String(input?.action ?? '')
  const profile = await getProfile(profileKey)
  const cooldown = dungeonCooldownOf(profile, now)

  if (action === 'create') {
    if (state.round && state.round.phase !== 'IDLE') {
      return { status: 409, body: { error: 'Bossiraidi on juuri käynnissä — luolaston voi aloittaa 5 min raidin päättymisen jälkeen.' } }
    }
    if (Number.isFinite(state.lastRaidEndedAt) && now < state.lastRaidEndedAt + POST_ACTIVITY_BUFFER_MS) {
      const left = state.lastRaidEndedAt + POST_ACTIVITY_BUFFER_MS - now
      return { status: 409, body: { error: `Bossiraidi päättyi juuri — luolaston voi aloittaa ${formatCooldown(left)} kuluttua.` } }
    }
    if (dungeon && (dungeon.phase === 'recruiting' || dungeon.phase === 'running')) {
      return { status: 409, body: { error: 'Luolastoryhmä on jo käynnissä. Liity mukaan tai odota sen päättymistä.' } }
    }
    if (!cooldown.available) {
      return { status: 409, body: { error: `Luolasto-cooldown: voit osallistua kerran päivässä (jäljellä ${formatCooldown(cooldown.remainingMs)}).` } }
    }
    if (Math.round(profile.gold * 100) < DUNGEON_ENTRY_CENTS) {
      return { status: 409, body: { error: 'Luolastoon osallistuminen maksaa 1,00 kolikon.' } }
    }
    const wantedHeroId = typeof input?.heroId === 'string' ? input.heroId : profile.active
    const row = profile.heroes.find(h => h.hero.id === wantedHeroId) ?? profile.heroes[0]
    if (!row) return { status: 409, body: { error: 'Tarvitset vähintään yhden hahmokortin luolastoon.' } }
    if (!heroUsable(row)) return { status: 409, body: { error: 'Valittu hahmokortti on hajonnut tai korjaamolla.' } }

    const maxTier = Math.max(1, Math.min(3, Math.round(Number(input?.maxTier) || 1)))
    const biome = biomeId(input?.biome)
    const route = input?.route === 0 || input?.route === 2 ? input.route : 1
    profile.gold = roundGold(profile.gold - DUNGEON_ENTRY_CENTS / 100)
    await setProfile(profileKey, profile)

    const leader = buildMember(profileKey, profile, row, input?.name, 0)
    dungeon = {
      id: uuid(),
      phase: 'recruiting',
      leaderId: profileKey,
      leaderName: leader.name,
      biome,
      route,
      maxTier,
      createdAt: now,
      expiresAt: now + DUNGEON_RECRUIT_MS,
      members: [leader],
      run: null,
      rewards: null,
      rewardsGranted: false,
    }
    state = await saveState({ ...state, dungeon }, true)
    void Promise.resolve(onNotice?.(
      `⚔️ @${leader.name} etsii ryhmää luolastoon (${biomes[biome].name}, Tier 1–${maxTier})! Osallistu chattiin !join tai pelissä (maksaa 1 kolikon · 1/${DUNGEON_MAX_PLAYERS} mukana · 1×/päivä).`,
    )).catch(() => {})
    return { status: 200, body: { now, dungeon: publicDungeonState(dungeon, now), cooldown, gold: profile.gold } }
  }

  if (action === 'join') {
    if (!dungeon || dungeon.phase !== 'recruiting') {
      return { status: 409, body: { error: 'Avointa luolastoryhmää ei ole juuri nyt haussa.' } }
    }
    if (dungeon.members.some(m => m.profileId === profileKey)) {
      return { status: 409, body: { error: 'Olet jo mukana tässä luolastoryhmässä.' } }
    }
    if (dungeon.members.length >= DUNGEON_MAX_PLAYERS) {
      return { status: 409, body: { error: 'Luolastoryhmä on jo täynnä (6/6).' } }
    }
    if (!cooldown.available) {
      return { status: 409, body: { error: `Luolasto-cooldown: voit osallistua kerran päivässä (jäljellä ${formatCooldown(cooldown.remainingMs)}).` } }
    }
    if (Math.round(profile.gold * 100) < DUNGEON_ENTRY_CENTS) {
      return { status: 409, body: { error: 'Luolastoon osallistuminen maksaa 1,00 kolikon.' } }
    }
    const wantedHeroId = typeof input?.heroId === 'string' ? input.heroId : profile.active
    const row = profile.heroes.find(h => h.hero.id === wantedHeroId && heroUsable(h))
      ?? profile.heroes.find(heroUsable)
    if (!row) return { status: 409, body: { error: 'Tarvitset vähintään yhden pelikelpoisen hahmokortin luolastoon.' } }

    profile.gold = roundGold(profile.gold - DUNGEON_ENTRY_CENTS / 100)
    await setProfile(profileKey, profile)
    const member = buildMember(profileKey, profile, row, input?.name, dungeon.members.length)
    dungeon = { ...dungeon, members: [...dungeon.members, member] }
    state = await saveState({ ...state, dungeon }, true)
    if (dungeon.members.length >= DUNGEON_MAX_PLAYERS) {
      void Promise.resolve(onNotice?.(
        `⚔️ Luolastoryhmä täynnä (${DUNGEON_MAX_PLAYERS}/${DUNGEON_MAX_PLAYERS})! @${dungeon.leaderName} voi käynnistää retken heti.`,
      )).catch(() => {})
    }
    return { status: 200, body: { now, dungeon: publicDungeonState(dungeon, now), cooldown, gold: profile.gold } }
  }

  if (action === 'configure') {
    if (!dungeon || dungeon.phase !== 'recruiting') return { status: 409, body: { error: 'Asetuksia voi muuttaa vain ennen luolaston alkua.' } }
    if (dungeon.leaderId !== profileKey) return { status: 403, body: { error: 'Vain ryhmänjohtaja voi muuttaa luolaston asetuksia.' } }
    const maxTier = input?.maxTier !== undefined ? Math.max(1, Math.min(3, Math.round(Number(input.maxTier) || 1))) : dungeon.maxTier
    const biome = input?.biome !== undefined ? biomeId(input.biome) : dungeon.biome
    const route = input?.route === 0 || input?.route === 1 || input?.route === 2 ? input.route : dungeon.route
    dungeon = { ...dungeon, maxTier, biome, route }
    state = await saveState({ ...state, dungeon }, true)
    return { status: 200, body: { now, dungeon: publicDungeonState(dungeon, now), cooldown } }
  }

  if (action === 'cancel') {
    if (!dungeon || dungeon.phase !== 'recruiting') return { status: 409, body: { error: 'Peruutettavaa ryhmähakua ei ole.' } }
    if (dungeon.leaderId !== profileKey) return { status: 403, body: { error: 'Vain ryhmänjohtaja voi peruuttaa ryhmän.' } }
    await refundAllMembers(dungeon, getProfile, setProfile)
    dungeon = null
    state = await saveState({ ...state, dungeon }, true)
    const updated = await getProfile(profileKey)
    void Promise.resolve(onNotice?.('Luolastoryhmä peruutettiin ja 1 kolikko palautettiin kaikille.')).catch(() => {})
    return { status: 200, body: { now, dungeon: null, cooldown, gold: updated.gold } }
  }

  if (action === 'start') {
    if (!dungeon || dungeon.phase !== 'recruiting') return { status: 409, body: { error: 'Käynnistettävää luolastoryhmää ei ole.' } }
    if (dungeon.leaderId !== profileKey) return { status: 403, body: { error: 'Vain ryhmänjohtaja voi käynnistää luolaston.' } }
    if (state.round && state.round.phase !== 'IDLE') {
      return { status: 409, body: { error: 'Bossiraidi on käynnissä — odota raidin päättymistä ennen luolaston käynnistystä.' } }
    }
    dungeon = await launchRun(dungeon, now, helpers)
    state = await saveState({ ...state, dungeon }, true)
    const updated = await getProfile(profileKey)
    return { status: 200, body: { now, dungeon: publicDungeonState(dungeon, now), cooldown: dungeonCooldownOf(updated, now) } }
  }

  return { status: 400, body: { error: 'Tuntematon luolastotoiminto.' } }
}
