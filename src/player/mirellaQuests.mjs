import { allConsumables, itemTier } from '../cards/equipment.mjs'
import { itemRarityPerk } from '../cards/rarityPerks.mjs'
import { dayMs, equipmentPack, weaponPack } from './trading.mjs'

export const MIRELLA_UNIQUE_DISCOUNT_ITEM_ID = 'ax_mirella_head'
export const MIRELLA_UNIQUE_DISCOUNT_PERCENT = 15
export const MIRELLA_SPECIAL_UNLOCK_COUNT = 3
export const MIRELLA_SPECIAL_CHANCE_PERCENT = 10
export const MIRELLA_MONTHLY_SPECIAL_CHANCE_PERCENT = 25
export const MIRELLA_FAVOR_MAX = 100
export const MIRELLA_FAVOR_DECAY_PER_DAY = 6
export const MIRELLA_FAVOR_QUEST_GAIN = {
  flash: 8,
  daily: 14,
  weekly: 22,
  monthly: 32,
  global: 35,
}
export const MIRELLA_SET_IDS = [
  'ax_mirella_glasses',
  'ax_mirella_tail',
  'ax_mirella_wings',
  'mirella_coat',
  'ax_mirella_head',
]

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const WEEK_MS = 7 * dayMs
export const MIRELLA_FAVOR_DECAY_GRACE_MS = 24 * HOUR_MS
export const GLOBAL_QUEST_MAX_AGE_MS = 30 * dayMs
// Epoch offset so weekly reset lands on Monday 00:00 UTC (1970-01-01 was Thursday = +3 days)
const WEEK_OFFSET_MS = 3 * dayMs

export const questHourIndex = (now) => Math.floor(now / HOUR_MS)
export const questNextHourAt = (now) => (questHourIndex(now) + 1) * HOUR_MS

/**
 * Deterministic hourly flash-quest active window: spawns once every hour
 * with a 15–25 minute completion window.
 */
export function flashQuestWindow(profileKey, hour) {
  const seed = `${profileKey}:flash:${hour}`
  const durationMinutes = 15 + (qHash(`${seed}:dur`) % 11) // 15..25 min
  const maxOffset = 60 - durationMinutes
  const startOffsetMinutes = qHash(`${seed}:start`) % (maxOffset + 1)
  const startAt = hour * HOUR_MS + startOffsetMinutes * MINUTE_MS
  const endAt = startAt + durationMinutes * MINUTE_MS
  return { startAt, endAt, durationMinutes }
}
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

function pickOne(list, seed) {
  return list[qHash(seed) % list.length]
}

const QUEST_HEROES = [
  'Tiivi', 'Kaiku', 'Sointu', 'Halla', 'Kajo', 'Vaski',
  'Saraste', 'Lumo', 'Talo', 'Aava', 'Sara', 'Raita',
]

const QUESTLINE_NAMES = {
  flash: [
    'Kiiretilaus: Areenahuolto',
    'Hätäapu: Sumun reunalla',
    'Pikatoimitus: Rikkoutunut varuste',
    'Kultavaakan pikapyyntö',
    'Pikahälytys: Kadonnut kappale',
  ],
  daily: [
    'Usvasataman täydennys',
    'Puodin aamuinventaario',
    'Varustehuollon arki',
    'Kätkön tarvikekuljetus',
    'Mirellan vaihtopöytä',
  ],
  weekly: [
    'Kultavaakan suurtilaus',
    'Usvavalan varustekarnevaali',
    'Myrskymeren huoltolinja',
    'Harvinaisuuksien metsästys',
    'Kilta-arkiston täydennys',
  ],
  monthly: [
    'Kuunvalon mestariurakka',
    'Mirellan aarreholvin kutsu',
    'Suurkauppiaan kunniatehtävä',
    'Pirstalen legendaarinen keräily',
  ],
  special: [
    'Mirellan salainen vaihtokauppa',
    'Takahuoneen kultainen sopimus',
    'Luottoasiakkaan erikoispyyntö',
  ],
  global: [
    'Pirstalen Suuri Kilpajuoksu',
    'Mirellan Maailmanlaajuinen Kutsu',
    'Aarreholvin Ensimmäinen Lunastaja',
    'Usvavalan Suuri Varustekeräys',
  ],
}

function buildDynamicLore(slot, seed, firstItemLabel, secondItemLabel) {
  const hero = pickOne(QUEST_HEROES, `${seed}:lore-hero`)
  const hero2 = pickOne(QUEST_HEROES.filter((h) => h !== hero), `${seed}:lore-hero2`)
  const item1 = firstItemLabel || 'varuste'
  const item2 = secondItemLabel || 'lisäkortti'

  if (slot === 'flash') {
    const lines = [
      `Kiire! ${hero} rikkoi korttinsa (${item1}) juuri ennen bossiraidia ja tarvitsee korvaavan kappaleen heti!`,
      `${hero} juoksi äsken ovesta sisään paniikissa — ${item1} katosi sumuun! Jos tuot pyydetyt kortit ajoissa, kaivan sinulle mysteeripalkinnon.`,
      `Sain äsken hätäviestin areenalta: ${hero} ja ${hero2} jäivät pulaan ilman ${item1} -korttia. Ehditkö toimittaa nämä ennen kuin aika loppuu?`,
      `Pikahaaste! Yksi vakiokävijä jätti ${item1} -tilauksen tiskille ja lupasi vaihtaa sen takahuoneen mysteeriyllätykseen.`,
      `${hero} hajotti varusteensa viime kierroksella ja tarvitsee heti apua (${item1} & ${item2}). Aikaa on vain hetki!`,
    ]
    return pickOne(lines, `${seed}:lore-flash`)
  }

  if (slot === 'daily') {
    const lines = [
      `${hero} kävi aamulla puodilla kyselemässä ${item1} -korttia — hyllyni on täysin tyhjä, autatko täydentämään?`,
      `Viime bossitaistelu kulutti ryhmän varusteet loppuun. ${hero} pyysi varaamaan ${item1} -kortteja seuraavaa kierrosta varten.`,
      `${hero} pudotti varusteensa Myrskymeren laiturilta, ja nyt minulla on tilaus päällä (${item1}). Vastineeksi saat kunnon palkinnon!`,
      `Puodin takahuone kaipaa tuoreita kortteja vaihtoon — varsinkin ${item1} on ollut tänään kovassa kysynnässä.`,
      `${hero} ja ${hero2} valmistautuvat illan raidiin ja tarvitsevat nämä kortit pikaisesti matkaan.`,
    ]
    return pickOne(lines, `${seed}:lore-daily`)
  }

  if (slot === 'weekly') {
    const lines = [
      `Tällä viikolla Usvasataman seikkailijat haalivat varusteita urakalla — ${hero} varasi jo koko erän (${item1}), jos saan nämä kasaan.`,
      `Kuulin huhua, että seuraava bossi on tavallista kovempi. ${hero} kokoaa ryhmälle varustepinoa ja pyysi minua hankkimaan nämä kortit.`,
      `Keräilijäkilta teki viikkotilauksen, jossa korostuu erityisesti ${item1} sekä ${item2}. Korvaan vaivan avokätisesti!`,
      `${hero} rikkoi puolet varusteistaan kokeillessaan uutta strategiaa — nyt tarvitaan isompi viikkotäydennys kätköön.`,
    ]
    return pickOne(lines, `${seed}:lore-weekly`)
  }

  if (slot === 'monthly') {
    const lines = [
      `Kuukauden suurin haaste: ${hero} ja koko Usvavalan joukko rakentavat uutta aarrevarastoa. Vain sitkeimmät keräilijät saavat tämän kasaan!`,
      `Olen kerännyt koko kuukauden ajan harvinaisinta palkintoa holviini — tuo tämä massiivinen tilaus (${item1} ym.), niin se on sinun.`,
      `Koko Pirstalen puoti kohisee tästä kuukausitilauksesta. ${hero} lupasi tarjota nimikkokierroksen sille, joka saa erän täyteen.`,
    ]
    return pickOne(lines, `${seed}:lore-monthly`)
  }

  // special
  const lines = [
    `Olet osoittanut luotettavuutesi, ja avaan nyt oman yksityiskokoelmani lukot. ${hero} ei edes tiedä näiden olemassaolosta.`,
    `Tämä kortti kuuluu henkilökohtaiseen sarjaani — pidän siitä kiinni kynsin hampain, mutta juuri sinun kanssasi teen poikkeuksen.`,
    `Kuiskaan tämän hiljaa: takahuoneen samettirasiassa odottaa oma erikoiskorttini. Tuo nämä minulle, niin vaihdamme.`,
  ]
  return pickOne(lines, `${seed}:lore-special`)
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
  const rawFavor = obj.favor
  const favor = rawFavor !== undefined && rawFavor !== null && Number.isFinite(Number(rawFavor))
    ? Math.max(0, Math.min(MIRELLA_FAVOR_MAX, Math.round(Number(rawFavor))))
    : null
  return {
    completedCount: Math.max(0, Math.floor(Number(obj.completedCount) || 0)),
    favor,
    favorUpdatedAt: Number.isFinite(Number(obj.favorUpdatedAt)) ? Math.max(0, Math.floor(Number(obj.favorUpdatedAt))) : 0,
    lastQuestAt: Number.isFinite(Number(obj.lastQuestAt)) ? Math.max(0, Math.floor(Number(obj.lastQuestAt))) : 0,
    flashClaimedHour: Number.isInteger(obj.flashClaimedHour) ? obj.flashClaimedHour : -1,
    flashRevealedHour: Number.isInteger(obj.flashRevealedHour) ? obj.flashRevealedHour : -1,
    flashRevealedItemId: typeof obj.flashRevealedItemId === 'string' ? obj.flashRevealedItemId : null,
    flashRevealedPackId: typeof obj.flashRevealedPackId === 'string' ? obj.flashRevealedPackId : null,
    flashRevealedPackCount: Math.max(0, Math.floor(Number(obj.flashRevealedPackCount) || 0)),
    dailyClaimedDay: Number.isInteger(obj.dailyClaimedDay) ? obj.dailyClaimedDay : -1,
    weeklyClaimedWeek: Number.isInteger(obj.weeklyClaimedWeek) ? obj.weeklyClaimedWeek : -1,
    monthlyClaimedMonth: Number.isInteger(obj.monthlyClaimedMonth) ? obj.monthlyClaimedMonth : -1,
    specialClaimedIds: Array.isArray(obj.specialClaimedIds)
      ? obj.specialClaimedIds.filter((id) => typeof id === 'string' && MIRELLA_SET_IDS.includes(id))
      : [],
  }
}

/**
 * Computes live Mirella Favor (0–100) accounting for inactivity decay when the player skips quests.
 * Completing quests resets the 24h grace period; buying/selling boosts favor without stopping quest-inactivity decay.
 */
export function computeMirellaFavor(rawQuestState, now = Date.now()) {
  const state = normalizeMerchantQuestsState(rawQuestState)
  const stored = state.favor === null
    ? Math.min(MIRELLA_FAVOR_MAX, state.completedCount * 20)
    : state.favor
  const decayClockStart = state.lastQuestAt > 0
    ? state.lastQuestAt
    : (state.favorUpdatedAt > 0 ? state.favorUpdatedAt : now)
  const graceEnd = decayClockStart + MIRELLA_FAVOR_DECAY_GRACE_MS
  const decayWindowStart = Math.max(state.favorUpdatedAt || decayClockStart, graceEnd)
  const decayMs = Math.max(0, now - decayWindowStart)
  const decayStepMs = Math.round(dayMs / MIRELLA_FAVOR_DECAY_PER_DAY) // 4h per -1 favor
  const decayedPoints = Math.floor(decayMs / decayStepMs)
  const favor = Math.max(0, Math.min(MIRELLA_FAVOR_MAX, stored - decayedPoints))
  const isDecaying = favor > 0 && now >= graceEnd
  return {
    favor,
    maxFavor: MIRELLA_FAVOR_MAX,
    isDecaying,
    decayPerDay: MIRELLA_FAVOR_DECAY_PER_DAY,
    graceEndsAt: graceEnd,
  }
}

/**
 * Applies a Mirella Favor change (+delta from quests, buying, or selling) on top of the live decayed value.
 */
export function applyMirellaFavorDelta(rawQuestState, delta, now = Date.now(), { isQuest = false } = {}) {
  const state = normalizeMerchantQuestsState(rawQuestState)
  const current = computeMirellaFavor(state, now)
  const nextFavor = Math.max(0, Math.min(MIRELLA_FAVOR_MAX, current.favor + Math.round(Number(delta) || 0)))
  return {
    ...state,
    favor: nextFavor,
    favorUpdatedAt: now,
    lastQuestAt: isQuest ? now : state.lastQuestAt,
  }
}

/**
 * Scales Mirella special collection chances smoothly from 0% up to the max caps (10% daily/weekly, 25% monthly, 1% flash)
 * based on current Mirella Favor (0–100).
 */
export function mirellaSpecialChancesForFavor(favor) {
  const ratio = Math.max(0, Math.min(MIRELLA_FAVOR_MAX, Number(favor) || 0)) / MIRELLA_FAVOR_MAX
  return {
    dailyPercent: Number((ratio * MIRELLA_SPECIAL_CHANCE_PERCENT).toFixed(1)),
    weeklyPercent: Number((ratio * MIRELLA_SPECIAL_CHANCE_PERCENT).toFixed(1)),
    monthlyPercent: Number((ratio * MIRELLA_MONTHLY_SPECIAL_CHANCE_PERCENT).toFixed(1)),
    flashPercent: Number((ratio * 1.0).toFixed(2)),
  }
}

/**
 * Picks a Mirella exclusive set item using true rarity weights so Unique (Mirellan kauppiaankruunu)
 * remains genuinely Unique-rare (~1.0% of special rolls, never guaranteed just by owning other set items).
 */
export function pickWeightedMirellaItem(seed, ownedItemIds = new Set(), { minTier = 'rare' } = {}) {
  const mirellaItems = MIRELLA_SET_IDS
    .map((id) => allConsumables.find((c) => c.id === id))
    .filter(Boolean)
  const byTier = { rare: [], epic: [], legendary: [], unique: [] }
  for (const item of mirellaItems) {
    const t = itemTier(item.id).tier
    if (t in byTier) byTier[t].push(item)
  }

  const roll = qHash(`${seed}:mirella-tier`) % 10000
  let chosenTier = 'rare'
  if (minTier === 'epic') {
    // Global Mirella exclusive roll: 78.0% Epic | 20.5% Legendary | 1.5% Unique
    chosenTier = roll < 7800 ? 'epic' : roll < 9850 ? 'legendary' : 'unique'
  } else {
    // Standard Mirella special roll: 62.5% Rare | 29.0% Epic | 7.5% Legendary | 1.0% Unique
    chosenTier = roll < 6250 ? 'rare' : roll < 9150 ? 'epic' : roll < 9900 ? 'legendary' : 'unique'
  }

  const tierPool = byTier[chosenTier]?.length ? byTier[chosenTier] : mirellaItems
  const unownedInTier = tierPool.filter((i) => !ownedItemIds.has(i.id))
  const finalPool = unownedInTier.length ? unownedInTier : tierPool
  return pickOne(finalPool, `${seed}:mirella-item`)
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

/**
 * Rolls the real reward item for a Pikaquest Mysteerikortti upon delivery.
 * Tightened odds: 74% Rare, 22% Epic, 3% Legendary, up to 1% Mirella special (scaled by Mirella Favor 0–100).
 */
export function rollMysteryQuestReward(seed, favorOrUnlocked = 0, ownedItemIds = new Set()) {
  const pools = poolsByTier()
  const favor = typeof favorOrUnlocked === 'boolean'
    ? (favorOrUnlocked ? MIRELLA_FAVOR_MAX : 0)
    : Math.max(0, Math.min(MIRELLA_FAVOR_MAX, Number(favorOrUnlocked) || 0))
  const mirellaBps = Math.round((favor / MIRELLA_FAVOR_MAX) * 100) // 0..100 bps (0%..1%)
  const roll = qHash(`${seed}:mystery-roll`) % 10000
  if (mirellaBps > 0 && roll >= 10000 - mirellaBps) {
    const item = pickWeightedMirellaItem(`${seed}:mys-mir`, ownedItemIds, { minTier: 'rare' })
    return { itemId: item.id, label: item.label, tier: itemTier(item.id).tier, isMirellaSpecial: true }
  }
  if (roll >= 9600 && roll < 9900) {
    const item = pickOne(pools.legendary, `${seed}:mys-leg`)
    return { itemId: item.id, label: item.label, tier: 'legendary', isMirellaSpecial: false }
  }
  if (roll >= 7400) {
    const item = pickOne(pools.epic, `${seed}:mys-epic`)
    return { itemId: item.id, label: item.label, tier: 'epic', isMirellaSpecial: false }
  }
  const item = pickOne(pools.rare, `${seed}:mys-rare`)
  return { itemId: item.id, label: item.label, tier: 'rare', isMirellaSpecial: false }
}

/**
 * Rolls the real reward pack for a Pikaquest Mysteerikorttipakka upon delivery.
 * 40% Equipment-pakka | 35% Arsenal-pakka | 20% Usvavala-korttipakka | 5% 2x Usvavala-korttipakka.
 */
export function rollMysteryPackReward(seed) {
  const roll = qHash(`${seed}:mystery-pack-roll`) % 100
  if (roll >= 95) {
    return { packId: 'usvavala', count: 2, label: '2× Usvavala-korttipakka' }
  }
  if (roll >= 75) {
    return { packId: 'usvavala', count: 1, label: 'Usvavala-korttipakka' }
  }
  if (roll >= 40) {
    return { packId: weaponPack.id, count: 1, label: 'Arsenal-pakka' }
  }
  return { packId: equipmentPack.id, count: 1, label: 'Equipment-pakka' }
}

function buildMirellaSpecialQuest(slot, period, seed, pools, ownedItemIds) {
  const rewardItem = pickWeightedMirellaItem(`${seed}:sp-pick`, ownedItemIds, { minTier: 'rare' })
  const tier = itemTier(rewardItem.id).tier

  const commons = pickDistinct(pools.common, 3, `${seed}:mc`)
  const uncommons = pickDistinct(pools.uncommon, 3, `${seed}:mu`)
  const rares = pickDistinct(pools.rare, 2, `${seed}:mr`)

  /** @type {{ itemId: string, count: number }[]} */
  let requirements = []
  if (tier === 'rare') {
    requirements = [
      { itemId: commons[0].id, count: 2 + (qHash(`${seed}:mr1`) % 2) },
      { itemId: commons[1].id, count: 1 + (qHash(`${seed}:mr2`) % 2) },
      { itemId: uncommons[0].id, count: 2 },
    ]
  } else if (tier === 'epic') {
    requirements = [
      { itemId: commons[0].id, count: 4 },
      { itemId: uncommons[0].id, count: 3 },
      { itemId: rares[0].id, count: 1 },
    ]
  } else if (tier === 'legendary') {
    requirements = [
      { itemId: commons[0].id, count: 5 },
      { itemId: commons[1].id, count: 4 },
      { itemId: uncommons[0].id, count: 3 },
      { itemId: rares[0].id, count: 2 },
    ]
  } else {
    // Unique (Mirellan kauppiaankruunu)
    requirements = [
      { itemId: commons[0].id, count: 6 },
      { itemId: uncommons[0].id, count: 4 },
      { itemId: uncommons[1].id, count: 3 },
      { itemId: rares[0].id, count: 2 },
      { itemId: rares[1].id, count: 1 },
    ]
  }

  return {
    id: `mirella-${slot}-${period}-special-${rewardItem.id}`,
    slot,
    period,
    isMirellaSpecial: true,
    title: `✦ ${pickOne(QUESTLINE_NAMES.special, `${seed}:sp-title`)}`,
    description: buildDynamicLore('special', seed, commons[0]?.label, uncommons[0]?.label),
    requirements,
    reward: {
      kind: 'item',
      itemId: rewardItem.id,
      tier,
      label: rewardItem.label,
    },
  }
}

function buildFlashQuest(hour, seed, pools, revealed = {}) {
  const pattern = qHash(`${seed}:flash-pat`) % 3
  const isMysteryPack = (qHash(`${seed}:flash-kind`) % 100) < 45
  const commons = pickDistinct(pools.common, 2, `${seed}:fc`)
  const uncommons = pickDistinct(pools.uncommon, 2, `${seed}:fu`)
  const rare = pickDistinct(pools.rare, 1, `${seed}:fr`)[0]

  /** @type {{ itemId: string, count: number }[]} */
  let requirements = []
  if (pattern === 0) {
    requirements = [
      { itemId: commons[0].id, count: 2 },
      { itemId: uncommons[0].id, count: 1 },
    ]
  } else if (pattern === 1) {
    requirements = [
      { itemId: commons[0].id, count: 1 },
      { itemId: commons[1].id, count: 2 },
      { itemId: uncommons[0].id, count: 1 },
    ]
  } else {
    requirements = [
      { itemId: commons[0].id, count: 2 },
      { itemId: rare.id, count: 1 },
    ]
  }

  const firstMeta = allConsumables.find((c) => c.id === requirements[0].itemId)
  const secondMeta = allConsumables.find((c) => c.id === requirements[1]?.itemId)

  const revealedMeta = revealed?.itemId ? allConsumables.find((c) => c.id === revealed.itemId) : null
  const revealedPackId = revealed?.packId || null
  const revealedPackCount = Math.max(1, Number(revealed?.packCount) || 1)
  const revealedPackLabel = revealedPackId === 'usvavala'
    ? (revealedPackCount > 1 ? `${revealedPackCount}× Usvavala-korttipakka` : 'Usvavala-korttipakka')
    : revealedPackId === weaponPack.id
      ? (revealedPackCount > 1 ? `${revealedPackCount}× Arsenal-pakka` : 'Arsenal-pakka')
      : revealedPackId === equipmentPack.id
        ? (revealedPackCount > 1 ? `${revealedPackCount}× Equipment-pakka` : 'Equipment-pakka')
        : null

  const reward = revealedMeta
    ? {
        kind: 'item',
        itemId: revealedMeta.id,
        tier: itemTier(revealedMeta.id).tier,
        label: revealedMeta.label,
        fromMystery: true,
      }
    : revealedPackId && revealedPackLabel
      ? {
          kind: 'pack',
          packId: revealedPackId,
          count: revealedPackCount,
          label: revealedPackLabel,
          fromMystery: true,
        }
      : isMysteryPack
        ? {
            kind: 'mystery_pack',
            label: 'Mysteerikorttipakka',
          }
        : {
            kind: 'mystery',
            minTier: 'rare',
            maxTier: 'legendary',
            label: 'Mysteerikortti (Rare–Legendary)',
          }

  return {
    id: isMysteryPack ? `mirella-flash-${hour}-mystery-pack` : `mirella-flash-${hour}-mystery`,
    slot: 'flash',
    period: hour,
    isMirellaSpecial: false,
    title: pickOne(QUESTLINE_NAMES.flash, `${seed}:fl-title`),
    description: buildDynamicLore('flash', seed, firstMeta?.label, secondMeta?.label),
    requirements,
    reward,
  }
}

function buildDailyQuest(day, seed, pools) {
  // 72% Card Packs | 23% Rare card | 5% Epic card (very rare!)
  const roll = qHash(`${seed}:daily-roll`) % 100
  const commons = pickDistinct(pools.common, 3, `${seed}:dc`)
  const uncommons = pickDistinct(pools.uncommon, 2, `${seed}:du`)

  if (roll < 42) {
    const reqCount = 2 + (qHash(`${seed}:dcnt`) % 2) // 2 or 3 distinct commons
    const picked = commons.slice(0, reqCount)
    const packId = qHash(`${seed}:dpack`) % 2 === 0 ? equipmentPack.id : weaponPack.id
    const requirements = picked.map((item, idx) => ({
      itemId: item.id,
      count: idx === 0 && reqCount === 2 ? 2 : 1,
    }))
    return {
      id: `mirella-daily-${day}-pack`,
      slot: 'daily',
      period: day,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.daily, `${seed}:dt1`),
      description: buildDynamicLore('daily', seed, picked[0]?.label, picked[1]?.label),
      requirements,
      reward: {
        kind: 'pack',
        packId,
        count: 1,
        label: packId === equipmentPack.id ? 'Equipment-pakka' : 'Arsenal-pakka',
      },
    }
  }

  if (roll < 72) {
    const useSet = qHash(`${seed}:dset-flag`) % 2 === 0
    if (useSet) {
      const set = FULL_COMMON_UNCOMMON_SETS[qHash(`${seed}:dset`) % FULL_COMMON_UNCOMMON_SETS.length]
      const firstMeta = allConsumables.find((c) => c.id === set.ids[0])
      return {
        id: `mirella-daily-${day}-set`,
        slot: 'daily',
        period: day,
        isMirellaSpecial: false,
        title: `Kokoelmatilaus: ${set.name}`,
        description: buildDynamicLore('daily', seed, firstMeta?.label ?? set.name, set.name),
        requirements: set.ids.map((itemId) => ({ itemId, count: 1 })),
        reward: {
          kind: 'pack',
          packId: 'usvavala',
          count: 1,
          label: 'Usvavala-korttipakka',
        },
      }
    }
    const requirements = [
      { itemId: commons[0].id, count: 2 },
      { itemId: commons[1].id, count: 1 },
      { itemId: uncommons[0].id, count: 1 },
    ]
    return {
      id: `mirella-daily-${day}-usvapack`,
      slot: 'daily',
      period: day,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.daily, `${seed}:dt2`),
      description: buildDynamicLore('daily', seed, commons[0]?.label, uncommons[0]?.label),
      requirements,
      reward: {
        kind: 'pack',
        packId: 'usvavala',
        count: 1,
        label: 'Usvavala-korttipakka',
      },
    }
  }

  if (roll < 95) {
    const rewardItem = pickDistinct(pools.rare, 1, `${seed}:drare`)[0]
    const requirements = [
      { itemId: commons[0].id, count: 2 },
      { itemId: commons[1].id, count: 1 + (qHash(`${seed}:dr2`) % 2) },
      { itemId: uncommons[0].id, count: 1 },
    ]
    return {
      id: `mirella-daily-${day}-rare`,
      slot: 'daily',
      period: day,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.daily, `${seed}:dt3`),
      description: buildDynamicLore('daily', seed, commons[0]?.label, uncommons[0]?.label),
      requirements,
      reward: {
        kind: 'item',
        itemId: rewardItem.id,
        tier: 'rare',
        label: rewardItem.label,
      },
    }
  }

  // 5% very rare Epic daily!
  const rewardItem = pickDistinct(pools.epic, 1, `${seed}:depic`)[0]
  const requirements = [
    { itemId: commons[0].id, count: 3 },
    { itemId: uncommons[0].id, count: 2 },
    { itemId: uncommons[1].id, count: 1 },
  ]
  return {
    id: `mirella-daily-${day}-epic`,
    slot: 'daily',
    period: day,
    isMirellaSpecial: false,
    title: `✦ ${pickOne(QUESTLINE_NAMES.daily, `${seed}:dt4`)}`,
    description: buildDynamicLore('daily', seed, commons[0]?.label, uncommons[0]?.label),
    requirements,
    reward: {
      kind: 'item',
      itemId: rewardItem.id,
      tier: 'epic',
      label: rewardItem.label,
    },
  }
}

function buildWeeklyQuest(week, seed, pools) {
  // 62% Card Packs (mostly packs!) | 28% Epic card | 10% Legendary card (rare!)
  const roll = qHash(`${seed}:weekly-roll`) % 100
  const commons = pickDistinct(pools.common, 3, `${seed}:wc`)
  const uncommons = pickDistinct(pools.uncommon, 2, `${seed}:wu`)
  const rare = pickDistinct(pools.rare, 1, `${seed}:wr`)[0]

  if (roll < 36) {
    const requirements = [
      { itemId: commons[0].id, count: 3 + (qHash(`${seed}:wp1`) % 2) },
      { itemId: commons[1].id, count: 3 },
      { itemId: uncommons[0].id, count: 2 },
    ]
    return {
      id: `mirella-weekly-${week}-usva2`,
      slot: 'weekly',
      period: week,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.weekly, `${seed}:wt1`),
      description: buildDynamicLore('weekly', seed, commons[0]?.label, uncommons[0]?.label),
      requirements,
      reward: {
        kind: 'pack',
        packId: 'usvavala',
        count: 2,
        label: '2× Usvavala-korttipakka',
      },
    }
  }

  if (roll < 62) {
    const packId = qHash(`${seed}:wpack-kind`) % 2 === 0 ? equipmentPack.id : weaponPack.id
    const requirements = [
      { itemId: commons[0].id, count: 4 },
      { itemId: commons[1].id, count: 2 },
      { itemId: uncommons[0].id, count: 2 + (qHash(`${seed}:wp2`) % 2) },
    ]
    return {
      id: `mirella-weekly-${week}-boost3`,
      slot: 'weekly',
      period: week,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.weekly, `${seed}:wt2`),
      description: buildDynamicLore('weekly', seed, commons[0]?.label, uncommons[0]?.label),
      requirements,
      reward: {
        kind: 'pack',
        packId,
        count: 3,
        label: packId === equipmentPack.id ? '3× Equipment-pakka' : '3× Arsenal-pakka',
      },
    }
  }

  if (roll < 90) {
    const rewardItem = pickDistinct(pools.epic, 1, `${seed}:wepic`)[0]
    const requirements = [
      { itemId: commons[0].id, count: 4 },
      { itemId: uncommons[0].id, count: 3 },
      { itemId: uncommons[1].id, count: 1 + (qHash(`${seed}:we2`) % 2) },
    ]
    return {
      id: `mirella-weekly-${week}-epic`,
      slot: 'weekly',
      period: week,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.weekly, `${seed}:wt3`),
      description: buildDynamicLore('weekly', seed, commons[0]?.label, uncommons[0]?.label),
      requirements,
      reward: {
        kind: 'item',
        itemId: rewardItem.id,
        tier: 'epic',
        label: rewardItem.label,
      },
    }
  }

  // 10% rare Legendary weekly!
  const rewardItem = pickDistinct(pools.legendary, 1, `${seed}:wleg`)[0]
  const requirements = [
    { itemId: commons[0].id, count: 5 },
    { itemId: commons[1].id, count: 4 },
    { itemId: uncommons[0].id, count: 4 },
    { itemId: rare.id, count: 2 },
  ]
  return {
    id: `mirella-weekly-${week}-legendary`,
    slot: 'weekly',
    period: week,
    isMirellaSpecial: false,
    title: pickOne(QUESTLINE_NAMES.weekly, `${seed}:wt4`),
    description: buildDynamicLore('weekly', seed, commons[0]?.label, rare?.label),
    requirements,
    reward: {
      kind: 'item',
      itemId: rewardItem.id,
      tier: 'legendary',
      label: rewardItem.label,
    },
  }
}

function buildMonthlyQuest(month, seed, pools) {
  // Genuinely hard month-long challenges!
  // 50% Huge pack haul (4x Usvavala or 5x Booster) | 22% Epic + heavy haul (3x Usvavala) | 28% Legendary (very tough!)
  const roll = qHash(`${seed}:monthly-roll`) % 100
  const commons = pickDistinct(pools.common, 3, `${seed}:mc-m`)
  const uncommons = pickDistinct(pools.uncommon, 3, `${seed}:mu-m`)
  const rares = pickDistinct(pools.rare, 2, `${seed}:mr-m`)

  if (roll < 50) {
    const isUsva = qHash(`${seed}:mpack-t`) % 2 === 0
    const packId = isUsva ? 'usvavala' : (qHash(`${seed}:mpack-b`) % 2 === 0 ? equipmentPack.id : weaponPack.id)
    const packCount = isUsva ? 4 : 5
    const packLabel = isUsva
      ? '4× Usvavala-korttipakka'
      : packId === equipmentPack.id ? '5× Equipment-pakka' : '5× Arsenal-pakka'
    const requirements = [
      { itemId: commons[0].id, count: 7 },
      { itemId: commons[1].id, count: 6 },
      { itemId: uncommons[0].id, count: 5 },
      { itemId: uncommons[1].id, count: 4 },
      { itemId: rares[0].id, count: 2 },
    ]
    return {
      id: `mirella-monthly-${month}-packs`,
      slot: 'monthly',
      period: month,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.monthly, `${seed}:mt1`),
      description: buildDynamicLore('monthly', seed, commons[0]?.label, rares[0]?.label),
      requirements,
      reward: {
        kind: 'pack',
        packId,
        count: packCount,
        label: packLabel,
      },
    }
  }

  if (roll < 72) {
    const rewardItem = pickDistinct(pools.epic, 1, `${seed}:mepic`)[0]
    const requirements = [
      { itemId: commons[0].id, count: 6 },
      { itemId: commons[1].id, count: 5 },
      { itemId: uncommons[0].id, count: 4 },
      { itemId: uncommons[1].id, count: 4 },
      { itemId: rares[0].id, count: 2 },
    ]
    return {
      id: `mirella-monthly-${month}-epic`,
      slot: 'monthly',
      period: month,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.monthly, `${seed}:mt2`),
      description: buildDynamicLore('monthly', seed, commons[0]?.label, uncommons[0]?.label),
      requirements,
      reward: {
        kind: 'item',
        itemId: rewardItem.id,
        tier: 'epic',
        label: rewardItem.label,
      },
    }
  }

  // 28% Legendary monthly — genuinely demanding multi-tier card sink!
  const rewardItem = pickDistinct(pools.legendary, 1, `${seed}:mleg`)[0]
  const requirements = [
    { itemId: commons[0].id, count: 8 },
    { itemId: commons[1].id, count: 7 },
    { itemId: uncommons[0].id, count: 6 },
    { itemId: uncommons[1].id, count: 5 },
    { itemId: rares[0].id, count: 3 },
    { itemId: rares[1].id, count: 2 },
  ]
  return {
    id: `mirella-monthly-${month}-legendary`,
    slot: 'monthly',
    period: month,
    isMirellaSpecial: false,
    title: pickOne(QUESTLINE_NAMES.monthly, `${seed}:mt3`),
    description: buildDynamicLore('monthly', seed, commons[0]?.label, rares[0]?.label),
    requirements,
    reward: {
      kind: 'item',
      itemId: rewardItem.id,
      tier: 'legendary',
      label: rewardItem.label,
    },
  }
}

/**
 * Builds a single high-difficulty Global Race Quest (first player across the server to deliver wins!).
 * Requires heavy Common/Uncommon/Rare/Epic card sink; rewards Legendary, 3-4x Usvavala packs, or Mirella exclusive.
 */
export function buildGlobalMirellaQuest(seq, now, seedOverride = '') {
  const pools = poolsByTier()
  const seed = seedOverride || `global:${seq}:${Math.floor(now / dayMs)}`
  const roll = qHash(`${seed}:g-roll`) % 100

  const commons = pickDistinct(pools.common, 2, `${seed}:gc`)
  const uncommons = pickDistinct(pools.uncommon, 2, `${seed}:gu`)
  const rares = pickDistinct(pools.rare, 2, `${seed}:gr`)
  const epicReq = pickDistinct(pools.epic, 1, `${seed}:ge`)[0]

  const hero = pickOne(QUEST_HEROES, `${seed}:ghero`)
  const hero2 = pickOne(QUEST_HEROES.filter((h) => h !== hero), `${seed}:ghero2`)
  const loreLines = [
    `Koko Pirstalen puoti on hälytystilassa! ${hero} ja ${hero2} avaavat muinaisen aarreholvin — nopein, joka toimittaa tämän valtavan tilauksen, vie koko palkinnon!`,
    `Harvinainen maailmanlaajuinen kilpajuoksu: keräsin holviini yhden ainoan huippupalkinnon. Nopein, joka tuo pyydetyt kortit tiskille, saa sen omakseen!`,
    `Usvasataman suurin huutokuulutus on julki! Vain nopein keräilijä ehtii toimittaa nämä kortit ennen muita ja lunastaa Mirellan pääpalkinnon.`,
  ]

  let reward
  let isMirellaSpecial = false
  let requirements = [
    { itemId: commons[0].id, count: 10 },
    { itemId: commons[1].id, count: 8 },
    { itemId: uncommons[0].id, count: 6 },
    { itemId: uncommons[1].id, count: 5 },
    { itemId: rares[0].id, count: 3 },
    { itemId: rares[1].id, count: 2 },
    ...(epicReq ? [{ itemId: epicReq.id, count: 1 }] : []),
  ]

  if (roll < 35) {
    const rewardItem = pickDistinct(pools.legendary, 1, `${seed}:gleg`)[0]
    reward = {
      kind: 'item',
      itemId: rewardItem.id,
      tier: 'legendary',
      label: rewardItem.label,
    }
  } else if (roll < 70) {
    const packCount = 3 + (qHash(`${seed}:gpackcnt`) % 2) // 3 or 4 Usvavala packs
    reward = {
      kind: 'pack',
      packId: 'usvavala',
      count: packCount,
      label: `${packCount}× Usvavala-korttipakka`,
    }
  } else {
    // 30% Mirella exclusive treasure (weighted so Unique stays genuinely rare!)
    const rewardItem = pickWeightedMirellaItem(`${seed}:gmir`, new Set(), { minTier: 'epic' })
    isMirellaSpecial = true
    reward = {
      kind: 'item',
      itemId: rewardItem.id,
      tier: itemTier(rewardItem.id).tier,
      label: rewardItem.label,
    }
    if (itemTier(rewardItem.id).tier === 'unique' && epicReq) {
      requirements = requirements.map((r) => (r.itemId === epicReq.id ? { ...r, count: 2 } : r))
    }
  }

  return {
    id: `mirella-global-${seq}-${qHash(seed).toString(36).slice(0, 6)}`,
    seq,
    slot: 'global',
    status: 'active',
    isMirellaSpecial,
    title: pickOne(QUESTLINE_NAMES.global, `${seed}:gtitle`),
    description: pickOne(loreLines, `${seed}:glore`),
    createdAt: now,
    expiresAt: now + GLOBAL_QUEST_MAX_AGE_MS,
    requirements,
    reward,
  }
}

/**
 * Picks a dynamic cooldown (1 day, 3 days, 7 days, 14 days, or 30 days) until the next global quest spawns.
 */
export function pickGlobalQuestCooldownMs(seed) {
  const r = qHash(`${seed}:g-cd`) % 100
  if (r < 25) return 1 * dayMs
  if (r < 45) return 3 * dayMs
  if (r < 70) return 7 * dayMs
  if (r < 85) return 14 * dayMs
  return 30 * dayMs
}

/**
 * Ensures the shared table-level Global Mirella Quest is initialized, auto-rotated if unclaimed for 30 days,
 * or respawned once its dynamic cooldown has elapsed.
 */
export function ensureGlobalMirellaQuest(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') {
    return { state: buildGlobalMirellaQuest(1, now), changed: true }
  }
  const seq = Math.max(1, Math.floor(Number(raw.seq) || 1))
  if (raw.status === 'active') {
    const expiresAt = Number(raw.expiresAt) || ((Number(raw.createdAt) || now) + GLOBAL_QUEST_MAX_AGE_MS)
    if (now >= expiresAt) {
      return { state: buildGlobalMirellaQuest(seq + 1, now), changed: true }
    }
    return { state: { ...raw, seq, expiresAt }, changed: false }
  }
  if (raw.status === 'cooldown') {
    const nextAt = Number(raw.nextAt) || now
    if (now >= nextAt) {
      return { state: buildGlobalMirellaQuest(seq + 1, now), changed: true }
    }
    return { state: raw, changed: false }
  }
  return { state: buildGlobalMirellaQuest(seq + 1, now), changed: true }
}

export function completeGlobalMirellaQuest(activeQuest, winnerName, now = Date.now(), seedSuffix = '') {
  const cooldownMs = pickGlobalQuestCooldownMs(`${activeQuest.id}:${now}:${seedSuffix}`)
  return {
    id: activeQuest.id,
    seq: activeQuest.seq,
    slot: 'global',
    status: 'cooldown',
    nextAt: now + cooldownMs,
    cooldownDays: Math.round(cooldownMs / dayMs),
    lastWinnerName: winnerName || 'Seikkailija',
    lastWinnerAt: now,
    lastRewardLabel: activeQuest.reward?.label ?? 'Palkinto',
    lastQuestTitle: activeQuest.title ?? 'Globaali haaste',
  }
}

/**
 * Builds the player's current Flash (1h), Daily, Weekly, Monthly, and shared Global Mirella quests
 * with live stock progress, dynamic lore, and claim status.
 */
export function buildMirellaQuests(profileKey, now, rawQuestState, gearStock = {}, ownedItemIds = new Set(), rawGlobalQuest = null) {
  const state = normalizeMerchantQuestsState(rawQuestState)
  const hour = questHourIndex(now)
  const day = questDayIndex(now)
  const week = questWeekIndex(now)
  const month = questMonthIndex(now)
  const pools = poolsByTier()
  const favorInfo = computeMirellaFavor(state, now)
  const favor = favorInfo.favor
  const specialChances = mirellaSpecialChancesForFavor(favor)
  const specialUnlocked = favor > 0

  const makeSlot = (slot) => {
    const period = slot === 'flash' ? hour : slot === 'daily' ? day : slot === 'weekly' ? week : month
    const claimed = slot === 'flash'
      ? state.flashClaimedHour === hour
      : slot === 'daily'
        ? state.dailyClaimedDay === day
        : slot === 'weekly'
          ? state.weeklyClaimedWeek === week
          : state.monthlyClaimedMonth === month

    if (slot === 'flash') {
      const win = flashQuestWindow(profileKey, hour)
      const nextWin = flashQuestWindow(profileKey, hour + 1)
      const activeNow = now >= win.startAt && now < win.endAt
      if (!claimed && !activeNow) {
        const upcoming = now < win.startAt ? win : nextWin
        return {
          id: `mirella-flash-${hour}-cooldown`,
          slot: 'flash',
          period: hour,
          status: 'cooldown',
          isMirellaSpecial: false,
          title: 'Seuraava pikaquest tulossa',
          description: `Mirella valmistelee seuraavaa pikapyyntöä. Kun tilaus aukeaa, sinulla on ${upcoming.durationMinutes} min aikaa toimittaa kortit ja lunastaa mysteeripalkinto!`,
          claimed: false,
          canClaim: false,
          resetsAt: upcoming.startAt,
          durationMinutes: upcoming.durationMinutes,
          requirements: [],
        }
      }
      const seed = `${profileKey}:flash:${hour}`
      const revealed = claimed && state.flashRevealedHour === hour
        ? {
            itemId: state.flashRevealedItemId,
            packId: state.flashRevealedPackId,
            packCount: state.flashRevealedPackCount,
          }
        : {}
      const base = buildFlashQuest(hour, seed, pools, revealed)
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
      const canClaim = !claimed && activeNow && enrichedRequirements.every((r) => r.satisfied)
      return {
        ...base,
        status: 'active',
        claimed,
        canClaim,
        resetsAt: claimed ? nextWin.startAt : win.endAt,
        durationMinutes: win.durationMinutes,
        requirements: enrichedRequirements,
      }
    }

    const resetsAt = slot === 'daily'
      ? questNextDayAt(now)
      : slot === 'weekly'
        ? questNextWeekAt(now)
        : questNextMonthAt(now)
    const seed = `${profileKey}:${slot}:${period}`
    // Freeze the special roll on period + unlocked threshold so completing one quest doesn't retroactively rewrite an already-shown unclaimed slot
    const specialSeed = `${profileKey}:special:${slot}:${period}`
    const specialChancePct = slot === 'monthly' ? specialChances.monthlyPercent : specialChances.dailyPercent
    const specialBps = Math.round(specialChancePct * 100)
    const rolledSpecial = specialBps > 0 && (qHash(specialSeed) % 10000) < specialBps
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

  const enrichGlobal = () => {
    const { state: g } = ensureGlobalMirellaQuest(rawGlobalQuest, now)
    if (g.status !== 'active') {
      return {
        ...g,
        claimed: true,
        canClaim: false,
        resetsAt: g.nextAt,
        requirements: [],
      }
    }
    const enrichedReqs = (g.requirements ?? []).map((req) => {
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
    return {
      ...g,
      claimed: false,
      canClaim: enrichedReqs.every((r) => r.satisfied),
      resetsAt: g.expiresAt,
      requirements: enrichedReqs,
    }
  }

  return {
    completedCount: state.completedCount,
    favor,
    maxFavor: MIRELLA_FAVOR_MAX,
    favorDecaying: favorInfo.isDecaying,
    favorDecayPerDay: favorInfo.decayPerDay,
    specialUnlocked,
    specialUnlockTarget: MIRELLA_SPECIAL_UNLOCK_COUNT,
    specialChancePercent: specialChances.dailyPercent,
    monthlySpecialChancePercent: specialChances.monthlyPercent,
    maxSpecialChancePercent: MIRELLA_SPECIAL_CHANCE_PERCENT,
    maxMonthlySpecialChancePercent: MIRELLA_MONTHLY_SPECIAL_CHANCE_PERCENT,
    global: enrichGlobal(),
    flash: makeSlot('flash'),
    daily: makeSlot('daily'),
    weekly: makeSlot('weekly'),
    monthly: makeSlot('monthly'),
  }
}
