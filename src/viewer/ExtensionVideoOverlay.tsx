import { useEffect, useMemo, useRef, useState } from 'react'
import { assembleCard, elements, type PracticeTable, type RaidRound } from '../cards/card'
import {
  collection,
  freshCondition,
  GOLD_REPAIR_PER_USE,
  GOLD_SHOP_PER_USE,
  itemTier,
  rarity,
  readDraft,
  slots,
  starterDraft,
  weaponCards,
  type Draft,
  type Slot,
} from '../cards/equipment.mjs'
import { starterHero } from '../cards/heroes.mjs'
import { subscribeTable, useCatalogRevision, workshopFetch } from '../cards/practice'
import { isTwitchExtension, subscribeTwitchAuth } from '../cards/twitch'
import { usvavala } from '../cards/usvavala.mjs'
import { HeroCard, type AttachedCardItem } from './HeroCard'
import { loadCollection } from './playerProfile'
import './workshop.css'
import './extension-overlay.css'

type HeroRow = NonNullable<PracticeTable['heroes']>[number]

function buildSlotCards(draft: Draft): (AttachedCardItem | null)[] {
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
    }
  }
  for (const slot of slots) {
    const id = draft.parts[slot]
    if (!id) continue
    const item = collection.find((x) => x.id === id)
    if (!item) continue
    const t = itemTier(item.id)
    const extraStats = item as { vitality?: number; speed?: number; critical?: number; heal?: number }
    const extras = [
      item.attack ? `Hyökk. +${item.attack}` : '',
      item.shield ? `Suoja +${item.shield}` : '',
      extraStats.vitality ? `HP +${extraStats.vitality}` : '',
      extraStats.speed ? `Nopeus +${extraStats.speed}` : '',
      extraStats.critical ? `Kritti +${extraStats.critical}%` : '',
      extraStats.heal ? `Par. +${extraStats.heal}` : '',
    ].filter(Boolean)
    gearCards[slot] = {
      id: item.id,
      label: item.label,
      slotLabel: slot,
      elementLabel: elements[item.element]?.label ?? '',
      image: item.image,
      color: t.color,
      grade: rarity(item.id),
      tierLabel: t.label,
      attack: item.attack,
      shield: item.shield,
      summary: extras.join(' · ') || 'Varustekortti',
      lore: item.lore,
    }
  }
  return [weaponCard, ...slots.map((slot) => gearCards[slot] ?? null)]
}

function previewFixtures(): { heroes: HeroRow[]; gold: number; chests: number } {
  const sumu = usvavala[0]
  const halla = usvavala[usvavala.length - 1]
  const hero1 = { id: 'preview-sumu', name: sumu.name, tier: sumu.tier, prefix: 0, suffix: 0, skill: 'flame', affinity: sumu.affinity, packId: 'usvavala' }
  const hero2 = { id: 'preview-halla', name: halla.name, tier: halla.tier, prefix: 0, suffix: 0, skill: 'frost', affinity: halla.affinity, packId: 'usvavala' }
  const row1: HeroRow = {
    hero: hero1,
    draft: { ...starterDraft, player: 'Omaquu', weapon: 'blade', hero: hero1 },
    condition: { ...freshCondition, spent: 2 },
  }
  const row2: HeroRow = {
    hero: hero2,
    draft: { ...starterDraft, player: 'Omaquu', weapon: 'wand', hero: hero2 },
    condition: { ...freshCondition, spent: 0 },
  }
  return { heroes: [row1, row2], gold: 2.4, chests: 2 }
}

function TreasureChestIcon({ open = false }: { open?: boolean }) {
  return (
    <svg className="ext-chest-svg" viewBox="0 0 96 80" aria-hidden="true">
      <defs>
        <linearGradient id="extChestWood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9c5523" />
          <stop offset="55%" stopColor="#6b3412" />
          <stop offset="100%" stopColor="#3e1b08" />
        </linearGradient>
        <linearGradient id="extChestGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff2a8" />
          <stop offset="45%" stopColor="#f5b838" />
          <stop offset="100%" stopColor="#a66912" />
        </linearGradient>
        <radialGradient id="extChestGlow" cx="50%" cy="52%" r="48%">
          <stop offset="0%" stopColor="#fff7be" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#ffb830" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#ff8800" stopOpacity="0" />
        </radialGradient>
      </defs>
      {open && <ellipse cx="48" cy="40" rx="42" ry="30" fill="url(#extChestGlow)" />}
      {/* Base shadow */}
      <ellipse cx="48" cy="72" rx="34" ry="5.5" fill="rgba(0,0,0,0.52)" />
      {/* Chest lid */}
      <g className={open ? 'ext-chest-lid is-open' : 'ext-chest-lid'}>
        <path
          d="M14 34 C14 16, 26 11, 48 11 C70 11, 82 16, 82 34 Z"
          fill="url(#extChestWood)"
          stroke="#2b1205"
          strokeWidth="2.5"
        />
        <path d="M14 29 H82" stroke="url(#extChestGold)" strokeWidth="4" />
        <rect x="24" y="13" width="7" height="21" rx="2" fill="url(#extChestGold)" />
        <rect x="65" y="13" width="7" height="21" rx="2" fill="url(#extChestGold)" />
        <path d="M13 34 H83" stroke="url(#extChestGold)" strokeWidth="5.5" strokeLinecap="round" />
      </g>
      {/* Chest body */}
      <rect
        x="15"
        y="35"
        width="66"
        height="34"
        rx="6"
        fill="url(#extChestWood)"
        stroke="#2b1205"
        strokeWidth="2.5"
      />
      {/* Gold straps */}
      <rect x="24" y="35" width="7" height="34" fill="url(#extChestGold)" />
      <rect x="65" y="35" width="7" height="34" fill="url(#extChestGold)" />
      <rect x="15" y="62" width="66" height="6" rx="2.5" fill="url(#extChestGold)" />
      {/* Center lock plate */}
      <rect x="41" y="31" width="14" height="17" rx="3.5" fill="url(#extChestGold)" stroke="#3d2207" strokeWidth="1.8" />
      <circle cx="48" cy="39" r="2.4" fill="#2b1205" />
      <path d="M48 40 L46.6 45 H49.4 Z" fill="#2b1205" />
    </svg>
  )
}

export default function ExtensionVideoOverlay() {
  const isPreview = useMemo(() => new URLSearchParams(location.search).get('preview') === '1', [])
  const previewData = useMemo(() => (isPreview ? previewFixtures() : null), [isPreview])
  const catalogRevision = useCatalogRevision()
  const profile = useMemo(() => loadCollection().profile, [])
  const [twitchReady, setTwitchReady] = useState(!isTwitchExtension())
  useEffect(() => subscribeTwitchAuth(() => setTwitchReady(true)), [])

  const [collapsed, setCollapsed] = useState(false)
  const [overlayScale, setOverlayScale] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('pirstale.ext.scale'))
      return Number.isFinite(saved) && saved >= 0.6 && saved <= 1.3 ? saved : 1
    } catch { return 1 }
  })
  const adjustScale = (delta: number) => {
    setOverlayScale((prev) => {
      const next = Math.round(Math.max(0.6, Math.min(1.3, prev + delta)) * 100) / 100
      try { localStorage.setItem('pirstale.ext.scale', String(next)) } catch { /* ignore */ }
      return next
    })
  }
  const [connected, setConnected] = useState(isPreview)
  const [loaded, setLoaded] = useState(isPreview)
  const [heroes, setHeroes] = useState<HeroRow[]>(() => previewData?.heroes ?? [])
  const [activeId, setActiveId] = useState<string | null>(() => previewData?.heroes[0]?.hero.id ?? null)
  const [draft, setDraft] = useState<Draft>(() => previewData?.heroes[0]?.draft ?? starterDraft)
  const [condition, setCondition] = useState<typeof freshCondition | undefined>(() => previewData?.heroes[0]?.condition)
  const [missingHero, setMissingHero] = useState(false)
  const [gold, setGold] = useState(() => previewData?.gold ?? 0)
  const [personalChests, setPersonalChests] = useState(() => previewData?.chests ?? 0)
  const [round, setRound] = useState<RaidRound>()
  const [ownSlotId, setOwnSlotId] = useState<string | null>(null)
  const [queuePosition, setQueuePosition] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [repairMenuOpen, setRepairMenuOpen] = useState(false)
  const [chestOpening, setChestOpening] = useState(false)
  const [notice, setNotice] = useState('')
  const [fusion, setFusion] = useState(0)
  const cardRef = useRef<HTMLDivElement>(null)
  const noticeTimer = useRef<number>(0)

  function flashNotice(text: string) {
    setNotice(text)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 4800)
  }

  useEffect(() => {
    document.documentElement.classList.add('pirstale-ext-overlay-root')
    document.body.classList.add('pirstale-ext-overlay-root')
    return () => {
      document.documentElement.classList.remove('pirstale-ext-overlay-root')
      document.body.classList.remove('pirstale-ext-overlay-root')
      window.clearTimeout(noticeTimer.current)
    }
  }, [])

  function applyTableState(state: PracticeTable) {
    if (state.heroes) setHeroes(state.heroes)
    if (state.gold !== undefined) setGold(state.gold)
    if (state.personalChests !== undefined) setPersonalChests(state.personalChests)
    if (state.ownQueuePosition !== undefined) setQueuePosition(state.ownQueuePosition)
    if (state.ownSlotId !== undefined) setOwnSlotId(state.ownSlotId)
    if (state.round) setRound(state.round)
    if (state.active === null) {
      setMissingHero(true)
      setActiveId(null)
      setCondition(undefined)
    } else if (state.ownDraft && state.ownCondition) {
      setMissingHero(false)
      setActiveId(state.active ?? state.ownDraft.hero?.id ?? null)
      setDraft(state.ownDraft)
      setCondition(state.ownCondition)
    }
    setLoaded(true)
  }

  async function syncProfile() {
    if (isPreview) return
    const response = await workshopFetch('?profile=' + profile, { cache: 'no-store' })
    if (!response.ok) return
    const state: PracticeTable = await response.json()
    applyTableState(state)
  }

  useEffect(() => {
    if (isPreview) return
    let previousRoster = ''
    const unsubscribe = subscribeTable((table) => {
      setRound(table.round)
      const roster = [table.round?.id, table.round?.phase, table.queueLength].join('/')
      if (roster !== previousRoster) {
        previousRoster = roster
        if (twitchReady) void syncProfile().catch(() => {})
      }
    }, setConnected)
    return () => unsubscribe()
  }, [isPreview, profile, twitchReady])

  useEffect(() => {
    if (isPreview || !twitchReady) return
    void syncProfile().catch(() => {})
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void syncProfile().catch(() => {})
    }, 20000)
    return () => window.clearInterval(timer)
  }, [isPreview, profile, twitchReady, connected])

  const card = useMemo(() => assembleCard(draft, condition), [draft, condition, catalogRevision])
  const slotCards = useMemo(() => buildSlotCards(draft), [draft])
  const heroInfo = draft.hero ?? starterHero
  const activeIndex = Math.max(0, heroes.findIndex((h) => h.hero.id === (activeId ?? heroInfo.id)))
  const inRepairShop = card.condition.repairingRounds > 0
  const spentDurability = card.condition.infinite ? 0 : card.condition.spent
  const retired = missingHero || Boolean(!card.condition.infinite && card.condition.uses === 0)
  const needsRepair = Boolean(condition && !card.condition.infinite && spentDurability > 0 && !inRepairShop)
  const instantGoldCost = Math.round(Math.max(1, spentDurability) * GOLD_REPAIR_PER_USE * 100) / 100
  const shopGoldCost = Math.round(Math.max(1, spentDurability) * GOLD_SHOP_PER_USE * 100) / 100
  const alreadyInRound = Boolean(round?.phase === 'PLAY_CARD' && ownSlotId && round.slots.some((s) => s.id === ownSlotId))

  async function postAction(payload: object, query: string): Promise<PracticeTable> {
    const response = await workshopFetch(query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 409) await syncProfile()
    if (!response.ok || response.status === 204) throw new Error('Action rejected')
    const data: PracticeTable = await response.json()
    if (data.version !== 6) throw new Error('Unexpected version')
    return data
  }

  async function switchCard(step: number) {
    if (busy || heroes.length < 2) return
    const nextRow = heroes[(activeIndex + step + heroes.length) % heroes.length]
    if (!nextRow) return
    setRepairMenuOpen(false)
    if (isPreview) {
      setActiveId(nextRow.hero.id)
      setDraft(nextRow.draft)
      setCondition(nextRow.condition)
      return
    }
    if (!condition) return
    setBusy(true)
    try {
      const state = await postAction(
        { ...draft, profile, active: heroInfo.id, select: nextRow.hero.id, generation: condition.generation },
        '?select=1',
      )
      applyTableState(state)
    } catch {
      flashNotice('Kortin vaihto epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function handleSendToRaid() {
    if (busy || retired || inRepairShop) return
    if (isPreview) {
      setQueuePosition((q) => (q ? null : 1))
      flashNotice(queuePosition ? 'Jonopaikka peruttu.' : `${card.name} lähetetty raidiin!`)
      return
    }
    if (queuePosition) {
      setBusy(true)
      try {
        const next = await postAction({ profile, cancelQueue: true }, '?join=1')
        applyTableState(next)
        flashNotice('Jonopaikka peruttu.')
      } catch {
        flashNotice('Jonosta poistuminen epäonnistui.')
      } finally {
        setBusy(false)
      }
      return
    }
    const payload = readDraft(draft)
    if (!payload || !connected || !condition) return
    setBusy(true)
    try {
      const next = await postAction(
        { ...payload, profile, generation: condition.generation, nextBoss: round?.phase !== 'PLAY_CARD' },
        '?join=1',
      )
      applyTableState(next)
      flashNotice(
        next.ownQueuePosition
          ? `${card.name} jonossa (#${next.ownQueuePosition})`
          : `${card.name} lähetetty raidiin!`,
      )
    } catch {
      await syncProfile().catch(() => {})
      flashNotice('Raidiin liittyminen ei onnistunut nyt.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRepair(mode: 'gold_instant' | 'gold_shop') {
    if (busy || !needsRepair) return
    if (isPreview) {
      const cost = mode === 'gold_instant' ? instantGoldCost : shopGoldCost
      setGold((g) => Math.max(0, Math.round((g - cost) * 100) / 100))
      setCondition((c) => (c ? { ...c, spent: 0 } : c))
      setHeroes((rows) => rows.map((r) => (r.hero.id === activeId ? { ...r, condition: { ...r.condition, spent: 0 } } : r)))
      setRepairMenuOpen(false)
      setFusion((v) => v + 1)
      flashNotice(`${card.name} korjattu!`)
      return
    }
    if (!connected || !condition) return
    setBusy(true)
    try {
      const state = await postAction(
        { profile, mode, targetId: heroInfo.id, amount: spentDurability },
        '?repair=1',
      )
      applyTableState(state)
      setRepairMenuOpen(false)
      setFusion((v) => v + 1)
      flashNotice(
        mode === 'gold_instant'
          ? `🪙 ${card.name} korjattu heti!`
          : `🔧 ${card.name} lähetetty korjaamolle (-50%)!`,
      )
    } catch {
      flashNotice('Korjaus epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function handleOpenChests() {
    if (chestOpening || personalChests <= 0) return
    setChestOpening(true)
    if (isPreview) {
      window.setTimeout(() => {
        setPersonalChests(0)
        setGold((g) => Math.round((g + 1) * 100) / 100)
        setChestOpening(false)
        flashNotice('Avasit 2 arkkua: +1,00🪙 + Usvavala-pakka!')
      }, 650)
      return
    }
    try {
      const response = await workshopFetch('?open_personal_chests=1', {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
      })
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean
        count?: number
        items?: { label: string }[]
        error?: string
      } | null
      if (!response.ok || !body?.ok) {
        flashNotice(body?.error ?? 'Arkkuja ei voitu avata.')
      } else {
        const list = (body.items ?? []).map((i) => i.label).join(' + ')
        flashNotice(`Avasit ${body.count ?? 1} arkkua: ${list}!`)
        await syncProfile().catch(() => {})
      }
    } catch {
      flashNotice('Yhteysvirhe arkkujen avauksessa.')
    } finally {
      setChestOpening(false)
    }
  }

  const raidButtonLabel = inRepairShop
    ? `Korjaamolla (${card.condition.repairingRounds}k)`
    : retired
      ? 'Kortti hajonnut'
      : queuePosition
        ? `Jonossa (#${queuePosition}) · Peru`
        : alreadyInRound
          ? 'Kierroksella ✓'
          : round?.phase === 'PLAY_CARD'
            ? 'Lähetä raidiin'
            : 'Lähetä raidiin'

  if (collapsed) {
    return (
      <div className="ext-overlay-dock">
        <button
          type="button"
          className="ext-overlay-pill"
          onClick={() => setCollapsed(false)}
          aria-label="Näytä oma Pirstale-kortti"
        >
          <span>⚔️ Pirstale</span>
          {personalChests > 0 && (
            <span className="ext-pill-chest" title={`${personalChests} avaamatonta arkkua`}>
              📦 {personalChests}
            </span>
          )}
        </button>
      </div>
    )
  }

  return (
    <aside
      className="ext-overlay-dock"
      aria-label="Pirstale-kortti"
      style={{ transform: `scale(${overlayScale})` }}
    >
      <div className="ext-overlay-frame">
        <div className="ext-overlay-top">
          <button
            type="button"
            className="ext-overlay-hide"
            onClick={() => adjustScale(-0.1)}
            disabled={overlayScale <= 0.61}
            aria-label="Pienennä overlayta"
            title="Pienennä (−)"
          >
            −
          </button>
          <button
            type="button"
            className="ext-overlay-hide"
            onClick={() => adjustScale(0.1)}
            disabled={overlayScale >= 1.29}
            aria-label="Suurenna overlayta"
            title="Suurenna (+)"
          >
            +
          </button>
          <button
            type="button"
            className="ext-overlay-hide"
            onClick={() => setCollapsed(true)}
            aria-label="Piilota kortti"
            title="Piilota"
          >
            ✕
          </button>
        </div>

        {!loaded ? (
          <div className="ext-overlay-empty">Ladataan korttia…</div>
        ) : missingHero ? (
          <div className="ext-overlay-empty">
            <strong>Ei vielä hahmokorttia</strong>
            <span>Kirjoita chatissa <code>!claim</code> tai avaa pakka sivustolla.</span>
            <a
              className="ext-overlay-link"
              href="https://omaquu.github.io/pirstale/play/#shop"
              target="_blank"
              rel="noreferrer"
            >
              Avaa Pirstale ↗
            </a>
          </div>
        ) : (
          <>
            <div className="ext-overlay-card-row">
              {heroes.length > 1 && (
                <button
                  type="button"
                  className="ext-nav-arrow ext-nav-prev"
                  disabled={busy}
                  onClick={() => void switchCard(-1)}
                  aria-label="Edellinen hahmokortti"
                  title="Edellinen kortti"
                >
                  ‹
                </button>
              )}

              <div className="ext-overlay-card">
                <HeroCard card={card} slotCards={slotCards} fusion={fusion} target={cardRef} />
              </div>

              {heroes.length > 1 && (
                <button
                  type="button"
                  className="ext-nav-arrow ext-nav-next"
                  disabled={busy}
                  onClick={() => void switchCard(1)}
                  aria-label="Seuraava hahmokortti"
                  title="Seuraava kortti"
                >
                  ›
                </button>
              )}
            </div>

            <div className="ext-overlay-actions">
              <button
                type="button"
                className={`ext-btn-raid${alreadyInRound ? ' is-joined' : ''}${queuePosition ? ' is-queued' : ''}`}
                disabled={busy || (!isPreview && !connected) || retired || inRepairShop}
                onClick={() => void handleSendToRaid()}
              >
                {raidButtonLabel}
              </button>

              {!card.condition.infinite && (
                <button
                  type="button"
                  className={`ext-btn-repair${needsRepair ? ' needs-repair' : ''}`}
                  disabled={busy || inRepairShop || !needsRepair}
                  onClick={() => setRepairMenuOpen((v) => !v)}
                  title={
                    inRepairShop
                      ? `Korjaamolla (${card.condition.repairingRounds} kierrosta)`
                      : needsRepair
                        ? `Korjaa kesto (${card.condition.uses}/${card.condition.maxUses})`
                        : 'Kortin kesto on täynnä'
                  }
                >
                  {inRepairShop
                    ? `🔧 ${card.condition.repairingRounds}k`
                    : needsRepair
                      ? `⚒ Korjaa (${card.condition.uses}/${card.condition.maxUses})`
                      : '⚒ Täysi'}
                </button>
              )}
            </div>

            {repairMenuOpen && needsRepair && (
              <div className="ext-repair-drawer">
                <button
                  type="button"
                  className="ext-repair-opt"
                  disabled={busy || gold + 0.0001 < instantGoldCost}
                  onClick={() => void handleRepair('gold_instant')}
                  title="Heti pelattavissa"
                >
                  🪙 Heti ({instantGoldCost.toFixed(2)}🪙)
                </button>
                <button
                  type="button"
                  className="ext-repair-opt is-shop"
                  disabled={busy || gold + 0.0001 < shopGoldCost}
                  onClick={() => void handleRepair('gold_shop')}
                  title="-50% alennus, huilaa korjaamolla"
                >
                  🔧 -50% ({shopGoldCost.toFixed(2)}🪙)
                </button>
              </div>
            )}
          </>
        )}

        {notice && (
          <div className="ext-overlay-notice" role="status">
            {notice}
          </div>
        )}
      </div>

      {personalChests > 0 && (
        <button
          type="button"
          className={`ext-chest-button${chestOpening ? ' is-opening' : ''}`}
          disabled={chestOpening}
          onClick={() => void handleOpenChests()}
          aria-label={`Avaa ${personalChests} avaamatonta aarrearkkua`}
          title="Klikkaa avataksesi arkut!"
        >
          <span className="ext-chest-glow" aria-hidden="true" />
          <TreasureChestIcon open={chestOpening} />
          <span className="ext-chest-badge">{personalChests}/3</span>
          <span className="ext-chest-label">{chestOpening ? 'Avataan…' : 'Avaa arkku!'}</span>
        </button>
      )}
    </aside>
  )
}
