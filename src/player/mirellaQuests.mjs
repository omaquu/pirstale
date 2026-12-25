import { allConsumables, heroUpgradeLevel, itemTier } from '../cards/equipment.mjs'
import { itemRarityPerk } from '../cards/rarityPerks.mjs'
import { usvavala } from '../cards/usvavala.mjs'
import { dayMs, equipmentPack, weaponPack } from './trading.mjs'

export const MIRELLA_UNIQUE_DISCOUNT_ITEM_ID = 'ax_mirella_head'
export const MIRELLA_UNIQUE_DISCOUNT_PERCENT = 15
export const MIRELLA_SPECIAL_UNLOCK_COUNT = 3
export const MIRELLA_SPECIAL_BASE_PERCENT = 1.0
export const MIRELLA_SPECIAL_CHANCE_PERCENT = 5.0
export const MIRELLA_MONTHLY_SPECIAL_BASE_PERCENT = 2.0
export const MIRELLA_MONTHLY_SPECIAL_CHANCE_PERCENT = 10.0
export const MIRELLA_FLASH_SPECIAL_BASE_PERCENT = 0.1
export const MIRELLA_FLASH_SPECIAL_MAX_PERCENT = 0.5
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
  const rawSnaps = obj.claimedSnapshots && typeof obj.claimedSnapshots === 'object' ? obj.claimedSnapshots : {}
  const claimedSnapshots = {}
  for (const s of ['daily', 'weekly', 'monthly']) {
    const snap = rawSnaps[s]
    if (snap && typeof snap === 'object' && Number.isInteger(snap.period) && snap.reward && typeof snap.reward === 'object') {
      claimedSnapshots[s] = {
        period: snap.period,
        title: typeof snap.title === 'string' ? snap.title : '',
        description: typeof snap.description === 'string' ? snap.description : '',
        isMirellaSpecial: Boolean(snap.isMirellaSpecial),
        reward: snap.reward,
      }
    }
  }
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
    claimedSnapshots,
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
 * Scales Mirella special collection chances smoothly from a rare base chance (1% daily/weekly, 2% monthly, 0.1% flash)
 * up to 5× boosted max caps (5% daily/weekly, 10% monthly, 0.5% flash) at 100 Mirella Favor.
 */
export function mirellaSpecialChancesForFavor(favor) {
  const ratio = Math.max(0, Math.min(MIRELLA_FAVOR_MAX, Number(favor) || 0)) / MIRELLA_FAVOR_MAX
  const boostMultiplier = Number((1 + ratio * 4).toFixed(2))
  return {
    boostMultiplier,
    dailyPercent: Number((MIRELLA_SPECIAL_BASE_PERCENT + ratio * (MIRELLA_SPECIAL_CHANCE_PERCENT - MIRELLA_SPECIAL_BASE_PERCENT)).toFixed(1)),
    weeklyPercent: Number((MIRELLA_SPECIAL_BASE_PERCENT + ratio * (MIRELLA_SPECIAL_CHANCE_PERCENT - MIRELLA_SPECIAL_BASE_PERCENT)).toFixed(1)),
    monthlyPercent: Number((MIRELLA_MONTHLY_SPECIAL_BASE_PERCENT + ratio * (MIRELLA_MONTHLY_SPECIAL_CHANCE_PERCENT - MIRELLA_MONTHLY_SPECIAL_BASE_PERCENT)).toFixed(1)),
    flashPercent: Number((MIRELLA_FLASH_SPECIAL_BASE_PERCENT + ratio * (MIRELLA_FLASH_SPECIAL_MAX_PERCENT - MIRELLA_FLASH_SPECIAL_BASE_PERCENT)).toFixed(2)),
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

const HERO_TIER_KEYS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'unique']

const poolsByTier = () => {
  const regular = allConsumables.filter((item) => !item.questOnly)
  const byTier = { common: [], uncommon: [], rare: [], epic: [], legendary: [] }
  const gear = { common: [], uncommon: [], rare: [], epic: [], legendary: [] }
  const weapons = { common: [], uncommon: [], rare: [], epic: [], legendary: [] }
  for (const item of regular) {
    const t = itemTier(item.id).tier
    if (t in byTier) {
      byTier[t].push(item)
      if (item.slot === 'weapon') weapons[t].push(item)
      else gear[t].push(item)
    }
  }
  const heroes = {
    common: usvavala.filter((h) => h.tier === 0),
    rare: usvavala.filter((h) => h.tier === 2),
    epic: usvavala.filter((h) => h.tier === 3),
  }
  return { ...byTier, gear, weapons, heroes }
}

const heroReq = (h, count = 1) => ({
  kind: 'hero',
  itemId: `hero:${h.name}:${h.tier}`,
  heroName: h.name,
  heroTier: h.tier,
  count,
})

const itemReq = (item, count = 1) => ({
  kind: item?.slot === 'weapon' ? 'weapon' : 'gear',
  itemId: item.id,
  count,
})

function requirementLabel(req) {
  if (req?.kind === 'hero') return `${req.heroName} (Hahmo)`
  return allConsumables.find((c) => c.id === req?.itemId)?.label ?? req?.itemId ?? 'kortti'
}

/**
 * Returns spare hero cards eligible for delivery to Mirella.
 * Strictly protects the player's active hero, upgraded (+1/+2) heroes, geared heroes,
 * repairing/in-raid heroes, starter heroes, and always keeps at least 1 hero on the profile.
 */
export function eligibleQuestHeroes(heroes = [], heroName, heroTier, { activeId = null, lockedIds = new Set() } = {}) {
  if (!Array.isArray(heroes) || heroes.length <= 1) return []
  return heroes.filter((row) => {
    const h = row?.hero
    if (!h || h.name !== heroName || Number(h.tier ?? 0) !== Number(heroTier)) return false
    if (['starter', 'lilith'].includes(h.id)) return false
    if (activeId && h.id === activeId) return false
    if (lockedIds.has(h.id)) return false
    if (heroUpgradeLevel(h) > 0) return false
    if (row.condition?.repairingRounds > 0) return false
    if (row.draft?.weapon) return false
    if (row.draft?.parts && Object.values(row.draft.parts).some(Boolean)) return false
    return true
  })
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
 * Tightened odds: 74% Rare, 22.5% Epic, 3% Legendary, 0.1%–0.5% Mirella special (boosted by Mirella Favor 0–100).
 */
export function rollMysteryQuestReward(seed, favorOrUnlocked = 0, ownedItemIds = new Set()) {
  const pools = poolsByTier()
  const favor = typeof favorOrUnlocked === 'boolean'
    ? (favorOrUnlocked ? MIRELLA_FAVOR_MAX : 0)
    : Math.max(0, Math.min(MIRELLA_FAVOR_MAX, Number(favorOrUnlocked) || 0))
  const flashPct = mirellaSpecialChancesForFavor(favor).flashPercent
  const mirellaBps = Math.round(flashPct * 100) // 10..50 bps (0.1%..0.5%)
  const roll = qHash(`${seed}:mystery-roll`) % 10000
  if (mirellaBps > 0 && roll >= 10000 - mirellaBps) {
    const item = pickWeightedMirellaItem(`${seed}:mys-mir`, ownedItemIds, { minTier: 'rare' })
    return { itemId: item.id, label: item.label, tier: itemTier(item.id).tier, isMirellaSpecial: true }
  }
  if (roll >= 9650 && roll < 9950) {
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

  const commons = pickDistinct(pools.gear.common, 3, `${seed}:mc`)
  const uncommons = pickDistinct(pools.gear.uncommon, 3, `${seed}:mu`)
  const rares = pickDistinct(pools.gear.rare, 2, `${seed}:mr`)
  const wCommon = pools.weapons.common[0]
  const wUncommon = pools.weapons.uncommon[0]
  const wRare = pickDistinct(pools.weapons.rare, 1, `${seed}:mwr`)[0]
  const hCommon = pickDistinct(pools.heroes.common, 2, `${seed}:mhc`)
  const hRare = pickDistinct(pools.heroes.rare, 1, `${seed}:mhr`)[0]

  /** @type {any[]} */
  let requirements = []
  if (tier === 'rare') {
    requirements = [
      heroReq(hCommon[0], 1),
      ...(wCommon ? [itemReq(wCommon, 1)] : []),
      itemReq(commons[0], 2),
      itemReq(uncommons[0], 1),
    ]
  } else if (tier === 'epic') {
    requirements = [
      heroReq(hCommon[0], 1),
      ...(wUncommon ? [itemReq(wUncommon, 1)] : []),
      itemReq(commons[0], 3),
      itemReq(uncommons[0], 2),
    ]
  } else if (tier === 'legendary') {
    requirements = [
      heroReq(hRare, 1),
      ...(wRare ? [itemReq(wRare, 1)] : []),
      itemReq(commons[0], 4),
      itemReq(uncommons[0], 3),
    ]
  } else {
    // Unique (Mirellan kauppiaankruunu)
    requirements = [
      heroReq(hRare, 1),
      heroReq(hCommon[0], 2),
      ...(wRare ? [itemReq(wRare, 1)] : []),
      ...(wUncommon ? [itemReq(wUncommon, 2)] : []),
      itemReq(commons[0], 5),
      itemReq(uncommons[0], 3),
      itemReq(rares[0], 1),
    ]
  }

  return {
    id: `mirella-${slot}-${period}-special-${rewardItem.id}`,
    slot,
    period,
    isMirellaSpecial: true,
    title: `✦ ${pickOne(QUESTLINE_NAMES.special, `${seed}:sp-title`)}`,
    description: buildDynamicLore('special', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
  const pattern = qHash(`${seed}:flash-pat`) % 4
  const isMysteryPack = (qHash(`${seed}:flash-kind`) % 100) < 45
  const commons = pickDistinct(pools.gear.common, 2, `${seed}:fc`)
  const uncommons = pickDistinct(pools.gear.uncommon, 2, `${seed}:fu`)
  const wCommon = pools.weapons.common[0]
  const wUncommon = pools.weapons.uncommon[0]
  const wRare = pickDistinct(pools.weapons.rare, 1, `${seed}:fwr`)[0]
  const hCommon = pickDistinct(pools.heroes.common, 1, `${seed}:fhc`)[0]

  /** @type {any[]} */
  let requirements = []
  if (pattern === 0) {
    requirements = [
      itemReq(commons[0], 2),
      itemReq(uncommons[0], 1),
    ]
  } else if (pattern === 1 && hCommon) {
    // Drop-rate friendly hero flash: 1x Common hero + 1x Common gear
    requirements = [
      heroReq(hCommon, 1),
      itemReq(commons[0], 1),
    ]
  } else if (pattern === 2 && wCommon && wUncommon) {
    // Weapon flash: 1x Havurauta + 1x Uncommon gear (or 1x Suokaarijousi + 1x Common gear)
    const useUncommonWeapon = qHash(`${seed}:fw-u`) % 2 === 0
    requirements = useUncommonWeapon
      ? [itemReq(wUncommon, 1), itemReq(commons[0], 1)]
      : [itemReq(wCommon, 1), itemReq(uncommons[0], 1)]
  } else {
    requirements = [
      itemReq(commons[0], 2),
      itemReq(wRare ?? uncommons[0], 1),
    ]
  }

  const firstLabel = requirementLabel(requirements[0])
  const secondLabel = requirementLabel(requirements[1])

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
    description: buildDynamicLore('flash', seed, firstLabel, secondLabel),
    requirements,
    reward,
  }
}

function buildDailyQuest(day, seed, pools) {
  // 72% Card Packs | 23% Rare card | 5% Epic card (very rare!)
  const roll = qHash(`${seed}:daily-roll`) % 100
  const commons = pickDistinct(pools.gear.common, 3, `${seed}:dc`)
  const uncommons = pickDistinct(pools.gear.uncommon, 2, `${seed}:du`)
  const wCommon = pools.weapons.common[0]
  const wUncommon = pools.weapons.uncommon[0]
  const hCommon = pickDistinct(pools.heroes.common, 1, `${seed}:dhc`)[0]

  if (roll < 42) {
    const packId = qHash(`${seed}:dpack`) % 2 === 0 ? equipmentPack.id : weaponPack.id
    const mix = qHash(`${seed}:dmix`) % 3
    let requirements
    if (mix === 0 && hCommon) {
      requirements = [heroReq(hCommon, 1), itemReq(commons[0], 1)]
    } else if (mix === 1 && wCommon) {
      requirements = [itemReq(wCommon, 1), itemReq(commons[0], 1), itemReq(commons[1], 1)]
    } else {
      const reqCount = 2 + (qHash(`${seed}:dcnt`) % 2)
      requirements = commons.slice(0, reqCount).map((item, idx) => itemReq(item, idx === 0 && reqCount === 2 ? 2 : 1))
    }
    return {
      id: `mirella-daily-${day}-pack`,
      slot: 'daily',
      period: day,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.daily, `${seed}:dt1`),
      description: buildDynamicLore('daily', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
    const variant = qHash(`${seed}:dset-flag`) % 3
    if (variant === 0) {
      const set = FULL_COMMON_UNCOMMON_SETS[qHash(`${seed}:dset`) % FULL_COMMON_UNCOMMON_SETS.length]
      const firstMeta = allConsumables.find((c) => c.id === set.ids[0])
      return {
        id: `mirella-daily-${day}-set`,
        slot: 'daily',
        period: day,
        isMirellaSpecial: false,
        title: `Kokoelmatilaus: ${set.name}`,
        description: buildDynamicLore('daily', seed, firstMeta?.label ?? set.name, set.name),
        requirements: set.ids.map((itemId) => ({ kind: 'gear', itemId, count: 1 })),
        reward: {
          kind: 'pack',
          packId: 'usvavala',
          count: 1,
          label: 'Usvavala-korttipakka',
        },
      }
    }
    const requirements = variant === 1 && hCommon && wCommon
      ? [heroReq(hCommon, 1), itemReq(wCommon, 1), itemReq(commons[0], 1)]
      : [itemReq(commons[0], 2), ...(wUncommon ? [itemReq(wUncommon, 1)] : [itemReq(uncommons[0], 1)]), itemReq(commons[1], 1)]
    return {
      id: `mirella-daily-${day}-usvapack`,
      slot: 'daily',
      period: day,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.daily, `${seed}:dt2`),
      description: buildDynamicLore('daily', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
    const useHero = hCommon && qHash(`${seed}:dr-hero`) % 2 === 0
    const requirements = useHero
      ? [heroReq(hCommon, 1), ...(wUncommon ? [itemReq(wUncommon, 1)] : [itemReq(uncommons[0], 1)]), itemReq(commons[0], 1)]
      : [itemReq(commons[0], 2), ...(wCommon ? [itemReq(wCommon, 1)] : [itemReq(commons[1], 1)]), itemReq(uncommons[0], 1)]
    return {
      id: `mirella-daily-${day}-rare`,
      slot: 'daily',
      period: day,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.daily, `${seed}:dt3`),
      description: buildDynamicLore('daily', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
    ...(hCommon ? [heroReq(hCommon, 1)] : []),
    ...(wUncommon ? [itemReq(wUncommon, 1)] : []),
    itemReq(commons[0], 2),
    itemReq(uncommons[0], 1),
  ]
  return {
    id: `mirella-daily-${day}-epic`,
    slot: 'daily',
    period: day,
    isMirellaSpecial: false,
    title: `✦ ${pickOne(QUESTLINE_NAMES.daily, `${seed}:dt4`)}`,
    description: buildDynamicLore('daily', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
  const commons = pickDistinct(pools.gear.common, 3, `${seed}:wc`)
  const uncommons = pickDistinct(pools.gear.uncommon, 2, `${seed}:wu`)
  const rare = pickDistinct(pools.gear.rare, 1, `${seed}:wr`)[0]
  const wCommon = pools.weapons.common[0]
  const wUncommon = pools.weapons.uncommon[0]
  const wRare = pickDistinct(pools.weapons.rare, 1, `${seed}:wwr`)[0]
  const hCommon = pickDistinct(pools.heroes.common, 2, `${seed}:whc`)
  const hRare = pickDistinct(pools.heroes.rare, 1, `${seed}:whr`)[0]

  if (roll < 36) {
    const requirements = [
      ...(hCommon[0] ? [heroReq(hCommon[0], 1)] : []),
      ...(hCommon[1] ? [heroReq(hCommon[1], 1)] : []),
      ...(wCommon ? [itemReq(wCommon, 2)] : []),
      itemReq(commons[0], 3),
      itemReq(uncommons[0], 1),
    ]
    return {
      id: `mirella-weekly-${week}-usva2`,
      slot: 'weekly',
      period: week,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.weekly, `${seed}:wt1`),
      description: buildDynamicLore('weekly', seed, requirementLabel(requirements[0]), requirementLabel(requirements[2] ?? requirements[1])),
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
      ...(wCommon ? [itemReq(wCommon, 2)] : []),
      ...(wUncommon ? [itemReq(wUncommon, 1)] : []),
      itemReq(commons[0], 3),
      itemReq(uncommons[0], 2),
    ]
    return {
      id: `mirella-weekly-${week}-boost3`,
      slot: 'weekly',
      period: week,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.weekly, `${seed}:wt2`),
      description: buildDynamicLore('weekly', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
      ...(hCommon[0] ? [heroReq(hCommon[0], 1)] : []),
      ...(wRare ? [itemReq(wRare, 1)] : []),
      itemReq(commons[0], 3),
      itemReq(uncommons[0], 2),
    ]
    return {
      id: `mirella-weekly-${week}-epic`,
      slot: 'weekly',
      period: week,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.weekly, `${seed}:wt3`),
      description: buildDynamicLore('weekly', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
    ...(hRare ? [heroReq(hRare, 1)] : []),
    ...(wRare ? [itemReq(wRare, 1)] : []),
    itemReq(commons[0], 4),
    itemReq(uncommons[0], 3),
    itemReq(rare, 1),
  ]
  return {
    id: `mirella-weekly-${week}-legendary`,
    slot: 'weekly',
    period: week,
    isMirellaSpecial: false,
    title: pickOne(QUESTLINE_NAMES.weekly, `${seed}:wt4`),
    description: buildDynamicLore('weekly', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
  // Genuinely hard month-long challenges mixing heroes, weapons & gear proportionally to drop rates!
  const roll = qHash(`${seed}:monthly-roll`) % 100
  const commons = pickDistinct(pools.gear.common, 3, `${seed}:mc-m`)
  const uncommons = pickDistinct(pools.gear.uncommon, 3, `${seed}:mu-m`)
  const rares = pickDistinct(pools.gear.rare, 2, `${seed}:mr-m`)
  const wCommon = pools.weapons.common[0]
  const wUncommon = pools.weapons.uncommon[0]
  const wRare = pickDistinct(pools.weapons.rare, 1, `${seed}:mwr-m`)[0]
  const hCommon = pickDistinct(pools.heroes.common, 2, `${seed}:mhc-m`)
  const hRare = pickDistinct(pools.heroes.rare, 1, `${seed}:mhr-m`)[0]

  if (roll < 50) {
    const isUsva = qHash(`${seed}:mpack-t`) % 2 === 0
    const packId = isUsva ? 'usvavala' : (qHash(`${seed}:mpack-b`) % 2 === 0 ? equipmentPack.id : weaponPack.id)
    const packCount = isUsva ? 4 : 5
    const packLabel = isUsva
      ? '4× Usvavala-korttipakka'
      : packId === equipmentPack.id ? '5× Equipment-pakka' : '5× Arsenal-pakka'
    const requirements = [
      ...(hCommon[0] ? [heroReq(hCommon[0], 2)] : []),
      ...(wCommon ? [itemReq(wCommon, 2)] : []),
      ...(wUncommon ? [itemReq(wUncommon, 1)] : []),
      itemReq(commons[0], 5),
      itemReq(uncommons[0], 4),
      itemReq(rares[0], 1),
    ]
    return {
      id: `mirella-monthly-${month}-packs`,
      slot: 'monthly',
      period: month,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.monthly, `${seed}:mt1`),
      description: buildDynamicLore('monthly', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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
      ...(hCommon[0] ? [heroReq(hCommon[0], 2)] : []),
      ...(wRare ? [itemReq(wRare, 1)] : []),
      itemReq(commons[0], 5),
      itemReq(uncommons[0], 4),
      itemReq(rares[0], 1),
    ]
    return {
      id: `mirella-monthly-${month}-epic`,
      slot: 'monthly',
      period: month,
      isMirellaSpecial: false,
      title: pickOne(QUESTLINE_NAMES.monthly, `${seed}:mt2`),
      description: buildDynamicLore('monthly', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
      requirements,
      reward: {
        kind: 'item',
        itemId: rewardItem.id,
        tier: 'epic',
        label: rewardItem.label,
      },
    }
  }

  // 28% Legendary monthly — genuinely demanding multi-category card sink!
  const rewardItem = pickDistinct(pools.legendary, 1, `${seed}:mleg`)[0]
  const requirements = [
    ...(hCommon[0] ? [heroReq(hCommon[0], 2)] : []),
    ...(hRare ? [heroReq(hRare, 1)] : []),
    ...(wUncommon ? [itemReq(wUncommon, 2)] : []),
    ...(wRare ? [itemReq(wRare, 1)] : []),
    itemReq(commons[0], 6),
    itemReq(uncommons[0], 4),
    itemReq(rares[0], 2),
  ]
  return {
    id: `mirella-monthly-${month}-legendary`,
    slot: 'monthly',
    period: month,
    isMirellaSpecial: false,
    title: pickOne(QUESTLINE_NAMES.monthly, `${seed}:mt3`),
    description: buildDynamicLore('monthly', seed, requirementLabel(requirements[0]), requirementLabel(requirements[1])),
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

  const commons = pickDistinct(pools.gear.common, 2, `${seed}:gc`)
  const uncommons = pickDistinct(pools.gear.uncommon, 2, `${seed}:gu`)
  const rares = pickDistinct(pools.gear.rare, 2, `${seed}:gr`)
  const epicReq = pickDistinct(pools.epic, 1, `${seed}:ge`)[0]
  const wCommon = pools.weapons.common[0]
  const wUncommon = pools.weapons.uncommon[0]
  const wRare = pickDistinct(pools.weapons.rare, 1, `${seed}:gwr`)[0]
  const hCommon = pickDistinct(pools.heroes.common, 2, `${seed}:ghc`)
  const hRare = pickDistinct(pools.heroes.rare, 1, `${seed}:ghr`)[0]
  const hEpic = pickDistinct(pools.heroes.epic, 1, `${seed}:ghe`)[0]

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
    ...(hCommon[0] ? [heroReq(hCommon[0], 2)] : []),
    ...(hRare ? [heroReq(hRare, 1)] : []),
    ...(wCommon ? [itemReq(wCommon, 3)] : []),
    ...(wUncommon ? [itemReq(wUncommon, 2)] : []),
    ...(wRare ? [itemReq(wRare, 1)] : []),
    itemReq(commons[0], 6),
    itemReq(uncommons[0], 4),
    itemReq(rares[0], 2),
    ...(epicReq ? [itemReq(epicReq, 1)] : []),
  ]

  if (roll < 44) {
    const rewardItem = pickDistinct(pools.legendary, 1, `${seed}:gleg`)[0]
    reward = {
      kind: 'item',
      itemId: rewardItem.id,
      tier: 'legendary',
      label: rewardItem.label,
    }
  } else if (roll < 88) {
    const packCount = 3 + (qHash(`${seed}:gpackcnt`) % 2) // 3 or 4 Usvavala packs
    reward = {
      kind: 'pack',
      packId: 'usvavala',
      count: packCount,
      label: `${packCount}× Usvavala-korttipakka`,
    }
  } else {
    // 12% rare Mirella exclusive treasure (weighted so Unique stays genuinely rare!)
    const rewardItem = pickWeightedMirellaItem(`${seed}:gmir`, new Set(), { minTier: 'epic' })
    isMirellaSpecial = true
    reward = {
      kind: 'item',
      itemId: rewardItem.id,
      tier: itemTier(rewardItem.id).tier,
      label: rewardItem.label,
    }
    if (itemTier(rewardItem.id).tier === 'unique' && hEpic) {
      requirements = [heroReq(hEpic, 1), ...requirements]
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
export function buildMirellaQuests(profileKey, now, rawQuestState, gearStock = {}, ownedItemIds = new Set(), rawGlobalQuest = null, heroContext = null) {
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

  const heroesList = Array.isArray(heroContext?.heroes) ? heroContext.heroes : []
  const activeId = heroContext?.activeId ?? null
  const lockedIds = heroContext?.lockedIds instanceof Set ? heroContext.lockedIds : new Set()

  const enrichReq = (req) => {
    if (req.kind === 'hero') {
      const eligible = eligibleQuestHeroes(heroesList, req.heroName, req.heroTier, { activeId, lockedIds })
      const owned = eligible.length
      return {
        kind: 'hero',
        itemId: req.itemId,
        heroName: req.heroName,
        heroTier: req.heroTier,
        label: req.heroName,
        tier: HERO_TIER_KEYS[Number(req.heroTier ?? 0)] ?? 'common',
        count: req.count,
        owned,
        satisfied: owned >= req.count,
      }
    }
    const meta = allConsumables.find((c) => c.id === req.itemId)
    const owned = Math.max(0, Math.floor(Number(gearStock?.[req.itemId] ?? 0)))
    return {
      kind: meta?.slot === 'weapon' ? 'weapon' : 'gear',
      itemId: req.itemId,
      label: meta?.label ?? req.itemId,
      tier: itemTier(req.itemId).tier,
      count: req.count,
      owned,
      satisfied: owned >= req.count,
    }
  }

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
      const enrichedRequirements = base.requirements.map(enrichReq)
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
    const claimedSnap = claimed && state.claimedSnapshots?.[slot]?.period === period
      ? state.claimedSnapshots[slot]
      : null
    const specialSeed = `${profileKey}:special:${slot}:${period}`
    const specialChancePct = slot === 'monthly' ? specialChances.monthlyPercent : specialChances.dailyPercent
    const specialBps = Math.round(specialChancePct * 100)
    const rolledSpecial = claimedSnap
      ? claimedSnap.isMirellaSpecial
      : (specialBps > 0 && (qHash(specialSeed) % 10000) < specialBps)
    const base = claimedSnap
      ? {
          id: `mirella-${slot}-${period}-claimed`,
          slot,
          period,
          isMirellaSpecial: claimedSnap.isMirellaSpecial,
          title: claimedSnap.title,
          description: claimedSnap.description,
          requirements: [],
          reward: claimedSnap.reward,
        }
      : rolledSpecial
        ? buildMirellaSpecialQuest(slot, period, seed, pools, claimed ? new Set() : ownedItemIds)
        : slot === 'daily'
          ? buildDailyQuest(day, seed, pools)
          : slot === 'weekly'
            ? buildWeeklyQuest(week, seed, pools)
            : buildMonthlyQuest(month, seed, pools)

    const enrichedRequirements = claimed ? [] : base.requirements.map(enrichReq)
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
    const enrichedReqs = (g.requirements ?? []).map(enrichReq)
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
    favorBoostMultiplier: specialChances.boostMultiplier,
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
