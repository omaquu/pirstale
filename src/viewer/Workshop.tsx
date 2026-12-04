import { heroPacks } from '../cards/heroPacks.mjs'
import { heroTraits, starterHero, tiers } from '../cards/heroes.mjs'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { assembleCard, elements, type PracticeTable, type RaidRound } from '../cards/card'
import {
  allConsumables,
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
import { subscribeTable, workshopFetch } from '../cards/practice'
import type { CardStatDeltas } from '../cards/face'
import { HeroCard, MiniHeroCard, type AttachedCardItem } from './HeroCard'
import { PackOpeningModal, type PackModalData } from './PackOpeningModal'
import { stockBackground } from '../cards/stock'
import { favoriteLimit, loadCollection, persist } from './playerProfile'
import { EquipmentCardFace } from './EquipmentCardFace'
import { equipmentPack } from '../player/trading.mjs'
import { isTwitchExtension, subscribeTwitchAuth } from '../cards/twitch'
import './workshop.css'

const HeroPreview3D = lazy(() => import('./HeroPreview3D'))

const labels: Record<Slot | 'weapon', string> = { tail: 'Häntä', wings: 'Siivet', clothing: 'Asu', ears: 'Korvat', glasses: 'Lasit', weapon: 'Asekortti' }
type Item = (typeof collection)[number] | (typeof weaponCards)[number]

type StatDelta = { key: string; label: string; value: number; diff: number; suffix?: string }

function draftWithItem(draft: Draft, item: Item): Draft {
  if (item.slot === 'weapon') return { ...draft, weapon: item.id }
  if (!canEquipSlot(item.slot, draft.hero?.tier)) return draft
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
  const grade = rarity(item.id)
  const [hovered, setHovered] = useState(false)
  const motion = useRef({ x: 0, y: 0, frame: 0 })
  const btnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => () => cancelAnimationFrame(motion.current.frame), [])

  const delta = useMemo(() => (hovered ? statDeltas(draft, item) : null), [hovered, draft, item])
  const changed = delta?.list.filter((d) => d.diff !== 0) ?? []

  function paintTilt(dx: number, dy: number) {
    motion.current.x = dx
    motion.current.y = dy
    const el = btnRef.current
    if (!el) return
    el.style.setProperty('--tilt-x', `${-dy * 15}deg`)
    el.style.setProperty('--tilt-y', `${dx * 20}deg`)
    el.style.setProperty('--pan-x', `${dx * 10}px`)
    el.style.setProperty('--pan-y', `${dy * 8}px`)
    const tierId = itemTier(item.id).tier
    if (grade !== 'regular' || tierId === 'epic') {
      el.style.setProperty('--stock', stockBackground(grade, dx * 2, tierId))
    }
  }

  function handleMove(event: PointerEvent<HTMLButtonElement>) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    cancelAnimationFrame(motion.current.frame)
    const rect = event.currentTarget.getBoundingClientRect()
    const dx = (event.clientX - rect.left) / rect.width - 0.5
    const dy = (event.clientY - rect.top) / rect.height - 0.5
    paintTilt(dx, dy)
  }

  function handleLeave() {
    setHovered(false)
    onHover(null)
    const m = motion.current
    cancelAnimationFrame(m.frame)
    const { x, y } = m
    const start = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const tierId = itemTier(item.id).tier
    function step(now: number) {
      const t = reduced ? 1 : Math.min(1, (now - start) / 480)
      const w = (1 - t) ** 3
      paintTilt(x * w, y * w)
      if (t < 1) m.frame = requestAnimationFrame(step)
      else if (btnRef.current) btnRef.current.style.setProperty('--stock', stockBackground(grade, 0, tierId))
    }
    m.frame = requestAnimationFrame(step)
  }

  const tier = itemTier(item.id)
  const locked = !canEquipSlot(item.slot, draft.hero?.tier)
  return (
    <div className="item-card-wrap">
      <button
        ref={btnRef}
        className={`collectible item-card${fresh ? ' fresh-card' : ''}`}
        data-grade={grade}
        data-tier={tier.tier}
        style={{ '--element': tier.color, '--stock': stockBackground(grade, 0, tier.tier) } as CSSProperties}
        aria-pressed={equipped}
        onPointerEnter={() => {
          setHovered(true)
          onHover(item)
        }}
        onPointerMove={handleMove}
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
        <EquipmentCardFace item={item} />
        <span className="item-state">
          {equipped ? 'Korttipinossa' : locked ? `Vaatii ${tiers[slotRequirements[item.slot]].label}` : item.slot === 'weapon' ? 'Kiinnitä ase' : 'Kiinnitä'}
          <span>{count} kpl</span>
        </span>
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

export default function Workshop({ embedded = false, onSave }: { embedded?: boolean; onSave?: (save: ReturnType<typeof loadCollection>) => void } = {}) {
  const [save, setSave] = useState(loadCollection)
  const { draft, copies, profile, pendingPack } = save
  const [twitchReady, setTwitchReady] = useState(!isTwitchExtension())
  useEffect(() => subscribeTwitchAuth(() => setTwitchReady(true)), [])
  const [open, setOpen] = useState(true)
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState('')
  const [opening, setOpening] = useState(false)
  const [packModal, setPackModal] = useState<{ id: string; name: string } | null>(null)
  const [loot, setLoot] = useState<Item[]>([])
  const [fusion, setFusion] = useState(0)
  const [flight, setFlight] = useState<{ item: Item; style: CSSProperties } | null>(null)
  const [hoveredItem, setHoveredItem] = useState<Item | null>(null)
  const [autoSend, setAutoSend] = useState(false)
  const [autoSentCount, setAutoSentCount] = useState(0)
  const autoLastRoundId = useRef('')
  const [heroes, setHeroes] = useState<NonNullable<PracticeTable['heroes']>>([])
  const [heroPage, setHeroPage] = useState(0)
  const [weaponPage, setWeaponPage] = useState(0)
  const [gearPage, setGearPage] = useState(0)
  const [sacrificeId, setSacrificeId] = useState('')
  const [repairAmount, setRepairAmount] = useState(1)
  const [gold, setGold] = useState(0)
  const [characterPacks, setCharacterPacks] = useState(0)
  const [packInventory, setPackInventory] = useState<Record<string, number>>({})
  const [selectedPackId, setSelectedPackId] = useState(save.pendingHeroPack ?? equipmentPack.id)
  const [ownSlotId, setOwnSlotId] = useState<string | null>(null)

  function updatePacks(state: PracticeTable) {
    if (state.characterPacks !== undefined) setCharacterPacks(state.characterPacks)
    if (state.heroPackInventory) setPackInventory(state.heroPackInventory)
    if (state.ownSlotId !== undefined) setOwnSlotId(state.ownSlotId)
  }
  const heroInfo = draft.hero ?? starterHero
  const [packs, setPacks] = useState<number>()
  const [round, setRound] = useState<RaidRound>()
  const [connected, setConnected] = useState(false)
  const hero = useRef<HTMLDivElement>(null)
  const timers = useRef(new Set<number>())
  const [condition, setCondition] = useState<typeof freshCondition>()
  const card = useMemo(() => assembleCard(draft, condition), [draft, condition])
  const previewDraft = useMemo(() => (hoveredItem ? draftWithItem(draft, hoveredItem) : draft), [draft, hoveredItem])
  const statDiff = useMemo(() => statDeltas(draft, hoveredItem), [draft, hoveredItem])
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
  const retired = Boolean(!card.condition.infinite && card.condition.uses === 0)
  const fallen = card.condition.hp === 0
  const autoCap = card.condition.infinite ? AUTO_MAX_ROUNDS : Math.min(AUTO_MAX_ROUNDS, card.condition.uses)
  const autoRemaining = Math.max(0, autoCap - autoSentCount)
  // True consumable inventory: equipped/used cards disappear completely from inventory until new copies are pulled!
  const available = collection.filter((item) => (copies[item.id] ?? 0) > 0)
  const availableWeapons = weaponCards.filter((item) => (copies[item.id] ?? 0) > 0)
  const maxGearSlots = maxGearSlotsForTier(heroInfo.tier)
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

  useEffect(() => { persist(save); onSave?.(save) }, [save, onSave])

  useEffect(() => {
    const pending = timers.current
    let prevPhase = ''
    const unsubscribe = subscribeTable((table) => {
      setRound(table.round)
      if (table.round?.phase === 'REWARD' && prevPhase !== 'REWARD') {
        void syncProfile().catch(() => {})
      }
      prevPhase = table.round?.phase ?? ''
    }, setConnected)
    return () => {
      unsubscribe()
      pending.forEach(clearTimeout)
      pending.clear()
    }
  }, [profile])

  useEffect(() => {
    if (!connected || !twitchReady) return
    const controller = new AbortController()
    workshopFetch(`?profile=${profile}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((state: PracticeTable) => {
        if (!controller.signal.aborted && state.ownCondition) {
          setPacks(state.packs)
          if (state.gold !== undefined) setGold(state.gold)
          if (state.heroes) setHeroes(state.heroes)
          updatePacks(state)
          if (
            state.active &&
            (state.active !== (draft.hero?.id ?? 'starter') || state.ownCondition.generation !== (save.generation ?? 1)) &&
            state.ownDraft
          ) {
            setSave((current) => ({ ...current, draft: state.ownDraft!, generation: state.ownCondition!.generation }))
            setCondition(state.ownCondition)
          } else restoreCondition(state.ownCondition)
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [connected, profile, twitchReady])

  useEffect(() => {
    const payload = readDraft(draft)
    if (!connected || !payload || !condition) return
    const controller = new AbortController()
    const delay = window.setTimeout(() => {
      workshopFetch('', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, profile, generation: condition.generation }),
        signal: controller.signal,
      }).catch(() => {})
    }, 140)
    return () => {
      clearTimeout(delay)
      controller.abort()
    }
  }, [connected, draft, profile, condition])

  function restoreCondition(next: typeof freshCondition) {
    setCondition(next)
    setSave((current) =>
      (current.generation ?? 1) === next.generation
        ? current
        : {
            ...current,
            generation: next.generation,
            draft: { ...starterDraft, player: current.draft.player, background: current.draft.background },
          },
    )
  }

  async function syncProfile() {
    const response = await workshopFetch('?profile=' + profile, { cache: 'no-store' })
    const state: PracticeTable = await response.json()
    if (state.ownCondition) restoreCondition(state.ownCondition)
    if (state.heroes) setHeroes(state.heroes)
    updatePacks(state)
    if (state.gold !== undefined) setGold(state.gold)
    setPacks(state.packs)
  }

  useEffect(() => {
    if (!connected || !open || !twitchReady) return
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
  }, [connected, open, profile, twitchReady])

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
    if (busy || !condition || !connected) return null
    const action = save.pendingHero ?? crypto.randomUUID()
    const pending = { ...save, pendingHero: action, pendingHeroPack: packId }
    persist(pending)
    setSave(pending)
    setOpening(true)
    try {
      const state = await send({ ...draft, profile, action, active: heroInfo.id, packId, generation: condition.generation }, '?character=1')
      if (!state.characterLoot || !state.heroes) throw new Error('Missing character')
      setHeroes(state.heroes)
      updatePacks(state)
      setSave((current) => {
        const next = { ...current, pendingHero: undefined, pendingHeroPack: undefined }
        persist(next)
        return next
      })
      return { kind: 'hero', hero: state.characterLoot }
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

  function equip(event: MouseEvent<HTMLButtonElement>, item: Item) {
    if (!hero.current || busy || isEquipped(item) || !(copies[item.id] > 0) || !canEquipSlot(item.slot, draft.hero?.tier)) return
    const start = event.currentTarget.getBoundingClientRect()
    const end = hero.current.getBoundingClientRect()
    setLoot([])
    setHoveredItem(null)
    setFlight({
      item,
      style: {
        '--x': `${start.left + start.width / 2}px`,
        '--y': `${start.top + start.height / 2}px`,
        '--dx': `${end.left + end.width / 2 - start.left - start.width / 2}px`,
        '--dy': `${end.top + end.height / 2 - start.top - start.height / 2}px`,
        '--element': itemTier(item.id).color,
        '--stock': stockBackground(rarity(item.id)),
      } as CSSProperties,
    })
    afterAnimation(() => {
      hero.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      setSave((current) => {
        if (!canEquipSlot(item.slot, current.draft.hero?.tier)) return current
        const nextCopies = { ...current.copies, [item.id]: Math.max(0, (current.copies[item.id] ?? 0) - 1) }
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

  async function openPack(): Promise<PackModalData | null> {
    if (busy || !connected || (!packs && !pendingPack)) return null
    setOpening(true)
    const action = pendingPack || crypto.randomUUID()
    const pending = { ...save, pendingPack: action }
    persist(pending)
    setSave(pending)
    try {
      const state = await send({ ...draft, profile, action }, '?open=1')
      if (!state.loot) throw new Error('Missing loot')
      const drawn = state.loot
        .map((id) => allConsumables.find((c) => c.id === id))
        .filter((x): x is Item => Boolean(x))
      setSave((current) => {
        const nextCopies = { ...current.copies }
        for (const { id } of drawn) nextCopies[id] = (nextCopies[id] ?? 0) + 1
        const updated = { ...current, pendingPack: undefined, copies: nextCopies }
        persist(updated)
        return updated
      })
      setPacks(state.packs)
      setLoot(drawn)
      return { kind: 'equipment', items: drawn }
    } catch (error) {
      if (error instanceof Error && error.message === 'No packs') {
        setSave((current) => ({ ...current, pendingPack: undefined }))
        setPacks(0)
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

  async function joinRound() {
    const payload = readDraft(draft)
    if (!payload || busy || !connected || !condition || retired) return
    setSending(true)
    setStatus('')
    try {
      const next = await send({ ...payload, profile, generation: condition.generation }, '?join=1')
      if (next.round) setRound(next.round)
      updatePacks(next)
      setStatus(`Kortti ${card.name} lähetetty yhteiselle kierrokselle (${next.round?.slots.length ?? 1} korttia pöydällä).`)
    } catch {
      await syncProfile().catch(() => {})
      setStatus('Kierrokselle liittyminen ei onnistunut juuri nyt.')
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

  // Auto-send card to every new raid round for the card's remaining durability (max 30 rounds for Unique!)
  useEffect(() => {
    if (!autoSend || !connected || !condition || busy) return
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
    if (!round || (round.phase !== 'IDLE' && round.phase !== 'PLAY_CARD')) return
    const alreadyIn = round.slots.some((s) => s.id === ownSlotId)
    if (alreadyIn) return
    if (round.phase === 'PLAY_CARD' && autoLastRoundId.current === round.id) return
    autoLastRoundId.current = round.id
    void joinRound().then(() => {
      setAutoSentCount((c) => c + 1)
    })
  }, [autoSend, connected, condition, busy, retired, round, ownSlotId, autoSentCount, card.condition.infinite, card.name])

  const CARDS_PER_PAGE = 3
  const heroTotalPages = Math.max(1, Math.ceil(heroes.length / CARDS_PER_PAGE))
  const safeHeroPage = Math.min(heroPage, heroTotalPages - 1)
  const visibleHeroes = heroes.slice(safeHeroPage * CARDS_PER_PAGE, (safeHeroPage + 1) * CARDS_PER_PAGE)
  const favoriteHeroes = (save.favorites ?? []).flatMap((id) => {
    const hero = heroes.find((row) => row.hero.id === id)?.hero
    return hero ? [hero] : []
  })
  const quickHeroes = [...favoriteHeroes, ...heroes.map((row) => row.hero).filter((entry) => !favoriteHeroes.some((favorite) => favorite.id === entry.id))]
  const canBrowseHero = !busy && !!condition && quickHeroes.some((entry) => entry.id !== heroInfo.id)
  function browseHero(direction: number) {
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
      return { ...current, favorites }
    })
  }

  const packChoices = [
    { ...equipmentPack, count: packs ?? 0, canOpen: Boolean(packs || pendingPack) },
    ...heroPacks.map((pack) => {
      const count = packInventory[pack.id] ?? 0
      return { ...pack, count, canOpen: !!condition && (save.pendingHero
        ? pack.id === (save.pendingHeroPack ?? heroPacks[0].id)
        : count > 0 || (pack.active && characterPacks > 0)) }
    }),
  ]
  const packIndex = Math.max(0, packChoices.findIndex((pack) => pack.id === selectedPackId))
  const selectedPack = packChoices[packIndex]
  function browsePack(direction: number) {
    setSelectedPackId(packChoices[(packIndex + direction + packChoices.length) % packChoices.length].id)
  }

  const weaponTotalPages = Math.max(1, Math.ceil(availableWeapons.length / CARDS_PER_PAGE))
  const safeWeaponPage = Math.min(weaponPage, weaponTotalPages - 1)
  const visibleWeapons = availableWeapons.slice(safeWeaponPage * CARDS_PER_PAGE, (safeWeaponPage + 1) * CARDS_PER_PAGE)

  const gearTotalPages = Math.max(1, Math.ceil(available.length / CARDS_PER_PAGE))
  const safeGearPage = Math.min(gearPage, gearTotalPages - 1)
  const visibleGear = available.slice(safeGearPage * CARDS_PER_PAGE, (safeGearPage + 1) * CARDS_PER_PAGE)

  if (!open) return <button className="open-workshop" onClick={() => setOpen(true)}>Avaa korttipaja</button>
  return (
    <section className="workshop" data-embedded={embedded || undefined} aria-label="Korttipaja">
      <header className="workshop-header">
        {embedded ? <h2>Korttipaja</h2> : <h1>Pirstale · Korttipaja</h1>}
        <div className="workshop-header-right">
          {!embedded && <a className="workshop-play-link" href={isTwitchExtension() ? location.pathname : `${import.meta.env.BASE_URL}play`}>Pelaajasivu</a>}
          <span className="gold-balance-pill" title="Kultakolikot (1.00 kolikko per voitettu bossi jaettuna pelaajien kesken)">
            🪙 {gold.toFixed(2)} kultaa
          </span>
          {!embedded && <button className="close-workshop" onClick={() => setOpen(false)} aria-label="Pienennä korttipaja">
            −
          </button>}
        </div>
      </header>
      <div className="workshop-scroll">
        <section className="hero-column" aria-label="Oma hahmokortti, 3D-esikatselu ja harjoitusvastustaja">
          <div className="hero-showcase">
            <div className="active-card-carousel">
              <button type="button" className="carousel-arrow" aria-label="Edellinen kortti" onClick={() => browseHero(-1)} disabled={!canBrowseHero}>‹</button>
              <HeroCard card={card} deltas={cardDeltas} attached={attachedCards} slotCards={slotCards} fusion={fusion} target={hero} />
              <button type="button" className="carousel-arrow" aria-label="Seuraava kortti" onClick={() => browseHero(1)} disabled={!canBrowseHero}>›</button>
            </div>
            {favoriteHeroes.length > 0 && <div className="favorite-cards" role="group" aria-label="Suosikkikortit">
              {favoriteHeroes.map((entry) => <button type="button" key={entry.id} aria-pressed={entry.id === heroInfo.id}
                disabled={busy || !condition || entry.id === heroInfo.id} onClick={() => void characterAction(entry.id)}>{entry.name}</button>)}
            </div>}
            <div className="raid-send-bar">
              <button
                className="play-card raid-send-primary"
                disabled={busy || !connected || !condition || retired || inRepairShop || round?.phase === 'REVEAL_AND_BATTLE' || round?.phase === 'REWARD'}
                onClick={joinRound}
              >
                {round?.phase === 'REVEAL_AND_BATTLE'
                  ? 'Taistelu käynnissä…'
                  : inRepairShop
                    ? `🔧 Korjaamolla (${card.condition.repairingRounds} kierrosta)`
                    : retired
                      ? 'Kortti hajonnut — korjaa kortti'
                      : round?.slots.some((s) => s.id === ownSlotId)
                        ? 'Päivitä kortti kierrokselle'
                        : 'Lähetä kortti kierrokselle'}
              </button>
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
                      autoLastRoundId.current = ''
                    }
                  }}
                />
                <span>
                  {card.condition.infinite
                    ? `Lähetä automaattisesti (max ${AUTO_MAX_ROUNDS} kierrosta${autoSend ? ` · jäljellä ${autoRemaining}` : ''})`
                    : 'Lähetä automaattisesti'}
                </span>
              </label>
              {round?.phase === 'PLAY_CARD' && round.slots.length > 0 && (
                <button className="play-card secondary-play" disabled={busy || !connected} onClick={startRoundNow}>
                  Aloita taistelu nyt ({round.slots.length} korttia)
                </button>
              )}
              {retired && (
                <button className="play-card secondary-play" disabled={busy || !connected} onClick={resetRetiredStarter}>
                  {heroInfo.id === 'starter' ? 'Ota uusi peruskortti (Nyx)' : 'Vaihda peruskorttiin'}
                </button>
              )}
            </div>
            {!embedded && <Suspense fallback={<div className="hero-3d-box loading">3D-hahmoa ladataan…</div>}>
              <HeroPreview3D
                draft={previewDraft}
                label={draft.player || card.name}
                previewing={hoveredItem && !isEquipped(hoveredItem) ? hoveredItem.label : undefined}
              />
            </Suspense>}
          </div>

          <label className="player-name">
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
          </label>
          <label className="player-name">
            Twitch / Kick -käyttäjänimi
            <input
              maxLength={25}
              value={draft.player}
              placeholder="OmaTwitchNimi"
              autoComplete="off"
              disabled={sending}
              onChange={(event) => setSave((current) => ({ ...current, draft: { ...current.draft, player: event.target.value } }))}
            />
          </label>
        </section>

        <section className="collection-column" aria-label="Kokoelma">
          <section className="workshop-packs" aria-labelledby="workshop-packs-title">
            <h2 id="workshop-packs-title">Korttipakat</h2>
            <div className="pack-carousel">
              <button type="button" className="carousel-arrow" aria-label="Edellinen pakka" onClick={() => browsePack(-1)}>‹</button>
              <button type="button" className="pack-carousel-cover" aria-label={`Avaa ${selectedPack.name}`}
                disabled={busy || !connected || !selectedPack.canOpen} onClick={() => setPackModal({ id: selectedPack.id, name: selectedPack.name })}>
                <img src={`${import.meta.env.BASE_URL}cards/market/${selectedPack.id}.webp`} alt="" />
              </button>
              <button type="button" className="carousel-arrow" aria-label="Seuraava pakka" onClick={() => browsePack(1)}>›</button>
            </div>
            <p aria-live="polite"><strong>{selectedPack.name}</strong> · {selectedPack.count} kpl
              {selectedPack.id !== equipmentPack.id && characterPacks > 0 && ` · ${characterPacks} vapaavalintaista`}
            </p>
          </section>
          {loot.length > 0 && <p className="loot-result">{loot.map(({ label }) => label).join(' · ')}</p>}
          <div className="carousel-header">
            <h2 className="collection-title">
              Hahmokortit <span>({heroes.length} kpl)</span>
            </h2>
            {heroTotalPages > 1 && (
              <div className="carousel-nav">
                <button
                  type="button"
                  className="carousel-arrow"
                  aria-label="Edelliset hahmokortit"
                  disabled={safeHeroPage === 0}
                  onClick={() => setHeroPage((p) => Math.max(0, p - 1))}
                >
                  ‹
                </button>
                <span className="carousel-page">
                  {safeHeroPage + 1}/{heroTotalPages}
                </span>
                <button
                  type="button"
                  className="carousel-arrow"
                  aria-label="Seuraavat hahmokortit"
                  disabled={safeHeroPage >= heroTotalPages - 1}
                  onClick={() => setHeroPage((p) => Math.min(heroTotalPages - 1, p + 1))}
                >
                  ›
                </button>
              </div>
            )}
          </div>
          <div className="inventory carousel-row">
            {visibleHeroes.length > 0 ? (
              visibleHeroes.map((row) => {
                const isActive = row.hero.id === heroInfo.id
                const rowDraft = isActive ? draft : { ...row.draft, hero: row.hero }
                const rowCond = isActive ? (condition ?? row.condition) : row.condition
                const rowCard = assembleCard(rowDraft, rowCond)
                const favorite = favoriteHeroes.some((entry) => entry.id === row.hero.id)
                return <div key={row.hero.id} className="hero-favorite-entry">
                  <MiniHeroCard
                    card={rowCard}
                    active={isActive}
                    disabled={busy || !condition || isActive}
                    onSelect={() => characterAction(row.hero.id)}
                  />
                  <button type="button" className="favorite-toggle" aria-pressed={favorite} disabled={!favorite && favoriteHeroes.length >= favoriteLimit}
                    aria-label={`${favorite ? 'Poista suosikeista' : 'Lisää suosikkeihin'} · ${row.hero.name}`}
                    title={favorite ? 'Poista suosikeista' : favoriteHeroes.length >= favoriteLimit ? 'Suosikkeja voi olla enintään viisi' : 'Lisää suosikkeihin'}
                    onClick={() => toggleFavorite(row.hero.id)}>{favorite ? '★' : '☆'}</button>
                </div>
              })
            ) : (
              <p className="inventory-empty">Ladataan hahmokortteja…</p>
            )}
          </div>
          {heroTraits(heroInfo).length > 0 && <p className="equip-guide">{heroTraits(heroInfo).join(' · ')}</p>}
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
          <div className="carousel-header">
            <h2 className="collection-title">
              Asekortit <span>({availableWeapons.length} kpl)</span>
            </h2>
            {weaponTotalPages > 1 && (
              <div className="carousel-nav">
                <button
                  type="button"
                  className="carousel-arrow"
                  aria-label="Edelliset asekortit"
                  disabled={safeWeaponPage === 0}
                  onClick={() => setWeaponPage((p) => Math.max(0, p - 1))}
                >
                  ‹
                </button>
                <span className="carousel-page">
                  {safeWeaponPage + 1}/{weaponTotalPages}
                </span>
                <button
                  type="button"
                  className="carousel-arrow"
                  aria-label="Seuraavat asekortit"
                  disabled={safeWeaponPage >= weaponTotalPages - 1}
                  onClick={() => setWeaponPage((p) => Math.min(weaponTotalPages - 1, p + 1))}
                >
                  ›
                </button>
              </div>
            )}
          </div>
          <p className="equip-guide">
            Asekortti siirtyy pääkortin taakse korttipinoon ja määrää hahmon roolin.
          </p>
          <div className="inventory weapon-inventory carousel-row">
            {visibleWeapons.length > 0 ? (
              visibleWeapons.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  draft={draft}
                  count={copies[item.id] ?? 0}
                  fresh={loot.includes(item)}
                  equipped={isEquipped(item)}
                  busy={busy || !!retired || !condition}
                  onEquip={equip}
                  onHover={setHoveredItem}
                />
              ))
            ) : (
              <p className="inventory-empty">Ei vapaita asekortteja varastossa — avaa varustepakka saadaksesi lisää.</p>
            )}
          </div>
          <div className="carousel-header">
            <h2 className="collection-title">
              Varustekortit{' '}
              <span>
                {equippedGearCount}/{maxGearSlots} ({tiers[heroInfo.tier]?.label})
              </span>
            </h2>
            {gearTotalPages > 1 && (
              <div className="carousel-nav">
                <button
                  type="button"
                  className="carousel-arrow"
                  aria-label="Edelliset varustekortit"
                  disabled={safeGearPage === 0}
                  onClick={() => setGearPage((p) => Math.max(0, p - 1))}
                >
                  ‹
                </button>
                <span className="carousel-page">
                  {safeGearPage + 1}/{gearTotalPages}
                </span>
                <button
                  type="button"
                  className="carousel-arrow"
                  aria-label="Seuraavat varustekortit"
                  disabled={safeGearPage >= gearTotalPages - 1}
                  onClick={() => setGearPage((p) => Math.min(gearTotalPages - 1, p + 1))}
                >
                  ›
                </button>
              </div>
            )}
          </div>
          <p className="equip-guide">
            Vie hiiri pääkortin oikean yläkulman neliöihin nähdäksesi kiinnitetyn yksittäisen kortin.
          </p>
          <div className="inventory carousel-row">
            {visibleGear.length > 0 ? (
              visibleGear.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  draft={draft}
                  equipped={isEquipped(item)}
                  count={copies[item.id] ?? 0}
                  fresh={loot.includes(item)}
                  busy={busy || !!retired || !condition}
                  onEquip={equip}
                  onHover={setHoveredItem}
                />
              ))
            ) : (
              <p className="inventory-empty">Ei vapaita varustekortteja varastossa — avaa varustepakka saadaksesi lisää.</p>
            )}
          </div>
        </section>
      </div>
      <p className="play-status" role="status">
        {!connected
          ? 'Odotetaan yhteyttä 3D-pöytään. Käynnistä palvelin uudelleen päivityksen jälkeen.'
          : status || 'Rakenna hahmokortti ja lähetä se kierrokselle tai kokeile harjoitusvartijaan.'}
      </p>
      {flight && (
        <div className="collectible flying-item" data-grade={rarity(flight.item.id)} style={flight.style} aria-hidden="true">
          <EquipmentCardFace item={flight.item} />
        </div>
      )}
      {packModal && (
        <PackOpeningModal
          packId={packModal.id}
          name={packModal.name}
          onClose={() => setPackModal(null)}
          onCut={() => packModal.id === equipmentPack.id ? openPack() : openHeroPack(packModal.id)}
          onCollect={(reward) => {
            setPackModal(null)
            setStatus(
              reward.kind === 'hero'
                ? `${reward.hero.name} lisätty hahmokorttivarastoon!`
                : `${reward.items.length} korttia lisätty korttivarastoon!`,
            )
          }}
        />
      )}
    </section>
  )
}
