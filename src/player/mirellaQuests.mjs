import { allConsumables, itemTier } from '../cards/equipment.mjs'
import { itemRarityPerk } from '../cards/rarityPerks.mjs'
import { dayMs, equipmentPack, weaponPack } from './trading.mjs'

export const MIRELLA_UNIQUE_DISCOUNT_ITEM_ID = 'ax_mirella_head'
export const MIRELLA_UNIQUE_DISCOUNT_PERCENT = 15
export const MIRELLA_SPECIAL_UNLOCK_COUNT = 3
export const MIRELLA_SPECIAL_CHANCE_PERCENT = 10
export const MIRELLA_MONTHLY_SPECIAL_CHANCE_PERCENT = 25
export const MIRELLA_SET_IDS = [
  'ax_mirella_glasses',
  'ax_mirella_tail',
  'ax_mirella_wings',
  'mirella_coat',
  'ax_mirella_head',
]

const WEEK_MS = 7 * dayMs
// Epoch offset so weekly reset lands on Monday 00:00 UTC (1970-01-01 was Thursday = +3 days)
const WEEK_OFFSET_MS = 3 * dayMs

export const questDayIndex = (now) => Math.floor(now / dayMs)
export const questNextDayAt = (now) => (questDayIndex(now) + 1) * dayMs
export const questWeekIndex = (now) => Math.floor((now + WEEK_OFFSET_MS) / WEEK_MS)
export const questNextWeekAt = (now) => (questWeekIndex(now) + 1) * WEEK_MS - WEEK_OFFSET_MS
export const questMonthIndex = (now) => {
  const d = new Date(now)
  return d.getUTCFullYear() * 12 + d.getUTCMonth()
}
export const questNextMonthAt = (now) => {
  const d = new Date(now)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
}

function qHash(text) {
  let hash = 2166136261
  for (const ch of String(text)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619)
  return hash >>> 0
}

function pickDistinct(pool, count, seed) {
  if (!pool.length) return []
  const ranked = [...pool].sort((a, b) => qHash(`${seed}:${a.id}`) - qHash(`${seed}:${b.id}`))
  return ranked.slice(0, Math.min(count, ranked.length))
}

/**
 * Checks whether the player's currently selected active hero card has an equipped item
 * granting a Mirella shop discount (e.g. Unique Mirellan kauppiaankruunu = 15%).
 * @param {any} draft
 */
export function activeMirellaShopDiscount(draft) {
  if (!draft || typeof draft !== 'object') return 0
  let best = 0
  const ids = []
  if (typeof draft.weapon === 'string' && draft.weapon) ids.push(draft.weapon)
  if (draft.parts && typeof draft.parts === 'object') {
    for (const partId of Object.values(draft.parts)) {
      if (typeof partId === 'string' && partId) ids.push(partId)
    }
  }
  for (const id of ids) {
    const pct = Number(itemRarityPerk(id)?.shopDiscountPercent ?? 0)
    if (pct > best) best = pct
  }
  return best
}

/**
 * Applies Mirella's VIP shop discount (e.g. 15%), rounded cleanly to 5-cent steps
 * and bounded by `minFloorCents` when provided to prevent buy-and-resell arbitrage.
 */
export function applyMirellaDiscountCents(priceCents, discountPercent, minFloorCents = 5) {
  const base = Math.max(1, Math.round(Number(priceCents) || 0))
  const pct = Math.max(0, Math.min(50, Number(discountPercent) || 0))
  if (pct <= 0) return base
  const raw = Math.round((base * (100 - pct)) / 100)
  const rounded = Math.max(5, Math.round(raw / 5) * 5)
  return Math.max(minFloorCents, Math.min(base, rounded))
}

export function normalizeMerchantQuestsState(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {}
  return {
    completedCount: Math.max(0, Math.floor(Number(obj.completedCount) || 0)),
    dailyClaimedDay: Number.isInteger(obj.dailyClaimedDay) ? obj.dailyClaimedDay : -1,
    weeklyClaimedWeek: Number.isInteger(obj.weeklyClaimedWeek) ? obj.weeklyClaimedWeek : -1,
    monthlyClaimedMonth: Number.isInteger(obj.monthlyClaimedMonth) ? obj.monthlyClaimedMonth : -1,
    specialClaimedIds: Array.isArray(obj.specialClaimedIds)
      ? obj.specialClaimedIds.filter((id) => typeof id === 'string' && MIRELLA_SET_IDS.includes(id))
      : [],
  }
}

const poolsByTier = () => {
  const regular = allConsumables.filter((item) => !item.questOnly)
  const byTier = { common: [], uncommon: [], rare: [], epic: [], legendary: [] }
  for (const item of regular) {
    const t = itemTier(item.id).tier
    if (t in byTier) byTier[t].push(item)
  }
  return byTier
}

const FULL_COMMON_UNCOMMON_SETS = [
  {
    name: 'Nokiverstaan sarja',
    ids: ['ax_soot_wings', 'ax_soot_head', 'ax_soot_glasses', 'ax_soot_tail'],
  },
  {
    name: 'Kuusikon sarja',
    ids: ['ax_grove_wings', 'ax_grove_head', 'ax_grove_glasses', 'ax_grove_tail'],
  },
]

function buildMirellaSpecialQuest(slot, period, seed, pools, ownedItemIds) {
  const mirellaItems = MIRELLA_SET_IDS
    .map((id) => allConsumables.find((c) => c.id === id))
    .filter(Boolean)
  const unowned = mirellaItems.filter((item) => !ownedItemIds.has(item.id))
  const candidates = unowned.length > 0 ? unowned : mirellaItems
  const rewardItem = candidates[qHash(`${seed}:mirella-item`) % candidates.length]
  const tier = itemTier(rewardItem.id).tier

  const commons = pickDistinct(pools.common, 3, `${seed}:mc`)
  const uncommons = pickDistinct(pools.uncommon, 3, `${seed}:mu`)
  const rares = pickDistinct(pools.rare, 2, `${seed}:mr`)

  /** @type {{ itemId: string, count: number }[]} */
  let requirements = []
  if (tier === 'rare') {
    requirements = [
      { itemId: commons[0].id, count: 2 },
      { itemId: commons[1].id, count: 1 },
      { itemId: uncommons[0].id, count: 2 },
    ]
  } else if (tier === 'epic') {
    requirements = [
      { itemId: commons[0].id, count: 4 },
      { itemId: uncommons[0].id, count: 3 },
    ]
  } else if (tier === 'legendary') {
    requirements = [
      { itemId: commons[0].id, count: 4 },
      { itemId: commons[1].id, count: 3 },
      { itemId: uncommons[0].id, count: 3 },
      { itemId: rares[0].id, count: 1 },
    ]
  } else {
    // Unique (Mirellan kauppiaankruunu)
    requirements = [
      { itemId: commons[0].id, count: 5 },
      { itemId: uncommons[0].id, count: 4 },
      { itemId: uncommons[1].id, count: 3 },
      { itemId: rares[0].id, count: 2 },
    ]
  }

  return {
    id: `mirella-${slot}-${period}-special-${rewardItem.id}`,
    slot,
    period,
    isMirellaSpecial: true,
    title: '✦ Mirellan salainen vaihtokauppa',
    description: `Mirella luottaa sinuun ja avaa takahuoneen kassakaapin. Toimita pyydetyt kortit saadaksesi harvinaisen ${rewardItem.label} -kortin.`,
    requirements,
    reward: {
      kind: 'item',
      itemId: rewardItem.id,
      tier,
      label: rewardItem.label,
    },
  }
}

function buildDailyQuest(day, seed, pools) {
  const variant = qHash(`${seed}:daily-v`) % 3

  if (variant === 0) {
    const reqItems = pickDistinct(pools.common, 3, `${seed}:d3c`)
    const packId = qHash(`${seed}:dpack`) % 2 === 0 ? equipmentPack.id : weaponPack.id
    return {
      id: `mirella-daily-${day}-3common`,
      slot: 'daily',
      period: day,
      isMirellaSpecial: false,
      title: 'Päivän kolmen kortin toimitus',
      description: 'Toimita Mirellalle kolme eri Common-korttia. Vastineeksi saat täyden korttipakan!',
      requirements: reqItems.map((item) => ({ itemId: item.id, count: 1 })),
      reward: {
        kind: 'pack',
        packId,
        count: 1,
        label: packId === equipmentPack.id ? 'Equipment-pakka' : 'Arsenal-pakka',
      },
    }
  }

  if (variant === 1) {
    const set = FULL_COMMON_UNCOMMON_SETS[qHash(`${seed}:dset`) % FULL_COMMON_UNCOMMON_SETS.length]
    return {
      id: `mirella-daily-${day}-set`,
      slot: 'daily',
      period: day,
      isMirellaSpecial: false,
      title: `Kokoelmatilaus: ${set.name}`,
      description: `Mirella etsii täyttä ${set.name} -settiä. Toimita kaikki neljä korttia ja saat Usvavala-korttipakan!`,
      requirements: set.ids.map((itemId) => ({ itemId, count: 1 })),
      reward: {
        kind: 'pack',
        packId: 'usvavala',
        count: 1,
        label: 'Usvavala-korttipakka',
      },
    }
  }

  const commons = pickDistinct(pools.common, 2, `${seed}:d2c`)
  const uncommons = pickDistinct(pools.uncommon, 1, `${seed}:d1u`)
  const rewardItem = pickDistinct(pools.rare, 1, `${seed}:drare`)[0]
  return {
    id: `mirella-daily-${day}-rare`,
    slot: 'daily',
    period: day,
    isMirellaSpecial: false,
    title: 'Puodin harvinaisuusvaihto',
    description: 'Tyhjennä varastostasi tavallisia kortteja ja vaihda ne suoraan Rare-tason korttiin.',
    requirements: [
      { itemId: commons[0].id, count: 2 },
      { itemId: commons[1].id, count: 1 },
      { itemId: uncommons[0].id, count: 1 },
    ],
    reward: {
      kind: 'item',
      itemId: rewardItem.id,
      tier: 'rare',
      label: rewardItem.label,
    },
  }
}

function buildWeeklyQuest(week, seed, pools) {
  const variant = qHash(`${seed}:weekly-v`) % 3

  if (variant === 0) {
    const common = pickDistinct(pools.common, 1, `${seed}:w4c`)[0]
    const uncommon = pickDistinct(pools.uncommon, 1, `${seed}:w3u`)[0]
    const rewardItem = pickDistinct(pools.epic, 1, `${seed}:wepic`)[0]
    return {
      id: `mirella-weekly-${week}-epic`,
      slot: 'weekly',
      period: week,
      isMirellaSpecial: false,
      title: 'Viikon suurtilaus (Epic)',
      description: 'Mirella tarvitsee ison erän peruskortteja. Toimita vaaditut kappaleet ja ansaitse Epic-tason kortti!',
      requirements: [
        { itemId: common.id, count: 4 },
        { itemId: uncommon.id, count: 3 },
      ],
      reward: {
        kind: 'item',
        itemId: rewardItem.id,
        tier: 'epic',
        label: rewardItem.label,
      },
    }
  }

  if (variant === 1) {
    const commons = pickDistinct(pools.common, 2, `${seed}:w2c`)
    const uncommon = pickDistinct(pools.uncommon, 1, `${seed}:w2u`)[0]
    return {
      id: `mirella-weekly-${week}-packs`,
      slot: 'weekly',
      period: week,
      isMirellaSpecial: false,
      title: 'Viikon keräilijäerä (2× Pakka)',
      description: 'Kerää Mirellalle suurempi korttierä ja lunasta palkkioksi kaksi Usvavala-korttipakkaa!',
      requirements: [
        { itemId: commons[0].id, count: 3 },
        { itemId: commons[1].id, count: 3 },
        { itemId: uncommon.id, count: 2 },
      ],
      reward: {
        kind: 'pack',
        packId: 'usvavala',
        count: 2,
        label: '2× Usvavala-korttipakka',
      },
    }
  }

  const commons = pickDistinct(pools.common, 2, `${seed}:wleg-c`)
  const uncommons = pickDistinct(pools.uncommon, 2, `${seed}:wleg-u`)
  const rewardItem = pickDistinct(pools.legendary, 1, `${seed}:wleg`)[0]
  return {
    id: `mirella-weekly-${week}-legendary`,
    slot: 'weekly',
    period: week,
    isMirellaSpecial: false,
    title: 'Viikon mestarihaaste (Legendary)',
    description: 'Mirellan harvinaisin viikkotilaus: kerää runsas erä yleisiä kortteja ja vaihda ne Legendary-korttiin!',
    requirements: [
      { itemId: commons[0].id, count: 4 },
      { itemId: commons[1].id, count: 4 },
      { itemId: uncommons[0].id, count: 3 },
      { itemId: uncommons[1].id, count: 2 },
    ],
    reward: {
      kind: 'item',
      itemId: rewardItem.id,
      tier: 'legendary',
      label: rewardItem.label,
    },
  }
}

function buildMonthlyQuest(month, seed, pools) {
  const variant = qHash(`${seed}:monthly-v`) % 2

  if (variant === 0) {
    const commons = pickDistinct(pools.common, 2, `${seed}:mleg-c`)
    const uncommons = pickDistinct(pools.uncommon, 2, `${seed}:mleg-u`)
    const rare = pickDistinct(pools.rare, 1, `${seed}:mleg-r`)[0]
    const rewardItem = pickDistinct(pools.legendary, 1, `${seed}:mleg`)[0]
    return {
      id: `mirella-monthly-${month}-legendary`,
      slot: 'monthly',
      period: month,
      isMirellaSpecial: false,
      title: 'Kuukauden aarreholvi (Legendary)',
      description: 'Mirellan kuukauden suurtavoite: kerää mittava erä perus- ja harvinaiskortteja ja lunasta Legendary-tason huippukortti!',
      requirements: [
        { itemId: commons[0].id, count: 6 },
        { itemId: commons[1].id, count: 5 },
        { itemId: uncommons[0].id, count: 4 },
        { itemId: uncommons[1].id, count: 4 },
        { itemId: rare.id, count: 2 },
      ],
      reward: {
        kind: 'item',
        itemId: rewardItem.id,
        tier: 'legendary',
        label: rewardItem.label,
      },
    }
  }

  const commons = pickDistinct(pools.common, 2, `${seed}:mpack-c`)
  const uncommons = pickDistinct(pools.uncommon, 2, `${seed}:mpack-u`)
  const rare = pickDistinct(pools.rare, 1, `${seed}:mpack-r`)[0]
  return {
    id: `mirella-monthly-${month}-packs`,
    slot: 'monthly',
    period: month,
    isMirellaSpecial: false,
    title: 'Kuukauden suurpaketti (4× Pakka)',
    description: 'Toimita Mirellalle kuukauden keräilyerä ja nappaa palkkioksi peräti neljä Usvavala-korttipakkaa!',
    requirements: [
      { itemId: commons[0].id, count: 5 },
      { itemId: commons[1].id, count: 5 },
      { itemId: uncommons[0].id, count: 4 },
      { itemId: uncommons[1].id, count: 3 },
      { itemId: rare.id, count: 1 },
    ],
    reward: {
      kind: 'pack',
      packId: 'usvavala',
      count: 4,
      label: '4× Usvavala-korttipakka',
    },
  }
}

/**
 * Builds the player's current Daily, Weekly, and Monthly Mirella quests with live stock progress & claim status.
 */
export function buildMirellaQuests(profileKey, now, rawQuestState, gearStock = {}, ownedItemIds = new Set()) {
  const state = normalizeMerchantQuestsState(rawQuestState)
  const day = questDayIndex(now)
  const week = questWeekIndex(now)
  const month = questMonthIndex(now)
  const pools = poolsByTier()
  const specialUnlocked = state.completedCount >= MIRELLA_SPECIAL_UNLOCK_COUNT

  const makeSlot = (slot) => {
    const period = slot === 'daily' ? day : slot === 'weekly' ? week : month
    const claimed = slot === 'daily'
      ? state.dailyClaimedDay === day
      : slot === 'weekly'
        ? state.weeklyClaimedWeek === week
        : state.monthlyClaimedMonth === month
    const resetsAt = slot === 'daily'
      ? questNextDayAt(now)
      : slot === 'weekly'
        ? questNextWeekAt(now)
        : questNextMonthAt(now)
    const seed = `${profileKey}:${slot}:${period}`
    // Freeze the special roll on period + unlocked threshold so completing one quest doesn't retroactively rewrite an already-shown unclaimed slot
    const specialSeed = `${profileKey}:special:${slot}:${period}`
    const specialChance = slot === 'monthly' ? MIRELLA_MONTHLY_SPECIAL_CHANCE_PERCENT : MIRELLA_SPECIAL_CHANCE_PERCENT
    const rolledSpecial = specialUnlocked && (qHash(specialSeed) % 100) < specialChance
    const base = rolledSpecial
      ? buildMirellaSpecialQuest(slot, period, seed, pools, ownedItemIds)
      : slot === 'daily'
        ? buildDailyQuest(day, seed, pools)
        : slot === 'weekly'
          ? buildWeeklyQuest(week, seed, pools)
          : buildMonthlyQuest(month, seed, pools)

    const enrichedRequirements = base.requirements.map((req) => {
      const meta = allConsumables.find((c) => c.id === req.itemId)
      const owned = Math.max(0, Math.floor(Number(gearStock?.[req.itemId] ?? 0)))
      return {
        itemId: req.itemId,
        label: meta?.label ?? req.itemId,
        tier: itemTier(req.itemId).tier,
        count: req.count,
        owned,
        satisfied: owned >= req.count,
      }
    })
    const canClaim = !claimed && enrichedRequirements.every((r) => r.satisfied)

    return {
      ...base,
      claimed,
      canClaim,
      resetsAt,
      requirements: enrichedRequirements,
    }
  }

  return {
    completedCount: state.completedCount,
    specialUnlocked,
    specialUnlockTarget: MIRELLA_SPECIAL_UNLOCK_COUNT,
    specialChancePercent: MIRELLA_SPECIAL_CHANCE_PERCENT,
    monthlySpecialChancePercent: MIRELLA_MONTHLY_SPECIAL_CHANCE_PERCENT,
    daily: makeSlot('daily'),
    weekly: makeSlot('weekly'),
    monthly: makeSlot('monthly'),
  }
}
