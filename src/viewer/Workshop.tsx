import { heroTraits, starterHero, tiers } from '../cards/heroes.mjs'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { artPath, assembleCard, elements, type PracticeTable, type RaidRound } from '../cards/card'
import {
  allConsumables,
  AUTO_MAX_ROUNDS,
  backgrounds,
  cardStats,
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
  starterCollection,
  starterDraft,
  starterWeapons,
  weaponCards,
  type Draft,
  type Slot,
} from '../cards/equipment.mjs'
import { subscribeTable, workshopFetch } from '../cards/practice'
import type { CardStatDeltas } from '../cards/face'
import { HeroCard, MiniHeroCard, type AttachedCardItem } from './HeroCard'
import { PackOpeningModal, type PackModalData } from './PackOpeningModal'
import { stockBackground } from '../cards/stock'
import './workshop.css'

const HeroPreview3D = lazy(() => import('./HeroPreview3D'))

const storageKey = 'card-raid.workshop.v3'
const labels: Record<Slot | 'weapon', string> = { tail: 'Häntä', wings: 'Siivet', clothing: 'Asu', ears: 'Korvat', glasses: 'Lasit', weapon: 'Asekortti' }
type Item = (typeof collection)[number] | (typeof weaponCards)[number]
type Save = { draft: Draft; copies: Record<string, number>; profile: string; pendingHero?: string; pendingPack?: string; generation?: number }

type StatDelta = { key: string; label: string; value: number; diff: number; suffix?: string }

function draftWithItem(draft: Draft, item: Item): Draft {
  if (item.slot === 'weapon') return { ...draft, weapon: item.id }
  const nextParts = { ...draft.parts }
  const maxGear = maxGearSlotsForTier(draft.hero?.tier ?? 0)
  if (!nextParts[item.slot]) {
    const activeSlots = slots.filter((s) => Boolean(nextParts[s]))
    if (activeSlots.length >= maxGear && activeSlots[0]) {
      nextParts[activeSlots[0]] = null
    }
  }
  nextParts[item.slot] = item.id
  return { ...draft, parts: nextParts }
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

function persist(save: Save) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(save))
  } catch {
    /* Continue with the current session. */
  }
}

function loadCollection(): Save {
  const defaultCopies = Object.fromEntries([...starterCollection, ...starterWeapons].map((id) => [id, 1]))
  const starting: Save = {
    draft: starterDraft,
    profile: crypto.randomUUID(),
    copies: defaultCopies,
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    const previous = JSON.parse(localStorage.getItem('card-raid.workshop.v2') ?? 'null')
    const draft =
      readDraft(saved?.draft ?? previous?.draft ?? JSON.parse(localStorage.getItem('card-raid.workshop.v1') ?? 'null')) ?? starterDraft
    const equipped = Object.values(draft.parts)
    if (saved?.copies && typeof saved.profile === 'string') {
      // Seamlessly seed consumable weapon copies for migrated saves that predate consumable weapons
      const mergedCopies = { ...saved.copies }
      for (const wid of starterWeapons) {
        if (mergedCopies[wid] === undefined) mergedCopies[wid] = draft.weapon === wid ? 0 : 1
      }
      return { ...saved, draft, copies: mergedCopies }
    }
    const owned = Array.isArray(previous?.owned) ? previous.owned : starterCollection
    const gearCopies = Object.fromEntries(collection.filter(({ id }) => owned.includes(id) && !equipped.includes(id)).map(({ id }) => [id, 1]))
    const weaponCopies = Object.fromEntries(starterWeapons.filter((id) => draft.weapon !== id).map((id) => [id, 1]))
    return {
      ...starting,
      draft: { ...draft, player: draft.player.toLowerCase() === 'yksirotta' ? '' : draft.player },
      copies: { ...gearCopies, ...weaponCopies },
    }
  } catch {
    return starting
  }
}

function ItemArt({ item }: { item: Item }) {
  return <img src={`${artPath}/collectibles/${item.image}.png`} alt="" draggable={false} />
}

function ItemFace({ item }: { item: Item }) {
  const grade = rarity(item.id)
  return (
    <>
      <span className="card-type">
        {labels[item.slot]} <span>{elements[item.element].label}</span>
      </span>
      <strong className="item-name">{item.label}</strong>
      <span className="item-art">
        <ItemArt item={item} />
      </span>
      <span className="item-stats">
        <span>Hyökk. +{item.attack}</span>
        <span>Suoja +{item.shield}</span>
      </span>
      {item.slot === 'weapon' ? (
        <span className="item-role">
          {item.role}
          {item.heal > 0
            ? ` · Par. +${item.heal}`
            : item.vitality > 0
              ? ` · HP +${item.vitality}`
              : item.critical > 0
                ? ` · Kritti +${item.critical}%`
                : ''}
        </span>
      ) : (
        grade !== 'regular' && <span className="item-role">{grade === 'unique' ? 'Uniikki' : 'Legendaarinen'}</span>
      )}
      {'lore' in item && item.lore && <span className="item-lore">{item.lore}</span>}
    </>
  )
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
        disabled={busy || equipped || count <= 0}
        onClick={(event) => onEquip(event, item)}
      >
        <ItemFace item={item} />
        <span className="item-state">
          {equipped ? 'Korttipinossa' : item.slot === 'weapon' ? 'Kiinnitä ase' : 'Kiinnitä'}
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

export default function Workshop() {
  const [save, setSave] = useState(loadCollection)
  const { draft, copies, profile, pendingPack } = save
  const [open, setOpen] = useState(true)
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState('')
  const [opening, setOpening] = useState(false)
  const [packModal, setPackModal] = useState<PackModalData | null>(null)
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
    const gearCards: AttachedCardItem[] = []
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
      if (!id) continue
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
      gearCards.push(entry)
      out.push(entry)
    }
    const perSquare: (AttachedCardItem | null)[] = [
      weaponCard,
      ...Array.from({ length: 5 }, (_, idx) => (idx < maxGearSlots ? gearCards[idx] ?? null : null)),
    ]
    return { attachedCards: out, slotCards: perSquare }
  }, [draft, maxGearSlots])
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

  useEffect(() => persist(save), [save])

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
    if (!connected) return
    const controller = new AbortController()
    workshopFetch(`?profile=${profile}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((state: PracticeTable) => {
        if (!controller.signal.aborted && state.ownCondition) {
          setPacks(state.packs)
          if (state.gold !== undefined) setGold(state.gold)
          if (state.heroes) setHeroes(state.heroes)
          setCharacterPacks(state.characterPacks ?? 0)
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
  }, [connected, profile])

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
    if (state.characterPacks !== undefined) setCharacterPacks(state.characterPacks)
    if (state.gold !== undefined) setGold(state.gold)
    setPacks(state.packs)
  }

  useEffect(() => {
    if (!connected || !open) return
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
          if (!cancelled) setCharacterPacks(data.characterPacks ?? 0)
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
  }, [connected, open, profile])

  async function characterAction(target?: string) {
    if (busy || !condition) return
    setSending(true)
    try {
      const action = save.pendingHero ?? crypto.randomUUID()
      if (!target) {
        const next = { ...save, pendingHero: action }
        persist(next)
        setSave(next)
      }
      const state = await send(
        { ...draft, profile, action, active: heroInfo.id, select: target, generation: condition.generation },
        target ? '?select=1' : '?character=1',
      )
      if (!state.heroes || !state.ownCondition || !state.ownDraft) throw new Error('Missing character')
      setHeroes(state.heroes)
      setCharacterPacks(state.characterPacks ?? 0)
      if (target) {
        setCondition(state.ownCondition)
        setAutoSend(false)
        setAutoSentCount(0)
        setSave((current) => ({ ...current, draft: { ...state.ownDraft!, player: draft.player }, generation: state.ownCondition!.generation }))
        setStatus('Hahmokortti vaihdettu.')
      } else {
        setSave((current) => ({ ...current, pendingHero: undefined }))
        if (state.characterLoot) {
          setPackModal({ kind: 'hero', hero: state.characterLoot })
        }
        setStatus('Pakasta löytyi ' + state.characterLoot?.name + ' · ' + tiers[state.characterLoot?.tier ?? 0].label)
      }
    } catch {
      setStatus('Hahmokortin päivitys keskeytyi. Tarkista yhteys ja yritä uudelleen.')
    } finally {
      setSending(false)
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
    if (!hero.current || busy || isEquipped(item) || !(copies[item.id] > 0)) return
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
      let swappedOutLabel = ''
      setSave((current) => {
        const nextCopies = { ...current.copies, [item.id]: Math.max(0, (current.copies[item.id] ?? 1) - 1) }
        if (item.slot === 'weapon') {
          return { ...current, copies: nextCopies, draft: { ...current.draft, weapon: item.id } }
        }
        const limit = maxGearSlotsForTier(current.draft.hero?.tier ?? 0)
        const nextParts = { ...current.draft.parts }
        if (!nextParts[item.slot]) {
          const activeSlots = slots.filter((s) => Boolean(nextParts[s]))
          if (activeSlots.length >= limit && activeSlots[0]) {
            const evictedId = nextParts[activeSlots[0]]
            if (evictedId) {
              nextCopies[evictedId] = (nextCopies[evictedId] ?? 0) + 1
              swappedOutLabel = collection.find((c) => c.id === evictedId)?.label ?? ''
            }
            nextParts[activeSlots[0]] = null
          }
        }
        nextParts[item.slot] = item.id
        return {
          ...current,
          copies: nextCopies,
          draft: { ...current.draft, parts: nextParts },
        }
      })
      setFlight(null)
      setFusion((value) => value + 1)
      setStatus(
        swappedOutLabel
          ? `${item.label} kiinnitetty (${tiers[heroInfo.tier]?.label}: max 1 ase + ${maxGearSlots} varuste — ${swappedOutLabel} palautettiin varastoon).`
          : `${item.label} siirretty korttipinoon kortin ${card.name} taakse.`,
      )
    }, 620)
  }

  function isEquipped(item: Item) {
    return item.slot === 'weapon' ? draft.weapon === item.id : draft.parts[item.slot] === item.id
  }

  async function openPack() {
    if (busy || (!packs && !pendingPack)) return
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
      setOpening(false)
      setPackModal({ kind: 'equipment', items: drawn })
      setLoot(drawn)
      setStatus(`Pakasta löytyi ${drawn.length} korttia.`)
    } catch (error) {
      setOpening(false)
      if (error instanceof Error && error.message === 'No packs') {
        setSave((current) => ({ ...current, pendingPack: undefined }))
        setPacks(0)
        setStatus('Pakat on käytetty. Voita vartija ja saat uuden pakan.')
        return
      }
      setStatus('Pakan avaaminen keskeytyi. Jatka avaamista painamalla nappia uudelleen.')
    }
  }

  async function send(payload: object, query = ''): Promise<PracticeTable> {
    const response = await workshopFetch(query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 409 && query === '?open=1') throw new Error('No packs')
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
    const alreadyIn = round.slots.some((s) => s.profile === profile)
    if (alreadyIn) return
    if (round.phase === 'PLAY_CARD' && autoLastRoundId.current === round.id) return
    autoLastRoundId.current = round.id
    void joinRound().then(() => {
      setAutoSentCount((c) => c + 1)
    })
  }, [autoSend, connected, condition, busy, retired, round, profile, autoSentCount, card.condition.infinite, card.name])

  const CARDS_PER_PAGE = 3
  const heroTotalPages = Math.max(1, Math.ceil(heroes.length / CARDS_PER_PAGE))
  const safeHeroPage = Math.min(heroPage, heroTotalPages - 1)
  const visibleHeroes = heroes.slice(safeHeroPage * CARDS_PER_PAGE, (safeHeroPage + 1) * CARDS_PER_PAGE)

  const weaponTotalPages = Math.max(1, Math.ceil(availableWeapons.length / CARDS_PER_PAGE))
  const safeWeaponPage = Math.min(weaponPage, weaponTotalPages - 1)
  const visibleWeapons = availableWeapons.slice(safeWeaponPage * CARDS_PER_PAGE, (safeWeaponPage + 1) * CARDS_PER_PAGE)

  const gearTotalPages = Math.max(1, Math.ceil(available.length / CARDS_PER_PAGE))
  const safeGearPage = Math.min(gearPage, gearTotalPages - 1)
  const visibleGear = available.slice(safeGearPage * CARDS_PER_PAGE, (safeGearPage + 1) * CARDS_PER_PAGE)

  if (!open) return <button className="open-workshop" onClick={() => setOpen(true)}>Avaa korttipaja</button>
  return (
    <main className="workshop">
      <header className="workshop-header">
        <h1>Pirstale · Korttipaja</h1>
        <div className="workshop-header-right">
          <span className="gold-balance-pill" title="Kultakolikot (1.00 kolikko per voitettu bossi jaettuna pelaajien kesken)">
            🪙 {gold.toFixed(2)} kultaa
          </span>
          <button className="close-workshop" onClick={() => setOpen(false)} aria-label="Pienennä korttipaja">
            −
          </button>
        </div>
      </header>
      <div className="workshop-scroll">
        <section className="hero-column" aria-label="Oma hahmokortti, 3D-esikatselu ja harjoitusvastustaja">
          <div className="hero-showcase">
            <HeroCard card={card} deltas={cardDeltas} attached={attachedCards} slotCards={slotCards} fusion={fusion} target={hero} />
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
                      : round?.slots.some((s) => s.profile === profile)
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
                    : `Lähetä automaattisesti kortin kestolle (${card.condition.uses}/${card.condition.maxUses} kierrosta)`}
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
              <p className="hero-hp">
                {card.name} {card.condition.hp}/{card.condition.maximum} HP · Kesto{' '}
                {card.condition.infinite ? '∞' : `${card.condition.uses}/${card.condition.maxUses}`} · Väistö {card.stats.dodge}%
                {card.hasUltimate ? ` · ⚡ ${card.condition.ult}% Ult` : ''}
              </p>
              <a className="stage-link" href={`${import.meta.env.BASE_URL}overlay?preview=1`} target="_blank" rel="noreferrer">
                Avaa 3D-pöytä ↗
              </a>
            </div>
            <Suspense fallback={<div className="hero-3d-box loading">3D-hahmoa ladataan…</div>}>
              <HeroPreview3D
                draft={previewDraft}
                label={draft.player || card.name}
                previewing={hoveredItem && !isEquipped(hoveredItem) ? hoveredItem.label : undefined}
              />
            </Suspense>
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
          <div className="pack-section">
            <div className={`pack-stack${opening ? ' pack-opening' : ''}`} aria-hidden="true">
              <div className="foil-pack">
                <img src={`${artPath}/portrait-photo.webp`} alt="" />
                <span>
                  NYX
                  <br />
                  RAID
                </span>
              </div>
            </div>
            <div>
              <h2>Varustepakka</h2>
              <p>{packs ? `Pakkoja ${packs} · kolme korttia per pakka` : 'Voita vartija ja saat varustepakan.'}</p>
              <button className="open-pack" onClick={openPack} disabled={busy || !connected || (!packs && !pendingPack)}>
                {opening ? 'Pakka aukeaa…' : 'Avaa pakka'}
              </button>
            </div>
          </div>
          {loot.length > 0 && <p className="loot-result">{loot.map(({ label }) => label).join(' · ')}</p>}
          <section className="hero-booster">
            <div className="character-wrapper" aria-hidden="true">
              <img src={artPath + '/portrait-photo.webp'} alt="" />
              <span>ASTRA</span>
            </div>
            <div>
              <h2>Hahmopakka</h2>
              <p>{characterPacks} pakkaa · yksi hahmokortti</p>
              <p>Ensimmäinen pakka on valmis. Saat uuden jokaisesta tunnista aktiivisessa korttipajassa.</p>
              <button
                className="open-pack"
                disabled={busy || !connected || !condition || (!characterPacks && !save.pendingHero)}
                onClick={() => characterAction()}
              >
                Avaa hahmopakka
              </button>
            </div>
          </section>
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
                return (
                  <MiniHeroCard
                    key={row.hero.id}
                    card={rowCard}
                    active={isActive}
                    disabled={busy || !condition || isActive}
                    onSelect={() => characterAction(row.hero.id)}
                  />
                )
              })
            ) : (
              <p className="inventory-empty">Ladataan hahmokortteja…</p>
            )}
          </div>
          {heroTraits(heroInfo).length > 0 && <p className="equip-guide">{heroTraits(heroInfo).join(' · ')}</p>}
          <div className={`repair-panel${needsRepair ? ' needs-repair' : ''}${inRepairShop ? ' in-shop' : ''}`}>
            <div className="repair-head">
              <strong>
                Kortin korjaus ({card.condition.infinite ? '∞ Ikuinen' : `${card.condition.uses}/${card.condition.maxUses}`})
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
          <ItemFace item={flight.item} />
        </div>
      )}
      {packModal && (
        <PackOpeningModal
          pack={packModal}
          onCollect={() => {
            setPackModal(null)
            setStatus(
              packModal.kind === 'hero'
                ? `${packModal.hero.name} lisätty hahmokorttivarastoon!`
                : `${packModal.items.length} korttia lisätty korttivarastoon!`,
            )
          }}
        />
      )}
    </main>
  )
}
