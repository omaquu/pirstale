import { packRelease } from './packRelease.mjs'
import { normalizeCatalogRules, validateCatalogRules } from './catalogRules.mjs'
import { normalizeBossRules, validateBossRules } from './raidBosses.mjs'
import { isKnownCatalogCard, packContainsCard } from './packPools.mjs'
import { normalizeSlotBoost, normalizeSlotOdds } from '../player/slotMachine.mjs'
import { normalizeClawRules } from '../player/arcadeMachines.mjs'
import { DEFAULT_CRAFTING_RULES } from './equipment.mjs'

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// The auction house, vault and shop have their own profiles, saved with the Casino's.
const CASINO_PROFILES = ['casino', 'casino-classic', 'auction', 'vault', 'shop']

/** One Casino render profile: plain dev settings, at most 160 short values. */
function normalizeCasinoProfile(raw) {
  if (!isRecord(raw)) return undefined
  /** @type {Record<string, number | boolean | string>} */
  const out = {}
  for (const [key, value] of Object.entries(raw).slice(0, 160)) {
    if (!/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(key)) continue
    if ((typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean'
      || (typeof value === 'string' && value.length <= 40)) out[key] = value
  }
  return out
}

/** The Casino hall, dealer and render settings the admin saved for every player. */
export function normalizeCasinoRules(raw) {
  const source = isRecord(raw) ? raw : {}
  /** @type {Partial<Record<'casino' | 'casino-classic' | 'auction' | 'vault' | 'shop', Record<string, number | boolean | string>>>} */
  const render = {}
  for (const profile of CASINO_PROFILES) {
    const settings = normalizeCasinoProfile(isRecord(source.render) ? source.render[profile] : undefined)
    if (settings) render[profile] = settings
  }
  return {
    /** @type {'splat' | 'classic'} */
    style: source.style === 'classic' ? 'classic' : 'splat',
    /** @type {'goth' | 'cat' | 'vampire' | 'goth-flat'} */
    dealer: ['goth', 'goth-chip', 'cat', 'vampire'].includes(source.dealer) ? source.dealer
      : source.dealer === 'cat-rig' ? 'cat' : 'goth',
    render,
    ...(isRecord(source.slotOdds) ? { slotOdds: normalizeSlotOdds(source.slotOdds) } : {}),
    ...(isRecord(source.slotBoost) ? { slotBoost: normalizeSlotBoost(source.slotBoost) } : {}),
    ...(isRecord(source.claw) ? { claw: normalizeClawRules(source.claw) } : {}),
  }
}

const OVERLAY_ANCHORS = ['top-right', 'top-left', 'bottom-right', 'bottom-left', 'top-center', 'bottom-center']
const HUD_ANCHORS = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right']
const RAID_RENDER_PROFILES = [
  'default', 'myrskymeri', 'varjolukki',
  'kitt', 'lilith', 'gunslinger', 'sandworm', 'godzilla', 'muumipappa',
  'wow-player', 'kalma', 'kela', 'minotaur', 'iki-v2', 'jackpot', 'mimic',
]

function normalizeRaidRender(raw) {
  /** @type {Partial<Record<string, Record<string, number | boolean | string>>>} */
  const out = {}
  if (!isRecord(raw)) return out
  for (const profile of RAID_RENDER_PROFILES) {
    const settings = normalizeCasinoProfile(raw[profile])
    if (settings && Object.keys(settings).length) out[profile] = settings
  }
  return out
}

function clampNumber(value, min, max, fallback) {
  const num = Number(value)
  return Number.isFinite(num) ? Math.min(max, Math.max(min, num)) : fallback
}

function normalizeOverlayHud(raw) {
  const s = isRecord(raw) ? raw : {}
  /** @type {'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'} */
  const bossBarAnchor = HUD_ANCHORS.includes(s.overlayBossBarAnchor) ? s.overlayBossBarAnchor : 'bottom-center'
  /** @type {'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'} */
  const deckAnchor = HUD_ANCHORS.includes(s.overlayDeckAnchor) ? s.overlayDeckAnchor : 'bottom-left'
  /** @type {'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'} */
  const bossCardAnchor = HUD_ANCHORS.includes(s.overlayBossCardAnchor) ? s.overlayBossCardAnchor : 'bottom-right'
  /** @type {'row' | 'fan'} */
  const deckLayout = s.overlayDeckLayout === 'fan' ? 'fan' : 'row'
  /** @type {'left' | 'right'} */
  const deckDirection = s.overlayDeckDirection === 'left' ? 'left' : 'right'
  return {
    overlayBossBarEnabled: Boolean(s.overlayBossBarEnabled),
    overlayBossBarAnchor: bossBarAnchor,
    overlayBossBarOffsetX: clampNumber(s.overlayBossBarOffsetX, -500, 500, 0),
    overlayBossBarOffsetY: clampNumber(s.overlayBossBarOffsetY, -500, 500, 0),
    overlayBossBarScale: clampNumber(s.overlayBossBarScale, 0.3, 2, 0.78),
    overlayDeckEnabled: Boolean(s.overlayDeckEnabled),
    overlayDeckLayout: deckLayout,
    overlayDeckDirection: deckDirection,
    overlayDeckOverlap: clampNumber(s.overlayDeckOverlap, 0, 120, 53),
    overlayActiveCardOnBossBar: s.overlayActiveCardOnBossBar !== undefined ? Boolean(s.overlayActiveCardOnBossBar) : false,
    overlayDeckAnchor: deckAnchor,
    overlayDeckOffsetX: clampNumber(s.overlayDeckOffsetX, -500, 500, 0),
    overlayDeckOffsetY: clampNumber(s.overlayDeckOffsetY, -500, 500, 0),
    overlayDeckScale: clampNumber(s.overlayDeckScale, 0.3, 2, 0.88),
    overlayDeckFanAngle: clampNumber(s.overlayDeckFanAngle, 0, 45, 14),
    overlayBossCardEnabled: Boolean(s.overlayBossCardEnabled),
    overlayBossCardAnchor: bossCardAnchor,
    overlayBossCardOffsetX: clampNumber(s.overlayBossCardOffsetX, -500, 500, 0),
    overlayBossCardOffsetY: clampNumber(s.overlayBossCardOffsetY, -500, 500, 0),
    overlayBossCardScale: clampNumber(s.overlayBossCardScale, 0.3, 2, 1),
  }
}

/** OBS overlay layout settings saved by the admin for raid table, HUD & lootboxes. */
export function normalizeOverlayRules(raw) {
  const source = isRecord(raw) ? raw : {}
  const rawUsva = Math.round(clampNumber(source.dropUsvavalaPercent, 0, 100, 5))
  const rawArs = Math.round(clampNumber(source.dropArsenalPercent, 0, 100, 5))
  const rawEq = Math.round(clampNumber(source.dropEquipmentPercent, 0, 100, 5))
  const packSum = rawUsva + rawArs + rawEq
  const rateScale = packSum > 100 ? 100 / packSum : 1
  return {
    tableScale: clampNumber(source.tableScale, 0.3, 1.2, 1),
    tableOffsetX: clampNumber(source.tableOffsetX, -50, 50, 0),
    tableOffsetY: clampNumber(source.tableOffsetY, -50, 50, 0),
    /** @type {'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center'} */
    dropAnchor: OVERLAY_ANCHORS.includes(source.dropAnchor) ? source.dropAnchor : 'top-right',
    dropOffsetX: clampNumber(source.dropOffsetX, -50, 50, 0),
    dropOffsetY: clampNumber(source.dropOffsetY, -50, 50, 0),
    dropScale: clampNumber(source.dropScale, 0.25, 1.5, 1),
    dropIntervalMinutes: Math.round(clampNumber(source.dropIntervalMinutes, 5, 240, 60)),
    dropChancePercent: Math.round(clampNumber(source.dropChancePercent, 1, 100, 100)),
    dropClaimSeconds: Math.round(clampNumber(source.dropClaimSeconds, 15, 600, 120)),
    dropUsvavalaPercent: Math.floor(rawUsva * rateScale),
    dropArsenalPercent: Math.floor(rawArs * rateScale),
    dropEquipmentPercent: Math.floor(rawEq * rateScale),
    randomChestIntervalMinutes: Math.round(clampNumber(source.randomChestIntervalMinutes, 0, 240, 25)),
    promoIntervalMinutes: Math.round(clampNumber(source.promoIntervalMinutes, 0, 480, 150)),
    /** @type {'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center'} */
    clawAnchor: OVERLAY_ANCHORS.includes(source.clawAnchor) ? source.clawAnchor : 'bottom-left',
    clawOffsetX: clampNumber(source.clawOffsetX, -90, 90, 0),
    clawOffsetY: clampNumber(source.clawOffsetY, -90, 90, 0),
    clawScale: clampNumber(source.clawScale, 0.35, 1.5, 1),
    /** @type {'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center'} */
    wheelAnchor: OVERLAY_ANCHORS.includes(source.wheelAnchor) ? source.wheelAnchor : 'bottom-right',
    wheelOffsetX: clampNumber(source.wheelOffsetX, -90, 90, 0),
    wheelOffsetY: clampNumber(source.wheelOffsetY, -90, 90, 0),
    wheelScale: clampNumber(source.wheelScale, 0.35, 1.5, 1),
    hideTableBossHp: Boolean(source.hideTableBossHp),
    hud: normalizeOverlayHud(source.hud),
    render: normalizeRaidRender(source.render),
  }
}

function normalizeCraftingRules(raw) {
  const source = isRecord(raw) ? raw : {}
  const ch = isRecord(source.chances) ? source.chances : {}
  const normRow = (arr, def) =>
    def.map((fallback, idx) => Math.round(clampNumber(Array.isArray(arr) ? arr[idx] : undefined, 1, 99, fallback)))
  const normArr = (arr, def, min, max, roundInt = false) =>
    def.map((fallback, idx) => {
      const v = clampNumber(Array.isArray(arr) ? arr[idx] : undefined, min, max, fallback)
      return roundInt ? Math.round(v) : Math.round(v * 100) / 100
    })
  return {
    chances: {
      common: /** @type {[number, number, number, number]} */ (normRow(ch.common, DEFAULT_CRAFTING_RULES.chances.common)),
      uncommon: /** @type {[number, number, number]} */ (normRow(ch.uncommon, DEFAULT_CRAFTING_RULES.chances.uncommon)),
      rare: /** @type {[number, number]} */ (normRow(ch.rare, DEFAULT_CRAFTING_RULES.chances.rare)),
      epic: /** @type {[number]} */ (normRow(ch.epic, DEFAULT_CRAFTING_RULES.chances.epic)),
    },
    chanceMultiplier: Math.round(clampNumber(source.chanceMultiplier, 0.25, 3, DEFAULT_CRAFTING_RULES.chanceMultiplier) * 100) / 100,
    maxSpreadPercent: Math.round(clampNumber(source.maxSpreadPercent, 0, 20, DEFAULT_CRAFTING_RULES.maxSpreadPercent)),
    stepCosts: /** @type {[number, number, number, number]} */ (normArr(source.stepCosts, DEFAULT_CRAFTING_RULES.stepCosts, 0, 500, false)),
    stepDurationHours: /** @type {[number, number, number, number]} */ (normArr(source.stepDurationHours, DEFAULT_CRAFTING_RULES.stepDurationHours, 0, 72, false)),
  }
}

export function readGameRules(raw) {
  const bosses = normalizeBossRules(raw?.bosses)
  // Old installations could not select this edition. Never undo a subsequent admin removal.
  if (raw?.packRelease !== packRelease && raw?.bosses) {
    const first = bosses.seasons.find(season => season.id === 'season-1')
    if (first && !first.seasonPacks.includes('usvavala')) first.seasonPacks.push('usvavala')
    if (first && bosses.activeSeason === first.id) bosses.seasonPacks = [...first.seasonPacks]
  }
  return {
    packRelease,
    revision: Number.isSafeInteger(raw?.revision) && raw.revision >= 0 ? raw.revision : 0,
    bosses,
    catalog: normalizeCatalogRules(raw?.catalog),
    casino: normalizeCasinoRules(raw?.casino),
    overlay: normalizeOverlayRules(raw?.overlay),
    crafting: normalizeCraftingRules(raw?.crafting),
  }
}

function mergeDefinitions(current, patch) {
  if (!isRecord(patch)) throw new Error('Kortti- tai pakkamuutoksen muoto on virheellinen.')
  const entries = new Map(Object.entries(current))
  for (const [id, value] of Object.entries(patch)) {
    if (value === null) entries.delete(id)
    else entries.set(id, value)
  }
  return Object.fromEntries(entries)
}

export function updateGameRules(current, input) {
  if (!isRecord(input) || Object.keys(input).some(key => !['bosses', 'catalog', 'casino', 'overlay', 'crafting', 'expectedRevision'].includes(key))
    || (!Object.hasOwn(input, 'bosses') && !Object.hasOwn(input, 'catalog') && !Object.hasOwn(input, 'casino') && !Object.hasOwn(input, 'overlay') && !Object.hasOwn(input, 'crafting'))) {
    throw new Error('Valitse tallennettavat pelisäännöt.')
  }
  const next = { ...current, revision: current.revision + 1 }
  if (Object.hasOwn(input, 'crafting')) {
    if (!isRecord(input.crafting)) throw new Error('Craftausasetukset ovat virheelliset.')
    const mergedChances = isRecord(input.crafting.chances)
      ? { ...(current.crafting?.chances ?? DEFAULT_CRAFTING_RULES.chances), ...input.crafting.chances }
      : current.crafting?.chances
    next.crafting = normalizeCraftingRules({ ...current.crafting, ...input.crafting, chances: mergedChances })
  }
  if (Object.hasOwn(input, 'overlay')) {
    if (!isRecord(input.overlay)) throw new Error('OBS-asetukset ovat virheelliset.')
    const mergedHud = isRecord(input.overlay.hud)
      ? { ...(current.overlay?.hud ?? {}), ...input.overlay.hud }
      : current.overlay?.hud
    const mergedRender = isRecord(input.overlay.render)
      ? { ...(current.overlay?.render ?? {}), ...input.overlay.render }
      : current.overlay?.render
    next.overlay = normalizeOverlayRules({ ...current.overlay, ...input.overlay, hud: mergedHud, render: mergedRender })
  }
  if (Object.hasOwn(input, 'casino')) {
    if (!isRecord(input.casino) || JSON.stringify(input.casino).length > 16000) throw new Error('Pelisalin asetukset ovat virheelliset.')
    const mergedRender = isRecord(input.casino.render)
      ? { ...(current.casino?.render ?? {}), ...input.casino.render }
      : current.casino?.render
    const mergedOdds = isRecord(input.casino.slotOdds)
      ? { ...(current.casino?.slotOdds ?? {}), ...input.casino.slotOdds }
      : current.casino?.slotOdds
    const mergedBoost = isRecord(input.casino.slotBoost)
      ? { ...(current.casino?.slotBoost ?? {}), ...input.casino.slotBoost }
      : current.casino?.slotBoost
    const mergedClaw = isRecord(input.casino.claw)
      ? { ...(current.casino?.claw ?? {}), ...input.casino.claw }
      : current.casino?.claw
    next.casino = normalizeCasinoRules({
      ...current.casino,
      ...input.casino,
      render: mergedRender,
      slotOdds: mergedOdds,
      slotBoost: mergedBoost,
      claw: mergedClaw,
    })
  }
  if (Object.hasOwn(input, 'bosses')) {
    const bosses = validateBossRules(input.bosses)
    if (!bosses) throw new Error('Bossikierron asetukset ovat virheelliset.')
    next.bosses = bosses
  }
  if (Object.hasOwn(input, 'catalog')) {
    const patch = input.catalog
    if (!isRecord(patch) || Object.keys(patch).some(key => !['cards', 'packs', 'packCards'].includes(key)) || !Object.keys(patch).length) {
      throw new Error('Valitse tallennettavat kortit tai pakat.')
    }
    const packs = Object.hasOwn(patch, 'packs') ? mergeDefinitions(current.catalog.packs, patch.packs) : { ...current.catalog.packs }
    for (const [id, currentPack] of Object.entries(current.catalog.packs)) {
      if (currentPack.cardWeights && Object.hasOwn(packs, id) && isRecord(packs[id]) && !Object.hasOwn(packs[id], 'cardWeights')) {
        packs[id] = { ...packs[id], cardWeights: currentPack.cardWeights }
      }
    }
    if (Object.hasOwn(patch, 'packCards')) {
      if (!isRecord(patch.packCards)) throw new Error('Pakan korttimuutos on virheellinen.')
      for (const [id, weights] of Object.entries(patch.packCards)) {
        Object.defineProperty(packs, id, { enumerable: true, configurable: true, writable: true, value: {
          ...packs[id], cardWeights: mergeDefinitions(packs[id]?.cardWeights ?? {}, weights),
        } })
      }
    }
    const catalog = validateCatalogRules({
      cards: Object.hasOwn(patch, 'cards') ? mergeDefinitions(current.catalog.cards, patch.cards) : current.catalog.cards,
      packs,
    })
    if (!catalog || !Object.keys(catalog.cards).every(isKnownCatalogCard) ||
      Object.entries(catalog.packs).some(([id, pack]) => !Object.keys(pack.cardWeights ?? {}).every(card => packContainsCard(id, card)))) {
      throw new Error('Korttien tai pakkojen asetuksissa on tuntematon tunnus tai virheellinen arvo.')
    }
    next.catalog = catalog
  }
  return next
}