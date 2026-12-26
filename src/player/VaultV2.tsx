import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { PersonalChest, type ChestLootEntry, type ChestReceipt } from './PersonalChest'
import { sendKatko43 } from './sendKatko43'
import { UnitRoster43 } from './UnitRoster43'
import { packArt } from '../cards/artUrls'
import { KatkoPackOpening, type KatkoPackKind } from '../viewer/PackKatko43'
import { ownedKatkoPacks, useKatkoPacks } from './katkoPacks'
import { assembleCard, elements, type AwakenedGearCard, type PracticeTable } from '../cards/card'
import { allConsumables, cardStats, heroPowerScore, heroUpgradeLevel, itemHiddenStatSpec, itemPerkText, itemTier, maxGearSlotsForTier, slotLabels, slots, starterDraft } from '../cards/equipment.mjs'
import { heroAffinityOf, heroRoles, tiers } from '../cards/heroes.mjs'
import { availableHeroPacks, findHeroPack, heroPacks } from '../cards/heroPacks.mjs'
import { releasedPack } from '../cards/packRelease.mjs'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { fixedHero } from '../cards/usvavala.mjs'
import { EquipmentCardFace, equipmentCardPrint, type EquipmentItem } from '../viewer/EquipmentCardFace'
import { CardProvenancePanel } from '../viewer/CardProvenancePanel'
import { HeroCard, MiniHeroCard } from '../viewer/HeroCard'
import { PackOpeningModal, type PackModalData } from '../viewer/PackOpeningModal'
import { awardedHeroCards, awardedItems } from '../viewer/PackRewardCards'
import { favoriteLimit, loadCollection, persist, type Save } from '../viewer/playerProfile'
import { playerSession } from './account'
import { boosterPacks, equipmentPack, findShopPack, packContents } from './trading.mjs'
import {
  WORKSHOP_TRAY_EVENT,
  addGearToWorkshop,
  addHeroesToWorkshop,
  loadWorkshopTray,
  removeGearFromWorkshop,
  removeHeroesFromWorkshop,
  type WorkshopTray,
} from './workshopTray'

type HeroRow = NonNullable<PracticeTable['heroes']>[number]
type VaultTab = 'heroes' | 'gear' | 'packs'
type VaultViewMode = 'tables' | 'grid'
type HeroFilter = 'all' | 'favorites' | 'upgraded' | 'base'
type SortMode = 'newest' | 'name' | 'name_desc' | 'rarity' | 'power' | 'count' | 'hp' | 'attack' | 'shield' | 'default'

const TIER_RANK: Record<string, number> = Object.fromEntries(tiers.map((t, i) => [t.id, i]))

function heroAcquiredAt(row: HeroRow): number {
  const prov = row.hero.provenance
  const firstAt = typeof prov?.foundAt === 'number' ? prov.foundAt : 0
  const hist = prov?.history
  const lastHistAt = Array.isArray(hist) && hist.length > 0 ? Number(hist[hist.length - 1]?.at ?? 0) : 0
  return Math.max(firstAt, lastHistAt)
}

function onShelfCardParallaxMove(e: ReactPointerEvent<HTMLElement>) {
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return
  const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))
  const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1))
  el.style.setProperty('--px-ry', `${(nx * 14).toFixed(2)}deg`)
  el.style.setProperty('--px-rx', `${(-ny * 12).toFixed(2)}deg`)
  el.style.setProperty('--px-gx', `${((nx + 1) * 50).toFixed(1)}%`)
  el.style.setProperty('--px-gy', `${((ny + 1) * 50).toFixed(1)}%`)
  el.style.setProperty('--px-go', '1')
}

function onShelfCardParallaxLeave(e: ReactPointerEvent<HTMLElement>) {
  const el = e.currentTarget
  el.style.setProperty('--px-ry', '0deg')
  el.style.setProperty('--px-rx', '0deg')
  el.style.setProperty('--px-go', '0')
}

type OwnedPackEntry = {
  key: string
  packId: string
  artId: string
  name: string
  subtitle: string
  kind: 'booster' | 'hero' | KatkoPackKind
  cover?: string
  count: number
  color?: string
}

const SHOWCASE_STORAGE_KEY = 'pirstale:vault-showcase-v2'
const LEGACY_SHOWCASE_KEY = 'pirstale:vault-showcase'
const SHOWCASE_LIMIT = 6
const GRID_PAGE_SIZE = 60
const SHELF_PAGE_SIZE = 4

type ShowcaseEntry =
  | { kind: 'hero'; id: string }
  | { kind: 'gear'; id: string }
  | { kind: 'pack'; id: string }

function showcaseKey(entry: ShowcaseEntry) {
  return `${entry.kind}:${entry.id}`
}

function loadShowcaseEntries(): ShowcaseEntry[] {
  try {
    const raw = localStorage.getItem(SHOWCASE_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed
          .filter((x): x is ShowcaseEntry => Boolean(x && typeof x === 'object' && (x.kind === 'hero' || x.kind === 'gear' || x.kind === 'pack') && typeof x.id === 'string'))
          .slice(0, SHOWCASE_LIMIT)
      }
    }
    const legacy = localStorage.getItem(LEGACY_SHOWCASE_KEY)
    if (legacy) {
      const parsed = JSON.parse(legacy)
      if (Array.isArray(parsed)) {
        return parsed
          .filter((x): x is string => typeof x === 'string')
          .slice(0, SHOWCASE_LIMIT)
          .map((id) => ({ kind: 'hero' as const, id }))
      }
    }
  } catch {}
  return []
}

function heroPackKeyOf(hero: HeroRow['hero']): string {
  if (hero.packId) return hero.packId
  if (fixedHero(hero.name)) return 'usvavala'
  return 'core'
}

function heroEquippedCount(draft: HeroRow['draft']) {
  return (draft.weapon ? 1 : 0) + Object.values(draft.parts ?? {}).filter(Boolean).length
}

export default function VaultV2({
  table,
  save,
  section: controlledSection,
  onSection,
  unreadSections = [],
  unreadIds,
  recentNewIds,
  connected = true,
  onTableChange,
  onSaveChange,
  onGoTo,
}: {
  table?: PracticeTable
  save: Save
  section?: VaultTab
  onSection?: (next: VaultTab) => void
  unreadSections?: VaultTab[]
  unreadIds?: Record<VaultTab, string[]>
  recentNewIds?: Record<VaultTab, string[]>
  connected?: boolean
  onTableChange?: (next: PracticeTable) => void
  onSaveChange?: (updater: Save | ((current: Save) => Save)) => void
  onGoTo: (tab: 'workshop' | 'binder') => void
}) {
  const [localSection, setLocalSection] = useState<VaultTab>(controlledSection ?? 'heroes')
  const section = controlledSection ?? localSection
  const setSection = (next: VaultTab) => {
    setLocalSection(next)
    onSection?.(next)
  }
  const [viewMode] = useState<VaultViewMode>('grid')
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadCollection().favorites ?? [])
  const [heroFilter, setHeroFilter] = useState<HeroFilter>('all')
  const [packFilter, setPackFilter] = useState<string>('all')
  const [rarityFilter, setRarityFilter] = useState<string>('all')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [elementFilter, setElementFilter] = useState<string>('all')
  const [gearSlotFilter, setGearSlotFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const hasInitialNew = Boolean(
    unreadSections.length
    || (recentNewIds && (recentNewIds.heroes.length || recentNewIds.gear.length || recentNewIds.packs.length))
    || (unreadIds && (unreadIds.heroes.length || unreadIds.gear.length || unreadIds.packs.length)),
  )
  const [sortBy, setSortBy] = useState<SortMode>(hasInitialNew ? 'newest' : 'power')
  const [page, setPage] = useState(1)
  const [shelfPage, setShelfPage] = useState(1)
  const [showcaseEntries, setShowcaseEntries] = useState<ShowcaseEntry[]>(() => loadShowcaseEntries())
  const [workshopTray, setWorkshopTray] = useState<WorkshopTray>(() => loadWorkshopTray(save.profile))
  const [showcasePickerOpen, setShowcasePickerOpen] = useState(false)
  const [showcasePickerTab, setShowcasePickerTab] = useState<VaultTab>('heroes')
  const katko = useKatkoPacks()
  const [chestModal, setChestModal] = useState<ChestReceipt | null>(null)
  const [openTarget, setOpenTarget] = useState<OwnedPackEntry | null>(null)
  const [opening, setOpening] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [inspectCard, setInspectCard] = useState<
    | { kind: 'hero'; row: HeroRow; count: number; active: boolean }
    | { kind: 'gear'; item: EquipmentItem; count: number }
    | { kind: 'awakened'; card: AwakenedGearCard; item: EquipmentItem }
    | null
  >(null)
  const inspectHeroRef = useRef<HTMLDivElement>(null)
  const equippedShelfRef = useRef<HTMLDivElement>(null)
  const baseShelfRef = useRef<HTMLDivElement>(null)
  const handledNewSigRef = useRef('')

  const newHeroSet = useMemo(
    () => new Set<string>([...(recentNewIds?.heroes ?? []), ...(unreadIds?.heroes ?? [])]),
    [recentNewIds?.heroes, unreadIds?.heroes],
  )
  const newGearSet = useMemo(
    () => new Set<string>([...(recentNewIds?.gear ?? []), ...(unreadIds?.gear ?? [])]),
    [recentNewIds?.gear, unreadIds?.gear],
  )
  const newPackSet = useMemo(
    () => new Set<string>([...(recentNewIds?.packs ?? []), ...(unreadIds?.packs ?? [])]),
    [recentNewIds?.packs, unreadIds?.packs],
  )

  const newArrivalSig = useMemo(() => {
    const h = [...newHeroSet].sort().join(',')
    const g = [...newGearSet].sort().join(',')
    const p = [...newPackSet].sort().join(',')
    return `${h}|${g}|${p}`
  }, [newHeroSet, newGearSet, newPackSet])

  // Whenever the player enters Varasto with a `!` notification (or receives fresh cards),
  // automatically prioritize the newest cards FIRST and jump to the tab containing them if needed.
  useEffect(() => {
    if (newArrivalSig === '||' || newArrivalSig === handledNewSigRef.current) return
    handledNewSigRef.current = newArrivalSig
    setSortBy('newest')
    const currentHasNew =
      (section === 'heroes' && newHeroSet.size > 0)
      || (section === 'gear' && newGearSet.size > 0)
      || (section === 'packs' && newPackSet.size > 0)
    if (!currentHasNew) {
      if (newHeroSet.size > 0) setSection('heroes')
      else if (newGearSet.size > 0) setSection('gear')
      else if (newPackSet.size > 0) setSection('packs')
    }
  }, [newArrivalSig, section, newHeroSet, newGearSet, newPackSet])

  const scrollShelf = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    const el = ref.current
    if (!el) return
    const delta = Math.max(240, Math.round(el.clientWidth * 0.72))
    el.scrollBy({ left: dir * delta, behavior: 'smooth' })
  }

  const hasShowcaseEntry = (kind: ShowcaseEntry['kind'], id: string) =>
    showcaseEntries.some((e) => e.kind === kind && e.id === id)

  const toggleShowcaseEntry = (entry: ShowcaseEntry) => {
    setShowcaseEntries((prev) => {
      const k = showcaseKey(entry)
      const exists = prev.some((e) => showcaseKey(e) === k)
      const next = exists ? prev.filter((e) => showcaseKey(e) !== k) : prev.length < SHOWCASE_LIMIT ? [...prev, entry] : prev
      try { localStorage.setItem(SHOWCASE_STORAGE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }

  const resetShowcase = () => {
    setShowcaseEntries([])
    try {
      localStorage.removeItem(SHOWCASE_STORAGE_KEY)
      localStorage.removeItem(LEGACY_SHOWCASE_KEY)
    } catch {}
  }

  useEffect(() => {
    setPage(1)
    setShelfPage(1)
  }, [section, viewMode, heroFilter, packFilter, rarityFilter, roleFilter, elementFilter, gearSlotFilter, search, sortBy])

  useEffect(() => {
    const syncTray = () => setWorkshopTray(loadWorkshopTray(save.profile))
    syncTray()
    window.addEventListener(WORKSHOP_TRAY_EVENT, syncTray)
    return () => window.removeEventListener(WORKSHOP_TRAY_EVENT, syncTray)
  }, [save.profile])

  useEffect(() => {
    const syncFav = () => setFavoriteIds(loadCollection().favorites ?? [])
    window.addEventListener('pirstale:favorites', syncFav)
    window.addEventListener('storage', syncFav)
    return () => {
      window.removeEventListener('pirstale:favorites', syncFav)
      window.removeEventListener('storage', syncFav)
    }
  }, [])

  function toggleFavorite(heroId: string) {
    let addedToFav = false
    updateSaveState((current) => {
      const ownedSet = new Set(heroes.map((h) => h.hero.id))
      const curFavs = (current.favorites ?? loadCollection().favorites ?? []).filter((id) => ownedSet.has(id))
      const isFav = curFavs.includes(heroId)
      if (!isFav && curFavs.length >= favoriteLimit) return current
      addedToFav = !isFav
      const nextFavs = isFav ? curFavs.filter((id) => id !== heroId) : [...curFavs, heroId]
      setFavoriteIds(nextFavs)
      window.setTimeout(() => window.dispatchEvent(new Event('pirstale:favorites')), 0)
      return { ...current, favorites: nextFavs }
    })
    if (addedToFav) {
      setWorkshopTray(addHeroesToWorkshop(save.profile, [heroId]))
    }
  }

  // Ensure all favorite hero cards are automatically synced to Korttipaja's own tray
  useEffect(() => {
    const ownedIds = new Set((table?.heroes ?? []).map((r) => r.hero.id))
    const missingFavs = favoriteIds.filter((id) => ownedIds.has(id) && !workshopTray.heroes.includes(id))
    if (missingFavs.length > 0) {
      setWorkshopTray(addHeroesToWorkshop(save.profile, missingFavs))
    }
  }, [favoriteIds, table?.heroes, workshopTray.heroes, save.profile])

  async function selectHero(targetId: string) {
    if (busy || !connected || requiresLogin || targetId === activeHeroId) return
    const activeDraft = table?.ownDraft ?? save.draft ?? starterDraft
    const gen = table?.ownCondition?.generation ?? save.generation
    setBusy(true)
    setNotice('')
    try {
      const res = await workshopFetch('?select=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...activeDraft,
          profile: save.profile,
          active: activeHeroId,
          select: targetId,
          generation: gen,
        }),
        signal: AbortSignal.timeout(8000),
      })
      const next = await res.json().catch(() => null) as PracticeTable | null
      if (!res.ok || !next) {
        setNotice('Kortin valinta epäonnistui.')
      } else {
        onTableChange?.(next)
        if (next.ownDraft && next.ownCondition) {
          updateSaveState((cur) => ({
            ...cur,
            draft: { ...next.ownDraft!, player: cur.draft.player },
            generation: next.ownCondition!.generation,
          }))
        }
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setNotice('Yhteysvirhe kortin valinnassa.')
    } finally {
      setBusy(false)
    }
  }

  const heroInWorkshop = (heroId: string) => workshopTray.heroes.includes(heroId)
  const gearInWorkshop = (itemId: string) => workshopTray.gear.includes(itemId)
  const workshopTrayCount = workshopTray.heroes.length + workshopTray.gear.length
  const toggleHeroWorkshop = (row: HeroRow) => {
    const inTray = heroInWorkshop(row.hero.id)
    const next = inTray
      ? removeHeroesFromWorkshop(save.profile, [row.hero.id])
      : addHeroesToWorkshop(save.profile, [row.hero.id])
    setWorkshopTray(next)
    setNotice(inTray ? `📦 ${row.hero.name} poistettu Korttipajasta (säilyy varastossa).` : `⚒ ${row.hero.name} lähetetty Korttipajaan!`)
  }
  const sendGroupToWorkshop = (name: string, tier: number) => {
    const ids = heroes.filter((r) => r.hero.name === name && r.hero.tier === tier).map((r) => r.hero.id)
    if (!ids.length) return
    const next = addHeroesToWorkshop(save.profile, ids)
    setWorkshopTray(next)
    setNotice(`⚒ Kaikki ${name} (${ids.length} kpl) lähetetty Korttipajaan!`)
  }
  const toggleGearWorkshop = (item: EquipmentItem) => {
    const inTray = gearInWorkshop(item.id)
    const next = inTray
      ? removeGearFromWorkshop(save.profile, item.id)
      : addGearToWorkshop(save.profile, item.id)
    setWorkshopTray(next)
    setNotice(inTray ? `📦 ${item.label} poistettu Korttipajasta (säilyy varastossa).` : `⚒ ${item.label} lähetetty Korttipajaan!`)
  }

  const hasActiveFilters = Boolean(search.trim() || packFilter !== 'all' || rarityFilter !== 'all' || roleFilter !== 'all' || elementFilter !== 'all' || gearSlotFilter !== 'all' || heroFilter !== 'all')
  const clearFilters = () => {
    setHeroFilter('all')
    setPackFilter('all')
    setRarityFilter('all')
    setRoleFilter('all')
    setElementFilter('all')
    setGearSlotFilter('all')
    setSearch('')
  }

  const requiresLogin = connected && !playerSession() && !isTwitchExtension() && !isBrowserLocalTable()
  const heroes = table?.heroes ?? []
  const activeHeroId = table?.active ?? table?.ownDraft?.hero?.id
  const personalChests = table?.personalChests ?? 0
  const showStarter = !requiresLogin && table && heroes.length === 0 && table.starterChestClaimed === false

  // Discover all hero packs present in the player's collection (e.g. Usvavala, Peruspakka, etc.)
  const availablePackTabs = useMemo(() => {
    const counts = new Map<string, number>()
    for (const row of heroes) {
      const pk = heroPackKeyOf(row.hero)
      counts.set(pk, (counts.get(pk) ?? 0) + 1)
    }
    const list: { id: string; label: string; count: number }[] = []
    for (const hp of heroPacks) {
      const c = counts.get(hp.id) ?? 0
      if (c > 0) list.push({ id: hp.id, label: hp.name, count: c })
    }
    for (const [id, c] of counts.entries()) {
      if (list.some((x) => x.id === id)) continue
      const meta = findHeroPack(id)
      list.push({ id, label: meta?.name ?? (id === 'core' ? 'Peruspakka' : id), count: c })
    }
    return list
  }, [heroes])

  // Split heroes into Equipped/Upgraded default showcase vs Stacked Base cards + flat sorted list
  const { defaultShowcaseHeroes, baseStacks, allFilteredHeroes } = useMemo(() => {
    const q = search.trim().toLowerCase()
    const equipped: { row: HeroRow; eqCount: number; upLvl: number; active: boolean; power: number }[] = []
    const baseMap = new Map<string, { key: string; rep: HeroRow; count: number; hasActive: boolean; power: number }>()
    const allRows: { row: HeroRow; eqCount: number; upLvl: number; active: boolean; power: number }[] = []

    const heroIndexMap = new Map<string, number>()
    heroes.forEach((r, idx) => heroIndexMap.set(r.hero.id, idx))

    const sortHero = (a: HeroRow, b: HeroRow) => {
      if (sortBy === 'newest') {
        const aNew = newHeroSet.has(a.hero.id) ? 1 : 0
        const bNew = newHeroSet.has(b.hero.id) ? 1 : 0
        if (bNew !== aNew) return bNew - aNew
        const timeDiff = heroAcquiredAt(b) - heroAcquiredAt(a)
        if (timeDiff !== 0) return timeDiff
        return (heroIndexMap.get(b.hero.id) ?? 0) - (heroIndexMap.get(a.hero.id) ?? 0)
      }
      if (sortBy === 'power') return heroPowerScore(b.draft) - heroPowerScore(a.draft) || b.hero.tier - a.hero.tier
      if (sortBy === 'rarity') return b.hero.tier - a.hero.tier || heroPowerScore(b.draft) - heroPowerScore(a.draft) || a.hero.name.localeCompare(b.hero.name, 'fi')
      if (sortBy === 'name') return a.hero.name.localeCompare(b.hero.name, 'fi') || b.hero.tier - a.hero.tier
      if (sortBy === 'name_desc') return b.hero.name.localeCompare(a.hero.name, 'fi') || b.hero.tier - a.hero.tier
      if (sortBy === 'hp') return cardStats(b.draft).vitality - cardStats(a.draft).vitality || b.hero.tier - a.hero.tier
      if (sortBy === 'attack') return cardStats(b.draft).attack - cardStats(a.draft).attack || b.hero.tier - a.hero.tier
      if (sortBy === 'shield') return cardStats(b.draft).shield - cardStats(a.draft).shield || b.hero.tier - a.hero.tier
      return b.hero.tier - a.hero.tier || heroPowerScore(b.draft) - heroPowerScore(a.draft) || a.hero.name.localeCompare(b.hero.name, 'fi')
    }

    for (const row of heroes) {
      const pk = heroPackKeyOf(row.hero)
      if (packFilter !== 'all' && pk !== packFilter) continue
      const affinity = heroAffinityOf(row.hero)
      const rowTierId = tiers[row.hero.tier]?.id ?? 'common'
      const tierLabel = tiers[row.hero.tier]?.label ?? ''
      if (q && !row.hero.name.toLowerCase().includes(q) && !affinity.toLowerCase().includes(q) && !tierLabel.toLowerCase().includes(q)) continue
      if (rarityFilter !== 'all' && rowTierId !== rarityFilter) continue
      if (roleFilter !== 'all' && affinity !== roleFilter) continue
      if (elementFilter !== 'all') {
        const cardEl = cardStats(row.draft).element
        if (cardEl !== elementFilter) continue
      }
      const eqCount = heroEquippedCount(row.draft)
      const upLvl = heroUpgradeLevel(row.hero)
      const active = row.hero.id === activeHeroId
      const power = heroPowerScore(row.draft)
      const isUpOrEq = eqCount > 0 || upLvl > 0
      const isFav = favoriteIds.includes(row.hero.id)

      if (
        heroFilter === 'all'
        || (heroFilter === 'favorites' && isFav)
        || (heroFilter === 'upgraded' && isUpOrEq)
        || (heroFilter === 'base' && !isUpOrEq)
      ) {
        allRows.push({ row, eqCount, upLvl, active, power })
      }
      if (isUpOrEq) {
        equipped.push({ row, eqCount, upLvl, active, power })
      } else {
        const key = `${row.hero.name}|${row.hero.tier}|${affinity}|${pk}`
        const ex = baseMap.get(key)
        if (ex) {
          ex.count += 1
          if (active || (!ex.hasActive && power > ex.power)) {
            if (active) ex.hasActive = true
            ex.rep = row
            ex.power = power
          }
        } else {
          baseMap.set(key, { key, rep: row, count: 1, hasActive: active, power })
        }
      }
    }

    equipped.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || sortHero(a.row, b.row))
    const stacks = Array.from(baseMap.values()).sort((a, b) => (b.hasActive ? 1 : 0) - (a.hasActive ? 1 : 0) || sortHero(a.rep, b.rep))
    allRows.sort((a, b) => sortHero(a.row, b.row))
    return {
      defaultShowcaseHeroes: equipped,
      baseStacks: stacks,
      allFilteredHeroes: allRows,
    }
  }, [heroes, activeHeroId, favoriteIds, search, packFilter, rarityFilter, roleFilter, elementFilter, heroFilter, sortBy, newHeroSet])

  const countGear = (id: string) => (table?.browserCardsImported ? 0 : save.copies[id] ?? 0) + (table?.gearStock?.[id] ?? 0)
  const recentLootItemIds = useMemo(() => {
    const ids = new Set<string>()
    for (const item of awardedItems(table?.loot ?? [])) ids.add(item.id)
    return ids
  }, [table?.loot])
  const awakenedGearList = useMemo(() => {
    const q = search.trim().toLowerCase()
    const raw = table?.awakenedGear ?? []
    const list = raw
      .map((card, idx) => ({ card, idx, item: allConsumables.find((c) => c.id === card.itemId) }))
      .filter((x): x is { card: AwakenedGearCard; idx: number; item: EquipmentItem } => {
        if (!x.item) return false
        if (q && !x.item.label.toLowerCase().includes(q)) return false
        if (rarityFilter !== 'all' && itemTier(x.item.id).tier !== rarityFilter) return false
        if (elementFilter !== 'all' && x.item.element !== elementFilter) return false
        if (gearSlotFilter !== 'all' && x.item.slot !== gearSlotFilter) return false
        return true
      })
    if (sortBy === 'newest') {
      list.sort((a, b) => (b.card.createdAt ?? b.idx) - (a.card.createdAt ?? a.idx))
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.item.label.localeCompare(b.item.label, 'fi'))
    } else if (sortBy === 'name_desc') {
      list.sort((a, b) => b.item.label.localeCompare(a.item.label, 'fi'))
    } else if (sortBy === 'rarity') {
      list.sort((a, b) => (TIER_RANK[itemTier(b.item.id).tier] ?? 0) - (TIER_RANK[itemTier(a.item.id).tier] ?? 0) || a.item.label.localeCompare(b.item.label, 'fi'))
    } else {
      list.sort((a, b) => (b.card.qualityPct ?? 0) - (a.card.qualityPct ?? 0) || a.item.label.localeCompare(b.item.label, 'fi'))
    }
    return list
  }, [table?.awakenedGear, search, rarityFilter, elementFilter, gearSlotFilter, sortBy])
  const allOwnedGear = useMemo(
    () => allConsumables.filter((item) => countGear(item.id) > 0),
    [table?.gearStock, table?.browserCardsImported, save.copies],
  )
  const gearList = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = allConsumables.filter((item) => {
      if (countGear(item.id) <= 0) return false
      if (q && !item.label.toLowerCase().includes(q)) return false
      if (rarityFilter !== 'all' && itemTier(item.id).tier !== rarityFilter) return false
      if (elementFilter !== 'all' && item.element !== elementFilter) return false
      if (gearSlotFilter !== 'all' && item.slot !== gearSlotFilter) return false
      return true
    })
    if (sortBy === 'newest') {
      list.sort((a, b) => {
        const aNew = newGearSet.has(a.id) ? 2 : recentLootItemIds.has(a.id) ? 1 : 0
        const bNew = newGearSet.has(b.id) ? 2 : recentLootItemIds.has(b.id) ? 1 : 0
        if (bNew !== aNew) return bNew - aNew
        return (TIER_RANK[itemTier(b.id).tier] ?? 0) - (TIER_RANK[itemTier(a.id).tier] ?? 0) || a.label.localeCompare(b.label, 'fi')
      })
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.label.localeCompare(b.label, 'fi'))
    } else if (sortBy === 'name_desc') {
      list.sort((a, b) => b.label.localeCompare(a.label, 'fi'))
    } else if (sortBy === 'rarity') {
      list.sort((a, b) => (TIER_RANK[itemTier(b.id).tier] ?? 0) - (TIER_RANK[itemTier(a.id).tier] ?? 0) || a.label.localeCompare(b.label, 'fi'))
    } else {
      list.sort((a, b) => countGear(b.id) - countGear(a.id) || a.label.localeCompare(b.label, 'fi'))
    }
    return list
  }, [table?.gearStock, table?.browserCardsImported, save.copies, search, rarityFilter, elementFilter, gearSlotFilter, sortBy, newGearSet, recentLootItemIds])

  const ownedPacks = useMemo(() => {
    const packInv = table?.heroPackInventory ?? {}
    const boosterIds = new Set(boosterPacks.map((p) => p.id))
    const seen = new Set<string>()
    const out: OwnedPackEntry[] = []
    for (const pack of boosterPacks) {
      if (!releasedPack(pack.id)) continue
      seen.add(pack.id)
      const count = pack.id === equipmentPack.id ? (table?.packs ?? 0) : (packInv[pack.id] ?? 0)
      if (count > 0) out.push({ key: `b:${pack.id}`, packId: pack.id, artId: pack.id, name: pack.name, subtitle: packContents(pack.id), kind: 'booster', count, color: pack.color })
    }
    for (const pack of heroPacks) {
      if (!releasedPack(pack.id)) continue
      seen.add(pack.id)
      const count = packInv[pack.id] ?? 0
      if (count > 0) out.push({ key: `h:${pack.id}`, packId: pack.id, artId: pack.id, name: pack.name, subtitle: pack.theme, kind: 'hero', count, color: pack.color })
    }
    for (const [id, rawCount] of Object.entries(packInv)) {
      const count = Number(rawCount ?? 0)
      if (!releasedPack(id) || count <= 0 || seen.has(id)) continue
      seen.add(id)
      const meta = findShopPack(id) ?? findHeroPack(id)
      out.push({ key: `x:${id}`, packId: id, artId: id, name: meta?.name ?? id, subtitle: meta?.theme ?? packContents(id), kind: boosterIds.has(id) ? 'booster' : 'hero', count, color: meta?.color })
    }
    if ((table?.characterPacks ?? 0) > 0) {
      const freeTheme = availableHeroPacks(table?.rules?.catalog)[0]
      if (freeTheme) out.push({ key: 'voucher', packId: freeTheme.id, artId: freeTheme.id, name: 'Hahmopaketti', subtitle: `Avaa ${freeTheme.name}-teemapakka`, kind: 'hero', count: table!.characterPacks!, color: freeTheme.color })
    }
    out.push(...ownedKatkoPacks(katko.account))
    const q = search.trim().toLowerCase()
    const filtered = q ? out.filter((p) => p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)) : out
    if (sortBy === 'newest') {
      filtered.sort((a, b) => {
        const aNew = (newPackSet.has(a.packId) || (a.key === 'voucher' && newPackSet.has('generic'))) ? 1 : 0
        const bNew = (newPackSet.has(b.packId) || (b.key === 'voucher' && newPackSet.has('generic'))) ? 1 : 0
        if (bNew !== aNew) return bNew - aNew
        return b.count - a.count || a.name.localeCompare(b.name, 'fi')
      })
    } else if (sortBy === 'name') {
      filtered.sort((a, b) => a.name.localeCompare(b.name, 'fi'))
    } else if (sortBy === 'name_desc') {
      filtered.sort((a, b) => b.name.localeCompare(a.name, 'fi'))
    }
    return filtered
  }, [katko.account, table?.heroPackInventory, table?.packs, table?.characterPacks, table?.rules?.catalog, search, sortBy, newPackSet])

  const totalPacks = ownedPacks.reduce((s, p) => s + p.count, 0)
  const totalGearCount = gearList.reduce((s, item) => s + countGear(item.id), 0) + awakenedGearList.length

  // Resolved Lasivitriini display items: supports ANY mix of Heroes, Weapons, Gear, AND Card Packs!
  type ResolvedShowcaseItem =
    | { key: string; kind: 'hero'; row: HeroRow; eqCount: number; upLvl: number; active: boolean; power: number }
    | { key: string; kind: 'gear'; item: EquipmentItem; count: number }
    | { key: string; kind: 'pack'; pack: OwnedPackEntry }

  const { resolvedShowcase, isCustomShowcase } = useMemo(() => {
    const custom: ResolvedShowcaseItem[] = []
    for (const entry of showcaseEntries) {
      if (entry.kind === 'hero') {
        const row = heroes.find((r) => r.hero.id === entry.id)
        if (row) {
          custom.push({
            key: `hero:${row.hero.id}`,
            kind: 'hero',
            row,
            eqCount: heroEquippedCount(row.draft),
            upLvl: heroUpgradeLevel(row.hero),
            active: row.hero.id === activeHeroId,
            power: heroPowerScore(row.draft),
          })
        }
      } else if (entry.kind === 'gear') {
        const item = allOwnedGear.find((g) => g.id === entry.id)
        if (item) {
          custom.push({ key: `gear:${item.id}`, kind: 'gear', item, count: countGear(item.id) })
        }
      } else if (entry.kind === 'pack') {
        const pack = ownedPacks.find((p) => p.packId === entry.id)
        if (pack) {
          custom.push({ key: `pack:${pack.packId}`, kind: 'pack', pack })
        }
      }
    }
    if (custom.length > 0) return { resolvedShowcase: custom, isCustomShowcase: true }
    return {
      resolvedShowcase: defaultShowcaseHeroes.map((h) => ({ key: `hero:${h.row.hero.id}`, kind: 'hero' as const, ...h })),
      isCustomShowcase: false,
    }
  }, [showcaseEntries, heroes, allOwnedGear, ownedPacks, defaultShowcaseHeroes, activeHeroId])

  const renderLasivitriini = () => (
    <section className="v2-vault-table is-equipped">
      <div className="v2-vault-shelf-wrap">
        {resolvedShowcase.length > 1 && (
          <button
            type="button"
            className="v2-vault-shelf-arrow is-left"
            aria-label="Selaa lasivitriinin kortteja vasemmalle"
            onClick={() => scrollShelf(equippedShelfRef, -1)}
          >
            ‹
          </button>
        )}
        <div className="v2-vault-pedestals" ref={equippedShelfRef}>
          {resolvedShowcase.length === 0 ? (
            <p className="v2-vault-empty-shelf">Ei kortteja lasivitriinissä. Valitse hahmoja, aseita, varusteita tai pakkoja!</p>
          ) : resolvedShowcase.map((entry) => {
            if (entry.kind === 'hero') {
              const { row, eqCount, upLvl, active, power } = entry
              const card = assembleCard(row.draft, row.condition)
              return (
                <button
                  key={entry.key}
                  type="button"
                  className={`v2-vault-pedestal ${active ? 'is-active' : ''}`}
                  onPointerMove={onShelfCardParallaxMove}
                  onPointerLeave={onShelfCardParallaxLeave}
                  onClick={() => setInspectCard({ kind: 'hero', row, count: 1, active })}
                >
                  <span className="v2-vault-power-top-left" title="Kortin kokonaisvoima">⚡{power}</span>
                  <div className="v2-vault-pedestal-card v2-parallax-card">
                    <MiniHeroCard card={card} active={false} disabled />
                    <span className="v2-parallax-glare" aria-hidden="true" />
                  </div>
                  <div className="v2-vault-pedestal-stand" aria-hidden="true" />
                  <span className="v2-vault-plaque">
                    {active ? '★ ' : ''}{row.hero.name} · {eqCount}/{maxGearSlotsForTier(row.hero) + 1}
                    {upLvl > 0 ? ` · +${upLvl}` : ''}
                  </span>
                </button>
              )
            }
            if (entry.kind === 'gear') {
              const { item, count } = entry
              return (
                <button
                  key={entry.key}
                  type="button"
                  className="v2-vault-pedestal"
                  onPointerMove={onShelfCardParallaxMove}
                  onPointerLeave={onShelfCardParallaxLeave}
                  onClick={() => setInspectCard({ kind: 'gear', item, count })}
                >
                  <div className="v2-vault-pedestal-card is-gear-pedestal v2-parallax-card">
                    <div className="collectible item-card v2-vault-shelf-gear-face" {...equipmentCardPrint(item)}>
                      <EquipmentCardFace item={item} state={`${count} kpl`} />
                    </div>
                    <span className="v2-parallax-glare" aria-hidden="true" />
                  </div>
                  <div className="v2-vault-pedestal-stand" aria-hidden="true" />
                  <span className="v2-vault-plaque">{item.label} · ×{count}</span>
                </button>
              )
            }
            const { pack } = entry
            return (
              <button
                key={entry.key}
                type="button"
                className="v2-vault-pedestal is-pack-pedestal"
                onPointerMove={onShelfCardParallaxMove}
                onPointerLeave={onShelfCardParallaxLeave}
                onClick={() => setOpenTarget(pack)}
              >
                <span className="v2-vault-stack-count">×{pack.count}</span>
                <div className="v2-vault-pedestal-card is-pack-card v2-parallax-card">
                  <img className="v2-vault-pedestal-pack-img" src={pack.cover ?? packArt(pack.artId)} alt={pack.name} />
                  <span className="v2-parallax-glare" aria-hidden="true" />
                </div>
                <div className="v2-vault-pedestal-stand" aria-hidden="true" />
                <span className="v2-vault-plaque">🃏 {pack.name}</span>
              </button>
            )
          })}
        </div>
        {resolvedShowcase.length > 1 && (
          <button
            type="button"
            className="v2-vault-shelf-arrow is-right"
            aria-label="Selaa lasivitriinin kortteja oikealle"
            onClick={() => scrollShelf(equippedShelfRef, 1)}
          >
            ›
          </button>
        )}
      </div>
      <div className="v2-vault-table-bar is-with-action">
        <span>{isCustomShowcase ? `LASIVITRIINI (${resolvedShowcase.length}/${SHOWCASE_LIMIT})` : `LASIVITRIINI · VARUSTETUT (${resolvedShowcase.length})`}</span>
        <button
          type="button"
          className="v2-vault-bar-btn"
          onClick={() => {
            setShowcasePickerTab(section)
            setShowcasePickerOpen(true)
          }}
        >
          ✦ Valitse vitriiniin
        </button>
      </div>
    </section>
  )

  function updateSaveState(updater: (current: Save) => Save) {
    if (onSaveChange) {
      onSaveChange((cur) => { const next = updater(cur); persist(next); return next })
    } else {
      persist(updater(save))
    }
  }

  async function postPack(query: string, payload: object): Promise<PracticeTable> {
    const response = await workshopFetch(query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 409) throw new Error('No packs')
    if (!response.ok || response.status === 204) throw new Error('Pack rejected')
    return await response.json() as PracticeTable
  }

  async function cutVaultPack(entry: OwnedPackEntry): Promise<PackModalData | null> {
    if (opening || !connected) return null
    setOpening(true)
    setNotice('')
    const draft = table?.ownDraft ?? save.draft ?? starterDraft
    try {
      if (entry.kind === 'booster') {
        const action = (save.pendingPack && (save.pendingPackId ?? equipmentPack.id) === entry.packId) ? save.pendingPack : crypto.randomUUID()
        updateSaveState((cur) => ({ ...cur, pendingPack: action, pendingPackId: entry.packId }))
        const next = await postPack('?open=1', { ...draft, profile: save.profile, action, packId: entry.packId })
        if (!next.loot) throw new Error('Missing loot')
        const drawn = awardedItems(next.loot)
        updateSaveState((cur) => {
          const nextCopies = { ...cur.copies }
          if (!next.gearStock) for (const { id } of drawn) nextCopies[id] = (nextCopies[id] ?? 0) + 1
          return { ...cur, pendingPack: undefined, pendingPackId: undefined, copies: nextCopies }
        })
        onTableChange?.(next)
        window.dispatchEvent(new Event('pirstale:inventory'))
        return { items: drawn, heroes: awardedHeroCards(next.characterLoots ?? [], next.heroes) }
      } else {
        const action = (save.pendingHero && save.pendingHeroPack === entry.packId) ? save.pendingHero : crypto.randomUUID()
        updateSaveState((cur) => ({ ...cur, pendingHero: action, pendingHeroPack: entry.packId }))
        const next = await postPack('?character=1', {
          ...draft,
          profile: save.profile,
          action,
          active: activeHeroId ?? heroes[0]?.hero.id,
          packId: entry.packId,
          generation: table?.ownCondition?.generation,
        })
        if (!next.characterLoot || !next.heroes) throw new Error('Missing character')
        updateSaveState((cur) => ({ ...cur, pendingHero: undefined, pendingHeroPack: undefined }))
        onTableChange?.(next)
        window.dispatchEvent(new Event('pirstale:inventory'))
        return { heroes: awardedHeroCards([next.characterLoot], next.heroes), items: awardedItems(next.loot ?? []) }
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'No packs') {
        updateSaveState((cur) => ({
          ...cur,
          pendingPack: undefined,
          pendingPackId: undefined,
          pendingHero: undefined,
          pendingHeroPack: undefined,
        }))
        setNotice('Pakka oli jo avattu tai saldo päivittyi. Päivitetään varasto.')
      } else {
        setNotice('Pakan avaus keskeytyi. Päivitetään varasto.')
      }
      window.dispatchEvent(new Event('pirstale:inventory'))
      return null
    } finally {
      setOpening(false)
    }
  }

  async function moveToBinder(payload: { kind: 'deposit_hero'; heroId: string } | { kind: 'deposit_gear'; itemId: string }) {
    if (busy || !connected || requiresLogin) return
    if (payload.kind === 'deposit_hero') {
      const isFav = favoriteIds.includes(payload.heroId)
      const inTray = heroInWorkshop(payload.heroId)
      const isAct = payload.heroId === activeHeroId
      if (isFav || inTray || isAct) {
        setNotice(`🔒 Kortti on ${isAct ? 'aktiivinen' : isFav ? 'suosikkikortti' : 'Korttipajassa'} eikä sitä voi siirtää keräilykansioon.`)
        return
      }
    }
    setBusy(true)
    setNotice('')
    try {
      const res = await workshopFetch('?binder=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, profile: save.profile }),
        signal: AbortSignal.timeout(8000),
      })
      const body = await res.json().catch(() => null) as (PracticeTable & { error?: string; binderResult?: { name?: string } }) | null
      if (!res.ok || !body) setNotice(body?.error ?? 'Siirto korttikansioon epäonnistui.')
      else {
        onTableChange?.(body)
        setInspectCard(null)
        setNotice(`📖 ${body.binderResult?.name ?? 'Kortti'} siirrettiin keräilykansioon (suojattu myynniltä).`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setNotice('Yhteysvirhe siirrettäessä korttikansioon.')
    } finally {
      setBusy(false)
    }
  }

  async function openChests() {
    if (busy || !connected || personalChests <= 0) return
    setBusy(true)
    try {
      const res = await workshopFetch('?open_personal_chests=1', { method: 'POST', signal: AbortSignal.timeout(8000) })
      const body = await res.json().catch(() => null) as { ok?: boolean; count?: number; items?: ChestLootEntry[]; error?: string } | null
      if (!res.ok || !body?.ok) setNotice(body?.error ?? 'Arkkujen avaus epäonnistui.')
      else {
        setChestModal({count:body.count ?? 1, items:body.items ?? []})
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } finally { setBusy(false) }
  }

  async function claimStarter() {
    if (busy || !connected || requiresLogin) return
    setBusy(true)
    try {
      const res = await workshopFetch('?claim_starter_chest=1', { method: 'POST', signal: AbortSignal.timeout(8000) })
      const body = await res.json().catch(() => null) as { ok?: boolean; hero?: { name?: string }; error?: string } | null
      if (!res.ok || !body?.ok) setNotice(body?.error ?? 'Starter-arkun avaus epäonnistui.')
      else {
        setNotice(`🎁 Starter-arkku avattu! Sait hahmokortin: ${body.hero?.name ?? 'Usvavala'}!`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } finally { setBusy(false) }
  }

  const showEquipped = heroFilter === 'all' || heroFilter === 'upgraded'
  const showBase = heroFilter === 'all' || heroFilter === 'base'

  return (
    <div className="v2-vault-room">
      {notice && <div className="v2-vault-notice" role="status">{notice}</div>}

      {/* BOXLESS TOP TABLETOP CONTROLS & FILTERS */}
      <nav className="v2-vault-dock is-top-bar" aria-label="Varaston suodattimet">
        <div className="v2-vault-dock-row">
          <div className="v2-vault-dock-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={section === 'heroes'} className={section === 'heroes' ? 'is-active' : ''} onClick={() => setSection('heroes')}>
              🎴 Hahmokortit ({heroes.length})
              {(unreadSections.includes('heroes') || newHeroSet.size > 0) && <span className="v2-vault-tab-dot" aria-label="Uusia hahmokortteja">!</span>}
            </button>
            <button type="button" role="tab" aria-selected={section === 'gear'} className={section === 'gear' ? 'is-active' : ''} onClick={() => setSection('gear')}>
              ⚔ Aseet ja varusteet ({totalGearCount})
              {(unreadSections.includes('gear') || newGearSet.size > 0) && <span className="v2-vault-tab-dot" aria-label="Uusia aseita tai varusteita">!</span>}
            </button>
            <button type="button" role="tab" aria-selected={section === 'packs'} className={section === 'packs' ? 'is-active' : ''} onClick={() => setSection('packs')}>
              🃏 Pakat ({totalPacks})
              {(unreadSections.includes('packs') || newPackSet.size > 0) && <span className="v2-vault-tab-dot" aria-label="Uusia pakkoja">!</span>}
            </button>
          </div>

          {katko.account?.freeUnits && <UnitRoster43 free={katko.account.freeUnits} />}
          <div className="v2-vault-dock-right">
            <input
              type="search"
              className="v2-vault-search"
              placeholder="🔍 Hae korttia..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select className="v2-vault-sort" aria-label="Järjestä kortit" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortMode)}>
              <option value="newest">Uusimmat ensin</option>
              <option value="name">Aakkosjärjestys (A–Ö)</option>
              <option value="name_desc">Aakkosjärjestys (Ö–A)</option>
              {section !== 'packs' && <option value="rarity">Harvinaisuus</option>}
              {section === 'heroes' && <option value="power">Voima (korkein)</option>}
              {section !== 'heroes' && <option value="count">Määrä (eniten)</option>}
              {section === 'heroes' && <option value="hp">HP (korkein)</option>}
              {section === 'heroes' && <option value="attack">Hyökkäys (korkein)</option>}
              {section === 'heroes' && <option value="shield">Suoja (korkein)</option>}
            </select>
            {hasActiveFilters && (
              <button type="button" className="v2-vault-reset-btn" onClick={clearFilters}>
                ✕ Tyhjennä
              </button>
            )}
            {showStarter && (
              <button type="button" className="v2-btn-gold" disabled={busy} onClick={() => void claimStarter()}>
                🎁 Avaa Starter-arkku
              </button>
            )}
            {personalChests > 0 && (
              <button type="button" className="v2-btn-gold" disabled={busy} onClick={() => void openChests()}>
                🎁 Avaa arkut ({personalChests}/3)
              </button>
            )}
            <button type="button" className="v2-btn-obsidian" onClick={() => onGoTo('binder')}>📖 Keräilykortit</button>
            <button type="button" className="v2-btn-gold" onClick={() => onGoTo('workshop')}>
              ⚔ Korttipaja{workshopTrayCount > 0 ? ` (${workshopTrayCount})` : ''}
            </button>
          </div>
        </div>

        {section !== 'packs' && (
          <div className="v2-vault-dock-row is-filters">
            {section === 'heroes' && (
              <>
                {availablePackTabs.length > 0 && (
                  <div className="v2-vault-subfilters is-pack-row" role="group" aria-label="Korttipakka">
                    <button type="button" className={packFilter === 'all' ? 'is-active' : ''} onClick={() => setPackFilter('all')}>Kaikki pakat</button>
                    {availablePackTabs.map((pk) => (
                      <button
                        key={pk.id}
                        type="button"
                        className={packFilter === pk.id ? 'is-active' : ''}
                        onClick={() => setPackFilter(pk.id)}
                      >
                        {pk.label} ({pk.count})
                      </button>
                    ))}
                  </div>
                )}
                <div className="v2-vault-subfilters">
                  <button type="button" className={heroFilter === 'all' ? 'is-active' : ''} onClick={() => setHeroFilter('all')}>Kaikki</button>
                  <button type="button" className={heroFilter === 'favorites' ? 'is-active' : ''} onClick={() => setHeroFilter('favorites')}>★ Suosikit ({favoriteIds.length}/{favoriteLimit})</button>
                  <button type="button" className={heroFilter === 'upgraded' ? 'is-active' : ''} onClick={() => setHeroFilter('upgraded')}>Varustetut</button>
                  <button type="button" className={heroFilter === 'base' ? 'is-active' : ''} onClick={() => setHeroFilter('base')}>Peruskortit</button>
                </div>
                <select className="v2-vault-sort" aria-label="Suodata roolin mukaan" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                  <option value="all">Kaikki roolit</option>
                  {heroRoles.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </>
            )}
            {section === 'gear' && (
              <div className="v2-vault-subfilters" role="group" aria-label="Varustepaikka">
                <button type="button" className={gearSlotFilter === 'all' ? 'is-active' : ''} onClick={() => setGearSlotFilter('all')}>Kaikki paikat</button>
                <button type="button" className={gearSlotFilter === 'weapon' ? 'is-active' : ''} onClick={() => setGearSlotFilter('weapon')}>⚔ Aseet</button>
                {slots.map((s) => (
                  <button key={s} type="button" className={gearSlotFilter === s ? 'is-active' : ''} onClick={() => setGearSlotFilter(s)}>
                    {slotLabels[s]}
                  </button>
                ))}
              </div>
            )}
            <select className="v2-vault-sort" aria-label="Suodata harvinaisuuden mukaan" value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value)}>
              <option value="all">Kaikki harvinaisuudet</option>
              {tiers.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
            <select className="v2-vault-sort" aria-label="Suodata elementin mukaan" value={elementFilter} onChange={(e) => setElementFilter(e.target.value)}>
              <option value="all">Kaikki elementit</option>
              {Object.entries(elements).map(([id, el]) => (
                <option key={id} value={id}>{el.label}</option>
              ))}
            </select>
          </div>
        )}
      </nav>

      <div className="v2-vault-stage">
        {section === 'heroes' && viewMode === 'grid' && (() => {
          const totalPages = Math.max(1, Math.ceil(allFilteredHeroes.length / GRID_PAGE_SIZE))
          const safePage = Math.min(page, totalPages)
          const pagedHeroes = allFilteredHeroes.slice((safePage - 1) * GRID_PAGE_SIZE, safePage * GRID_PAGE_SIZE)
          return (
          <section className="v2-vault-glass-panel is-all-heroes">
            <div className="v2-vault-all-head">
              <div>
                <strong>
                  Hahmokorttisi ({allFilteredHeroes.length}) · ★ Suosikit ({favoriteIds.length}/{favoriteLimit})
                  {packFilter !== 'all' && ` · ${availablePackTabs.find((p) => p.id === packFilter)?.label ?? packFilter}`}
                </strong>
                <small className="v2-vault-col-sub">Suosikeiksi (★) merkityt kortit näkyvät taistelunäkymän Omat-korttiviuhkassa.</small>
              </div>
              {totalPages > 1 && (
                <div className="v2-vault-pager">
                  <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ Edellinen</button>
                  <span>Sivu {safePage} / {totalPages}</span>
                  <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Seuraava ›</button>
                </div>
              )}
            </div>
            {pagedHeroes.length === 0 ? (
              <p className="v2-vault-empty-shelf">Ei hahmokortteja tällä suodattimella.</p>
            ) : (
              <div className="v2-vault-all-grid">
                {pagedHeroes.map(({ row, eqCount, upLvl, active, power }) => {
                  const card = assembleCard(row.draft, row.condition)
                  const inShowcase = hasShowcaseEntry('hero', row.hero.id)
                  const inWorkshop = heroInWorkshop(row.hero.id)
                  const isFav = favoriteIds.includes(row.hero.id)
                  const isNew = newHeroSet.has(row.hero.id)
                  return (
                    <div
                      key={row.hero.id}
                      className={`v2-vault-all-card is-col-tile ${active ? 'is-active' : ''} ${isNew ? 'is-new-card' : ''}`}
                    >
                      {isNew && <span className="v2-vault-new-badge">✦ UUSI</span>}
                      <span className="v2-vault-power-top-left" title="Kortin kokonaisvoima">⚡{power}</span>
                      <button
                        type="button"
                        className={`v2-vault-fav-btn ${isFav ? 'is-fav' : ''}`}
                        disabled={!isFav && favoriteIds.length >= favoriteLimit}
                        title={isFav ? 'Poista suosikeista' : `Lisää suosikkeihin (max ${favoriteLimit})`}
                        onClick={() => toggleFavorite(row.hero.id)}
                      >
                        {isFav ? '★' : '☆'}
                      </button>
                      <div className="v2-vault-all-right-badges is-below-fav">
                        {upLvl > 0 && <span className="v2-vault-up-pill">+{upLvl}</span>}
                        {eqCount > 0 && <span className="v2-vault-eq-pill">⚔ {eqCount}</span>}
                        {inWorkshop && <span className="v2-vault-vitriini-pill" title="Korttipajassa">⚒</span>}
                        {inShowcase && <span className="v2-vault-vitriini-pill" title="Lasivitriinissä">🏛</span>}
                      </div>
                      <div
                        className="v2-vault-all-face v2-parallax-card"
                        role="button"
                        tabIndex={0}
                        title="Klikkaa katsoaksesi kortin tiedot isompana"
                        onPointerMove={onShelfCardParallaxMove}
                        onPointerLeave={onShelfCardParallaxLeave}
                        onClick={() => setInspectCard({ kind: 'hero', row, count: 1, active })}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setInspectCard({ kind: 'hero', row, count: 1, active }) } }}
                      >
                        <MiniHeroCard card={card} active={active} disabled={false} />
                        <span className="v2-parallax-glare" aria-hidden="true" />
                      </div>
                      <div className="v2-vault-col-foot">
                        <span>{maxGearSlotsForTier(row.hero) + 1}/6</span>
                        <div className="v2-vault-col-btns">
                          {!requiresLogin && (
                            <button
                              type="button"
                              className={`v2-vault-col-workshop ${inWorkshop ? 'is-in' : ''}`}
                              title={inWorkshop ? 'Poista Korttipajan omalta pöydältä (säilyy varastossa)' : 'Lähetä Korttipajan omaan näkymään'}
                              onClick={() => toggleHeroWorkshop(row)}
                            >
                              {inWorkshop ? '✓ Pajassa' : '⚒ Korttipajaan'}
                            </button>
                          )}
                          <button
                            type="button"
                            className={`v2-vault-col-select ${active ? 'is-active' : ''}`}
                            disabled={active || busy || requiresLogin}
                            onClick={() => void selectHero(row.hero.id)}
                          >
                            {active ? '★' : 'Valitse'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
          )
        })()}

        {section === 'heroes' && viewMode === 'tables' && (
          <div className="v2-vault-tables">
            {showEquipped && renderLasivitriini()}

            {showBase && (() => {
              const baseTotalPages = Math.max(1, Math.ceil(baseStacks.length / SHELF_PAGE_SIZE))
              const safeBasePage = Math.min(shelfPage, baseTotalPages)
              const pagedBaseStacks = baseStacks.slice((safeBasePage - 1) * SHELF_PAGE_SIZE, safeBasePage * SHELF_PAGE_SIZE)
              return (
              <section className="v2-vault-table is-base">
                <div className="v2-vault-shelf-wrap">
                  {baseTotalPages > 1 && (
                    <button
                      type="button"
                      className="v2-vault-shelf-arrow is-left"
                      disabled={safeBasePage <= 1}
                      aria-label="Edellinen sivu"
                      onClick={() => setShelfPage((p) => Math.max(1, p - 1))}
                    >
                      ‹
                    </button>
                  )}
                  <div className="v2-vault-rack" ref={baseShelfRef}>
                    {pagedBaseStacks.length === 0 ? (
                      <p className="v2-vault-empty-shelf">Ei peruskortteja tällä suodattimella.</p>
                    ) : pagedBaseStacks.map((st) => {
                      const card = assembleCard(st.rep.draft, st.rep.condition)
                      return (
                        <button
                          key={st.key}
                          type="button"
                          className={`v2-vault-rack-slot ${st.hasActive ? 'is-active' : ''}`}
                          onPointerMove={onShelfCardParallaxMove}
                          onPointerLeave={onShelfCardParallaxLeave}
                          onClick={() => setInspectCard({ kind: 'hero', row: st.rep, count: st.count, active: st.hasActive })}
                        >
                          <span className="v2-vault-power-top-left" title="Kortin kokonaisvoima">⚡{st.power}</span>
                          {st.count > 1 && <span className="v2-vault-stack-count">×{st.count}</span>}
                          <div className="v2-vault-rack-card v2-parallax-card">
                            <MiniHeroCard card={card} active={false} disabled />
                            <span className="v2-parallax-glare" aria-hidden="true" />
                          </div>
                          <span className="v2-vault-brass-name">
                            {st.hasActive ? '★ ' : ''}{st.rep.hero.name}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  {baseTotalPages > 1 && (
                    <button
                      type="button"
                      className="v2-vault-shelf-arrow is-right"
                      disabled={safeBasePage >= baseTotalPages}
                      aria-label="Seuraava sivu"
                      onClick={() => setShelfPage((p) => Math.min(baseTotalPages, p + 1))}
                    >
                      ›
                    </button>
                  )}
                </div>
                <div className="v2-vault-table-bar is-with-action">
                  <span>
                    {packFilter !== 'all'
                      ? `${(availablePackTabs.find((p) => p.id === packFilter)?.label ?? packFilter).toUpperCase()} (${baseStacks.reduce((s, x) => s + x.count, 0)})`
                      : `PERUSKORTIT (${baseStacks.reduce((s, x) => s + x.count, 0)})`}
                  </span>
                  {baseTotalPages > 1 && (
                    <span className="v2-vault-bar-pager">
                      <button type="button" disabled={safeBasePage <= 1} onClick={() => setShelfPage((p) => Math.max(1, p - 1))}>‹</button>
                      <em>Sivu {safeBasePage}/{baseTotalPages}</em>
                      <button type="button" disabled={safeBasePage >= baseTotalPages} onClick={() => setShelfPage((p) => Math.min(baseTotalPages, p + 1))}>›</button>
                    </span>
                  )}
                </div>
              </section>
              )
            })()}
          </div>
        )}

        {section === 'gear' && viewMode === 'tables' && (() => {
          const gearShelfPages = Math.max(1, Math.ceil(gearList.length / SHELF_PAGE_SIZE))
          const safeGearShelf = Math.min(shelfPage, gearShelfPages)
          const pagedGearShelf = gearList.slice((safeGearShelf - 1) * SHELF_PAGE_SIZE, safeGearShelf * SHELF_PAGE_SIZE)
          return (
          <div className="v2-vault-tables">
            {renderLasivitriini()}

            <section className="v2-vault-table is-base">
              <div className="v2-vault-shelf-wrap">
                {gearShelfPages > 1 && (
                  <button
                    type="button"
                    className="v2-vault-shelf-arrow is-left"
                    disabled={safeGearShelf <= 1}
                    aria-label="Edellinen sivu"
                    onClick={() => setShelfPage((p) => Math.max(1, p - 1))}
                  >
                    ‹
                  </button>
                )}
                <div className="v2-vault-rack">
                  {pagedGearShelf.length === 0 ? (
                    <p className="v2-vault-empty-shelf">Ei aseita tai varusteita tällä suodattimella.</p>
                  ) : pagedGearShelf.map((item) => {
                    const count = countGear(item.id)
                    const inShowcase = hasShowcaseEntry('gear', item.id)
                    const inWorkshop = gearInWorkshop(item.id)
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`v2-vault-rack-slot ${inShowcase ? 'is-active' : ''}`}
                        onPointerMove={onShelfCardParallaxMove}
                        onPointerLeave={onShelfCardParallaxLeave}
                        onClick={() => setInspectCard({ kind: 'gear', item, count })}
                      >
                        {count > 1 && <span className="v2-vault-stack-count">×{count}</span>}
                        {(inShowcase || inWorkshop) && (
                          <span className="v2-vault-power-top-left" title={inWorkshop ? 'Korttipajassa' : 'Lasivitriinissä'}>
                            {inWorkshop ? '⚒' : ''}{inShowcase ? '🏛' : ''}
                          </span>
                        )}
                        <div className="v2-vault-rack-card is-gear-rack v2-parallax-card">
                          <div className="collectible item-card v2-vault-shelf-gear-face" {...equipmentCardPrint(item)}>
                            <EquipmentCardFace item={item} state={slotLabels[item.slot]} />
                          </div>
                          <span className="v2-parallax-glare" aria-hidden="true" />
                        </div>
                        <span className="v2-vault-brass-name">{item.label}</span>
                      </button>
                    )
                  })}
                </div>
                {gearShelfPages > 1 && (
                  <button
                    type="button"
                    className="v2-vault-shelf-arrow is-right"
                    disabled={safeGearShelf >= gearShelfPages}
                    aria-label="Seuraava sivu"
                    onClick={() => setShelfPage((p) => Math.min(gearShelfPages, p + 1))}
                  >
                    ›
                  </button>
                )}
              </div>
              <div className="v2-vault-table-bar is-with-action">
                <span>
                  {gearSlotFilter !== 'all'
                    ? `${(gearSlotFilter === 'weapon' ? 'ASEET' : slotLabels[gearSlotFilter as (typeof slots)[number]]).toUpperCase()} (${totalGearCount})`
                    : `ASEET JA VARUSTEET (${totalGearCount})`}
                </span>
                {gearShelfPages > 1 && (
                  <span className="v2-vault-bar-pager">
                    <button type="button" disabled={safeGearShelf <= 1} onClick={() => setShelfPage((p) => Math.max(1, p - 1))}>‹</button>
                    <em>Sivu {safeGearShelf}/{gearShelfPages}</em>
                    <button type="button" disabled={safeGearShelf >= gearShelfPages} onClick={() => setShelfPage((p) => Math.min(gearShelfPages, p + 1))}>›</button>
                  </span>
                )}
              </div>
            </section>
          </div>
          )
        })()}

        {section === 'gear' && viewMode === 'grid' && (() => {
          const totalGearPages = Math.max(1, Math.ceil(gearList.length / GRID_PAGE_SIZE))
          const safeGearPage = Math.min(page, totalGearPages)
          const pagedGear = gearList.slice((safeGearPage - 1) * GRID_PAGE_SIZE, safeGearPage * GRID_PAGE_SIZE)
          return (
          <section className="v2-vault-glass-panel">
            {awakenedGearList.length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <div className="v2-vault-all-head">
                  <strong>✨ Päivitetyt aseet ja varusteet ({awakenedGearList.length} kpl)</strong>
                </div>
                <div className="v2-vault-gear-grid">
                  {awakenedGearList.map(({ card: awCard, item }) => {
                    const inWorkshop = gearInWorkshop(item.id)
                    return (
                      <div key={awCard.id} className="v2-vault-gear-tile">
                        <span className="v2-vault-stack-count" title="Päivityksen laatu">
                          {awCard.isMaxed ? '★ MAX' : `✨ ${awCard.qualityPct}%`}
                        </span>
                        <button
                          type="button"
                          className="collectible item-card v2-vault-gear-card v2-parallax-card"
                          {...equipmentCardPrint(item)}
                          onPointerMove={onShelfCardParallaxMove}
                          onPointerLeave={onShelfCardParallaxLeave}
                          onClick={() => setInspectCard({ kind: 'awakened', card: awCard, item })}
                        >
                          <EquipmentCardFace item={item} state={slotLabels[item.slot]} awakenedStats={awCard.hiddenStats} />
                          <span className="v2-parallax-glare" aria-hidden="true" />
                        </button>
                        {!requiresLogin && (
                          <button
                            type="button"
                            className={`v2-vault-gear-workshop-btn ${inWorkshop ? 'is-in' : ''}`}
                            onClick={() => toggleGearWorkshop(item)}
                          >
                            {inWorkshop ? '✓ Korttipajassa' : '⚒ Lähetä Korttipajaan'}
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            <div className="v2-vault-all-head">
              <strong>Aseet ja varusteet ({totalGearCount} kpl)</strong>
              {totalGearPages > 1 && (
                <div className="v2-vault-pager">
                  <button type="button" disabled={safeGearPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ Edellinen</button>
                  <span>Sivu {safeGearPage} / {totalGearPages}</span>
                  <button type="button" disabled={safeGearPage >= totalGearPages} onClick={() => setPage((p) => Math.min(totalGearPages, p + 1))}>Seuraava ›</button>
                </div>
              )}
            </div>
            {pagedGear.length === 0 ? (
              <p className="v2-vault-empty-shelf">Ei aseita tai varusteita tällä suodattimella.</p>
            ) : (
              <div className="v2-vault-gear-grid">
                {pagedGear.map((item) => {
                  const count = countGear(item.id)
                  const inShowcase = hasShowcaseEntry('gear', item.id)
                  const inWorkshop = gearInWorkshop(item.id)
                  const isNew = newGearSet.has(item.id)
                  return (
                    <div key={item.id} className={`v2-vault-gear-tile ${isNew ? 'is-new-card' : ''}`}>
                      {isNew && <span className="v2-vault-new-badge">✦ UUSI</span>}
                      {count > 1 && <span className="v2-vault-stack-count">×{count}</span>}
                      {(inShowcase || inWorkshop) && (
                        <span className="v2-vault-power-top-left" title={inWorkshop ? 'Korttipajassa' : 'Lasivitriinissä'}>
                          {inWorkshop ? '⚒' : ''}{inShowcase ? '🏛' : ''}
                        </span>
                      )}
                      <button
                        type="button"
                        className={`collectible item-card v2-vault-gear-card v2-parallax-card ${isNew ? 'is-new-card' : ''}`}
                        {...equipmentCardPrint(item)}
                        onPointerMove={onShelfCardParallaxMove}
                        onPointerLeave={onShelfCardParallaxLeave}
                        onClick={() => setInspectCard({ kind: 'gear', item, count })}
                      >
                        <EquipmentCardFace item={item} state={slotLabels[item.slot]} />
                        <span className="v2-parallax-glare" aria-hidden="true" />
                      </button>
                      {!requiresLogin && (
                        <button
                          type="button"
                          className={`v2-vault-gear-workshop-btn ${inWorkshop ? 'is-in' : ''}`}
                          onClick={() => toggleGearWorkshop(item)}
                        >
                          {inWorkshop ? '✓ Korttipajassa' : '⚒ Lähetä Korttipajaan'}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
          )
        })()}

        {section === 'packs' && viewMode === 'tables' && (() => {
          const packShelfPages = Math.max(1, Math.ceil(ownedPacks.length / SHELF_PAGE_SIZE))
          const safePackShelf = Math.min(shelfPage, packShelfPages)
          const pagedPacks = ownedPacks.slice((safePackShelf - 1) * SHELF_PAGE_SIZE, safePackShelf * SHELF_PAGE_SIZE)
          return (
          <div className="v2-vault-tables">
            {renderLasivitriini()}

            <section className="v2-vault-table is-base">
              <div className="v2-vault-shelf-wrap">
                {packShelfPages > 1 && (
                  <button
                    type="button"
                    className="v2-vault-shelf-arrow is-left"
                    disabled={safePackShelf <= 1}
                    aria-label="Edellinen sivu"
                    onClick={() => setShelfPage((p) => Math.max(1, p - 1))}
                  >
                    ‹
                  </button>
                )}
                <div className="v2-vault-rack">
                  {pagedPacks.length === 0 ? (
                    <p className="v2-vault-empty-shelf">Varastossa ei ole avaamattomia pakkoja. Saat pakkoja raideista ja Kaupasta.</p>
                  ) : pagedPacks.map((entry) => {
                    const inShowcase = hasShowcaseEntry('pack', entry.packId)
                    return (
                      <div key={entry.key} className={`v2-vault-rack-slot is-pack-slot ${inShowcase ? 'is-active' : ''}`}>
                        <span className="v2-vault-stack-count">×{entry.count}</span>
                        <button
                          type="button"
                          className="v2-vault-pack-shelf-btn"
                          onPointerMove={onShelfCardParallaxMove}
                          onPointerLeave={onShelfCardParallaxLeave}
                          onClick={() => setOpenTarget(entry)}
                        >
                          <div className="v2-vault-rack-card is-pack-rack v2-parallax-card">
                            <img className="v2-vault-pedestal-pack-img" src={entry.cover ?? packArt(entry.artId)} alt={entry.name} />
                            <span className="v2-parallax-glare" aria-hidden="true" />
                          </div>
                        </button>
                        <div className="v2-vault-pack-shelf-actions">
                          <button type="button" className="v2-vault-brass-name is-clickable" disabled={opening || !connected} onClick={() => setOpenTarget(entry)}>
                            Avaa {entry.name}
                          </button>
                          <button
                            type="button"
                            className={`v2-vault-pin-mini ${inShowcase ? 'is-pinned' : ''}`}
                            title={inShowcase ? 'Poista lasivitriinistä' : 'Näytä lasivitriinissä'}
                            disabled={!inShowcase && showcaseEntries.length >= SHOWCASE_LIMIT}
                            onClick={() => toggleShowcaseEntry({ kind: 'pack', id: entry.packId })}
                          >
                            {inShowcase ? '✓ 🏛' : '+ 🏛'}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
                {packShelfPages > 1 && (
                  <button
                    type="button"
                    className="v2-vault-shelf-arrow is-right"
                    disabled={safePackShelf >= packShelfPages}
                    aria-label="Seuraava sivu"
                    onClick={() => setShelfPage((p) => Math.min(packShelfPages, p + 1))}
                  >
                    ›
                  </button>
                )}
              </div>
              <div className="v2-vault-table-bar is-with-action">
                <span>KORTTIPAKAT ({totalPacks})</span>
                {packShelfPages > 1 && (
                  <span className="v2-vault-bar-pager">
                    <button type="button" disabled={safePackShelf <= 1} onClick={() => setShelfPage((p) => Math.max(1, p - 1))}>‹</button>
                    <em>Sivu {safePackShelf}/{packShelfPages}</em>
                    <button type="button" disabled={safePackShelf >= packShelfPages} onClick={() => setShelfPage((p) => Math.min(packShelfPages, p + 1))}>›</button>
                  </span>
                )}
              </div>
            </section>
          </div>
          )
        })()}

        {section === 'packs' && viewMode === 'grid' && (
          <section className="v2-vault-glass-panel">
            {ownedPacks.length === 0 ? (
              <p className="v2-vault-empty-shelf">Varastossa ei ole avaamattomia pakkoja. Saat pakkoja raideista ja Kaupasta.</p>
            ) : (
              <div className="v2-vault-packs-grid">
                {ownedPacks.map((entry) => {
                  const isNew = newPackSet.has(entry.packId) || (entry.key === 'voucher' && newPackSet.has('generic'))
                  return (
                    <div key={entry.key} className={`v2-vault-pack-card ${isNew ? 'is-new-card' : ''}`}>
                      {isNew && <span className="v2-vault-new-badge">✦ UUSI</span>}
                      <span className="v2-vault-pack-count">×{entry.count}</span>
                      <img src={entry.cover ?? packArt(entry.artId)} alt={entry.name} onClick={() => { if (!opening && connected) setOpenTarget(entry) }} />
                      <strong>{entry.name}</strong>
                      <small>{entry.subtitle}</small>
                      <div className="v2-vault-pack-btns">
                        <button type="button" className="v2-btn-gold" disabled={opening || !connected} onClick={() => setOpenTarget(entry)}>
                          Avaa pakka
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* INSPECT MODAL (with fixed attachedSlots in HeroCard!) */}
      {inspectCard && (
        <div className="v2-inspect-backdrop" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setInspectCard(null) }}>
          {inspectCard.kind === 'hero' ? (() => {
            const { row, count, active } = inspectCard
            const card = assembleCard(row.draft, row.condition)
            const reserved = row.condition.repairingRounds > 0 ? 'Kortti on korjattavana.'
              : row.condition.fallen || (!card.condition.infinite && card.condition.uses <= 0) ? 'Korjaa kortti ensin Taistelussa.'
              : table?.pendingUpgrade?.targetId === row.hero.id ? 'Viimeistele päivitys Korttipajassa.'
              : table?.hideout?.patrol?.heroIds?.includes(row.hero.id) ? 'Odota partion paluuta.'
              : table?.round && table.round.phase !== 'REWARD' && table.round.slots.some(s => s.id === table.ownSlotId && s.draft.hero?.id === row.hero.id)
                ? 'Sankari on varattu bossiraidiin.' : ''
            const equippedItems = [
              row.draft.weapon ? allConsumables.find((x) => x.id === row.draft.weapon) : null,
              ...slots.map((s) => row.draft.parts?.[s] ? allConsumables.find((x) => x.id === row.draft.parts?.[s]) : null),
            ].filter(Boolean)
            return (
              <div className="v2-vault-inspect-box">
                <button type="button" className="v2-inspect-x" onClick={() => setInspectCard(null)}>✕</button>
                <div className="v2-vault-inspect-card">
                  <HeroCard card={card} fusion={0} target={inspectHeroRef} />
                </div>
                <div className="v2-vault-inspect-info">
                  <span className="v2-vault-eyebrow">
                    {card.tierLabel}{card.upgradeLevel > 0 ? ` +${card.upgradeLevel}` : ''} · {card.stats.role} · {card.element.label}
                    {active ? ' · ★ Aktiivinen' : ''}{count > 1 ? ` · ×${count} kpl` : ''}
                  </span>
                  <h3>{card.name}{card.upgradeLevel > 0 ? ` +${card.upgradeLevel}` : ''}</h3>
                  <div className="v2-vault-stat-grid">
                    <div><span>Hyökkäys</span><b>{card.stats.attack}</b></div>
                    <div><span>Suoja</span><b>{card.stats.shield}</b></div>
                    <div><span>HP</span><b>{card.stats.vitality}</b></div>
                    <div><span>Nopeus</span><b>{card.stats.speed}</b></div>
                    <div><span>Kritti</span><b>{card.stats.critical}%</b></div>
                    <div><span>Kesto</span><b>{card.condition.infinite ? '∞' : `${card.condition.uses}/${card.condition.maxUses}`}</b></div>
                  </div>
                  {equippedItems.length > 0 && (
                    <p className="v2-vault-eq-list">
                      <strong>Varustettu ({equippedItems.length}/{card.maxGearSlots + 1}):</strong>{' '}
                      {equippedItems.map((e) => e!.label).join(', ')}
                    </p>
                  )}
                  {card.lore && <blockquote className="v2-vault-lore">{card.lore}</blockquote>}
                  <CardProvenancePanel hero={row.hero} currentOwnerFallback={row.draft.player || save.draft.player || playerSession()?.name} />
                  {!requiresLogin && (
                    <div className="v2-inspect-actions">
                      <button
                        type="button"
                        hidden={!katko.account || !fixedHero(row.hero.name)}
                        className="v2-btn-gold"
                        disabled={!!reserved}
                        onClick={()=>{setInspectCard(null);sendKatko43({heroId:row.hero.id,name:row.hero.name})}}
                      >Lähetä Kätköön</button>
                      {katko.account && fixedHero(row.hero.name) && <small role="status">{reserved || 'Valitse Kätkössä Linna tai Retki ja vahvista tehtävä.'}</small>}
                      <button type="button"
                        className={heroInWorkshop(row.hero.id) ? 'v2-btn-gold' : 'v2-btn-obsidian'}
                        onClick={() => toggleHeroWorkshop(row)}
                      >
                        {heroInWorkshop(row.hero.id) ? '✓ Korttipajassa (Poista)' : '⚒ Lähetä Korttipajaan'}
                      </button>
                      {count > 1 && (
                        <button
                          type="button"
                          className="v2-btn-obsidian"
                          onClick={() => sendGroupToWorkshop(row.hero.name, row.hero.tier)}
                        >
                          ⚒ Lähetä kaikki ×{count}
                        </button>
                      )}
                      <button
                        type="button"
                        className={hasShowcaseEntry('hero', row.hero.id) ? 'v2-btn-gold' : 'v2-btn-obsidian'}
                        disabled={!hasShowcaseEntry('hero', row.hero.id) && showcaseEntries.length >= SHOWCASE_LIMIT}
                        onClick={() => toggleShowcaseEntry({ kind: 'hero', id: row.hero.id })}
                      >
                        {hasShowcaseEntry('hero', row.hero.id) ? '✓ Lasivitriinissä' : '🏛 Näytä vitriinissä'}
                      </button>
                      {(() => {
                        const isFav = favoriteIds.includes(row.hero.id)
                        const inTray = heroInWorkshop(row.hero.id)
                        const binderBlocked = active || isFav || inTray
                        return (
                          <button
                            type="button"
                            className={binderBlocked ? 'v2-btn-obsidian' : 'v2-btn-gold'}
                            disabled={busy || !connected || binderBlocked || (row.condition.repairingRounds ?? 0) > 0}
                            title={
                              active
                                ? 'Aktiivista korttia ei voi siirtää keräilykansioon'
                                : isFav
                                  ? 'Suosikkikorttia ei voi siirtää keräilykansioon — poista ensin suosikeista'
                                  : inTray
                                    ? 'Korttipajassa olevaa korttia ei voi siirtää keräilykansioon — poista ensin Korttipajasta'
                                    : 'Siirrä kortti keräilykansioon'
                            }
                            onClick={() => void moveToBinder({ kind: 'deposit_hero', heroId: row.hero.id })}
                          >
                            {binderBlocked ? '🔒 Suojattu kansiolta' : '📖 Siirrä korttikansioon'}
                          </button>
                        )
                      })()}
                      <button type="button" className="v2-btn-obsidian" onClick={() => { setInspectCard(null); onGoTo('workshop') }}>
                        ⚔ Avaa Korttipajassa
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })() : inspectCard.kind === 'awakened' ? (() => {
            const { card: awCard, item } = inspectCard
            const tier = itemTier(item.id)
            const { bonuses } = itemPerkText(item.id)
            const hiddenSpecs = itemHiddenStatSpec(item)
            return (
              <div className="v2-vault-inspect-box">
                <button type="button" className="v2-inspect-x" onClick={() => setInspectCard(null)}>✕</button>
                <div className="v2-vault-inspect-card">
                  <div className="collectible item-card v2-equip-preview-face" {...equipmentCardPrint(item)}>
                    <span className="v2-vault-stack-count">{awCard.isMaxed ? '★ MAX' : `✨ ${awCard.qualityPct}%`}</span>
                    <EquipmentCardFace item={item} state={slotLabels[item.slot]} awakenedStats={awCard.hiddenStats} />
                  </div>
                </div>
                <div className="v2-vault-inspect-info">
                  <span className="v2-vault-eyebrow">✨ PÄIVITETTY · {slotLabels[item.slot]} · {tier.label} · {elements[item.element].label}</span>
                  <h3>{item.label}</h3>
                  <div className="v2-vault-stat-grid">
                    <div><span>Hyökkäys</span><b>+{item.attack}</b></div>
                    <div><span>Suoja</span><b>+{item.shield}</b></div>
                    {'critical' in item && item.critical ? <div><span>Kritti</span><b>+{item.critical}%</b></div> : null}
                    {'heal' in item && item.heal ? <div><span>Parannus</span><b>+{item.heal}</b></div> : null}
                    {hiddenSpecs.map((spec) => {
                      const val = Number(awCard.hiddenStats[spec.key as keyof typeof awCard.hiddenStats] ?? 0)
                      if (val <= 0) {
                        return (
                          <div key={spec.key} style={{ borderStyle: 'dashed', borderColor: 'rgba(196, 166, 240, 0.35)' }}>
                            <span>🔒</span>
                            <b style={{ color: '#cbbbe8' }}>🔒</b>
                          </div>
                        )
                      }
                      return (
                        <div key={spec.key} style={{ borderColor: 'rgba(246, 204, 108, 0.55)', background: 'rgba(232, 184, 92, 0.12)' }}>
                          <span>✨ {spec.label}</span>
                          <b>+{val}{spec.suffix} <small style={{ opacity: 0.72, fontWeight: 600 }}>({spec.min}–{spec.max}{spec.suffix})</small></b>
                        </div>
                      )
                    })}
                  </div>
                  {bonuses.length > 0 && <p className="v2-vault-eq-list">{bonuses.join(' · ')}</p>}
                  {'lore' in item && item.lore && <blockquote className="v2-vault-lore">{item.lore}</blockquote>}
                  <div className="v2-inspect-actions">
                    <button type="button" className="v2-btn-gold" onClick={() => { setInspectCard(null); onGoTo('workshop') }}>
                      {awCard.isMaxed ? '⚔ Kiinnitä Korttipajassa' : '🌟 Paranna / Kiinnitä Korttipajassa'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })() : (() => {
            const { item, count } = inspectCard
            const tier = itemTier(item.id)
            const { bonuses } = itemPerkText(item.id)
            const hiddenSpecs = itemHiddenStatSpec(item)
            return (
              <div className="v2-vault-inspect-box">
                <button type="button" className="v2-inspect-x" onClick={() => setInspectCard(null)}>✕</button>
                <div className="v2-vault-inspect-card">
                  <div className="collectible item-card v2-equip-preview-face" {...equipmentCardPrint(item)}>
                    {count > 1 && <span className="v2-vault-stack-count">×{count}</span>}
                    <EquipmentCardFace item={item} state={slotLabels[item.slot]} />
                  </div>
                </div>
                <div className="v2-vault-inspect-info">
                  <span className="v2-vault-eyebrow">{slotLabels[item.slot]} · {tier.label} · {elements[item.element].label} · ×{count}</span>
                  <h3>{item.label}</h3>
                  <div className="v2-vault-stat-grid">
                    <div><span>Hyökkäys</span><b>+{item.attack}</b></div>
                    <div><span>Suoja</span><b>+{item.shield}</b></div>
                    {'critical' in item && item.critical ? <div><span>Kritti</span><b>+{item.critical}%</b></div> : null}
                    {'heal' in item && item.heal ? <div><span>Parannus</span><b>+{item.heal}</b></div> : null}
                    {hiddenSpecs.length > 0 && (
                      <div style={{ borderStyle: 'dashed', borderColor: 'rgba(196, 166, 240, 0.35)' }}>
                        <span>🔒 Lukittu ominaisuus</span>
                        <b style={{ color: '#cbbbe8', fontSize: 12.5 }}>{hiddenSpecs.length} kpl · ??? (lukittu)</b>
                      </div>
                    )}
                  </div>
                  {hiddenSpecs.length > 0 && (
                    <p className="v2-vault-eq-list" style={{ color: '#f4d99a' }}>
                      🔒 Lue kortin kuvaus vihjeeksi! Päivitä kortti Korttipajan Yhdistämisessä avataksesi ominaisuuden.
                    </p>
                  )}
                  {bonuses.length > 0 && <p className="v2-vault-eq-list">{bonuses.join(' · ')}</p>}
                  {'lore' in item && item.lore && <blockquote className="v2-vault-lore">{item.lore}</blockquote>}
                  {!requiresLogin && (
                    <div className="v2-inspect-actions">
                      <button
                        type="button"
                        className={gearInWorkshop(item.id) ? 'v2-btn-gold' : 'v2-btn-obsidian'}
                        onClick={() => toggleGearWorkshop(item)}
                      >
                        {gearInWorkshop(item.id) ? '✓ Korttipajassa (Poista)' : '⚒ Lähetä Korttipajaan'}
                      </button>
                      <button
                        type="button"
                        className={hasShowcaseEntry('gear', item.id) ? 'v2-btn-gold' : 'v2-btn-obsidian'}
                        disabled={!hasShowcaseEntry('gear', item.id) && showcaseEntries.length >= SHOWCASE_LIMIT}
                        onClick={() => toggleShowcaseEntry({ kind: 'gear', id: item.id })}
                      >
                        {hasShowcaseEntry('gear', item.id) ? '✓ Lasivitriinissä' : '🏛 Näytä vitriinissä'}
                      </button>
                      {(table?.gearStock?.[item.id] ?? 0) > 0 && (
                        <button type="button" className="v2-btn-gold" disabled={busy || !connected} onClick={() => void moveToBinder({ kind: 'deposit_gear', itemId: item.id })}>
                          📖 Siirrä 1 kpl korttikansioon
                        </button>
                      )}
                      <button type="button" className="v2-btn-obsidian" onClick={() => { setInspectCard(null); onGoTo('workshop') }}>
                        ⚔ Avaa Korttipajassa
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })()}
        </div>
      )}

      {/* LASIVITRIINI SHOWCASE PICKER MODAL — Heroes, Weapons & Gear, AND Card Packs! */}
      {showcasePickerOpen && (
        <div
          className="v2-inspect-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Valitse lasivitriinin kortit"
          onClick={(e) => { if (e.target === e.currentTarget) setShowcasePickerOpen(false) }}
        >
          <div className="v2-vault-showcase-modal">
            <div className="v2-vault-showcase-head">
              <div>
                <h3>🏛 Valitse kohteet lasivitriiniin ({showcaseEntries.length}/{SHOWCASE_LIMIT})</h3>
                <small>Voit laittaa lasivitriiniin hahmokortteja, aseita, varusteita ja korttipakkoja (enintään {SHOWCASE_LIMIT} kpl).</small>
              </div>
              <div className="v2-vault-showcase-head-btns">
                {showcaseEntries.length > 0 && (
                  <button type="button" className="v2-vault-reset-btn" onClick={resetShowcase}>Palauta oletus</button>
                )}
                <button type="button" className="v2-inspect-x is-inline" onClick={() => setShowcasePickerOpen(false)}>✕</button>
              </div>
            </div>

            <div className="v2-vault-subfilters" role="tablist">
              <button type="button" role="tab" className={showcasePickerTab === 'heroes' ? 'is-active' : ''} onClick={() => setShowcasePickerTab('heroes')}>
                🎴 Hahmot ({heroes.length})
              </button>
              <button type="button" role="tab" className={showcasePickerTab === 'gear' ? 'is-active' : ''} onClick={() => setShowcasePickerTab('gear')}>
                ⚔ Aseet & varusteet ({allOwnedGear.length})
              </button>
              <button type="button" role="tab" className={showcasePickerTab === 'packs' ? 'is-active' : ''} onClick={() => setShowcasePickerTab('packs')}>
                🃏 Korttipakat ({ownedPacks.length})
              </button>
            </div>

            <div className="v2-vault-showcase-grid">
              {showcasePickerTab === 'heroes' && [...heroes]
                .sort((a, b) => heroPowerScore(b.draft) - heroPowerScore(a.draft))
                .map((row) => {
                  const selected = hasShowcaseEntry('hero', row.hero.id)
                  const power = heroPowerScore(row.draft)
                  const upLvl = heroUpgradeLevel(row.hero)
                  const card = assembleCard(row.draft, row.condition)
                  return (
                    <button
                      key={row.hero.id}
                      type="button"
                      className={`v2-vault-pick-card ${selected ? 'is-selected' : ''}`}
                      disabled={!selected && showcaseEntries.length >= SHOWCASE_LIMIT}
                      onClick={() => toggleShowcaseEntry({ kind: 'hero', id: row.hero.id })}
                    >
                      <span className="v2-vault-power-top-left">⚡{power}</span>
                      {selected && <span className="v2-vault-pick-check">✓ Vitriinissä</span>}
                      <div className="v2-vault-pick-face">
                        <MiniHeroCard card={card} active={false} disabled />
                      </div>
                      <span className="v2-vault-brass-name">{row.hero.name}{upLvl > 0 ? ` +${upLvl}` : ''}</span>
                    </button>
                  )
                })}

              {showcasePickerTab === 'gear' && allOwnedGear.map((item) => {
                const selected = hasShowcaseEntry('gear', item.id)
                const count = countGear(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`v2-vault-pick-card ${selected ? 'is-selected' : ''}`}
                    disabled={!selected && showcaseEntries.length >= SHOWCASE_LIMIT}
                    onClick={() => toggleShowcaseEntry({ kind: 'gear', id: item.id })}
                  >
                    {selected && <span className="v2-vault-pick-check">✓ Vitriinissä</span>}
                    <div className="v2-vault-pick-face">
                      <div className="collectible item-card v2-vault-shelf-gear-face" {...equipmentCardPrint(item)}>
                        <EquipmentCardFace item={item} state={`${count} kpl`} />
                      </div>
                    </div>
                    <span className="v2-vault-brass-name">{item.label}</span>
                  </button>
                )
              })}

              {showcasePickerTab === 'packs' && ownedPacks.map((pack) => {
                const selected = hasShowcaseEntry('pack', pack.packId)
                return (
                  <button
                    key={pack.key}
                    type="button"
                    className={`v2-vault-pick-card ${selected ? 'is-selected' : ''}`}
                    disabled={!selected && showcaseEntries.length >= SHOWCASE_LIMIT}
                    onClick={() => toggleShowcaseEntry({ kind: 'pack', id: pack.packId })}
                  >
                    {selected && <span className="v2-vault-pick-check">✓ Vitriinissä</span>}
                    <div className="v2-vault-pick-face is-pack-face">
                      <img className="v2-vault-pedestal-pack-img" src={pack.cover ?? packArt(pack.artId)} alt={pack.name} />
                    </div>
                    <span className="v2-vault-brass-name">{pack.name} (×{pack.count})</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {chestModal && <PersonalChest receipt={chestModal} onClose={() => setChestModal(null)} onPack={item => {
        const owned = ownedPacks.find(p => p.artId === item.kind || p.packId === item.kind)
        if (!owned) { setNotice('Pakka on varastossa. Päivitä pelitilanne.'); setChestModal(null); return }
        setChestModal(null)
        setOpenTarget(owned)
      }} />}
      {openTarget && (openTarget.kind === 'Beast' || openTarget.kind === 'Soldier' ? (
        <KatkoPackOpening
          kind={openTarget.kind}
          remainingCount={katko.account?.packs[openTarget.kind] ?? 0}
          onOpen={kind => connected ? katko.open(kind) : Promise.reject(new Error('Ei yhteyttä.'))}
          onClose={() => setOpenTarget(null)}
        />
      ) : (
        <PackOpeningModal
          packId={openTarget.artId}
          name={openTarget.name}
          remainingCount={ownedPacks.find((p) => p.key === openTarget.key)?.count ?? 0}
          onCut={() => cutVaultPack(openTarget)}
          onClose={() => { if (!opening) setOpenTarget(null) }}
          onCollect={() => setOpenTarget(null)}
        />
      ))}
    </div>
  )
}