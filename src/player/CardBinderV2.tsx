import { UnitPocketFace, useUnitAlbum, type UnitPocket } from './UnitAlbum'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { assembleCard, type PracticeTable } from '../cards/card'
import { collection, freshCondition, heroPowerScore, heroUpgradeLevel, itemTier, slotLabels, starterDraft, weaponCards } from '../cards/equipment.mjs'
import { tiers } from '../cards/heroes.mjs'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { usvavala, usvaPack } from '../cards/usvavala.mjs'
import { EquipmentCardFace, equipmentCardPrint, type EquipmentItem } from '../viewer/EquipmentCardFace'
import { MiniHeroCard } from '../viewer/HeroCard'
import { loadCollection } from '../viewer/playerProfile'
import { playerSession } from './account'
import {
  BinderPageFlip3D,
  playBinderPageFlipSound,
  preloadBinderFlipImage,
  type BinderFlipLayout,
  type BinderFlipPageData,
  type BinderPocketRect,
} from './BinderPageFlip3D'
import { WORKSHOP_TRAY_EVENT, addGearToWorkshop, addHeroesToWorkshop, loadWorkshopTray, type WorkshopTray } from './workshopTray'

function heroEquippedCount(draft: NonNullable<PracticeTable['heroes']>[number]['draft']) {
  return (draft.weapon ? 1 : 0) + Object.values(draft.parts ?? {}).filter(Boolean).length
}

const basePath = import.meta.env.BASE_URL
const SERIES_ORDER: SeriesId[] = ['usvavala', 'weapons', 'equipment', 'Beast', 'Soldier']

type SeriesId = 'usvavala' | 'weapons' | 'equipment' | 'Beast' | 'Soldier'
type StatusFilter = 'all' | 'in_binder' | 'available' | 'missing'

const tierIndexOf = (tierId: string) => Math.max(0, tiers.findIndex((t) => t.id === tierId))
const PER_PAGE = 12 // 4x3 collector sleeves per page (double capacity!)
const CARDS_PER_SPREAD = PER_PAGE * 2 // 24 cards per 2-page spread

function onGearTiltMove(event: ReactPointerEvent<HTMLDivElement>) {
  const el = event.currentTarget
  const r = el.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return
  const x = (event.clientX - r.left) / r.width
  const y = (event.clientY - r.top) / r.height
  const dx = Math.max(-0.5, Math.min(0.5, x - 0.5))
  const dy = Math.max(-0.5, Math.min(0.5, y - 0.5))
  el.style.setProperty('--tilt-x', `${(-dy * 16).toFixed(2)}deg`)
  el.style.setProperty('--tilt-y', `${(dx * 22).toFixed(2)}deg`)
  el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
  el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
  el.dataset.tilted = '1'
}

function onGearTiltReset(event: ReactPointerEvent<HTMLDivElement>) {
  const el = event.currentTarget
  el.style.setProperty('--tilt-x', '0deg')
  el.style.setProperty('--tilt-y', '0deg')
  delete el.dataset.tilted
}

export default function CardBinderV2({
  profileId,
  table,
  connected = true,
  onTableChange,
}: {
  profileId: string
  table?: PracticeTable
  connected?: boolean
  onTableChange?: (next: PracticeTable) => void
}) {
  const units = useUnitAlbum()
  const [series, setSeries] = useState<SeriesId>('usvavala')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [rarityFilter, setRarityFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const coverRef = useRef<HTMLDivElement>(null)
  const leftPageRef = useRef<HTMLDivElement>(null)
  const rightPageRef = useRef<HTMLDivElement>(null)
  const flipSeqRef = useRef(0)

  type BinderSlotItem = UnitPocket
    | {
        kind: 'hero'
        id: string
        name: string
        tierId: string
        inBinderCount: number
        inInvCount: number
        protectedInvCount: number
        binderHeroId?: string
        invHeroId?: string
        card: ReturnType<typeof assembleCard>
      }
    | {
        kind: 'gear'
        id: string
        name: string
        tierId: string
        inBinderCount: number
        inInvCount: number
        protectedInvCount?: number
        item: EquipmentItem
      }

  type FlipSnapshot = {
    key: number
    direction: 'next' | 'prev'
    nextSeries: SeriesId
    nextPage: number
    underLeft: BinderSlotItem[]
    underRight: BinderSlotItem[]
    frontPage: BinderFlipPageData
    backPage: BinderFlipPageData
    layout?: BinderFlipLayout
    leftHeaderTitle: string
    leftHeaderSubtitle: string
    leftPageNum: string
    rightPageNum: string
    leftShowBtn: boolean
    rightShowBtn: boolean
  }

  const [flipSnap, setFlipSnap] = useState<FlipSnapshot | null>(null)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadCollection().favorites ?? [])
  const [workshopTray, setWorkshopTray] = useState<WorkshopTray>(() => loadWorkshopTray(profileId))

  useEffect(() => {
    preloadBinderFlipImage(`${basePath}cards/ui-v2-binder-book.jpg`)
  }, [])

  useEffect(() => {
    const syncFav = () => setFavoriteIds(loadCollection().favorites ?? [])
    window.addEventListener('pirstale:favorites', syncFav)
    window.addEventListener('storage', syncFav)
    return () => {
      window.removeEventListener('pirstale:favorites', syncFav)
      window.removeEventListener('storage', syncFav)
    }
  }, [])

  useEffect(() => {
    const syncTray = () => setWorkshopTray(loadWorkshopTray(profileId))
    syncTray()
    window.addEventListener(WORKSHOP_TRAY_EVENT, syncTray)
    return () => window.removeEventListener(WORKSHOP_TRAY_EVENT, syncTray)
  }, [profileId])

  const requiresLogin = connected && !playerSession() && !isTwitchExtension() && !isBrowserLocalTable()
  const invHeroes = table?.heroes ?? []
  const activeHeroId = table?.active ?? table?.ownDraft?.hero?.id
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds])
  const trayHeroSet = useMemo(() => new Set(workshopTray.heroes), [workshopTray.heroes])
  const trayGearSet = useMemo(() => new Set(workshopTray.gear), [workshopTray.gear])
  const invGear = table?.gearStock ?? {}
  const binderHeroes = table?.binder?.heroes ?? []
  const binderGear = table?.binder?.gear ?? {}

  const sortedWeapons = useMemo(
    () => [...weaponCards].sort((a, b) => tierIndexOf(itemTier(a.id).tier) - tierIndexOf(itemTier(b.id).tier) || a.label.localeCompare(b.label, 'fi')),
    [],
  )
  const sortedEquipment = useMemo(
    () => [...collection].sort((a, b) => tierIndexOf(itemTier(a.id).tier) - tierIndexOf(itemTier(b.id).tier) || a.label.localeCompare(b.label, 'fi')),
    [],
  )

  const usvaCollected = useMemo(() => usvavala.filter((h) => binderHeroes.some((r) => r.hero.name === h.name)).length, [binderHeroes])
  const weaponsCollected = useMemo(() => sortedWeapons.filter((w) => (binderGear[w.id] ?? 0) > 0).length, [sortedWeapons, binderGear])
  const equipCollected = useMemo(() => sortedEquipment.filter((e) => (binderGear[e.id] ?? 0) > 0).length, [sortedEquipment, binderGear])

  const seriesMeta = useCallback((s: SeriesId) => {
    if (s === 'Beast' || s === 'Soldier') {
      const group = units[s]
      return { title: s === 'Beast' ? 'Beast · Pedot' : 'Soldier · Sotilaat',
        subtitle: units.known ? `${group.collected}/${group.total} löydetty · Ensimmäinen kortti tallentuu automaattisesti.` : 'Omistustiedot eivät ole saatavilla.' }
    }
    if (s === 'usvavala') {
      return {
        title: 'Usvavala (Hahmot)',
        subtitle: `Revontulten valtiattaret — ${usvaCollected}/${usvavala.length} kansiossa`,
      }
    }
    if (s === 'weapons') {
      return {
        title: 'Asekortit (Arsenal)',
        subtitle: `Kokoelman asekortit — ${weaponsCollected}/${sortedWeapons.length} kansiossa`,
      }
    }
    return {
      title: 'Varusteet',
      subtitle: `Kokoelman varustekortit — ${equipCollected}/${sortedEquipment.length} kansiossa`,
    }
  }, [units, usvaCollected, weaponsCollected, sortedWeapons.length, equipCollected, sortedEquipment.length])

  const buildSlotsForSeries = useCallback((targetSeries: SeriesId): BinderSlotItem[] => {
    const q = search.trim().toLowerCase()
    const matchFilters = (name: string, tierId: string, inBinder: number, inInv: number) => {
      if (q && !name.toLowerCase().includes(q)) return false
      if (rarityFilter !== 'all' && tierId !== rarityFilter) return false
      if (statusFilter === 'in_binder' && inBinder <= 0) return false
      if (statusFilter === 'available' && inInv <= 0) return false
      if (statusFilter === 'missing' && (inBinder > 0 || inInv > 0)) return false
      return true
    }

    if (targetSeries === 'Beast' || targetSeries === 'Soldier') {
      return units[targetSeries].cards.filter(slot => (slot.known || statusFilter === 'all') &&
        matchFilters(slot.name,slot.tierId,slot.inBinderCount,slot.inInvCount))
    }
    if (targetSeries === 'usvavala') {
      const out: BinderSlotItem[] = []
      for (const h of usvavala) {
        const tierId = tiers[h.tier]?.id ?? 'common'
        const bMatches = binderHeroes.filter((r) => r.hero.name === h.name)
        const allInvMatches = invHeroes.filter((r) => r.hero.name === h.name && (r.condition.repairingRounds ?? 0) === 0)
        // Strictly exclude active, favorite, and Korttipaja-pinned cards from direct Binder deposit,
        // and ALWAYS prefer completely clean (un-upgraded, unequipped) copies from Varasto first!
        const depositable = allInvMatches
          .filter((r) => r.hero.id !== activeHeroId && !favoriteSet.has(r.hero.id) && !trayHeroSet.has(r.hero.id))
          .sort((a, b) =>
            heroUpgradeLevel(a.hero) - heroUpgradeLevel(b.hero)
            || heroEquippedCount(a.draft) - heroEquippedCount(b.draft)
            || a.hero.tier - b.hero.tier
            || heroPowerScore(a.draft) - heroPowerScore(b.draft),
          )
        const protectedInvCount = allInvMatches.length - depositable.length
        if (!matchFilters(h.name, tierId, bMatches.length, depositable.length)) continue
        const repDraft = bMatches[0]?.draft ?? depositable[0]?.draft ?? allInvMatches[0]?.draft ?? {
          ...starterDraft,
          hero: { id: h.id, name: h.name, tier: h.tier, affinity: h.affinity, skill: '', lore: h.lore, packId: usvaPack.id, prefix: -1, suffix: -1 },
        }
        const repCond = bMatches[0]?.condition ?? depositable[0]?.condition ?? allInvMatches[0]?.condition ?? freshCondition
        out.push({
          kind: 'hero',
          id: h.id,
          name: h.name,
          tierId,
          inBinderCount: bMatches.length,
          inInvCount: depositable.length,
          protectedInvCount,
          binderHeroId: bMatches[0]?.hero.id,
          invHeroId: depositable[0]?.hero.id,
          card: assembleCard(repDraft, repCond),
        })
      }
      return out
    }

    const list = targetSeries === 'weapons' ? sortedWeapons : sortedEquipment
    const out: BinderSlotItem[] = []
    for (const item of list) {
      const tierId = itemTier(item.id).tier
      const inB = binderGear[item.id] ?? 0
      const totalInv = invGear[item.id] ?? 0
      const reservedInWorkshop = trayGearSet.has(item.id) && totalInv > 0 ? 1 : 0
      const inI = Math.max(0, totalInv - reservedInWorkshop)
      if (!matchFilters(item.label, tierId, inB, inI)) continue
      out.push({ kind: 'gear', id: item.id, name: item.label, tierId, inBinderCount: inB, inInvCount: inI, protectedInvCount: reservedInWorkshop, item })
    }
    return out
  }, [units, search, rarityFilter, statusFilter, binderHeroes, invHeroes, activeHeroId, favoriteSet, trayHeroSet, trayGearSet, sortedWeapons, sortedEquipment, binderGear, invGear])

  const measureFlipLayout = useCallback((): BinderFlipLayout | undefined => {
    const coverEl = coverRef.current
    const leftEl = leftPageRef.current
    const rightEl = rightPageRef.current
    if (!coverEl || !leftEl || !rightEl) return undefined
    const cr = coverEl.getBoundingClientRect()
    if (cr.width <= 0 || cr.height <= 0) return undefined
    // Matches .v2-binder-flip-overlay { inset: 2.6% 2.6%; }
    const ovLeft = cr.left + cr.width * 0.026
    const ovTop = cr.top + cr.height * 0.026
    const ovW = cr.width * 0.948
    const ovH = cr.height * 0.948
    const halfW = ovW / 2

    const measureHalf = (pageEl: HTMLElement, originX: number): BinderPocketRect[] => {
      const pockets = Array.from(pageEl.querySelectorAll<HTMLElement>(':scope > .v2-binder-pocket'))
      if (pockets.length !== 12) return []
      return pockets.map((pocket) => {
        const sleeveEl = pocket.querySelector<HTMLElement>('.v2-binder-sleeve-frame') ?? pocket
        const cardEl =
          pocket.querySelector<HTMLElement>('.v2-binder-pocket-card')
          ?? pocket.querySelector<HTMLElement>('.v2-binder-sleeve-empty-inner')
          ?? sleeveEl
        const sr = sleeveEl.getBoundingClientRect()
        const kcr = cardEl.getBoundingClientRect()
        return {
          sleeve: {
            x: (sr.left - originX) / halfW,
            y: (sr.top - ovTop) / ovH,
            w: sr.width / halfW,
            h: sr.height / ovH,
          },
          card: {
            x: (kcr.left - originX) / halfW,
            y: (kcr.top - ovTop) / ovH,
            w: kcr.width / halfW,
            h: kcr.height / ovH,
          },
        }
      })
    }

    const leftPockets = measureHalf(leftEl, ovLeft)
    const rightPockets = measureHalf(rightEl, ovLeft + halfW)
    if (leftPockets.length !== 12 || rightPockets.length !== 12) return undefined
    return { leftPockets, rightPockets }
  }, [])

  const filteredSlots = useMemo<BinderSlotItem[]>(() => buildSlotsForSeries(series), [buildSlotsForSeries, series])
  const totalPages = Math.max(1, Math.ceil(filteredSlots.length / CARDS_PER_SPREAD))
  const safePage = Math.min(page, totalPages - 1)
  const spread = filteredSlots.slice(safePage * CARDS_PER_SPREAD, (safePage + 1) * CARDS_PER_SPREAD)
  const currentLeftPage = spread.slice(0, PER_PAGE)
  const currentRightPage = spread.slice(PER_PAGE, CARDS_PER_SPREAD)

  const startPhysicalFlip = useCallback((direction: 'next' | 'prev', nextSeries: SeriesId, rawNextPage: number) => {
    if (flipSnap) return
    const nextAllSlots = nextSeries === series ? filteredSlots : buildSlotsForSeries(nextSeries)
    const nextTotalPages = Math.max(1, Math.ceil(nextAllSlots.length / CARDS_PER_SPREAD))
    const nextPage = Math.max(0, Math.min(rawNextPage, nextTotalPages - 1))
    const nextSpread = nextAllSlots.slice(nextPage * CARDS_PER_SPREAD, (nextPage + 1) * CARDS_PER_SPREAD)
    const toLeft = nextSpread.slice(0, PER_PAGE)
    const toRight = nextSpread.slice(PER_PAGE, CARDS_PER_SPREAD)

    const fromMeta = seriesMeta(series)
    const toMeta = seriesMeta(nextSeries)
    const fromLeftNum = `Sivu ${safePage * 2 + 1} / ${totalPages * 2}`
    const fromRightNum = `Sivu ${safePage * 2 + 2} / ${totalPages * 2}`
    const toLeftNum = `Sivu ${nextPage * 2 + 1} / ${nextTotalPages * 2}`
    const toRightNum = `Sivu ${nextPage * 2 + 2} / ${nextTotalPages * 2}`

    const layout = measureFlipLayout()
    flipSeqRef.current += 1
    playBinderPageFlipSound()

    if (direction === 'next') {
      setFlipSnap({
        key: flipSeqRef.current,
        direction: 'next',
        nextSeries,
        nextPage,
        underLeft: currentLeftPage,
        underRight: toRight,
        frontPage: {
          slots: currentRightPage,
          title: fromMeta.title,
          subtitle: fromMeta.subtitle,
          pageLabel: fromRightNum,
          actionLabel: totalPages > 1 ? 'Seuraava aukeama →' : undefined,
          actionDisabled: safePage >= totalPages - 1,
        },
        backPage: {
          slots: toLeft,
          title: toMeta.title,
          subtitle: toMeta.subtitle,
          pageLabel: toLeftNum,
          actionLabel: nextTotalPages > 1 ? '← Edellinen aukeama' : undefined,
          actionDisabled: nextPage <= 0,
        },
        layout,
        leftHeaderTitle: fromMeta.title,
        leftHeaderSubtitle: fromMeta.subtitle,
        leftPageNum: fromLeftNum,
        rightPageNum: toRightNum,
        leftShowBtn: totalPages > 1,
        rightShowBtn: nextTotalPages > 1,
      })
    } else {
      setFlipSnap({
        key: flipSeqRef.current,
        direction: 'prev',
        nextSeries,
        nextPage,
        underLeft: toLeft,
        underRight: currentRightPage,
        frontPage: {
          slots: toRight,
          title: toMeta.title,
          subtitle: toMeta.subtitle,
          pageLabel: toRightNum,
          actionLabel: nextTotalPages > 1 ? 'Seuraava aukeama →' : undefined,
          actionDisabled: nextPage >= nextTotalPages - 1,
        },
        backPage: {
          slots: currentLeftPage,
          title: fromMeta.title,
          subtitle: fromMeta.subtitle,
          pageLabel: fromLeftNum,
          actionLabel: totalPages > 1 ? '← Edellinen aukeama' : undefined,
          actionDisabled: safePage <= 0,
        },
        layout,
        leftHeaderTitle: toMeta.title,
        leftHeaderSubtitle: toMeta.subtitle,
        leftPageNum: toLeftNum,
        rightPageNum: fromRightNum,
        leftShowBtn: nextTotalPages > 1,
        rightShowBtn: totalPages > 1,
      })
    }
  }, [
    flipSnap,
    series,
    filteredSlots,
    buildSlotsForSeries,
    seriesMeta,
    safePage,
    totalPages,
    measureFlipLayout,
    currentLeftPage,
    currentRightPage,
  ])

  const handleFlipComplete = useCallback(() => {
    setFlipSnap((snap) => {
      if (snap) {
        setSeries(snap.nextSeries)
        setPage(snap.nextPage)
      }
      return null
    })
  }, [])

  const switchSeries = useCallback((nextSeries: SeriesId) => {
    if (nextSeries === series || flipSnap) return
    const dir = SERIES_ORDER.indexOf(nextSeries) >= SERIES_ORDER.indexOf(series) ? 'next' : 'prev'
    startPhysicalFlip(dir, nextSeries, 0)
  }, [series, flipSnap, startPhysicalFlip])

  const totalCatalog = usvavala.length + sortedWeapons.length + sortedEquipment.length + units.total
  const totalCollected = usvaCollected + weaponsCollected + equipCollected + units.collected
  const totalPct = totalCatalog > 0 ? Math.round((totalCollected / totalCatalog) * 100) : 0

  async function mutateBinder(
    key: string,
    payload:
      | { kind: 'deposit_hero'; heroId: string }
      | { kind: 'withdraw_hero'; heroId: string }
      | { kind: 'deposit_gear'; itemId: string }
      | { kind: 'withdraw_gear'; itemId: string },
    sendToWorkshop = false,
  ) {
    if (busyKey || !connected || requiresLogin) return
    setBusyKey(key)
    setNotice('')
    try {
      const response = await workshopFetch('?binder=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, profile: profileId }),
        signal: AbortSignal.timeout(8000),
      })
      const body = await response.json().catch(() => null) as (PracticeTable & { error?: string; binderResult?: { name?: string } }) | null
      if (!response.ok || !body) {
        setNotice(body?.error ?? 'Kortin siirto epäonnistui.')
      } else {
        onTableChange?.(body)
        if (sendToWorkshop) {
          if (payload.kind === 'withdraw_hero') addHeroesToWorkshop(profileId, [payload.heroId])
          else if (payload.kind === 'withdraw_gear') addGearToWorkshop(profileId, payload.itemId)
        }
        const name = body.binderResult?.name ?? 'Kortti'
        setNotice(
          payload.kind.startsWith('deposit')
            ? `📖 ${name} lisätty korttikansioon.`
            : sendToWorkshop
              ? `⚒ ${name} siirretty Korttipajaan.`
              : `📥 ${name} palautettu varastoon.`,
        )
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setNotice('Yhteysvirhe korttikansion päivityksessä.')
    } finally {
      setBusyKey(null)
    }
  }

  const leftPage = flipSnap ? flipSnap.underLeft : currentLeftPage
  const rightPage = flipSnap ? flipSnap.underRight : currentRightPage
  const leftEmpties = Math.max(0, PER_PAGE - leftPage.length)
  const rightEmpties = Math.max(0, PER_PAGE - rightPage.length)
  const activeMeta = seriesMeta(series)
  const shownTitle = flipSnap ? flipSnap.leftHeaderTitle : activeMeta.title
  const shownSubtitle = flipSnap ? flipSnap.leftHeaderSubtitle : activeMeta.subtitle
  const shownLeftPageNum = flipSnap ? flipSnap.leftPageNum : `Sivu ${safePage * 2 + 1} / ${totalPages * 2}`
  const shownRightPageNum = flipSnap ? flipSnap.rightPageNum : `Sivu ${safePage * 2 + 2} / ${totalPages * 2}`
  const isFlipping = Boolean(flipSnap)

  function renderEmptySleeve(key: string) {
    return (
      <div key={key} className="v2-binder-pocket is-empty-sleeve" aria-hidden="true">
        <div className="v2-binder-sleeve-frame">
          <span className="v2-binder-sleeve-slit" />
          <div className="v2-binder-sleeve-empty-inner">
            <span>✦</span>
          </div>
          <span className="v2-binder-sleeve-glare" />
        </div>
        <div className="v2-binder-pocket-actions" aria-hidden="true" />
      </div>
    )
  }

  function renderSlot(slot: BinderSlotItem) {
    const collected = slot.inBinderCount > 0
    const available = slot.inInvCount > 0
    const protectedOnly = !collected && !available && (slot.protectedInvCount ?? 0) > 0
    const missing = !collected && !available && !protectedOnly
    const isBusy = busyKey === slot.id

    return (
      <div
        key={slot.id}
        className={`v2-binder-pocket ${collected ? 'is-collected' : available ? 'is-available' : 'is-missing'}`}
      >
        <div className="v2-binder-sleeve-frame">
          <span className="v2-binder-sleeve-slit" aria-hidden="true" />
          <div className="v2-binder-pocket-status">
            {slot.kind === 'unit' && !slot.known ? <span className="v2-pocket-badge is-dim">—</span> : collected ? (
              <span className="v2-pocket-badge is-green">✓ Kansiossa{slot.inBinderCount > 1 ? ` ×${slot.inBinderCount}` : ''}</span>
            ) : available ? (
              <span className="v2-pocket-badge is-violet">Varastossa ×{slot.inInvCount}</span>
            ) : protectedOnly ? (
              <span className="v2-pocket-badge is-dim" title="Kortti on aktiivisena, suosikkina tai Korttipajassa">🔒 Suojattu</span>
            ) : (
              <span className="v2-pocket-badge is-dim">Puuttuu</span>
            )}
          </div>

          <div className="v2-binder-pocket-card">
            {slot.kind === 'unit' ? <UnitPocketFace slot={slot} /> : slot.kind === 'hero' ? (
              <MiniHeroCard card={slot.card} active={false} disabled showSlotHotspots />
            ) : (
              <div
                className="collectible item-card v2-binder-gear-face"
                {...equipmentCardPrint(slot.item)}
                onPointerMove={onGearTiltMove}
                onPointerLeave={onGearTiltReset}
                onPointerCancel={onGearTiltReset}
              >
                <EquipmentCardFace item={slot.item} state={slotLabels[slot.item.slot]} />
              </div>
            )}
          </div>
          <span className="v2-binder-sleeve-glare" aria-hidden="true" />
        </div>

        <div className="v2-binder-pocket-actions">
          {slot.kind === 'unit' ? <span className="v2-pocket-missing-txt">{slot.name}</span> : missing ? (
            <span className="v2-pocket-missing-txt">Puuttuu sarjasta</span>
          ) : protectedOnly ? (
            <span
              className="v2-pocket-missing-txt"
              title="Kortti on aktiivisena, suosikeissa tai Korttipajassa. Lisää varastossa oleva päivittämätön kopio tai poista suojaus ensin."
            >
              🔒 Aktiivinen / Pajassa
            </span>
          ) : (
            <>
              {available && (
                <button
                  type="button"
                  className={`v2-pocket-btn ${!collected ? 'is-gold' : ''}`}
                  title={collected ? `Lisää vielä 1 kpl kansioon (${slot.inInvCount} varastossa)` : 'Lisää kortti kansioon'}
                  disabled={requiresLogin || isBusy || !connected}
                  onClick={() => void mutateBinder(
                    slot.id,
                    slot.kind === 'hero'
                      ? { kind: 'deposit_hero', heroId: slot.invHeroId! }
                      : { kind: 'deposit_gear', itemId: slot.id },
                  )}
                >
                  {collected ? `+ Lisää (${slot.inInvCount})` : '+ Kansioon'}
                </button>
              )}
              {collected && (
                <>
                  <button
                    type="button"
                    className="v2-pocket-btn"
                    title="Palauta 1 kpl varastoon"
                    disabled={requiresLogin || isBusy || !connected}
                    onClick={() => void mutateBinder(
                      slot.id,
                      slot.kind === 'hero'
                        ? { kind: 'withdraw_hero', heroId: slot.binderHeroId! }
                        : { kind: 'withdraw_gear', itemId: slot.id },
                      false,
                    )}
                  >
                    Varastoon
                  </button>
                  <button
                    type="button"
                    className="v2-pocket-btn is-gold"
                    title="Siirrä 1 kpl Korttipajaan"
                    disabled={requiresLogin || isBusy || !connected}
                    onClick={() => void mutateBinder(
                      slot.id,
                      slot.kind === 'hero'
                        ? { kind: 'withdraw_hero', heroId: slot.binderHeroId! }
                        : { kind: 'withdraw_gear', itemId: slot.id },
                      true,
                    )}
                  >
                    Korttipajaan
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className="v2-binder-desk"
      style={{
        ['--binder-page-bg' as string]: `url("${basePath}cards/ui-v2-binder-parchment.jpg")`,
        ['--binder-book-bg' as string]: `url("${basePath}cards/ui-v2-binder-book.jpg")`,
      }}
    >
      {notice && <div className="v2-vault-notice" role="status">{notice}</div>}

      {/* Top row: leather bookmark divider tabs sticking out of the binder + brass progress plaque */}
      <div className="v2-binder-top-row">
        <nav className="v2-binder-bookmarks" role="tablist" aria-label="Korttisarjat">
          <button type="button" role="tab" aria-selected={series === 'usvavala'} className={series === 'usvavala' ? 'is-active' : ''} onClick={() => switchSeries('usvavala')}>
            <strong>Usvavala (Hahmot)</strong>
            <span>{usvaCollected}/{usvavala.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={series === 'weapons'} className={series === 'weapons' ? 'is-active' : ''} onClick={() => switchSeries('weapons')}>
            <strong>Asekortit (Arsenal)</strong>
            <span>{weaponsCollected}/{sortedWeapons.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={series === 'equipment'} className={series === 'equipment' ? 'is-active' : ''} onClick={() => switchSeries('equipment')}>
            <strong>Varusteet</strong>
            <span>{equipCollected}/{sortedEquipment.length}</span>
          </button>
          {(['Beast','Soldier'] as const).map(kind => <button key={kind} type="button" role="tab" aria-selected={series === kind}
            className={series === kind ? 'is-active' : ''} onClick={() => switchSeries(kind)}>
            <strong>{kind}</strong><span>{units.known ? units[kind].collected : '–'}/{units[kind].total}</span>
          </button>)}
        </nav>

        <div className="v2-binder-progress-plaque">
          <small>KOKOELMA KANSIOSSA</small>
          <strong>{totalCollected} / {totalCatalog} <em>({totalPct}%)</em></strong>
        </div>
      </div>

      {/* Open photorealistic leather collector's book filling the centered desk */}
      <div className="v2-binder-cover" ref={coverRef}>
        {/* Full-page Three.js curved 3D binder page-turn overlay rendering the REAL current & incoming card pages */}
        {flipSnap && (
          <BinderPageFlip3D
            flipKey={flipSnap.key}
            direction={flipSnap.direction}
            textureUrl={`${basePath}cards/ui-v2-binder-book.jpg`}
            frontPage={flipSnap.frontPage}
            backPage={flipSnap.backPage}
            layout={flipSnap.layout}
            onComplete={handleFlipComplete}
          />
        )}

        <div className="v2-binder-toolbar">
          <div className="v2-binder-toolbar-title">
            <strong>{shownTitle}</strong>
            <small>{shownSubtitle}</small>
          </div>
          <div className="v2-binder-filters">
            {([
              ['all', 'Kaikki'],
              ['in_binder', 'Kansiossa'],
              ['available', series === 'Beast' || series === 'Soldier' ? 'Vapaana raidiin' : 'Varastossa'],
              ['missing', 'Puuttuvat'],
            ] as [StatusFilter, string][]).map(([id, label]) => (
              <button key={id} type="button" className={statusFilter === id ? 'is-active' : ''} onClick={() => { setStatusFilter(id); setPage(0) }}>
                {label}
              </button>
            ))}
            <select value={rarityFilter} onChange={(e) => { setRarityFilter(e.target.value); setPage(0) }}>
              <option value="all">Kaikki harvinaisuudet</option>
              {tiers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            <input type="search" placeholder="Hae korttia…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} />
          </div>
        </div>

        <div className="v2-binder-spread">
          {/* Tactile left/right page-turn edge arrows directly on the open book */}
          {totalPages > 1 && safePage > 0 && (
            <button
              type="button"
              className="v2-binder-edge-turn is-prev"
              disabled={isFlipping}
              aria-label="Edellinen aukeama"
              title="Käännä edellinen sivu"
              onClick={() => startPhysicalFlip('prev', series, Math.max(0, safePage - 1))}
            >
              ‹
            </button>
          )}
          {totalPages > 1 && safePage < totalPages - 1 && (
            <button
              type="button"
              className="v2-binder-edge-turn is-next"
              disabled={isFlipping}
              aria-label="Seuraava aukeama"
              title="Käännä seuraava sivu"
              onClick={() => startPhysicalFlip('next', series, Math.min(totalPages - 1, safePage + 1))}
            >
              ›
            </button>
          )}

          {/* Left Page (4x3 = 12 translucent card sleeves — always keep full 12-sleeve grid so binder never shrinks) */}
          <div className="v2-binder-page is-left" ref={leftPageRef}>
            {leftPage.map(renderSlot)}
            {Array.from({ length: leftEmpties }, (_, idx) => renderEmptySleeve(`le-${idx}`))}
            {leftPage.length === 0 && (
              <p className="v2-binder-empty-overlay">Ei kortteja tällä suodattimella.</p>
            )}
          </div>

          {/* Center Spine Gutter (aligned over the generated book's stitched leather spine & brass rings) */}
          <div className="v2-binder-spine" aria-hidden="true" />

          {/* Right Page (4x3 = 12 translucent card sleeves) */}
          <div className="v2-binder-page is-right" ref={rightPageRef}>
            {rightPage.map(renderSlot)}
            {Array.from({ length: rightEmpties }, (_, idx) => renderEmptySleeve(`re-${idx}`))}
          </div>
        </div>

        <div className="v2-binder-pager">
          <div className="v2-binder-pager-side is-left">
            <span className="v2-binder-page-num">{shownLeftPageNum}</span>
            {(flipSnap ? flipSnap.leftShowBtn : totalPages > 1) && (
              <button
                type="button"
                className="v2-binder-folio-btn"
                disabled={safePage <= 0 || isFlipping}
                onClick={() => startPhysicalFlip('prev', series, Math.max(0, safePage - 1))}
              >
                ← Edellinen aukeama
              </button>
            )}
          </div>
          <div className="v2-binder-pager-side is-right">
            {(flipSnap ? flipSnap.rightShowBtn : totalPages > 1) && (
              <button
                type="button"
                className="v2-binder-folio-btn"
                disabled={safePage >= totalPages - 1 || isFlipping}
                onClick={() => startPhysicalFlip('next', series, Math.min(totalPages - 1, safePage + 1))}
              >
                Seuraava aukeama →
              </button>
            )}
            <span className="v2-binder-page-num">{shownRightPageNum}</span>
          </div>
        </div>
      </div>
    </div>
  )
}