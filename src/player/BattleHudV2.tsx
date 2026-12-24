import { useEffect, useMemo, useRef, useState } from 'react'
import { assembleCard, type PracticeTable, type RaidRound, type RoundSlot } from '../cards/card'
import {
  canEquipSlot,
  collection,
  GOLD_REPAIR_PER_USE,
  GOLD_SHOP_PER_USE,
  itemTier,
  maxUsesForTier,
  readDraft,
  slotLabels,
  weaponCards,
  type Draft,
} from '../cards/equipment.mjs'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { HeroCard, MiniHeroCard } from '../viewer/HeroCard'
import { persist, type Save } from '../viewer/playerProfile'
import { playerSession } from './account'
import { formatPartyBattleEvents } from './BattleLog'
import { DraggablePanelV2 } from './DraggablePanelV2'
import { PlayerChatBox } from './PlayerChatBox'
import { updateUiSettings, useUiSettings } from './uiSettings'

const basePath = import.meta.env.BASE_URL

type LiveDropInfo = {
  id: string
  phase: string
  endsAt: number
  entries?: number
}

const ELEMENT_META: Record<string, { icon: string; label: string; color: string }> = {
  shadow: { icon: '🌑', label: 'Varjo', color: '#b578ff' },
  ice: { icon: '❄', label: 'Jää', color: '#7bd8ff' },
  water: { icon: '💧', label: 'Vesi', color: '#44c8ff' },
  gold: { icon: '✨', label: 'Pyhä', color: '#f5cb79' },
  fire: { icon: '🔥', label: 'Tuli', color: '#ff8a5b' },
  lightning: { icon: '⚡', label: 'Salama', color: '#e2f068' },
}

function liveSlotStates(round: RaidRound, elapsed: number) {
  const hpBySlot = new Map<string, number>()
  const ultBySlot = new Map<string, number>()
  let activeActorId: string | null = null
  let bossHp = round.bossMaxHp

  for (const s of round.slots) {
    hpBySlot.set(s.id, s.startHp)
    ultBySlot.set(s.id, s.startUlt)
  }

  for (const ev of round.timeline) {
    if (ev.atMs > elapsed) break
    if (ev.bossHp !== undefined) bossHp = ev.bossHp
    if (ev.slotId && (ev.kind === 'attack' || ev.kind === 'ultimate' || ev.kind === 'buff_ultimate' || ev.kind === 'heal')) {
      activeActorId = ev.slotId
    }
    if (ev.slotId && ev.slotHp !== undefined) hpBySlot.set(ev.slotId, ev.slotHp)
    if (ev.slotId && ev.ultAfter !== undefined) ultBySlot.set(ev.slotId, ev.ultAfter)
    if (ev.targetId && ev.slotHp !== undefined) hpBySlot.set(ev.targetId, ev.slotHp)
    if (ev.hits) {
      for (const h of ev.hits) {
        if (h.slotHp !== undefined) hpBySlot.set(h.targetId, h.slotHp)
        if (h.ultAfter !== undefined) ultBySlot.set(h.targetId, h.ultAfter)
      }
    }
    if (ev.kind === 'card_down') {
      const id = ev.slotId ?? ev.targetId
      if (id) hpBySlot.set(id, 0)
    }
  }

  return { hpBySlot, ultBySlot, activeActorId, bossHp }
}

function slotDisplayName(slot: RoundSlot): string {
  const player = (slot.draft.player ?? '').trim()
  const hero = (slot.draft.hero?.name ?? '').trim()
  if (player && hero && player.toLowerCase() !== hero.toLowerCase()) return `${player} (${hero})`
  return player || hero || 'Sankari'
}

export function BattleHudV2({
  round,
  nextBoss,
  state,
  save,
  connected,
  liveDrop,
  dropNow,
  dropSkewMs,
  claimedDropId,
  claimingDrop,
  onClaimDrop,
  onStateChange,
  onSaveChange,
  onOpenSettings,
  onGoTo,
  layoutEditMode = false,
}: {
  round?: RaidRound
  nextBoss?: PracticeTable['nextBoss']
  state?: PracticeTable
  save: Save
  connected: boolean
  liveDrop: LiveDropInfo | null
  dropNow: number
  dropSkewMs: number
  claimedDropId: string | null
  claimingDrop: boolean
  onClaimDrop: () => void
  onStateChange: (next: PracticeTable) => void
  onSaveChange: (updater: Save | ((current: Save) => Save)) => void
  onOpenSettings: () => void
  onGoTo: (tab: 'workshop' | 'inventory' | 'shop') => void
  layoutEditMode?: boolean
}) {
  const settings = useUiSettings()
  const [now, setNow] = useState(Date.now)
  const [deckMode, setDeckMode] = useState<'own' | 'battle'>('own')
  const [logFilter, setLogFilter] = useState<'all' | 'own' | 'damage'>('all')
  const [drawer, setDrawer] = useState<null | 'weapons' | 'gear' | 'repair'>(null)
  const [inspectHeroId, setInspectHeroId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [handOffset, setHandOffset] = useState(0)
  const [repairAmount, setRepairAmount] = useState(1)
  const [sacrificeId, setSacrificeId] = useState('')
  const inspectRef = useRef<HTMLDivElement>(null)
  const autoSendKey = `pirstale:autoSend:${save.profile}`
  const [autoSend, setAutoSendState] = useState(() => {
    try { return localStorage.getItem(autoSendKey) === '1' } catch { return false }
  })
  const autoLastKey = useRef('')

  useEffect(() => {
    try { setAutoSendState(localStorage.getItem(autoSendKey) === '1') } catch {}
  }, [autoSendKey])

  function setAutoSend(next: boolean) {
    setAutoSendState(next)
    try {
      if (next) localStorage.setItem(autoSendKey, '1')
      else localStorage.removeItem(autoSendKey)
    } catch {}
  }

  useEffect(() => {
    const interval = round?.phase === 'REVEAL_AND_BATTLE' ? 220 : 1000
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(timer)
  }, [round?.id, round?.phase])

  // Auto-switch hand tab to Battle when battle starts, and back to Omat during recruitment
  const prevPhaseRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (round?.phase === 'REVEAL_AND_BATTLE' && prevPhaseRef.current !== 'REVEAL_AND_BATTLE') {
      setDeckMode('battle')
    } else if (round?.phase === 'PLAY_CARD' && prevPhaseRef.current !== 'PLAY_CARD') {
      setDeckMode('own')
    }
    prevPhaseRef.current = round?.phase
  }, [round?.phase])

  // Clear ephemeral notices
  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(''), 4200)
    return () => clearTimeout(t)
  }, [notice])

  const requiresLogin = connected && !playerSession() && !isTwitchExtension() && !isBrowserLocalTable()
  const heroes = state?.heroes ?? []
  const activeHeroId = state?.active ?? state?.ownDraft?.hero?.id ?? heroes[0]?.hero.id
  const activeHeroRow = heroes.find((h) => h.hero.id === activeHeroId) ?? heroes[0]
  const activeDraft = activeHeroRow?.draft ?? state?.ownDraft
  const activeCondition = activeHeroRow?.condition ?? state?.ownCondition
  const activeCard = useMemo(
    () => (activeDraft ? assembleCard(activeDraft, activeCondition) : null),
    [activeDraft, activeCondition],
  )

  const recruiting = round?.phase === 'PLAY_CARD'
  const battling = round?.phase === 'REVEAL_AND_BATTLE'
  const rewarding = round?.phase === 'REWARD'
  const present = Boolean(round && round.phase !== 'IDLE')
  const elapsed = !round ? 0 : rewarding ? Infinity : Math.max(0, now - round.startedAt)

  const mimicRevealEv = round?.bossId === 'mimic' ? round.timeline?.find((e) => e.kind === 'mimic_reveal') : undefined
  const mimicDisguised = round?.bossId === 'mimic' && (
    recruiting || (battling && (!mimicRevealEv || elapsed < mimicRevealEv.atMs))
  )
  const mimicJustRevealed = Boolean(
    round?.bossId === 'mimic'
    && battling
    && mimicRevealEv
    && elapsed >= mimicRevealEv.atMs
    && elapsed <= mimicRevealEv.atMs + 10000,
  )

  const liveBattle = useMemo(
    () => (round && (battling || rewarding) ? liveSlotStates(round, elapsed) : null),
    [round, battling, rewarding, elapsed],
  )

  const displayBossName = present ? (mimicDisguised ? 'Onnenpotti' : round!.bossName) : 'Hiljainen areena'
  const bossHp = liveBattle ? liveBattle.bossHp : (round?.bossHp ?? round?.bossMaxHp ?? 0)
  const bossMaxHp = round?.bossMaxHp ?? 1
  const bossHpPct = Math.max(0, Math.min(100, (bossHp / Math.max(1, bossMaxHp)) * 100))
  const showBossBar = Boolean(present && round && round.bossId !== 'jackpot' && !mimicDisguised)
  const showBossCard = Boolean(showBossBar && (battling || rewarding))

  const deadline = recruiting ? round?.phaseEndsAt : nextBoss?.arrivesAt
  const seconds = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0
  const remaining = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  const visibleEvents = useMemo(
    () => (!round || recruiting ? [] : round.timeline.filter((e) => e.atMs <= elapsed)),
    [round, recruiting, elapsed],
  )
  const allLogEntries = useMemo(
    () => (round ? formatPartyBattleEvents(round, visibleEvents, state?.ownSlotId) : []),
    [round, visibleEvents, state?.ownSlotId],
  )
  const filteredLogEntries = useMemo(() => {
    let list = allLogEntries
    if (logFilter === 'own') list = list.filter((e) => e.isOwn)
    else if (logFilter === 'damage') list = list.filter((e) => e.tone === 'hero' || e.tone === 'ult' || e.tone === 'boss' || e.tone === 'ko')
    return list.slice(-40).reverse()
  }, [allLogEntries, logFilter])

  const ownInRound = Boolean(round && state?.ownSlotId && round.slots.some((s) => s.id === state.ownSlotId))
  const tierMax = activeDraft?.hero ? maxUsesForTier(activeDraft.hero.tier) : Infinity
  const spent = activeCondition?.spent ?? 0
  const inRepairShop = (activeCondition?.repairingRounds ?? 0) > 0
  const retired = Boolean(activeCard && !activeCard.condition.infinite && activeCard.condition.uses === 0)
  const needsRepair = Boolean(activeCard && !activeCard.condition.infinite && spent > 0 && !inRepairShop)
  const clampedRepairAmt = Math.max(1, Math.min(spent || 1, repairAmount))
  const instantGoldCost = +(clampedRepairAmt * GOLD_REPAIR_PER_USE).toFixed(2)
  const shopGoldCost = +(clampedRepairAmt * GOLD_SHOP_PER_USE).toFixed(2)
  const goldBalance = state?.gold ?? 0

  const repairCandidates = useMemo(
    () => activeHeroRow
      ? heroes.filter((h) => h.hero.id !== activeHeroRow.hero.id && h.hero.tier === activeHeroRow.hero.tier)
      : [],
    [heroes, activeHeroRow],
  )

  // Auto-join when enabled in V2 battle view
  useEffect(() => {
    if (!autoSend || !connected || requiresLogin || !activeDraft || !activeCondition || retired || inRepairShop) return
    if (recruiting && round?.bossId === 'jackpot') return
    if (recruiting && ownInRound) return
    const wantQueueOnly = !recruiting || (round?.slots.length ?? 0) >= 12
    if (wantQueueOnly && state?.ownQueuePosition) return
    const key = `${round?.id ?? 'idle'}:${activeHeroId}:${wantQueueOnly ? 'q' : 'j'}`
    if (autoLastKey.current === key) return
    autoLastKey.current = key
    void joinRound(wantQueueOnly)
  }, [autoSend, connected, requiresLogin, activeDraft, activeCondition, retired, inRepairShop, recruiting, round?.id, round?.bossId, round?.slots.length, ownInRound, state?.ownQueuePosition, activeHeroId])

  const gearStock = state?.gearStock ?? {}
  const copies = useMemo(() => {
    const total: Record<string, number> = { ...save.copies }
    for (const [id, count] of Object.entries(gearStock)) total[id] = (total[id] ?? 0) + count
    return total
  }, [save.copies, gearStock])
  const availableWeapons = useMemo(() => weaponCards.filter((w) => (copies[w.id] ?? 0) > 0), [copies])
  const availableGear = useMemo(() => collection.filter((g) => (copies[g.id] ?? 0) > 0), [copies])

  async function apiPost(query: string, payload: object): Promise<PracticeTable> {
    const res = await workshopFetch(query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => null) as { error?: string } | null
      throw new Error(err?.error || `HTTP ${res.status}`)
    }
    return await res.json() as PracticeTable
  }

  async function selectHero(targetId: string) {
    if (busy || !connected || !activeDraft || !activeCondition || targetId === activeHeroId) return
    setBusy(true)
    try {
      const next = await apiPost('?select=1', {
        ...activeDraft,
        profile: save.profile,
        active: activeHeroId,
        select: targetId,
        generation: activeCondition.generation,
      })
      onStateChange(next)
      if (next.ownDraft && next.ownCondition) {
        onSaveChange((cur) => {
          const updated = { ...cur, draft: { ...next.ownDraft!, player: cur.draft.player }, generation: next.ownCondition!.generation }
          persist(updated)
          return updated
        })
      }
      setNotice('Aktiivinen hahmokortti vaihdettu.')
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch {
      setNotice('Kortin vaihto epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function joinRound(forceNextBoss = false) {
    if (busy || !connected || !activeDraft || !activeCondition || retired || inRepairShop) return
    const payload = readDraft(activeDraft)
    if (!payload) return
    const roundFull = Boolean(recruiting && (round?.slots.length ?? 0) >= 12 && !ownInRound)
    const nextBoss = Boolean(forceNextBoss || !recruiting || roundFull)
    setBusy(true)
    try {
      const next = await apiPost('?join=1', {
        ...payload,
        profile: save.profile,
        generation: activeCondition.generation,
        nextBoss,
      })
      onStateChange(next)
      setNotice(
        next.ownQueuePosition
          ? `Kortti ${activeCard?.name ?? ''} jonottaa seuraavaan bossiin (#${next.ownQueuePosition}).`
          : `Kortti ${activeCard?.name ?? ''} pöydällä (${next.round?.slots.length ?? 1}/12)!`,
      )
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch {
      setNotice('Kierrokselle liittyminen epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function cancelQueue() {
    if (busy || !connected) return
    setBusy(true)
    try {
      const next = await apiPost('?join=1', { profile: save.profile, cancelQueue: true })
      onStateChange(next)
      setAutoSend(false)
      setNotice('Jonopaikka peruttu.')
    } catch {
      setNotice('Jonon peruminen epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function repairActive(mode: 'gold_instant' | 'gold_shop' | 'sacrifice') {
    if (busy || !connected || !activeHeroRow || !needsRepair) return
    const sacId = sacrificeId || repairCandidates[0]?.hero.id || ''
    if (mode === 'sacrifice' && !sacId) return
    setBusy(true)
    try {
      const payload = mode === 'sacrifice'
        ? { profile: save.profile, mode, targetId: activeHeroRow.hero.id, sacrificeId: sacId }
        : { profile: save.profile, mode, targetId: activeHeroRow.hero.id, amount: clampedRepairAmt }
      const next = await apiPost('?repair=1', payload)
      onStateChange(next)
      setDrawer(null)
      setNotice(
        mode === 'gold_instant'
          ? `🪙 ${activeHeroRow.hero.name} korjattu (+${clampedRepairAmt} kestoa)!`
          : mode === 'gold_shop'
            ? `🔧 ${activeHeroRow.hero.name} lähetetty korjaamoon (-50%).`
            : `✨ ${activeHeroRow.hero.name} kesto palautettu täyteen!`,
      )
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch {
      setNotice('Kortin korjaus epäonnistui. Tarkista saldo tai uhrattava kortti.')
    } finally {
      setBusy(false)
    }
  }

  async function quickEquip(item: (typeof collection)[number] | (typeof weaponCards)[number]) {
    if (busy || !connected || !activeDraft || !activeCondition) return
    if (!canEquipSlot(item.slot, activeDraft.hero?.tier)) return
    const alreadyEquipped = item.slot === 'weapon' ? activeDraft.weapon === item.id : activeDraft.parts[item.slot] === item.id
    if (alreadyEquipped) return
    setBusy(true)
    try {
      const fromStock = !(save.copies[item.id] > 0) && (gearStock[item.id] ?? 0) > 0
      if (fromStock) {
        const eq = await apiPost('?equipStock=1', {
          profile: save.profile,
          active: activeHeroId,
          generation: activeCondition.generation,
          itemId: item.id,
        })
        onStateChange(eq)
      }
      const nextDraft: Draft = item.slot === 'weapon'
        ? { ...activeDraft, weapon: item.id }
        : { ...activeDraft, parts: { ...activeDraft.parts, [item.slot]: item.id } }
      const putRes = await workshopFetch('', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nextDraft, profile: save.profile, generation: activeCondition.generation, preserveAppearance: true }),
      })
      if (putRes.ok) {
        const updated = await putRes.json().catch(() => null) as PracticeTable | null
        if (updated) onStateChange(updated)
      }
      if (!fromStock) {
        onSaveChange((cur) => {
          const nextSave = {
            ...cur,
            copies: { ...cur.copies, [item.id]: Math.max(0, (cur.copies[item.id] ?? 0) - 1) },
            draft: nextDraft,
          }
          persist(nextSave)
          return nextSave
        })
      }
      setNotice(`✨ ${item.label} kiinnitetty korttiin ${activeCard?.name ?? ''}!`)
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch {
      setNotice('Kortin kiinnitys epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function claimStarter() {
    if (busy || !connected || requiresLogin) return
    setBusy(true)
    try {
      const res = await workshopFetch('?claim_starter_chest=1', { method: 'POST', signal: AbortSignal.timeout(8000) })
      const body = await res.json().catch(() => null) as { ok?: boolean; hero?: { name?: string }; error?: string } | null
      if (!res.ok || !body?.ok) {
        setNotice(body?.error ?? 'Starter-arkun avaus epäonnistui.')
      } else {
        setNotice(`🎁 Starter-arkku avattu! Sait hahmokortin: ${body.hero?.name ?? 'Usvavala'}!`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setNotice('Yhteysvirhe Starter-arkun avauksessa.')
    } finally {
      setBusy(false)
    }
  }

  async function openChests() {
    if (busy || !connected || (state?.personalChests ?? 0) <= 0) return
    setBusy(true)
    try {
      const res = await workshopFetch('?open_personal_chests=1', { method: 'POST', signal: AbortSignal.timeout(8000) })
      const body = await res.json().catch(() => null) as { ok?: boolean; count?: number; items?: { label: string }[]; error?: string } | null
      if (!res.ok || !body?.ok) {
        setNotice(body?.error ?? 'Arkkujen avaus epäonnistui.')
      } else {
        const list = (body.items ?? []).map((i) => i.label).join(' + ')
        setNotice(`🎁 Avasit ${body.count ?? 1} arkkua: ${list}!`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setNotice('Yhteysvirhe arkkujen avauksessa.')
    } finally {
      setBusy(false)
    }
  }

  // Order owned heroes so the active hero sits centered in a 3-card fan (or 5-card fan on wide screens)
  const orderedHeroes = useMemo(() => {
    if (heroes.length <= 1) return heroes
    const idx = Math.max(0, heroes.findIndex((h) => h.hero.id === activeHeroId))
    const rotated = [
      ...heroes.slice((idx + handOffset) % heroes.length),
      ...heroes.slice(0, (idx + handOffset) % heroes.length),
    ]
    if (rotated.length === 2) return rotated
    // Put index 0 in the middle of a 3-slot window
    const left = rotated[rotated.length - 1]
    const center = rotated[0]
    const right = rotated[1]
    return [left, center, right]
  }, [heroes, activeHeroId, handOffset])

  const inspectedRow = inspectHeroId ? heroes.find((h) => h.hero.id === inspectHeroId) : null
  const personalChests = state?.personalChests ?? 0
  const showStarterCta = !requiresLogin && state && heroes.length === 0 && state.starterChestClaimed === false
  const ownLogCount = useMemo(() => allLogEntries.filter((e) => e.isOwn).length, [allLogEntries])

  const flipChatPosition = () => {
    updateUiSettings({ chatPosition: settings.chatPosition === 'left' ? 'right' : 'left' })
  }

  return (
    <div className="v2-arena-stage">
      {/* Full-bleed live 3D arena iframe */}
      <div className="v2-arena-viewport">
        {!present && (
          <div className="v2-idle-sigil" aria-hidden="true">
            <span>✧</span>
          </div>
        )}
        {present && (
          <iframe
            className="v2-arena-iframe"
            src={`${basePath}overlay?obs=1&arena=1&v2=1`}
            title="Pirstalen 3D-taisteluareena"
          />
        )}
      </div>

      {/* TOP-CENTER BOSS HUD */}
      <DraggablePanelV2
        id="bossHud"
        label="Boss-HUD"
        className="v2-boss-hud"
        baseTransform="translateX(-50%)"
        origin="top center"
        editMode={layoutEditMode}
      >
        <section aria-label="Bossin tila" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div className="v2-boss-hud-row">
          <div className="v2-boss-core">
            <h2 className="v2-boss-title">{displayBossName}</h2>

            {showBossBar && (
              <div className="v2-boss-hp-wrap">
                <div className="v2-boss-hp-bar" role="progressbar" aria-valuenow={bossHp} aria-valuemin={0} aria-valuemax={bossMaxHp}>
                  <div className="v2-boss-hp-fill" style={{ width: `${bossHpPct}%` }} />
                  <span className="v2-boss-hp-text">{bossHp} / {bossMaxHp} HP</span>
                </div>
                {((round?.bossResistances?.length ?? 0) > 0 || (round?.bossWeaknesses?.length ?? 0) > 0) && (
                  <div className="v2-boss-affinities">
                    {(round?.bossResistances ?? []).map((el) => {
                      const m = ELEMENT_META[el]
                      return (
                        <span key={`res-${el}`} className="v2-aff-chip is-res" title={`Vastustus: ${m?.label ?? el}`}>
                          {m?.icon ?? '🛡'} {m?.label ?? el} −40%
                        </span>
                      )
                    })}
                    {(round?.bossWeaknesses ?? []).map((el) => {
                      const m = ELEMENT_META[el]
                      return (
                        <span key={`weak-${el}`} className="v2-aff-chip is-weak" title={`Heikkous: ${m?.label ?? el}`}>
                          {m?.icon ?? '⚔'} {m?.label ?? el} +30%
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="v2-boss-timer">
              <span className="v2-boss-timer-label">
                {recruiting ? 'Osallistumisaikaa' : present ? (battling ? 'Taistelu käynnissä' : 'Palkintokierros') : 'Seuraava bossi'}
              </span>
              {deadline && !battling && !rewarding && (
                <strong className="v2-boss-timer-digits">
                  {!recruiting && nextBoss?.pending && seconds === 0 ? 'Saapuu pian' : remaining}
                </strong>
              )}
              {!present && <small className="v2-boss-timer-sub">Bossi paljastuu saapuessaan</small>}
            </div>
          </div>

          {showBossCard && round && (
            <div className="v2-boss-mini-card" title={round.bossName}>
              <img
                src={`${basePath}cards/boss-art/${round.bossId}.webp`}
                alt={round.bossName}
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
              />
              <div className="v2-boss-mini-card-foot">
                <strong>{round.bossName}</strong>
                <span>{bossHp} / {bossMaxHp} HP</span>
              </div>
            </div>
          )}
        </div>

        {mimicJustRevealed && (
          <div className="v2-mimic-banner" role="alert">
            <strong>SE OLIKIN MIMIC!</strong>
            <span>🔥 Onnenpotti oli ansa · kukaan ei voittanut mitään</span>
          </div>
        )}

        {liveDrop && liveDrop.phase === 'open' && liveDrop.endsAt > dropNow + dropSkewMs && (
          <div className="v2-drop-pill" role="region" aria-label="Aktiivinen aarrearkku">
            <span>📦 Aarrearkku ilmestyi! · ⏳ {Math.max(1, Math.ceil((liveDrop.endsAt - (dropNow + dropSkewMs)) / 1000))}s · 👥 {liveDrop.entries ?? 0}</span>
            <button
              type="button"
              disabled={claimingDrop || claimedDropId === liveDrop.id}
              onClick={onClaimDrop}
            >
              {claimedDropId === liveDrop.id ? '✅ Mukana!' : claimingDrop ? 'Lunastetaan…' : '🎁 Claimaa arkku!'}
            </button>
          </div>
        )}

        {notice && <div className="v2-toast" role="status">{notice}</div>}
        </section>
      </DraggablePanelV2>

      {/* FLOATING TAISTELULOKI (draggable) */}
      {settings.showCombatLog && (
        <DraggablePanelV2
          id="combatLog"
          label="Taisteluloki"
          className="v2-combat-log-anchor"
          origin="bottom left"
          editMode={layoutEditMode}
        >
          <aside className="v2-combat-log" aria-label="Taisteluloki">
            <header className="v2-combat-log-head">
              <h3>TAISTELULOKI</h3>
              <div className="v2-combat-log-controls">
                <select
                  aria-label="Suodata taisteluloki"
                  value={logFilter}
                  onChange={(e) => setLogFilter(e.target.value as 'all' | 'own' | 'damage')}
                >
                  <option value="all">Kaikki</option>
                  <option value="own">Vain omat</option>
                  <option value="damage">Vahinko</option>
                </select>
                <button
                  type="button"
                  className="v2-icon-btn"
                  title="Piilota taisteluloki"
                  onClick={() => updateUiSettings({ showCombatLog: false })}
                >
                  ✕
                </button>
              </div>
            </header>
            <div className="v2-combat-log-body">
              {recruiting && round ? (
                round.slots.length > 0 ? (
                  <ol className="v2-log-list">
                    {[...round.slots].reverse().map((s) => (
                      <li key={s.id} data-own={s.id === state?.ownSlotId ? '1' : undefined}>
                        <span className="v2-log-dot">●</span>
                        <span><b>{slotDisplayName(s)}</b> liittyi pöytään</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="v2-log-empty">Odotetaan kortteja pöytään…</p>
                )
              ) : filteredLogEntries.length > 0 ? (
                <ol className="v2-log-list">
                  {filteredLogEntries.map((entry) => (
                    <li key={entry.id} data-tone={entry.tone} data-own={entry.isOwn ? '1' : undefined}>
                      <time>{Math.floor(entry.atMs / 1000)}s</time>
                      <span className="v2-log-icon" aria-hidden="true">{entry.icon}</span>
                      <span><b>{entry.actor}</b> {entry.text}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="v2-log-empty">
                  {present ? 'Taistelu alkaa pian…' : 'Taisteluloki päivittyy seuraavalla raidilla.'}
                </p>
              )}
            </div>
          </aside>
        </DraggablePanelV2>
      )}

      {/* FLOATING LIVE CHAT (left or right anchor + freely draggable) */}
      {settings.showChat && (
        <DraggablePanelV2
          id="chat"
          label="Live-chat"
          className={`v2-chat-anchor ${settings.chatPosition === 'left' ? 'is-left' : 'is-right'}`}
          origin={settings.chatPosition === 'left' ? 'bottom left' : 'bottom right'}
          editMode={layoutEditMode}
        >
          <PlayerChatBox
            profileId={save.profile}
            playerName={save.draft.player}
            chatPosition={settings.chatPosition}
            onFlipPosition={flipChatPosition}
            onOpenSettings={onOpenSettings}
            onClose={() => updateUiSettings({ showChat: false })}
          />
        </DraggablePanelV2>
      )}

      {/* BOTTOM-CENTER FLOATING CARD HAND & ACTION DOCK */}
      <DraggablePanelV2
        id="cardDock"
        label="Korttipöytä"
        className="v2-bottom-dock-wrap"
        baseTransform="translateX(-50%)"
        origin="bottom center"
        editMode={layoutEditMode}
      >
        <section aria-label="Korttipöytä ja toiminnot" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        {/* Omat / Battle Pill Toggle */}
        <div className="v2-deck-mode-pills" role="tablist" aria-label="Korttinäkymä">
          <button
            type="button"
            role="tab"
            aria-selected={deckMode === 'own'}
            className={deckMode === 'own' ? 'is-active' : ''}
            onClick={() => setDeckMode('own')}
          >
            Omat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={deckMode === 'battle'}
            className={deckMode === 'battle' ? 'is-active' : ''}
            onClick={() => setDeckMode('battle')}
          >
            Battle {round?.slots.length ? `(${round.slots.length})` : ''}
          </button>
        </div>

        {/* Quick Drawers (Weapons / Gear / Repair) */}
        {drawer && (
          <div className="v2-dock-drawer" role="region" aria-label="Pikavalikko">
            <header className="v2-drawer-head">
              <strong>
                {drawer === 'weapons' && `⚔ Asekortit (${availableWeapons.length})`}
                {drawer === 'gear' && `🛡 Varustekortit (${availableGear.length})`}
                {drawer === 'repair' && `🔧 Korjaa kortti · ${activeCard?.name ?? ''}`}
              </strong>
              <div className="v2-drawer-head-actions">
                {drawer !== 'repair' && (
                  <button type="button" className="v2-drawer-link" onClick={() => { setDrawer(null); onGoTo('workshop') }}>
                    Avaa Korttipaja →
                  </button>
                )}
                <button type="button" className="v2-icon-btn" onClick={() => setDrawer(null)}>✕</button>
              </div>
            </header>

            {drawer === 'weapons' && (
              <div className="v2-drawer-grid">
                {availableWeapons.length === 0 ? (
                  <p className="v2-drawer-empty">Ei vapaita asekortteja varastossa. Avaa pakkoja Varastossa tai Kaupassa.</p>
                ) : availableWeapons.map((w) => {
                  const equipped = activeDraft?.weapon === w.id
                  const tier = itemTier(w.id)
                  return (
                    <button
                      key={w.id}
                      type="button"
                      className={`v2-drawer-item ${equipped ? 'is-equipped' : ''}`}
                      disabled={busy || equipped}
                      onClick={() => void quickEquip(w)}
                    >
                      <span className="v2-drawer-dot" style={{ background: tier.color }} />
                      <div>
                        <strong>{w.label}</strong>
                        <small>Hyökk +{w.attack}{w.critical ? ` · Kritti +${w.critical}%` : ''}{w.heal ? ` · Par +${w.heal}` : ''} · {copies[w.id]} kpl</small>
                      </div>
                      <em>{equipped ? 'Käytössä' : 'Kiinnitä'}</em>
                    </button>
                  )
                })}
              </div>
            )}

            {drawer === 'gear' && (
              <div className="v2-drawer-grid">
                {availableGear.length === 0 ? (
                  <p className="v2-drawer-empty">Ei vapaita varustekortteja varastossa.</p>
                ) : availableGear.map((g) => {
                  const equipped = activeDraft?.parts?.[g.slot] === g.id
                  const locked = !canEquipSlot(g.slot, activeDraft?.hero?.tier)
                  const tier = itemTier(g.id)
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`v2-drawer-item ${equipped ? 'is-equipped' : ''}`}
                      disabled={busy || equipped || locked}
                      onClick={() => void quickEquip(g)}
                    >
                      <span className="v2-drawer-dot" style={{ background: tier.color }} />
                      <div>
                        <strong>{g.label}</strong>
                        <small>{slotLabels[g.slot]} · Hyökk +{g.attack} · Suoja +{g.shield} · {copies[g.id]} kpl</small>
                      </div>
                      <em>{equipped ? 'Käytössä' : locked ? 'Lukittu' : 'Kiinnitä'}</em>
                    </button>
                  )
                })}
              </div>
            )}

            {drawer === 'repair' && (
              <div className="v2-repair-body">
                {!needsRepair ? (
                  <p className="v2-drawer-empty">
                    {inRepairShop
                      ? `Kortti on korjaamossa vielä ${activeCondition?.repairingRounds} taistelun ajan.`
                      : 'Kortin kestävyys on jo täynnä!'}
                  </p>
                ) : (
                  <>
                    <div className="v2-repair-slider">
                      <label>
                        Palautettava kesto: <b>+{clampedRepairAmt}</b> / {spent} kulunut ({Number.isFinite(tierMax) ? `${tierMax - spent}/${tierMax}` : '∞'})
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={Math.max(1, spent)}
                        value={clampedRepairAmt}
                        onChange={(e) => setRepairAmount(Number(e.target.value))}
                      />
                    </div>
                    <div className="v2-repair-actions">
                      <button
                        type="button"
                        className="v2-btn-gold"
                        disabled={busy || goldBalance < instantGoldCost}
                        onClick={() => void repairActive('gold_instant')}
                      >
                        🪙 Korjaa heti ({instantGoldCost.toFixed(2)} kultaa)
                      </button>
                      <button
                        type="button"
                        className="v2-btn-obsidian"
                        disabled={busy || goldBalance < shopGoldCost}
                        onClick={() => void repairActive('gold_shop')}
                      >
                        🔧 Korjaamo −50% ({shopGoldCost.toFixed(2)} kultaa · {clampedRepairAmt} raidi)
                      </button>
                    </div>
                    {repairCandidates.length > 0 && (
                      <div className="v2-repair-sac">
                        <select
                          value={sacrificeId || repairCandidates[0].hero.id}
                          onChange={(e) => setSacrificeId(e.target.value)}
                        >
                          {repairCandidates.map((c) => (
                            <option key={c.hero.id} value={c.hero.id}>{c.hero.name}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="v2-btn-crimson"
                          disabled={busy}
                          onClick={() => void repairActive('sacrifice')}
                        >
                          🔥 Uhraa kortti (täysi korjaus)
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Main Ornate Gold-Bordered Dock */}
        <div className="v2-dock-bar">
          {/* Left Actions */}
          <div className="v2-dock-col is-left">
            {state?.ownQueuePosition ? (
              <button type="button" className="v2-dock-btn is-primary" disabled={busy} onClick={() => void cancelQueue()}>
                <span>⏳ Jonossa (#{state.ownQueuePosition}) · Peru</span>
              </button>
            ) : (
              <button
                type="button"
                className="v2-dock-btn is-primary"
                disabled={busy || !connected || requiresLogin || !activeDraft || retired || inRepairShop}
                onClick={() => void joinRound(false)}
              >
                <span>
                  {ownInRound && recruiting
                    ? 'Päivitä kortti kierrokselle'
                    : recruiting
                      ? 'Lähetä kortti raidiin'
                      : 'Jonota seuraavaan bossiin'}
                </span>
              </button>
            )}

            <button
              type="button"
              className="v2-dock-btn"
              disabled={!activeHeroRow || requiresLogin}
              onClick={() => setDrawer((d) => (d === 'repair' ? null : 'repair'))}
            >
              <span>🔧 Korjaa kortti {needsRepair ? `(${spent})` : ''}</span>
            </button>

            <label className="v2-dock-auto">
              <input
                type="checkbox"
                checked={autoSend}
                disabled={requiresLogin || !activeDraft}
                onChange={(e) => setAutoSend(e.target.checked)}
              />
              <span>Auto-liittyminen</span>
            </label>
          </div>

          {/* Center Raised Card Hand */}
          <div className="v2-dock-hand">
            {deckMode === 'own' ? (
              showStarterCta ? (
                <button type="button" className="v2-starter-cta" disabled={busy} onClick={() => void claimStarter()}>
                  <strong>🎁 Avaa Starter-arkku</strong>
                  <small>Saat ilmaisen Usvavala-hahmokortin</small>
                </button>
              ) : requiresLogin ? (
                <div className="v2-hand-empty">
                  <strong>Kirjaudu pelataksesi</strong>
                  <small>Valitse Twitch tai Kick oikeasta yläkulmasta</small>
                </div>
              ) : orderedHeroes.length === 0 ? (
                <div className="v2-hand-empty">
                  <strong>Ei hahmokortteja vielä</strong>
                  <button type="button" className="v2-btn-gold" onClick={() => onGoTo('shop')}>Avaa Kauppa</button>
                </div>
              ) : (
                <div className="v2-fan-wrap">
                  {heroes.length > 3 && (
                    <button
                      type="button"
                      className="v2-fan-arrow"
                      aria-label="Edellinen kortti"
                      onClick={() => setHandOffset((v) => (v - 1 + heroes.length) % heroes.length)}
                    >
                      ‹
                    </button>
                  )}
                  <div className="v2-card-fan">
                    {orderedHeroes.map((row, idx) => {
                      const isActive = row.hero.id === activeHeroId
                      const printed = assembleCard(row.draft, row.condition)
                      const posClass = orderedHeroes.length === 3
                        ? (idx === 0 ? 'is-left' : idx === 1 ? 'is-center' : 'is-right')
                        : (isActive ? 'is-center' : 'is-right')
                      return (
                        <div
                          key={row.hero.id}
                          className={`v2-fan-card ${posClass} ${isActive ? 'is-active' : ''}`}
                          onClick={() => {
                            if (isActive) setInspectHeroId(row.hero.id)
                            else void selectHero(row.hero.id)
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              if (isActive) setInspectHeroId(row.hero.id)
                              else void selectHero(row.hero.id)
                            }
                          }}
                          title={isActive ? 'Klikkaa tarkastellaksesi korttia' : `Valitse aktiiviseksi: ${row.hero.name}`}
                        >
                          {isActive && ownInRound && <span className="v2-card-badge">PÖYDÄLLÄ</span>}
                          <MiniHeroCard card={printed} active={isActive} disabled={false} />
                        </div>
                      )
                    })}
                  </div>
                  {heroes.length > 3 && (
                    <button
                      type="button"
                      className="v2-fan-arrow"
                      aria-label="Seuraava kortti"
                      onClick={() => setHandOffset((v) => (v + 1) % heroes.length)}
                    >
                      ›
                    </button>
                  )}
                </div>
              )
            ) : (
              /* Battle Party Cards Row */
              round && round.slots.length > 0 ? (
                <div className="v2-battle-strip">
                  {round.slots.slice(0, 6).map((slot) => {
                    const liveHp = liveBattle?.hpBySlot.get(slot.id) ?? slot.startHp
                    const liveUlt = liveBattle?.ultBySlot.get(slot.id) ?? slot.startUlt
                    const isTurn = liveBattle?.activeActorId === slot.id && battling
                    const isOwn = slot.id === state?.ownSlotId
                    const basePrint = assembleCard(slot.draft, slot.condition)
                    const liveCard = {
                      ...basePrint,
                      condition: { ...basePrint.condition, hp: liveHp, maximum: slot.maxHp, ult: liveUlt },
                    }
                    return (
                      <div
                        key={slot.id}
                        className={`v2-battle-card ${isTurn ? 'is-turn' : ''} ${isOwn ? 'is-own' : ''} ${liveHp <= 0 ? 'is-ko' : ''}`}
                      >
                        {isTurn && <span className="v2-turn-badge">VUOROSSA</span>}
                        <MiniHeroCard card={liveCard} active={isTurn || isOwn} disabled />
                        <div className="v2-battle-card-bars">
                          <div className="v2-mini-hp"><i style={{ width: `${Math.max(0, Math.min(100, (liveHp / Math.max(1, slot.maxHp)) * 100))}%` }} /></div>
                          {liveCard.hasUltimate && (
                            <div className="v2-mini-ult"><i style={{ width: `${Math.max(0, Math.min(100, liveUlt))}%` }} /></div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="v2-hand-empty">
                  <strong>Pöytä on tyhjä</strong>
                  <small>Liity taisteluun Omat-välilehdeltä</small>
                </div>
              )
            )}
          </div>

          {/* Right Actions */}
          <div className="v2-dock-col is-right">
            <button
              type="button"
              className={`v2-dock-btn ${drawer === 'weapons' ? 'is-selected' : ''}`}
              disabled={requiresLogin || !activeDraft}
              onClick={() => setDrawer((d) => (d === 'weapons' ? null : 'weapons'))}
            >
              <span>⚔ Asekortit</span>
              {availableWeapons.length > 0 && <em>{availableWeapons.length}</em>}
            </button>
            <button
              type="button"
              className={`v2-dock-btn ${drawer === 'gear' ? 'is-selected' : ''}`}
              disabled={requiresLogin || !activeDraft}
              onClick={() => setDrawer((d) => (d === 'gear' ? null : 'gear'))}
            >
              <span>🛡 Varustekortit</span>
              {availableGear.length > 0 && <em>{availableGear.length}</em>}
            </button>
            {personalChests > 0 && (
              <button
                type="button"
                className="v2-dock-btn is-chest"
                disabled={busy}
                onClick={() => void openChests()}
              >
                <span>🎁 Avaa arkut ({personalChests}/3)</span>
              </button>
            )}
          </div>
        </div>
        </section>
      </DraggablePanelV2>

      {/* BOTTOM-RIGHT STATUS PILL + QUICK TOGGLES (draggable) */}
      <DraggablePanelV2
        id="statusBar"
        label="Tilapalkki"
        className="v2-status-anchor"
        origin="bottom right"
        editMode={layoutEditMode}
      >
        <div className="v2-status-pill" role="status">
          {recruiting && round
            ? `VALITSE KORTTI · ${seconds}s · ${round.slots.length} korttia pöydällä`
            : battling && round
              ? `⚙ KIERROS KÄYNNISSÄ · ${displayBossName}`
              : rewarding && round
                ? (round.winner === 'party' ? '🏆 VOITTO · Palkinnot jaettu' : `☠ ${displayBossName} selvisi`)
                : `✧ HILJAINEN AREENA · ${deadline ? remaining : '–:––'}`}
        </div>

        <div className="v2-quick-pills">
          <button
            type="button"
            className={`v2-qpill ${settings.showChat ? 'is-on' : ''}`}
            title={settings.showChat ? 'Piilota chat' : 'Näytä chat'}
            onClick={() => updateUiSettings({ showChat: !settings.showChat })}
          >
            💬
          </button>
          <button
            type="button"
            className={`v2-qpill ${settings.showCombatLog ? 'is-on' : ''}`}
            title={settings.showCombatLog ? 'Piilota taisteluloki' : 'Näytä taisteluloki'}
            onClick={() => updateUiSettings({ showCombatLog: !settings.showCombatLog })}
          >
            📜
          </button>
          <button
            type="button"
            className={`v2-qpill ${deckMode === 'battle' ? 'is-on' : ''}`}
            onClick={() => { setDeckMode('battle'); setLogFilter('all') }}
          >
            👥 Koko ryhmä ({round?.slots.length ?? 0})
          </button>
          <button
            type="button"
            className={`v2-qpill ${deckMode === 'own' ? 'is-on' : ''}`}
            onClick={() => { setDeckMode('own'); setLogFilter('own') }}
          >
            🛡 Oma hahmo ({ownLogCount})
          </button>
        </div>
      </DraggablePanelV2>

      {/* FULL CARD INSPECT LIGHTBOX */}
      {inspectedRow && (
        <div
          className="v2-inspect-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={inspectedRow.hero.name}
          onClick={(e) => { if (e.target === e.currentTarget) setInspectHeroId(null) }}
        >
          <div className="v2-inspect-shell">
            <HeroCard card={assembleCard(inspectedRow.draft, inspectedRow.condition)} fusion={0} target={inspectRef} />
            <div className="v2-inspect-actions">
              <button type="button" className="v2-btn-gold" onClick={() => { setInspectHeroId(null); onGoTo('workshop') }}>
                ✎ Muokkaa Korttipajassa
              </button>
              <button type="button" className="v2-btn-obsidian" onClick={() => setInspectHeroId(null)}>
                Sulje
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
