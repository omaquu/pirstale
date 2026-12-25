import { packArt, pirstaleLogo } from '../cards/artUrls'
import { createPortal } from 'react-dom'
import { CardRail } from './CardRail'
import { AccountMenu } from '../player/AccountMenu'
import { releasedPack, packRelease } from '../cards/packRelease.mjs'
import { heroPacks } from '../cards/heroPacks.mjs'
import { heroTraits, starterHero, tiers } from '../cards/heroes.mjs'
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { assembleCard, elements, type PracticeTable, type RaidRound } from '../cards/card'
import {
  AUTO_MAX_ROUNDS,
  backgrounds,
  cardStats,
  canEquipSlot,
  collection,
  freshCondition,
  GOLD_REPAIR_PER_USE,
  GOLD_SHOP_PER_USE,
  itemTier,
  maxGearSlotsForTier,
  maxUsesForTier,
  rarity,
  readDraft,
  slots,
  slotRequirements,
  starterDraft,
  weaponCards,
  type Draft,
  type Slot,
} from '../cards/equipment.mjs'
import { isBrowserLocalTable, subscribeTable, useCatalogRevision, workshopFetch } from '../cards/practice'
import type { CardStatDeltas } from '../cards/face'
import { AppearanceControls } from './AppearanceControls'
import { sameAppearance } from '../cards/appearance.mjs'
import { playerSession } from '../player/account'
import { HeroCard, MiniHeroCard, type AttachedCardItem } from './HeroCard'
import { SeliaCardVideo } from './SeliaCardVideo'
import { PackOpeningModal, type PackModalData } from './PackOpeningModal'
import { favoriteLimit, loadCollection, persist } from './playerProfile'
import { awardedHeroCards, awardedItems } from './PackRewardCards'
import { equipmentCardPrint, EquipmentCardFace } from './EquipmentCardFace'
import { boosterPacks, equipmentPack } from '../player/trading.mjs'
import { isTwitchExtension, subscribeTwitchAuth } from '../cards/twitch'
import './workshop.css'

const HeroPreview3D = lazy(() => import('./HeroPreview3D'))

const labels: Record<Slot | 'weapon', string> = { tail: 'Häntä', wings: 'Siivet', clothing: 'Asu', ears: 'Korvat', glasses: 'Lasit', weapon: 'Asekortti' }
type Item = (typeof collection)[number] | (typeof weaponCards)[number]

type StatDelta = { key: string; label: string; value: number; diff: number; suffix?: string }

function draftWithItem(draft: Draft, item: Item): Draft {
  if (item.slot === 'weapon') return { ...draft, weapon: item.id }
  if (!canEquipSlot(item.slot, draft.hero)) return draft
  return { ...draft, parts: { ...draft.parts, [item.slot]: item.id } }
}

function statDeltas(currentDraft: Draft, hoveredItem: Item | null): { list: StatDelta[]; roleChange?: string; elementChange?: string } {
  const base = cardStats(currentDraft)
  const next = hoveredItem ? cardStats(draftWithItem(currentDraft, hoveredItem)) : base
  const list: StatDelta[] = [
    { key: 'attack', label: 'Hyökkäys', value: base.attack, diff: next.attack - base.attack },
    { key: 'shield', label: 'Suoja', value: base.shield, diff: next.shield - base.shield },
    { key: 'vitality', label: 'HP', value: base.vitality, diff: next.vitality - base.vitality },
    { key: 'speed', label: 'Nopeus', value: base.speed, diff: next.speed - base.speed },
    { key: 'critical', label: 'Kritti', value: base.critical, diff: next.critical - base.critical, suffix: '%' },
    { key: 'heal', label: 'Parannus', value: base.heal, diff: next.heal - base.heal },
  ]
  const roleChange = next.role !== base.role ? next.role : undefined
  const elementChange = next.element !== base.element ? elements[next.element]?.label : undefined
  return { list, roleChange, elementChange }
}

function ItemCard({
  item,
  draft,
  equipped,
  count,
  fresh,
  busy,
  onEquip,
  onHover,
}: {
  item: Item
  draft: Draft
  equipped: boolean
  count: number
  fresh: boolean
  busy: boolean
  onEquip: (event: MouseEvent<HTMLButtonElement>, item: Item) => void
  onHover: (item: Item | null) => void
}) {
  const [hovered, setHovered] = useState(false)
  const delta = useMemo(() => (hovered ? statDeltas(draft, item) : null), [hovered, draft, item])
  const changed = delta?.list.filter((d) => d.diff !== 0) ?? []

  function handleLeave() {
    setHovered(false)
    onHover(null)
  }

  const locked = !canEquipSlot(item.slot, draft.hero)
  return (
    <div className="item-card-wrap">
      <button
        className={`collectible item-card${fresh ? ' fresh-card' : ''}`}
        {...equipmentCardPrint(item)}
        aria-pressed={equipped}
        onPointerEnter={() => {
          setHovered(true)
          onHover(item)
        }}
        onPointerLeave={handleLeave}
        onFocus={() => {
          setHovered(true)
          onHover(item)
        }}
        onBlur={handleLeave}
        disabled={busy || equipped || count <= 0 || locked}
        title={locked ? `Vaatii ${tiers[slotRequirements[item.slot]].label}-hahmon.` : undefined}
        onClick={(event) => onEquip(event, item)}
      >
        <EquipmentCardFace item={item} state={<>
          {equipped ? 'Korttipinossa' : locked ? `Vaatii ${tiers[slotRequirements[item.slot]].label}` : item.slot === 'weapon' ? 'Kiinnitä ase' : 'Kiinnitä'}
          <span>{count} kpl</span>
        </>} />
      </button>
      {hovered && (
        <div className="item-hover-tip" role="tooltip">
          <strong>{equipped ? 'Jo kiinnitetty' : `Kiinnitys: ${item.label}`}</strong>
          {changed.length > 0 ? (
            <div className="tip-deltas">
              {changed.map((d) => (
                <span key={d.key} className={d.diff > 0 ? 'pos' : 'neg'}>
                  {d.label} {d.diff > 0 ? '+' : ''}
                  {d.diff}
                  {d.suffix ?? ''}
                </span>
              ))}
            </div>
          ) : (
            <span className="tip-same">
              Hyökk. +{item.attack} · Suoja +{item.shield}
              {item.slot === 'weapon' && item.critical > 0 ? ` · Kritti +${item.critical}%` : ''}
              {item.slot === 'weapon' && item.heal > 0 ? ` · Parannus +${item.heal}` : ''}
            </span>
          )}
          {delta?.roleChange && <span className="tip-meta">Rooli → {delta.roleChange}</span>}
          {delta?.elementChange && <span className="tip-meta">Elementti → {delta.elementChange}</span>}
          {'lore' in item && item.lore && <span className="tip-lore">{item.lore}</span>}
        </div>
      )}
    </div>
  )
}

export default function Workshop({ embedded = false, sidebar = false, extensionMode, onSave, vaultPacksTarget }: {
  embedded?: boolean; sidebar?: boolean; extensionMode?: 'component' | 'overlay'; onSave?: (save: ReturnType<typeof loadCollection>) => void; vaultPacksTarget?: HTMLElement | null
} = {}) {
  const isExtNarrow = Boolean(extensionMode)
  const catalogRevision = useCatalogRevision()
  const [save, setSave] = useState(loadCollection)
  const [creator, setCreator] = useState(!isExtNarrow)
  const [loadedProfile, setLoadedProfile] = useState<string>()
  const { draft, profile } = save
  const pendingPack = releasedPack(save.pendingPackId ?? equipmentPack.id) ? save.pendingPack : undefined
  const pendingHero = releasedPack(save.pendingHeroPack) ? save.pendingHero : undefined
  const [gearStock, setGearStock] = useState<Record<string, number>>({})
  const copies = useMemo(() => {
    const total = { ...save.copies }
    for (const [id, count] of Object.entries(gearStock)) total[id] = (total[id] ?? 0) + count
    return total
  }, [save.copies, gearStock])
  const [twitchReady, setTwitchReady] = useState(!isTwitchExtension())
  useEffect(() => subscribeTwitchAuth(() => setTwitchReady(true)), [])
  const [open, setOpen] = useState(extensionMode !== 'overlay')
  useEffect(() => {
    if (extensionMode !== 'overlay') return
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
  }, [extensionMode])
  useEffect(() => {
    if (!embedded && location.hash === '#pakat') document.getElementById('pakat')?.scrollIntoView()
  }, [embedded, open])
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState('')
  const [opening, setOpening] = useState(false)
  const [packModal, setPackModal] = useState<{ id: string; name: string } | null>(null)
  const [loot, setLoot] = useState<Item[]>([])
  const [fusion, setFusion] = useState(0)
  const [flight, setFlight] = useState<{ item: Item; style: CSSProperties } | null>(null)
  const [hoveredItem, setHoveredItem] = useState<Item | null>(null)
  const [collectionTab, setCollectionTab] = useState<'heroes' | 'gear' | 'weapons'>('heroes')
  const [sortBy, setSortBy] = useState<'default' | 'rarity' | 'name' | 'uses'>('default')
  const autoSendKey = (profileId: string) => `pirstale:autoSend:${profileId}`
  const readAutoSend = (profileId: string): boolean => {
    try { return localStorage.getItem(autoSendKey(profileId)) === '1' } catch { return false }
  }
  const writeAutoSend = (profileId: string, on: boolean) => {
    try {
      if (on) localStorage.setItem(autoSendKey(profileId), '1')
      else localStorage.removeItem(autoSendKey(profileId))
    } catch {}
  }
  const [autoSendState, setAutoSendState] = useState(() => readAutoSend(profile))
  const autoSend = autoSendState
  const setAutoSend = (next: boolean) => {
    setAutoSendState(next)
    writeAutoSend(profile, next)
  }
  useEffect(() => {
    setAutoSendState(readAutoSend(profile))
  }, [profile])
  const [autoSentCount, setAutoSentCount] = useState(0)
  const autoLastKey = useRef('')
  const autoRetryCount = useRef(0)
  const [autoRetryTick, setAutoRetryTick] = useState(0)
  const autoCountedRoundId = useRef('')
  const [heroes, setHeroes] = useState<NonNullable<PracticeTable['heroes']>>([])
  const [sacrificeId, setSacrificeId] = useState('')
  const [repairAmount, setRepairAmount] = useState(1)
  const [gold, setGold] = useState(0)
  const [characterPacks, setCharacterPacks] = useState(0)
  const [packInventory, setPackInventory] = useState<Record<string, number>>({})
  const [slideDirection, setSlideDirection] = useState(1)
  const [selectedPackId, setSelectedPackId] = useState(save.pendingHeroPack ?? save.pendingPackId ?? equipmentPack.id)
  const [missingHero, setMissingHero] = useState(false)
  const [starterChestClaimed, setStarterChestClaimed] = useState(true)
  const [claimingStarter, setClaimingStarter] = useState(false)
  const [ownSlotId, setOwnSlotId] = useState<string | null>(null)

  const [queuePosition, setQueuePosition] = useState<number | null>(null)
  const [queueLength, setQueueLength] = useState(0)

  function updatePacks(state: PracticeTable) {
    if (state.gearStock) setGearStock(state.gearStock)
    if (state.browserCardsImported) setSave(current => {
      if (!Object.values(current.copies).some(count => count > 0)) return current
      return { ...current, copies: Object.fromEntries(Object.keys(current.copies).map(id => [id, 0])) }
    })
    if (state.characterPacks !== undefined) setCharacterPacks(state.characterPacks)
    if (state.heroPackInventory) setPackInventory(state.heroPackInventory)
    if (state.ownQueuePosition !== undefined) setQueuePosition(state.ownQueuePosition)
    if (state.ownSlotId !== undefined) setOwnSlotId(state.ownSlotId)
  }
  const heroInfo = draft.hero ?? starterHero
  const [packs, setPacks] = useState<number>()
  const [packReady, setPackReady] = useState(false)
  const [round, setRound] = useState<RaidRound>()
  const [connected, setConnected] = useState(false)
  const requiresLogin = connected && !playerSession() && !isTwitchExtension() && !isBrowserLocalTable()
  const hero = useRef<HTMLDivElement>(null)
  const repairDetailsRef = useRef<HTMLDetailsElement>(null)
  const timers = useRef(new Set<number>())
  const [condition, setCondition] = useState<typeof freshCondition>()
  const generation = condition?.generation
  const appearanceEdit = useRef<{ heroId: string; generation: number } | undefined>(undefined)
  const card = useMemo(() => assembleCard(draft, condition), [draft, condition, catalogRevision])
  const previewDraft = useMemo(() => (hoveredItem ? draftWithItem(draft, hoveredItem) : draft), [draft, hoveredItem])
  const creatorDraft = useDeferredValue(previewDraft)
  const statDiff = useMemo(() => statDeltas(draft, hoveredItem), [draft, hoveredItem, catalogRevision])
  const cardDeltas = useMemo<CardStatDeltas | undefined>(() => {
    if (!hoveredItem) return undefined
    const byKey = Object.fromEntries(statDiff.list.map((s) => [s.key, s.diff]))
    return {
      hp: byKey.vitality || 0,
      attack: byKey.attack || 0,
      shield: byKey.shield || 0,
      speed: byKey.speed || 0,
      critical: byKey.critical || 0,
      heal: byKey.heal || 0,
      role: statDiff.roleChange,
      element: statDiff.elementChange,
    }
  }, [hoveredItem, statDiff])
  const tierMaxUses = maxUsesForTier(heroInfo.tier)
  const inRepairShop = card.condition.repairingRounds > 0
  const spentDurability = card.condition.infinite ? 0 : card.condition.spent
  const retired = missingHero || Boolean(!card.condition.infinite && card.condition.uses === 0)
  const fallen = card.condition.hp === 0
  const autoCap = card.condition.infinite ? AUTO_MAX_ROUNDS : Math.min(AUTO_MAX_ROUNDS, card.condition.uses)
  const autoRemaining = Math.max(0, autoCap - autoSentCount)
  // True consumable inventory: equipped/used cards disappear completely from inventory until new copies are pulled!
  const available = collection.filter((item) => (copies[item.id] ?? 0) > 0)
  const availableWeapons = weaponCards.filter((item) => (copies[item.id] ?? 0) > 0)
  const profileLoaded = loadedProfile === profile
  const sortedHeroes = useMemo(() => {
    const list = [...heroes]
    if (sortBy === 'rarity') list.sort((a, b) => b.hero.tier - a.hero.tier || a.hero.name.localeCompare(b.hero.name, 'fi'))
    else if (sortBy === 'name') list.sort((a, b) => a.hero.name.localeCompare(b.hero.name, 'fi') || b.hero.tier - a.hero.tier)
    else if (sortBy === 'uses') list.sort((a, b) => {
      const aUses = maxUsesForTier(a.hero.tier) === Infinity ? 9999 : Math.max(0, maxUsesForTier(a.hero.tier) - (a.condition.spent ?? 0))
      const bUses = maxUsesForTier(b.hero.tier) === Infinity ? 9999 : Math.max(0, maxUsesForTier(b.hero.tier) - (b.condition.spent ?? 0))
      return bUses - aUses || b.hero.tier - a.hero.tier
    })
    return list
  }, [heroes, sortBy])
  const sortedAvailable = useMemo(() => {
    const list = [...available]
    const rankOf = (id: string) => ['regular', 'rare', 'epic', 'legendary', 'unique'].indexOf(rarity(id))
    if (sortBy === 'rarity') list.sort((a, b) => rankOf(b.id) - rankOf(a.id) || a.label.localeCompare(b.label, 'fi'))
    else if (sortBy === 'name') list.sort((a, b) => a.label.localeCompare(b.label, 'fi'))
    else if (sortBy === 'uses') list.sort((a, b) => (copies[b.id] ?? 0) - (copies[a.id] ?? 0) || a.label.localeCompare(b.label, 'fi'))
    return list
  }, [available, sortBy, copies])
  const sortedWeapons = useMemo(() => {
    const list = [...availableWeapons]
    const rankOf = (id: string) => ['regular', 'rare', 'epic', 'legendary', 'unique'].indexOf(rarity(id))
    if (sortBy === 'rarity') list.sort((a, b) => rankOf(b.id) - rankOf(a.id) || a.label.localeCompare(b.label, 'fi'))
    else if (sortBy === 'name') list.sort((a, b) => a.label.localeCompare(b.label, 'fi'))
    else if (sortBy === 'uses') list.sort((a, b) => (copies[b.id] ?? 0) - (copies[a.id] ?? 0) || a.label.localeCompare(b.label, 'fi'))
    return list
  }, [availableWeapons, sortBy, copies])
  const maxGearSlots = maxGearSlotsForTier(heroInfo)
  const equippedGearCount = slots.filter((s) => Boolean(draft.parts[s])).length
  const { attachedCards, slotCards } = useMemo(() => {
    const out: AttachedCardItem[] = []
    let weaponCard: AttachedCardItem | null = null
    const gearCards: Partial<Record<Slot, AttachedCardItem>> = {}
    if (draft.weapon) {
      const w = weaponCards.find((x) => x.id === draft.weapon)
      if (w) {
        const t = itemTier(w.id)
        const extras = [
          `Hyökk. +${w.attack}`,
          w.shield ? `Suoja +${w.shield}` : '',
          w.vitality ? `HP +${w.vitality}` : '',
          w.critical ? `Kritti +${w.critical}%` : '',
          w.heal ? `Par. +${w.heal}` : '',
        ].filter(Boolean)
        weaponCard = {
          id: w.id,
          label: w.label,
          slotLabel: 'Asekortti',
          elementLabel: elements[w.element]?.label ?? '',
          image: w.image,
          color: t.color,
          grade: rarity(w.id),
          tierLabel: t.label,
          attack: w.attack,
          shield: w.shield,
          summary: extras.join(' · '),
          lore: w.lore,
        }
        out.push(weaponCard)
      }
    }
    for (const slot of slots) {
      const id = draft.parts[slot]
      if (!id || !canEquipSlot(slot, draft.hero?.tier)) continue
      const item = collection.find((x) => x.id === id)
      if (!item) continue
      const t = itemTier(item.id)
      const entry: AttachedCardItem = {
        id: item.id,
        label: item.label,
        slotLabel: labels[slot],
        elementLabel: elements[item.element]?.label ?? '',
        image: item.image,
        color: t.color,
        grade: rarity(item.id),
        tierLabel: t.label,
        attack: item.attack,
        shield: item.shield,
        summary: `Hyökk. +${item.attack} · Suoja +${item.shield}`,
        lore: item.lore,
      }
      gearCards[slot] = entry
      out.push(entry)
    }
    const perSquare: (AttachedCardItem | null)[] = [
      weaponCard,
      ...slots.map((slot) => gearCards[slot] ?? null),
    ]
    return { attachedCards: out, slotCards: perSquare }
  }, [draft])
  const repairCandidates = useMemo(
    () => heroes.filter((row) => row.hero.id !== heroInfo.id && row.hero.tier === heroInfo.tier),
    [heroes, heroInfo.id, heroInfo.tier],
  )
  const selectedSacrifice =
    repairCandidates.find((r) => r.hero.id === sacrificeId)?.hero.id ?? repairCandidates[0]?.hero.id ?? ''
  const needsRepair = Boolean(condition && !card.condition.infinite && spentDurability > 0 && !inRepairShop)
  const clampedRepairAmt = Math.max(1, Math.min(Math.max(1, spentDurability), repairAmount))
  const instantGoldCost = Math.round(clampedRepairAmt * GOLD_REPAIR_PER_USE * 100) / 100
  const shopGoldCost = Math.round(clampedRepairAmt * GOLD_SHOP_PER_USE * 100) / 100
  const busy = sending || opening || flight !== null

  useEffect(() => {
    if (spentDurability > 0) setRepairAmount(spentDurability)
  }, [heroInfo.id, spentDurability])

  useEffect(() => {
    if ((needsRepair || inRepairShop) && repairDetailsRef.current) {
      repairDetailsRef.current.open = true
    }
  }, [heroInfo.id, needsRepair, inRepairShop])

  useEffect(() => { persist(save); onSave?.(save) }, [save, onSave])

  useEffect(() => {
    const pending = timers.current
    let previousRoster = ''
    const unsubscribe = subscribeTable((table) => {
      setPackReady(table.rules?.packRelease === packRelease)
      setRound(table.round)
      setQueueLength(table.queueLength ?? 0)
      const roster = [table.round?.id, table.round?.phase, table.queueLength].join('/')
      if (roster !== previousRoster) void syncProfile().catch(() => {})
      previousRoster = roster
    }, setConnected)
    return () => {
      unsubscribe()
      pending.forEach(clearTimeout)
      pending.clear()
    }
  }, [profile])

  useEffect(() => {
    if (!connected || !twitchReady) return
    if (requiresLogin) {
      setHeroes([])
      setGold(0)
      setPacks(0)
      setGearStock({})
      setPackInventory({})
      setCharacterPacks(0)
      setMissingHero(true)
      setStarterChestClaimed(false)
      setCondition(undefined)
      setLoadedProfile(profile)
      return
    }
    const controller = new AbortController()
    workshopFetch(`?profile=${profile}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((state: PracticeTable) => {
        if (!controller.signal.aborted) {
          setPacks(state.packs)
          if (state.gold !== undefined) setGold(state.gold)
          if (state.heroes) setHeroes(state.heroes)
          if (state.starterChestClaimed !== undefined) setStarterChestClaimed(Boolean(state.starterChestClaimed))
          updatePacks(state)
          syncOwnedHero(state, true)
          setLoadedProfile(profile)
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [connected, profile, twitchReady, requiresLogin])

  useEffect(() => {
    const payload = readDraft(draft)
    if (!connected || requiresLogin || loadedProfile !== profile || !payload || generation === undefined) return
    const controller = new AbortController()
    const delay = window.setTimeout(() => {
      const edit = appearanceEdit.current
      const saveAppearance = edit?.heroId === (payload.hero?.id ?? 'starter') && edit?.generation === generation
      workshopFetch('', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, profile, generation, preserveAppearance: !saveAppearance }),
        signal: controller.signal,
      }).then(response => {
        if (response.ok && saveAppearance && appearanceEdit.current === edit) appearanceEdit.current = undefined
      }).catch(() => {})
    }, 140)
    return () => {
      clearTimeout(delay)
      controller.abort()
    }
  }, [connected, draft, profile, generation, loadedProfile])

  function restoreCondition(next: typeof freshCondition) {
    setCondition(next)
    setSave((current) =>
      (current.generation ?? 1) === next.generation
        ? current
        : {
            ...current,
            generation: next.generation,
            draft: { ...starterDraft, player: current.draft.player, background: current.draft.background, appearance: current.draft.appearance },
          },
    )
  }

  async function syncProfile() {
    if (!playerSession() && !isTwitchExtension() && !isBrowserLocalTable()) return
    const response = await workshopFetch('?profile=' + profile, { cache: 'no-store' })
    const state: PracticeTable = await response.json()
    syncOwnedHero(state)
    if (state.heroes) setHeroes(state.heroes)
    if (state.starterChestClaimed !== undefined) setStarterChestClaimed(Boolean(state.starterChestClaimed))
    updatePacks(state)
    if (state.gold !== undefined) setGold(state.gold)
    setPacks(state.packs)
  }

  async function claimStarterChest() {
    if (claimingStarter || !connected || requiresLogin) return
    setClaimingStarter(true)
    setStatus('')
    try {
      const response = await workshopFetch('?claim_starter_chest=1', { method: 'POST' })
      const body = await response.json().catch(() => null) as { ok?: boolean; hero?: { name?: string }; error?: string } | null
      if (!response.ok || !body?.ok) {
        setStatus(body?.error ?? 'Starter-arkun avaus epäonnistui.')
        if (response.status === 409) {
          setStarterChestClaimed(true)
          await syncProfile().catch(() => {})
        }
        return
      }
      setStarterChestClaimed(true)
      await syncProfile()
      window.dispatchEvent(new Event('pirstale:inventory'))
      setStatus(`🎁 Starter-arkku avattu! Sait hahmokortin: ${body.hero?.name ?? 'Usvavala'} (Common)!`)
    } catch {
      setStatus('Yhteysvirhe Starter-arkun avauksessa.')
    } finally {
      setClaimingStarter(false)
    }
  }

  function syncOwnedHero(state: PracticeTable, initial = false) {
    if (state.active === null) {
      setMissingHero(true)
      setCondition(undefined)
      return
    }
    const { ownDraft, ownCondition } = state
    if (!ownDraft || !ownCondition) return
    setMissingHero(false)
    setCondition(ownCondition)
    setSave(current => {
      if (state.active !== (current.draft.hero?.id ?? 'starter') || ownCondition.generation !== (current.generation ?? 1)) {
        return { ...current, draft: ownDraft, generation: ownCondition.generation }
      }
      const edit = appearanceEdit.current
      const pending = edit?.heroId === state.active && edit?.generation === ownCondition.generation
      if (!pending && (!initial || ownDraft.appearance || playerSession()) && !sameAppearance(ownDraft.appearance, current.draft.appearance)) {
        return { ...current, draft: { ...current.draft, appearance: ownDraft.appearance } }
      }
      return current
    })
  }

  useEffect(() => {
    if (!connected || requiresLogin || !open || !twitchReady) return
    let cancelled = false
    async function attend() {
      if (document.visibilityState !== 'visible') return
      try {
        const response = await workshopFetch('?attendance=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profile }),
        })
        if (response.ok) {
          const data: PracticeTable = await response.json()
          if (!cancelled) updatePacks(data)
        }
      } catch {
        /* The next visible heartbeat retries. */
      }
    }
    void attend()
    const timer = setInterval(attend, 30000)
    document.addEventListener('visibilitychange', attend)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', attend)
    }
  }, [connected, requiresLogin, open, profile, twitchReady])

  useEffect(() => {
    const refresh = () => { void syncProfile().catch(() => {}) }
    window.addEventListener('pirstale:inventory', refresh)
    return () => window.removeEventListener('pirstale:inventory', refresh)
  }, [profile])

  async function characterAction(target: string) {
    if (busy || !condition) return
    setSending(true)
    try {
      const state = await send(
        { ...draft, profile, active: heroInfo.id, select: target, generation: condition.generation }, '?select=1',
      )
      if (!state.heroes || !state.ownCondition || !state.ownDraft) throw new Error('Missing character')
      setHeroes(state.heroes)
      updatePacks(state)
      setCondition(state.ownCondition)
      setAutoSend(false)
      setAutoSentCount(0)
      setSave((current) => ({ ...current, draft: { ...state.ownDraft!, player: draft.player }, generation: state.ownCondition!.generation }))
      setStatus('Hahmokortti vaihdettu.')
    } catch {
      setStatus('Hahmokortin päivitys keskeytyi. Tarkista yhteys ja yritä uudelleen.')
    } finally {
      setSending(false)
    }
  }

  async function openHeroPack(packId: string): Promise<PackModalData | null> {
    if (busy || !connected) return null
    const action = pendingHero ?? crypto.randomUUID()
    const pending = { ...save, pendingHero: action, pendingHeroPack: packId }
    persist(pending)
    setSave(pending)
    setOpening(true)
    try {
      const state = await send({ ...draft, profile, action, active: heroInfo.id, packId, generation: condition?.generation }, '?character=1')
      if (!state.characterLoot || !state.heroes) throw new Error('Missing character')
      setHeroes(state.heroes)
      updatePacks(state)
      syncOwnedHero(state)
      setSave((current) => {
        const next = { ...current, pendingHero: undefined, pendingHeroPack: undefined }
        persist(next)
        return next
      })
      return { heroes: awardedHeroCards([state.characterLoot], state.heroes), items: awardedItems(state.loot ?? []) }
    } catch (error) {
      if (error instanceof Error && error.message === 'No packs') {
        setSave((current) => ({ ...current, pendingHero: undefined, pendingHeroPack: undefined }))
        await syncProfile().catch(() => {})
      }
      return null
    } finally {
      setOpening(false)
    }
  }

  async function repairHero(mode: 'sacrifice' | 'gold_instant' | 'gold_shop' = 'sacrifice') {
    if (busy || !connected || !condition || !needsRepair) return
    if (mode === 'sacrifice' && !selectedSacrifice) return
    const sacrificed = repairCandidates.find((r) => r.hero.id === selectedSacrifice)
    setSending(true)
    setStatus('')
    try {
      const payload =
        mode === 'sacrifice'
          ? { profile, mode, targetId: heroInfo.id, sacrificeId: selectedSacrifice }
          : { profile, mode, targetId: heroInfo.id, amount: clampedRepairAmt }
      const state = await send(payload, '?repair=1')
      if (!state.heroes || !state.ownCondition) throw new Error('Repair failed')
      setHeroes(state.heroes)
      setCondition(state.ownCondition)
      if (state.gold !== undefined) setGold(state.gold)
      setSacrificeId('')
      setFusion((v) => v + 1)
      if (mode === 'gold_instant') {
        setStatus(`🪙 ${card.name} korjattiin heti (+${clampedRepairAmt} kestoa, -${instantGoldCost.toFixed(2)} kultaa)!`)
      } else if (mode === 'gold_shop') {
        setAutoSend(false)
        setStatus(`🔧 ${card.name} lähetettiin korjaamoon -50% (-${shopGoldCost.toFixed(2)} kultaa · poissa ${clampedRepairAmt} bossitaistelua).`)
      } else {
        setStatus(
          `${sacrificed?.hero.name ?? 'Kortti'} uhrattu — ${card.name} kesto palautettu täyteen (${card.condition.infinite ? '∞' : `${tierMaxUses}/${tierMaxUses}`})!`,
        )
      }
    } catch {
      await syncProfile().catch(() => {})
      setStatus(
        mode === 'sacrifice'
          ? 'Kortin korjaus epäonnistui. Varmista, että uhrattava kortti on samaa harvinaisuustasoa.'
          : 'Kultakorjaus epäonnistui. Tarkista, että kultakolikoita on riittävästi.',
      )
    } finally {
      setSending(false)
    }
  }

  function afterAnimation(callback: () => void, duration: number) {
    const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration
    const timer = window.setTimeout(() => {
      timers.current.delete(timer)
      callback()
    }, delay)
    timers.current.add(timer)
  }

  async function equip(event: MouseEvent<HTMLButtonElement>, item: Item) {
    if (!hero.current || busy || isEquipped(item) || !(copies[item.id] > 0) || !canEquipSlot(item.slot, draft.hero)) return
    const start = event.currentTarget.getBoundingClientRect()
    const printWidth = event.currentTarget.offsetWidth
    const end = hero.current.getBoundingClientRect()
    const fromStock = !(save.copies[item.id] > 0) && gearStock[item.id] > 0
    if (fromStock) {
      setSending(true)
      try {
        const response = await send({ profile, active: heroInfo.id, generation: condition?.generation, itemId: item.id }, '?equipStock=1')
        updatePacks(response)
      } catch {
        setStatus('Varustetta ei voitu kiinnittää. Tarkista varasto.')
        return
      } finally { setSending(false) }
    }
    setLoot([])
    setHoveredItem(null)
    setFlight({
      item,
      style: {
        '--flight-width': String(printWidth) + 'px',
        '--x': `${start.left + start.width / 2}px`,
        '--y': `${start.top + start.height / 2}px`,
        '--dx': `${end.left + end.width / 2 - start.left - start.width / 2}px`,
        '--dy': `${end.top + end.height / 2 - start.top - start.height / 2}px`,
        '--element': itemTier(item.id).color,
      } as CSSProperties,
    })
    afterAnimation(() => {
      hero.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      setSave((current) => {
        if (!canEquipSlot(item.slot, current.draft.hero)) return current
        const nextCopies = fromStock ? current.copies : { ...current.copies, [item.id]: Math.max(0, (current.copies[item.id] ?? 0) - 1) }
        return { ...current, copies: nextCopies, draft: draftWithItem(current.draft, item) }
      })
      setFlight(null)
      setFusion((value) => value + 1)
      setStatus(`${item.label} kiinnitetty korttiin ${card.name}.`)
    }, 620)
  }

  function isEquipped(item: Item) {
    return item.slot === 'weapon' ? draft.weapon === item.id : draft.parts[item.slot] === item.id
  }

  async function openPack(packId: string): Promise<PackModalData | null> {
    const count = packId === equipmentPack.id ? packs : packInventory[packId]
    if (busy || !connected || (!count && !pendingPack)) return null
    if (pendingPack && packId !== (save.pendingPackId ?? equipmentPack.id)) return null
    setOpening(true)
    const action = pendingPack || crypto.randomUUID()
    const pending = { ...save, pendingPack: action, pendingPackId: packId }
    persist(pending)
    setSave(pending)
    try {
      const state = await send({ ...draft, profile, action, packId }, '?open=1')
      if (!state.loot) throw new Error('Missing loot')
      updatePacks(state)
      if (state.heroes) setHeroes(state.heroes)
      syncOwnedHero(state)
      const drawn = awardedItems(state.loot)
      setSave((current) => {
        const nextCopies = { ...current.copies }
        if (!state.gearStock) for (const { id } of drawn) nextCopies[id] = (nextCopies[id] ?? 0) + 1
        const updated = { ...current, pendingPack: undefined, pendingPackId: undefined, copies: nextCopies }
        persist(updated)
        return updated
      })
      setPacks(state.packs)
      setLoot(drawn)
      window.dispatchEvent(new Event('pirstale:inventory'))
      const heroes = state.characterLoots ?? []
      return { items: drawn, heroes: awardedHeroCards(heroes, state.heroes) }
    } catch (error) {
      if (error instanceof Error && error.message === 'No packs') {
        setSave((current) => ({ ...current, pendingPack: undefined, pendingPackId: undefined }))
        await syncProfile().catch(() => {})
      }
      return null
    } finally {
      setOpening(false)
    }
  }

  async function send(payload: object, query = ''): Promise<PracticeTable> {
    const response = await workshopFetch(query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 409 && (query === '?open=1' || query === '?character=1')) throw new Error('No packs')
    if (response.status === 409) await syncProfile()
    if (!response.ok || response.status === 204) throw new Error('Card rejected')
    const table: PracticeTable = await response.json()
    if (table.version !== 6) throw new Error('Unexpected game version')
    return table
  }

  async function joinRound(forceNextBoss = false): Promise<boolean> {
    const payload = readDraft(draft)
    if (!payload || busy || !connected || !condition || retired) return false
    const alreadyInCurrent = Boolean(round && ownSlotId && round.slots.some((s) => s.id === ownSlotId))
    const roundFull = Boolean(round?.phase === 'PLAY_CARD' && round.slots.length >= 12 && !alreadyInCurrent)
    const nextBoss = Boolean(forceNextBoss || round?.phase !== 'PLAY_CARD' || roundFull)
    setSending(true)
    setStatus('')
    try {
      const next = await send({ ...payload, profile, generation: condition.generation, nextBoss }, '?join=1')
      if (next.round) setRound(next.round)
      updatePacks(next)
      setStatus(next.ownQueuePosition
        ? `Kortti ${card.name} odottaa seuraavaa bossia. Jonosija ${next.ownQueuePosition}.`
        : `Kortti ${card.name} on kierroksella (${next.round?.slots.length ?? 1}/12).`)
      return true
    } catch {
      await syncProfile().catch(() => {})
      setStatus('Kierrokselle liittyminen ei onnistunut juuri nyt.')
      return false
    } finally {
      setSending(false)
    }
  }

  async function leaveQueue() {
    setSending(true)
    try {
      const next = await send({ profile, cancelQueue: true }, '?join=1')
      updatePacks(next)
      setAutoSend(false)
      setStatus('Jonopaikka peruttu.')
    } catch {
      setStatus('Jonosta poistuminen epäonnistui.')
    } finally {
      setSending(false)
    }
  }

  async function startRoundNow() {
    if (busy || !connected || round?.phase !== 'PLAY_CARD') return
    setSending(true)
    try {
      const next = await send({ profile }, '?start=1')
      if (next.round) setRound(next.round)
      setStatus('Kierroksen taistelu aloitettu!')
    } catch {
      setStatus('Taistelun aloitus epäonnistui.')
    } finally {
      setSending(false)
    }
  }

  async function resetRetiredStarter() {
    const payload = readDraft(draft)
    if (!payload || busy || !connected || !condition || !retired) return
    setSending(true)
    setStatus('')
    try {
      if (heroInfo.id !== 'starter') {
        await characterAction('starter')
        return
      }
      const next = await send({ ...payload, profile, generation: condition.generation }, '?new=1')
      restoreCondition(next.condition)
      setStatus('Uusi Nyx on valmis varustettavaksi.')
    } catch {
      await syncProfile().catch(() => {})
      setStatus('Uuden peruskortin ottaminen epäonnistui.')
    } finally {
      setSending(false)
    }
  }

  // Auto-send card to every new raid round (immediately during PLAY_CARD, or queued into nextBoss waitlist during IDLE/FIGHT/END!)
  useEffect(() => {
    if (!autoSend || !connected || requiresLogin || loadedProfile !== profile || !condition || busy) return
    if (inRepairShop) {
      setAutoSend(false)
      return
    }
    if (retired) {
      setAutoSend(false)
      setStatus(`${card.name} kului loppuun — korjaa kortti lähettääksesi uudelleen!`)
      return
    }
    if (card.condition.infinite && autoSentCount >= AUTO_MAX_ROUNDS) {
      setAutoSend(false)
      setStatus(`Automaattilähetys valmis (max ${AUTO_MAX_ROUNDS} kierrosta).`)
      return
    }

    // Onnenpotti is opt-in: auto-send never joins it, the player has to join by hand.
    if (round?.phase === 'PLAY_CARD' && round.bossId === 'jackpot') return

    const alreadyIn = Boolean(round && ownSlotId && round.slots.some((s) => s.id === ownSlotId))
    if (round?.phase === 'PLAY_CARD' && alreadyIn) {
      if (autoCountedRoundId.current !== round.id) {
        autoCountedRoundId.current = round.id
        setAutoSentCount(c => c + 1)
      }
      autoRetryCount.current = 0
      return
    }

    const wantQueueOnly = !round || round.phase !== 'PLAY_CARD' || round.slots.length >= 12
    if (wantQueueOnly && queuePosition) {
      autoRetryCount.current = 0
      return
    }

    const attemptKey = `${round?.id ?? 'none'}:${wantQueueOnly ? 'q' : 'play'}:${heroInfo.id}`
    if (autoLastKey.current !== attemptKey) {
      autoLastKey.current = attemptKey
      autoRetryCount.current = 0
    }
    if (autoRetryCount.current >= 4) return

    let cancelled = false
    autoRetryCount.current += 1
    void joinRound(wantQueueOnly).then((ok) => {
      if (cancelled || ok) return
      // Retry after syncProfile refreshes stale condition.generation!
      window.setTimeout(() => {
        if (!cancelled) setAutoRetryTick((t) => t + 1)
      }, 1200)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSend, connected, requiresLogin, loadedProfile, profile, condition, busy, inRepairShop, retired, round, ownSlotId, queuePosition, autoSentCount, autoRetryTick, heroInfo.id, card.condition.infinite, card.name])

  const favoriteHeroes = (save.favorites ?? []).flatMap((id) => {
    const hero = heroes.find((row) => row.hero.id === id)?.hero
    return hero ? [hero] : []
  })
  const quickHeroes = [...favoriteHeroes, ...heroes.map((row) => row.hero).filter((entry) => !favoriteHeroes.some((favorite) => favorite.id === entry.id))]
  const canBrowseHero = !busy && !!condition && quickHeroes.some((entry) => entry.id !== heroInfo.id)
  function browseHero(direction: number) {
    setSlideDirection(direction)
    const current = quickHeroes.findIndex((entry) => entry.id === heroInfo.id)
    const index = current === -1
      ? direction < 0 ? quickHeroes.length - 1 : 0
      : (current + direction + quickHeroes.length) % quickHeroes.length
    const next = quickHeroes[index]
    if (next && next.id !== heroInfo.id) void characterAction(next.id)
  }
  function toggleFavorite(id: string) {
    setSave((current) => {
      const ownedFavorites = (current.favorites ?? []).filter((id) => heroes.some((row) => row.hero.id === id))
      const favorites = ownedFavorites.includes(id)
        ? ownedFavorites.filter((entry) => entry !== id)
        : [...ownedFavorites, id].slice(0, favoriteLimit)
      window.setTimeout(() => window.dispatchEvent(new Event('pirstale:favorites')), 0)
      return { ...current, favorites }
    })
  }

  const packChoices = [
    ...boosterPacks.map((pack) => {
      const count = (pack.id === equipmentPack.id ? packs : packInventory[pack.id]) ?? 0
      const canOpen = pendingPack ? pack.id === (save.pendingPackId ?? equipmentPack.id) : count > 0
      return { ...pack, count, canOpen }
    }),
    ...heroPacks.map((pack) => {
      const count = packInventory[pack.id] ?? 0
      return { ...pack, count, canOpen: pendingHero
        ? pack.id === save.pendingHeroPack
        : count > 0 || (pack.active && characterPacks > 0) }
    }),
  ].filter((pack) => packReady && releasedPack(pack.id) && pack.canOpen)
  const packIndex = Math.max(0, packChoices.findIndex((pack) => pack.id === selectedPackId))
  const selectedPack = packChoices[packIndex]
  function browsePack(direction: number) {
    if (packChoices.length < 2) return
    setSlideDirection(direction)
    setSelectedPackId(packChoices[(packIndex + direction + packChoices.length) % packChoices.length].id)
  }

  const packControls = (
    <section id="pakat" className="workshop-packs" aria-labelledby="workshop-packs-title">
      <h2 id="workshop-packs-title">Korttipakat</h2>
      {selectedPack ? <><div className="pack-carousel" onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          browsePack(event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}>
        <button type="button" className="carousel-arrow" aria-label="Edellinen pakka" disabled={packChoices.length < 2} onClick={() => browsePack(-1)}>‹</button>
        <button type="button" key={selectedPack.id} className="pack-carousel-cover" aria-label={`Avaa ${selectedPack.name}`}
          disabled={busy || !connected || !selectedPack.canOpen} onClick={() => setPackModal({ id: selectedPack.id, name: selectedPack.name })}>
          <img src={packArt(selectedPack.id)} alt="" />
        </button>
        <button type="button" className="carousel-arrow" aria-label="Seuraava pakka" disabled={packChoices.length < 2} onClick={() => browsePack(1)}>›</button>
      </div>
      <p aria-live="polite"><strong>{selectedPack.name}</strong> · {selectedPack.count} kpl
        {heroPacks.some(({ id }) => id === selectedPack.id) && characterPacks > 0 && ` · ${characterPacks} vapaavalintaista`}
      </p></> : <p className="inventory-empty" role="status">{packs === undefined ? 'Pakkoja ladataan.' : 'Ei avattavia paketteja.'}</p>}
    </section>
  )

  if (!open) {
    return (
      <button
        className="open-workshop"
        data-extension-overlay={extensionMode === 'overlay' || undefined}
        onClick={() => setOpen(true)}
      >
        {extensionMode === 'overlay' ? '⚔️ Pirstale · Korttipaja' : 'Avaa korttipaja'}
      </button>
    )
  }
  return (
    <section
      className="workshop"
      style={{ '--card-entry': (slideDirection * 30) + 'px' } as CSSProperties}
      data-embedded={embedded || undefined}
      data-sidebar={sidebar || isExtNarrow || undefined}
      data-extension-mode={extensionMode || undefined}
      aria-label="Korttipaja"
    >
      <header className="workshop-header">
        {embedded || isExtNarrow ? <h2>{sidebar && !isExtNarrow ? 'Oma pelikortti' : 'Pirstale · Korttipaja'}</h2> : <h1><img className="pirstale-logo" src={pirstaleLogo} alt="Pirstale" /><span>Korttipaja</span></h1>}
        <div className="workshop-header-right">
          {!embedded && !isExtNarrow && <AccountMenu />}
          {!embedded && (
            <a
              className="workshop-play-link"
              href={isExtNarrow || isTwitchExtension() ? 'https://pirstale.omaquu.com/play/' : `${import.meta.env.BASE_URL}play`}
              target={isExtNarrow || isTwitchExtension() ? '_blank' : undefined}
              rel={isExtNarrow || isTwitchExtension() ? 'noopener noreferrer' : undefined}
            >
              {isExtNarrow ? 'Sivusto ↗' : 'Pelaajasivu'}
            </a>
          )}
          <span className="gold-balance-pill" title="Kultakolikot (1.00 kolikko per voitettu bossi jaettuna pelaajien kesken)">
            🪙 {gold.toFixed(2)}
          </span>
          {!embedded && extensionMode !== 'component' && <button className="close-workshop" onClick={() => setOpen(false)} aria-label="Pienennä korttipaja">
            {extensionMode === 'overlay' ? '✕' : '−'}
          </button>}
        </div>
      </header>
      <div className="workshop-scroll">
        <section className="hero-column" aria-label="Oma hahmokortti, 3D-esikatselu ja harjoitusvastustaja">
          {!profileLoaded ? (
            <p className="inventory-empty">Ladataan korttipajaa…</p>
          ) : requiresLogin ? (
            <div className="workshop-empty-hero workshop-login-gate">
              <h3>Kirjaudu Twitchillä tai Kickillä</h3>
              <p>
                Uusille pelaajille ei luoda erillistä vieraskorttia ilman kirjautumista — näin sinulla on aina vain yksi tili ja yksi korttikokoelma.
              </p>
              <p>
                Kirjaudu samalla tilillä kuin striimin chatissa: jos olet jo kirjoittanut <code>!join</code> bossiraidissa, chatissa saamasi Starter-arkun kortti näkyy heti täällä. Muussa tapauksessa pääset avaamaan ilmaisen Starter-arkkusi kirjautumisen jälkeen!
              </p>
              <div className="workshop-login-buttons">
                <AccountMenu />
              </div>
            </div>
          ) : missingHero ? (
            <div className={`workshop-empty-hero${!starterChestClaimed && !isBrowserLocalTable() ? ' workshop-starter-chest' : ''}`}>
              {!starterChestClaimed && !isBrowserLocalTable() ? (
                <>
                  <img className="starter-chest-art" src={packArt('usvavala')} alt="Usvavala Starter-arkku" />
                  <h3>🎁 Starter-arkku odottaa!</h3>
                  <p>
                    Tervetuloa Pirstaleeseen! Jokainen uusi Twitch- tai Kick-tili saa kerran ilmaisen <strong>Starter-arkun</strong>, josta saat yhden Common-tason Usvavala-hahmokortin.
                  </p>
                  <button
                    type="button"
                    className="play-card raid-send-primary"
                    disabled={claimingStarter || !connected}
                    onClick={() => void claimStarterChest()}
                  >
                    {claimingStarter ? 'Avataan Starter-arkkua…' : '🎁 Avaa Starter-arkku'}
                  </button>
                  <p className="starter-chest-note">
                    Voit avata tämän joko tästä napista tai kirjoittamalla <code>!join</code> striimin chatissa bossiraidin aikana — saat aina saman yhden Starter-kortin.
                  </p>
                </>
              ) : (
                <>
                  <h3>Ei vielä hahmokorttia</h3>
                  <p>
                    Korttipajassa voit varustaa hahmokorttejasi ase- ja varustekorteilla, korjata kortteja ja järjestellä kokoelmaasi.
                    Saat korttipakkoja Tuntilöytö-arkusta (<code>!claim</code>) tai Kaupasta ja voit avata ne Varastossa.
                  </p>
                  {embedded && (
                    <div className="workshop-empty-actions">
                      <button type="button" className="play-card secondary-play" onClick={() => { location.hash = 'inventory' }}>Avaa Varasto</button>
                      <button type="button" className="play-card secondary-play" onClick={() => { location.hash = 'shop' }}>Avaa Kauppa</button>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : <div className="hero-showcase">
            <div className="active-card-carousel" onKeyDown={(event) => {
              if (canBrowseHero && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
                event.preventDefault()
                browseHero(event.key === 'ArrowLeft' ? -1 : 1)
              }
            }}>
              <button type="button" className="carousel-arrow" aria-label="Edellinen kortti" onClick={() => browseHero(-1)} disabled={!canBrowseHero}>‹</button>
              <HeroCard key={heroInfo.id} card={card} deltas={cardDeltas} attached={attachedCards} slotCards={slotCards} fusion={fusion} target={hero} />
              <button type="button" className="carousel-arrow" aria-label="Seuraava kortti" onClick={() => browseHero(1)} disabled={!canBrowseHero}>›</button>
            </div>
            {card.name === 'Selia' && <SeliaCardVideo />}
            {favoriteHeroes.length > 0 && <div className="favorite-cards" role="group" aria-label="Suosikkikortit">
              {favoriteHeroes.map((entry) => <button type="button" key={entry.id} aria-pressed={entry.id === heroInfo.id}
                disabled={busy || !condition || entry.id === heroInfo.id} onClick={() => void characterAction(entry.id)}>{entry.name}</button>)}
            </div>}
            {(!embedded || sidebar) && <div className="raid-send-bar">
              <button
                className="play-card raid-send-primary"
                disabled={busy || !connected || !condition || retired || inRepairShop || !round}
                onClick={() => void joinRound()}
              >
                {inRepairShop ? `Korjaamolla (${card.condition.repairingRounds} kierrosta)`
                  : retired ? 'Kortti hajonnut – korjaa kortti'
                  : queuePosition ? 'Päivitä jonossa oleva kortti'
                  : round?.phase === 'PLAY_CARD' && round.slots.some(s => s.id === ownSlotId) ? 'Päivitä kortti kierrokselle'
                  : round?.phase === 'PLAY_CARD' && round.slots.length < 12 ? 'Lähetä kortti kierrokselle'
                  : 'Liity seuraavan bossin jonoon'}
              </button>
              {queuePosition ? <div className="raid-queue-status" role="status">
                <span>Jonosijasi seuraavalle bossille: {queuePosition}/{queueLength || queuePosition}</span>
                <button type="button" className="play-card secondary-play" disabled={busy} onClick={leaveQueue}>Poistu jonosta</button>
              </div> : queueLength > 0 && <span>Seuraavan bossin jonossa {queueLength}</span>}
              <label className="auto-send-toggle">
                <input
                  type="checkbox"
                  checked={autoSend}
                  disabled={!connected || !condition || retired || inRepairShop}
                  onChange={(e) => {
                    const next = e.target.checked
                    setAutoSend(next)
                    if (next) {
                      setAutoSentCount(0)
                      autoLastKey.current = ''
                      autoRetryCount.current = 0
                    }
                  }}
                />
                <span>
                  {card.condition.infinite
                    ? `Lähetä automaattisesti (max ${AUTO_MAX_ROUNDS} kierrosta${autoSend ? ` · jäljellä ${autoRemaining}` : ''})`
                    : 'Lähetä automaattisesti'}
                </span>
              </label>
              {autoSend && round?.bossId === 'jackpot' && round.phase === 'PLAY_CARD' && !round.slots.some((s) => s.id === ownSlotId) && (
                <span>🎰 Onnenpottiin automaattilähetys ei osallistu. Liity itse, jos haluat pyöräyttää.</span>
              )}
              {round?.phase === 'PLAY_CARD' && !round.scheduled && round.slots.length > 0 && (
                <button className="play-card secondary-play" disabled={busy || !connected} onClick={startRoundNow}>
                  Aloita taistelu nyt ({round.slots.length} korttia)
                </button>
              )}
              {retired && (
                <button className="play-card secondary-play" disabled={busy || !connected} onClick={resetRetiredStarter}>
                  {heroInfo.id === 'starter' ? 'Ota uusi peruskortti (Nyx)' : 'Vaihda peruskorttiin'}
                </button>
              )}
            </div>}
            {!sidebar && <section className="avatar-creator" aria-label="Pelaajahahmo">
              <div role="group" aria-label="Hahmon näkymä" className="avatar-modes">
                <button className="avatar-creator-button" type="button" aria-pressed={creator} onClick={() => setCreator(true)}>Hahmocreator</button>
                <button className="avatar-creator-button" type="button" aria-pressed={!creator} onClick={() => setCreator(false)}>Harjoittele</button>
              </div>
              <div className={creator ? 'avatar-creator-layout' : undefined}>
                <Suspense fallback={<div className="hero-3d-box loading" role="status">3D-hahmoa ladataan.</div>}>
                  <HeroPreview3D key={creator ? 'creator' : 'practice'}
                    draft={creator ? creatorDraft : previewDraft}
                    label={draft.player || card.name} creator={creator}
                    previewing={hoveredItem && !isEquipped(hoveredItem) ? hoveredItem.label : undefined}
                  />
                </Suspense>
                {creator && <AppearanceControls draft={draft} disabled={busy} onChange={(changes) => {
                  appearanceEdit.current = { heroId: heroInfo.id, generation: generation ?? save.generation ?? 1 }
                  setSave(current => ({
                    ...current, draft: { ...current.draft, appearance: { ...current.draft.appearance, ...changes } },
                  }))
                }} />}
              </div>
            </section>}
          </div>}

          {profileLoaded && !missingHero && <details ref={repairDetailsRef} className="repair-disclosure">
            <summary aria-label="Kortin korjaus" title="Kortin korjaus">
              <span aria-hidden="true">⚒</span>
              <span>
                {inRepairShop
                  ? `Korjaamolla (${card.condition.repairingRounds}k)`
                  : needsRepair
                    ? `Korjaa kortti (${card.condition.uses}/${card.condition.maxUses})`
                    : 'Korjaa kortti'}
              </span>
            </summary>
            <div className={`repair-panel${needsRepair ? ' needs-repair' : ''}${inRepairShop ? ' in-shop' : ''}`}>
            <div className="repair-head">
              <strong>
                Kortin korjaus{fallen && !inRepairShop ? ' · Kaatunut' : ''}
              </strong>
              <span className="repair-tier" style={{ color: '#ffd966' }}>
                🪙 {gold.toFixed(2)} kultaa
              </span>
            </div>

            {inRepairShop ? (
              <p className="repair-shop-status">
                🔧 <strong>{card.name} on korjaamolla!</strong> Poissa vielä <b>{card.condition.repairingRounds}</b> kokonaista bossitaistelua (+1 kesto / taistelu).
              </p>
            ) : card.condition.infinite ? (
              <p className="repair-desc">Unique-kortti ei kulu koskaan, ja kaikkien hahmojen HP palautuu täyteen jokaisen matsin jälkeen.</p>
            ) : spentDurability > 0 ? (
              <div className="repair-gold-block">
                <label className="repair-amount-row">
                  <span>
                    Korjattava kesto: <b>+{clampedRepairAmt}</b> ({card.condition.uses} → {card.condition.uses + clampedRepairAmt}/{card.condition.maxUses})
                  </span>
                  {spentDurability > 1 && (
                    <input
                      type="range"
                      min={1}
                      max={spentDurability}
                      step={1}
                      value={clampedRepairAmt}
                      onChange={(e) => setRepairAmount(Number(e.target.value))}
                    />
                  )}
                </label>
                <div className="repair-gold-actions">
                  <button
                    type="button"
                    className="repair-btn"
                    disabled={busy || !connected || gold + 0.0001 < instantGoldCost}
                    onClick={() => repairHero('gold_instant')}
                    title="0.10 kultaa / kesto — heti pelattavissa"
                  >
                    🪙 Korjaa heti ({instantGoldCost.toFixed(2)}🪙)
                  </button>
                  <button
                    type="button"
                    className="repair-btn shop-btn"
                    disabled={busy || !connected || gold + 0.0001 < shopGoldCost}
                    onClick={() => repairHero('gold_shop')}
                    title="-50% alennus (0.05 kultaa / kesto) — kortti huilaa korjaamolla"
                  >
                    🔧 Korjaamoon -50% ({shopGoldCost.toFixed(2)}🪙 · {clampedRepairAmt}k)
                  </button>
                </div>
              </div>
            ) : (
              <p className="repair-desc">
                Kesto on täynnä! Hahmo palautuu aina täyteen HP:hen matsin jälkeen; vain kesto kuluu.
              </p>
            )}

            {!card.condition.infinite && !inRepairShop && (
              <div className="repair-sacrifice-block">
                <span className="repair-sub-label">Tai uhraa samantasoinen ({tiers[heroInfo.tier]?.label}) kortti ilmaiseksi:</span>
                {repairCandidates.length > 0 ? (
                  <div className="repair-controls">
                    <select
                      aria-label="Uhrattava samantasoinen kortti"
                      value={selectedSacrifice}
                      disabled={busy || !connected}
                      onChange={(e) => setSacrificeId(e.target.value)}
                    >
                      {repairCandidates.map((row) => {
                        const rMax = maxUsesForTier(row.hero.tier)
                        const rLabel = Number.isFinite(rMax) ? `${Math.max(0, rMax - (row.condition.spent ?? 0))}/${rMax}` : '∞'
                        return (
                          <option key={row.hero.id} value={row.hero.id}>
                            {row.hero.name} · {tiers[row.hero.tier]?.label} ({rLabel})
                          </option>
                        )
                      })}
                    </select>
                    <button
                      type="button"
                      className="repair-btn"
                      disabled={busy || !connected || !needsRepair || !selectedSacrifice}
                      onClick={() => repairHero('sacrifice')}
                    >
                      {needsRepair ? `Uhraa (${tierMaxUses}/${tierMaxUses})` : 'Kesto täynnä'}
                    </button>
                  </div>
                ) : (
                  <p className="repair-empty">Ei samantasoisia varakortteja uhrattavaksi.</p>
                )}
              </div>
            )}
            </div>
          </details>}

          {profileLoaded && !missingHero && !sidebar && <label className="player-name">
            Kortin tausta
            <select
              value={draft.background}
              disabled={busy}
              onChange={(event) => {
                const background = event.target.value
                setSave((current) => ({ ...current, draft: { ...current.draft, background } }))
              }}
            >
              {backgrounds.map((bg) => (
                <option key={bg.id} value={bg.id}>
                  {bg.label}
                </option>
              ))}
            </select>
          </label>}

        </section>

        <section className="collection-column" aria-label="Kokoelma">
          {!embedded && packControls}
          {vaultPacksTarget && createPortal(packControls, vaultPacksTarget)}
          {loot.length > 0 && <p className="loot-result">{loot.map(({ label }) => label).join(' · ')}</p>}
          <div className="workshop-collection-bar">
            <nav className="workshop-collection-tabs" aria-label="Korttikokoelman osastot">
              <button type="button" aria-pressed={collectionTab === 'heroes'} onClick={() => { setCollectionTab('heroes'); setHoveredItem(null) }}>Hahmokortit ({heroes.length})</button>
              <button type="button" aria-pressed={collectionTab === 'weapons'} onClick={() => { setCollectionTab('weapons'); setHoveredItem(null) }}>Asekortit ({availableWeapons.length})</button>
              <button type="button" aria-pressed={collectionTab === 'gear'} onClick={() => { setCollectionTab('gear'); setHoveredItem(null) }}>Varustekortit ({available.length})</button>
            </nav>
            <label className="workshop-sort">
              <span>Järjestä</span>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
                <option value="default">Oletus</option>
                <option value="rarity">Harvinaisuus</option>
                <option value="name">Nimi (A–Ö)</option>
                <option value="uses">{collectionTab === 'heroes' ? 'Kesto' : 'Määrä'}</option>
              </select>
            </label>
          </div>
          {collectionTab === 'heroes' && <>
          <div className="carousel-header">
            <h2 className="collection-title">
              Hahmokortit <span>({heroes.length} kpl)</span>
            </h2>
          </div>
          <CardRail autoScroll label="hahmokortit" className="inventory carousel-row">
            {sortedHeroes.length > 0 ? (
              sortedHeroes.map((row) => {
                const isActive = row.hero.id === heroInfo.id
                const rowDraft = isActive ? draft : { ...row.draft, hero: row.hero }
                const rowCond = isActive ? (condition ?? row.condition) : row.condition
                const rowCard = assembleCard(rowDraft, rowCond)
                const favorite = favoriteHeroes.some((entry) => entry.id === row.hero.id)
                return <div key={row.hero.id} className="hero-favorite-entry" data-current={isActive || undefined}>
                  <MiniHeroCard
                    card={rowCard}
                    active={isActive}
                    disabled={busy || !condition || isActive}
                    onSelect={() => characterAction(row.hero.id)}
                  />
                  <button type="button" className="favorite-toggle" aria-pressed={favorite} disabled={!favorite && favoriteHeroes.length >= favoriteLimit}
                    aria-label={`${favorite ? 'Poista suosikeista' : 'Lisää suosikkeihin'} · ${row.hero.name}`}
                    title={favorite ? 'Poista suosikeista' : favoriteHeroes.length >= favoriteLimit ? 'Suosikkeja voi olla enintään kuusi' : 'Lisää suosikkeihin'}
                    onClick={() => toggleFavorite(row.hero.id)}>{favorite ? '★' : '☆'}</button>
                </div>
              })
            ) : (
              <p className="inventory-empty">{requiresLogin ? 'Kirjaudu Twitchillä tai Kickillä nähdäksesi hahmokorttisi.' : profileLoaded ? 'Ei vielä omistettuja hahmokortteja.' : 'Ladataan hahmokortteja…'}</p>
            )}
          </CardRail>
          {profileLoaded && !missingHero && heroTraits(heroInfo).length > 0 && <p className="equip-guide">{heroTraits(heroInfo).join(' · ')}</p>}
          </>}
          {collectionTab === 'weapons' && <>
            <h2 className="collection-title">Asekortit <span>({availableWeapons.length} kpl)</span></h2>
            {sortedWeapons.length ? <CardRail autoScroll label="asekortit" className="inventory weapon-inventory carousel-row">
              {sortedWeapons.map((item) => <ItemCard key={item.id} item={item} draft={draft}
                count={copies[item.id] ?? 0} fresh={loot.includes(item)} equipped={isEquipped(item)}
                busy={busy || !!retired || !condition} onEquip={equip} onHover={setHoveredItem} />)}
            </CardRail> : <p className="inventory-empty">Ei vapaita asekortteja.</p>}
          </>}
          {collectionTab === 'gear' && <>
            <h2 className="collection-title">Varustekortit <span>{equippedGearCount}/{maxGearSlots} ({tiers[heroInfo.tier]?.label})</span></h2>
            {sortedAvailable.length ? <CardRail autoScroll label="varustekortit" className="inventory carousel-row">
              {sortedAvailable.map((item) => <ItemCard key={item.id} item={item} draft={draft}
                count={copies[item.id] ?? 0} fresh={loot.includes(item)} equipped={isEquipped(item)}
                busy={busy || !!retired || !condition} onEquip={equip} onHover={setHoveredItem} />)}
            </CardRail> : <p className="inventory-empty">Ei vapaita varustekortteja.</p>}
          </>}
        </section>
      </div>
      <p className="play-status" role="status">
        {!connected
          ? 'Odotetaan yhteyttä 3D-pöytään. Käynnistä palvelin uudelleen päivityksen jälkeen.'
          : status || (embedded
            ? 'Muokkaa hahmokorttia, lisää ase- ja varustekortteja, korjaa ja järjestele korttejasi.'
            : 'Rakenna hahmokortti ja lähetä se kierrokselle tai kokeile harjoitusvartijaan.')}
      </p>
      {flight && (
        <div className="collectible flying-item" data-grade={rarity(flight.item.id)} style={flight.style} aria-hidden="true">
          <EquipmentCardFace item={flight.item} />
        </div>
      )}
      {packModal && createPortal(
        <PackOpeningModal
          packId={packModal.id}
          name={packModal.name}
          remainingCount={packModal.id === equipmentPack.id ? (packs ?? 0) : (packInventory[packModal.id] ?? 0)}
          onClose={() => setPackModal(null)}
          onCut={() => boosterPacks.some(({ id }) => id === packModal.id) ? openPack(packModal.id) : openHeroPack(packModal.id)}
          onCollect={(reward) => {
            setPackModal(null)
            window.dispatchEvent(new Event('pirstale:inventory'))
            setStatus(`${reward.items.length + reward.heroes.length} korttia lisätty korttivarastoon!`)
          }}
        />, document.body
      )}
    </section>
  )
}
