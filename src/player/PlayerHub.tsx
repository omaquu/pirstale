import { pirstaleLogo } from '../cards/artUrls'
import type { CasinoGame, Station } from './CasinoControls'
import { RoomStage } from './RoomStage'
import { CasinoLoading } from './casino/CasinoLoading'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { PracticeTable } from '../cards/card'
import { sameAppearance, type Appearance } from '../cards/appearance.mjs'
import { hasWorkshopAdminAccess, isBrowserLocalTable, subscribeTable, tableUrl, workshopFetch } from '../cards/practice'
import { playerSession } from './account'
import { getTwitchAuth, isTwitchExtension, subscribeTwitchAuth } from '../cards/twitch'
import { loadCollection, persist } from '../viewer/playerProfile'
import { BattleLog } from './BattleLog'
import BattleBackdrop from './BattleBackdrop'
import { AccountMenu } from './AccountMenu'
import { useVaultNotice, type VaultSection } from './vaultNotice'
import { maxUsesForTier } from '../cards/equipment.mjs'
import { packRelease } from '../cards/packRelease.mjs'
import { Arena, PlayerInventory } from './RaidLobby'
import { StudioTopBar } from '../shared/StudioTopBar'
import { activeSlotMultiplier, initialSlotSymbols, type SlotResult, type SlotSymbol } from './slotMachine.mjs'
import { useCasinoSlotConfig } from './casino/casinoHallSettings'
import { isMusicMuted, setCasinoMusic, subscribeMusicMuted, toggleMusicMuted } from './casino/casinoSounds'
import { effectiveClawGrabChance, normalizeClawRules } from './arcadeMachines.mjs'
import type { ClawAttemptVisual, WheelSpinVisual } from './casino/ArcadeSplats'
import { AuctionHouse, gold, packName, type Listing, type MarketAction as Action, type MarketLogEntry, type MirellaQuestBoard, type ShopStock, type MerchantCard } from './MarketScenes'
import MerchantRoom from './MerchantRoom'
import { RouletteControls } from './RouletteControls'
import { rouletteChipCents, rouletteColor } from './roulette.mjs'
import { BattleHudV2 } from './BattleHudV2'
import { useKatkoNavigation } from './katko-frame'
import { DraggablePanelV2 } from './DraggablePanelV2'
import { PlayerChatBox } from './PlayerChatBox'
import { UiSettingsModal } from './UiSettingsModal'
import { PirstaleCoinIcon } from './PirstaleCoinIcon'
import { DepthParallaxBackdrop } from './DepthParallaxBackdrop'
import { resetPanelOffsets, updateUiSettings, useUiSettings } from './uiSettings'
import './player.css'
import './rooms.css'
import './uiV2.css'
import './roomsV2.css'
import './mobileRooms.css'

type Tab = 'battle' | 'hideout' | 'workshop' | 'inventory' | 'binder' | 'market' | 'shop' | 'slots' | 'log' | 'wiki'
type EconomyResult = Action & Partial<SlotResult> & {
  cardName?: string; bidCoins?: number; holdable?: boolean; held?: boolean[]; won?: boolean; reel?: 'x2' | 'miss'; stake?: number; doubleCents?: number
  costCoins?: number; grabbed?: boolean; reward?: { kind: 'coin' | 'usvavala' | 'weapons' | 'equipment'; packId?: string; label?: string; coins?: number } | null
  targetX?: number; targetZ?: number; boostMultiplier?: number; grabChancePercent?: number
  sectorIndex?: number; multiplier?: number; label?: string; shortLabel?: string; jackpot?: boolean; payoutCents?: number; betCoins?: number; payoutCoins?: number
  rewardLabel?: string; questTitle?: string; isMirellaSpecial?: boolean; mysteryReveal?: boolean; globalWin?: boolean
}
type PlayerState = PracticeTable & {
  requestedProfile?: string
  marketListings?: Listing[]
  cardRequests?: import('./auction/RequestBoard').CardRequest[]
  marketLog?: MarketLogEntry[]
  economyResult?: EconomyResult
  shopStock?: ShopStock
  merchantCards?: MerchantCard[]
  merchantResetsAt?: number
  merchantStockKeys?: string[]
  merchantStockCounts?: Record<string, number>
  merchantGearBought?: Record<string, number>
  merchantQuests?: MirellaQuestBoard
  mirellaDiscountPercent?: number
  slotHold?: { symbols: SlotSymbol[] } | null
  slotDouble?: { cents: number; rounds: number } | null
  isAdmin?: boolean
}

const tabs: Record<Tab, [string, string]> = {
  battle: ['Taistelu', '⚔'], hideout: ['Kätkö', '🏕'], workshop: ['Korttipaja', '✎'], inventory: ['Varasto', '▤'], binder: ['Keräilykortit', '📖'], shop: ['Kauppa', '✦'],
  market: ['Huutokauppa', '⚖'], slots: ['Kasino', '❖'], log: ['Loki', '📜'], wiki: ['Peliwiki', '▤'],
}
const basePath = import.meta.env.BASE_URL
const streamDemo = import.meta.env.VITE_STREAM_DEMO === '1'
const availableTab = (name:string) => (!streamDemo || ['battle','hideout','workshop','inventory','binder','shop','log','wiki'].includes(name)) && (name !== 'workshop' || !isTwitchExtension())
const GameWiki = lazy(() => import('./GameWiki'))
const PlayerAvatarEditor = lazy(() => import('./PlayerAvatarEditor'))
const Katko43 = lazy(() => import('./Katko43'))
const CardBinder = lazy(() => import('./CardBinder'))
const ActivityLog = lazy(() => import('./ActivityLog'))
const Workshop = lazy(() => import('../viewer/Workshop'))
const WorkshopV2 = lazy(() => import('../viewer/WorkshopV2'))
const VaultV2 = lazy(() => import('./VaultV2'))
const CardBinderV2 = lazy(() => import('./CardBinderV2'))

function activeTab(): Tab {
  const name = location.hash.slice(1).split('/')[0]
  return Object.hasOwn(tabs, name) && availableTab(name) ? name as Tab : 'battle'
}

function goTo(tab: Tab) {
  location.hash = tab
}

function resultText(result: EconomyResult) {
  if (result.kind === 'request_card') return 'Pyyntö julkaistu. Tarjouksesi on varattu.'
  if (result.kind === 'fill_request') return 'Kauppa toteutui. Tarkemmat tiedot löytyvät lokista.'
  if (result.kind === 'cancel_request') return 'Pyyntö peruttu. Varaus palautettu.'
  const pack = result.cardName ?? packName(result.packId) ?? 'Tuote'
  if (result.kind === 'roulette') {
    const color = result.number === undefined ? '' : { red: 'punainen', black: 'musta', green: 'vihreä' }[rouletteColor(result.number)]
    return `Kuula osui numeroon ${result.number} ${color}. ${result.goldWon ? `Pöytä maksoi ${gold(result.goldWon)}.` : 'Panos meni pöydälle.'}`
  }
  if (result.kind === 'sell') return `Mirella osti kortin ${pack}. Sait ${gold(result.goldWon ?? 0)}.`
  if (result.kind === 'resale') return `${pack} lisättiin varastoosi.`
  if (result.kind === 'merchant_quest') {
    if (result.globalWin) return `🌍 Voitit globaalin Mirellan haasteen nopeimpana! Palkinto (${result.rewardLabel ?? pack}) lisättiin varastoosi!`
    return result.mysteryReveal
      ? `🔮 Mysteerikortista paljastui: ${result.rewardLabel ?? pack}! Kortti lisättiin varastoosi.`
      : `Mirellan tehtävä suoritettu! Palkinto (${result.rewardLabel ?? pack}) lisättiin varastoosi.`
  }
  if (result.kind === 'discount') return 'Alennus tallennettiin.'
  if (result.kind === 'shop' || result.kind === 'buy') return `${pack} lisättiin varastoosi.`
  if (result.kind === 'bid') return `Tarjous tehty kohteesta ${pack} (${gold(result.bidCoins ?? 0)}).`
  if (result.kind === 'list') return `${pack} listattiin huutokauppaan.`
  if (result.kind === 'cancel') return `${pack} palautettiin varastoosi.`
  if (result.kind === 'double') return result.won
    ? `Tuplaus osui! Voitto kasvoi ${gold((result.stake ?? 0) * 2)}.`
    : `Tuplaus ei osunut. Menetit ${gold(result.stake ?? 0)}.`
  if (result.kind === 'claw') return result.grabbed && result.reward
    ? `🦾 Koura nappasi palkinnon: ${result.reward.label ?? 'Palkinto'}!`
    : '🦾 Koura lipsahti tyhjin käsin!'
  if (result.kind === 'wheel') return (result.multiplier ?? 0) > 1
    ? `🎡 Onnenpyörä osui sektoriin ${result.label}! Voitit ${gold(result.payoutCoins ?? 0)}!`
    : result.multiplier === 1
      ? `🎡 Onnenpyörä osui sektoriin 1× — sait omat takaisin (${gold(result.payoutCoins ?? 0)})!`
      : `🎡 Onnenpyörä osui sektoriin 0× — menetit ${gold(result.betCoins ?? 0)}.`
  if (result.prize === 'gold') return `${result.comboLabel ? `Erikombo (${result.comboLabel})! ` : ''}Voitit ${gold(result.goldWon ?? 0)}.${result.doubleCents ? ' Voit tuplata voiton.' : ''}${result.holdable ? ' Voit myös lukita keloja!' : ''}`
  if (result.prize === 'equipment') return 'Voitit varustepakan.'
  if (result.prize === 'weapons') return 'Voitit asepakan.'
  if (result.prize === 'hero') return `Voitit pakan ${pack}.`
  return 'Tällä kierroksella ei tullut voittoa.'
}

export default function PlayerHub() {
  const [save, setSave] = useState(() => {
    const profile = loadCollection()
    persist(profile)
    return profile
  })
  const uiSettings = useUiSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [layoutEditMode, setLayoutEditMode] = useState(false)
  const [katkoUtilities, setKatkoUtilities] = useState(false)
  const [roomMenu, setRoomMenu] = useState(false)
  const [v2RoomChatOpen, setV2RoomChatOpen] = useState(false)
  const extension = isTwitchExtension()
  const useV2Ui = !extension
  const [ready, setReady] = useState(() => !extension || !!getTwitchAuth())
  const [liveState, setState] = useState<PlayerState>()
  // Keep accepting profile updates behind the same view for the header, coin tray,
  // inventory badges and machine. A receipt supplies targets, not a reveal time.
  const [reelPlay, setReelPlay] = useState<{
    kind: 'spin' | 'double'
    before: PlayerState
    holds?: boolean[]
    onStop?: (show?: boolean) => void
  }>()
  const state = reelPlay?.before ?? liveState
  const profileReads = useRef({ issued: 0, applied: 0 })
  const [table, setTable] = useState<PracticeTable>()
  const [connected, setConnected] = useState(false)
  const round = table?.round
  const [battleView, setBattleView] = useState<'arena' | 'avatar'>(() =>
    location.hash === '#battle/hahmo' ? 'avatar' : 'arena',
  )
  const [auctionVisible, setAuctionVisible] = useState(false)
  const [auctionShot, setAuctionShot] = useState<'browse' | 'sell' | 'own' | 'inspect'>('browse')
  const [auctionHallView, setAuctionHallView] = useState(false)
  const [vaultShot, setVaultShot] = useState<VaultSection>('heroes')
  const [savingAppearance, setSavingAppearance] = useState(false)
  const appearanceWrite = useRef({ pending: false, version: 0 })
  const [stageFailed, setStageFailed] = useState(false)
  const [rouletteNumber,setRouletteNumber] = useState<number>()
  const [rouletteChips, setRouletteChips] = useState<string[]>([])
  const [rouletteWin, setRouletteWin] = useState<{ gold: number; at: number }>()
  const [rolling, setRolling] = useState(false)
  const [station, setStation] = useState<Station | null>(null)
  const [casinoReady, setCasinoReady] = useState(false)
  // The loading screen stays until the scene has drawn and every file is in; then the intro glides in.
  const [casinoLoaded, setCasinoLoaded] = useState(false)
  const [tab, setTab] = useState(activeTab)
  const { ref: navRef, logo } = useKatkoNavigation(tab, uiSettings, v2RoomChatOpen)
  useEffect(() => {
    setRoomMenu(false)
    setKatkoUtilities(false)
    if (tab !== 'hideout' && window.matchMedia('(max-width: 1024px)').matches) {
      navRef.current?.closest('.player-hub')?.scrollTo(0, 0)
    }
  }, [tab, navRef])
  useEffect(() => {
    if (!roomMenu) return
    const outside = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setRoomMenu(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setRoomMenu(false)
      navRef.current?.querySelector<HTMLButtonElement>('.mobile-room-toggle')?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [roomMenu, navRef])
  function resetLayout() {
    if (tab === 'hideout') {
      logo.onMove({ x: 0, y: 0 })
      const iframe = document.querySelector<HTMLIFrameElement>('.katko43-frame')
      if (iframe) iframe.contentWindow?.postMessage({type:'katko-layout-reset'},location.origin)
    }
    resetPanelOffsets()
  }
  useEffect(() => {
    if (tab !== 'market' || auctionVisible) return
    const timer = window.setTimeout(() => setAuctionVisible(true), 650)
    return () => clearTimeout(timer)
  }, [tab, auctionVisible])
  const { unread: unreadLoot, unreadIds: unreadLootIds, recentNewIds: recentVaultNewIds } = useVaultNotice(state, save, tab === 'inventory' ? vaultShot : undefined)
  const activitySeenKey = `pirstale.activity.seen.${save.profile}`
  const [activitySeenAt, setActivitySeenAt] = useState<number>(() => {
    try { return Number(localStorage.getItem(`pirstale.activity.seen.${save.profile}`)) || 0 } catch { return 0 }
  })
  const [logOpenedPrevSeenAt, setLogOpenedPrevSeenAt] = useState<number>(activitySeenAt)
  const unreadActivityCount = (state?.activityLog ?? []).filter((e) => e.offline && e.at > activitySeenAt).length
  useEffect(() => {
    const latest = state?.activityLog?.[0]?.at ?? 0
    if (tab === 'log' && latest > activitySeenAt) {
      setLogOpenedPrevSeenAt(activitySeenAt)
      setActivitySeenAt(latest)
      try { localStorage.setItem(activitySeenKey, String(latest)) } catch { /* ignore */ }
    }
  }, [tab, state?.activityLog, activitySeenAt, activitySeenKey])
  const trading = tab === 'market' || tab === 'shop'
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const tradingNow = useRef(false)
  const [retry, setRetry] = useState<{ request: Action & { action: string }; onCommitted?: () => void } | null>(null)
  const [spin, setSpin] = useState<EconomyResult>()
  const spinning = reelPlay?.kind === 'spin'
  const [holds, setHolds] = useState([false, false, false])
  const [spinResult, setSpinResult] = useState<{ prize: string; goldWon?: number; at: number }>()
  const doubling = reelPlay?.kind === 'double'
  // Changing stations keeps the machine mounted. Leaving the room or losing
  // the scene removes the animation, so do not wait for a frame that cannot run.
  useEffect(() => {
    if (tab !== 'slots' || stageFailed || !casinoReady) reelPlay?.onStop?.(tab === 'slots')
  }, [tab, stageFailed, casinoReady, reelPlay])
  const [doubleReel, setDoubleReel] = useState<'x2' | 'miss'>()
  const [clawAttempt, setClawAttempt] = useState<ClawAttemptVisual | null>(null)
  const [clawReveal, setClawReveal] = useState<{
    id: string
    grabbed: boolean
    reward?: EconomyResult['reward']
    boostMultiplier?: number
  } | null>(null)
  const [wheelSpin, setWheelSpin] = useState<WheelSpinVisual | null>(null)
  const [wheelBetCoins, setWheelBetCoins] = useState(1)
  const [liveDrop, setLiveDrop] = useState<{ id: string; phase: string; name?: string; endsAt: number; entries?: number; packKind?: 'usvavala' | 'weapons' | 'equipment'; packLabel?: string; topRolls?: { name: string; roll: number }[]; reward?: { kind?: string; label?: string; winners?: number; shareCents?: number } | null } | null>(null)
  const [dropSkewMs, setDropSkewMs] = useState(0)
  const [dropNow, setDropNow] = useState(() => Date.now())
  const [claimedDropId, setClaimedDropId] = useState<string | null>(null)
  const [claimingDrop, setClaimingDrop] = useState(false)
  const [boostNow, setBoostNow] = useState(() => Date.now())
  const musicMuted = useSyncExternalStore(subscribeMusicMuted, isMusicMuted, isMusicMuted)
  const slotConfig = useCasinoSlotConfig()

  useEffect(() => {
    if (extension) return
    if (tab !== 'slots') setCasinoMusic(tab === 'binder' ? 'inventory' : tab === 'log' ? 'wiki' : tab)
  }, [tab, extension])
  useEffect(() => () => {
    if (!extension) setCasinoMusic(undefined)
  }, [extension])
  const activeBoost = activeSlotMultiplier(
    slotConfig.slotBoost,
    boostNow,
    table?.lastRaidWinAt ?? state?.lastRaidWinAt ?? slotConfig.lastRaidWinAt,
  )

  useEffect(() => {
    if (activeBoost.multiplier <= 1) return
    const t = window.setInterval(() => setBoostNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [activeBoost.multiplier])

  useEffect(() => subscribeTwitchAuth(() => setReady(true)), [])
  useEffect(() => subscribeTable(setTable, setConnected), [])
  useEffect(() => {
    const changed = () => {
      setTab(activeTab())
      setBattleView(location.hash === '#battle/hahmo' ? 'avatar' : 'arena')
      setStation(null)
      setCasinoReady(false)
      setCasinoLoaded(false)
      setStageFailed(false)
      setAuctionShot('browse')
      setAuctionVisible(false)
      setVaultShot('heroes')
      setMessage('')
      setRouletteChips([])
    }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])

  const CONNECTION_ERROR_MSG = 'Yhteys pelaajaprofiiliin katkesi. Yritetään uudelleen.'

  const readPlayerState = useCallback(async (signal?: AbortSignal) => {
    const guestLocked = !playerSession() && !extension && !isBrowserLocalTable()
    const query = guestLocked
      ? (trading ? '?market=1' : '?snapshot=1')
      : `?profile=${save.profile}${trading ? '&market=1' : ''}`
    const timeoutSignal = AbortSignal.timeout(9000)
    const fetchSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal
    const response = await workshopFetch(query, { signal: fetchSignal })
    if (response.status === 403 && (await response.json().catch(() => null))?.error === 'player_banned') {
      throw new Error('player_banned')
    }
    if (!response.ok) throw new Error(String(response.status))
    const data: PlayerState = await response.json()
    return { ...data, requestedProfile: guestLocked ? undefined : save.profile }
  }, [save.profile, trading, extension])

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (!ready || appearanceWrite.current.pending) return
    const version = appearanceWrite.current.version
    const read = ++profileReads.current.issued
    const data = await readPlayerState(signal)
    if (!signal?.aborted && appearanceWrite.current.version === version && read > profileReads.current.applied) {
      profileReads.current.applied = read
      setState(data)
      setMessage((cur) => cur === CONNECTION_ERROR_MSG ? '' : cur)
    }
  }, [ready, readPlayerState])

  useEffect(() => {
    if (!connected) return
    const controller = new AbortController()
    const update = () => void refresh(controller.signal).catch(error => {
      if (controller.signal.aborted) return
      if (error instanceof Error && error.message === 'player_banned') {
        setState(undefined)
        setMessage('Tämän pelaajatilin pelioikeus on estetty.')
      } else setMessage(CONNECTION_ERROR_MSG)
    })
    const onWake = () => {
      if (document.visibilityState !== 'hidden') update()
    }
    update()
    const timer = window.setInterval(update, tab === 'market' ? 3500 : 5000)
    window.addEventListener('pirstale:inventory', update)
    window.addEventListener('online', onWake)
    document.addEventListener('visibilitychange', onWake)
    return () => {
      controller.abort()
      clearInterval(timer)
      window.removeEventListener('pirstale:inventory', update)
      window.removeEventListener('online', onWake)
      document.removeEventListener('visibilitychange', onWake)
    }
  }, [connected, refresh, round?.id, round?.phase, round?.slots.length, table?.rules?.revision, tab])

  const bgAutoJoinRef = useRef<{ busy: boolean; lastAt: number }>({ busy: false, lastAt: 0 })
  useEffect(() => {
    if (!connected || tab === 'battle' || !state?.ownDraft || !state.ownCondition) return
    let enabled = false
    try { enabled = localStorage.getItem(`pirstale:autoSend:${save.profile}`) === '1' } catch {}
    if (!enabled) return
    const cond = state.ownCondition
    const tierMax = maxUsesForTier(state.ownDraft.hero?.tier ?? 0)
    if ((cond.repairingRounds ?? 0) > 0 || (Number.isFinite(tierMax) && (cond.spent ?? 0) >= tierMax)) return
    const curRound = table?.round ?? state.round
    if (curRound?.phase === 'PLAY_CARD' && curRound.bossId === 'jackpot') return
    const alreadyIn = Boolean(curRound && state.ownSlotId && curRound.slots.some((s) => s.id === state.ownSlotId))
    if (curRound?.phase === 'PLAY_CARD' && alreadyIn) return
    const wantQueueOnly = !curRound || curRound.phase !== 'PLAY_CARD' || curRound.slots.length >= 12
    if (wantQueueOnly && state.ownQueuePosition) return
    const nowMs = Date.now()
    if (bgAutoJoinRef.current.busy || nowMs - bgAutoJoinRef.current.lastAt < 4000) return
    bgAutoJoinRef.current = { busy: true, lastAt: nowMs }
    const read = ++profileReads.current.issued
    void workshopFetch('?join=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...state.ownDraft,
        profile: save.profile,
        generation: cond.generation,
        nextBoss: wantQueueOnly,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((next) => {
        if (next && read > profileReads.current.applied) {
          profileReads.current.applied = read
          setState((prev) => ({ ...(prev ?? {}), ...next, requestedProfile: save.profile } as PlayerState))
        }
      })
      .catch(() => {})
      .finally(() => { bgAutoJoinRef.current.busy = false })
  }, [connected, tab, state?.ownDraft, state?.ownCondition, state?.ownSlotId, state?.ownQueuePosition, table?.round, save.profile])

  useEffect(() => {
    if (!connected || tab !== 'battle') return
    let alive = true
    const pollDrop = async () => {
      try {
        const res = await fetch(`${tableUrl}?drops=1`, { cache: 'no-store' })
        if (!res.ok || !alive) return
        const data = await res.json()
        if (!alive) return
        if (typeof data?.now === 'number') setDropSkewMs(data.now - Date.now())
        setLiveDrop(data?.drop ?? null)
      } catch {}
    }
    void pollDrop()
    const pollTimer = window.setInterval(() => { void pollDrop() }, 2500)
    const tickTimer = window.setInterval(() => setDropNow(Date.now()), 500)
    return () => { alive = false; clearInterval(pollTimer); clearInterval(tickTimer) }
  }, [connected, tab])

  async function claimLiveDrop() {
    if (!liveDrop || claimingDrop || claimedDropId === liveDrop.id) return
    setClaimingDrop(true)
    try {
      const res = await workshopFetch('?claim_drop=1', { method: 'POST' })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setMessage(data?.error || 'Kirjaudu sisään heittääksesi noppaa (!roll).')
        return
      }
      setClaimedDropId(liveDrop.id)
      if (data?.drop) setLiveDrop(data.drop)
      const rolledNum = typeof data?.roll === 'number' ? data.roll : null
      setMessage(
        data?.alreadyClaimed
          ? (rolledNum ? `Olet jo heittänyt nopan (🎲 ${rolledNum})!` : 'Olet jo mukana tässä nopanheitossa!')
          : (rolledNum ? `🎲 Heitit nopan: ${rolledNum}!` : '🎲 Osallistuit korttipakan nopanheittoon!'),
      )
    } catch {
      setMessage('Yhteysvirhe nopanheitossa.')
    } finally {
      setClaimingDrop(false)
    }
  }

  const inventory = state?.heroPackInventory ?? {}
  const balance = state?.gold ?? 0
  const currentRound = round ?? state?.round

  useEffect(() => {
    if (tab !== 'market') return
    const reveal = window.setTimeout(() => setAuctionVisible(true), 3900)
    return () => window.clearTimeout(reveal)
  }, [tab])

  async function send(query: string, payload: Record<string, unknown>) {
    const response = await workshopFetch(query, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, profile: save.profile }),
      signal: payload.kind === 'spin' || payload.kind === 'double' ? AbortSignal.timeout(15000) : undefined,
    })
    if (!response.ok) throw new Error(String(response.status))
    return await response.json() as PlayerState
  }

  async function saveAppearance(appearance: Appearance | undefined, expected: Appearance | undefined) {
    if (appearanceWrite.current.pending || !state?.ownDraft || !state.ownCondition) throw new Error('409')
    const generation = state.ownCondition.generation
    const active = state.active
    appearanceWrite.current.pending = true
    appearanceWrite.current.version++
    setSavingAppearance(true)
    try {
      // Older API builds use the full current draft through the regular PUT path.
      const current = await readPlayerState()
      if (current.active !== active || !current.ownDraft || current.ownCondition?.generation !== generation ||
        (!sameAppearance(current.ownDraft.appearance, expected) && !sameAppearance(current.ownDraft.appearance, appearance))) {
        setState(current)
        throw new Error('409')
      }
      const response = await workshopFetch('?appearance=1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...current.ownDraft, profile: save.profile, generation, appearance: appearance ?? null, expectedAppearance: expected }),
      })
      if (!response.ok) {
        if (response.status === 409) await readPlayerState().then(setState).catch(() => {})
        throw new Error(String(response.status))
      }
      const result: PlayerState = await response.json()
      const updated = result.ownDraft ? { ...result, requestedProfile: save.profile } : await readPlayerState()
      setState(updated)
      if (!updated.ownDraft || updated.active !== active || updated.ownCondition?.generation !== generation ||
        !sameAppearance(updated.ownDraft.appearance, appearance)) throw new Error('409')

      const local = loadCollection()
      if (local.profile === save.profile && (local.draft.hero?.id ?? 'starter') === active && (local.generation ?? 1) === generation) {
        persist({ ...local, draft: { ...local.draft, appearance: updated.ownDraft.appearance } })
      }
    } finally {
      appearanceWrite.current.pending = false
      setSavingAppearance(false)
    }
  }

  async function trade(action: Action & { action?: string }, onCommitted?: () => void) {
    if (tradingNow.current || !state) return
    tradingNow.current = true
    const request = { ...action, action: action.action ?? crypto.randomUUID() }
    setBusy(true)
    const { kind } = action
    const isSpin = kind === 'spin'
    const isRoulette = kind === 'roulette'
    const isDouble = kind === 'double'
    const reel = isSpin || isDouble ? { kind, before: state, holds: action.hold } : undefined
    if (reel) {
      setMessage('')
      setSpinResult(undefined)
      setReelPlay(reel)
    }
    if (isRoulette) setRolling(true)
    try {
      const pause = (reel || isRoulette) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? new Promise<void>((resolve) => window.setTimeout(resolve, isRoulette ? 950 : 1250))
        : undefined
      let announce = true
      let next: PlayerState
      try {
        next = await send('?economy=1', request)
        if (reel) {
          if (!Number.isFinite(next.gold) || next.economyResult?.kind !== kind || (isDouble && !next.economyResult.reel)) {
            throw new Error('Missing reel receipt')
          }
          // Reads started before the receipt must not overwrite it after landing.
          profileReads.current.applied = profileReads.current.issued
        } else await pause
        setState((previous) => ({ ...previous, ...next, ...(next.active === null ? { ownDraft: undefined, ownCondition: undefined } : {}) }))
        if (reel) {
          await pause
          if (isSpin) setSpin(next.economyResult)
          setDoubleReel(isDouble ? next.economyResult?.reel : undefined)
        }
      } catch (error) {
        // A dropped reply may already have committed. Resync under the cover of the moving drums.
        if (reel) void refresh().catch(() => {})
        throw error
      } finally {
        // Even a rejected request can have moving reels. Each pull gets its own
        // one-shot resolver, so an old frame can never finish the next pull.
        if (reel) {
          announce = await new Promise<boolean>(resolve => {
            setReelPlay({ ...reel, onStop: (show = true) => resolve(show) })
          })
        }
      }
      setRetry(null)
      if (next.economyResult?.kind === kind) onCommitted?.()
      window.dispatchEvent(new Event('pirstale:inventory'))
      if (next.economyResult) {
        if (action.kind === 'claw') {
          const startedAt = Date.now()
          const attempt: ClawAttemptVisual = {
            id: request.action,
            startedAt,
            revealAt: startedAt + 4200,
            endsAt: startedAt + 6800,
            grabbed: Boolean(next.economyResult.grabbed),
            reward: next.economyResult.reward ?? null,
            targetX: next.economyResult.targetX ?? 0.12,
            targetZ: next.economyResult.targetZ ?? 0.05,
          }
          setClawReveal(null)
          setClawAttempt(attempt)
          window.setTimeout(() => {
            setMessage(resultText(next.economyResult!))
            setClawReveal({
              id: attempt.id,
              grabbed: attempt.grabbed,
              reward: attempt.reward,
              boostMultiplier: next.economyResult?.boostMultiplier,
            })
          }, 4200)
          window.setTimeout(() => setClawAttempt(cur => cur?.id === attempt.id ? null : cur), 7200)
          window.setTimeout(() => setClawReveal(cur => cur?.id === attempt.id ? null : cur), 8800)
        } else if (action.kind === 'wheel') {
          const startedAt = Date.now()
          const spinVis: WheelSpinVisual = {
            id: request.action,
            startedAt,
            revealAt: startedAt + 4600,
            endsAt: startedAt + 7200,
            sectorIndex: next.economyResult.sectorIndex ?? 0,
            multiplier: next.economyResult.multiplier ?? 0,
            label: next.economyResult.label ?? '0×',
            shortLabel: next.economyResult.shortLabel,
            jackpot: next.economyResult.jackpot,
            betCents: next.economyResult.betCents ?? 100,
            payoutCents: next.economyResult.payoutCents ?? 0,
          }
          setWheelSpin(spinVis)
          window.setTimeout(() => setMessage(resultText(next.economyResult!)), 4600)
          window.setTimeout(() => setWheelSpin(cur => cur?.id === spinVis.id ? null : cur), 7600)
        } else if (announce) {
          setMessage(resultText(next.economyResult))
        }
        if (action.kind === 'spin') {
          setHolds([false, false, false])
          setSpinResult({ prize: next.economyResult.prize ?? 'loss', goldWon: next.economyResult.goldWon, at: performance.now() })
        }
        if (isDouble) {
          setSpinResult({ prize: next.economyResult.won ? 'gold' : 'loss', at: performance.now() })
        }
        if (isRoulette) {
          setRouletteNumber(next.economyResult.number)
          setRouletteChips([])
          if (next.economyResult.goldWon) setRouletteWin({ gold: next.economyResult.goldWon, at: performance.now() })
        }
      }
      if (trading) void refresh().catch(() => {})
    } catch (error) {
      const status = Number((error as Error).message)
      if (status >= 400 && status < 500) {
        setRetry(null)
        setMessage(status === 409 ? 'Tarkista saldo, varasto tai ilmoituksen tila.' : 'Toimintoa ei voitu tehdä.')
        if (trading || isRoulette) void refresh().catch(() => {})
      } else {
        setRetry({ request, onCommitted })
        setMessage('Vastaus katkesi. Tarkista saman tapahtuman tulos uudelleen.')
      }
    } finally {
      tradingNow.current = false
      setBusy(false)
      if (reel) setReelPlay(undefined)
      if (isRoulette) setRolling(false)
    }
  }

  const updating = !!state && state.rules?.packRelease !== packRelease
  const blocked = busy || !state || !!retry || updating
  const legacySymbol = spin?.prize === 'gold' || spin?.prize === 'equipment' || spin?.prize === 'weapons' || spin?.prize === 'hero' ? spin.prize : undefined
  const reels = spin?.symbols ?? state?.slotHold?.symbols ?? (legacySymbol ? Array<SlotSymbol>(3).fill(legacySymbol) : initialSlotSymbols)
  // A real-machine hold: after a losing spin, lock one or two reels for the next pull.
  const canHold = !spinning && (spin ? spin.holdable === true : Boolean(state?.slotHold?.symbols))
  const heldReels = canHold ? holds : spinning && reelPlay.holds ? reelPlay.holds : [false, false, false]
  const holding = canHold && heldReels.some(Boolean)
  // Tuplaus: after a gold win in the Casino, stake it on the fourth reel at even odds.
  const doubleOffer = state?.slotDouble
  const canDouble = !spinning && !doubling && Boolean(doubleOffer) && balance * 100 >= (doubleOffer?.cents ?? Infinity)
  const doubleStake = doubleOffer ? doubleOffer.cents / 100 : undefined
  const toggleHold = (reel: number) => setHolds(current => {
    const next = current.map((held, index) => index === reel ? !held : held)
    return next.filter(Boolean).length > 2 ? current : next
  })
  const chipLimit = Math.floor(Math.round(balance * 100) / rouletteChipCents)
  const chipStacks = new Map<string, number>()
  for (const id of rouletteChips) chipStacks.set(id, (chipStacks.get(id) ?? 0) + 1)
  const wagers = Array.from(chipStacks, ([id, units]) => ({ id, units }))
  const placeRouletteBet = !blocked && rouletteChips.length < chipLimit
    ? (id: string) => setRouletteChips(chips => chips.length < chipLimit ? [...chips, id] : chips)
    : undefined
  const spinRoulette = !blocked && rouletteChips.length > 0 && rouletteChips.length <= chipLimit
    ? () => { void trade({ kind: 'roulette', wagers }) }
    : undefined

  const clawRules = normalizeClawRules((table?.rules?.casino ?? state?.rules?.casino)?.claw)
  const playClaw = !blocked && !clawAttempt && balance >= clawRules.costCoins
    ? () => { void trade({ kind: 'claw' }) }
    : undefined
  const spinWheel = !blocked && !wheelSpin && balance >= wheelBetCoins
    ? () => { void trade({ kind: 'wheel', betCents: Math.round(wheelBetCoins * 100) }) }
    : undefined
  const spinDisabled = blocked || balance < 1 || (!casinoReady && !stageFailed)
  const casino: CasinoGame = {
    station, select: setStation, symbols: reels, spinning, rolling, disabled: spinDisabled,
    spin: () => {
      if (spinDisabled) return
      void trade(holding ? { kind: 'spin', hold: heldReels, casino: true } : { kind: 'spin', casino: true })
    },
    wagers, placeRouletteBet, spinRoulette,
    onReelsStopped: reelPlay?.onStop,
    holds: heldReels, canHold: canHold && !blocked, toggleHold, result: spinResult,
    canDouble: canDouble && !blocked, doubleStake, doubling, doubleReel,
    double: () => { void trade({ kind: 'double' }) },
    balance: state ? balance : undefined, rouletteWin,
    clawAttempt, playClaw, wheelSpin, spinWheel,
    boostMultiplier: activeBoost.multiplier,
  }

  const v2PrimaryTabs: Tab[] = ['battle', 'hideout', 'workshop', 'inventory', 'binder', 'shop', 'market', 'slots']

  const nonBattleRoomContent = tab !== 'battle' ? (
    <div className="lobby-room" data-hideout={tab === 'hideout' ? '1' : undefined} key={tab}>
      {tab === 'hideout' && <Suspense fallback={<p role="status">Avataan Usvakätköä…</p>}>
        <Katko43 key={save.profile} layoutEditMode={layoutEditMode} />
      </Suspense>}
      {tab === 'workshop' && <Suspense fallback={<p role="status">Avataan korttipajaa.</p>}>
        {useV2Ui ? (
          <WorkshopV2
            state={state}
            save={save}
            connected={connected && !updating}
            onStateChange={(next) => setState((prev) => ({ ...(prev ?? {}), ...next, requestedProfile: save.profile } as PlayerState))}
            onSaveChange={setSave}
          />
        ) : (
          <Workshop embedded />
        )}
      </Suspense>}
      {tab === 'binder' && <Suspense fallback={<p role="status">Avataan keräilykansiota…</p>}>
        {useV2Ui ? (
          <CardBinderV2
            profileId={save.profile}
            table={state}
            connected={connected && !updating}
            onTableChange={(next) => setState((prev) => ({ ...(prev ?? {}), ...next, requestedProfile: save.profile }))}
          />
        ) : (
          <CardBinder
            profileId={save.profile}
            table={state}
            connected={connected && !updating}
            onTableChange={(next) => setState((prev) => ({ ...(prev ?? {}), ...next, requestedProfile: save.profile }))}
          />
        )}
      </Suspense>}
      {tab === 'log' && <Suspense fallback={<p role="status">Avataan tapahtumalokia…</p>}>
        <ActivityLog
          entries={state?.activityLog ?? []}
          requiresLogin={connected && !playerSession() && !extension && !isBrowserLocalTable()}
          previousSeenAt={logOpenedPrevSeenAt}
        />
      </Suspense>}
      {tab === 'wiki' && <Suspense fallback={<p role="status">Avataan peliwikiä.</p>}><GameWiki table={state?.requestedProfile === save.profile ? state : undefined} save={save} /></Suspense>}
      {((!useV2Ui && tab === 'inventory') || tab === 'market' || tab === 'slots') && <div className={tab === 'slots' ? 'hall-panorama casino-panorama' : tab === 'market' ? 'hall-panorama auction-hall-3d' : tab === 'inventory' ? 'hall-panorama vault-hall-3d' : 'hall-panorama'}
        data-hall-view={tab === 'market' && auctionHallView ? '1' : undefined}
        style={stageFailed && tab !== 'slots' ? { backgroundImage: `url('${basePath}cards/market/hall-${tab}.webp')` } : undefined}>
        <RoomStage room={tab} shot={tab === 'market' ? auctionShot : tab === 'inventory' ? vaultShot : station ?? 'hall'} number={rouletteNumber} casino={tab === 'slots' ? casino : undefined}
        vault={tab === 'inventory' ? { table: state, copies: save.copies, draft: save.draft } : undefined}
        onReady={tab === 'slots' ? () => setCasinoReady(true) : undefined} hold={tab === 'slots' && !casinoLoaded}
        onFailure={() => { setStageFailed(true); if (tab === 'market') setAuctionVisible(true); if (tab === 'slots') setCasinoReady(false) }}
        onSettled={tab === 'market' ? () => setAuctionVisible(true) : undefined}/>
        {tab === 'inventory' && !useV2Ui && <div className="hall-plaque"><h2>{tabs[tab][0]}</h2></div>}
        {tab === 'market' && (
          <div className="auction-3d-overlay" data-open={auctionVisible} data-collapsed={auctionHallView ? '1' : undefined} inert={!auctionVisible}>
            <AuctionHouse
              onView={setAuctionShot}
              listings={state?.marketListings ?? []}
              cardRequests={state?.cardRequests} pendingHero={state?.pendingUpgrade?.targetId}
              marketLog={state?.marketLog ?? []}
              heroes={state?.heroes?.filter(row => !state.reservedRaidIds?.includes(row.hero.id))}
              gearStock={state?.gearStock ?? {}}
              awakenedGear={state?.awakenedGear ?? []}
              inventory={inventory}
              packs={state?.packs ?? 0}
              active={state?.ownDraft?.hero?.id}
              balance={balance}
              blocked={blocked}
              trade={trade}
              hallCollapsed={auctionHallView}
              onToggleHall={() => setAuctionHallView((v) => !v)}
            />
          </div>
        )}
        {tab === 'slots' && !stageFailed && <CasinoLoading ready={casinoReady} onLoaded={() => setCasinoLoaded(true)} />}
        {tab === 'slots' && stageFailed && <img className="casino-dealer-fallback" src={`${basePath}cards/market/casino-dealer.webp`} alt="Rulettijakaja" />}
        {tab === 'slots' && <nav className="casino-access" data-scene={casinoReady} aria-label="Kasinon pelit">
          {!station && <>
            <button type="button" className="player-button" onClick={() => setStation('claw')}>🦾 Kourakone</button>
            <button type="button" className="player-button" onClick={() => setStation('machine')}>Hedelmäpeli</button>
            <button type="button" className="player-button" onClick={() => setStation('roulette')}>Ruletti</button>
            <button type="button" className="player-button" onClick={() => setStation('wheel')}>🎡 Onnenpyörä</button>
          </>}
          {station === 'machine' && <button type="button" className="player-button" disabled={casino.disabled} onClick={casino.spin}>{holding ? 'Pyöräytä lukituin keloin · 1 kulta' : 'Pyöräytä · 1 kulta'}</button>}
        </nav>}
        {tab === 'slots' && casinoLoaded && station === 'claw' && clawReveal && (
          <div className={`casino-claw-reveal ${clawReveal.grabbed ? 'is-win' : 'is-miss'}`} role="status">
            <div className="casino-claw-bulbs" aria-hidden="true">
              {Array.from({ length: 12 }, (_, i) => <span key={i} className="casino-claw-bulb" />)}
            </div>
            <div className="casino-claw-reveal-ico" aria-hidden="true">
              {!clawReveal.grabbed ? '💨'
                : clawReveal.reward?.kind === 'coin' ? <PirstaleCoinIcon size={44} />
                : clawReveal.reward?.kind === 'usvavala' ? '🃏'
                : clawReveal.reward?.kind === 'weapons' ? '⚔️'
                : '🛡️'}
            </div>
            <div className="casino-claw-reveal-body">
              <strong>
                {clawReveal.grabbed
                  ? ((clawReveal.boostMultiplier ?? 1) > 1 ? `⚡ ${clawReveal.boostMultiplier}× BOOST VOITTO!` : '🎉 VOITTO KOURAKONEESTA!')
                  : 'Koura lipsahti!'}
              </strong>
              <div className="casino-claw-reveal-prize">
                {clawReveal.grabbed && clawReveal.reward
                  ? (clawReveal.reward.kind === 'coin'
                    ? gold(clawReveal.reward.coins ?? 1)
                    : (clawReveal.reward.label ?? 'Palkinto'))
                  : 'Ei palkintoa tällä nostolla — yritä uudelleen!'}
              </div>
              {clawReveal.grabbed && clawReveal.reward && (
                <small>{clawReveal.reward.kind === 'coin' ? 'Lisätty saldoosi!' : 'Lisätty varastoosi!'}</small>
              )}
            </div>
            <button type="button" className="casino-claw-reveal-close" aria-label="Sulje" onClick={() => setClawReveal(null)}>✕</button>
          </div>
        )}
        {tab === 'slots' && casinoLoaded && station === 'claw' && (
          <div className="casino-arcade-bar">
            {activeBoost.multiplier > 1 && (
              <span className="casino-boost-chip">
                ⚡ {activeBoost.multiplier}× BOOST ({effectiveClawGrabChance(clawRules.grabChancePercent, activeBoost.multiplier)}% nosto &amp; {activeBoost.multiplier}× kolikot)
              </span>
            )}
            <button
              type="button"
              className="casino-arrow"
              disabled={!playClaw}
              onClick={playClaw}
            >
              {clawAttempt ? '🦾 Koura nostaa…' : `🦾 Nosta tästä · ${gold(clawRules.costCoins)}`}
            </button>
          </div>
        )}
        {tab === 'slots' && casinoLoaded && station === 'wheel' && (
          <div className="casino-arcade-bar">
            {activeBoost.multiplier > 1 && (
              <span className="casino-boost-chip">
                ⚡ {activeBoost.multiplier}× KERTOIMET VOITOISSA!
              </span>
            )}
            {[0.5, 1, 2, 5].map((amt) => (
              <button
                key={amt}
                type="button"
                className={`casino-bet-pill ${wheelBetCoins === amt ? 'is-active' : ''}`}
                disabled={blocked || Boolean(wheelSpin)}
                onClick={() => setWheelBetCoins(amt)}
              >
                {amt} <PirstaleCoinIcon size={14} />
              </button>
            ))}
            <button
              type="button"
              className="casino-arrow"
              disabled={!spinWheel}
              onClick={spinWheel}
            >
              {wheelSpin ? '🎡 Pyörii…' : `🎡 Pyöräytä tästä (${gold(wheelBetCoins)})`}
            </button>
            <button
              type="button"
              className="casino-arrow"
              disabled={blocked || Boolean(wheelSpin) || balance < 0.01}
              onClick={() => void trade({ kind: 'wheel', all: true })}
            >
              🔥 All-in ({gold(balance)})
            </button>
          </div>
        )}
        {tab === 'slots' && casinoLoaded && <nav className="casino-arrows" aria-label="Kasinossa liikkuminen">
          {!station ? <>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="casino-arrow casino-arrow-left" onClick={() => setStation('claw')}>
                <span aria-hidden="true">↖</span> Kourakone</button>
              <button type="button" className="casino-arrow casino-arrow-left" onClick={() => setStation('machine')}>
                <span aria-hidden="true">↙</span> Onnenpotti</button>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="casino-arrow casino-arrow-right" onClick={() => setStation('roulette')}>
                Ruletti <span aria-hidden="true">↘</span></button>
              <button type="button" className="casino-arrow casino-arrow-right" onClick={() => setStation('wheel')}>
                Onnenpyörä <span aria-hidden="true">↗</span></button>
            </div>
          </> : <button type="button" className="casino-arrow casino-arrow-down" onClick={() => setStation(null)} aria-label="Takaisin saliin">
            <span aria-hidden="true">↓</span></button>}
        </nav>}
      </div>}
      {tab === 'slots' && station === 'roulette' && <RouletteControls wagers={wagers} ready={casinoReady} rolling={rolling}
        place={placeRouletteBet} spin={spinRoulette} undo={blocked ? undefined : () => setRouletteChips(chips => chips.slice(0, -1))}
        clear={blocked ? undefined : () => setRouletteChips([])} />}
      {tab === 'inventory' && (useV2Ui ? (
        <Suspense fallback={<p role="status">Avataan varastoa…</p>}>
          <VaultV2
            table={state}
            save={save}
            section={vaultShot}
            onSection={setVaultShot}
            unreadSections={unreadLoot}
            unreadIds={unreadLootIds}
            recentNewIds={recentVaultNewIds}
            connected={connected && !updating}
            onTableChange={(next) => setState((prev) => ({ ...(prev ?? {}), ...next, requestedProfile: save.profile }))}
            onSaveChange={setSave}
            onGoTo={(dest) => goTo(dest)}
          />
        </Suspense>
      ) : (
        <PlayerInventory table={state} save={save} section={vaultShot} onSection={setVaultShot}
          unread={unreadLoot} connected={connected && !updating} onTableChange={(next) => setState((prev) => ({ ...(prev ?? {}), ...next, requestedProfile: save.profile }))} onSaveChange={setSave} />
      ))}
      {tab === 'shop' && (
        <MerchantRoom
          stock={state?.shopStock}
          balance={balance}
          blocked={blocked}
          trade={trade}
          inventory={inventory}
          packs={state?.packs ?? 0}
          cards={state?.merchantCards ?? []}
          merchantResetsAt={state?.merchantResetsAt}
          merchantStockKeys={state?.merchantStockKeys ?? []}
          merchantStockCounts={state?.merchantStockCounts ?? {}}
          merchantGearBought={state?.merchantGearBought ?? {}}
          merchantQuests={state?.merchantQuests}
          mirellaDiscountPercent={state?.mirellaDiscountPercent ?? 0}
          gearStock={state?.gearStock ?? {}}
          awakenedGear={state?.awakenedGear ?? []}
          heroes={state?.heroes}
        />
      )}
    </div>
  ) : null

  if (useV2Ui) {
    const isUserAdmin = Boolean(
      state?.isAdmin
      || hasWorkshopAdminAccess()
      || playerSession()?.name?.toLowerCase() === 'omaquu'
      || isBrowserLocalTable(),
    )
    const v2DepthBackdrop = tab === 'inventory'
      ? { image: `${basePath}cards/ui-v2-vault-bg.jpg`, depth: `${basePath}cards/ui-v2-vault-bg-depth.webp`, scene: 'vault' as const, cls: 'is-vault-table', strength: 1.0 }
      : tab === 'binder'
        ? { image: `${basePath}cards/ui-v2-binder-bg.jpg`, depth: `${basePath}cards/ui-v2-binder-bg-depth.webp`, scene: 'binder' as const, cls: 'is-desk', strength: 1.0 }
        : tab === 'workshop'
          ? { image: `${basePath}cards/ui-v2-workshop-bg.jpg`, depth: `${basePath}cards/ui-v2-workshop-bg-depth.webp`, scene: 'workshop' as const, cls: 'is-workshop', strength: 1.0 }
          : null
    const isFullBleed3dTab = tab === 'slots' || tab === 'market' || tab === 'shop' || tab === 'hideout'
    return (
      <>
        <StudioTopBar />
        <main
          className="player-hub"
          data-ui="v2"
          data-v2-tab={tab}
          data-room-menu={tab === 'hideout' ? undefined : roomMenu ? 'open' : 'closed'}
          data-katko-tools={tab === 'hideout' && katkoUtilities ? 'open' : undefined}
          data-layout-edit={layoutEditMode ? '1' : undefined}
        >
          {v2DepthBackdrop ? (
            <DepthParallaxBackdrop
              key={v2DepthBackdrop.image}
              imageSrc={v2DepthBackdrop.image}
              depthSrc={v2DepthBackdrop.depth}
              scene={v2DepthBackdrop.scene}
              className={v2DepthBackdrop.cls}
              strength={v2DepthBackdrop.strength}
            />
          ) : (
            <img
              className="v2-backdrop-img"
              src={`${basePath}cards/ui-v2-backdrop.jpg`}
              alt=""
              aria-hidden="true"
            />
          )}
          <div className={`v2-backdrop-vignette ${v2DepthBackdrop ? 'is-soft' : ''}`} aria-hidden="true" />
          {v2DepthBackdrop && (
            <div className={`v2-desk-fx ${tab === 'workshop' ? 'is-workshop' : tab === 'inventory' ? 'is-vault' : 'is-binder'}`} aria-hidden="true">
              <span className="v2-desk-mote m1" />
              <span className="v2-desk-mote m2" />
              <span className="v2-desk-mote m3" />
              <span className="v2-desk-mote m4" />
              <span className="v2-desk-mote m5" />
              <span className="v2-desk-mote m6" />
              <span className="v2-desk-mote m7" />
              <span className="v2-desk-mote m8" />
            </div>
          )}

          {layoutEditMode && (
            <div className="v2-layout-edit-bar" role="region" aria-label="Asettelun muokkaus">
              <span>✥ Raahaa siirtääksesi · Vedä reunoista muotoa · Rullaa hiirellä zoomataksesi · Tuplaklikkaus palauttaa</span>
              <button type="button" className="v2-btn-obsidian" onClick={resetLayout}>
                ↺ Palauta oletukset
              </button>
              <button type="button" className="v2-btn-gold" onClick={() => setLayoutEditMode(false)}>
                ✓ Valmis
              </button>
            </div>
          )}

          <header ref={navRef} className="v2-top-chrome">
            {tab !== 'hideout' && (
              <button type="button" className="mobile-room-toggle" aria-expanded={roomMenu}
                aria-label={`Pelivalikko: ${tabs[tab][0]}`} onClick={() => setRoomMenu(open => !open)}>
                <span aria-hidden="true">{roomMenu ? '×' : '☰'}</span>
                {roomMenu ? 'Sulje valikko' : tabs[tab][0]}
              </button>
            )}
            {tab === 'hideout' && !layoutEditMode && (
              <button type="button" className="katko-tools61" aria-label="Lisävalikko"
                aria-expanded={katkoUtilities} onClick={() => setKatkoUtilities(open => !open)}>
                {katkoUtilities ? '×' : '☰'}
              </button>
            )}
            {tab === 'hideout' && <canvas className="katko43-sky" aria-hidden="true" />}
            <div className="v2-top-left-col">
              {tab === 'hideout' ? (
                <DraggablePanelV2 moveOnly={logo} responsiveNav label="Pirstale" className="v2-brand-logo" editMode={layoutEditMode}>
                  <img src={pirstaleLogo} alt="Pirstale" draggable={false} />
                </DraggablePanelV2>
              ) : (
                <div className="v2-brand-logo">
                  <img src={pirstaleLogo} alt="Pirstale" />
                </div>
              )}

              <DraggablePanelV2
                id="topLeft"
                responsiveNav={tab === 'hideout'}
                label="Päävalikko"
                className="v2-nav-panel"
                origin="top left"
                minWidth={84}
                minHeight={54}
                editMode={layoutEditMode}
              >
                <nav className="v2-nav-dock" aria-label="Pelaajasivu">
                  {v2PrimaryTabs.filter(availableTab).map((id) => {
                    const [label, icon] = tabs[id]
                    const hasCasinoBoost = id === 'slots' && activeBoost.multiplier > 1
                    const boostSecs = hasCasinoBoost && activeBoost.endsAt > boostNow ? Math.ceil((activeBoost.endsAt - boostNow) / 1000) : 0
                    const boostMmss = boostSecs > 0 ? `${Math.floor(boostSecs / 60)}:${String(boostSecs % 60).padStart(2, '0')}` : ''
                    return (
                      <button
                        type="button"
                        key={id}
                        className={`v2-nav-btn ${hasCasinoBoost ? 'is-casino-boost' : ''}`}
                        aria-pressed={tab === id}
                        title={hasCasinoBoost ? `Kasinon peleissä (Onnenpotti, Onnenpyörä, Kourakone) nyt ${activeBoost.multiplier}× boost${boostMmss ? ` (${boostMmss} jäljellä)` : ''}` : undefined}
                        onClick={() => { setRoomMenu(false); goTo(id) }}
                      >
                        <span className="v2-nav-ico" aria-hidden="true">{icon}</span>
                        <span>{label}</span>
                        {hasCasinoBoost && (
                          <span className="v2-nav-boost-badge" aria-label={`${activeBoost.multiplier}x voittomahdollisuus`}>
                            {activeBoost.multiplier}×
                          </span>
                        )}
                        {id === 'inventory' && unreadLoot.length > 0 && <span className="v2-nav-badge" aria-label="Uutta saalista">!</span>}
                      </button>
                    )
                  })}
                </nav>
              </DraggablePanelV2>
            </div>

            <DraggablePanelV2
              id="topRight"
              responsiveNav={tab === 'hideout'}
              label="Yläpalkki"
              className="v2-top-right"
              origin="top right"
              minWidth={220}
              minHeight={42}
              editMode={layoutEditMode}
            >
              <div className="v2-top-right-row">
                <span className="v2-gold-pill"><PirstaleCoinIcon size={19} /> {state ? gold(balance) : '– kultaa'}</span>
                {tab !== 'hideout' && tab !== 'battle' && (
                  <button type="button" className="mobile-chat-toggle" aria-label={v2RoomChatOpen ? 'Piilota chat' : 'Avaa chat'}
                    aria-expanded={v2RoomChatOpen} onClick={() => { setRoomMenu(false); setV2RoomChatOpen(open => !open) }}>
                    <span aria-hidden="true">💬</span>
                  </button>
                )}
                {availableTab('log') && (
                  <button type="button" className="v2-util-btn" aria-pressed={tab === 'log'} onClick={() => { setRoomMenu(false); goTo('log') }}>
                    <span>📜 Loki</span>
                    {unreadActivityCount > 0 && <span className="v2-nav-badge" style={{ position: 'static' }}>{unreadActivityCount > 9 ? '9+' : unreadActivityCount}</span>}
                  </button>
                )}
                {availableTab('wiki') && (
                  <button type="button" className="v2-util-btn" aria-pressed={tab === 'wiki'} onClick={() => { setRoomMenu(false); goTo('wiki') }}>
                    📖 Peliwiki
                  </button>
                )}
                <AccountMenu isAdmin={isUserAdmin} adminHref={`${basePath}admin/`} />
                <button
                  type="button"
                  className={`v2-util-gear ${uiSettings.layoutLocked ? 'is-locked-btn' : ''}`}
                  title={uiSettings.layoutLocked ? 'Asettelu lukittu (klikkaa avataksesi)' : 'Lukitse ikkunat ettei niitä voi vahingossa siirtää'}
                  aria-label={uiSettings.layoutLocked ? 'Avaa asettelun lukitus' : 'Lukitse asettelu'}
                  aria-pressed={uiSettings.layoutLocked}
                  onClick={() => {
                    const nextLocked = !uiSettings.layoutLocked
                    updateUiSettings({ layoutLocked: nextLocked })
                    if (nextLocked) setLayoutEditMode(false)
                  }}
                >
                  {uiSettings.layoutLocked ? '🔒' : '🔓'}
                </button>
                <button
                  type="button"
                  className={`v2-util-gear ${layoutEditMode ? 'is-active' : ''}`}
                  title="Siirrä ja muuta ikkunoiden kokoa"
                  aria-label="Muokkaa asettelua"
                  aria-pressed={layoutEditMode}
                  onClick={() => {
                    const next = !layoutEditMode
                    if (next && uiSettings.layoutLocked) updateUiSettings({ layoutLocked: false })
                    if (next) setKatkoUtilities(false)
                    setLayoutEditMode(next)
                  }}
                >
                  ✥
                </button>
                <button
                  type="button"
                  className="v2-util-gear"
                  title="Asetukset & UI-tyyli"
                  aria-label="Asetukset"
                  onClick={() => { setRoomMenu(false); setSettingsOpen(true) }}
                >
                  ⚙
                </button>
              </div>
            </DraggablePanelV2>
          </header>

          <div className="v2-banners">
            {tab !== 'hideout' && (message || !state) && (
              <div className="player-feedback" role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span>{message || 'Haetaan pelaajaprofiilia…'}</span>
                {(!state || message === CONNECTION_ERROR_MSG) && (
                  <button type="button" className="player-button" onClick={() => void refresh().catch(() => {})}>Yritä uudelleen</button>
                )}
              </div>
            )}
            {updating && (tab === 'shop' || tab === 'inventory') && <div className="player-feedback" role="status">Korttipakkoja päivitetään. Ostot ja pakkojen avaaminen jatkuvat palvelinpäivityksen jälkeen.</div>}
            {retry && <button className="player-button lobby-retry" disabled={busy} onClick={() => void trade(retry.request, retry.onCommitted)}>Tarkista tulos</button>}
          </div>

          {tab === 'battle' && (
            <BattleHudV2
              round={currentRound}
              nextBoss={table?.nextBoss ?? state?.nextBoss}
              state={state}
              save={save}
              connected={connected}
              liveDrop={liveDrop}
              dropNow={dropNow}
              dropSkewMs={dropSkewMs}
              claimedDropId={claimedDropId}
              claimingDrop={claimingDrop}
              onClaimDrop={() => void claimLiveDrop()}
              onStateChange={(next) => setState((prev) => ({ ...(prev ?? {}), ...next, requestedProfile: save.profile } as PlayerState))}
              onSaveChange={setSave}
              onOpenSettings={() => setSettingsOpen(true)}
              onGoTo={(dest) => goTo(dest)}
              casinoBoost={activeBoost.multiplier > 1 ? activeBoost : null}
              onOpenCasino={availableTab('slots') ? () => { goTo('slots'); setStation('machine') } : undefined}
              layoutEditMode={layoutEditMode}
            />
          )}

          {tab !== 'battle' && (
            <div className={`v2-fullstage ${isFullBleed3dTab ? 'is-3d-bleed' : ''} ${tab === 'binder' ? 'is-binder-bleed' : ''} ${tab === 'workshop' ? 'is-workshop-bleed' : ''} ${tab === 'inventory' ? 'is-vault-bleed' : ''}`}>
              {nonBattleRoomContent}
            </div>
          )}

          {tab !== 'battle' && (
            <DraggablePanelV2
              id="chat"
              responsiveNav={tab === 'hideout'}
              label="Live-chat"
              className={`v2-floating-chat-anchor ${uiSettings.chatPosition === 'left' ? 'is-left' : 'is-right'}`}
              origin={uiSettings.chatPosition === 'left' ? 'bottom left' : 'bottom right'}
              editMode={layoutEditMode}
            >
              {v2RoomChatOpen && (
                <PlayerChatBox
                  profileId={save.profile}
                  playerName={save.draft.player}
                  chatPosition={uiSettings.chatPosition}
                  onFlipPosition={() => updateUiSettings({ chatPosition: uiSettings.chatPosition === 'left' ? 'right' : 'left' })}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onClose={() => setV2RoomChatOpen(false)}
                />
              )}
              <button
                type="button"
                className={`v2-qpill ${v2RoomChatOpen ? 'is-on' : ''}`}
                onClick={() => setV2RoomChatOpen((v) => !v)}
              >
                💬 {v2RoomChatOpen ? 'Piilota chat' : 'Avaa chat'}
              </button>
            </DraggablePanelV2>
          )}
        </main>
        <UiSettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          musicMuted={musicMuted}
          onToggleMusic={toggleMusicMuted}
          layoutEditMode={layoutEditMode}
          onToggleLayoutEdit={() => setLayoutEditMode((v) => !v)}
          onResetLayout={tab === 'hideout' ? resetLayout : undefined}
        />
      </>
    )
  }

  return (
    <>
      {!extension && <StudioTopBar />}
      <main className="player-hub" data-extension={extension || undefined}>
      <div className="lobby-backdrop" aria-hidden="true"><BattleBackdrop /></div>
      <header className="player-header">
        <div className="lobby-brand"><h1><img className="pirstale-logo" src={pirstaleLogo} alt="Pirstale" /></h1></div>
      </header>
      <div className="player-menubar">
        <nav className="player-tabs" aria-label="Pelaajasivu">
        {(Object.entries(tabs) as [Tab, [string, string]][]).filter(([id])=>availableTab(id)).map(([id, [label, icon]]) => (
          <button type="button" key={id} aria-pressed={tab === id} onClick={() => goTo(id)}>
            <span aria-hidden="true">{icon}</span>{label}
            {id === 'inventory' && unreadLoot.length > 0 && <span className="vault-notice" aria-label="Uutta saalista">!</span>}
            {id === 'log' && unreadActivityCount > 0 && <span className="vault-notice" aria-label={`${unreadActivityCount} uutta tapahtumaa`}>{unreadActivityCount > 9 ? '9+' : unreadActivityCount}</span>}
          </button>
        ))}
        </nav>
        <div className="player-menu-account">
          <span className="player-gold"><PirstaleCoinIcon size={17} /> {state ? gold(balance) : '– kultaa'}</span>
          {!extension && <a className="player-admin-link" href={`${basePath}admin/`}>Admin</a>}
          {!extension && (
            <button
              type="button"
              className="hub-settings-btn"
              title="Asetukset (vaihda uuteen UI:hin)"
              onClick={() => setSettingsOpen(true)}
            >
              ⚙ Asetukset
            </button>
          )}
          <AccountMenu />
        </div>
      </div>
      {activeBoost.multiplier > 1 && (() => {
        const secs = activeBoost.endsAt > boostNow ? Math.ceil((activeBoost.endsAt - boostNow) / 1000) : 0
        const mmss = secs > 0 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : ''
        return (
          <div className="player-boost-banner" role="status">
            <span>
              {activeBoost.reason === 'boss_win'
                ? <>🏆 Bossiraidi voitettu! 🎰 Kasinon Onnenpotissa nyt <b>{activeBoost.multiplier}×</b> voittomahdollisuudet{mmss ? <> (⏳ {mmss} jäljellä)</> : ''}!</>
                : <>🎰 Kasinon Onnenpotissa nyt <b>{activeBoost.multiplier}×</b> voittomahdollisuudet{mmss ? <> (⏳ {mmss} jäljellä)</> : ''}!</>}
            </span>
            {tab !== 'slots' && availableTab('slots') && (
              <button type="button" className="player-button" onClick={() => goTo('slots')}>
                🎰 Siirry Kasinoon
              </button>
            )}
          </div>
        )
      })()}
      {(message || !state) && (
        <div className="player-feedback" role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <span>{message || 'Haetaan pelaajaprofiilia…'}</span>
          {(!state || message === CONNECTION_ERROR_MSG) && (
            <button type="button" className="player-button" onClick={() => void refresh().catch(() => {})}>
              Yritä uudelleen
            </button>
          )}
        </div>
      )}
      {updating && (tab === 'shop' || tab === 'inventory') && <div className="player-feedback" role="status">Korttipakkoja päivitetään. Ostot ja pakkojen avaaminen jatkuvat palvelinpäivityksen jälkeen.</div>}
      {retry && <button className="player-button lobby-retry" disabled={busy} onClick={() => void trade(retry.request, retry.onCommitted)}>Tarkista tulos</button>}

      <div className="player-battle-layout" hidden={tab !== 'battle'}>
        <div className="battle-column">
          {tab === 'battle' && <>
            <nav className="game-subnav" aria-label="Taistelun näkymä">
              <button type="button" aria-pressed={battleView === 'arena'} onClick={() => goTo('battle')}>Areena</button>
              <button type="button" aria-pressed={battleView === 'avatar'} onClick={() => { location.hash = 'battle/hahmo' }}>Hahmo 3D</button>
            </nav>
            {liveDrop && liveDrop.phase === 'open' && liveDrop.endsAt > dropNow + dropSkewMs && (
              <div className="battle-drop-banner" role="region" aria-label="Aktiivinen aarrearkku">
                <div className="battle-drop-info">
                  <strong>📦 Aarrearkku ilmestyi!</strong>
                  <span>
                    ⏳ {Math.max(1, Math.ceil((liveDrop.endsAt - (dropNow + dropSkewMs)) / 1000))} s · 👥 {liveDrop.entries ?? 0} mukana
                  </span>
                </div>
                <button
                  type="button"
                  className={`battle-drop-claim-btn ${claimedDropId === liveDrop.id ? 'is-claimed' : ''}`}
                  disabled={claimingDrop || claimedDropId === liveDrop.id}
                  onClick={() => void claimLiveDrop()}
                >
                  {claimedDropId === liveDrop.id
                    ? '✅ Osallistuit arkkuun!'
                    : claimingDrop
                      ? 'Lunastetaan…'
                      : '🎁 Claimaa arkku!'}
                </button>
              </div>
            )}
            {battleView === 'avatar' ? (
              !playerSession() && !extension && !isBrowserLocalTable() ? (
                <p>Kirjaudu Twitch- tai Kick-tilillä muokataksesi 3D-hahmoa.</p>
              ) : state?.ownDraft && state.ownCondition ? <Suspense fallback={<p role="status">Hahmo latautuu.</p>}>
                <PlayerAvatarEditor key={`${state.active}:${state.ownCondition.generation}`} draft={state.ownDraft}
                  saving={savingAppearance} disabled={!connected} onSave={saveAppearance} />
              </Suspense> : <p>{state ? 'Valitse hahmokortti Korttipajassa.' : 'Hahmo latautuu.'}</p>
            ) : <Arena round={currentRound} nextBoss={table?.nextBoss ?? state?.nextBoss} connected={connected} extension={extension} ownSlotId={state?.ownSlotId} />}
            {battleView === 'arena' && currentRound?.phase !== 'IDLE' && currentRound && <BattleLog round={currentRound} ownSlotId={state?.ownSlotId} />}
          </>}
        </div>
        <div className="player-battle-sidebar">
          {streamDemo && (
            <section className="player-panel" aria-label="Striimidemo">
              <p>Striimidemo · Valitse kortti alta. Nimesi ja korttisi voivat näkyä lähetyksessä ja tallenteessa. <a href={`${basePath}privacy.html#fi`} target="_blank" rel="noreferrer">Tietosuoja</a></p>
              <a className="player-button" href={`${basePath}overlay/?preview=1&mode=usvavala`}>Kokeile Usvavalaa</a>
            </section>
          )}
          {tab === 'battle' && (
            <Suspense fallback={<section className="player-panel"><p role="status">Ladataan pelikorttia…</p></section>}>
              <Workshop embedded sidebar onSave={setSave} />
            </Suspense>
          )}
        </div>
      </div>
      {nonBattleRoomContent}
      {!extension && (
        <button
          type="button"
          className="hub-music-toggle"
          aria-pressed={!musicMuted}
          title={musicMuted ? 'Laita 8-bit taustamusiikki päälle' : 'Mykistä taustamusiikki'}
          onClick={toggleMusicMuted}
        >
          <span aria-hidden="true">{musicMuted ? '🔇' : '🔊'}</span>
          <span>{musicMuted ? 'Äänet pois' : '8-bit musiikki'}</span>
        </button>
      )}
    </main>
    {!extension && (
      <UiSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        musicMuted={musicMuted}
        onToggleMusic={toggleMusicMuted}
      />
    )}
    </>
  )
}