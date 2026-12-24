import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { packArt } from '../cards/artUrls'
import { assembleCard, elements, type PracticeTable } from '../cards/card'
import { allConsumables, cardStats, heroPowerScore, heroUpgradeLevel, itemPerkText, itemTier, maxGearSlotsForTier, slotLabels, slots, starterDraft } from '../cards/equipment.mjs'
import { heroAffinityOf, heroRoles, tiers } from '../cards/heroes.mjs'
import { availableHeroPacks, findHeroPack, heroPacks } from '../cards/heroPacks.mjs'
import { releasedPack } from '../cards/packRelease.mjs'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { fixedHero } from '../cards/usvavala.mjs'
import { EquipmentCardFace, equipmentCardPrint, type EquipmentItem } from '../viewer/EquipmentCardFace'
import { HeroCard, MiniHeroCard } from '../viewer/HeroCard'
import { PackOpeningModal, type PackModalData } from '../viewer/PackOpeningModal'
import { awardedHeroCards, awardedItems } from '../viewer/PackRewardCards'
import { persist, type Save } from '../viewer/playerProfile'
import { playerSession } from './account'
import { boosterPacks, equipmentPack, findShopPack, packContents } from './trading.mjs'

type HeroRow = NonNullable<PracticeTable['heroes']>[number]
type VaultTab = 'heroes' | 'gear' | 'packs'
type VaultViewMode = 'tables' | 'grid'
type HeroFilter = 'all' | 'upgraded' | 'base'
type SortMode = 'default' | 'power' | 'rarity' | 'name' | 'hp' | 'attack' | 'shield'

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
  kind: 'booster' | 'hero'
  count: number
  color?: string
}

const SHOWCASE_STORAGE_KEY = 'pirstale:vault-showcase'
const SHOWCASE_LIMIT = 6
const GRID_PAGE_SIZE = 12
const BASE_ROW_PAGE_SIZE = 6

function loadShowcaseIds(): string[] {
  try {
    const raw = localStorage.getItem(SHOWCASE_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, SHOWCASE_LIMIT) : []
  } catch {
    return []
  }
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
  connected = true,
  onTableChange,
  onSaveChange,
  onGoTo,
}: {
  table?: PracticeTable
  save: Save
  section?: VaultTab
  onSection?: (next: VaultTab) => void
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
  const [viewMode, setViewMode] = useState<VaultViewMode>('tables')
  const [heroFilter, setHeroFilter] = useState<HeroFilter>('all')
  const [packFilter, setPackFilter] = useState<string>('all')
  const [rarityFilter, setRarityFilter] = useState<string>('all')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [elementFilter, setElementFilter] = useState<string>('all')
  const [gearSlotFilter, setGearSlotFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<SortMode>('power')
  const [page, setPage] = useState(1)
  const [baseRowPage, setBaseRowPage] = useState(1)
  const [showcaseIds, setShowcaseIds] = useState<string[]>(() => loadShowcaseIds())
  const [showcasePickerOpen, setShowcasePickerOpen] = useState(false)
  const [openTarget, setOpenTarget] = useState<OwnedPackEntry | null>(null)
  const [opening, setOpening] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [inspectCard, setInspectCard] = useState<
    | { kind: 'hero'; row: HeroRow; count: number; active: boolean }
    | { kind: 'gear'; item: EquipmentItem; count: number }
    | null
  >(null)
  const inspectHeroRef = useRef<HTMLDivElement>(null)
  const equippedShelfRef = useRef<HTMLDivElement>(null)
  const baseShelfRef = useRef<HTMLDivElement>(null)

  const scrollShelf = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    const el = ref.current
    if (!el) return
    const delta = Math.max(240, Math.round(el.clientWidth * 0.72))
    el.scrollBy({ left: dir * delta, behavior: 'smooth' })
  }

  const toggleShowcaseHero = (heroId: string) => {
    setShowcaseIds((prev) => {
      const exists = prev.includes(heroId)
      const next = exists ? prev.filter((id) => id !== heroId) : prev.length < SHOWCASE_LIMIT ? [...prev, heroId] : prev
      try { localStorage.setItem(SHOWCASE_STORAGE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }

  const resetShowcase = () => {
    setShowcaseIds([])
    try { localStorage.removeItem(SHOWCASE_STORAGE_KEY) } catch {}
  }

  useEffect(() => {
    setPage(1)
    setBaseRowPage(1)
  }, [section, viewMode, heroFilter, packFilter, rarityFilter, roleFilter, elementFilter, gearSlotFilter, search, sortBy])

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

  // Split heroes into Lasivitriini showcase (player-selected or equipped/upgraded default) vs Stacked Base cards + flat sorted list
  const { showcaseHeroes, baseStacks, allFilteredHeroes, isCustomShowcase } = useMemo(() => {
    const q = search.trim().toLowerCase()
    const equipped: { row: HeroRow; eqCount: number; upLvl: number; active: boolean; power: number }[] = []
    const baseMap = new Map<string, { key: string; rep: HeroRow; count: number; hasActive: boolean; power: number }>()
    const allRows: { row: HeroRow; eqCount: number; upLvl: number; active: boolean; power: number }[] = []

    const sortHero = (a: HeroRow, b: HeroRow) => {
      if (sortBy === 'power') return heroPowerScore(b.draft) - heroPowerScore(a.draft) || b.hero.tier - a.hero.tier
      if (sortBy === 'rarity') return b.hero.tier - a.hero.tier || heroPowerScore(b.draft) - heroPowerScore(a.draft) || a.hero.name.localeCompare(b.hero.name, 'fi')
      if (sortBy === 'name') return a.hero.name.localeCompare(b.hero.name, 'fi')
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

      if (heroFilter === 'all' || (heroFilter === 'upgraded' && isUpOrEq) || (heroFilter === 'base' && !isUpOrEq)) {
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

    const customPinned = showcaseIds
      .map((id) => heroes.find((r) => r.hero.id === id))
      .filter((r): r is HeroRow => Boolean(r))
      .map((row) => ({
        row,
        eqCount: heroEquippedCount(row.draft),
        upLvl: heroUpgradeLevel(row.hero),
        active: row.hero.id === activeHeroId,
        power: heroPowerScore(row.draft),
      }))

    equipped.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || sortHero(a.row, b.row))
    const stacks = Array.from(baseMap.values()).sort((a, b) => (b.hasActive ? 1 : 0) - (a.hasActive ? 1 : 0) || sortHero(a.rep, b.rep))
    allRows.sort((a, b) => sortHero(a.row, b.row))
    return {
      showcaseHeroes: customPinned.length > 0 ? customPinned : equipped,
      baseStacks: stacks,
      allFilteredHeroes: allRows,
      isCustomShowcase: customPinned.length > 0,
    }
  }, [heroes, activeHeroId, search, packFilter, rarityFilter, roleFilter, elementFilter, heroFilter, sortBy, showcaseIds])

  const countGear = (id: string) => (table?.browserCardsImported ? 0 : save.copies[id] ?? 0) + (table?.gearStock?.[id] ?? 0)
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
    if (sortBy === 'name') list.sort((a, b) => a.label.localeCompare(b.label, 'fi'))
    else list.sort((a, b) => countGear(b.id) - countGear(a.id) || a.label.localeCompare(b.label, 'fi'))
    return list
  }, [table?.gearStock, table?.browserCardsImported, save.copies, search, rarityFilter, elementFilter, gearSlotFilter, sortBy])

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
    return out
  }, [table?.heroPackInventory, table?.packs, table?.characterPacks, table?.rules?.catalog])

  const totalPacks = ownedPacks.reduce((s, p) => s + p.count, 0)
  const totalGearCount = gearList.reduce((s, item) => s + countGear(item.id), 0)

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
        updateSaveState((cur) => ({ ...cur, pendingPack: undefined, pendingPackId: undefined }))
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
    } catch {
      setNotice('Pakan avaus keskeytyi. Päivitetään varasto.')
      window.dispatchEvent(new Event('pirstale:inventory'))
      return null
    } finally {
      setOpening(false)
    }
  }

  async function moveToBinder(payload: { kind: 'deposit_hero'; heroId: string } | { kind: 'deposit_gear'; itemId: string }) {
    if (busy || !connected || requiresLogin) return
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
      const body = await res.json().catch(() => null) as { ok?: boolean; count?: number; items?: { label: string }[]; error?: string } | null
      if (!res.ok || !body?.ok) setNotice(body?.error ?? 'Arkkujen avaus epäonnistui.')
      else {
        setNotice(`🎁 Avasit ${body.count ?? 1} arkkua: ${(body.items ?? []).map((i) => i.label).join(' + ')}!`)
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
      <header className="v2-vault-topbar">
        <div className="v2-vault-title">
          <span className="v2-vault-emblem" aria-hidden="true">🏛</span>
          <div>
            <h2>Pirstale · Varasto</h2>
            <small>Korttiarkisto & Holvi</small>
          </div>
        </div>
        <div className="v2-vault-actions">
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
          <button type="button" className="v2-btn-gold" onClick={() => onGoTo('workshop')}>⚔ Avaa Korttipaja</button>
        </div>
      </header>

      {notice && <div className="v2-vault-notice" role="status">{notice}</div>}

      <div className="v2-vault-stage">
        {section === 'heroes' && viewMode === 'grid' && (() => {
          const totalPages = Math.max(1, Math.ceil(allFilteredHeroes.length / GRID_PAGE_SIZE))
          const safePage = Math.min(page, totalPages)
          const pagedHeroes = allFilteredHeroes.slice((safePage - 1) * GRID_PAGE_SIZE, safePage * GRID_PAGE_SIZE)
          return (
          <section className="v2-vault-glass-panel is-all-heroes">
            <div className="v2-vault-all-head">
              <strong>
                Kaikki hahmokortit ({allFilteredHeroes.length})
                {packFilter !== 'all' && ` · ${availablePackTabs.find((p) => p.id === packFilter)?.label ?? packFilter}`}
              </strong>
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
                  const inShowcase = showcaseIds.includes(row.hero.id)
                  return (
                    <button
                      key={row.hero.id}
                      type="button"
                      className={`v2-vault-all-card ${active ? 'is-active' : ''}`}
                      onPointerMove={onShelfCardParallaxMove}
                      onPointerLeave={onShelfCardParallaxLeave}
                      onClick={() => setInspectCard({ kind: 'hero', row, count: 1, active })}
                    >
                      <span className="v2-vault-power-top-left" title="Kortin kokonaisvoima">⚡{power}</span>
                      <div className="v2-vault-all-right-badges">
                        {upLvl > 0 && <span className="v2-vault-up-pill">+{upLvl}</span>}
                        {eqCount > 0 && <span className="v2-vault-eq-pill">⚔ {eqCount}</span>}
                        {inShowcase && <span className="v2-vault-vitriini-pill" title="Lasivitriinissä">🏛</span>}
                      </div>
                      <div className="v2-vault-all-face v2-parallax-card">
                        <MiniHeroCard card={card} active={false} disabled />
                        <span className="v2-parallax-glare" aria-hidden="true" />
                      </div>
                      <span className="v2-vault-brass-name">
                        {active ? '★ ' : ''}{row.hero.name}{upLvl > 0 ? ` +${upLvl}` : ''}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
          )
        })()}

        {section === 'heroes' && viewMode === 'tables' && (
          <div className="v2-vault-tables">
            {showEquipped && (
              <section className="v2-vault-table is-equipped">
                <div className="v2-vault-shelf-wrap">
                  {showcaseHeroes.length > 1 && (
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
                    {showcaseHeroes.length === 0 ? (
                      <p className="v2-vault-empty-shelf">Ei kortteja lasivitriinissä. Valitse omat vitriinikortit alta!</p>
                    ) : showcaseHeroes.map(({ row, eqCount, upLvl, active, power }) => {
                      const card = assembleCard(row.draft, row.condition)
                      return (
                        <button
                          key={row.hero.id}
                          type="button"
                          className={`v2-vault-pedestal ${active ? 'is-active' : ''}`}
                          onPointerMove={onShelfCardParallaxMove}
                          onPointerLeave={onShelfCardParallaxLeave}
                          onClick={() => setInspectCard({ kind: 'hero', row, count: 1, active })}
                        >
                          <div className="v2-vault-pedestal-card v2-parallax-card">
                            <span className="v2-vault-power-top-left" title="Kortin kokonaisvoima">⚡{power}</span>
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
                    })}
                  </div>
                  {showcaseHeroes.length > 1 && (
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
                  <span>{isCustomShowcase ? `LASIVITRIINI (${showcaseHeroes.length}/${SHOWCASE_LIMIT})` : `LASIVITRIINI · VARUSTETUT (${showcaseHeroes.length})`}</span>
                  <button type="button" className="v2-vault-bar-btn" onClick={() => setShowcasePickerOpen(true)}>
                    ✦ Valitse vitriiniin
                  </button>
                </div>
              </section>
            )}

            {showBase && (() => {
              const baseTotalPages = Math.max(1, Math.ceil(baseStacks.length / BASE_ROW_PAGE_SIZE))
              const safeBasePage = Math.min(baseRowPage, baseTotalPages)
              const pagedBaseStacks = baseStacks.slice((safeBasePage - 1) * BASE_ROW_PAGE_SIZE, safeBasePage * BASE_ROW_PAGE_SIZE)
              return (
              <section className="v2-vault-table is-base">
                <div className="v2-vault-shelf-wrap">
                  {baseTotalPages > 1 && (
                    <button
                      type="button"
                      className="v2-vault-shelf-arrow is-left"
                      disabled={safeBasePage <= 1}
                      aria-label="Edellinen sivu"
                      onClick={() => setBaseRowPage((p) => Math.max(1, p - 1))}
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
                      onClick={() => setBaseRowPage((p) => Math.min(baseTotalPages, p + 1))}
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
                      <button type="button" disabled={safeBasePage <= 1} onClick={() => setBaseRowPage((p) => Math.max(1, p - 1))}>‹</button>
                      <em>Sivu {safeBasePage}/{baseTotalPages}</em>
                      <button type="button" disabled={safeBasePage >= baseTotalPages} onClick={() => setBaseRowPage((p) => Math.min(baseTotalPages, p + 1))}>›</button>
                    </span>
                  )}
                </div>
              </section>
              )
            })()}
          </div>
        )}

        {section === 'gear' && (() => {
          const totalGearPages = Math.max(1, Math.ceil(gearList.length / GRID_PAGE_SIZE))
          const safeGearPage = Math.min(page, totalGearPages)
          const pagedGear = gearList.slice((safeGearPage - 1) * GRID_PAGE_SIZE, safeGearPage * GRID_PAGE_SIZE)
          return (
          <section className="v2-vault-glass-panel">
            {totalGearPages > 1 && (
              <div className="v2-vault-all-head">
                <strong>Aseet ja varusteet ({totalGearCount} kpl)</strong>
                <div className="v2-vault-pager">
                  <button type="button" disabled={safeGearPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ Edellinen</button>
                  <span>Sivu {safeGearPage} / {totalGearPages}</span>
                  <button type="button" disabled={safeGearPage >= totalGearPages} onClick={() => setPage((p) => Math.min(totalGearPages, p + 1))}>Seuraava ›</button>
                </div>
              </div>
            )}
            {pagedGear.length === 0 ? (
              <p className="v2-vault-empty-shelf">Ei aseita tai varusteita tällä suodattimella.</p>
            ) : (
              <div className="v2-vault-gear-grid">
                {pagedGear.map((item) => {
                  const count = countGear(item.id)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="collectible item-card v2-vault-gear-card v2-parallax-card"
                      {...equipmentCardPrint(item)}
                      onPointerMove={onShelfCardParallaxMove}
                      onPointerLeave={onShelfCardParallaxLeave}
                      onClick={() => setInspectCard({ kind: 'gear', item, count })}
                    >
                      <EquipmentCardFace item={item} state={`${count} kpl`} />
                      <span className="v2-parallax-glare" aria-hidden="true" />
                    </button>
                  )
                })}
              </div>
            )}
          </section>
          )
        })()}

        {section === 'packs' && (
          <section className="v2-vault-glass-panel">
            {ownedPacks.length === 0 ? (
              <p className="v2-vault-empty-shelf">Varastossa ei ole avaamattomia pakkoja. Saat pakkoja raideista ja Kaupasta.</p>
            ) : (
              <div className="v2-vault-packs-grid">
                {ownedPacks.map((entry) => (
                  <div key={entry.key} className="v2-vault-pack-card">
                    <span className="v2-vault-pack-count">×{entry.count}</span>
                    <img src={packArt(entry.artId)} alt={entry.name} />
                    <strong>{entry.name}</strong>
                    <small>{entry.subtitle}</small>
                    <button type="button" className="v2-btn-gold" disabled={opening || !connected} onClick={() => setOpenTarget(entry)}>
                      Avaa pakka
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* BOTTOM GLASS DOCK (matches Mockup 2) */}
      <footer className="v2-vault-dock">
        <div className="v2-vault-dock-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={section === 'heroes'} className={section === 'heroes' ? 'is-active' : ''} onClick={() => setSection('heroes')}>
            🎴 Hahmokortit ({heroes.length})
          </button>
          <button type="button" role="tab" aria-selected={section === 'gear'} className={section === 'gear' ? 'is-active' : ''} onClick={() => setSection('gear')}>
            ⚔ Aseet ja varusteet ({totalGearCount})
          </button>
          <button type="button" role="tab" aria-selected={section === 'packs'} className={section === 'packs' ? 'is-active' : ''} onClick={() => setSection('packs')}>
            🃏 Pakat ({totalPacks})
          </button>
        </div>

        <div className="v2-vault-dock-filters">
          {section === 'heroes' && (
            <>
              <div className="v2-vault-subfilters" role="group" aria-label="Näkymä">
                <button type="button" className={viewMode === 'tables' ? 'is-active' : ''} onClick={() => setViewMode('tables')}>🏛 Pöydät</button>
                <button type="button" className={viewMode === 'grid' ? 'is-active' : ''} onClick={() => setViewMode('grid')}>📋 Kaikki kortit</button>
              </div>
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
            <select className="v2-vault-sort" aria-label="Suodata paikan mukaan" value={gearSlotFilter} onChange={(e) => setGearSlotFilter(e.target.value)}>
              <option value="all">Kaikki paikat</option>
              <option value="weapon">Aseet</option>
              {slots.map((s) => (
                <option key={s} value={s}>{slotLabels[s]}</option>
              ))}
            </select>
          )}
          {section !== 'packs' && (
            <>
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
            </>
          )}
          <input
            type="search"
            className="v2-vault-search"
            placeholder="🔍 Hae korttia..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="v2-vault-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortMode)}>
            {section === 'heroes' && <option value="power">Järjestä: Voima (korkein)</option>}
            <option value="rarity">Harvinaisuus</option>
            <option value="name">Nimi</option>
            {section === 'heroes' && <option value="hp">HP (korkein)</option>}
            {section === 'heroes' && <option value="attack">Hyökkäys (korkein)</option>}
            {section === 'heroes' && <option value="shield">Suoja (korkein)</option>}
            <option value="default">Oletus</option>
          </select>
          {hasActiveFilters && (
            <button type="button" className="v2-vault-reset-btn" onClick={clearFilters}>
              ✕ Tyhjennä
            </button>
          )}
        </div>
      </footer>

      {/* INSPECT MODAL (with fixed attachedSlots in HeroCard!) */}
      {inspectCard && (
        <div className="v2-inspect-backdrop" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setInspectCard(null) }}>
          {inspectCard.kind === 'hero' ? (() => {
            const { row, count, active } = inspectCard
            const card = assembleCard(row.draft, row.condition)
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
                  {!requiresLogin && (
                    <div className="v2-inspect-actions">
                      <button
                        type="button"
                        className={showcaseIds.includes(row.hero.id) ? 'v2-btn-gold' : 'v2-btn-obsidian'}
                        disabled={!showcaseIds.includes(row.hero.id) && showcaseIds.length >= SHOWCASE_LIMIT}
                        onClick={() => toggleShowcaseHero(row.hero.id)}
                      >
                        {showcaseIds.includes(row.hero.id) ? '✓ Lasivitriinissä' : '🏛 Näytä vitriinissä'}
                      </button>
                      <button
                        type="button"
                        className="v2-btn-gold"
                        disabled={busy || !connected || (row.condition.repairingRounds ?? 0) > 0}
                        onClick={() => void moveToBinder({ kind: 'deposit_hero', heroId: row.hero.id })}
                      >
                        📖 Siirrä korttikansioon
                      </button>
                      <button type="button" className="v2-btn-obsidian" onClick={() => { setInspectCard(null); onGoTo('workshop') }}>
                        ⚔ Avaa Korttipajassa
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })() : (() => {
            const { item, count } = inspectCard
            const tier = itemTier(item.id)
            const { bonuses } = itemPerkText(item.id)
            return (
              <div className="v2-vault-inspect-box">
                <button type="button" className="v2-inspect-x" onClick={() => setInspectCard(null)}>✕</button>
                <div className="v2-vault-inspect-card">
                  <div className="collectible item-card v2-equip-preview-face" {...equipmentCardPrint(item)}>
                    <EquipmentCardFace item={item} state={`${count} kpl`} />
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
                  </div>
                  {bonuses.length > 0 && <p className="v2-vault-eq-list">{bonuses.join(' · ')}</p>}
                  {'lore' in item && item.lore && <blockquote className="v2-vault-lore">{item.lore}</blockquote>}
                  {!requiresLogin && (table?.gearStock?.[item.id] ?? 0) > 0 && (
                    <div className="v2-inspect-actions">
                      <button type="button" className="v2-btn-gold" disabled={busy || !connected} onClick={() => void moveToBinder({ kind: 'deposit_gear', itemId: item.id })}>
                        📖 Siirrä 1 kpl korttikansioon
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })()}
        </div>
      )}

      {/* LASIVITRIINI SHOWCASE PICKER MODAL */}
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
                <h3>🏛 Valitse kortit lasivitriiniin ({showcaseIds.length}/{SHOWCASE_LIMIT})</h3>
                <small>Valitse enintään {SHOWCASE_LIMIT} hahmokorttia näytille lasivitriiniin. Tyhjänä näytetään automaattisesti varustetut kortit.</small>
              </div>
              <div className="v2-vault-showcase-head-btns">
                {showcaseIds.length > 0 && (
                  <button type="button" className="v2-vault-reset-btn" onClick={resetShowcase}>Palauta oletus</button>
                )}
                <button type="button" className="v2-inspect-x is-inline" onClick={() => setShowcasePickerOpen(false)}>✕</button>
              </div>
            </div>
            <div className="v2-vault-showcase-grid">
              {[...heroes]
                .sort((a, b) => heroPowerScore(b.draft) - heroPowerScore(a.draft))
                .map((row) => {
                  const selected = showcaseIds.includes(row.hero.id)
                  const power = heroPowerScore(row.draft)
                  const upLvl = heroUpgradeLevel(row.hero)
                  const card = assembleCard(row.draft, row.condition)
                  return (
                    <button
                      key={row.hero.id}
                      type="button"
                      className={`v2-vault-pick-card ${selected ? 'is-selected' : ''}`}
                      disabled={!selected && showcaseIds.length >= SHOWCASE_LIMIT}
                      onClick={() => toggleShowcaseHero(row.hero.id)}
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
            </div>
          </div>
        </div>
      )}

      {openTarget && (
        <PackOpeningModal
          packId={openTarget.artId}
          name={openTarget.name}
          onCut={() => cutVaultPack(openTarget)}
          onClose={() => { if (!opening) setOpenTarget(null) }}
          onCollect={() => setOpenTarget(null)}
        />
      )}
    </div>
  )
}
