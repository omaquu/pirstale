import { partyAuras } from './cards/partyAuras.mjs'
import { bossCastKey } from './overlay/raidHudOrder.mjs'
import { liveRaidBossId, raidBossId, raidBosses } from './cards/raidBosses.mjs'
import { pirstaleLogo } from './cards/artUrls'
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { assembleCard, type BossKind, type ChestDrop, type PackReveal, type PracticeHit, type PracticeTable } from './cards/card'
import { cardStats, allConsumables, maxUses, practiceMaxHealth, rarity, starterDraft } from './cards/equipment.mjs'
import { lilithHero } from './cards/heroes.mjs'
import { createPracticeRaid, subscribeTable, useCatalogRevision, workshopFetch } from './cards/practice'
import { startShowcase } from './overlay/showcase'
import { stampPlayerFx } from './overlay/playerFx/catalog'
import patchCatalog from './cards/patch-fx-catalog.json'
import {
  attackEffectFor,
  bossCounterEffectFor,
  heroUltimateFor,
  skillLabelFor,
  type PatchFxSize,
  type PatchFxSpec,
} from './cards/skillEffects'
import { actorTransform, bossHandPos, bossMouthPos, bossTargetPos, cardTransform, slotIndexFor } from './overlay/formation'
import { spiderAttackFx, spiderAttacks } from './cards/varjolukkiAttacks'
import { podiumStartsAt, spiderGoldFlights } from './cards/raidResults.mjs'
import { DevRenderPanel } from './overlay/DevRenderPanel'
import { useKalmaPreview } from './overlay/kalma/useKalmaPreview'
import { kalmaMoves, type KalmaTrial } from './overlay/kalma/kalmaTrial'
import { kelaCombat, kelaRotation } from './cards/kelaCombat.mjs'
import { bossHpFor } from '../server/workshop-core.mjs'
import type { KelaAttack } from './cards/card'
import type { KelaTrial } from './overlay/kela/KelaArena'
import { kittCombat, kittMoves } from './cards/kittCombat.mjs'
import type { KittMove, KittTrial } from './overlay/kitt/KittArena'
import { sandwormCombat, sandwormMoves } from './cards/sandwormCombat.mjs'
import type { SandwormMove, SandwormTrial } from './overlay/sandworm/SandwormArena'
import { gunslingerCombat, gunslingerMoves } from './cards/gunslingerCombat.mjs'
import type { GunslingerMove, GunslingerTrial } from './overlay/gunslinger/GunslingerArena'
import { lilithCombat, lilithMoves } from './cards/lilithCombat.mjs'
import type { LilithMove, LilithTrial } from './overlay/lilith/LilithArena'
import { godzillaCombat, godzillaMoves } from './cards/godzillaCombat.mjs'
import { jackpotResultAfterSpinMs, jackpotTiming } from './cards/jackpotRaid.mjs'
import type { JackpotShow, JackpotTurn } from './overlay/jackpot/JackpotArena'
import type { MimicMove, MimicShow } from './overlay/mimic/mimicPlayback'
import type { MinotaurSceneMove } from './overlay/minotaur/MinotaurRaidPreview'
import { mimicCombat, mimicMoves } from './cards/mimicCombat.mjs'
import type { GodzillaMove, GodzillaTrial } from './overlay/godzilla/GodzillaArena'
import { muumipappaCombat, muumipappaMoves } from './cards/muumipappaCombat.mjs'
import type { MuumipappaMove, MuumipappaTrial } from './overlay/muumipappa/MuumipappaArena'
import { wowPlayerCombat, wowPlayerMoves } from './cards/wowPlayerCombat.mjs'
import type { WowPlayerMove, WowPlayerTrial } from './overlay/wowPlayer/WowPlayerArena'
import { ikiMoves, IKI_TARGET, seaActorTransform, type IkiTrial } from './overlay/ikiTurso/rig'
import { weatherDescription } from './cards/raidWeather.mjs'
import { IKI_LOCAL_SLOT, useIkiTrial } from './overlay/ikiTurso/useIkiTrial'
import { EXTRA_BOSS_PROFILES, getDevRenderSettings, setArenaRenderProfile, useDevRenderSettings, useRenderSetting, type ArenaRenderProfile } from './overlay/devRenderSettings'
import type { TrialKind } from './overlay/InkActors'
import type { DamagePopup, StrikeSignal, TableCardSlot } from './overlay/RaidScene'
import { InitiativeDice } from './player/InitiativeDice'
import { equipmentPack } from './player/trading.mjs'
import './styles.css'

const obsBuild = new URLSearchParams(location.search).get('obs') === '1'
  ? document.querySelector<HTMLMetaElement>('meta[name="pirstale-build"]')?.content : undefined
function refreshObsDocument() {
  window.dispatchEvent(new Event('pirstale:refresh-obs'))
}
window.addEventListener('vite:preloadError', (event) => {
  if (obsBuild) return refreshObsDocument()
  event.preventDefault()
  try {
    const last = Number(sessionStorage.getItem('pirstale.chunkReloadAt') ?? 0)
    if (Date.now() - last > 20000) {
      sessionStorage.setItem('pirstale.chunkReloadAt', String(Date.now()))
      void fetch(location.href, { cache: 'reload' }).catch(() => {}).finally(() => location.reload())
    }
  } catch { /* ignore */ }
})

const JackpotHud = lazy(() => import('./overlay/jackpot/JackpotHud').then((mod) => ({ default: mod.JackpotHud })))
const RaidOverlayHud = lazy(() => import('./overlay/RaidOverlayHud').then((mod) => ({ default: mod.RaidOverlayHud })))
const CasinoHallPreview = lazy(() => import('./player/casino/CasinoHallPreview'))
const AuctionHallPreview = lazy(() => import('./player/auction/AuctionHallPreview'))
const RaidScene = lazy(() => import('./overlay/RaidScene').then((module) => ({ default: module.RaidScene })))
const MyrskymeriArena = lazy(() => import('./overlay/MyrskymeriArena').then((module) => ({ default: module.MyrskymeriArena })))
const CombatReportModal = lazy(() => import('./overlay/CombatReportModal').then((module) => ({ default: module.CombatReportModal })))
const MinotaurTrial = lazy(() => import('./overlay/minotaur/MinotaurTrial'))
const MinotaurRaidPreview = lazy(() => import('./overlay/minotaur/MinotaurRaidPreview'))
const DioramaGallery = lazy(() => import('./overlay/scenes/DioramaGallery'))
const Workshop = lazy(() => import('./viewer/Workshop'))
const PlayerHub = lazy(() => import('./player/PlayerHub'))
const AdminPanel = lazy(() => import('./admin/AdminPanel'))
const basePath = import.meta.env.BASE_URL
const relativePath = (() => {
  const normBase = basePath.replace(/\/$/, '')
  const p = location.pathname
  const stripped = normBase && p.startsWith(normBase) ? p.slice(normBase.length) : p
  return stripped.replace(/\/$/, '') || '/'
})()
const preview = relativePath === '/' || new URLSearchParams(location.search).get('preview') === '1'
const controls = new URLSearchParams(location.search).get('obs') !== '1'
const arenaEmbed = new URLSearchParams(location.search).get('arena') === '1'
const v2ArenaEmbed = arenaEmbed && new URLSearchParams(location.search).get('v2') === '1'
const meripoytaPage = relativePath === '/overlay/Iki-Turso-Meripoyta.html'
const localPreview = preview && controls && !arenaEmbed
const showcase = relativePath === '/overlay' && !controls && new URLSearchParams(location.search).get('mode') === 'showcase'
const devEmbedded = localPreview && new URLSearchParams(location.search).get('dev') === '1'

const demoGear = {
  ...starterDraft,
  hero: lilithHero,
  background: 'goth',
  weapon: 'wand',
  parts: { ...starterDraft.parts, ears: 'cat', wings: 'bat', clothing: 'hoodie' },
}
const alternateGear = {
  ...starterDraft,
  hero: lilithHero,
  background: 'goth',
  weapon: 'blade',
  parts: { ...starterDraft.parts, ears: 'fox', wings: 'angel', clothing: 'armor', tail: 'tail' },
}

function ultImpactPos(effect: string, groundPlane: boolean | undefined, bossId: BossKind, bPos: [number, number, number]): [number, number, number] {
  if (groundPlane) return [bPos[0], 0.055, bPos[2]]
  // Sky-falling & ground-ring ultimates (Nyx's Tähtisade / star-fall, meteor, holy-pillar, smite, lightning) land flush at the boss's feet!
  if (
    effect === 'arcane/star-fall' ||
    effect === 'fire/meteor' ||
    effect === 'holy/holy-pillar' ||
    effect === 'holy/smite' ||
    effect === 'lightning/lightning-strike'
  ) {
    return [bPos[0], 0.08, bPos[2] + 0.38]
  }
  if (effect === 'shadow/eclipse') {
    return [bPos[0], bossId === 'spider' ? 0.16 : 0.26, bPos[2] + 0.24]
  }
  return [bPos[0], bPos[1] - 0.15, bPos[2]]
}

const BOSS_META: Record<BossKind, { name: string; resistances: string[]; weaknesses: string[] }> = {
  kela: raidBosses.kela,
  kalma: { name: 'Kalma', resistances: ['shadow'], weaknesses: ['gold', 'fire'] },
  kitt: { name: 'K.I.T.T.', resistances: ['fire'], weaknesses: ['lightning', 'water'] },
  sandworm: { name: 'Hiekkamato', resistances: ['fire', 'poison'], weaknesses: ['water', 'ice'] },
  gunslinger: { name: 'Billy the Kid', resistances: ['fire'], weaknesses: ['water', 'shadow'] },
  lilith: { name: 'Lilith', resistances: ['shadow', 'fire'], weaknesses: ['gold', 'ice'] },
  godzilla: { name: 'Godzilla', resistances: ['water', 'lightning'], weaknesses: ['ice', 'shadow'] },
  muumipappa: { name: 'Muumipappa', resistances: ['ice', 'water'], weaknesses: ['fire', 'shadow'] },
  'wow-player': { name: 'WoW-pelaaja', resistances: ['poison', 'lightning'], weaknesses: ['water', 'gold'] },
  jackpot: { name: 'Onnenpotti', resistances: [], weaknesses: [] },
  mimic: { name: 'Mimic', resistances: ['gold'], weaknesses: ['fire', 'lightning'] },
  minotaur: { name: 'Minotaurus', resistances: ['fire'], weaknesses: ['water', 'ice'] },
  'iki-turso': { name: 'Iki-Turso', resistances: ['water', 'ice'], weaknesses: ['lightning'] },
  warden: { name: 'Luuvartija', resistances: ['ice'], weaknesses: ['fire', 'gold'] },
  spider: { name: 'Varjolukki', resistances: ['shadow'], weaknesses: ['fire', 'gold'] },
  ember: { name: 'Tuhkakuningas', resistances: ['fire'], weaknesses: ['water', 'ice'] },
  angler: { name: 'Syvyysahven', resistances: ['water'], weaknesses: ['lightning'] },
  wasp: { name: 'Ampiaiskuningatar', resistances: ['lightning', 'shadow'], weaknesses: ['fire', 'ice'] },
}

/** Impact effect on a hero for each Mimic move, shared by raids and the test table. */
const MIMIC_HIT_FX: Record<string, { effect: string; palette: string; size: 'small' | 'medium' | 'large' }> = {
  mirror: { effect: 'impacts/crit-hit', palette: 'arcane', size: 'medium' },
  tongue_lash: { effect: 'impacts/crit-hit', palette: 'shadow', size: 'large' },
  chomp: { effect: 'melee/heavy-cleave', palette: 'fire', size: 'medium' },
  coin_spit: { effect: 'explosions/small-explosion', palette: 'gold', size: 'medium' },
  reel_storm: { effect: 'impacts/ground-slam', palette: 'gold', size: 'medium' },
}

function bossTitle(boss: BossKind) {
  return BOSS_META[boss]?.name ?? 'Luuvartija'
}

function actionsForBoss(boss: BossKind): [TrialKind, string][] {
  const bossMoves: [TrialKind, string][] =
    boss === 'spider'
      ? [
          ['spider_web', 'Seittilaukaus'],
          ['spider_bite', 'Myrkkypurema'],
          ['web_rain', 'Seittisade (AoE)'],
        ]
      : boss === 'ember'
        ? [
            ['ember_cleave', 'Laavamurska'],
            ['ember_burn', 'Polttomerkki'],
            ['ember_nova', 'Tulimyrsky (AoE)'],
          ]
        : boss === 'angler'
          ? [
              ['angler_jet', 'Syvyyspaine'],
              ['angler_lure', 'Lyhtyloukku'],
              ['angler_wave', 'Hyökyaalto (AoE)'],
            ]
          : boss === 'wasp'
            ? [
                ['wasp_sting', 'Myrkkypisto'],
                ['wasp_honey', 'Hunaja-ansa'],
                ['wasp_swarm', 'Parvi-isku (AoE)'],
              ]
            : [
                ['boss_slam', 'Bossin isku'],
                ['boss_sweep', 'Raapaisu (AoE)'],
                ['frost_breath', 'Jäähenkäys'],
              ]
  return [
    ['damage', 'Ota osuma'],
    ['fireball', 'Liekit & Tulipallo'],
    ...bossMoves,
    ['ultimate', 'Ultimate'],
    ['destroy', 'Revi kortti'],
    ['raid5', '5 kortin raid'],
    ['raid10', '10 kortin raid'],
    ['chest_demo', 'Aarrearkku (Luutti)'],
    ['boss', 'Vaihda bossi'],
    ['gear', 'Vaihda varusteet'],
    ['shatter', boss === 'spider' ? 'Varjolukin kuolema ja arkku' : 'Hajota bossi'],
  ]
}

const fxGroups = Array.from(new Set(patchCatalog.effects.map((e) => e.group)))

class ViewErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(prevProps: { resetKey?: string }) {
    if (this.state.failed && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ failed: false })
    }
  }

  componentDidCatch(error: Error) {
    console.error('Pirstale:', error)
    const msg = String(error?.message ?? '')
    const isStaleChunk = /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i.test(msg)
    if (isStaleChunk) {
      if (obsBuild) return refreshObsDocument()
      try {
        const last = Number(sessionStorage.getItem('pirstale.chunkReloadAt') ?? 0)
        if (Date.now() - last > 20000) {
          sessionStorage.setItem('pirstale.chunkReloadAt', String(Date.now()))
          void fetch(location.href, { cache: 'reload' }).catch(() => {}).finally(() => location.reload())
        }
      } catch {}
    }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

// Only mounted while a lazy OBS layer is missing. A legitimate idle table
// never mounts this watchdog. Release the timer once the layer renders.
function ObsRecovery({ delay = 12000 }: { delay?: number }) {
  useEffect(() => {
    if (!obsBuild || arenaEmbed || showcase) return
    const timer = window.setTimeout(refreshObsDocument, delay)
    return () => clearTimeout(timer)
  }, [delay])
  return null
}

function Overlay() {
  const catalogRevision = useCatalogRevision()
  const requestedBoss = new URLSearchParams(location.search).get('boss')
  const [table, setTable] = useState<PracticeTable>()
  const [hit, setHit] = useState<PracticeHit>()
  const [opening, setOpening] = useState<PackReveal>()
  const [connected, setConnected] = useState(false)
  const [visualHit, setVisualHit] = useState<PracticeHit>()
  const [loadout, setLoadout] = useState<number>()
  const [localBoss, setLocalBoss] = useState<BossKind>('iki-turso')
  const [kalmaSelected, setKalmaSelected] = useState(() => new URLSearchParams(location.search).get('boss') === 'kalma')
  const [kittSelected, setKittSelected] = useState(() => new URLSearchParams(location.search).get('boss') === 'kitt')
  const [kittTrial, setKittTrial] = useState<KittTrial | undefined>(() =>
    new URLSearchParams(location.search).get('boss') === 'kitt' ? { move: 'intro', at: performance.now() } : undefined)
  const [kittPartySize, setKittPartySize] = useState<1 | 5 | 12>(5)
  const [sandwormSelected, setSandwormSelected] = useState(() => new URLSearchParams(location.search).get('boss') === 'sandworm')
  const [sandwormTrial, setSandwormTrial] = useState<SandwormTrial | undefined>(() =>
    new URLSearchParams(location.search).get('boss') === 'sandworm' ? { move: 'intro', at: performance.now() } : undefined)
  const [sandwormPartySize, setSandwormPartySize] = useState<1 | 5 | 12>(5)
  const [sandwormStormPreview, setSandwormStormPreview] = useState(false)
  const [gunslingerSelected, setGunslingerSelected] = useState(() => new URLSearchParams(location.search).get('boss') === 'gunslinger')
  const [gunslingerTrial, setGunslingerTrial] = useState<GunslingerTrial | undefined>(() =>
    new URLSearchParams(location.search).get('boss') === 'gunslinger' ? { move: 'intro', at: performance.now() } : undefined)
  const [gunslingerPartySize, setGunslingerPartySize] = useState<1 | 5 | 12>(5)
  const [gunslingerWeatherPreview, setGunslingerWeatherPreview] = useState<'clear' | 'sandstorm' | 'rain'>('clear')
  const [lilithSelected, setLilithSelected] = useState(() => new URLSearchParams(location.search).get('boss') === 'lilith')
  const [lilithTrial, setLilithTrial] = useState<LilithTrial | undefined>(() =>
    new URLSearchParams(location.search).get('boss') === 'lilith' ? { move: 'intro', at: performance.now() } : undefined)
  const [lilithPartySize, setLilithPartySize] = useState<1 | 5 | 12>(5)
  const [lilithRainPreview, setLilithRainPreview] = useState(false)
  const [godzillaSelected, setGodzillaSelected] = useState(() => new URLSearchParams(location.search).get('boss') === 'godzilla')
  const [godzillaTrial, setGodzillaTrial] = useState<GodzillaTrial | undefined>(() =>
    new URLSearchParams(location.search).get('boss') === 'godzilla' ? { move: 'intro', at: performance.now() } : undefined)
  const [godzillaPartySize, setGodzillaPartySize] = useState<1 | 5 | 12>(5)
  const [godzillaRainPreview, setGodzillaRainPreview] = useState(false)
  const [muumipappaSelected, setMuumipappaSelected] = useState(() => new URLSearchParams(location.search).get('boss') === 'muumipappa')
  const [muumipappaTrial, setMuumipappaTrial] = useState<MuumipappaTrial | undefined>(() =>
    new URLSearchParams(location.search).get('boss') === 'muumipappa' ? { move: 'intro', at: performance.now() } : undefined)
  const [muumipappaPartySize, setMuumipappaPartySize] = useState<1 | 5 | 12>(5)
  const [muumipappaRainPreview, setMuumipappaRainPreview] = useState(false)
  const [wowPlayerSelected, setWowPlayerSelected] = useState(() => new URLSearchParams(location.search).get('boss') === 'wow-player')
  const [wowPlayerTrial, setWowPlayerTrial] = useState<WowPlayerTrial | undefined>(() =>
    new URLSearchParams(location.search).get('boss') === 'wow-player' ? { move: 'intro', at: performance.now() } : undefined)
  const [wowPlayerPartySize, setWowPlayerPartySize] = useState<1 | 5 | 12>(5)
  const [wowPlayerRainPreview, setWowPlayerRainPreview] = useState(false)
  const [kelaCount, setKelaCount] = useState<1 | 5 | 12>(5)
  const [kelaRain, setKelaRain] = useState(false)
  const [kelaIntro, setKelaIntro] = useState<KelaTrial | undefined>(() =>
    requestedBoss === 'kela' ? { move: 'intro', at: performance.now(), targetIndices: [] } : undefined)
  const [spiderPartySize, setSpiderPartySize] = useState<1 | 5 | 12>(5)
  const [ikiPartySize, setIkiPartySize] = useState<1 | 5 | 12>(5)
  const kalmaPreview = useKalmaPreview()
  const { trial: kalmaTrial, play: setKalmaTrial } = kalmaPreview
  const [testBoss, setTestBoss] = useState<BossKind | undefined>(() => localPreview && (requestedBoss === 'minotaur' || requestedBoss === 'kela' || requestedBoss === 'spider' || requestedBoss === 'jackpot' || requestedBoss === 'mimic') ? requestedBoss : undefined)
  const [jackpotIntroAt, setJackpotIntroAt] = useState<number | undefined>(() => requestedBoss === 'jackpot' || requestedBoss === 'mimic' ? performance.now() : undefined)
  const [mimicPreview, setMimicPreview] = useState<MimicShow>({ actions: [] })
  const [mimicLocalHits, setMimicLocalHits] = useState<Record<string, { hitAt: number; dmg: number; stunned?: boolean; poisoned?: boolean }>>({})
  const [mimicLocalPopups, setMimicLocalPopups] = useState<DamagePopup[]>([])
  const [jackpotPartySize, setJackpotPartySize] = useState<1 | 5 | 12>(5)
  const [casinoHallPreview, setCasinoHallPreview] = useState(false)
  const [casinoPreviewStation, setCasinoPreviewStation] = useState<'claw' | 'wheel' | null>(null)
  const [auctionHallPreview, setAuctionHallPreview] = useState(false)
  const [demoTable, setDemoTable] = useState<PracticeTable>()
  const demoEngine = useRef<ReturnType<typeof createPracticeRaid> | undefined>(undefined)
  const [ikiSelected, setIkiSelected] = useState(() => requestedBoss !== 'minotaur' && requestedBoss !== 'kela' && requestedBoss !== 'kalma' && requestedBoss !== 'spider' && requestedBoss !== 'kitt' && requestedBoss !== 'sandworm' && requestedBoss !== 'gunslinger' && requestedBoss !== 'lilith' && requestedBoss !== 'godzilla' && requestedBoss !== 'muumipappa' && requestedBoss !== 'wow-player' && requestedBoss !== 'jackpot' && requestedBoss !== 'mimic')
  const [wear, setWear] = useState(0)
  const [localUlt, setLocalUlt] = useState(0)
  const [panel, setPanel] = useState(() => !matchMedia('(max-width: 700px)').matches)
  const [fxBrowserOpen, setFxBrowserOpen] = useState(false)
  const [fxGroup, setFxGroup] = useState('Fire')
  const [fxId, setFxId] = useState('fire/meteor')
  const [fxPalette, setFxPalette] = useState('own')
  const [fxSize, setFxSize] = useState<PatchFxSize>('large')
  const [fxSpeed, setFxSpeed] = useState(1)
  const [fxMirror, setFxMirror] = useState(false)
  const [localLiveFx, setLocalLiveFx] = useState<PatchFxSpec[]>([])
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({})
  const [backdrop, setBackdrop] = useState(true)
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [roundClock, setRoundClock] = useState(() => Date.now())

  const strikeClock = useRef(-Infinity)
  const [strikeWeapon, setStrikeWeapon] = useState<string | null>(null)
  const [strikeId, setStrikeId] = useState('idle')

  const [localBossHitAt, setLocalBossHitAt] = useState(-Infinity)
  const [localBossAtkAt, setLocalBossAtkAt] = useState(-Infinity)
  const [localBossSlamArm, setLocalBossSlamArm] = useState<'left' | 'right' | 'both'>('left')
  const [localBossTargetX, setLocalBossTargetX] = useState(0)
  const [localBossSweepAt, setLocalBossSweepAt] = useState(-Infinity)
  const [localBossBreathAt, setLocalBossBreathAt] = useState(-Infinity)
  const [localBossWebAt, setLocalBossWebAt] = useState(-Infinity)
  const [localBossBiteAt, setLocalBossBiteAt] = useState(-Infinity)
  const [localBossWebRainAt, setLocalBossWebRainAt] = useState(-Infinity)
  const [localBossEmberCleaveAt, setLocalBossEmberCleaveAt] = useState(-Infinity)
  const [localBossEmberBurnAt, setLocalBossEmberBurnAt] = useState(-Infinity)
  const [localBossEmberNovaAt, setLocalBossEmberNovaAt] = useState(-Infinity)
  const [localBossShatterAt, setLocalBossShatterAt] = useState(-Infinity)
  const [localSpiderArrivalAt, setLocalSpiderArrivalAt] = useState(() =>
    preview && controls && !arenaEmbed && requestedBoss === 'spider' ? performance.now() : undefined)
  const [localCameraShakeAt, setLocalCameraShakeAt] = useState(-Infinity)
  const [localTicker, setLocalTicker] = useState('')
  const [localBossShout, setLocalBossShout] = useState('')
  const [localGuardAt, setLocalGuardAt] = useState(-Infinity)
  const [localAttackAt, setLocalAttackAt] = useState(-Infinity)
  const [localHitAt, setLocalHitAt] = useState(-Infinity)
  const [localFireAt, setLocalFireAt] = useState(-Infinity)
  const [localBurning, setLocalBurning] = useState(false)
  const [localCharging, setLocalCharging] = useState(false)
  const [localChargingSkill, setLocalChargingSkill] = useState('')
  const [localFrozen, setLocalFrozen] = useState(false)
  const [localWebbed, setLocalWebbed] = useState(false)
  const [localPoisoned, setLocalPoisoned] = useState(false)
  const [localPoisonTickAt, setLocalPoisonTickAt] = useState(-Infinity)
  const lastSpiderStatus = useRef({ web: 0, poison: 0 })
  const spiderStatusTimers = useRef<number[]>([])
  const [localKnockedDown, setLocalKnockedDown] = useState(false)
  const [localStunned, setLocalStunned] = useState(false)
  const [localUltAt, setLocalUltAt] = useState(-Infinity)
  const [localDestroyAt, setLocalDestroyAt] = useState(-Infinity)
  const [localFallen, setLocalFallen] = useState(false)
  const [localPopup, setLocalPopup] = useState<DamagePopup | null>(null)
  const [kittLocalPopups, setKittLocalPopups] = useState<DamagePopup[]>([])
  const [kittLocalHits, setKittLocalHits] = useState<Record<number, { hitAt: number; dmg: number; stunned?: boolean; burning?: boolean }>>({})
  const [sandwormLocalPopups, setSandwormLocalPopups] = useState<DamagePopup[]>([])
  const [sandwormLocalHits, setSandwormLocalHits] = useState<Record<number, { hitAt: number; dmg: number; stunned?: boolean; knockedDown?: boolean; burning?: boolean }>>({})
  const [gunslingerLocalPopups, setGunslingerLocalPopups] = useState<DamagePopup[]>([])
  const [gunslingerLocalHits, setGunslingerLocalHits] = useState<Record<number, { hitAt: number; dmg: number; stunned?: boolean; knockedDown?: boolean; feared?: boolean }>>({})
  const [lilithLocalPopups, setLilithLocalPopups] = useState<DamagePopup[]>([])
  const [lilithLocalHits, setLilithLocalHits] = useState<Record<number, { hitAt: number; dmg: number; stunned?: boolean; feared?: boolean; burning?: boolean }>>({})
  const [lilithLocalLinked, setLilithLocalLinked] = useState<number[]>([])
  const [lilithLocalPuddle, setLilithLocalPuddle] = useState(false)
  const [godzillaLocalPopups, setGodzillaLocalPopups] = useState<DamagePopup[]>([])
  const [godzillaLocalHits, setGodzillaLocalHits] = useState<Record<number, { hitAt: number; dmg: number; stunned?: boolean; feared?: boolean; burning?: boolean }>>({})
  const [muumipappaLocalPopups, setMuumipappaLocalPopups] = useState<DamagePopup[]>([])
  const [muumipappaLocalHits, setMuumipappaLocalHits] = useState<Record<number, { hitAt: number; dmg: number; stunned?: boolean; frozen?: boolean; feared?: boolean }>>({})
  const [wowPlayerLocalPopups, setWowPlayerLocalPopups] = useState<DamagePopup[]>([])
  const [wowPlayerLocalHits, setWowPlayerLocalHits] = useState<Record<number, { hitAt: number; dmg: number; stunned?: boolean; feared?: boolean; burning?: boolean }>>({})
  const [wowLocalPuddle, setWowLocalPuddle] = useState(false)
  const popupHoldMs = () => Math.max(2200, Math.round(getDevRenderSettings().popupDuration * 1000) + 550)
  const [landedCheers, setLandedCheers] = useState<Record<string, number>>({})
  const [landedLoot, setLandedLoot] = useState<Record<string, 'equipment' | 'hero'>>({})
  const [lootPopups, setLootPopups] = useState<DamagePopup[]>([])
  const [reportDismissedId, setReportDismissedId] = useState<string | null>(null)
  const chestOpenRef = useRef<{ key: string; perfAt: number }>({ key: '', perfAt: -Infinity })
  const slamIndex = useRef(0)

  const timers = useRef<number[]>([])
  const previewToolbar = useRef<HTMLElement>(null)
  const lastSeaRain = useRef(true)
  useEffect(() => {
    const toolbar = previewToolbar.current
    const overlay = toolbar?.parentElement
    if (!toolbar || !overlay) return
    const positionMenus = () => overlay.style.setProperty('--preview-menu-top', `${toolbar.offsetTop + toolbar.offsetHeight + 12}px`)
    positionMenus()
    const observer = new ResizeObserver(positionMenus)
    observer.observe(toolbar)
    return () => observer.disconnect()
  }, [])
  const ikiActive = preview && controls && !arenaEmbed && ikiSelected && !demoTable
  const kalmaActive = preview && controls && !arenaEmbed && kalmaSelected && !demoTable
  const kittActive = preview && controls && !arenaEmbed && kittSelected && !demoTable
  const sandwormActive = preview && controls && !arenaEmbed && sandwormSelected && !demoTable
  const gunslingerActive = preview && controls && !arenaEmbed && gunslingerSelected && !demoTable
  const lilithActive = preview && controls && !arenaEmbed && lilithSelected && !demoTable
  const godzillaActive = preview && controls && !arenaEmbed && godzillaSelected && !demoTable
  const muumipappaActive = preview && controls && !arenaEmbed && muumipappaSelected && !demoTable
  const wowPlayerActive = preview && controls && !arenaEmbed && wowPlayerSelected && !demoTable
  const round = demoTable?.round ?? (ikiActive || kalmaActive || kittActive || sandwormActive || gunslingerActive || lilithActive || godzillaActive || muumipappaActive || wowPlayerActive || testBoss !== undefined ? undefined : table?.round)
  const selectedBoss = round?.bossId ?? testBoss ?? (preview ? localBoss : undefined)
  const bossId: BossKind = ikiActive ? 'iki-turso' : kalmaActive ? 'kalma' : kittActive ? 'kitt' : sandwormActive ? 'sandworm' : gunslingerActive ? 'gunslinger' : lilithActive ? 'lilith' : godzillaActive ? 'godzilla' : muumipappaActive ? 'muumipappa' : wowPlayerActive ? 'wow-player'
    : (selectedBoss ? raidBossId(selectedBoss) : liveRaidBossId(table?.bossId)) as BossKind
  useEffect(() => {
    if (kalmaActive && kalmaPreview.hp === 0) setLocalBossShatterAt(at => Number.isFinite(at) ? at : performance.now())
  }, [kalmaActive, kalmaPreview.hp])
  const graveyardActive = bossId === 'kalma'
  const kela = bossId === 'kela'
  const kittArenaActive = bossId === 'kitt'
  const sandwormArenaActive = bossId === 'sandworm'
  const gunslingerArenaActive = bossId === 'gunslinger'
  const lilithArenaActive = bossId === 'lilith'
  const godzillaArenaActive = bossId === 'godzilla'
  const muumipappaArenaActive = bossId === 'muumipappa'
  const wowPlayerArenaActive = bossId === 'wow-player'
  const cavernActive = bossId === 'spider'
  const seaActive = ikiActive || bossId === 'iki-turso'
  const renderPipeline = useRenderSetting('renderPipeline')
  const referenceWater = preview && controls && !arenaEmbed && relativePath === '/overlay' &&
    requestedBoss === 'iki-turso' && seaActive && new URLSearchParams(location.search).get('water') === 'iki-html'
  useEffect(() => {
    let profile: ArenaRenderProfile | undefined
    if (seaActive && !referenceWater && renderPipeline !== 'iki-v2') profile = 'myrskymeri'
    else if (cavernActive) profile = 'varjolukki'
    else if (seaActive && renderPipeline === 'iki-v2') profile = 'iki-v2'
    else if ((EXTRA_BOSS_PROFILES as readonly string[]).includes(bossId)) profile = bossId as ArenaRenderProfile
    setArenaRenderProfile(profile)
    return () => setArenaRenderProfile()
  }, [seaActive, referenceWater, cavernActive, renderPipeline, bossId])
  const roundActive = !!round && round.phase !== 'IDLE'
  const seaRain = roundActive ? (round.weather ? round.weather === 'rain' : lastSeaRain.current) : true
  useEffect(() => {
    lastSeaRain.current = seaActive ? seaRain : true
  }, [seaActive, seaRain])

  const groupEffects = useMemo(() => patchCatalog.effects.filter((e) => e.group === fxGroup), [fxGroup])

  function spawnLocalFx(spec: Omit<PatchFxSpec, 'id'>, ttlMs = 3000) {
    const id = `fx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setLocalLiveFx((cur) => [...cur.slice(-10), { ...spec, id }])
    const t = window.setTimeout(() => {
      setLocalLiveFx((cur) => cur.filter((item) => item.id !== id))
    }, ttlMs)
    timers.current.push(t)
  }

  useEffect(() => {
    if (!roundActive) return
    setRoundClock(Date.now())
    const id = window.setInterval(() => setRoundClock(Date.now()), 125)
    return () => clearInterval(id)
  }, [roundActive, round?.id, round?.phase])

  useEffect(() => {
    if (round?.bossId !== 'kela' || round.phase !== 'REVEAL_AND_BATTLE') return
    // Sample at contact rather than redrawing twelve card faces at a higher polling rate.
    const times = new Set(round.timeline.filter(e => e.kind === 'kela_move' || e.kind === 'kela_hit').map(e => round.startedAt + e.atMs))
    const now = Date.now()
    const sync = [...times].filter(at => at > now).map(at => window.setTimeout(() => setRoundClock(Date.now()), at - now + 1))
    return () => sync.forEach(clearTimeout)
  }, [round])

  useEffect(() => {
    const engine = demoEngine.current
    const end = demoTable?.round?.phaseEndsAt
    if (!engine || !end) return
    const timer = window.setTimeout(async () => {
      const next = await engine.snapshot()
      if (demoEngine.current !== engine) return
      if (next?.round?.bossId !== demoTable?.round?.bossId) {
        demoEngine.current = undefined
        setDemoTable(undefined)
        return
      }
      setDemoTable(next)
    }, Math.max(0, end - Date.now()) + 20)
    return () => clearTimeout(timer)
  }, [demoTable])

  const published = table?.draft
  const blankDemo =
    controls &&
    published &&
    !published.appearance &&
    !published.weapon &&
    !Object.values(published.parts).some(Boolean) &&
    !table?.hit &&
    (!published.hero || published.hero.id === 'starter')
  const drawn = blankDemo ? { ...demoGear, player: published.player, background: published.background } : published
  const draft = useMemo(
    () =>
      loadout === undefined
        ? drawn ?? demoGear
        : { ...(drawn ?? starterDraft), ...(loadout % 2 === 1 ? alternateGear : demoGear), hero: drawn?.hero, player: drawn?.player ?? '' },
    [drawn, loadout],
  )

  const card = useMemo(() => {
    const face = assembleCard(draft, table?.condition)
    if (wear > 0) face.condition.hp = Math.max(1, Math.round(face.condition.hp * (1 - wear)))
    return face
  }, [draft, table?.condition, wear, catalogRevision])

  useEffect(() => {
    if (showcase) return startShowcase(setTable, requestedBoss)
    let previous: PracticeTable | undefined
    return subscribeTable((next) => {
      if (next.bossId) setLocalBoss(next.bossId)
      if (previous?.run === next.run) {
        if (!arenaEmbed && next.hit && previous.hit?.id !== next.hit.id) {
          setHit(next.hit)
          setVisualHit(next.hit)
          setFlippedIds({})
        }
        if (next.opening && previous.opening?.id !== next.opening.id) setOpening(next.opening)
      } else {
        setHit(undefined)
        setOpening(undefined)
        setVisualHit(undefined)
      }
      previous = next
      setTable(next)
    }, setConnected)
  }, [])

  useEffect(() => {
    if (!opening) return
    const timer = window.setTimeout(() => setOpening(undefined), 5500)
    return () => clearTimeout(timer)
  }, [opening])

  useEffect(() => {
    if (!hit) return
    timers.current.forEach(clearTimeout)
    setLoadout(undefined)
    const actorPos = actorTransform(0, 1).position
    const bPos = bossTargetPos(bossId)
    const stats = cardStats(hit.draft)
    strikeClock.current = performance.now()
    setStrikeId(hit.id)
    setStrikeWeapon(null)
    if (!hit.missed) setLocalBossHitAt(performance.now() + 560)

    if (hit.ultimate) {
      setLocalUltAt(performance.now())
      const ultDef = heroUltimateFor(hit.draft.hero?.name)
      const fxPos: [number, number, number] =
        ultDef.kind === 'attack'
          ? ultImpactPos(ultDef.effect, ultDef.groundPlane, bossId, bPos)
          : [actorPos[0], ultDef.groundPlane ? 0.055 : 0.72, actorPos[2]]
      spawnLocalFx(
        {
          effect: ultDef.effect,
          palette: ultDef.palette,
          size: ultDef.size,
          position: fxPos,
          groundPlane: !!ultDef.groundPlane,
          loop: false,
        },
        2600,
      )
      if (ultDef.secondaryEffect) {
        spawnLocalFx(
          {
            effect: ultDef.secondaryEffect,
            palette: ultDef.secondaryPalette ?? ultDef.palette,
            size: ultDef.size,
            position: ultDef.secondaryGround ? [fxPos[0], 0.055, fxPos[2]] : fxPos,
            groundPlane: !!ultDef.secondaryGround,
            loop: false,
          },
          2600,
        )
      }
    } else if (!hit.missed) {
      if (hit.draft.weapon === 'wand') setLocalFireAt(performance.now())
      const atkFx = attackEffectFor(hit.draft.weapon, stats.element)
      timers.current.push(window.setTimeout(() => spawnLocalFx(
        atkFx.travel
          ? { effect: atkFx.effect, palette: atkFx.palette, size: atkFx.size, sourceSlot: 'local-slot', beam: atkFx.beam,
              from: [actorPos[0], actorPos[1] + .85, actorPos[2]], to: bPos, travelDuration: .72, loop: !atkFx.beam }
          : { effect: atkFx.effect, palette: atkFx.palette, size: atkFx.size, position: bPos, loop: false },
        2200,
      ),580))
      if (hit.critical) {
        timers.current.push(
          window.setTimeout(() => {
            spawnLocalFx({ effect: 'impacts/crit-hit', palette: 'gold', size: 'medium', position: bPos, loop: false }, 1400)
          }, 420),
        )
      }
    }

    if (hit.healed > 0) {
      spawnLocalFx({ effect: 'holy/heal', palette: 'heal', size: 'small', position: [actorPos[0], actorPos[1] + 0.75, actorPos[2]], loop: false }, 1800)
    }

    if (hit.condition.fallen || hit.condition.spent >= maxUses) {
      timers.current.push(
        window.setTimeout(() => {
          setLocalDestroyAt(performance.now())
          spawnLocalFx({ effect: 'spawn/dissolve-burn', palette: 'fire', size: 'medium', position: [actorPos[0], actorPos[1] + 0.75, actorPos[2]], loop: false }, 2000)
        }, hit.ultimate ? 2500 : 1250),
      )
    } else if (hit.counter && !hit.ultimate) {
      timers.current.push(
        window.setTimeout(() => {
          setLocalBossAtkAt(performance.now())
          setLocalHitAt(performance.now() + 180)
          const cFx = bossCounterEffectFor(bossId)
          spawnLocalFx({ effect: cFx.effect, palette: cFx.palette, size: cFx.size, position: [actorPos[0], actorPos[1] + 0.75, actorPos[2]], loop: false }, 1800)
        }, 900),
      )
    }

    const clearTimer = window.setTimeout(() => setHit(undefined), 4200)
    return () => clearTimeout(clearTimer)
  }, [hit, bossId])

  useEffect(() => {
    if (!visualHit) return
    const timer = window.setTimeout(() => {
      setVisualHit(undefined)
    }, 2250)
    return () => clearTimeout(timer)
  }, [visualHit])

  useEffect(() => () => {
    timers.current.forEach(clearTimeout)
    spiderStatusTimers.current.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(preference.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  function shoutBossLocal(text: string, ms = 2000) {
    setLocalBossShout(text)
    timers.current.push(window.setTimeout(() => setLocalBossShout(''), ms))
  }

  function playSelectedPatchFx() {
    const bPos = bossTargetPos(bossId)
    const spec = patchCatalog.effects.find((e) => e.id === fxId)
    spawnLocalFx(
      {
        effect: fxId,
        palette: fxPalette,
        speed: fxSpeed,
        size: fxSize,
        mirror: fxMirror,
        seed: Math.floor(Math.random() * 9998) + 1,
        position: [bPos[0] * 0.4, 1.25, -0.8],
        loop: false,
      },
      Math.max(2200, Math.round(((spec?.duration ?? 1.5) / Math.max(0.2, fxSpeed)) * 1000 + 600)),
    )
  }

  function clearLocalSpiderStatus() {
    spiderStatusTimers.current.forEach(clearTimeout)
    spiderStatusTimers.current = []
    setLocalWebbed(false)
    setLocalPoisoned(false)
    setLocalPoisonTickAt(-Infinity)
  }

  const previewBosses = ['iki-turso', 'spider', 'kela', 'kitt', 'sandworm', 'gunslinger', 'lilith', 'godzilla', 'muumipappa', 'wow-player', 'jackpot', 'mimic', 'minotaur', 'kalma'] as const
  function chooseBoss(nextBoss: typeof previewBosses[number]) {
    timers.current.forEach(clearTimeout)
    clearLocalSpiderStatus()
    demoEngine.current = undefined
    setDemoTable(undefined)
    setTestBoss(nextBoss)
    setKalmaSelected(nextBoss === 'kalma')
    setKalmaTrial(undefined)
    setKelaIntro(nextBoss === 'kela' ? { move: 'intro', at: performance.now(), targetIndices: [] } : undefined)
    setKittSelected(nextBoss === 'kitt')
    setKittTrial(nextBoss === 'kitt' ? { move: 'intro', at: performance.now() } : undefined)
    setSandwormSelected(nextBoss === 'sandworm')
    setSandwormTrial(nextBoss === 'sandworm' ? { move: 'intro', at: performance.now() } : undefined)
    setSandwormLocalPopups([])
    setSandwormLocalHits({})
    setGunslingerSelected(nextBoss === 'gunslinger')
    setGunslingerTrial(nextBoss === 'gunslinger' ? { move: 'intro', at: performance.now() } : undefined)
    setGunslingerLocalPopups([])
    setGunslingerLocalHits({})
    if (nextBoss === 'gunslinger') {
      timers.current.push(window.setTimeout(() => shoutBossLocal(gunslingerCombat.intro.shout), 2450))
    }
    setLilithSelected(nextBoss === 'lilith')
    setLilithTrial(nextBoss === 'lilith' ? { move: 'intro', at: performance.now() } : undefined)
    setLilithLocalPopups([])
    setLilithLocalHits({})
    setLilithLocalLinked([])
    setLilithLocalPuddle(false)
    if (nextBoss === 'lilith') {
      timers.current.push(window.setTimeout(() => shoutBossLocal(lilithCombat.intro.shout), 2200))
    }
    setGodzillaSelected(nextBoss === 'godzilla')
    setGodzillaTrial(nextBoss === 'godzilla' ? { move: 'intro', at: performance.now() } : undefined)
    setGodzillaLocalPopups([])
    setGodzillaLocalHits({})
    if (nextBoss === 'godzilla') {
      timers.current.push(window.setTimeout(() => shoutBossLocal(godzillaCombat.intro.shout), 2650))
    }
    setMuumipappaSelected(nextBoss === 'muumipappa')
    setMuumipappaTrial(nextBoss === 'muumipappa' ? { move: 'intro', at: performance.now() } : undefined)
    setMuumipappaLocalPopups([])
    setMuumipappaLocalHits({})
    if (nextBoss === 'muumipappa') {
      timers.current.push(window.setTimeout(() => shoutBossLocal(muumipappaCombat.intro.shout), 2400))
    }
    setWowPlayerSelected(nextBoss === 'wow-player')
    setWowPlayerTrial(nextBoss === 'wow-player' ? { move: 'intro', at: performance.now() } : undefined)
    setWowPlayerLocalPopups([])
    setWowPlayerLocalHits({})
    setWowLocalPuddle(false)
    if (nextBoss === 'wow-player') {
      timers.current.push(window.setTimeout(() => shoutBossLocal(wowPlayerCombat.intro.shout), 2450))
    }
    setJackpotIntroAt(nextBoss === 'jackpot' || nextBoss === 'mimic' ? performance.now() : undefined)
    setMimicPreview({ actions: [] })
    setMimicLocalHits({})
    setMimicLocalPopups([])
    setIkiSelected(nextBoss === 'iki-turso')
    setLocalBossShatterAt(-Infinity)
    setLocalSpiderArrivalAt(nextBoss === 'spider' ? performance.now() : undefined)
    iki.reset()
    if (nextBoss === 'iki-turso') iki.play('intro')
  }

  async function playKela(count: 1 | 5 | 12, action?: KelaAttack | 'victory' | 'defeat' | 'chest') {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setKelaCount(count)
    setKelaIntro(undefined)
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setLocalBossShout('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    const outcome = action === 'victory' || action === 'defeat' ? action : undefined
    const rehearsal = action === 'victory' || action === 'defeat' || action === 'chest' ? undefined : action
    try {
      const next = await engine.start('kela', count, action === 'chest', outcome, kelaRain ? 'rain' : 'clear', undefined, rehearsal)
      if (demoEngine.current !== engine) return
      if (next?.round?.bossId !== 'kela') throw new Error('test raid')
      if (rehearsal) {
        // Never advance a single move to settlement or a win/loss report.
        demoEngine.current = undefined
        timers.current.push(window.setTimeout(() => setDemoTable(undefined), kelaCombat[rehearsal].durationMs + 650))
      }
      setRoundClock(Date.now())
      setDemoTable(next)
    } catch {
      if (demoEngine.current === engine) setLocalTicker('KELA-testiraidia ei voitu käynnistää.')
    }
  }

  function startJackpotPracticeRaid(count: 1 | 5 | 12, prize?: 'hero' | 'gear' | 'gold' | 'coinRain' | 'loss' | 'mixed') {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    engine.start('jackpot', count, false, undefined, undefined, prize)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('Onnenpotti-testiraidia ei voitu käynnistää.')
      })
  }

  function startMimicPracticeRaid(count: 1 | 5 | 12, outcome?: 'victory' | 'defeat') {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    setMimicLocalPopups([])
    setMimicLocalHits({})
    engine.start('mimic', count, false, outcome)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('Mimic-testiraidia ei voitu käynnistää.')
      })
  }

  /** Plays one Mimic move on the local preview table (no server round). */
  function triggerMimicLocal(move: MimicMove | 'intro' | 'death') {
    timers.current.forEach(clearTimeout)
    setMimicLocalPopups([])
    demoEngine.current = undefined
    setDemoTable(undefined)
    const now = performance.now()
    const ids = iki.crew.slice(0, jackpotPartySize).map(slot => slot.id)
    const mid = Math.floor(ids.length / 2)
    const pick = (n: number) => ids.slice(Math.max(0, Math.min(ids.length - n, mid - Math.floor(n / 2))), Math.max(0, Math.min(ids.length - n, mid - Math.floor(n / 2))) + n)
    if (move === 'intro') {
      setJackpotIntroAt(now)
      setMimicPreview({ actions: [] })
      return
    }
    if (move === 'reveal') {
      setMimicPreview({ revealAt: now, actions: [] })
      timers.current.push(window.setTimeout(() => shoutBossLocal(mimicCombat.reveal.shout), mimicCombat.reveal.impactMs))
      return
    }
    const revealAt = now - 20000
    if (move === 'death') {
      setMimicPreview({ revealAt, actions: [], deathAt: now })
      return
    }
    const targetIds = move === 'tongue_lash' ? pick(1) : move === 'chomp' ? pick(2) : move === 'coin_spit' ? pick(3) : move === 'steal' ? [] : ids
    setMimicPreview({ revealAt, actions: [{ move, at: now, targetIds, fromId: move === 'steal' ? ids[mid] : undefined }] })
    shoutBossLocal(mimicCombat[move].shout)
    // Each hero flinches, takes a popup and an impact effect on the same time as in a raid.
    const spec = mimicCombat[move] as { impactMs: number; baseDamage?: number; staggerMs?: number }
    const status = move === 'mirror' ? '🪞 OMA ISKU TAKAISIN' : move === 'tongue_lash' ? '👅 TAINNUTETTU!' : move === 'chomp' ? '🦷 MYRKKYKUOLA!'
      : move === 'reel_storm' ? '🎰 SOKEUS · 50 % VUORO' : '🪙 KOLIKKOSYLKY!'
    targetIds.forEach((id, i) => {
      const at = spec.impactMs + (move === 'mirror' ? i * (spec.staggerMs ?? 0) : move === 'coin_spit' ? i * 160 : 0)
      timers.current.push(window.setTimeout(() => {
        const hitTime = performance.now()
        const index = ids.indexOf(id)
        const pos = actorTransform(index, ids.length).position
        const dmg = move === 'mirror' ? 18 + index * 3 : spec.baseDamage ?? 12
        setLocalCameraShakeAt(hitTime)
        setMimicLocalHits(prev => ({ ...prev, [id]: {
          hitAt: hitTime, dmg: (prev[id]?.dmg ?? 0) + dmg,
          stunned: move === 'tongue_lash' || prev[id]?.stunned, poisoned: move === 'chomp' || prev[id]?.poisoned,
        } }))
        setMimicLocalPopups(prev => [...prev.slice(-12), { id: `mimic-local-${hitTime}-${id}`, damage: dmg, statusText: status, position: [pos[0], pos[1] + 1.35, pos[2]], isCounter: true }])
        const fx = MIMIC_HIT_FX[move]
        if (fx) spawnLocalFx({ effect: fx.effect, palette: fx.palette, size: fx.size, position: [pos[0], pos[1] + 0.6, pos[2]], loop: false }, 1600)
      }, at))
    })
  }

  function startLilithPracticeRaid(count: 1 | 5 | 12, opts?: { chest?: boolean; outcome?: 'victory' | 'defeat' }) {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    engine.start('lilith', count, Boolean(opts?.chest), opts?.outcome, lilithRainPreview ? 'rain' : undefined)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('Lilith-testiraidia ei voitu käynnistää.')
      })
  }

  function triggerLilithLocalMove(move: LilithMove) {
    timers.current.forEach(clearTimeout)
    const now = performance.now()
    setLocalBossShatterAt(-Infinity)
    setLilithLocalPopups([])
    const count = lilithPartySize
    const mid = Math.floor(count / 2)
    const targets = move === 'crimson_chains'
      ? (count <= 2 ? Array.from({ length: count }, (_, i) => i) : [0, count - 1])
      : move === 'claw_slash'
        ? [mid]
        : Array.from({ length: count }, (_, i) => i)
    setLilithTrial({ move, at: now, targetIndices: targets })
    const spec = lilithCombat[move]
    if (spec?.shout) {
      if (move === 'intro') timers.current.push(window.setTimeout(() => shoutBossLocal(spec.shout), 2450))
      else shoutBossLocal(spec.shout)
    }
    if (move !== 'intro' && spec) {
      if (move === 'blood_petals') {
        timers.current.push(window.setTimeout(() => {
          const hitTime = performance.now()
          setLocalCameraShakeAt(hitTime)
          const dmg = lilithCombat.blood_petals.baseDamage
          setLilithLocalPopups(targets.map((tIdx) => {
            const pos = actorTransform(tIdx, count).position
            return { id: `lilith-local-${hitTime}-${tIdx}`, damage: dmg, statusText: '🥀 VERITERÄLEHDET (AoE)!', position: [pos[0], pos[1] + 1.35, pos[2]], isCounter: true }
          }))
          setLilithLocalHits(prev => {
            const next = { ...prev }
            for (const tIdx of targets) {
              next[tIdx] = { hitAt: hitTime, dmg: (prev[tIdx]?.dmg ?? 0) + dmg, burning: true, stunned: prev[tIdx]?.stunned, feared: prev[tIdx]?.feared }
            }
            return next
          })
          timers.current.push(window.setTimeout(() => setLilithLocalPopups([]), popupHoldMs()))
        }, lilithCombat.blood_petals.impactMs))
      } else if (move === 'claw_slash') {
        const tIdx = targets[0] ?? 0
        lilithCombat.claw_slash.impactTimesMs.forEach((delayMs, i) => {
          timers.current.push(window.setTimeout(() => {
            const hitTime = performance.now()
            setLocalCameraShakeAt(hitTime)
            const dmg = lilithCombat.claw_slash.baseDamage
            const pos = actorTransform(tIdx, count).position
            setLilithLocalPopups(prev => [
              ...prev,
              { id: `lilith-local-${hitTime}-claw-${i}`, damage: dmg, statusText: i === 0 ? '🩸 VASEN RAAPAISU!' : '🩸 OIKEA RAAPAISU!', position: [pos[0], pos[1] + 1.35, pos[2]], isCounter: true },
            ])
            setLilithLocalHits(prev => ({ ...prev, [tIdx]: { hitAt: hitTime, dmg: (prev[tIdx]?.dmg ?? 0) + dmg, burning: prev[tIdx]?.burning, stunned: prev[tIdx]?.stunned, feared: prev[tIdx]?.feared } }))
            if (i === lilithCombat.claw_slash.impactTimesMs.length - 1) {
              timers.current.push(window.setTimeout(() => setLilithLocalPopups([]), popupHoldMs()))
            }
          }, delayMs))
        })
      } else {
        timers.current.push(window.setTimeout(() => {
          const hitTime = performance.now()
          setLocalCameraShakeAt(hitTime)
          const dmg = 'baseDamage' in spec ? spec.baseDamage : 14
          const statusText = move === 'crimson_chains'
            ? '⛓ SIELULINKKI (2k · 50% VAHINKO)!'
            : move === 'blood_tornado'
              ? '🌪 KAUHU & SOKEUS (30% OHI)!'
              : '🩸 VERILÄTÄKKÖ · KRIT -50% (2k)'
          setLilithLocalPopups(targets.map(tIdx => {
            const pos = actorTransform(tIdx, count).position
            return { id: `lilith-local-${hitTime}-${tIdx}`, damage: dmg, statusText, position: [pos[0], pos[1] + 1.35, pos[2]], isCounter: true }
          }))
          setLilithLocalHits(prev => {
            const next = { ...prev }
            for (const tIdx of targets) {
              next[tIdx] = {
                hitAt: hitTime,
                dmg: (prev[tIdx]?.dmg ?? 0) + dmg,
                stunned: prev[tIdx]?.stunned,
                feared: (move === 'blood_tornado' || move === 'crimson_chains' || move === 'blood_blight') ? true : prev[tIdx]?.feared,
                burning: prev[tIdx]?.burning,
              }
            }
            return next
          })
          if (move === 'crimson_chains') setLilithLocalLinked(targets)
          if (move === 'blood_blight') setLilithLocalPuddle(true)
          if (move === 'blood_tornado') {
            timers.current.push(window.setTimeout(() => {
              setLilithLocalHits(prev => {
                const next = { ...prev }
                for (const tIdx of targets) {
                  if (next[tIdx]) next[tIdx] = { ...next[tIdx], feared: false }
                }
                return next
              })
            }, 5600))
          }
          timers.current.push(window.setTimeout(() => setLilithLocalPopups([]), popupHoldMs()))
        }, spec.impactMs))
      }
    }
  }

  function startGodzillaPracticeRaid(count: 1 | 5 | 12, opts?: { chest?: boolean; outcome?: 'victory' | 'defeat' }) {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    engine.start('godzilla', count, Boolean(opts?.chest), opts?.outcome, godzillaRainPreview ? 'rain' : undefined)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('Godzilla-testiraidia ei voitu käynnistää.')
      })
  }

  function triggerGodzillaLocalMove(move: GodzillaMove) {
    timers.current.forEach(clearTimeout)
    const now = performance.now()
    setLocalBossShatterAt(-Infinity)
    setGodzillaLocalPopups([])
    const count = godzillaPartySize
    const mid = Math.floor(count / 2)
    const targets = move === 'atomic_breath'
      ? Array.from({ length: Math.min(4, count) }, (_, i) => Math.max(0, Math.min(count - 1, mid - 1 + i)))
      : move === 'kaiju_stomp'
        ? Array.from({ length: Math.min(3, count) }, (_, i) => Math.max(0, Math.min(count - 1, mid - 1 + i)))
        : move === 'building_throw'
          ? Array.from({ length: Math.min(2, count) }, (_, i) => Math.max(0, Math.min(count - 1, mid - (count > 1 ? 1 : 0) + i)))
          : Array.from({ length: count }, (_, i) => i)
    setGodzillaTrial({ move, at: now, targetIndices: targets })
    const spec = godzillaCombat[move]
    if (spec?.shout) {
      if (move === 'intro') timers.current.push(window.setTimeout(() => shoutBossLocal(spec.shout), 2650))
      else shoutBossLocal(spec.shout)
    }
    if (move !== 'intro' && spec) {
      timers.current.push(window.setTimeout(() => {
        const hitTime = performance.now()
        setLocalCameraShakeAt(hitTime)
        const dmg = 'baseDamage' in spec ? spec.baseDamage : 16
        const statusText = move === 'atomic_breath'
          ? '⚡ ATOMISÄDE · 🔥 POLTTO!'
          : move === 'kaiju_stomp'
            ? '💥 JÄTTITALLAUS · STUN!'
            : move === 'building_throw'
              ? '🏢 KERROSTALON HEITTO!'
              : '🌊 TITAANIKARJAISU · 👁 VAHINKO -30% (3k)'
        setGodzillaLocalPopups(targets.map(tIdx => {
          const pos = actorTransform(tIdx, count).position
          return { id: `godzilla-local-${hitTime}-${tIdx}`, damage: dmg, statusText, position: [pos[0], pos[1] + 1.35, pos[2]], isCounter: true }
        }))
        setGodzillaLocalHits(prev => {
          const next = { ...prev }
          for (const tIdx of targets) {
            next[tIdx] = {
              hitAt: hitTime,
              dmg: (prev[tIdx]?.dmg ?? 0) + dmg,
              stunned: move === 'kaiju_stomp' ? true : prev[tIdx]?.stunned,
              feared: move === 'titan_roar' ? true : prev[tIdx]?.feared,
              burning: move === 'atomic_breath' ? true : prev[tIdx]?.burning,
            }
          }
          return next
        })
        if (move === 'kaiju_stomp' || move === 'titan_roar') {
          timers.current.push(window.setTimeout(() => {
            setGodzillaLocalHits(prev => {
              const next = { ...prev }
              for (const tIdx of targets) {
                if (next[tIdx]) next[tIdx] = { ...next[tIdx], stunned: move === 'kaiju_stomp' ? false : next[tIdx].stunned, feared: move === 'titan_roar' ? false : next[tIdx].feared }
              }
              return next
            })
          }, 5800))
        }
        timers.current.push(window.setTimeout(() => setGodzillaLocalPopups([]), popupHoldMs()))
      }, spec.impactMs))
    }
  }

  function startMuumipappaPracticeRaid(count: 1 | 5 | 12, opts?: { chest?: boolean; outcome?: 'victory' | 'defeat' }) {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    engine.start('muumipappa', count, Boolean(opts?.chest), opts?.outcome, muumipappaRainPreview ? 'rain' : undefined)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('Muumipappa-testiraidia ei voitu käynnistää.')
      })
  }

  function triggerMuumipappaLocalMove(move: MuumipappaMove) {
    timers.current.forEach(clearTimeout)
    const now = performance.now()
    setLocalBossShatterAt(-Infinity)
    setMuumipappaLocalPopups([])
    const count = muumipappaPartySize
    const mid = Math.floor(count / 2)
    const targets = move === 'groke_freeze'
      ? Array.from({ length: count }, (_, i) => i)
      : move === 'double_barrel'
        ? Array.from({ length: Math.min(2, count) }, (_, i) => Math.max(0, Math.min(count - 1, mid - (count > 1 ? 1 : 0) + i)))
        : Array.from({ length: Math.min(3, count) }, (_, i) => Math.max(0, Math.min(count - 1, mid - 1 + i)))
    setMuumipappaTrial({ move, at: now, targetIndices: targets })
    const spec = muumipappaCombat[move]
    if (spec?.shout) {
      if (move === 'intro') timers.current.push(window.setTimeout(() => shoutBossLocal(spec.shout), 2400))
      else shoutBossLocal(spec.shout)
    }
    if (move !== 'intro' && spec) {
      const times = 'impactTimesMs' in spec && Array.isArray(spec.impactTimesMs) ? spec.impactTimesMs : [spec.impactMs]
      times.forEach((ms, idxHit) => {
        timers.current.push(window.setTimeout(() => {
          const hitTime = performance.now()
          setLocalCameraShakeAt(hitTime)
          const dmg = 'baseDamage' in spec ? Math.round(spec.baseDamage / times.length) : 14
          const statusText = move === 'groke_freeze'
            ? '❄️ MÖRKÖ · JÄÄTYNYT!'
            : move === 'pipe_smoke'
              ? '💨 PIIPPUSAVU · SOKEUS 30%'
              : move === 'double_barrel'
                ? '🔫 TUPLAPIIPPU · STUN!'
                : '💥 HAULIKON PAUKKU!'
          setMuumipappaLocalPopups(targets.map(tIdx => {
            const pos = actorTransform(tIdx, count).position
            return { id: `muumipappa-local-${hitTime}-${idxHit}-${tIdx}`, damage: dmg, statusText, position: [pos[0], pos[1] + 1.35, pos[2]], isCounter: true }
          }))
          setMuumipappaLocalHits(prev => {
            const next = { ...prev }
            for (const tIdx of targets) {
              next[tIdx] = {
                hitAt: hitTime,
                dmg: (prev[tIdx]?.dmg ?? 0) + dmg,
                frozen: move === 'groke_freeze' ? true : prev[tIdx]?.frozen,
                stunned: move === 'double_barrel' ? true : prev[tIdx]?.stunned,
                feared: move === 'pipe_smoke' ? true : prev[tIdx]?.feared,
              }
            }
            return next
          })
          if (idxHit === times.length - 1 && (move === 'groke_freeze' || move === 'double_barrel' || move === 'pipe_smoke')) {
            timers.current.push(window.setTimeout(() => {
              setMuumipappaLocalHits(prev => {
                const next = { ...prev }
                for (const tIdx of targets) {
                  if (next[tIdx]) {
                    next[tIdx] = {
                      ...next[tIdx],
                      frozen: move === 'groke_freeze' ? false : next[tIdx].frozen,
                      stunned: move === 'double_barrel' ? false : next[tIdx].stunned,
                      feared: move === 'pipe_smoke' ? false : next[tIdx].feared,
                    }
                  }
                }
                return next
              })
            }, 5600))
          }
          timers.current.push(window.setTimeout(() => setMuumipappaLocalPopups([]), popupHoldMs()))
        }, ms))
      })
    }
  }

  function startWowPlayerPracticeRaid(count: 1 | 5 | 12, opts?: { chest?: boolean; outcome?: 'victory' | 'defeat' }) {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    engine.start('wow-player', count, Boolean(opts?.chest), opts?.outcome, wowPlayerRainPreview ? 'sunlight' : undefined)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('WoW-pelaaja-testiraidia ei voitu käynnistää.')
      })
  }

  function triggerWowPlayerLocalMove(move: WowPlayerMove) {
    timers.current.forEach(clearTimeout)
    const now = performance.now()
    setLocalBossShatterAt(-Infinity)
    setWowPlayerLocalPopups([])
    const count = wowPlayerPartySize
    const mid = Math.floor(count / 2)
    const targets = move === 'energy_spill' || move === 'mic_rage'
      ? Array.from({ length: count }, (_, i) => i)
      : move === 'hot_pocket'
        ? Array.from({ length: Math.min(2, count) }, (_, i) => Math.max(0, Math.min(count - 1, mid - (count > 1 ? 1 : 0) + i)))
        : Array.from({ length: Math.min(3, count) }, (_, i) => Math.max(0, Math.min(count - 1, mid - 1 + i)))
    setWowPlayerTrial({ move, at: now, targetIndices: targets })
    if (move === 'energy_spill') setWowLocalPuddle(true)
    const spec = wowPlayerCombat[move]
    if (spec?.shout) {
      if (move === 'intro') timers.current.push(window.setTimeout(() => shoutBossLocal(spec.shout), 2450))
      else shoutBossLocal(spec.shout)
    }
    if (move !== 'intro' && spec) {
      const times = 'impactTimesMs' in spec && Array.isArray(spec.impactTimesMs) ? spec.impactTimesMs : [spec.impactMs]
      times.forEach((ms, idxHit) => {
        timers.current.push(window.setTimeout(() => {
          const hitTime = performance.now()
          setLocalCameraShakeAt(hitTime)
          const dmg = 'baseDamage' in spec ? Math.round(spec.baseDamage / times.length) : 15
          const statusText = move === 'keyboard_smash'
            ? '⌨️ NÄPPÄIMISTÖMURSKA · STUN!'
            : move === 'energy_spill'
              ? '🥫 ENERGIAJUOMA · VAHINKO -20%'
              : move === 'mic_rage'
                ? '🎧 MIKKIRAIVO · KAUHU & SOKEUS'
                : '🍕 MIKROPIZZA · 🔥 POLTTO!'
          setWowPlayerLocalPopups(targets.map(tIdx => {
            const pos = actorTransform(tIdx, count).position
            return { id: `wow-local-${hitTime}-${idxHit}-${tIdx}`, damage: dmg, statusText, position: [pos[0], pos[1] + 1.35, pos[2]], isCounter: true }
          }))
          setWowPlayerLocalHits(prev => {
            const next = { ...prev }
            for (const tIdx of targets) {
              next[tIdx] = {
                hitAt: hitTime,
                dmg: (prev[tIdx]?.dmg ?? 0) + dmg,
                stunned: move === 'keyboard_smash' ? true : prev[tIdx]?.stunned,
                feared: move === 'energy_spill' || move === 'mic_rage' ? true : prev[tIdx]?.feared,
                burning: move === 'hot_pocket' ? true : prev[tIdx]?.burning,
              }
            }
            return next
          })
          if (idxHit === times.length - 1) {
            timers.current.push(window.setTimeout(() => {
              setWowPlayerLocalHits(prev => {
                const next = { ...prev }
                for (const tIdx of targets) {
                  if (next[tIdx]) {
                    next[tIdx] = {
                      ...next[tIdx],
                      stunned: move === 'keyboard_smash' ? false : next[tIdx].stunned,
                      feared: move === 'energy_spill' || move === 'mic_rage' ? false : next[tIdx].feared,
                      burning: move === 'hot_pocket' ? false : next[tIdx].burning,
                    }
                  }
                }
                return next
              })
            }, 5600))
          }
          timers.current.push(window.setTimeout(() => setWowPlayerLocalPopups([]), popupHoldMs()))
        }, ms))
      })
    }
  }

  function startGunslingerPracticeRaid(count: 1 | 5 | 12, opts?: { chest?: boolean; outcome?: 'victory' | 'defeat' }) {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    const weatherOverride = gunslingerWeatherPreview === 'clear' ? undefined : gunslingerWeatherPreview
    engine.start('gunslinger', count, Boolean(opts?.chest), opts?.outcome, weatherOverride)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('Billy the Kid -testiraidia ei voitu käynnistää.')
      })
  }

  function triggerGunslingerLocalMove(move: GunslingerMove) {
    timers.current.forEach(clearTimeout)
    const now = performance.now()
    setLocalBossShatterAt(-Infinity)
    setGunslingerLocalPopups([])
    const count = gunslingerPartySize
    const targets = move === 'quick_draw'
      ? (() => {
          if (count <= 3) return Array.from({ length: count }, (_, i) => i)
          const step = Math.max(1, Math.floor(count / 3))
          return [0, step, Math.min(count - 1, step * 2)]
        })()
      : move === 'twin_stun'
        ? (count <= 2 ? Array.from({ length: count }, (_, i) => i) : [0, count - 1])
        : Array.from({ length: count }, (_, i) => i)
    setGunslingerTrial({ move, at: now, targetIndices: targets })
    const spec = gunslingerCombat[move]
    if (spec?.shout) {
      if (move === 'intro') {
        // Speak line right AFTER finishing his walking air-shots & settling into standoff stance!
        timers.current.push(window.setTimeout(() => shoutBossLocal(spec.shout), 2450))
      } else {
        shoutBossLocal(spec.shout)
      }
    }
    if (move !== 'intro' && spec) {
      if (move === 'quick_draw') {
        const shotTimes = gunslingerCombat.quick_draw.impactTimesMs
        targets.forEach((tIdx, shotIdx) => {
          const delayMs = shotTimes[shotIdx] ?? (880 + shotIdx * 260)
          timers.current.push(window.setTimeout(() => {
            const hitTime = performance.now()
            setLocalCameraShakeAt(hitTime)
            const isCrit = Math.random() < 0.14
            const dmg = isCrit ? Math.round(gunslingerCombat.quick_draw.baseDamage * 1.45) : gunslingerCombat.quick_draw.baseDamage
            const pos = actorTransform(tIdx, count).position
            setGunslingerLocalPopups(prev => [
              ...prev,
              {
                id: `gunslinger-local-${hitTime}-${shotIdx}-${tIdx}`,
                damage: dmg,
                critical: isCrit,
                statusText: `${isCrit ? '💥 KRIT · ' : ''}🔫 PIKAVETO (${shotIdx + 1}/${targets.length})`,
                position: [pos[0], pos[1] + 1.35, pos[2]],
                isCounter: true,
              },
            ])
            setGunslingerLocalHits(prev => ({
              ...prev,
              [tIdx]: { hitAt: hitTime, dmg: (prev[tIdx]?.dmg ?? 0) + dmg },
            }))
            if (shotIdx === targets.length - 1) {
              timers.current.push(window.setTimeout(() => setGunslingerLocalPopups([]), popupHoldMs()))
            }
          }, delayMs))
        })
      } else {
        timers.current.push(window.setTimeout(() => {
          const hitTime = performance.now()
          setLocalCameraShakeAt(hitTime)
          const isCrit = Math.random() < 0.14
          const baseDmg = 'baseDamage' in spec ? spec.baseDamage : 14
          const dmg = isCrit ? Math.round(baseDmg * 1.45) : baseDmg
          const statusText = move === 'stare_down'
            ? '👁 PELKO (-30% DMG · 5k)'
            : move === 'twin_stun'
              ? `${isCrit ? '💥 KRIT · ' : ''}⚡ TUPLALAUKAUS · STUN 2k!`
              : `${isCrit ? '💥 KRIT · ' : ''}🔥 TUPLAREVOLVERIT!`
          const nextPopups: DamagePopup[] = targets.map(tIdx => {
            const pos = actorTransform(tIdx, count).position
            return {
              id: `gunslinger-local-${hitTime}-${tIdx}`,
              damage: dmg,
              critical: (move === 'dual_barrage' || move === 'twin_stun') && isCrit,
              statusText,
              position: [pos[0], pos[1] + 1.35, pos[2]],
              isCounter: true,
            }
          })
          setGunslingerLocalPopups(nextPopups)
          setGunslingerLocalHits(prev => {
            const next = { ...prev }
            for (const tIdx of targets) {
              next[tIdx] = {
                hitAt: hitTime,
                dmg: (prev[tIdx]?.dmg ?? 0) + dmg,
                stunned: move === 'twin_stun' ? true : prev[tIdx]?.stunned,
                knockedDown: move === 'dual_barrage',
                feared: move === 'stare_down' ? true : prev[tIdx]?.feared,
              }
            }
            return next
          })
          if (move === 'dual_barrage') {
            timers.current.push(window.setTimeout(() => {
              setGunslingerLocalHits(prev => {
                const next = { ...prev }
                for (const tIdx of targets) {
                  if (next[tIdx]) next[tIdx] = { ...next[tIdx], knockedDown: false }
                }
                return next
              })
            }, 1450))
          }
          if (move === 'twin_stun' || move === 'stare_down') {
            const clearMs = move === 'stare_down' ? 6800 : 5200
            timers.current.push(window.setTimeout(() => {
              setGunslingerLocalHits(prev => {
                const next = { ...prev }
                for (const tIdx of targets) {
                  if (next[tIdx]) {
                    next[tIdx] = {
                      ...next[tIdx],
                      stunned: move === 'twin_stun' ? false : next[tIdx].stunned,
                      feared: move === 'stare_down' ? false : next[tIdx].feared,
                    }
                  }
                }
                return next
              })
            }, clearMs))
          }
          timers.current.push(window.setTimeout(() => setGunslingerLocalPopups([]), popupHoldMs()))
        }, spec.impactMs))
      }
    }
  }

  function startSandwormPracticeRaid(count: 1 | 5 | 12, opts?: { chest?: boolean; outcome?: 'victory' | 'defeat' }) {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    engine.start('sandworm', count, Boolean(opts?.chest), opts?.outcome, sandwormStormPreview ? 'sandstorm' : undefined)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('Hiekkamato-testiraidia ei voitu käynnistää.')
      })
  }

  function triggerSandwormLocalMove(move: SandwormMove) {
    timers.current.forEach(clearTimeout)
    const now = performance.now()
    setLocalBossShatterAt(-Infinity)
    setSandwormLocalPopups([])
    const count = sandwormPartySize
    const mid = Math.floor(count / 2)
    const targets = move === 'burrow_quake'
      ? Array.from({ length: count }, (_, i) => i)
      : move === 'sky_dive'
        ? (() => {
            const max = Math.min(4, count)
            const start = Math.max(0, Math.min(count - max, mid - Math.floor(max / 2)))
            return Array.from({ length: max }, (_, i) => start + i)
          })()
        : [mid]
    setSandwormTrial({ move, at: now, targetIndices: targets })
    const spec = sandwormCombat[move]
    if (spec?.shout) shoutBossLocal(spec.shout)
    if (move !== 'intro' && spec) {
      const impactTimes: number[] = 'impactTimesMs' in spec ? spec.impactTimesMs : [spec.impactMs]
      impactTimes.forEach((delayMs, waveIdx) => {
        timers.current.push(window.setTimeout(() => {
          const hitTime = performance.now()
          setLocalCameraShakeAt(hitTime)
          const isCrit = Math.random() < 0.14
          const baseDmg = 'baseDamage' in spec ? spec.baseDamage : 16
          const dmg = isCrit ? Math.round(baseDmg * 1.45) : baseDmg
          const statusText = move === 'burrow_quake'
            ? `${isCrit ? '💥 KRIT · ' : ''}🌋 MAANJÄRISTYS (${waveIdx + 1}/3)`
            : move === 'sky_dive'
              ? `${isCrit ? '💥 KRIT · ' : ''}☄ ILMASYÖKSY · KAATUI!`
              : `${isCrit ? '💥 KRIT · ' : ''}🪨 KIVISYLKY (${waveIdx + 1}/3)`
          const nextPopups: DamagePopup[] = targets.map((tIdx) => {
            const pos = actorTransform(tIdx, count).position
            return {
              id: `sandworm-local-${hitTime}-${waveIdx}-${tIdx}`,
              damage: dmg,
              critical: isCrit,
              statusText,
              position: [pos[0], pos[1] + 1.35, pos[2]],
              isCounter: true,
            }
          })
          setSandwormLocalPopups(nextPopups)
          setSandwormLocalHits((prev) => {
            const next = { ...prev }
            for (const tIdx of targets) {
              next[tIdx] = {
                hitAt: hitTime,
                dmg: (prev[tIdx]?.dmg ?? 0) + dmg,
                stunned: false,
                knockedDown: move === 'sky_dive',
                burning: false,
              }
            }
            return next
          })
          if (waveIdx === impactTimes.length - 1) {
            timers.current.push(window.setTimeout(() => setSandwormLocalPopups([]), popupHoldMs()))
          }
        }, delayMs))
      })
    }
  }

  function startKittPracticeRaid(count: 1 | 5 | 12, opts?: { chest?: boolean; outcome?: 'victory' | 'defeat' }) {
    timers.current.forEach(clearTimeout)
    const engine = createPracticeRaid()
    demoEngine.current = engine
    setLocalBossShatterAt(-Infinity)
    setLocalTicker('')
    setReportDismissedId(null)
    setLandedCheers({})
    setLandedLoot({})
    setLootPopups([])
    engine.start('kitt', count, Boolean(opts?.chest), opts?.outcome)
      .then(next => {
        if (demoEngine.current !== engine) return
        if (next?.version !== 6) throw new Error('test raid')
        setDemoTable(next)
      })
      .catch(() => {
        if (demoEngine.current === engine) setLocalTicker('K.I.T.T.-testiraidia ei voitu käynnistää.')
      })
  }

  function triggerKittLocalMove(move: KittMove) {
    timers.current.forEach(clearTimeout)
    const now = performance.now()
    setLocalBossShatterAt(-Infinity)
    setKittLocalPopups([])
    const count = kittPartySize
    const mid = Math.floor(count / 2)
    const targets = move === 'ram_charge'
      ? (count >= 2 ? [Math.max(0, mid - 1), mid] : [0])
      : move === 'drone_smoke'
        ? Array.from(new Set(Array.from({ length: Math.min(3, count) }, (_, i) => Math.max(0, Math.min(count - 1, mid - 1 + i)))))
        : move === 'emp_pulse' || move === 'donut_sweep'
          ? Array.from({ length: count }, (_, i) => i)
          : [mid]
    setKittTrial({ move, at: now, targetIndices: targets })
    const spec = kittCombat[move]
    if (spec?.shout) shoutBossLocal(spec.shout)
    if (move !== 'intro' && spec) {
      timers.current.push(window.setTimeout(() => {
        const hitTime = performance.now()
        setLocalCameraShakeAt(hitTime)
        const dmg = 'baseDamage' in spec ? spec.baseDamage : 16
        const statusText = move === 'ram_charge'
          ? '★ TAINNUTETTU!'
          : move === 'drone_smoke'
            ? '💨 SOKEUTETTU (-30%)'
            : move === 'emp_pulse'
              ? '⚡ EMP (-15% DMG)'
              : move === 'donut_sweep'
                ? '🔥 SUDITUS!'
                : '🔥 POLTTO!'
        const nextPopups: DamagePopup[] = targets.map((tIdx) => {
          const pos = actorTransform(tIdx, count).position
          return {
            id: `kitt-local-${hitTime}-${tIdx}`,
            damage: dmg,
            statusText,
            position: [pos[0], pos[1] + 1.35, pos[2]],
            isCounter: true,
          }
        })
        setKittLocalPopups(nextPopups)
        setKittLocalHits((prev) => {
          const next = { ...prev }
          for (const tIdx of targets) {
            next[tIdx] = {
              hitAt: hitTime,
              dmg: (prev[tIdx]?.dmg ?? 0) + dmg,
              stunned: move === 'ram_charge',
              burning: move === 'donut_sweep' || move === 'turbo_boost',
            }
          }
          return next
        })
        timers.current.push(window.setTimeout(() => setKittLocalPopups([]), popupHoldMs()))
      }, spec.impactMs))
    }
  }

  function triggerTest(kind: TrialKind) {
    timers.current.forEach(clearTimeout)
    const now = performance.now()
    const actorPos = ikiActive ? seaActorTransform(IKI_LOCAL_SLOT).position : actorTransform(0, 1).position
    const bPos = ikiActive ? IKI_TARGET : bossTargetPos(bossId)
    setHit(undefined)
    if (kalmaActive && !Number.isFinite(localBossShatterAt) && (kind === 'fireball' || kind === 'ultimate')) {
      kalmaPreview.strike(kind === 'ultimate' ? 30 : 14, now)
    }

    if (kind === 'boss') {
      const current = previewBosses.findIndex(id => id === bossId)
      const nextBoss = previewBosses[(current + 1) % previewBosses.length]
      chooseBoss(nextBoss)
      setLocalTicker(`Areena vaihdettu: ${bossTitle(nextBoss)}`)
      timers.current.push(window.setTimeout(() => setLocalTicker(''), 2600))
      return
    }

    if (kind === 'raid5' || kind === 'raid10' || kind === 'chest_demo') {
      const count = seaActive && kind === 'chest_demo' ? 1
        : seaActive || graveyardActive || cavernActive || bossId === 'minotaur' ? 12 : kind === 'raid10' ? 10 : 5
      const engine = createPracticeRaid()
      demoEngine.current = engine
      setLocalBossShatterAt(-Infinity)
      setLocalTicker('')
      setReportDismissedId(null)
      setLandedCheers({})
      setLandedLoot({})
      setLootPopups([])
      engine.start(bossId, count, kind === 'chest_demo')
        .then(next => {
          if (demoEngine.current !== engine) return
          if (next?.version !== 6) throw new Error('test raid')
          setDemoTable(next)
        })
        .catch(() => {
          if (demoEngine.current === engine) setLocalTicker('Testiraidia ei voitu käynnistää.')
        })
      return
    }

    if (kind === 'gear') {
      setLoadout((c) => (c ?? 0) + 1)
      return
    }

    if (kind === 'damage' || kind === 'boss_slam') {
      const arm: 'left' | 'right' | 'both' = kind === 'boss_slam' ? (slamIndex.current++ % 2 === 0 ? 'left' : 'both') : 'left'
      setLocalBossTargetX(actorPos[0])
      setLocalBossSlamArm(arm)
      setLocalBossAtkAt(now)
      shoutBossLocal('💀 "MURSKAISKU!"')
      spawnLocalFx({ effect: 'impacts/crit-hit', palette: 'ice', size: 'small', position: bossHandPos(bossId, arm), loop: false }, 760)
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setWear((c) => Math.min(0.95, c + 0.28))
          setLocalHitAt(hitTime)
          setLocalCameraShakeAt(hitTime)
          if (kind === 'boss_slam') {
            setLocalKnockedDown(true)
            setLocalStunned(true)
            setLocalPopup({
              id: `slam-${hitTime}`,
              damage: 14,
              statusText: '★ TAINNUTETTU!',
              position: [actorPos[0], actorPos[1] + 1.48, actorPos[2]],
              isCounter: true,
            })
            timers.current.push(window.setTimeout(() => setLocalKnockedDown(false), 1250))
            timers.current.push(window.setTimeout(() => setLocalStunned(false), 4200))
            timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
          }
          if (bossId === 'warden') {
            // Centered EXACTLY on hero's tile (origin-anchored ground slam shockwave + crater!)
            spawnLocalFx(
              {
                effect: 'impacts/ground-slam',
                palette: 'ice',
                size: 'large',
                position: [actorPos[0], 0.05, actorPos[2]],
                loop: false,
              },
              2200,
            )
            spawnLocalFx(
              {
                effect: 'impacts/crit-hit',
                palette: 'ice',
                size: 'medium',
                position: [actorPos[0], 0.55, actorPos[2]],
                loop: false,
              },
              1200,
            )
          } else {
            const cFx = bossCounterEffectFor(bossId)
            spawnLocalFx({ effect: cFx.effect, palette: cFx.palette, size: cFx.size, position: [actorPos[0], actorPos[1] + 0.65, actorPos[2]], loop: false }, 1800)
          }
        }, 780),
      )
      return
    }

    if (kind === 'boss_sweep') {
      setLocalBossTargetX(0)
      setLocalBossSweepAt(now)
      shoutBossLocal('🐾 "RAAPAISU!"')
      spawnLocalFx({ effect: 'impacts/crit-hit', palette: 'ice', size: 'small', position: bossHandPos(bossId, 'right'), loop: false }, 740)
      // Wait for boss slow ominous claw pull-back (720ms) before snapping the 3D claw slash directly across the hero!
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setWear((c) => Math.min(0.95, c + 0.22))
          setLocalHitAt(hitTime)
          setLocalCameraShakeAt(hitTime)
          spawnLocalFx({ effect: 'melee/heavy-cleave', palette: 'ice', size: 'large', mirror: true, position: [actorPos[0], actorPos[1] + 0.62, actorPos[2]], loop: false }, 1500)
          spawnLocalFx({ effect: 'melee/claw-swipe', palette: 'ice', size: 'large', mirror: true, position: [actorPos[0], actorPos[1] + 0.56, actorPos[2]], loop: false }, 1400)
        }, 740),
      )
      return
    }

    if (kind === 'frost_breath') {
      setLocalBossTargetX(actorPos[0])
      setLocalBossBreathAt(now)
      shoutBossLocal('❄ "JÄÄHENKÄYS!"')
      const mouth = bossMouthPos(bossId)
      const heroMid: [number, number, number] = [actorPos[0], actorPos[1] + 0.62, actorPos[2]]
      timers.current.push(
        window.setTimeout(() => {
          spawnLocalFx(
            {
              effect: 'ice/frost-breath',
              palette: 'own',
              size: 'large',
              from: mouth,
              to: heroMid,
              beam: true,
              travelDuration: 1.55,
              loop: true,
            },
            1750,
          )
        }, 200),
      )
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setLocalFrozen(true)
          setLocalHitAt(hitTime)
          setLocalPopup({
            id: `freeze-${hitTime}`,
            damage: 9,
            statusText: '❄ JÄÄTYNYT!',
            position: [actorPos[0], actorPos[1] + 1.48, actorPos[2]],
            isCounter: true,
          })
          spawnLocalFx({ effect: 'ice/freeze', palette: 'ice', size: 'medium', position: [actorPos[0], actorPos[1] + 0.08, actorPos[2]], loop: false }, 2200)
          spawnLocalFx({ effect: 'ice/frost-nova', palette: 'ice', size: 'medium', position: [actorPos[0], 0.08, actorPos[2]], loop: false }, 1600)
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
        }, 680),
      )
      timers.current.push(
        window.setTimeout(() => {
          setLocalFrozen(false)
          spawnLocalFx({ effect: 'ice/ice-shatter', palette: 'ice', size: 'medium', position: [actorPos[0], actorPos[1] + 0.55, actorPos[2]], loop: false }, 1400)
        }, 5800),
      )
      return
    }

    function bindLocalSpiderWeb() {
      const applied = ++lastSpiderStatus.current.web
      setLocalWebbed(true)
      spiderStatusTimers.current.push(window.setTimeout(() => {
        if (lastSpiderStatus.current.web === applied) setLocalWebbed(false)
      }, 5300))
    }

    if (kind === 'spider_web') {
      setLocalBossTargetX(actorPos[0])
      setLocalBossWebAt(now)
      spawnLocalFx(spiderAttackFx('shot', now, actorPos), spiderAttacks.shot.durationMs)
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          bindLocalSpiderWeb()
          setLocalHitAt(hitTime)
          setLocalPopup({
            id: `web-${hitTime}`,
            damage: 7,
            statusText: '🕸 SEITISSÄ · -40% ISKU',
            position: [actorPos[0], actorPos[1] + 1.48, actorPos[2]],
            isCounter: true,
          })
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
        }, spiderAttacks.shot.impactMs),
      )
      return
    }

    if (kind === 'spider_bite') {
      setLocalBossTargetX(actorPos[0])
      setLocalBossBiteAt(now)
      spawnLocalFx(spiderAttackFx('bite', now, actorPos), spiderAttacks.bite.durationMs)
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          const applied = ++lastSpiderStatus.current.poison
          setLocalPoisoned(true)
          setWear((c) => Math.min(0.95, c + 0.25))
          setLocalHitAt(hitTime)
          setLocalCameraShakeAt(hitTime)
          setLocalPopup({
            id: `bite-${hitTime}`,
            damage: 15,
            statusText: 'MYRKKYPUREMA!',
            position: [actorPos[0], actorPos[1] + 1.48, actorPos[2]],
            isCounter: true,
          })
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
          for (const delay of [2200, 4400]) {
            spiderStatusTimers.current.push(window.setTimeout(() => {
              if (lastSpiderStatus.current.poison !== applied) return
              setLocalPoisonTickAt(performance.now())
              if (delay === 4400) setLocalPoisoned(false)
            }, delay))
          }
        }, spiderAttacks.bite.impactMs),
      )
      return
    }

    if (kind === 'web_rain') {
      setLocalBossTargetX(0)
      setLocalBossWebRainAt(now)
      spawnLocalFx(spiderAttackFx('rain', now), spiderAttacks.rain.durationMs)
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setWear((c) => Math.min(0.95, c + 0.20))
          setLocalHitAt(hitTime)
          setLocalCameraShakeAt(hitTime)
          bindLocalSpiderWeb()
          setLocalPopup({
            id: `rain-${hitTime}`,
            damage: 11,
            statusText: '🕸 SEITTISADE!',
            position: [actorPos[0], actorPos[1] + 1.52, actorPos[2]],
            isCounter: true,
          })
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
        }, spiderAttacks.rain.impactMs),
      )
      return
    }

    if (kind === 'ember_cleave') {
      const isTank = card.stats.role === 'Tankki'
      setLocalBossTargetX(actorPos[0])
      setLocalBossEmberCleaveAt(now)
      shoutBossLocal('⚔ "LAAVAMURSKA!"')
      spawnLocalFx({ effect: 'fire/flame-pillar', palette: 'fire', size: 'small', position: bossHandPos(bossId, 'right'), loop: false }, 780)
      setLocalTicker(isTank ? `🛡 ${card.name} torjui Tuhkakuninkaan Laavamurskan!` : `⚔ Tuhkakuningas: Laavamurska!`)
      // Start heavy-cleave windup & giant downward arc right as Tuhkakuningas raises his blade (sweeps boss → hero!)
      timers.current.push(
        window.setTimeout(() => {
          spawnLocalFx(
            {
              effect: 'melee/heavy-cleave',
              palette: 'fire',
              size: 'large',
              mirror: true,
              position: [actorPos[0] + 1.50, 0.14, actorPos[2] - 1.30],
              loop: false,
            },
            1900,
          )
        }, 280),
      )
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setWear((c) => Math.min(0.95, c + (isTank ? 0.14 : 0.30)))
          setLocalHitAt(hitTime)
          if (isTank) setLocalGuardAt(hitTime)
          setLocalCameraShakeAt(hitTime)
          setLocalPopup({
            id: `ecleave-${hitTime}`,
            damage: isTank ? 15 : 32,
            statusText: isTank ? '🛡 KILPIMUURI · TORJUTTU!' : '⚔ LAAVAMURSKA!',
            position: [actorPos[0], actorPos[1] + 1.52, actorPos[2]],
            isCounter: true,
          })
          spawnLocalFx({ effect: 'fire/flame-pillar', palette: 'fire', size: 'large', position: [actorPos[0], 0.06, actorPos[2]], loop: false }, 1800)
          if (isTank) {
            spawnLocalFx({ effect: 'holy/divine-shield', palette: 'gold', size: 'medium', position: [actorPos[0], actorPos[1] + 0.52, actorPos[2]], loop: false }, 1600)
          }
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
          timers.current.push(window.setTimeout(() => setLocalTicker(''), 3200))
        }, 800),
      )
      return
    }

    if (kind === 'ember_burn') {
      setLocalBossTargetX(actorPos[0])
      setLocalBossEmberBurnAt(now)
      shoutBossLocal('🔥 "POLTTOMERKKI!"')
      spawnLocalFx(
        { effect: 'fire/fireball', palette: 'fire', size: 'medium', from: bossHandPos(bossId, 'left'), to: [actorPos[0], actorPos[1] + 0.58, actorPos[2]], travelDuration: 0.52, loop: false },
        650,
      )
      setLocalTicker(`🔥 Tuhkakuningas polttomerkitsi: ${card.name} palaa 2 vuoroa!`)
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setLocalBurning(true)
          setLocalHitAt(hitTime)
          setLocalPopup({
            id: `eburn-${hitTime}`,
            damage: 13,
            statusText: '🔥 POLTTOMERKKI · 2 VUOROA',
            position: [actorPos[0], actorPos[1] + 1.52, actorPos[2]],
            isCounter: true,
          })
          spawnLocalFx({ effect: 'fire/fire-ring', palette: 'fire', size: 'medium', position: [actorPos[0], 0.055, actorPos[2]], groundPlane: true, loop: false }, 2200)
          spawnLocalFx({ effect: 'fire/fire-tornado', palette: 'fire', size: 'medium', position: [actorPos[0], 0.08, actorPos[2]], loop: false }, 1900)
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
        }, 460),
      )
      timers.current.push(window.setTimeout(() => { setLocalBurning(false); setLocalTicker('') }, 5600))
      return
    }

    if (kind === 'ember_nova') {
      setLocalBossTargetX(0)
      setLocalBossEmberNovaAt(now)
      shoutBossLocal('🌋 "FIRESTORM · TULIMYRSKY!"')
      spawnLocalFx({ effect: 'fire/flame-pillar', palette: 'fire', size: 'medium', position: bossHandPos(bossId, 'both'), loop: false }, 650)
      setLocalTicker('🌋 Tuhkakuningas laukaisi Tulimyrskyn koko areenalle!')
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setWear((c) => Math.min(0.95, c + 0.24))
          setLocalHitAt(hitTime)
          setLocalCameraShakeAt(hitTime)
          setLocalBurning(true)
          setLocalPopup({
            id: `enova-${hitTime}`,
            damage: 19,
            statusText: '🌋 TULIMYRSKY!',
            position: [actorPos[0], actorPos[1] + 1.54, actorPos[2]],
            isCounter: true,
          })
          spawnLocalFx({ effect: 'fire/fire-ring', palette: 'fire', size: 'large', position: [0, 0.055, 0.65], groundPlane: true, loop: false }, 2200)
          for (const [ri, rx] of [-1.05, 0, 1.05].entries()) {
            spawnLocalFx({ effect: 'fire/flame-pillar', palette: 'fire', size: 'medium', seed: 31 + ri * 7, position: [rx, 0.06, 0.72], loop: false }, 2000)
          }
          spawnLocalFx({ effect: 'explosions/big-explosion', palette: 'fire', size: 'large', position: [0, 0.72, 0.35], loop: false }, 1800)
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
        }, 520),
      )
      timers.current.push(window.setTimeout(() => { setLocalBurning(false); setLocalTicker('') }, 5600))
      return
    }

    if (kind === 'angler_jet' || kind === 'angler_lure' || kind === 'angler_wave') {
      setLocalBossTargetX(kind === 'angler_wave' ? 0 : actorPos[0])
      setLocalBossAtkAt(now)
      shoutBossLocal(kind === 'angler_jet' ? '💧 "SYVYYSPAINE!"' : kind === 'angler_lure' ? '💡 "LYHTYLOUKKU!"' : '🌊 "HYÖKYAALTO!"')
      spawnLocalFx(
        {
          effect: kind === 'angler_lure' ? 'lightning/chain-lightning' : 'water/splash',
          palette: kind === 'angler_lure' ? 'lightning' : 'water',
          size: 'medium',
          from: bossMouthPos(bossId),
          to: [actorPos[0], actorPos[1] + 0.58, actorPos[2]],
          beam: kind === 'angler_jet',
          travelDuration: 0.56,
          loop: false,
        },
        720,
      )
      const label =
        kind === 'angler_jet'
          ? '💧 Syvyysahven: Syvyyspaine!'
          : kind === 'angler_lure'
            ? '💡 Syvyysahven: Lyhtyloukku tainnuttaa!'
            : '🌊 Syvyysahven laukaisi Hyökyaallon!'
      setLocalTicker(label)
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setWear((c) => Math.min(0.95, c + 0.22))
          setLocalHitAt(hitTime)
          setLocalCameraShakeAt(hitTime)
          if (kind === 'angler_lure') {
            setLocalStunned(true)
            timers.current.push(window.setTimeout(() => setLocalStunned(false), 4200))
          }
          setLocalPopup({
            id: `${kind}-${hitTime}`,
            damage: kind === 'angler_wave' ? 18 : kind === 'angler_jet' ? 22 : 12,
            statusText: kind === 'angler_lure' ? '💡 TAINNUTETTU!' : kind === 'angler_wave' ? '🌊 HYÖKYAALTO!' : '💧 SYVYYSPAINE!',
            position: [actorPos[0], actorPos[1] + 1.52, actorPos[2]],
            isCounter: true,
          })
          spawnLocalFx(
            {
              effect: kind === 'angler_lure' ? 'lightning/chain-lightning' : 'water/geyser',
              palette: kind === 'angler_lure' ? 'ice' : 'water',
              size: 'large',
              position: kind === 'angler_wave' ? [0, 0.08, 0.65] : [actorPos[0], 0.08, actorPos[2]],
              loop: false,
            },
            2000,
          )
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
          timers.current.push(window.setTimeout(() => setLocalTicker(''), 3200))
        }, 480),
      )
      return
    }

    if (kind === 'wasp_sting' || kind === 'wasp_honey' || kind === 'wasp_swarm') {
      setLocalBossTargetX(kind === 'wasp_swarm' ? 0 : actorPos[0])
      setLocalBossAtkAt(now)
      shoutBossLocal(kind === 'wasp_sting' ? '☠ "MYRKKYPISTO!"' : kind === 'wasp_honey' ? '🍯 "HUNAJA-ANSA!"' : '🐝 "PARVI-ISKU!"')
      spawnLocalFx(
        {
          effect: kind === 'wasp_honey' ? 'projectiles/magic-missile' : 'projectiles/arrow',
          palette: kind === 'wasp_honey' ? 'gold' : 'poison',
          size: 'medium',
          from: bossMouthPos(bossId),
          to: [actorPos[0], actorPos[1] + 0.58, actorPos[2]],
          travelDuration: 0.52,
          loop: false,
        },
        680,
      )
      const label =
        kind === 'wasp_sting'
          ? '☠ Ampiaiskuningatar: Myrkkypisto!'
          : kind === 'wasp_honey'
            ? '🍯 Ampiaiskuningatar: Hunaja-ansa!'
            : '🐝 Ampiaiskuningatar: Parvi-isku (AoE)!'
      setLocalTicker(label)
      timers.current.push(
        window.setTimeout(() => {
          const hitTime = performance.now()
          setWear((c) => Math.min(0.95, c + 0.24))
          setLocalHitAt(hitTime)
          setLocalCameraShakeAt(hitTime)
          if (kind === 'wasp_sting' || kind === 'wasp_swarm') {
            setLocalPoisoned(true)
            timers.current.push(window.setTimeout(() => setLocalPoisoned(false), 5400))
          }
          if (kind === 'wasp_honey') {
            setLocalWebbed(true)
            timers.current.push(window.setTimeout(() => setLocalWebbed(false), 5400))
          }
          setLocalPopup({
            id: `${kind}-${hitTime}`,
            damage: kind === 'wasp_sting' ? 20 : kind === 'wasp_swarm' ? 16 : 11,
            statusText: kind === 'wasp_honey' ? '🍯 HUNAJA-ANSA!' : kind === 'wasp_swarm' ? '🐝 PARVI-ISKU!' : '☠ MYRKKY!',
            position: [actorPos[0], actorPos[1] + 1.52, actorPos[2]],
            isCounter: true,
          })
          spawnLocalFx(
            {
              effect: kind === 'wasp_honey' ? 'nature/root-snare' : 'nature/acid-splash',
              palette: kind === 'wasp_honey' ? 'gold' : 'poison',
              size: 'large',
              position: kind === 'wasp_swarm' ? [0, 0.08, 0.65] : [actorPos[0], 0.12, actorPos[2]],
              groundPlane: kind === 'wasp_honey',
              loop: false,
            },
            2000,
          )
          timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
          timers.current.push(window.setTimeout(() => setLocalTicker(''), 3200))
        }, 480),
      )
      return
    }

    if (kind === 'fireball' || kind === 'burn') {
      // Phase 1 (0..1350ms): Card catches fire, floats skill callout & gently lifts off table while hero charges up!
      setLocalCharging(true)
      setLocalChargingSkill('🔥 TULIPALLO')
      setLocalBurning(true)
      setLocalFireAt(now)
      // Phase 2 (1350ms): Flames extinguish IMMEDIATELY as hero fires the diagonal fireball!
      timers.current.push(
        window.setTimeout(() => {
          setLocalCharging(false)
          setLocalChargingSkill('')
          setLocalBurning(false)
          setLocalFireAt(-Infinity)
          setLocalAttackAt(performance.now())
          spawnLocalFx(
            {
              effect: 'fire/fireball',
              palette: 'fire',
              size: 'large',
              from: [actorPos[0], actorPos[1] + 0.76, actorPos[2]],
              to: bPos,
              travelDuration: 0.95,
              loop: true,
            },
            1350,
          )
        }, 1350),
      )
      // Phase 3 (2280ms): Fireball impacts boss with explosion & recoil!
      timers.current.push(
        window.setTimeout(() => {
          setLocalBossHitAt(performance.now())
          spawnLocalFx({ effect: 'explosions/small-explosion', palette: 'fire', size: 'large', position: bPos, loop: false }, 1500)
        }, 2280),
      )
      return
    }

    if (kind === 'ultimate') {
      setLocalFrozen(false)
      setLocalKnockedDown(false)
      setLocalStunned(false)
      setLocalUlt(100)
      setLocalUltAt(now)
      const ultDef = heroUltimateFor(draft.hero?.name)
      const isBuff = ultDef.kind === 'buff' || ultDef.kind === 'heal_buff'
      const fxTarget: [number, number, number] = isBuff
        ? [actorPos[0], ultDef.groundPlane ? 0.055 : 0.72, actorPos[2]]
        : ultImpactPos(ultDef.effect, ultDef.groundPlane, bossId, bPos)
      if (ultDef.effect === 'shadow/eclipse') {
        // Lilith Varjopimennys: dark eclipse orb gathers briefly (860ms) then DETONATES violently with zero lingering orb!
        spawnLocalFx(
          {
            effect: 'shadow/eclipse',
            palette: ultDef.palette,
            size: ultDef.size,
            position: fxTarget,
            loop: true,
          },
          860,
        )
        timers.current.push(
          window.setTimeout(() => {
            setLocalBossHitAt(performance.now())
            setLocalCameraShakeAt(performance.now())
            spawnLocalFx(
              {
                effect: 'shadow/dark-explosion',
                palette: 'arcane',
                size: 'large',
                position: fxTarget,
                loop: false,
              },
              1650,
            )
            spawnLocalFx(
              {
                effect: 'explosions/plasma-explosion',
                palette: ultDef.secondaryPalette ?? 'arcane',
                size: 'large',
                position: fxTarget,
                loop: false,
              },
              1650,
            )
          }, 760),
        )
      } else {
        spawnLocalFx(
          {
            effect: ultDef.effect,
            palette: ultDef.palette,
            size: ultDef.size,
            position: fxTarget,
            groundPlane: !!ultDef.groundPlane,
            loop: false,
          },
          2700,
        )
        if (ultDef.secondaryEffect) {
          spawnLocalFx(
            {
              effect: ultDef.secondaryEffect,
              palette: ultDef.secondaryPalette ?? ultDef.palette,
              size: ultDef.size,
              position: ultDef.secondaryGround ? [fxTarget[0], 0.055, fxTarget[2]] : fxTarget,
              groundPlane: !!ultDef.secondaryGround,
              loop: false,
            },
            2500,
          )
        }
        if (!isBuff) {
          timers.current.push(
            window.setTimeout(() => {
              setLocalBossHitAt(performance.now())
              setLocalCameraShakeAt(performance.now())
            }, 420),
          )
        }
      }
      setLocalPopup({
        id: `ult-${now}`,
        damage: isBuff ? 0 : Math.round(card.stats.attack * (ultDef.damageMult ?? 2.3)),
        critical: !isBuff,
        statusText: isBuff ? `⚡ ${ultDef.buffText ?? ultDef.name.toUpperCase()}` : `⚡ ${ultDef.name.toUpperCase()}!`,
        position: isBuff ? [actorPos[0], actorPos[1] + 1.56, actorPos[2]] : [bPos[0], bPos[1] + 0.65, bPos[2] + 0.2],
      })
      timers.current.push(window.setTimeout(() => setLocalPopup(null), popupHoldMs()))
      return
    }

    if (kind === 'destroy') {
      setLocalDestroyAt(now)
      setLocalFallen(true)
      setLocalBurning(false)
      setLocalCharging(false)
      setLocalTicker(`💀 ${card.name} kaatui — kortti repeytyi kahtia!`)
      spawnLocalFx({ effect: 'shadow/dark-explosion', palette: 'shadow', size: 'small', position: [actorPos[0], actorPos[1] + 0.45, actorPos[2]], loop: false }, 950)
      return
    }

    if (kind === 'shatter') {
      setLocalBossShatterAt(now)
      if (!cavernActive && !sandwormArenaActive && !gunslingerArenaActive && !lilithArenaActive && !godzillaArenaActive && !muumipappaArenaActive && !wowPlayerArenaActive) {
        spawnLocalFx({ effect: 'explosions/plasma-explosion', palette: 'arcane', size: 'large', position: bPos, loop: false }, 2400)
      }
      return
    }

    if (kind === 'reset') {
      setWear(0)
      setLocalUlt(0)
      setLoadout(undefined)
      setLocalLiveFx([])
      setLocalAttackAt(-Infinity)
      setLocalHitAt(-Infinity)
      setLocalFireAt(-Infinity)
      setLocalBurning(false)
      setLocalCharging(false)
      setLocalFrozen(false)
      clearLocalSpiderStatus()
      setLocalKnockedDown(false)
      setLocalStunned(false)
      setLocalFallen(false)
      setLocalUltAt(-Infinity)
      setLocalDestroyAt(-Infinity)
      setLocalPopup(null)
      setLandedCheers({})
      setLandedLoot({})
      setLootPopups([])
      setReportDismissedId(null)
      setLocalBossHitAt(-Infinity)
      setLocalBossAtkAt(-Infinity)
      setLocalBossTargetX(0)
      setLocalBossSweepAt(-Infinity)
      setLocalBossBreathAt(-Infinity)
      setLocalBossWebAt(-Infinity)
      setLocalBossBiteAt(-Infinity)
      setLocalBossWebRainAt(-Infinity)
      setLocalBossEmberCleaveAt(-Infinity)
      setLocalBossEmberBurnAt(-Infinity)
      setLocalBossEmberNovaAt(-Infinity)
      setLocalBossShatterAt(-Infinity)
      setLocalSpiderArrivalAt(undefined)
      setLocalCameraShakeAt(-Infinity)
      setLocalGuardAt(-Infinity)
      setLocalTicker('')
      setFlippedIds({})
      if (roundActive && !demoTable && !showcase) {
        workshopFetch('?admin=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset_round', bossId }),
        }).catch(() => {})
      }
    }
  }

  // Build active RaidScene view from shared server round
  const roundView = useMemo(() => {
    if (!round || round.phase === 'IDLE') return null
    const nowEpoch = roundClock
    const nowPerf = performance.now()
    const phaseAge = Math.max(0, nowEpoch - round.startedAt)
    const elapsed = round.phase === 'PLAY_CARD' ? -1 : round.phase === 'REWARD'
      ? (round.timeline.at(-1)?.atMs ?? 0) + 2400 + phaseAge : phaseAge
    const count = round.slots.length
    const bPos = bossTargetPos(round.bossId)
    const seaRound = round.bossId === 'iki-turso'
    const positionOf = (index: number) => seaRound ? seaActorTransform(slotIndexFor(index, count)).position
      : actorTransform(index, count).position
    let encounterKalmaTrial: KalmaTrial | undefined = round.bossId === 'kalma' && round.phase === 'PLAY_CARD' && round.scheduled
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined
    let encounterKelaTrial: KelaTrial | undefined = round.bossId === 'kela' && round.phase === 'PLAY_CARD'
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin, targetIndices: [] } : undefined
    let encounterKittTrial: KittTrial | undefined = round.bossId === 'kitt' && round.phase === 'PLAY_CARD'
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined
    let encounterSandwormTrial: SandwormTrial | undefined = round.bossId === 'sandworm' && round.phase === 'PLAY_CARD'
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined
    let encounterGunslingerTrial: GunslingerTrial | undefined = round.bossId === 'gunslinger' && round.phase === 'PLAY_CARD'
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined
    let encounterLilithTrial: LilithTrial | undefined = round.bossId === 'lilith' && round.phase === 'PLAY_CARD'
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined
    let encounterLilithLinked: number[] = []
    let encounterLilithLinkedTurns = 0
    let encounterLilithPuddleTurns = 0
    let encounterGodzillaTrial: GodzillaTrial | undefined = round.bossId === 'godzilla' && round.phase === 'PLAY_CARD'
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined
    let encounterMuumipappaTrial: MuumipappaTrial | undefined = round.bossId === 'muumipappa' && round.phase === 'PLAY_CARD'
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined
    let encounterWowPlayerTrial: WowPlayerTrial | undefined = round.bossId === 'wow-player' && round.phase === 'PLAY_CARD'
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined
    let encounterWowPuddleTurns = 0
    const jackpotDrops: ChestDrop[] = []
    const jackpotShow: JackpotShow | undefined = round.bossId === 'jackpot' || round.bossId === 'mimic'
      ? { rewards: round.jackpotRewards, ...(round.phase === 'PLAY_CARD' ? { introAt: round.startedAt - performance.timeOrigin } : {}) }
      : undefined
    const mimicShow: MimicShow | undefined = round.bossId === 'mimic' ? { actions: [] } : undefined
    let minotaurMove: MinotaurSceneMove | undefined
    const kalmaCombat = {
      shieldHp: 0, shieldMaxHp: Math.ceil(round.bossMaxHp / 3), shieldAt: -Infinity,
      skullsAt: -Infinity, skullTargetIndices: [] as number[], skullHitAt: -Infinity,
    }
    let seaTrial: IkiTrial | undefined = seaRound && round.phase === 'PLAY_CARD' && round.scheduled
      ? { move: 'intro', at: round.startedAt - performance.timeOrigin } : undefined

    const auras = partyAuras(round.slots)
    const slotState = new Map(
      round.slots.map((s, idx) => {
        const st = cardStats(s.draft, round.catalogRules)
        return [
          s.id,
          {
            id: s.id,
            draft: s.draft,
            element: st.element,
            hp: s.startHp,
            maxHp: s.maxHp,
            shieldHp: st.startShield ?? 0,
            ult: s.startUlt,
            faceDown: round.phase === 'PLAY_CARD',
            fallen: s.condition.fallen,
            frozen: false,
            stunned: false,
            knockedDown: false,
            webbed: false,
            poisoned: false,
            feared: false,
            poisonTickAt: -Infinity,
            guarded: false,
            buffs: {
              atk: false,
              shield: auras.shield > 0 || (st.startShield ?? 0) > 0,
              crit: false,
              doubleAtk: (st.doubleAttack ?? 0) > 0,
              loot: auras.lootQuantity > 0 || (st.lootLuck ?? 0) > 0,
            },
            charging: false,
            chargingSkillName: '',
            burning: false,
            attackAt: -Infinity,
            followup: false,
            shieldBash: false,
            hitAt: -Infinity,
            guardAt: -Infinity,
            dodgeAt: -Infinity,
            ultAt: -Infinity,
            fireAt: -Infinity,
            destroyAt: -Infinity,
            cheerAt: -Infinity,
            activeTurn: false,
            seed: idx + 1.37,
          },
        ]
      }),
    )

    let bossHp = round.phase === 'REWARD' ? round.bossHp : round.bossMaxHp
    let bossHitAt = -Infinity
    let bossAtkAt = -Infinity
    let bossSlamArm: 'left' | 'right' | 'both' = 'left'
    let bossTargetX = 0
    let bossSweepAt = -Infinity
    let bossBreathAt = -Infinity
    let bossWebAt = -Infinity
    let bossBiteAt = -Infinity
    let bossWebRainAt = -Infinity
    let bossEmberCleaveAt = -Infinity
    let bossEmberBurnAt = -Infinity
    let bossEmberNovaAt = -Infinity
    let bossShatterAt = -Infinity
    let cameraShakeAt = -Infinity
    let combatTicker = ''
    let bossShout = ''
    let hudCast: { key: string; at: number } | undefined
    const popups: DamagePopup[] = []
    const liveFx: PatchFxSpec[] = []
    const popupLifeMs = Math.max(2200, Math.round(getDevRenderSettings().popupDuration * 1000) + 550)

    const BOSS_SHOUT_BY_KIND: Record<string, string> = {
      boss_slam: '💀 "MURSKAISKU!"',
      boss_sweep: '🐾 "RAAPAISU!"',
      frost_breath: '❄ "JÄÄHENKÄYS!"',
      spider_web: '🕸 "SEITTILAUKAUS!"',
      spider_bite: '🕷 "MYRKKYPUREMA!"',
      web_rain: '🕸 "SEITTISADE!"',
      ember_cleave: '⚔ "LAAVAMURSKA!"',
      ember_burn: '🔥 "POLTTOMERKKI!"',
      ember_nova: '🌋 "FIRESTORM · TULIMYRSKY!"',
      angler_jet: '💧 "SYVYYSPAINE!"',
      angler_lure: '💡 "LYHTYLOUKKU!"',
      angler_wave: '🌊 "HYÖKYAALTO!"',
      wasp_sting: '☠ "MYRKKYPISTO!"',
      wasp_honey: '🍯 "HUNAJA-ANSA!"',
      wasp_swarm: '🐝 "PARVI-ISKU!"',
    }

    for (const ev of round.timeline) {
      if (ev.atMs > elapsed) break
      const ageMs = elapsed - ev.atMs
      const perfAt = nowPerf - ageMs
      const fxStart = liveFx.length
      const authoredAt = round.startedAt + ev.atMs - performance.timeOrigin
      if (ageMs < 3600 && round.phase === 'REVEAL_AND_BATTLE') {
        const key = bossCastKey(ev)
        if (key && key !== 'intro') hudCast = { key, at: authoredAt }
      }

      if (ev.bossHp !== undefined) bossHp = ev.bossHp
      if (ev.ticker && ageMs < 4000) combatTicker = ev.ticker
      if (BOSS_SHOUT_BY_KIND[ev.kind] && ageMs < 1950) {
        bossShout = BOSS_SHOUT_BY_KIND[ev.kind]
      }

      if (ev.kind === 'mimic_reveal' && mimicShow) {
        mimicShow.revealAt = perfAt
        if (ageMs > mimicCombat.reveal.impactMs - 400 && ageMs < mimicCombat.reveal.impactMs + 2200) bossShout = mimicCombat.reveal.shout
        if (Math.abs(ageMs - mimicCombat.reveal.impactMs) < 520) cameraShakeAt = perfAt + mimicCombat.reveal.impactMs
      } else if ((ev.kind === 'mimic_move' || ev.kind === 'mimic_steal') && ev.mimicMove && ev.mimicMove !== 'intro' && mimicShow) {
        const steal = ev.kind === 'mimic_steal'
        mimicShow.actions.push({
          move: ev.mimicMove, at: perfAt, fromId: steal ? ev.slotId : undefined,
          targetIds: steal ? [] : ev.mimicTargets?.length ? ev.mimicTargets : ev.targetId ? [ev.targetId] : [],
        })
        if (ageMs < 1950) bossShout = mimicCombat[ev.mimicMove]?.shout ?? ''
        if (steal && ev.slotId) {
          const caster = slotState.get(ev.slotId)
          if (caster) {
            if (ev.ultAfter !== undefined) caster.ult = ev.ultAfter
            caster.ultAt = perfAt
          }
          for (const st of slotState.values()) if (!st.fallen && (ev.feared || ev.critReduced)) st.feared = true
          if (ageMs < popupLifeMs) {
            popups.push({
              id: ev.id, position: [bPos[0], bPos[1] + 1.4, bPos[2] + 0.4], damage: -(ev.healed ?? 0), isCounter: false,
              statusText: `✨ VARASTI: ${ev.ultName ?? 'BUFFI'}`,
            })
          }
        }
      } else if (ev.kind === 'mimic_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.poisoned) slot.poisoned = true
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const hitFx = MIMIC_HIT_FX[ev.mimicMove ?? '']
            if (hitFx && !ev.dodged && ageMs < 950) {
              liveFx.push({ id: ev.id + '-mimic', effect: hitFx.effect, palette: hitFx.palette, size: hitFx.size, position: [x, y + 0.6, z], loop: false })
            }
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.mimicMove === 'mirror' ? `🪞 OMA ISKU TAKAISIN (${ev.mirrored ?? ev.damage})`
              : ev.stunned ? '👅 TAINNUTETTU!' : ev.poisoned ? '🦷 MYRKKYKUOLA!' : ev.blinded ? '🎰 SOKEUS · 50 % VUORO' : ev.guarded ? '🛡 TORJUI!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'kela_move' && ev.kelaMove) {
        const targetIndices = (ev.kelaTargets ?? []).map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterKelaTrial = { move: ev.kelaMove, at: authoredAt, targetIndices }
        const skill = kelaCombat[ev.kelaMove]
        if (ageMs < skill.impactMs + 350) bossShout = skill.shout
      } else if (ev.kind === 'kitt_move' && ev.kittMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.kittTargets?.length ? ev.kittTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterKittTrial = { move: ev.kittMove, at, targetIndices }
        if (ageMs < 1950) bossShout = kittCombat[ev.kittMove]?.shout ?? ''
      } else if ((ev.kind === 'kitt_hit' || ev.kind === 'kela_hit') && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
            if (ev.knockdown) slot.knockedDown = ageMs < 1350
            if (ev.poisoned) {
              slot.poisoned = true
              slot.poisonTickAt = perfAt
            }
            if (ev.burning) {
              slot.burning = true
              slot.fireAt = perfAt
            }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged
              ? '💨 VÄISTI!'
              : ev.guarded
                ? '🛡 TORJUI!'
                : ev.stunned
                  ? '★ TAINNUTETTU!'
                  : ev.blinded
                    ? '💨 SOKEUTETTU (-30%)'
                    : ev.paperwork ? 'LIITE PUUTTUU · −30 %'
                    : ev.empWeakened
                      ? '⚡ EMP (-15% DMG)'
                      : ev.poisoned
                        ? '☠ SAVUPOMMI!'
                        : ev.burning
                          ? '🔥 POLTTO!'
                          : undefined
            // The common paperwork penalty already appears in the ticker. Keep simultaneous hits readable.
            const forms = ev.kelaMove === 'hakemusrumba' && count > 1
            popups.push({
              id: ev.id,
              position: [x, y + 1.12 + (forms && index % 2 ? .54 : 0), z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: forms ? (ev.dodged ? '💨' : !ev.damage ? '🛡' : undefined)
                : ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'lilith_move' && ev.lilithMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.lilithTargets?.length ? ev.lilithTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterLilithTrial = { move: ev.lilithMove, at, targetIndices }
        if (ev.lilithMove === 'crimson_chains' && targetIndices.length >= 2) {
          encounterLilithLinked = targetIndices.slice(0, 2)
          encounterLilithLinkedTurns = lilithCombat.crimson_chains.linkRounds ?? 2
        } else if (encounterLilithLinkedTurns > 0) {
          encounterLilithLinkedTurns -= 1
          if (encounterLilithLinkedTurns <= 0) encounterLilithLinked = []
        }
        if (ev.lilithMove === 'blood_blight') {
          encounterLilithPuddleTurns = lilithCombat.blood_blight.critPenaltyRounds ?? 2
        } else if (encounterLilithPuddleTurns > 0) {
          encounterLilithPuddleTurns -= 1
        }
        if (ageMs < 1950) bossShout = lilithCombat[ev.lilithMove]?.shout ?? ''
      } else if (ev.kind === 'lilith_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.linkShared ? '⛓ JAETTU LINKKIVAHINKO!' : ev.linked ? '⛓ SIELULINKKI (2k)!' : ev.critReduced ? '🩸 VERILÄTÄKKÖ (KRIT -50%)' : ev.blinded && ev.feared ? '🌪 KAUHU & SOKEUS (30% OHI)' : ev.stunned ? '⛓ TAINNUTETTU!' : ev.feared ? '👁 PELKO (-25% DMG · 2k)' : ev.burning ? '🔥 VERITULI!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'godzilla_move' && ev.godzillaMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.godzillaTargets?.length ? ev.godzillaTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterGodzillaTrial = { move: ev.godzillaMove, at, targetIndices }
        if (ageMs < 1950) bossShout = godzillaCombat[ev.godzillaMove]?.shout ?? ''
      } else if (ev.kind === 'godzilla_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.stunned ? '💥 TAINNUTETTU!' : ev.feared ? '👁 PELKO (-30% DMG · 3k)' : ev.burning ? '⚡ ATOMIPOLTTO!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'muumipappa_move' && ev.muumipappaMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.muumipappaTargets?.length ? ev.muumipappaTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterMuumipappaTrial = { move: ev.muumipappaMove, at, targetIndices }
        if (ageMs < 1950) bossShout = muumipappaCombat[ev.muumipappaMove]?.shout ?? ''
      } else if (ev.kind === 'muumipappa_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.blinded) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.frozen) slot.frozen = true
            if (ev.stunned) slot.stunned = true
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.frozen ? '❄️ JÄÄTYNYT!' : ev.stunned ? '💥 TAINNUTETTU!' : ev.blinded ? '💨 SOKEUS 30%' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'wow_player_move' && ev.wowPlayerMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.wowPlayerTargets?.length ? ev.wowPlayerTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterWowPlayerTrial = { move: ev.wowPlayerMove, at, targetIndices }
        if (ev.wowPlayerMove === 'energy_spill') encounterWowPuddleTurns = 2
        if (ageMs < 1950) bossShout = wowPlayerCombat[ev.wowPlayerMove]?.shout ?? ''
      } else if (ev.kind === 'wow_player_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.blinded) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.stunned ? '⌨️ TAINNUTETTU!' : ev.blinded ? '🎧 KAUHU & SOKEUS' : ev.feared ? '🥫 VAHINKO -20%' : ev.burning ? '🔥 PIZZAPOLTTO!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'gunslinger_move' && ev.gunslingerMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.gunslingerTargets?.length ? ev.gunslingerTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterGunslingerTrial = { move: ev.gunslingerMove, at, targetIndices }
        if (ageMs < 1950) bossShout = gunslingerCombat[ev.gunslingerMove]?.shout ?? ''
      } else if (ev.kind === 'gunslinger_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.knockdown) slot.knockedDown = ageMs < 1350
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged
              ? '💨 VÄISTI!'
              : ev.guarded
                ? '🛡 TORJUI!'
                : ev.stunned
                  ? `⚡ TAINNUTETTU (${ev.stunTurns ?? 2}k)!`
                  : ev.feared
                    ? '👁 PELKO (-30% DMG · 5k)'
                    : ev.knockdown
                      ? '🔥 KAATUI!'
                      : ev.gunslingerMove === 'quick_draw'
                        ? '🔫 PIKAVETO!'
                        : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'lilith_move' && ev.lilithMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.lilithTargets?.length ? ev.lilithTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterLilithTrial = { move: ev.lilithMove, at, targetIndices }
        if (ev.lilithMove === 'crimson_chains' && targetIndices.length >= 2) {
          encounterLilithLinked = targetIndices.slice(0, 2)
          encounterLilithLinkedTurns = lilithCombat.crimson_chains.linkRounds ?? 2
        } else if (encounterLilithLinkedTurns > 0) {
          encounterLilithLinkedTurns -= 1
          if (encounterLilithLinkedTurns <= 0) encounterLilithLinked = []
        }
        if (ev.lilithMove === 'blood_blight') {
          encounterLilithPuddleTurns = lilithCombat.blood_blight.critPenaltyRounds ?? 2
        } else if (encounterLilithPuddleTurns > 0) {
          encounterLilithPuddleTurns -= 1
        }
        if (ageMs < 1950) bossShout = lilithCombat[ev.lilithMove]?.shout ?? ''
      } else if (ev.kind === 'lilith_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.linkShared ? '⛓ JAETTU LINKKIVAHINKO!' : ev.linked ? '⛓ SIELULINKKI (2k)!' : ev.critReduced ? '🩸 VERILÄTÄKKÖ (KRIT -50%)' : ev.blinded && ev.feared ? '🌪 KAUHU & SOKEUS (30% OHI)' : ev.stunned ? '⛓ TAINNUTETTU!' : ev.feared ? '👁 PELKO (-25% DMG · 2k)' : ev.burning ? '🔥 VERITULI!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'godzilla_move' && ev.godzillaMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.godzillaTargets?.length ? ev.godzillaTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterGodzillaTrial = { move: ev.godzillaMove, at, targetIndices }
        if (ageMs < 1950) bossShout = godzillaCombat[ev.godzillaMove]?.shout ?? ''
      } else if (ev.kind === 'godzilla_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.stunned ? '💥 TAINNUTETTU!' : ev.feared ? '👁 PELKO (-30% DMG · 3k)' : ev.burning ? '⚡ ATOMIPOLTTO!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'sandworm_move' && ev.sandwormMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.sandwormTargets?.length ? ev.sandwormTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterSandwormTrial = { move: ev.sandwormMove, at, targetIndices }
        if (ageMs < 1950) bossShout = sandwormCombat[ev.sandwormMove]?.shout ?? ''
      } else if (ev.kind === 'sandworm_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
            if (ev.knockdown) slot.knockedDown = ageMs < 1350
            if (ev.burning) {
              slot.burning = true
              slot.fireAt = perfAt
            }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged
              ? '💨 VÄISTI!'
              : ev.guarded
                ? '🛡 TORJUI!'
                : ev.stunned
                  ? '★ TAINNUTETTU!'
                  : ev.knockdown
                    ? '🏜 KAATUI!'
                    : ev.blinded
                      ? '🌪 SOKEUTETTU (-30%)'
                      : ev.burning
                        ? '🔥 POLTTO!'
                        : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'lilith_move' && ev.lilithMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.lilithTargets?.length ? ev.lilithTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterLilithTrial = { move: ev.lilithMove, at, targetIndices }
        if (ev.lilithMove === 'crimson_chains' && targetIndices.length >= 2) {
          encounterLilithLinked = targetIndices.slice(0, 2)
          encounterLilithLinkedTurns = lilithCombat.crimson_chains.linkRounds ?? 2
        } else if (encounterLilithLinkedTurns > 0) {
          encounterLilithLinkedTurns -= 1
          if (encounterLilithLinkedTurns <= 0) encounterLilithLinked = []
        }
        if (ev.lilithMove === 'blood_blight') {
          encounterLilithPuddleTurns = lilithCombat.blood_blight.critPenaltyRounds ?? 2
        } else if (encounterLilithPuddleTurns > 0) {
          encounterLilithPuddleTurns -= 1
        }
        if (ageMs < 1950) bossShout = lilithCombat[ev.lilithMove]?.shout ?? ''
      } else if (ev.kind === 'lilith_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.linkShared ? '⛓ JAETTU LINKKIVAHINKO!' : ev.linked ? '⛓ SIELULINKKI (2k)!' : ev.critReduced ? '🩸 VERILÄTÄKKÖ (KRIT -50%)' : ev.blinded && ev.feared ? '🌪 KAUHU & SOKEUS (30% OHI)' : ev.stunned ? '⛓ TAINNUTETTU!' : ev.feared ? '👁 PELKO (-25% DMG · 2k)' : ev.burning ? '🔥 VERITULI!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'godzilla_move' && ev.godzillaMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.godzillaTargets?.length ? ev.godzillaTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterGodzillaTrial = { move: ev.godzillaMove, at, targetIndices }
        if (ageMs < 1950) bossShout = godzillaCombat[ev.godzillaMove]?.shout ?? ''
      } else if (ev.kind === 'godzilla_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.stunned ? '💥 TAINNUTETTU!' : ev.feared ? '👁 PELKO (-30% DMG · 3k)' : ev.burning ? '⚡ ATOMIPOLTTO!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'muumipappa_move' && ev.muumipappaMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.muumipappaTargets?.length ? ev.muumipappaTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterMuumipappaTrial = { move: ev.muumipappaMove, at, targetIndices }
        if (ageMs < 1950) bossShout = muumipappaCombat[ev.muumipappaMove]?.shout ?? ''
      } else if (ev.kind === 'muumipappa_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.blinded) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.frozen) slot.frozen = true
            if (ev.stunned) slot.stunned = true
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.frozen ? '❄️ JÄÄTYNYT!' : ev.stunned ? '💥 TAINNUTETTU!' : ev.blinded ? '💨 SOKEUS 30%' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'wow_player_move' && ev.wowPlayerMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.wowPlayerTargets?.length ? ev.wowPlayerTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterWowPlayerTrial = { move: ev.wowPlayerMove, at, targetIndices }
        if (ev.wowPlayerMove === 'energy_spill') encounterWowPuddleTurns = 2
        if (ageMs < 1950) bossShout = wowPlayerCombat[ev.wowPlayerMove]?.shout ?? ''
      } else if (ev.kind === 'wow_player_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.blinded) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.stunned ? '⌨️ TAINNUTETTU!' : ev.blinded ? '🎧 KAUHU & SOKEUS' : ev.feared ? '🥫 VAHINKO -20%' : ev.burning ? '🔥 PIZZAPOLTTO!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'gunslinger_move' && ev.gunslingerMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.gunslingerTargets?.length ? ev.gunslingerTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterGunslingerTrial = { move: ev.gunslingerMove, at, targetIndices }
        if (ageMs < 1950) bossShout = gunslingerCombat[ev.gunslingerMove]?.shout ?? ''
      } else if (ev.kind === 'gunslinger_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.knockdown) slot.knockedDown = ageMs < 1350
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged
              ? '💨 VÄISTI!'
              : ev.guarded
                ? '🛡 TORJUI!'
                : ev.stunned
                  ? `⚡ TAINNUTETTU (${ev.stunTurns ?? 2}k)!`
                  : ev.feared
                    ? '👁 PELKO (-30% DMG · 5k)'
                    : ev.knockdown
                      ? '🔥 KAATUI!'
                      : ev.gunslingerMove === 'quick_draw'
                        ? '🔫 PIKAVETO!'
                        : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'lilith_move' && ev.lilithMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.lilithTargets?.length ? ev.lilithTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterLilithTrial = { move: ev.lilithMove, at, targetIndices }
        if (ev.lilithMove === 'crimson_chains' && targetIndices.length >= 2) {
          encounterLilithLinked = targetIndices.slice(0, 2)
          encounterLilithLinkedTurns = lilithCombat.crimson_chains.linkRounds ?? 2
        } else if (encounterLilithLinkedTurns > 0) {
          encounterLilithLinkedTurns -= 1
          if (encounterLilithLinkedTurns <= 0) encounterLilithLinked = []
        }
        if (ev.lilithMove === 'blood_blight') {
          encounterLilithPuddleTurns = lilithCombat.blood_blight.critPenaltyRounds ?? 2
        } else if (encounterLilithPuddleTurns > 0) {
          encounterLilithPuddleTurns -= 1
        }
        if (ageMs < 1950) bossShout = lilithCombat[ev.lilithMove]?.shout ?? ''
      } else if (ev.kind === 'lilith_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.linkShared ? '⛓ JAETTU LINKKIVAHINKO!' : ev.linked ? '⛓ SIELULINKKI (2k)!' : ev.critReduced ? '🩸 VERILÄTÄKKÖ (KRIT -50%)' : ev.blinded && ev.feared ? '🌪 KAUHU & SOKEUS (30% OHI)' : ev.stunned ? '⛓ TAINNUTETTU!' : ev.feared ? '👁 PELKO (-25% DMG · 2k)' : ev.burning ? '🔥 VERITULI!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'godzilla_move' && ev.godzillaMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const ids = ev.godzillaTargets?.length ? ev.godzillaTargets : (ev.targetId ? [ev.targetId] : [])
        const targetIndices = ids.map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        encounterGodzillaTrial = { move: ev.godzillaMove, at, targetIndices }
        if (ageMs < 1950) bossShout = godzillaCombat[ev.godzillaMove]?.shout ?? ''
      } else if (ev.kind === 'godzilla_hit' && ev.targetId) {
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.feared || ev.linked || ev.critReduced) slot.feared = true
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
            if (ev.stunned) slot.stunned = true
            if (ev.burning) { slot.burning = true; slot.fireAt = perfAt }
          }
          if (ageMs < 520) cameraShakeAt = perfAt
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            const statusText = ev.dodged ? '💨 VÄISTI!' : ev.guarded ? '🛡 TORJUI!' : ev.stunned ? '💥 TAINNUTETTU!' : ev.feared ? '👁 PELKO (-30% DMG · 3k)' : ev.burning ? '⚡ ATOMIPOLTTO!' : undefined
            popups.push({
              id: ev.id,
              position: [x, y + 1.12, z],
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              critical: ev.critical,
              statusText: ev.critical && !ev.dodged ? (statusText ? `💥 KRIT · ${statusText}` : '💥 KRIITTINEN!') : statusText,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'kalma_move' && ev.kalmaMove) {
        const at = round.startedAt + ev.atMs - performance.timeOrigin
        const index = round.slots.findIndex(slot => slot.id === ev.targetId)
        encounterKalmaTrial = { move: ev.kalmaMove, at, targetIndex: index >= 0 ? index : undefined }
        if (ev.kalmaMove === 'skulls') {
          kalmaCombat.skullsAt = at
          kalmaCombat.skullTargetIndices = (ev.kalmaSkullTargets ?? (ev.targetId ? [ev.targetId] : []))
            .map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        } else if (ev.kalmaMove === 'shield') {
          kalmaCombat.shieldAt = at
          kalmaCombat.shieldHp = ev.kalmaShieldHp ?? 0
        }
      } else if (ev.kind === 'kalma_block') {
        kalmaCombat.shieldHp = ev.kalmaShieldHp ?? 0
        if (ageMs < popupLifeMs) popups.push({ id: ev.id, damage: ev.damage ?? 0, statusText: 'KILPILUUSTO',
          position: [bPos[0] + .55, bPos[1], bPos[2] + .35] })
      } else if (ev.kind === 'iki_move' && ev.move) {
        const index = round.slots.findIndex(slot => slot.id === ev.targetId)
        seaTrial = { move: ev.move, at: round.startedAt + ev.atMs - performance.timeOrigin, targetIndex: index >= 0 ? slotIndexFor(index, count) : undefined }
      } else if (ev.kind === 'minotaur_move' && ev.minotaurMove) {
        const index = round.slots.findIndex(slot => slot.id === ev.targetId)
        if (index >= 0) minotaurMove = { attack: ev.minotaurMove, target: positionOf(index), at: perfAt }
      } else if ((ev.kind === 'iki_hit' || ev.kind === 'kalma_hit' || ev.kind === 'kalma_skull_hit' || ev.kind === 'minotaur_hit') && ev.targetId) {
        if (ev.kind === 'kalma_skull_hit') {
          kalmaCombat.skullHitAt = round.startedAt + ev.atMs - performance.timeOrigin
          kalmaCombat.skullTargetIndices = (ev.kalmaSkullTargets ?? [ev.targetId])
            .map(id => round.slots.findIndex(slot => slot.id === id)).filter(i => i >= 0)
        }
        const slot = slotState.get(ev.targetId)
        if (slot) {
          if (ev.slotHp !== undefined) slot.hp = ev.slotHp
          if (ev.ultAfter !== undefined) slot.ult = ev.ultAfter
          if (ev.shieldAfter !== undefined) slot.shieldHp = ev.shieldAfter
          if (ev.dodged) slot.dodgeAt = perfAt
          else {
            slot.hitAt = perfAt
            if (ev.guarded) slot.guardAt = perfAt
          }
          if (ageMs < popupLifeMs) {
            const index = round.slots.findIndex(entry => entry.id === ev.targetId)
            const [x, y, z] = positionOf(index)
            if (ev.kind === 'minotaur_hit' && !ev.dodged && ageMs < 620) {
              liveFx.push({ id: ev.id + '-minotaur', effect: 'melee/punch', palette: 'gold', size: 'small',
                position: [x, y + .7, z], loop: false, travelDuration: .52 })
            }
            popups.push({
              id: ev.id,
              position: [x, y + .98, z],
              damage: ev.damage ?? 0,
              critical: ev.critical,
              statusText: ev.dodged ? 'VÄISTI!' : ev.guarded ? 'TORJUI!' : ev.critical ? '💥 KRIITTINEN!' : undefined,
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'reveal' && ev.slotId) {
        const s = slotState.get(ev.slotId)
        if (s) s.faceDown = false
      } else if (ev.kind === 'charge' && ev.slotId) {
        const s = slotState.get(ev.slotId)
        if (s) {
          s.faceDown = false
          s.charging = ageMs < 1580
          s.chargingSkillName =
            ageMs < 1850
              ? skillLabelFor(ev.weapon, s.element, Boolean(ev.ultimate), s.draft.hero?.name, ev.shieldBash !== false)
              : ''
          // Only ignite fire flames during charge for fire-element spellcasters (bow/shield/relic/blade keep their own skill aura!)
          const isFireCaster = s.element === 'fire' && (s.draft.weapon === 'wand' || !s.draft.weapon)
          s.burning = ageMs < 1580 && isFireCaster
          s.activeTurn = ageMs < 1580
        }
      } else if (ev.kind === 'poison_tick' && ev.slotId) {
        const s = slotState.get(ev.slotId)
        const idx = round.slots.findIndex((r) => r.id === ev.slotId)
        if (s) {
          if (ev.slotHp !== undefined) s.hp = ev.slotHp
          if (ev.shieldAfter !== undefined) s.shieldHp = ev.shieldAfter
          s.poisoned = Boolean(ev.poisoned)
          s.poisonTickAt = perfAt
          s.hitAt = perfAt
        }
        if (idx >= 0) {
          const aPos = positionOf(idx)
          if (ageMs < 1350) {
            liveFx.push({ id: ev.id + '-ptick', effect: 'nature/poison-cloud', palette: 'poison', size: 'small', position: [aPos[0], 0.35, aPos[2]], loop: false })
          }
          if (ageMs < popupLifeMs) {
            popups.push({
              id: ev.id + '-ppop',
              damage: ev.damage ?? 0,
              statusText: '☠ MYRKKY!',
              position: [aPos[0], aPos[1] + 1.50, aPos[2]],
              isCounter: true,
            })
          }
        }
      } else if (ev.kind === 'burn_tick' && ev.slotId) {
        const s = slotState.get(ev.slotId)
        const idx = round.slots.findIndex((r) => r.id === ev.slotId)
        if (s) {
          if (ev.slotHp !== undefined) s.hp = ev.slotHp
          if (ev.shieldAfter !== undefined) s.shieldHp = ev.shieldAfter
          s.burning = Boolean(ev.burning)
          s.hitAt = perfAt
        }
        if (idx >= 0) {
          const aPos = positionOf(idx)
          if (ageMs < 1350) {
            liveFx.push({ id: ev.id + '-btick', effect: 'fire/flame-pillar', palette: 'fire', size: 'small', position: [aPos[0], 0.06, aPos[2]], loop: false })
          }
          if (ageMs < popupLifeMs) {
            popups.push({
              id: ev.id + '-bpop',
              damage: ev.damage ?? 0,
              statusText: '🔥 POLTTO!',
              position: [aPos[0], aPos[1] + 1.50, aPos[2]],
              isCounter: true,
            })
          }
        }
      } else if (ev.kind === 'frozen_skip' && ev.slotId) {
        const s = slotState.get(ev.slotId)
        const idx = round.slots.findIndex((r) => r.id === ev.slotId)
        if (s) {
          s.frozen = false
          s.charging = false
          s.burning = false
        }
        if (idx >= 0) {
          const aPos = positionOf(idx)
          if (ageMs < 1400) {
            liveFx.push({ id: ev.id + '-thaw', effect: 'ice/ice-shatter', palette: 'ice', size: 'medium', position: [aPos[0], aPos[1] + 0.55, aPos[2]], loop: false })
          }
          if (ageMs < popupLifeMs) {
            popups.push({
              id: ev.id + '-skip',
              damage: 0,
              statusText: '❄ JÄÄTYNYT · VUORO OHITETTU',
              position: [aPos[0], aPos[1] + 1.48, aPos[2]],
            })
          }
        }
      } else if (ev.kind === 'stun_skip' && ev.slotId) {
        const s = slotState.get(ev.slotId)
        const idx = round.slots.findIndex((r) => r.id === ev.slotId)
        if (s) {
          s.stunned = ev.blinded ? s.stunned : Boolean(ev.stunTurnsLeft && ev.stunTurnsLeft > 0)
          s.knockedDown = false
          s.charging = false
          s.burning = false
        }
        if (idx >= 0 && ageMs < popupLifeMs) {
          const aPos = positionOf(idx)
          popups.push({
            id: ev.id + '-stunskip',
            damage: 0,
            statusText: ev.blinded ? '🎰 SOKAISTUNUT · VUORO MENETETTY' : '★ TAINNUTETTU · VUORO OHITETTU',
            position: [aPos[0], aPos[1] + 1.48, aPos[2]],
          })
        }
      } else if (ev.kind === 'buff_ultimate' && ev.slotId) {
        const s = slotState.get(ev.slotId)
        const idx = round.slots.findIndex((r) => r.id === ev.slotId)
        if (s) {
          s.faceDown = false
          s.charging = false
          s.burning = false
          if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
          s.ultAt = perfAt
          s.activeTurn = ageMs < 1150
        }
        if (ev.hits) {
          for (const h of ev.hits) {
            const ally = slotState.get(h.targetId)
            const aIdx = round.slots.findIndex((r) => r.id === h.targetId)
            if (ally) {
              const prevHp = ally.hp
              ally.hp = h.slotHp
              const healedAmt = Math.max(0, h.slotHp - prevHp)
              if (h.shieldAfter !== undefined) ally.shieldHp = h.shieldAfter
              const ultDef = heroUltimateFor(s?.draft.hero?.name)
              if (ev.buffAtk) ally.buffs.atk = true
              if (ev.buffShield || (ev.shieldGrant ?? 0) > 0 || (h.shieldAfter ?? 0) > 0) ally.buffs.shield = true
              if (ev.buffCrit) ally.buffs.crit = true
              if (ev.buffLoot) ally.buffs.loot = true
              if (ultDef.cleanse) {
                ally.frozen = false
                ally.stunned = false
                ally.webbed = false
                ally.burning = false
                ally.poisoned = false
              }
              if (healedAmt > 0 && aIdx >= 0) {
                const allyPos = positionOf(aIdx)
                const pct = Math.max(1, Math.round((healedAmt / Math.max(1, ally.maxHp)) * 100))
                if (ageMs < 2600) {
                  liveFx.push({ id: `${ev.id}-aheal-${h.targetId}`, effect: 'holy/heal', palette: 'heal', size: 'medium', position: [allyPos[0], allyPos[1] + 0.55, allyPos[2]], loop: false })
                }
                if (ageMs < popupLifeMs) {
                  popups.push({
                    id: `${ev.id}-ahpop-${h.targetId}`,
                    damage: healedAmt,
                    statusText: `💚 HEALED +${pct}%`,
                    target: ally.draft.player || ally.draft.hero?.name || 'Nyx',
                    position: [allyPos[0], allyPos[1] + 1.56, allyPos[2]],
                    isHeal: true,
                  })
                }
              }
            }
          }
        }
        if (idx >= 0 && s) {
          const aPos = positionOf(idx)
          if (ageMs < 2500) {
            const ultDef = heroUltimateFor(s.draft.hero?.name)
            liveFx.push({
              id: ev.id + '-bult',
              effect: ultDef.effect,
              palette: ultDef.palette,
              size: ultDef.size,
              position: ultDef.groundPlane ? [0, 0.055, 0.72] : [aPos[0], 0.65, aPos[2]],
              groundPlane: !!ultDef.groundPlane,
              loop: false,
            })
            if (ultDef.secondaryEffect) {
              liveFx.push({
                id: ev.id + '-bult2',
                effect: ultDef.secondaryEffect,
                palette: ultDef.secondaryPalette ?? ultDef.palette,
                size: ultDef.size,
                position: ultDef.secondaryGround ? [0, 0.055, 0.72] : [aPos[0], 0.65, aPos[2]],
                groundPlane: !!ultDef.secondaryGround,
                loop: false,
              })
            }
          }
          if (ageMs < popupLifeMs) {
            popups.push({
              id: ev.id + '-buffpop',
              damage: 0,
              statusText: `⚡ ${ev.buffText || (ev.ultName ?? 'BUFF').toUpperCase()}`,
              position: [aPos[0], aPos[1] + 1.56, aPos[2]],
            })
          }
        }
      } else if ((ev.kind === 'attack' || ev.kind === 'ultimate') && ev.slotId) {
        const s = slotState.get(ev.slotId)
        const idx = round.slots.findIndex((r) => r.id === ev.slotId)
        if (s) {
          s.faceDown = false
          s.charging = false
          s.burning = false
          if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
          if (ev.webbedTurns !== undefined) s.webbed = ev.webbedTurns > 0
          if (!ev.fearWeakened) s.feared = false
          if (ev.kind === 'ultimate') s.ultAt = perfAt
          else {
            s.attackAt = perfAt
            s.followup = Boolean(ev.doubleAttack)
            s.shieldBash = ev.shieldBash === true
          }
          s.activeTurn = ageMs < 1050
        }
        if (!ev.missed && ageMs < 2500 && idx >= 0 && s) {
          const aPos = positionOf(idx)
          if (ev.kind === 'ultimate') {
            const ultDef = heroUltimateFor(s.draft.hero?.name)
            const fxPos = ultImpactPos(ultDef.effect, ultDef.groundPlane, round.bossId, bPos)
            if (ultDef.effect === 'shadow/eclipse') {
              // Lilith Varjopimennys: dark orb charges 0..860ms then explodes cleanly with zero lingering orb!
              if (ageMs < 860) {
                liveFx.push({
                  id: ev.id + '-ult',
                  effect: 'shadow/eclipse',
                  palette: ultDef.palette,
                  size: ultDef.size,
                  position: fxPos,
                  loop: true,
                })
              }
              if (ageMs >= 760 && ageMs < 2400) {
                liveFx.push({
                  id: ev.id + '-ult-boom1',
                  effect: 'shadow/dark-explosion',
                  palette: 'arcane',
                  size: 'large',
                  position: fxPos,
                  loop: false,
                })
                liveFx.push({
                  id: ev.id + '-ult-boom2',
                  effect: 'explosions/plasma-explosion',
                  palette: ultDef.secondaryPalette ?? 'arcane',
                  size: 'large',
                  position: fxPos,
                  loop: false,
                })
              }
            } else {
              liveFx.push({
                id: ev.id + '-ult',
                effect: ultDef.effect,
                palette: ultDef.palette,
                size: ultDef.size,
                position: fxPos,
                groundPlane: !!ultDef.groundPlane,
                loop: false,
              })
              if (ultDef.secondaryEffect) {
                liveFx.push({
                  id: ev.id + '-ult2',
                  effect: ultDef.secondaryEffect,
                  palette: ultDef.secondaryPalette ?? ultDef.palette,
                  size: ultDef.size,
                  position: ultDef.secondaryGround ? [bPos[0], 0.055, bPos[2]] : fxPos,
                  groundPlane: !!ultDef.secondaryGround,
                  loop: false,
                })
              }
            }
          } else if (ageMs >= 580) {
            // Wait until hero's 0..560ms wind-up completes and arm snaps into the strike before spawning the impact/projectile FX!
            const atkFx = attackEffectFor(ev.weapon, s.element, ev.shieldBash !== false)
            liveFx.push(
              atkFx.travel
                ? {
                    id: ev.id + '-atk',
                    effect: atkFx.effect,
                    palette: atkFx.palette,
                    size: atkFx.size,
                    beam: atkFx.beam,
                    sourceSlot: ev.slotId,
                    from: ev.weapon === 'bow'
                      ? [aPos[0] + (bPos[0] - aPos[0]) * 0.07, aPos[1] + 0.95, aPos[2] + (bPos[2] - aPos[2]) * 0.07]
                      : [aPos[0], aPos[1] + 0.72, aPos[2]],
                    to: bPos,
                    travelDuration: atkFx.beam ? 0.85 : 0.72,
                    loop: !atkFx.beam,
                  }
                : { id: ev.id + '-atk', effect: atkFx.effect, palette: atkFx.palette, size: atkFx.size, position: bPos, loop: false },
            )
            if (atkFx.effect === 'holy/shield-bash') {
              liveFx.push({ id: ev.id + '-shwave', effect: 'impacts/ground-slam', palette: 'gold', size: 'medium', position: [bPos[0], 0.14, bPos[2]], loop: false })
            }
            if (atkFx.effect === 'fire/fireball' && ageMs >= 1220 && ageMs < 2400) {
              liveFx.push({ id: ev.id + '-boom', effect: 'explosions/small-explosion', palette: 'fire', size: 'medium', position: bPos, loop: false })
            }
            if (ev.critical && ageMs >= 1050 && ageMs < 2400) {
              liveFx.push({ id: ev.id + '-crit', effect: 'impacts/crit-hit', palette: 'gold', size: 'medium', position: bPos, loop: false })
            }
          }
        }
        if (!ev.missed && ageMs >= 580 && ageMs < 1550) bossHitAt = perfAt + (ev.kind === 'ultimate' ? 680 : 960)
        if ((ev.damage || ev.missed) && ageMs >= 580 && ageMs < 580 + popupLifeMs) {
          const tagParts: string[] = []
          if (ev.missed) tagParts.push(ev.blindMiss ? '💨 SOKEUTETTU · HUTI!' : ev.weatherMiss ? '🌪 HIEKKAMYRSKY · HUTI!' : 'HUTI')
          if (ev.paperwork && !ev.missed) tagParts.push('HAKEMUS −30 %')
          if (ev.empWeakened && !ev.missed) tagParts.push('⚡ EMP -15%')
          if (ev.fearWeakened && !ev.missed) tagParts.push('👁 PELKO -30%')
          if (ev.kind === 'ultimate' && ev.ultName) tagParts.push(`⚡ ${ev.ultName.toUpperCase()}!`)
          if (ev.shieldBash) tagParts.push('🛡 KILPI-ISKU · AGGRO!')
          if (ev.doubleAttack) tagParts.push('⚡ TUPLAISKU!')
          if (ev.resisted) tagParts.push('🛡 KESTÄVYYS -40%')
          else if (ev.weakHit) tagParts.push('💥 HEIKKOUS +30%')
          popups.push({
            id: ev.id,
            damage: ev.damage ?? 0,
            critical: ev.critical,
            statusText: tagParts.length ? tagParts.join(' · ') : undefined,
            delay: ev.kind === 'ultimate' ? 280 : 380,
            target: round.bossName,
            ultGain: ev.ultGain,
            position: [bPos[0] + (idx - (count - 1) / 2) * 0.22, bPos[1] + 0.58, bPos[2] + 0.2],
          })
        }
      } else if ((ev.kind === 'counter' || ev.kind === 'boss_slam') && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        const aPos = idx >= 0 ? positionOf(idx) : ([0, 0.03, 0.74] as [number, number, number])
        if (s) {
          if (ev.slotHp !== undefined) s.hp = ev.slotHp
          if (ev.shieldAfter !== undefined) s.shieldHp = ev.shieldAfter
          if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
          if (ev.dodged) {
            s.dodgeAt = perfAt + 420
          } else {
            if (ev.stunned) s.stunned = true
            if (ev.knockdown && ageMs >= 520 && ageMs < 1650) s.knockedDown = true
            if (ev.guarded || (ev.shieldBlocked ?? 0) > 0) {
              s.guarded = ageMs < 1600
              s.guardAt = perfAt + 420
            }
            s.hitAt = perfAt + 520
          }
        }
        bossAtkAt = perfAt
        bossSlamArm = ev.arm ?? 'left'
        bossTargetX = aPos[0]
        if (ev.kind === 'boss_slam' && ageMs >= 500 && ageMs < 1150) {
          cameraShakeAt = perfAt + 520
        }
        if (idx >= 0 && ageMs < 720) {
          // Hand wind-up telegraph flare right on the boss's raised fist before slamming down!
          liveFx.push({
            id: ev.id + '-handcharge',
            effect: 'impacts/crit-hit',
            palette: round.bossId === 'ember' ? 'fire' : round.bossId === 'angler' ? 'water' : 'ice',
            size: 'small',
            position: bossHandPos(round.bossId, bossSlamArm),
            loop: false,
          })
        }
        if (idx >= 0 && ageMs >= 720 && ageMs < 2900) {
          if (ev.kind === 'boss_slam') {
            liveFx.push({ id: ev.id + '-slam', effect: 'impacts/ground-slam', palette: 'ice', size: 'large', position: [aPos[0], 0.05, aPos[2]], loop: false })
            liveFx.push({ id: ev.id + '-slamhit', effect: 'impacts/crit-hit', palette: 'ice', size: 'medium', position: [aPos[0], 0.55, aPos[2]], loop: false })
          } else {
            const cFx = bossCounterEffectFor(round.bossId)
            liveFx.push({ id: ev.id + '-cnt', effect: cFx.effect, palette: cFx.palette, size: cFx.size, position: [aPos[0], aPos[1] + 0.65, aPos[2]], loop: false })
          }
          if (ev.guarded) {
            liveFx.push({ id: ev.id + '-guard', effect: 'holy/divine-shield', palette: 'gold', size: 'medium', position: [aPos[0], aPos[1] + 0.52, aPos[2]], loop: false })
          }
        }
        if (idx >= 0 && ageMs >= 720 && ageMs < 720 + popupLifeMs) {
          if (ev.dodged) {
            popups.push({
              id: ev.id,
              damage: 0,
              statusText: '💨 VÄISTI!',
              delay: 40,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.54, aPos[2]],
            })
          } else if (ev.damage) {
            popups.push({
              id: ev.id,
              damage: ev.damage,
              statusText: ev.guarded ? '🛡 KILPIMUURI!' : ev.stunned ? '★ TAINNUTETTU!' : undefined,
              delay: 80,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.50, aPos[2]],
              isCounter: true,
            })
          }
        }
      } else if (ev.kind === 'boss_sweep' && ev.hits) {
        bossSweepAt = perfAt
        bossTargetX = 0
        if (ageMs >= 720 && ageMs < 1300) cameraShakeAt = perfAt + 740
        if (ageMs >= 700 && ageMs < 2150) {
          // Place 3D claw sweep directly across the heroes' front semicircle arc (NOT behind them!)
          liveFx.push({ id: ev.id + '-sweep', effect: 'melee/heavy-cleave', palette: 'ice', size: 'large', mirror: true, position: [0, 0.62, 1.35], loop: false })
        }
        for (const h of ev.hits) {
          const s = slotState.get(h.targetId)
          const idx = round.slots.findIndex((r) => r.id === h.targetId)
          if (s) {
            s.hp = h.slotHp
            if (h.shieldAfter !== undefined) s.shieldHp = h.shieldAfter
            s.ult = h.ultAfter
            if (h.dodged) {
              s.dodgeAt = perfAt + 640
            } else {
              if (h.guarded) {
                s.guarded = ageMs < 1600
                s.guardAt = perfAt + 640
              }
              s.hitAt = perfAt + 740
            }
          }
          if (idx >= 0 && ageMs >= 740 && ageMs < 740 + popupLifeMs) {
            const aPos = positionOf(idx)
            popups.push({
              id: ev.id + '-' + h.targetId,
              damage: h.dodged ? 0 : h.damage,
              statusText: h.dodged ? '💨 VÄISTI!' : h.guarded ? '🛡 TORJUI!' : undefined,
              delay: idx * 55,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.45, aPos[2]],
              isCounter: !h.dodged,
            })
          }
        }
      } else if (ev.kind === 'frost_breath' && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        const aPos = idx >= 0 ? positionOf(idx) : ([0, 0.03, 0.74] as [number, number, number])
        if (s) {
          if (ev.slotHp !== undefined) s.hp = ev.slotHp
          if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
          if (ev.dodged) {
            s.dodgeAt = perfAt + 560
          } else {
            if (ev.frozen) s.frozen = true
            s.hitAt = perfAt + 680
          }
        }
        bossBreathAt = perfAt
        bossTargetX = aPos[0]
        if (idx >= 0) {
          if (ageMs >= 200 && ageMs < 1780) {
            liveFx.push({
              id: ev.id + '-breath',
              effect: 'ice/frost-breath',
              palette: 'own',
              size: 'large',
              from: bossMouthPos(round.bossId),
              to: [aPos[0], aPos[1] + 0.62, aPos[2]],
              beam: true,
              travelDuration: 1.50,
              loop: true,
            })
          }
          if (ageMs >= 680 && ageMs < 2400) {
            liveFx.push({ id: ev.id + '-freeze', effect: 'ice/freeze', palette: 'ice', size: 'medium', position: [aPos[0], aPos[1] + 0.08, aPos[2]], loop: false })
            liveFx.push({ id: ev.id + '-fnova', effect: 'ice/frost-nova', palette: 'ice', size: 'medium', position: [aPos[0], 0.08, aPos[2]], loop: false })
          }
          if (ageMs >= 680 && ageMs < 680 + popupLifeMs) {
            popups.push({
              id: ev.id,
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              statusText: ev.dodged ? '💨 VÄISTI!' : ev.frozen ? '❄ JÄÄTYNYT!' : undefined,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.52, aPos[2]],
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'spider_web' && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        const aPos = idx >= 0 ? positionOf(idx) : ([0, 0.03, 0.74] as [number, number, number])
        if (s) {
          if (ageMs >= spiderAttacks.shot.impactMs) {
            if (ev.slotHp !== undefined) s.hp = ev.slotHp
            if (ev.shieldAfter !== undefined) s.shieldHp = ev.shieldAfter
            if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
            if (ev.webbed) s.webbed = true
          }
          if (ev.dodged) s.dodgeAt = authoredAt + spiderAttacks.shot.impactMs
          else s.hitAt = authoredAt + spiderAttacks.shot.impactMs
        }
        bossWebAt = authoredAt
        bossTargetX = aPos[0]
        if (idx >= 0) {
          if (ageMs < spiderAttacks.shot.durationMs) {
            const impact: [number, number, number] = ev.dodged
              ? [aPos[0] + (aPos[0] <= 0 ? -.66 : .66), aPos[1] - .36, aPos[2]] : aPos
            liveFx.push({ ...spiderAttackFx('shot', authoredAt, impact), id: ev.id })
          }
          if (ageMs >= spiderAttacks.shot.impactMs && ageMs < spiderAttacks.shot.impactMs + popupLifeMs) {
            popups.push({
              id: ev.id,
              damage: ev.dodged ? 0 : (ev.damage ?? 0),
              statusText: ev.dodged ? '💨 VÄISTI!' : ev.webbed ? '🕸 SEITISSÄ · -40% ISKU' : undefined,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.50, aPos[2]],
              isCounter: !ev.dodged,
            })
          }
        }
      } else if (ev.kind === 'spider_bite' && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        const aPos = idx >= 0 ? positionOf(idx) : ([0, 0.03, 0.74] as [number, number, number])
        if (s) {
          if (ageMs >= spiderAttacks.bite.impactMs) {
            if (ev.slotHp !== undefined) s.hp = ev.slotHp
            if (ev.shieldAfter !== undefined) s.shieldHp = ev.shieldAfter
            if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
            if (ev.poisoned && !ev.dodged) s.poisoned = true
          }
          if (ev.dodged) {
            s.dodgeAt = authoredAt + 420
          } else {
            if (ev.guarded) {
              s.guarded = ageMs < 1600
              s.guardAt = authoredAt + 420
            }
            s.hitAt = authoredAt + spiderAttacks.bite.impactMs
          }
        }
        bossBiteAt = authoredAt
        bossTargetX = aPos[0]
        if (ageMs >= spiderAttacks.bite.impactMs && ageMs < 1050) cameraShakeAt = authoredAt + spiderAttacks.bite.impactMs
        if (idx >= 0 && !ev.dodged && ageMs < spiderAttacks.bite.durationMs) {
          liveFx.push({ ...spiderAttackFx('bite', authoredAt, aPos), id: ev.id })
        }
        if (idx >= 0 && ageMs >= spiderAttacks.bite.impactMs && ageMs < spiderAttacks.bite.impactMs + popupLifeMs) {
          popups.push({
            id: ev.id,
            damage: ev.dodged ? 0 : (ev.damage ?? 0),
            statusText: ev.dodged ? '💨 VÄISTI!' : '☠ MYRKKYPUREMA · MYRKKY!',
            target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
            position: [aPos[0], aPos[1] + 1.48, aPos[2]],
            isCounter: !ev.dodged,
          })
        }
      } else if (ev.kind === 'web_rain' && ev.hits) {
        bossWebRainAt = authoredAt
        bossTargetX = 0
        if (ageMs >= spiderAttacks.rain.impactMs && ageMs < 1150) cameraShakeAt = authoredAt + spiderAttacks.rain.impactMs
        if (ageMs < spiderAttacks.rain.durationMs) {
          liveFx.push({ ...spiderAttackFx('rain', authoredAt), id: ev.id })
        }
        for (const h of ev.hits) {
          const s = slotState.get(h.targetId)
          const idx = round.slots.findIndex((r) => r.id === h.targetId)
          if (s) {
            if (ageMs >= spiderAttacks.rain.impactMs) {
              s.hp = h.slotHp
              if (h.shieldAfter !== undefined) s.shieldHp = h.shieldAfter
              s.ult = h.ultAfter
              if (h.webbed) s.webbed = true
            }
            if (h.dodged) s.dodgeAt = authoredAt + spiderAttacks.rain.impactMs
            else s.hitAt = authoredAt + spiderAttacks.rain.impactMs
          }
          if (idx >= 0 && ageMs >= spiderAttacks.rain.impactMs && ageMs < spiderAttacks.rain.impactMs + popupLifeMs) {
            const aPos = positionOf(idx)
            popups.push({
              id: ev.id + '-' + h.targetId,
              damage: h.damage,
              statusText: h.webbed ? '🕸 SEITISSÄ!' : undefined,
              delay: idx * 55,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.48, aPos[2]],
              isCounter: true,
            })
          }
        }
      } else if (ev.kind === 'ember_cleave' && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        const aPos = idx >= 0 ? positionOf(idx) : ([0, 0.03, 0.74] as [number, number, number])
        if (s) {
          if (ev.slotHp !== undefined) s.hp = ev.slotHp
          if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
          if (ev.dodged) {
            s.dodgeAt = perfAt + 420
          } else {
            if (ev.guarded) {
              s.guarded = ageMs < 1700
              s.guardAt = perfAt + 420
            }
            s.hitAt = perfAt + 560
          }
        }
        bossEmberCleaveAt = perfAt
        bossTargetX = aPos[0]
        if (ageMs >= 540 && ageMs < 1200) cameraShakeAt = perfAt + 560
        if (idx >= 0 && ageMs >= 280 && ageMs < 2200) {
          liveFx.push({ id: ev.id + '-ecleave', effect: 'melee/heavy-cleave', palette: 'fire', size: 'large', mirror: true, position: [aPos[0] + 1.50, 0.14, aPos[2] - 1.30], loop: false })
        }
        if (idx >= 0 && ageMs >= 520 && ageMs < 2300) {
          liveFx.push({ id: ev.id + '-epillar', effect: 'fire/flame-pillar', palette: 'fire', size: 'large', position: [aPos[0], 0.06, aPos[2]], loop: false })
          if (ev.guarded) {
            liveFx.push({ id: ev.id + '-eguard', effect: 'holy/divine-shield', palette: 'gold', size: 'medium', position: [aPos[0], aPos[1] + 0.52, aPos[2]], loop: false })
          }
        }
        if (idx >= 0 && ageMs >= 520 && ageMs < 520 + popupLifeMs) {
          if (ev.dodged) {
            popups.push({
              id: ev.id,
              damage: 0,
              statusText: '💨 VÄISTI!',
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.54, aPos[2]],
            })
          } else if (ev.damage) {
            popups.push({
              id: ev.id,
              damage: ev.damage,
              statusText: ev.guarded ? '🛡 KILPIMUURI · TORJUTTU!' : '⚔ LAAVAMURSKA!',
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.54, aPos[2]],
              isCounter: true,
            })
          }
        }
      } else if (ev.kind === 'ember_burn' && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        const aPos = idx >= 0 ? positionOf(idx) : ([0, 0.03, 0.74] as [number, number, number])
        if (s) {
          if (ev.slotHp !== undefined) s.hp = ev.slotHp
          if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
          if (ev.burning) s.burning = true
          s.hitAt = perfAt + 480
        }
        bossEmberBurnAt = perfAt
        bossTargetX = aPos[0]
        if (idx >= 0 && ageMs >= 460 && ageMs < 2250) {
          liveFx.push({ id: ev.id + '-ebring', effect: 'fire/fire-ring', palette: 'fire', size: 'medium', position: [aPos[0], 0.055, aPos[2]], groundPlane: true, loop: false })
          liveFx.push({ id: ev.id + '-ebtorn', effect: 'fire/fire-tornado', palette: 'fire', size: 'medium', position: [aPos[0], 0.08, aPos[2]], loop: false })
        }
        if (idx >= 0 && ageMs >= 460 && ageMs < 460 + popupLifeMs) {
          popups.push({
            id: ev.id,
            damage: ev.damage ?? 0,
            statusText: '🔥 POLTTOMERKKI!',
            target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
            position: [aPos[0], aPos[1] + 1.52, aPos[2]],
            isCounter: true,
          })
        }
      } else if (ev.kind === 'ember_nova' && ev.hits) {
        bossEmberNovaAt = perfAt
        bossTargetX = 0
        if (ageMs >= 500 && ageMs < 1200) cameraShakeAt = perfAt + 520
        if (ageMs >= 480 && ageMs < 2300) {
          liveFx.push({ id: ev.id + '-enring', effect: 'fire/fire-ring', palette: 'fire', size: 'large', position: [0, 0.055, 0.65], groundPlane: true, loop: false })
          for (const [ri, rx] of [-1.1, 0, 1.1].entries()) {
            liveFx.push({ id: ev.id + '-enp-' + ri, effect: 'fire/flame-pillar', palette: 'fire', size: 'medium', seed: 35 + ri * 7, position: [rx, 0.06, 0.72], loop: false })
          }
          liveFx.push({ id: ev.id + '-enboom', effect: 'explosions/big-explosion', palette: 'fire', size: 'large', position: [0, 0.72, 0.35], loop: false })
        }
        for (const h of ev.hits) {
          const s = slotState.get(h.targetId)
          const idx = round.slots.findIndex((r) => r.id === h.targetId)
          if (s) {
            s.hp = h.slotHp
            s.ult = h.ultAfter
            if (h.burning) s.burning = true
            if (h.guarded) {
              s.guarded = ageMs < 1600
              s.guardAt = perfAt + 420
            }
            s.hitAt = perfAt + 540
          }
          if (idx >= 0 && ageMs >= 540 && ageMs < 540 + popupLifeMs) {
            const aPos = positionOf(idx)
            popups.push({
              id: ev.id + '-' + h.targetId,
              damage: h.damage,
              statusText: h.guarded ? '🛡 KILPIMUURI' : h.burning ? '🔥 PALAA!' : undefined,
              delay: idx * 55,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.50, aPos[2]],
              isCounter: true,
            })
          }
        }
      } else if ((ev.kind === 'angler_jet' || ev.kind === 'angler_lure' || ev.kind === 'wasp_sting' || ev.kind === 'wasp_honey') && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        const aPos = idx >= 0 ? positionOf(idx) : ([0, 0.03, 0.74] as [number, number, number])
        if (s) {
          if (ev.slotHp !== undefined) s.hp = ev.slotHp
          if (ev.shieldAfter !== undefined) s.shieldHp = ev.shieldAfter
          if (ev.ultAfter !== undefined) s.ult = ev.ultAfter
          if (ev.dodged) {
            s.dodgeAt = perfAt + 420
          } else {
            if (ev.stunned) s.stunned = true
            if (ev.webbed) s.webbed = true
            if (ev.poisoned) s.poisoned = true
            if (ev.guarded || (ev.shieldBlocked ?? 0) > 0) {
              s.guarded = ageMs < 1600
              s.guardAt = perfAt + 420
            }
            s.hitAt = perfAt + 480
          }
        }
        bossAtkAt = perfAt
        bossTargetX = aPos[0]
        if (ageMs >= 460 && ageMs < 1100) cameraShakeAt = perfAt + 480
        if (idx >= 0 && ageMs < 720) {
          // Visible mouth/lure projectile streaming from Anglerfish/Wasp straight to the target hero!
          liveFx.push({
            id: ev.id + '-mouthtravel',
            effect: ev.kind === 'angler_jet' ? 'water/splash' : ev.kind === 'wasp_sting' ? 'projectiles/arrow' : 'projectiles/magic-missile',
            palette: ev.kind.startsWith('angler') ? (ev.kind === 'angler_lure' ? 'lightning' : 'water') : ev.kind === 'wasp_honey' ? 'gold' : 'poison',
            size: 'medium',
            from: bossMouthPos(round.bossId),
            to: [aPos[0], aPos[1] + 0.58, aPos[2]],
            beam: ev.kind === 'angler_jet',
            travelDuration: 0.56,
            loop: false,
          })
        }
        if (idx >= 0 && ageMs >= 520 && ageMs < 2900) {
          const fx =
            ev.kind === 'angler_lure'
              ? { effect: 'lightning/chain-lightning', palette: 'ice', groundPlane: false }
              : ev.kind === 'angler_jet'
                ? { effect: 'water/geyser', palette: 'water', groundPlane: false }
                : ev.kind === 'wasp_honey'
                  ? { effect: 'nature/root-snare', palette: 'gold', groundPlane: true }
                  : { effect: 'nature/acid-splash', palette: 'poison', groundPlane: false }
          liveFx.push({
            id: ev.id + '-bossfx',
            effect: fx.effect,
            palette: fx.palette,
            size: 'large',
            position: [aPos[0], fx.groundPlane ? 0.055 : 0.14, aPos[2]],
            groundPlane: fx.groundPlane,
            loop: false,
          })
        }
        if (idx >= 0 && ageMs >= 520 && ageMs < 520 + popupLifeMs) {
          popups.push({
            id: ev.id,
            damage: ev.dodged ? 0 : (ev.damage ?? 0),
            statusText: ev.dodged
              ? '💨 VÄISTI!'
              : ev.guarded
                ? '🛡 TORJUI!'
                : ev.kind === 'angler_lure'
                  ? '💡 TAINNUTETTU!'
                  : ev.kind === 'angler_jet'
                    ? '💧 SYVYYSPAINE!'
                    : ev.kind === 'wasp_honey'
                      ? '🍯 HUNAJA-ANSA!'
                      : '☠ MYRKKY!',
            target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
            position: [aPos[0], aPos[1] + 1.52, aPos[2]],
            isCounter: !ev.dodged,
          })
        }
      } else if ((ev.kind === 'angler_wave' || ev.kind === 'wasp_swarm') && ev.hits) {
        bossAtkAt = perfAt
        bossTargetX = 0
        if (ageMs >= 480 && ageMs < 1200) cameraShakeAt = perfAt + 500
        if (ageMs >= 440 && ageMs < 2250) {
          for (const [ri, rx] of [-1.2, 0, 1.2].entries()) {
            liveFx.push({
              id: `${ev.id}-aoe-${ri}`,
              effect: ev.kind === 'angler_wave' ? 'water/geyser' : 'nature/acid-splash',
              palette: ev.kind === 'angler_wave' ? 'water' : 'poison',
              size: 'large',
              seed: 41 + ri * 9,
              position: [rx, 0.08, 0.72],
              loop: false,
            })
          }
        }
        for (const h of ev.hits) {
          const s = slotState.get(h.targetId)
          const idx = round.slots.findIndex((r) => r.id === h.targetId)
          if (s) {
            s.hp = h.slotHp
            if (h.shieldAfter !== undefined) s.shieldHp = h.shieldAfter
            s.ult = h.ultAfter
            if (h.dodged) {
              s.dodgeAt = perfAt + 420
            } else {
              if (h.poisoned) s.poisoned = true
              if (h.guarded) {
                s.guarded = ageMs < 1600
                s.guardAt = perfAt + 420
              }
              s.hitAt = perfAt + 520
            }
          }
          if (idx >= 0 && ageMs >= 520 && ageMs < 520 + popupLifeMs) {
            const aPos = positionOf(idx)
            popups.push({
              id: ev.id + '-' + h.targetId,
              damage: h.dodged ? 0 : h.damage,
              statusText: h.dodged ? '💨 VÄISTI!' : h.guarded ? '🛡 TORJUI!' : ev.kind === 'angler_wave' ? '🌊 HYÖKYAALTO' : h.poisoned ? '☠ MYRKKY!' : undefined,
              delay: idx * 45,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.48, aPos[2]],
              isCounter: !h.dodged,
            })
          }
        }
      } else if (ev.kind === 'heal' && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        const prevHp = s?.hp ?? 0
        if (s && ev.slotHp !== undefined) s.hp = ev.slotHp
        const healedAmt = ev.healed ?? Math.max(0, (ev.slotHp ?? prevHp) - prevHp)
        if (idx >= 0) {
          const aPos = positionOf(idx)
          const pct = s ? Math.max(1, Math.round((healedAmt / Math.max(1, s.maxHp)) * 100)) : 15
          if (ageMs < 2600) {
            liveFx.push({ id: ev.id + '-heal', effect: 'holy/heal', palette: 'heal', size: 'medium', position: [aPos[0], aPos[1] + 0.55, aPos[2]], loop: false })
          }
          if (healedAmt > 0 && ageMs < popupLifeMs) {
            popups.push({
              id: ev.id + '-healpop',
              damage: healedAmt,
              statusText: `💚 HEALED +${pct}%`,
              target: s?.draft.player || s?.draft.hero?.name || 'Nyx',
              position: [aPos[0], aPos[1] + 1.56, aPos[2]],
              isHeal: true,
            })
          }
        }
      } else if (ev.kind === 'card_down' && ev.targetId) {
        const s = slotState.get(ev.targetId)
        const idx = round.slots.findIndex((r) => r.id === ev.targetId)
        if (s) {
          s.hp = 0
          s.fallen = true
          s.frozen = false
          s.stunned = false
          s.knockedDown = false
          s.webbed = false
          s.feared = false
          s.destroyAt = perfAt
        }
        if (idx >= 0 && ageMs < 1900) {
          const aPos = positionOf(idx)
          const cPos = cardTransform(idx, count).position
          liveFx.push({ id: ev.id + '-down', effect: 'spawn/dissolve-burn', palette: 'shadow', size: 'medium', position: [aPos[0], aPos[1] + 0.55, aPos[2]], loop: false })
          liveFx.push({ id: ev.id + '-cardburn', effect: 'spawn/dissolve-burn', palette: 'fire', size: 'medium', position: [cPos[0], cPos[1] + 0.3, cPos[2]], loop: false })
          liveFx.push({ id: ev.id + '-cardcrack', effect: 'explosions/small-explosion', palette: 'gold', size: 'medium', position: [cPos[0], cPos[1] + 0.22, cPos[2]], loop: false })
        }
      } else if (ev.kind === 'boss_down') {
        bossHp = 0
        bossShatterAt = perfAt
        if (mimicShow) mimicShow.deathAt = perfAt
        if (round.bossId !== 'spider') {
          if (round.bossId !== 'sandworm' && round.bossId !== 'gunslinger' && round.bossId !== 'lilith' && round.bossId !== 'godzilla' && round.bossId !== 'muumipappa' && round.bossId !== 'wow-player' && round.bossId !== 'jackpot' && round.bossId !== 'mimic' && ageMs < 2400) {
            liveFx.push({ id: ev.id + '-boom', effect: 'explosions/plasma-explosion', palette: 'arcane', size: 'large', position: bPos, loop: false })
          }
          for (const s of slotState.values()) {
            if (!s.fallen) s.cheerAt = perfAt
          }
        }
      }
      if (liveFx.length > fxStart) stampPlayerFx(liveFx, fxStart, ev.kind, perfAt, ev.slotId,
        slotState.get(ev.slotId ?? '')?.draft.hero?.name, ev.nova)
    }

    if (jackpotShow && round.phase !== 'PLAY_CARD') {
      // Onnenpotti turns: one hit, one lever pull and one personal result per hero.
      const perfOf = (atMs: number) => nowPerf - (elapsed - atMs)
      const turns: JackpotTurn[] = []
      for (const ev of round.timeline) {
        if (ev.kind === 'jackpot_spin' && ev.slotId && ev.jackpotSymbols && ev.jackpotPrize) {
          const slot = round.slots.find((row) => row.id === ev.slotId)
          const spinAt = perfOf(ev.atMs)
          turns.push({
            slotId: ev.slotId, name: slot?.draft.player || slot?.draft.hero?.name || 'Sankari',
            hitAt: spinAt - jackpotTiming.leverAfterHitMs, spinAt, resultAt: spinAt + jackpotResultAfterSpinMs(ev.jackpotSymbols),
            symbols: ev.jackpotSymbols, prize: ev.jackpotPrize, gold: ev.jackpotGold ?? 0,
          })
        } else if ((ev.kind === 'boss_down' || ev.kind === 'jackpot_miss') && round.bossId === 'jackpot') {
          jackpotShow.finaleAt = perfOf(ev.atMs)
          jackpotShow.finaleWon = ev.kind === 'boss_down'
        }
      }
      jackpotShow.turns = turns
      const active = turns.find((turn) => nowPerf >= turn.hitAt - 250 && nowPerf < turn.resultAt + 900)
      for (const [id, st] of slotState) st.activeTurn = active?.slotId === id
      // Winners celebrate as soon as their prize lands; the coin rain makes the whole table dance.
      for (const turn of turns) {
        if (turn.prize === 'loss' || nowPerf < turn.resultAt) continue
        const landAt = turn.resultAt + jackpotTiming.prizeFlightMs
        const dancers = turn.prize === 'coinRain' ? [...slotState.keys()] : [turn.slotId]
        for (const id of dancers) {
          const st = slotState.get(id)
          if (st && nowPerf >= landAt) st.cheerAt = Math.max(st.cheerAt, landAt)
        }
      }
      // Packs and cards fly to each winner right after their own spin (same clock as the turns).
      const turnOf = new Map(turns.map((turn) => [turn.slotId, turn]))
      const sent = new Map<string, number>()
      for (const drop of round.bossId === 'jackpot' ? round.chestDrops ?? [] : []) {
        const turn = turnOf.get(drop.slotId)
        if (!turn) continue
        const order = sent.get(drop.slotId) ?? 0
        sent.set(drop.slotId, order + 1)
        const launchAtMs = turn.resultAt + 250 + order * 260
        jackpotDrops.push({ ...drop, launchAtMs, landAtMs: launchAtMs + jackpotTiming.prizeFlightMs })
      }
    }

    const cards: TableCardSlot[] = round.slots.map((slot, idx) => {
      const st = slotState.get(slot.id)!
      const cond = { ...slot.condition, wounds: Math.max(0, st.maxHp - st.hp), fallen: st.fallen, ult: st.ult }
      const c = assembleCard(slot.draft, cond, round.catalogRules)
      const usedRatio = c.condition.infinite ? 0 : (c.condition.maxUses - c.condition.uses) / Math.max(1, c.condition.maxUses)
      const cardWear = Math.max(1 - st.hp / Math.max(1, st.maxHp), usedRatio * 0.45)
      const landedCheer = landedCheers[slot.id] ?? -Infinity
      return {
        id: slot.id,
        card: c,
        draft: slot.draft,
        hp: st.hp,
        maxHp: st.maxHp,
        shieldHp: st.shieldHp,
        ult: st.ult,
        wear: cardWear,
        faceDown: st.faceDown,
        burning: st.burning,
        charging: st.charging,
        chargingSkillName: st.chargingSkillName,
        frozen: st.frozen,
        stunned: st.stunned,
        knockedDown: st.knockedDown,
        webbed: st.webbed,
        poisoned: st.poisoned,
        feared: st.feared,
        guarded: st.guarded,
        buffs: st.buffs,
        activeTurn: st.activeTurn,
        fallen: st.fallen,
        flyIn: true,
        attackAt: st.attackAt,
        followup: st.followup,
        shieldBash: st.shieldBash,
        hitAt: st.hitAt,
        guardAt: st.guardAt,
        dodgeAt: st.dodgeAt,
        ultAt: st.ultAt,
        fireAt: st.fireAt,
        destroyAt: st.destroyAt,
        cheerAt: Math.max(st.cheerAt, landedCheer),
        lootWon: landedLoot[slot.id] ?? null,
        seed: st.seed + idx * 0.41,
      }
    })

    return {
      slots: cards,
      kalmaTrial: round.phase === 'REWARD' ? undefined : encounterKalmaTrial,
      kalmaCombat: round.bossId === 'kalma' && round.phase === 'REVEAL_AND_BATTLE' && bossHp > 0 ? kalmaCombat : undefined,
      kelaTrial: round.phase === 'REWARD' ? undefined : encounterKelaTrial,
      kittTrial: round.phase === 'REWARD' ? undefined : encounterKittTrial,
      sandwormTrial: round.phase === 'REWARD' ? undefined : encounterSandwormTrial,
      gunslingerTrial: round.phase === 'REWARD' ? undefined : encounterGunslingerTrial,
      lilithTrial: round.phase === 'REWARD' ? undefined : encounterLilithTrial,
      lilithLinkedIndices: round.phase === 'REWARD' || bossHp <= 0 ? [] : encounterLilithLinked,
      lilithBloodPuddle: round.phase !== 'REWARD' && bossHp > 0 && encounterLilithPuddleTurns > 0,
      godzillaTrial: round.phase === 'REWARD' ? undefined : encounterGodzillaTrial,
      muumipappaTrial: round.phase === 'REWARD' ? undefined : encounterMuumipappaTrial,
      wowPlayerTrial: round.phase === 'REWARD' ? undefined : encounterWowPlayerTrial,
      wowEnergyPuddle: round.phase !== 'REWARD' && bossHp > 0 && encounterWowPuddleTurns > 0,
      jackpotShow,
      jackpotDrops,
      mimicShow,
      minotaurMove,
      seaTrial: round.phase === 'REWARD' ? undefined : seaTrial,
      bossId: round.bossId,
      // The Mimic hides behind Onnenpotti's name until the reveal.
      bossName: mimicShow && mimicShow.revealAt === undefined ? 'Onnenpotti' : round.bossName,
      bossResistances: round.bossResistances ?? BOSS_META[round.bossId]?.resistances ?? [],
      bossWeaknesses: round.bossWeaknesses ?? BOSS_META[round.bossId]?.weaknesses ?? [],
      bossHp,
      bossMaxHp: round.bossMaxHp,
      bossHitAt,
      bossAttackAt: bossAtkAt,
      bossSlamArm,
      bossTargetX,
      bossSweepAt,
      bossBreathAt,
      bossWebAt,
      bossBiteAt,
      bossWebRainAt,
      bossEmberCleaveAt,
      bossEmberBurnAt,
      bossEmberNovaAt,
      bossShatterAt,
      cameraShakeAt,
      combatTicker: jackpotShow?.turns?.length && mimicShow?.revealAt === undefined ? '' : combatTicker,
      bossShout,
      hudCast,
      liveFx: liveFx.slice(-32),
      popups: [...popups, ...lootPopups],
    }
  }, [round, roundClock, landedCheers, landedLoot, lootPopups, catalogRevision])

  const currentSeaTrial = roundView?.seaTrial
  const liveSeaTrial = useMemo(() => currentSeaTrial,
    [currentSeaTrial?.move, currentSeaTrial?.at, currentSeaTrial?.targetIndex])

  const liveChestAt = useMemo(() => {
    const defeatedAt = round?.phase === 'IDLE' ? round.defeatedAt
      : round?.phase === 'REWARD' && round.winner === 'party' ? (round.defeatedAt ?? round.startedAt) : undefined
    if (defeatedAt === undefined) return -Infinity
    const key = String(defeatedAt)
    if (chestOpenRef.current.key !== key) {
      chestOpenRef.current = { key, perfAt: performance.now() - Math.max(0, Date.now() - defeatedAt) }
    }
    return chestOpenRef.current.perfAt
  }, [round?.phase, round?.winner, round?.startedAt, round?.defeatedAt])
  const chestOpenAt = Number.isFinite(localBossShatterAt) ? localBossShatterAt : liveChestAt
  const spiderArrivalAt = cavernActive
    ? round?.phase === 'PLAY_CARD' ? round.startedAt - performance.timeOrigin : roundActive ? undefined : localSpiderArrivalAt
    : undefined

  const handleDropLand = useCallback(
    (drop: ChestDrop) => {
      const nowPerf = performance.now()
      setLandedCheers((cur) => ({ ...cur, [drop.slotId]: nowPerf }))
      setLandedLoot((cur) => ({ ...cur, [drop.slotId]: drop.kind === 'hero' ? 'hero' : cur[drop.slotId] ?? 'equipment' }))
      const slots = round?.slots ?? []
      const idx = slots.findIndex((s) => s.id === drop.slotId)
      const aPos = idx >= 0 ? actorTransform(idx, slots.length).position : ([0, 0.03, 0.74] as [number, number, number])
      spawnLocalFx(
        {
          effect: drop.kind === 'hero' ? 'holy/heal' : 'explosions/small-explosion',
          palette: drop.kind === 'hero' ? 'arcane' : 'gold',
          size: 'medium',
          position: [aPos[0], aPos[1] + 0.65, aPos[2]],
          loop: false,
        },
        1600,
      )
      const popId = `loot-${drop.id}`
      setLootPopups((cur) => [
        ...cur.slice(-8),
        {
          id: popId,
          damage: 0,
          statusText: drop.kind === 'hero' ? '🌟 +1 HAHMOPAKKA!' : drop.cardName ? `🎁 +1 ${drop.cardName.toUpperCase()}!` : `🎁 +1 ${equipmentPack.name.toUpperCase()}!`,
          position: [aPos[0], aPos[1] + 1.56, aPos[2]],
        },
      ])
      timers.current.push(
        window.setTimeout(() => {
          setLootPopups((cur) => cur.filter((p) => p.id !== popId))
        }, Math.max(2800, Math.round(getDevRenderSettings().popupDuration * 1000) + 400)),
      )
    },
    [round?.slots],
  )

  const localBossHp =
    Number.isFinite(chestOpenAt)
      ? 0
      : (table?.hit?.health ?? 0) > 0
        ? table!.hit!.health
        : practiceMaxHealth
  const localSlots: TableCardSlot[] = useMemo(() => {
    const condUlt = table?.condition?.ult ?? localUlt
    const effWear = Math.max(wear, 1 - card.condition.hp / Math.max(1, card.condition.maximum))
    const st = cardStats(draft)
    return [
      {
        id: 'local-slot',
        card,
        draft,
        hp: card.condition.hp,
        maxHp: card.condition.maximum,
        shieldHp: st.startShield ?? 0,
        ult: condUlt,
        wear: effWear,
        burning: localBurning,
        charging: localCharging,
        chargingSkillName: localChargingSkill,
        frozen: localFrozen,
        webbed: localWebbed,
        poisoned: localPoisoned,
        poisonTickAt: localPoisonTickAt,
        stunned: localStunned,
        knockedDown: localKnockedDown,
        buffs: {
          shield: (st.startShield ?? 0) > 0,
          doubleAtk: (st.doubleAttack ?? 0) > 0,
          loot: (st.lootLuck ?? 0) > 0,
        },
        fallen: localFallen || card.condition.hp === 0,
        keepVisible: true,
        attackAt: hit ? strikeClock.current : localAttackAt,
        hitAt: localHitAt,
        guardAt: localGuardAt,
        ultAt: localUltAt,
        fireAt: localFireAt,
        destroyAt: localDestroyAt,
        seed: 1.5,
      },
    ]
  }, [
    card,
    draft,
    hit,
    localAttackAt,
    localBurning,
    localCharging,
    localChargingSkill,
    localDestroyAt,
    localFallen,
    localFireAt,
    localFrozen,
    localGuardAt,
    localHitAt,
    localKnockedDown,
    localPoisoned,
    localPoisonTickAt,
    localStunned,
    localUlt,
    localUltAt,
    localWebbed,
    table?.condition?.ult,
    wear,
  ])
  const iki = useIkiTrial(ikiActive, localSlots[0], ikiPartySize)

  const localPopups: DamagePopup[] = useMemo(() => {
    const list: DamagePopup[] = []
    if (localPopup) list.push(localPopup)
    if (kittLocalPopups.length) list.push(...kittLocalPopups)
    if (sandwormLocalPopups.length) list.push(...sandwormLocalPopups)
    if (gunslingerLocalPopups.length) list.push(...gunslingerLocalPopups)
    if (lilithLocalPopups.length) list.push(...lilithLocalPopups)
    if (godzillaLocalPopups.length) list.push(...godzillaLocalPopups)
    if (muumipappaLocalPopups.length) list.push(...muumipappaLocalPopups)
    if (wowPlayerLocalPopups.length) list.push(...wowPlayerLocalPopups)
    if (mimicLocalPopups.length && bossId === 'mimic') list.push(...mimicLocalPopups)
    if (visualHit) {
      const bPos = ikiActive ? IKI_TARGET : bossTargetPos(bossId)
      list.push({
        id: visualHit.id + '-dmg',
        damage: visualHit.damage,
        critical: visualHit.critical,
        statusText: visualHit.missed ? 'HUTI' : undefined,
        delay: 480,
        target: ikiActive ? 'Iki-Turso' : bossTitle(bossId),
        position: [bPos[0], bPos[1] + 0.5, bPos[2] + 0.2],
      })
      if (visualHit.counter > 0) {
        const aPos = ikiActive ? seaActorTransform(IKI_LOCAL_SLOT).position : actorTransform(0, 1).position
        list.push({
          id: visualHit.id + '-cnt',
          damage: visualHit.counter,
          delay: 900,
          target: card.name,
          position: [aPos[0], aPos[1] + 1.48, aPos[2]],
          isCounter: true,
        })
      }
    }
    return list
  }, [visualHit, bossId, card.name, localPopup, kittLocalPopups, sandwormLocalPopups, gunslingerLocalPopups, lilithLocalPopups, godzillaLocalPopups, muumipappaLocalPopups, wowPlayerLocalPopups, mimicLocalPopups, ikiActive])

  const localStrike: StrikeSignal | undefined =
    strikeWeapon !== null
      ? {
          id: strikeId,
          clock: strikeClock,
          weapon: strikeWeapon,
          from: ikiActive ? seaActorTransform(IKI_LOCAL_SLOT).position : actorTransform(0, 1).position,
          to: ikiActive ? IKI_TARGET : bossTargetPos(bossId),
        }
      : undefined

  const reportStartAt = round
    ? podiumStartsAt(round) + (round.winner !== 'party' && round.bossId !== 'jackpot' ? 2800 : 0)
    : Infinity
  const reportEndAt = reportStartAt + 10000
  const obsRewardDone = Boolean(
    !arenaEmbed && !controls
    && round?.phase === 'REWARD'
    && (
      (Number.isFinite(reportEndAt) && roundClock >= reportEndAt + 400)
      || (!Number.isFinite(reportEndAt) && roundClock >= (round.phaseEndsAt > 0 ? round.phaseEndsAt : round.startedAt + 15000))
    )
  )
  const showCombatReport = Boolean(
    round
    && roundClock >= reportStartAt
    && (controls || roundClock < reportEndAt)
    && reportDismissedId !== round.id
  )
  const combatReportFading = Boolean(showCombatReport && !controls && roundClock >= reportEndAt - 500)

  const combinedLiveFx = roundView ? [...roundView.liveFx, ...localLiveFx].slice(-32) : localLiveFx
  // Server keeps `round.defeatedAt` on IDLE after a victory; OBS must still fade out instead of popping the arena back in.
  const obsIdleFade = !arenaEmbed && !controls && ((!roundActive && !Number.isFinite(localBossShatterAt) && !hit && !opening && localLiveFx.length === 0) || obsRewardDone)
  const activeBossName = kalmaActive ? 'Kalma' : kittActive ? 'K.I.T.T.' : sandwormActive ? 'Hiekkamato' : gunslingerActive ? 'Billy the Kid' : lilithActive ? 'Lilith' : godzillaActive ? 'Godzilla' : muumipappaActive ? 'Muumipappa' : wowPlayerActive ? 'WoW-pelaaja' : ikiActive ? 'Iki-Turso' : roundView ? roundView.bossName : bossId === 'mimic' && mimicPreview.revealAt === undefined ? 'Onnenpotti' : bossTitle(bossId)
  // Render pipeline is explicitly chosen in DevRenderPanel ('iki-react' = high-quality original Iki-Turso
  // in unified React ArenaArtLayer, 'iki-archive-html' = archived standalone Myrskymeri HTML iframe,
  // 'iki-v2' = experimental procedural V2). Changing tableRasterStyle never swaps scenes!
  const myrskymeriActive = seaActive && !referenceWater && renderPipeline === 'iki-archive-html'
  const ikiV2Active = seaActive && !referenceWater && renderPipeline === 'iki-v2'
  const kittPreviewSlots = useMemo(
    () =>
      iki.crew.slice(0, kittPartySize).map((slot, idx) => {
        const hitInfo = kittLocalHits[idx]
        if (!hitInfo) return slot
        const hp = Math.max(1, slot.maxHp - (hitInfo.dmg % Math.max(1, slot.maxHp - 1)))
        return {
          ...slot,
          hp,
          hitAt: hitInfo.hitAt,
          stunned: hitInfo.stunned && performance.now() - hitInfo.hitAt < 3500,
          burning: hitInfo.burning && performance.now() - hitInfo.hitAt < 3500,
        }
      }),
    [iki.crew, kittPartySize, kittLocalHits],
  )
  const sandwormPreviewSlots = useMemo(
    () =>
      iki.crew.slice(0, sandwormPartySize).map((slot, idx) => {
        const hitInfo = sandwormLocalHits[idx]
        if (!hitInfo) return slot
        const hp = Math.max(1, slot.maxHp - (hitInfo.dmg % Math.max(1, slot.maxHp - 1)))
        return {
          ...slot,
          hp,
          hitAt: hitInfo.hitAt,
          stunned: hitInfo.stunned && performance.now() - hitInfo.hitAt < 3500,
          knockedDown: hitInfo.knockedDown && performance.now() - hitInfo.hitAt < 1400,
          burning: hitInfo.burning && performance.now() - hitInfo.hitAt < 3500,
        }
      }),
    [iki.crew, sandwormPartySize, sandwormLocalHits],
  )
  const gunslingerPreviewSlots = useMemo(
    () =>
      iki.crew.slice(0, gunslingerPartySize).map((slot, idx) => {
        const hitInfo = gunslingerLocalHits[idx]
        if (!hitInfo) return slot
        const hp = Math.max(1, slot.maxHp - (hitInfo.dmg % Math.max(1, slot.maxHp - 1)))
        return {
          ...slot,
          hp,
          hitAt: hitInfo.hitAt,
          stunned: Boolean(hitInfo.stunned),
          knockedDown: Boolean(hitInfo.knockedDown),
          feared: Boolean(hitInfo.feared),
        }
      }),
    [iki.crew, gunslingerPartySize, gunslingerLocalHits],
  )
  const lilithPreviewSlots = useMemo(
    () =>
      iki.crew.slice(0, lilithPartySize).map((slot, idx) => {
        const hitInfo = lilithLocalHits[idx]
        if (!hitInfo) return slot
        const hp = Math.max(1, slot.maxHp - (hitInfo.dmg % Math.max(1, slot.maxHp - 1)))
        return { ...slot, hp, hitAt: hitInfo.hitAt, stunned: Boolean(hitInfo.stunned), feared: Boolean(hitInfo.feared), burning: Boolean(hitInfo.burning) }
      }),
    [iki.crew, lilithPartySize, lilithLocalHits],
  )
  const mimicPreviewSlots = useMemo(
    () => iki.crew.slice(0, jackpotPartySize).map((slot) => {
      const hitInfo = mimicLocalHits[slot.id]
      if (!hitInfo) return slot
      const hp = Math.max(1, slot.maxHp - (hitInfo.dmg % Math.max(1, slot.maxHp - 1)))
      return { ...slot, hp, hitAt: hitInfo.hitAt, stunned: Boolean(hitInfo.stunned), poisoned: Boolean(hitInfo.poisoned) }
    }),
    [iki.crew, jackpotPartySize, mimicLocalHits],
  )
  const godzillaPreviewSlots = useMemo(
    () =>
      iki.crew.slice(0, godzillaPartySize).map((slot, idx) => {
        const hitInfo = godzillaLocalHits[idx]
        if (!hitInfo) return slot
        const hp = Math.max(1, slot.maxHp - (hitInfo.dmg % Math.max(1, slot.maxHp - 1)))
        return { ...slot, hp, hitAt: hitInfo.hitAt, stunned: Boolean(hitInfo.stunned), feared: Boolean(hitInfo.feared), burning: Boolean(hitInfo.burning) }
      }),
    [iki.crew, godzillaPartySize, godzillaLocalHits],
  )
  const muumipappaPreviewSlots = useMemo(
    () =>
      iki.crew.slice(0, muumipappaPartySize).map((slot, idx) => {
        const hitInfo = muumipappaLocalHits[idx]
        if (!hitInfo) return slot
        const hp = Math.max(1, slot.maxHp - (hitInfo.dmg % Math.max(1, slot.maxHp - 1)))
        return { ...slot, hp, hitAt: hitInfo.hitAt, frozen: Boolean(hitInfo.frozen), stunned: Boolean(hitInfo.stunned), feared: Boolean(hitInfo.feared) }
      }),
    [iki.crew, muumipappaPartySize, muumipappaLocalHits],
  )
  const wowPlayerPreviewSlots = useMemo(
    () =>
      iki.crew.slice(0, wowPlayerPartySize).map((slot, idx) => {
        const hitInfo = wowPlayerLocalHits[idx]
        if (!hitInfo) return slot
        const hp = Math.max(1, slot.maxHp - (hitInfo.dmg % Math.max(1, slot.maxHp - 1)))
        return { ...slot, hp, hitAt: hitInfo.hitAt, stunned: Boolean(hitInfo.stunned), feared: Boolean(hitInfo.feared), burning: Boolean(hitInfo.burning) }
      }),
    [iki.crew, wowPlayerPartySize, wowPlayerLocalHits],
  )
  const unifiedLocalSlots = useMemo(
    () => (spiderPartySize <= 1 ? localSlots : [localSlots[0], ...iki.crew.slice(1, spiderPartySize)]),
    [localSlots, iki.crew, spiderPartySize],
  )
  const sceneSlots = kela && !roundView ? iki.crew.slice(0, kelaCount) : kalmaActive ? kalmaPreview.crew(iki.crew) : kittActive ? kittPreviewSlots : sandwormActive ? sandwormPreviewSlots : gunslingerActive ? gunslingerPreviewSlots : lilithActive ? lilithPreviewSlots : godzillaActive ? godzillaPreviewSlots : muumipappaActive ? muumipappaPreviewSlots : wowPlayerActive ? wowPlayerPreviewSlots : ikiActive ? iki.slots : roundView ? roundView.slots : bossId === 'mimic' && localPreview ? mimicPreviewSlots : localPreview ? unifiedLocalSlots : []
  const sceneRain = (preview && controls && !arenaEmbed && (seaActive || kittArenaActive) && !roundActive)
    || (kela && !roundActive && kelaRain)
    || (gunslingerActive && gunslingerWeatherPreview === 'rain')
    || (lilithActive && lilithRainPreview)
    || (godzillaActive && godzillaRainPreview)
    || (muumipappaActive && muumipappaRainPreview)
    || (roundActive && round.weather === 'rain')
  const sceneSunlight = (wowPlayerActive && wowPlayerRainPreview) || (roundActive && round.weather === 'sunlight')
  const sceneSandstorm = sandwormActive ? sandwormStormPreview : gunslingerActive ? gunslingerWeatherPreview === 'sandstorm' : round?.weather === 'sandstorm'
  const rawDevHud = useDevRenderSettings()
  const serverHud = table?.rules?.overlay?.hud
  const devHud = !controls && serverHud ? { ...rawDevHud, ...serverHud } : rawDevHud
  const sceneMaxHp = roundView ? roundView.bossMaxHp : kela ? bossHpFor('kela', kelaCount, undefined, undefined) : practiceMaxHealth
  const sceneHp = Number.isFinite(chestOpenAt) ? 0 : kalmaActive ? kalmaPreview.hp : roundView ? roundView.bossHp : arenaEmbed || kela ? sceneMaxHp : localBossHp
  const sceneDefeatAt = round?.defeatedAt !== undefined && roundView?.bossHp === 0
    ? round.defeatedAt - performance.timeOrigin : roundView ? roundView.bossShatterAt : localBossShatterAt
  const sceneRewardAt = round?.phase === 'REWARD' ? round.startedAt - performance.timeOrigin : undefined
  const sceneDrops = round?.phase === 'REWARD' && round.winner === 'party' && round.bossId !== 'jackpot' ? (round.chestDrops ?? []) : []
  const sceneGoldFlights = useMemo(() => spiderGoldFlights(round), [round])
  const sceneTrial = ikiActive ? iki.trial : liveSeaTrial
  const scenePopups = ikiActive ? [...localPopups, ...iki.popups] : roundView ? roundView.popups : localPopups
  const flipSlot = (id: string) => setFlippedIds((current) => ({ ...current, [id]: !current[id] }))
  const activeTicker = roundView ? roundView.combatTicker : localTicker
  const diceAge = round ? roundClock - round.startedAt : 0
  const initiative = round?.phase === 'REVEAL_AND_BATTLE' && diceAge >= 0 && diceAge < 2680
    ? round.timeline.find((event) => event.kind === 'initiative')
    : undefined
  const secondsLeft = round && round.phase === 'PLAY_CARD' ? Math.max(0, Math.ceil((round.phaseEndsAt - roundClock) / 1000)) : 0

  const overlayLayout = table?.rules?.overlay
  const obsSceneStyle = !controls && !arenaEmbed && overlayLayout ? {
    transform: `translate(${overlayLayout.tableOffsetX ?? 0}%, ${overlayLayout.tableOffsetY ?? 0}%) scale(${overlayLayout.tableScale ?? 1})`,
    transformOrigin: 'center center',
  } : undefined

  const obsIdleRef = useRef(obsIdleFade)
  obsIdleRef.current = obsIdleFade && !!table && connected
  // Version and table requests are independent. Wait for a confirmed idle
  // table even if the version response won the race or a raid was running.
  const [obsUpdateDue, setObsUpdateDue] = useState(false)
  useEffect(() => {
    if (obsUpdateDue && connected && table && obsIdleFade) refreshObsDocument()
  }, [obsUpdateDue, connected, !!table, obsIdleFade])
  // Unmount the 3D WebGL arena in OBS mode whenever idle (after the 450ms CSS fade-out finishes)
  // so Pirstale releases its WebGL context & GPU queue completely and never lags other OBS alerts.
  const [obsArenaMounted, setObsArenaMounted] = useState(() => !obsIdleFade)
  useEffect(() => {
    if (!obsIdleFade) {
      setObsArenaMounted(true)
      return
    }
    const timer = window.setTimeout(() => setObsArenaMounted(false), 650)
    return () => clearTimeout(timer)
  }, [obsIdleFade])
  const announcedRaidIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (controls || !round || round.phase !== 'PLAY_CARD') return
    if (announcedRaidIdRef.current === round.id) return
    announcedRaidIdRef.current = round.id
    const q = new URLSearchParams(location.search)
    const vol = Number(q.get('volume') ?? 0.65)
    if (q.get('mute') === '1' || q.get('sound') === '0' || !(vol > 0) || document.hidden) return
    try {
      const audio = new AudioContext()
      const start = audio.currentTime + 0.04
      const gainBase = 0.14 * Math.min(1, vol) ** 2
      // Deep war horn chord (D2 + A2 + D3) through warm sweeping lowpass filter
      const filter = audio.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(220, start)
      filter.frequency.exponentialRampToValueAtTime(1150, start + 0.55)
      filter.frequency.exponentialRampToValueAtTime(340, start + 2.4)
      filter.connect(audio.destination)
      for (const [hz, mult] of [[73.42, 0.9], [110.0, 0.72], [146.83, 0.55]] as const) {
        const osc = audio.createOscillator()
        const env = audio.createGain()
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(hz * 0.97, start)
        osc.frequency.exponentialRampToValueAtTime(hz, start + 0.18)
        env.gain.setValueAtTime(0.0001, start)
        env.gain.linearRampToValueAtTime(gainBase * mult, start + 0.24)
        env.gain.setValueAtTime(gainBase * mult * 0.85, start + 1.35)
        env.gain.exponentialRampToValueAtTime(0.0001, start + 2.55)
        osc.connect(env).connect(filter)
        osc.start(start)
        osc.stop(start + 2.65)
      }
      // Sub impact boom + metallic gong overtone
      const sub = audio.createOscillator()
      const subEnv = audio.createGain()
      sub.type = 'sine'
      sub.frequency.setValueAtTime(98, start)
      sub.frequency.exponentialRampToValueAtTime(38, start + 0.7)
      subEnv.gain.setValueAtTime(0.0001, start)
      subEnv.gain.linearRampToValueAtTime(gainBase * 1.4, start + 0.025)
      subEnv.gain.exponentialRampToValueAtTime(0.0001, start + 1.1)
      sub.connect(subEnv).connect(audio.destination)
      sub.start(start)
      sub.stop(start + 1.2)
      const timer = window.setTimeout(() => { void audio.close().catch(() => {}) }, 2800)
      return () => { clearTimeout(timer); if (audio.state !== 'closed') void audio.close().catch(() => {}) }
    } catch { /* Audio unavailable */ }
  }, [round?.id, round?.phase])

  useEffect(() => {
    if (controls || !import.meta.env.PROD) return
    let initialBuild: string | null = obsBuild ?? null
    let pendingReload = false
    let stopped = false
    const check = async () => {
      try {
        const res = await fetch(`${basePath}version.json?t=${Date.now()}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json() as { build?: string }
        if (!data?.build || stopped) return
        if (initialBuild === null) { initialBuild = data.build; return }
        if (data.build !== initialBuild) pendingReload = true
        if (obsBuild && pendingReload && !obsIdleRef.current) setObsUpdateDue(true)
        if (pendingReload && obsIdleRef.current) {
          if (obsBuild) return refreshObsDocument()
          // Force Chromium/OBS HTTP cache to revalidate index.html before reloading without changing the URL.
          await fetch(location.href, { cache: 'reload' }).catch(() => {})
          location.reload()
        }
      } catch { /* ignore transient offline errors */ }
    }
    void check()
    const timer = window.setInterval(check, 20000)
    return () => { stopped = true; clearInterval(timer) }
  }, [])

  return (
    <main className={`${preview && backdrop ? 'overlay checkerboard' : 'overlay'}${obsIdleFade ? ' obs-hidden' : ''}${devEmbedded ? ' dev-embedded' : ''}`}
      style={preview && seaActive && backdrop ? { background: 'radial-gradient(ellipse at center, #101827, #090e17 75%)' } : undefined}>
      {showcase && <div style={{position:'absolute',top:14,left:16,zIndex:15,font:'bold 13px system-ui',letterSpacing:2,color:'#ffe3a2',background:'#071321df',padding:'6px 12px',borderRadius:5}}>NÄYTÖS · USVAVALA</div>}
      <div className="scene" data-boss-enter={!controls && !arenaEmbed && roundActive ? '1' : undefined} style={obsSceneStyle}>
        {obsArenaMounted && (
        <ViewErrorBoundary resetKey={`${bossId}:${round?.id ?? ''}:${round?.phase ?? ''}`} fallback={obsBuild ? <ObsRecovery delay={1500} /> : <p className="scene-error">3D-näkymä ei käynnistynyt. Tarkista WebGL 2 ja selaimen laitteistokiihdytys.</p>}>
          <Suspense fallback={<ObsRecovery />}>
            {myrskymeriActive ? (
              <MyrskymeriArena
                slots={sceneSlots}
                trial={sceneTrial}
                demo={ikiActive}
                deathAt={sceneHp <= 0 ? (Number.isFinite(sceneDefeatAt) ? sceneDefeatAt : chestOpenAt) : undefined}
                rain={seaRain}
                reducedMotion={reducedMotion}
                obs={!controls}
                bossName={activeBossName}
                bossHp={sceneHp}
                bossMaxHp={sceneMaxHp}
                bossResistances={roundView ? roundView.bossResistances : BOSS_META[bossId]?.resistances ?? []}
                bossWeaknesses={roundView ? roundView.bossWeaknesses : BOSS_META[bossId]?.weaknesses ?? []}
                popups={scenePopups}
                chestDrops={sceneDrops}
                rewardStartAt={sceneRewardAt}
                onDropLand={handleDropLand}
                flippedIds={flippedIds}
                onFlipSlot={flipSlot}
              />
            ) : <RaidScene
              slots={sceneSlots}
              sea={seaActive}
              ikiV2={ikiV2Active}
              referenceWater={referenceWater}
              previewFrame={preview && controls && !arenaEmbed}
              rain={sceneRain}
              sandstorm={sceneSandstorm}
              sunlight={sceneSunlight}
              kalma={graveyardActive}
              kalmaTrial={kalmaActive ? kalmaTrial : roundView?.kalmaTrial}
              kalmaCombat={kalmaActive ? kalmaPreview.combat : roundView?.kalmaCombat}
              kittTrial={kittActive ? kittTrial : roundView?.kittTrial}
              kelaTrial={kela ? roundView?.kelaTrial ?? kelaIntro : undefined}
              sandwormTrial={sandwormActive ? sandwormTrial : roundView?.sandwormTrial}
              gunslingerTrial={gunslingerActive ? gunslingerTrial : roundView?.gunslingerTrial}
              lilithTrial={lilithActive ? lilithTrial : roundView?.lilithTrial}
              lilithLinkedIndices={lilithActive ? lilithLocalLinked : roundView?.lilithLinkedIndices}
              lilithBloodPuddle={lilithActive ? lilithLocalPuddle : roundView?.lilithBloodPuddle}
              godzillaTrial={godzillaActive ? godzillaTrial : roundView?.godzillaTrial}
              muumipappaTrial={muumipappaActive ? muumipappaTrial : roundView?.muumipappaTrial}
              wowPlayerTrial={wowPlayerActive ? wowPlayerTrial : roundView?.wowPlayerTrial}
              wowEnergyPuddle={wowPlayerActive ? wowLocalPuddle : roundView?.wowEnergyPuddle}
              ikiTrial={sceneTrial}
              spiderArrivalAt={spiderArrivalAt}
              bossId={roundView ? roundView.bossId : bossId}
              bossName={activeBossName}
              bossHp={sceneHp}
              bossMaxHp={sceneMaxHp}
              bossResistances={roundView ? roundView.bossResistances : BOSS_META[bossId]?.resistances ?? []}
              bossWeaknesses={roundView ? roundView.bossWeaknesses : BOSS_META[bossId]?.weaknesses ?? []}
              bossShout={roundView ? roundView.bossShout : localBossShout}
              bossHitAt={roundView ? roundView.bossHitAt : localBossHitAt}
              bossAttackAt={roundView ? roundView.bossAttackAt : localBossAtkAt}
              bossSlamArm={roundView ? roundView.bossSlamArm : localBossSlamArm}
              bossTargetX={roundView ? roundView.bossTargetX : localBossTargetX}
              bossSweepAt={roundView ? roundView.bossSweepAt : localBossSweepAt}
              bossBreathAt={roundView ? roundView.bossBreathAt : localBossBreathAt}
              bossWebAt={roundView ? roundView.bossWebAt : localBossWebAt}
              bossBiteAt={roundView ? roundView.bossBiteAt : localBossBiteAt}
              bossWebRainAt={roundView ? roundView.bossWebRainAt : localBossWebRainAt}
              bossEmberCleaveAt={roundView ? roundView.bossEmberCleaveAt : localBossEmberCleaveAt}
              bossEmberBurnAt={roundView ? roundView.bossEmberBurnAt : localBossEmberBurnAt}
              bossEmberNovaAt={roundView ? roundView.bossEmberNovaAt : localBossEmberNovaAt}
              bossShatterAt={sceneDefeatAt}
              chestOpenAt={chestOpenAt}
              rewardStartAt={sceneRewardAt}
              chestDrops={sceneDrops}
              goldFlights={sceneGoldFlights}
              onDropLand={handleDropLand}
              cameraShakeAt={roundView ? roundView.cameraShakeAt : localCameraShakeAt}
              strike={roundView ? undefined : localStrike}
              liveFx={combinedLiveFx}
              popups={scenePopups}
              opening={opening}
              flippedIds={flippedIds}
              onFlipSlot={flipSlot}
              reducedMotion={reducedMotion}
              jackpotShow={roundView?.jackpotShow ?? (bossId === 'jackpot' || bossId === 'mimic' ? { introAt: jackpotIntroAt } : undefined)}
              jackpotDrops={roundView?.jackpotDrops}
              mimicShow={roundView ? roundView.mimicShow : bossId === 'mimic' ? mimicPreview : undefined}
              minotaurMove={roundView?.minotaurMove}
            />}
          </Suspense>
        </ViewErrorBoundary>
        )}
      </div>

      {(activeTicker || initiative) && (
        <div className="combat-ticker" role="status">
          {initiative && round ? <InitiativeDice event={initiative} age={diceAge} boss={activeBossName} /> : activeTicker}
        </div>
      )}

      {roundActive && !obsRewardDone && !showCombatReport && !v2ArenaEmbed && (
        <div className="round-banner" role="status">
          {round.weather && round.weather !== 'clear' && <small className="raid-rain-label">{weatherDescription(round.weather, round.weatherRules)}</small>}
          {round.phase === 'PLAY_CARD' && (
            <span>
              VALITSE KORTTI · {secondsLeft}s · {round.slots.length} korttia pöydällä
            </span>
          )}
          {round.phase === 'REVEAL_AND_BATTLE' && <span>KIERROS KÄYNNISSÄ · {activeBossName}</span>}
          {round.phase === 'REWARD' && (
            <span>
              {round.bossId === 'jackpot' ? round.winner === 'party' ? 'ONNENPOTTI · Voitot jaettu voittajille!' : 'Onnenpotti jäi tyhjäksi · ei voittoa tällä kertaa' : round.winner === 'party' ? 'VOITTO · Palkintopakka jaettu osallistujille!' : `${activeBossName} selvisi kierroksesta`}
            </span>
          )}
        </div>
      )}

      {roundView?.jackpotShow?.turns?.length && roundView.mimicShow?.revealAt === undefined && roundClock < podiumStartsAt(round!) ? (
        <ViewErrorBoundary resetKey={round?.id} fallback={null}>
          <Suspense fallback={<ObsRecovery />}><JackpotHud show={roundView.jackpotShow} /></Suspense>
        </ViewErrorBoundary>
      ) : null}

      {!v2ArenaEmbed && (devHud.overlayBossBarEnabled || devHud.overlayDeckEnabled || devHud.overlayBossCardEnabled) && !obsIdleFade && !showCombatReport && !casinoHallPreview && !auctionHallPreview && (roundView ? roundView.bossId : bossId) !== 'jackpot' && !(roundView?.bossId === 'mimic' && roundView.mimicShow?.revealAt === undefined) && (!round || (round.phase !== 'PLAY_CARD' && round.phase !== 'IDLE')) && (() => {
        const hudBossId = roundView ? roundView.bossId : bossId
        const activeTrial =
          kela ? roundView?.kelaTrial ?? kelaIntro
          : kittActive ? kittTrial
          : sandwormActive ? sandwormTrial
          : gunslingerActive ? gunslingerTrial
          : lilithActive ? lilithTrial
          : godzillaActive ? godzillaTrial
          : muumipappaActive ? muumipappaTrial
          : wowPlayerActive ? wowPlayerTrial
          : ikiActive ? iki.trial
          : kalmaActive ? kalmaTrial
          : undefined
        const spiderLatestMove = cavernActive
          ? (() => {
              const best = [
                { move: 'seittilaukaus', at: localBossWebAt },
                { move: 'myrkkypurema', at: localBossBiteAt },
                { move: 'seittisade', at: localBossWebRainAt },
              ].sort((a, b) => b.at - a.at)[0]
              return best && Number.isFinite(best.at) ? best : undefined
            })()
          : undefined
        const hudBossSkill =
          roundView?.hudCast?.key || roundView?.bossShout ||
          localBossShout ||
          (activeTrial && activeTrial.move !== 'intro' ? activeTrial.move : undefined) ||
          spiderLatestMove?.move
        const hudBossSkillAt =
          roundView?.hudCast ? roundView.hudCast.at : roundView?.bossShout
            ? undefined
            : localBossShout
              ? undefined
              : activeTrial && activeTrial.move !== 'intro'
                ? activeTrial.at
                : spiderLatestMove?.at
        const hudBossIntroAt =
          activeTrial?.move === 'intro'
            ? activeTrial.at
            : cavernActive && spiderArrivalAt !== undefined && Number.isFinite(spiderArrivalAt)
              ? spiderArrivalAt
              : round?.phase === 'PLAY_CARD'
                ? round.startedAt - performance.timeOrigin
                : undefined
        return (
        <ViewErrorBoundary resetKey={round?.id} fallback={null}>
        <Suspense fallback={<ObsRecovery />}>
          <RaidOverlayHud
            bossId={hudBossId}
            bossName={activeBossName}
            bossHp={sceneHp}
            bossMaxHp={sceneMaxHp}
            bossResistances={roundView ? roundView.bossResistances : BOSS_META[bossId]?.resistances ?? []}
            bossWeaknesses={roundView ? roundView.bossWeaknesses : BOSS_META[bossId]?.weaknesses ?? []}
            chestMode={Number.isFinite(chestOpenAt) && sceneHp <= 0}
            slots={sceneSlots}
            weatherDebuff={sceneSandstorm ? 'sandstorm' : sceneSunlight ? 'sunlight' : undefined}
            activeBossSkill={hudBossSkill}
            activeBossSkillAt={hudBossSkillAt}
            bossIntroAt={hudBossIntroAt}
            config={{
              bossBarEnabled: devHud.overlayBossBarEnabled,
              bossBarAnchor: devHud.overlayBossBarAnchor,
              bossBarOffsetX: devHud.overlayBossBarOffsetX,
              bossBarOffsetY: devHud.overlayBossBarOffsetY,
              bossBarScale: devHud.overlayBossBarScale,
              deckEnabled: devHud.overlayDeckEnabled,
              deckLayout: devHud.overlayDeckLayout,
              deckDirection: devHud.overlayDeckDirection,
              deckOverlap: devHud.overlayDeckOverlap,
              activeCardOnBossBar: devHud.overlayActiveCardOnBossBar,
              deckAnchor: devHud.overlayDeckAnchor,
              deckOffsetX: devHud.overlayDeckOffsetX,
              deckOffsetY: devHud.overlayDeckOffsetY,
              deckScale: devHud.overlayDeckScale,
              deckFanAngle: devHud.overlayDeckFanAngle,
              deckTestCycleCount: devHud.overlayDeckTestCycleCount,
              bossCardEnabled: devHud.overlayBossCardEnabled,
              bossCardAnchor: devHud.overlayBossCardAnchor,
              bossCardOffsetX: devHud.overlayBossCardOffsetX,
              bossCardOffsetY: devHud.overlayBossCardOffsetY,
              bossCardScale: devHud.overlayBossCardScale,
            }}
          />
        </Suspense>
        </ViewErrorBoundary>
        )
      })()}

      {!v2ArenaEmbed && showCombatReport && round && (
        <ViewErrorBoundary resetKey={round.id} fallback={null}>
        <Suspense fallback={null}>
          <CombatReportModal
            round={round}
            fadingOut={combatReportFading}
            onClose={controls || arenaEmbed ? () => setReportDismissedId(round.id) : undefined}
          />
        </Suspense>
        </ViewErrorBoundary>
      )}

      {localPreview && casinoHallPreview && <Suspense fallback={null}><CasinoHallPreview key={casinoPreviewStation ?? 'hall'} initialStation={casinoPreviewStation} onClose={() => { setCasinoHallPreview(false); setCasinoPreviewStation(null) }} /></Suspense>}
      {localPreview && auctionHallPreview && <Suspense fallback={null}><AuctionHallPreview onClose={() => setAuctionHallPreview(false)} /></Suspense>}
      {localPreview && !casinoHallPreview && !auctionHallPreview && <DevRenderPanel referenceWater={referenceWater} sea={seaActive} kitt={kittArenaActive} arena={kela || myrskymeriActive || ikiV2Active || cavernActive || kittArenaActive || sandwormArenaActive || gunslingerArenaActive || lilithArenaActive || godzillaArenaActive || muumipappaArenaActive || wowPlayerArenaActive || bossId === 'jackpot' || bossId === 'mimic'} />}

      {localPreview && (
        <aside className="trial-panel">
          <button className="trial-toggle" type="button" onClick={() => setPanel(!panel)} aria-expanded={panel}>
            {devEmbedded ? 'Dev-demopöytä' : 'Testipöytä'} <span>{panel ? '−' : '+'}</span>
          </button>
          {panel && (
            <div className="trial-body">
              <div className="trial-actions">
                <button type="button" aria-pressed={casinoHallPreview && !casinoPreviewStation} onClick={() => { setCasinoPreviewStation(null); setCasinoHallPreview(true) }}>🎰 Kasino · Pelisali</button>
                <button type="button" aria-pressed={casinoHallPreview && casinoPreviewStation === 'claw'} onClick={() => { setCasinoPreviewStation('claw'); setCasinoHallPreview(true) }}>🦾 Kourakone · Kasino</button>
                <button type="button" aria-pressed={casinoHallPreview && casinoPreviewStation === 'wheel'} onClick={() => { setCasinoPreviewStation('wheel'); setCasinoHallPreview(true) }}>🎡 Onnenpyörä · Kasino</button>
                <button type="button" aria-pressed={auctionHallPreview} onClick={() => setAuctionHallPreview(true)}>⚖ Huutokauppa, varasto & kauppa</button>
                {preview && !roundActive && (
                  <button type="button" aria-pressed={ikiActive}
                    onClick={() => chooseBoss('iki-turso')}>
                    Iki-Turso · Meripöytä
                  </button>
                )}
                {!roundActive && <>
                  <button type="button" aria-pressed={bossId === 'minotaur'} onClick={() => chooseBoss('minotaur')}>Minotaurus · Tulilabyrintti</button>
                  <button type="button" aria-pressed={kalmaActive} onClick={() => chooseBoss('kalma')}>Kalma · Hautalehto</button>
                </>}
                {kalmaActive && kalmaMoves.map(([move, label]) => (
                  <button key={move} type="button" disabled={Number.isFinite(chestOpenAt)} onClick={() => setKalmaTrial({ move, at: performance.now() })}>
                    {label}
                  </button>
                ))}
                {preview && !roundActive && <button type="button" aria-pressed={cavernActive}
                  onClick={() => chooseBoss('spider')}>Varjolukki · Seittiluola</button>}
                {preview && !roundActive && <button type="button" aria-pressed={kittArenaActive}
                  onClick={() => chooseBoss('kitt')}>K.I.T.T. · Miami Neon</button>}
                {preview && !roundActive && <button type="button" aria-pressed={kela}
                  onClick={() => chooseBoss('kela')}>KELA · Päätöstehdas</button>}
                {preview && !roundActive && <button type="button" aria-pressed={sandwormArenaActive}
                  onClick={() => chooseBoss('sandworm')}>Hiekkamato · Dyynit</button>}
                {preview && !roundActive && <button type="button" aria-pressed={gunslingerArenaActive}
                  onClick={() => chooseBoss('gunslinger')}>Billy the Kid · Villi Länsi</button>}
                {preview && !roundActive && <button type="button" aria-pressed={lilithArenaActive}
                  onClick={() => chooseBoss('lilith')}>Lilith · Veritemppeli</button>}
                {preview && !roundActive && <button type="button" aria-pressed={godzillaArenaActive}
                  onClick={() => chooseBoss('godzilla')}>Godzilla · Kaiju</button>}
                {preview && !roundActive && <button type="button" aria-pressed={muumipappaArenaActive}
                  onClick={() => chooseBoss('muumipappa')}>🎩 Muumipappa · Muumitalo</button>}
                {preview && !roundActive && <button type="button" aria-pressed={wowPlayerArenaActive}
                  onClick={() => chooseBoss('wow-player')}>🖥️ WoW-pelaaja · Meemi</button>}
                {preview && <button type="button" aria-pressed={bossId === 'jackpot'}
                  onClick={() => chooseBoss('jackpot')}>🎰 Onnenpotti · Kasino</button>}
                {preview && <button type="button" aria-pressed={bossId === 'mimic'}
                  onClick={() => chooseBoss('mimic')}>🎭 Mimic · naamioitu Onnenpotti (esikatselu)</button>}
                {preview && bossId === 'mimic' && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={jackpotPartySize === n} style={{ flex: 1 }} onClick={() => setJackpotPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    {mimicMoves.map(([move, label]) => (
                      <button key={move} type="button" disabled={roundActive} onClick={() => triggerMimicLocal(move as MimicMove | 'intro')}>{label}</button>
                    ))}
                    <button type="button" disabled={roundActive} onClick={() => triggerMimicLocal('death')}>💀 Kuolema (sylkee palkinnot)</button>
                    <button type="button" onClick={() => startMimicPracticeRaid(jackpotPartySize)}>Testiraidi (koko taistelu)</button>
                    <button type="button" onClick={() => startMimicPracticeRaid(jackpotPartySize, 'victory')}>Voitto + Arkku</button>
                    <button type="button" onClick={() => startMimicPracticeRaid(jackpotPartySize, 'defeat')}>Tappio-testi</button>
                  </>
                )}
                {preview && bossId === 'jackpot' && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={jackpotPartySize === n} style={{ flex: 1 }} onClick={() => setJackpotPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    <button type="button" disabled={roundActive} onClick={() => setJackpotIntroAt(performance.now())}>Intro (Yllätys!)</button>
                    <button type="button" onClick={() => startJackpotPracticeRaid(jackpotPartySize)}>Testiraidi (oikeat todennäköisyydet)</button>
                    <button type="button" onClick={() => startJackpotPracticeRaid(jackpotPartySize, 'mixed')}>🎲 Sekoitus: kaikki tulokset vuorotellen</button>
                    <button type="button" onClick={() => startJackpotPracticeRaid(jackpotPartySize, 'hero')}>🃏 Kaikille jackpot: hahmopaketti</button>
                    <button type="button" onClick={() => startJackpotPracticeRaid(jackpotPartySize, 'gear')}>⚔️ Kaikille ase + varustekortti</button>
                    <button type="button" onClick={() => startJackpotPracticeRaid(jackpotPartySize, 'gold')}>🪙 Kaikille omat kolikot</button>
                    <button type="button" onClick={() => startJackpotPracticeRaid(jackpotPartySize, 'coinRain')}>🌧️ Kolikkosade-kombo</button>
                    <button type="button" onClick={() => startJackpotPracticeRaid(jackpotPartySize, 'loss')}>💔 Kukaan ei voita</button>
                  </>
                )}
                {lilithActive && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={lilithPartySize === n} style={{ flex: 1 }} onClick={() => setLilithPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    {lilithMoves.map(([move, label]) => (
                      <button key={move} type="button" onClick={() => triggerLilithLocalMove(move as LilithMove)}>{label}</button>
                    ))}
                    <button type="button" aria-pressed={lilithRainPreview} onClick={() => setLilithRainPreview(r => !r)}>
                      {lilithRainPreview ? '🩸 Sää: Verisade PÄÄLLÄ' : '🩸 Sää: Selkeä'}
                    </button>
                    <button type="button" onClick={() => startLilithPracticeRaid(1)}>Testiraidi (1 pel.)</button>
                    <button type="button" onClick={() => startLilithPracticeRaid(5)}>Testiraidi (5 pel.)</button>
                    <button type="button" onClick={() => startLilithPracticeRaid(12)}>Testiraidi (12 pel.)</button>
                    <button type="button" onClick={() => startLilithPracticeRaid(lilithPartySize, { outcome: 'victory' })}>Voitto + Arkku</button>
                    <button type="button" onClick={() => startLilithPracticeRaid(lilithPartySize, { outcome: 'defeat' })}>Tappio-testi</button>
                  </>
                )}
                {godzillaActive && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={godzillaPartySize === n} style={{ flex: 1 }} onClick={() => setGodzillaPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    {godzillaMoves.map(([move, label]) => (
                      <button key={move} type="button" onClick={() => triggerGodzillaLocalMove(move as GodzillaMove)}>{label}</button>
                    ))}
                    <button type="button" aria-pressed={godzillaRainPreview} onClick={() => setGodzillaRainPreview(r => !r)}>
                      {godzillaRainPreview ? '🌧 Sää: Myrskysade PÄÄLLÄ' : '🌧 Sää: Selkeä'}
                    </button>
                    <button type="button" onClick={() => startGodzillaPracticeRaid(1)}>Testiraidi (1 pel.)</button>
                    <button type="button" onClick={() => startGodzillaPracticeRaid(5)}>Testiraidi (5 pel.)</button>
                    <button type="button" onClick={() => startGodzillaPracticeRaid(12)}>Testiraidi (12 pel.)</button>
                    <button type="button" onClick={() => startGodzillaPracticeRaid(godzillaPartySize, { outcome: 'victory' })}>Voitto + Arkku</button>
                    <button type="button" onClick={() => startGodzillaPracticeRaid(godzillaPartySize, { outcome: 'defeat' })}>Tappio-testi</button>
                  </>
                )}
                {muumipappaActive && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={muumipappaPartySize === n} style={{ flex: 1 }} onClick={() => setMuumipappaPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    {muumipappaMoves.map(([move, label]) => (
                      <button key={move} type="button" onClick={() => triggerMuumipappaLocalMove(move as MuumipappaMove)}>{label}</button>
                    ))}
                    <button type="button" aria-pressed={muumipappaRainPreview} onClick={() => setMuumipappaRainPreview(r => !r)}>
                      {muumipappaRainPreview ? '🌧 Sää: Sade PÄÄLLÄ' : '☀️ Sää: Selkeä'}
                    </button>
                    <button type="button" onClick={() => startMuumipappaPracticeRaid(1)}>Testiraidi (1 pel.)</button>
                    <button type="button" onClick={() => startMuumipappaPracticeRaid(5)}>Testiraidi (5 pel.)</button>
                    <button type="button" onClick={() => startMuumipappaPracticeRaid(12)}>Testiraidi (12 pel.)</button>
                    <button type="button" onClick={() => startMuumipappaPracticeRaid(muumipappaPartySize, { outcome: 'victory' })}>Voitto + Arkku</button>
                    <button type="button" onClick={() => startMuumipappaPracticeRaid(muumipappaPartySize, { outcome: 'defeat' })}>Tappio-testi</button>
                  </>
                )}
                {wowPlayerActive && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={wowPlayerPartySize === n} style={{ flex: 1 }} onClick={() => setWowPlayerPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    {wowPlayerMoves.map(([move, label]) => (
                      <button key={move} type="button" onClick={() => triggerWowPlayerLocalMove(move as WowPlayerMove)}>{label}</button>
                    ))}
                    <button type="button" aria-pressed={wowPlayerRainPreview} onClick={() => setWowPlayerRainPreview(r => !r)}>
                      {wowPlayerRainPreview ? '☀️ Sää: Verhot auki (Häikäisy)' : '🪟 Sää: Verhot kiinni'}
                    </button>
                    <button type="button" onClick={() => startWowPlayerPracticeRaid(1)}>Testiraidi (1 pel.)</button>
                    <button type="button" onClick={() => startWowPlayerPracticeRaid(5)}>Testiraidi (5 pel.)</button>
                    <button type="button" onClick={() => startWowPlayerPracticeRaid(12)}>Testiraidi (12 pel.)</button>
                    <button type="button" onClick={() => startWowPlayerPracticeRaid(wowPlayerPartySize, { outcome: 'victory' })}>Voitto + Arkku</button>
                    <button type="button" onClick={() => startWowPlayerPracticeRaid(wowPlayerPartySize, { outcome: 'defeat' })}>Tappio-testi</button>
                  </>
                )}
                {gunslingerActive && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={gunslingerPartySize === n} style={{ flex: 1 }}
                          onClick={() => setGunslingerPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    {gunslingerMoves.map(([move, label]) => (
                      <button key={move} type="button" onClick={() => triggerGunslingerLocalMove(move as GunslingerMove)}>
                        {label}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-pressed={gunslingerWeatherPreview !== 'clear'}
                      onClick={() => setGunslingerWeatherPreview(w => w === 'clear' ? 'sandstorm' : w === 'sandstorm' ? 'rain' : 'clear')}
                    >
                      {gunslingerWeatherPreview === 'clear'
                        ? '☀️ Sää: Selkeä'
                        : gunslingerWeatherPreview === 'sandstorm'
                          ? '🌪 Sää: Hiekkamyrsky'
                          : '🌧 Sää: Vesisade'}
                    </button>
                    <button type="button" onClick={() => startGunslingerPracticeRaid(1)}>Testiraidi (1 pel.)</button>
                    <button type="button" onClick={() => startGunslingerPracticeRaid(5)}>Testiraidi (5 pel.)</button>
                    <button type="button" onClick={() => startGunslingerPracticeRaid(12)}>Testiraidi (12 pel.)</button>
                    <button type="button" onClick={() => startGunslingerPracticeRaid(gunslingerPartySize, { outcome: 'victory' })}>Voitto + Arkku</button>
                    <button type="button" onClick={() => startGunslingerPracticeRaid(gunslingerPartySize, { outcome: 'defeat' })}>Tappio-testi</button>
                  </>
                )}
                {kela && !roundActive && <>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {([1, 5, 12] as const).map(n => <button key={n} type="button" style={{ flex: 1 }} aria-pressed={kelaCount === n}
                      onClick={() => setKelaCount(n)}>{n} pel.</button>)}
                  </div>
                  <button type="button" onClick={() => chooseBoss('kela')}>{kelaCombat.intro.label}</button>
                  {kelaRotation.map(move => <button key={move} type="button" style={{ overflowWrap: 'anywhere' }} onClick={() => playKela(kelaCount, move)}>
                    {kelaCombat[move].label}
                  </button>)}
                  <button type="button" aria-pressed={kelaRain} onClick={() => setKelaRain(!kelaRain)}>Vesisade: {kelaRain ? 'päällä' : 'pois'}</button>
                  {([1, 5, 12] as const).map(n => <button key={n} type="button" onClick={() => playKela(n)}>Testiraidi ({n} pel.)</button>)}
                  <button type="button" onClick={() => playKela(kelaCount, 'victory')}>Voitto + Arkku</button>
                  <button type="button" onClick={() => playKela(kelaCount, 'defeat')}>Tappio-testi</button>
                  <button type="button" onClick={() => playKela(kelaCount, 'chest')}>KELA · Kuolema ja arkku</button>
                </>}
                {sandwormActive && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={sandwormPartySize === n} style={{ flex: 1 }}
                          onClick={() => setSandwormPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    {sandwormMoves.map(([move, label]) => (
                      <button key={move} type="button" onClick={() => triggerSandwormLocalMove(move as SandwormMove)}>
                        {label}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-pressed={sandwormStormPreview}
                      onClick={() => setSandwormStormPreview(s => !s)}
                    >
                      🌪 Hiekkamyrsky: {sandwormStormPreview ? 'PÄÄLLÄ' : 'POIS'}
                    </button>
                    <button type="button" onClick={() => startSandwormPracticeRaid(1)}>Testiraidi (1 pel.)</button>
                    <button type="button" onClick={() => startSandwormPracticeRaid(5)}>Testiraidi (5 pel.)</button>
                    <button type="button" onClick={() => startSandwormPracticeRaid(12)}>Testiraidi (12 pel.)</button>
                    <button type="button" onClick={() => startSandwormPracticeRaid(sandwormPartySize, { outcome: 'victory' })}>Voitto + Arkku</button>
                    <button type="button" onClick={() => startSandwormPracticeRaid(sandwormPartySize, { outcome: 'defeat' })}>Tappio-testi</button>
                  </>
                )}
                {kittActive && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={kittPartySize === n} style={{ flex: 1 }}
                          onClick={() => setKittPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    {kittMoves.map(([move, label]) => (
                      <button key={move} type="button" onClick={() => triggerKittLocalMove(move as KittMove)}>
                        {label}
                      </button>
                    ))}
                    <button type="button" onClick={() => startKittPracticeRaid(1)}>Testiraidi (1 pel.)</button>
                    <button type="button" onClick={() => startKittPracticeRaid(5)}>Testiraidi (5 pel.)</button>
                    <button type="button" onClick={() => startKittPracticeRaid(12)}>Testiraidi (12 pel.)</button>
                    <button type="button" onClick={() => startKittPracticeRaid(kittPartySize, { outcome: 'victory' })}>Voitto + Arkku</button>
                    <button type="button" onClick={() => startKittPracticeRaid(kittPartySize, { outcome: 'defeat' })}>Tappio-testi</button>
                  </>
                )}
                {cavernActive && !roundActive && (
                  <>
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      {([1, 5, 12] as const).map(n => (
                        <button key={n} type="button" aria-pressed={spiderPartySize === n} style={{ flex: 1 }} onClick={() => setSpiderPartySize(n)}>
                          {n} pel.
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => {
                      triggerTest('reset')
                      setLocalSpiderArrivalAt(performance.now())
                    }}>Varjolukin laskeutuminen</button>
                  </>
                )}
                {(seaActive || graveyardActive || cavernActive || bossId === 'minotaur') && !roundActive && <button type="button" onClick={() => triggerTest('raid10')}>Testiraidi (12 pelaajaa)</button>}
                {ikiActive && (
                  <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                    {([1, 5, 12] as const).map(n => (
                      <button key={n} type="button" aria-pressed={ikiPartySize === n} style={{ flex: 1 }} onClick={() => setIkiPartySize(n)}>
                        {n} pel.
                      </button>
                    ))}
                  </div>
                )}
                {ikiActive && ikiMoves.map(([move, label]) => (
                  <button type="button" key={move} onClick={() => iki.play(move)}>{label}</button>
                ))}
                {!kela && actionsForBoss(roundView ? roundView.bossId : bossId)
                  .filter(([kind]) => bossId !== 'minotaur' || ['boss','shatter','fireball','ultimate','gear','destroy','chest_demo'].includes(kind))
                  .filter(([kind]) => (!seaActive && !graveyardActive && !kittArenaActive && !sandwormArenaActive && !gunslingerArenaActive && !lilithArenaActive && !godzillaArenaActive && !muumipappaArenaActive && !wowPlayerArenaActive) || ['boss', 'shatter', 'damage', 'fireball', 'ultimate', 'gear', 'destroy', 'chest_demo'].includes(kind))
                  .filter(([kind]) => !cavernActive || (kind !== 'raid5' && kind !== 'raid10'))
                  .map(([key, label]) => (
                  <button type="button" key={key} onClick={() => triggerTest(key)}>
                    {key === 'shatter' && kittArenaActive ? 'K.I.T.T. räjähdys & arkku' : key === 'shatter' && sandwormArenaActive ? 'Hiekkamato kuolema & arkku' : key === 'shatter' && gunslingerArenaActive ? 'Billy the Kid kuolema & arkku' : key === 'shatter' && lilithArenaActive ? 'Lilith kuolema & arkku' : key === 'shatter' && godzillaArenaActive ? 'Godzilla kuolema & arkku' : key === 'shatter' && muumipappaArenaActive ? 'Muumipappa kuolema & arkku' : key === 'shatter' && wowPlayerArenaActive ? 'WoW-pelaaja kuolema & arkku' : label}
                  </button>
                ))}
                <button type="button" className="trial-reset" onClick={() => {
                  iki.reset()
                  setKalmaTrial(undefined)
                  setKelaIntro(kela ? { move: 'intro', at: performance.now(), targetIndices: [] } : undefined)
                  setKittTrial(kittArenaActive ? { move: 'intro', at: performance.now() } : undefined)
                  setKittLocalPopups([])
                  setKittLocalHits({})
                  setSandwormTrial(sandwormArenaActive ? { move: 'intro', at: performance.now() } : undefined)
                  setSandwormLocalPopups([])
                  setSandwormLocalHits({})
                  setGunslingerTrial(gunslingerArenaActive ? { move: 'intro', at: performance.now() } : undefined)
                  setGunslingerLocalPopups([])
                  setGunslingerLocalHits({})
                  setLilithTrial(lilithArenaActive ? { move: 'intro', at: performance.now() } : undefined)
                  setLilithLocalPopups([])
                  setLilithLocalHits({})
    setLilithLocalLinked([])
    setLilithLocalPuddle(false)
                  setGodzillaTrial(godzillaArenaActive ? { move: 'intro', at: performance.now() } : undefined)
                  setGodzillaLocalPopups([])
                  setGodzillaLocalHits({})
                  setMuumipappaTrial(muumipappaArenaActive ? { move: 'intro', at: performance.now() } : undefined)
                  setMuumipappaLocalPopups([])
                  setMuumipappaLocalHits({})
                  setWowPlayerTrial(wowPlayerArenaActive ? { move: 'intro', at: performance.now() } : undefined)
                  setWowPlayerLocalPopups([])
                  setWowPlayerLocalHits({})
                  setWowLocalPuddle(false)
                  triggerTest('reset')
                  demoEngine.current = undefined
                  setDemoTable(undefined)
                }}>
                  Palauta pöytä
                </button>
                {ikiActive && iki.trial && iki.trial.move !== 'intro' && (
                  <p role="status">{iki.trial.move === 'dive' ? 'Paluuisku' : ikiMoves.find(([move]) => move === iki.trial?.move)?.[1]}
                    {' '}osui {iki.hitCount} / {iki.slots.length} pelaajaan
                  </p>
                )}
              </div>
              <div className="fx-browser">
                <button
                  type="button"
                  className="fx-browser-toggle"
                  onClick={() => setFxBrowserOpen((o) => !o)}
                  aria-expanded={fxBrowserOpen}
                >
                  Patch Pixel Effects ({patchCatalog.effects.length}) <span>{fxBrowserOpen ? '−' : '+'}</span>
                </button>
                {fxBrowserOpen && (
                  <div className="fx-browser-controls">
                    <select
                      aria-label="Efektikategoria"
                      value={fxGroup}
                      onChange={(e) => {
                        const nextGroup = e.target.value
                        setFxGroup(nextGroup)
                        const first = patchCatalog.effects.find((item) => item.group === nextGroup)
                        if (first) setFxId(first.id)
                      }}
                    >
                      {fxGroups.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                    <select aria-label="Pikseliefekti" value={fxId} onChange={(e) => setFxId(e.target.value)}>
                      {groupEffects.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.label}
                        </option>
                      ))}
                    </select>
                    <div className="fx-browser-row">
                      <select aria-label="Väripaletti" value={fxPalette} onChange={(e) => setFxPalette(e.target.value)}>
                        {patchCatalog.palettes.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <select aria-label="Koko" value={fxSize} onChange={(e) => setFxSize(e.target.value as PatchFxSize)}>
                        <option value="small">Pieni</option>
                        <option value="medium">Keski</option>
                        <option value="large">Suuri</option>
                      </select>
                    </div>
                    <div className="fx-browser-row">
                      <select aria-label="Nopeus" value={fxSpeed} onChange={(e) => setFxSpeed(Number(e.target.value))}>
                        <option value={0.5}>0.5×</option>
                        <option value={1}>1×</option>
                        <option value={1.5}>1.5×</option>
                        <option value={2}>2×</option>
                      </select>
                      <label className="fx-mirror-toggle">
                        <input type="checkbox" checked={fxMirror} onChange={(e) => setFxMirror(e.target.checked)} /> Peilaa
                      </label>
                    </div>
                    <button type="button" className="fx-play-btn" onClick={playSelectedPatchFx}>
                      Toista efekti
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      )}

      {visualHit && (
        <div className="raid-hit" key={visualHit.id} role="status">
          <span className="spoken-hit">
            {visualHit.missed ? 'Huti' : `${visualHit.critical ? 'Kriittinen osuma' : card.name} −${visualHit.damage} HP`}
          </span>
          {visualHit.health === 0 && ' · Vartija kukistui'}
          {visualHit.condition.fallen ? ` · ${card.name} kaatui` : visualHit.condition.spent >= maxUses ? ' · Kortti hajosi' : ''}
        </div>
      )}

      {opening && (
        <aside className="raid-loot" key={opening.id} role="status">
          <strong>
            {opening.player} avasi {opening.kind === 'character' ? 'hahmopakan' : 'varustepakan'}
          </strong>
          {opening.character && (
            <span>
              {opening.characterTier} · {opening.character}
            </span>
          )}
          {opening.rare.map((id) => (
            <span key={id}>
              {rarity(id) === 'unique' ? 'Uniikki' : 'Legendaarinen'} · {allConsumables.find((item) => item.id === id)?.label}
            </span>
          ))}
        </aside>
      )}

      {meripoytaPage && !preview && controls && !arenaEmbed && (
        <header className="preview-toolbar">
          <h1>Iki-Turson meripöytä</h1>
          <div className="preview-actions">
            <span className="table-status" role="status">{connected ? 'Live-raidi' : 'Yhdistetään raidipalvelimeen'}</span>
            <a href={`${basePath}play/#battle`}>Liity raidiin</a>
            <a href={`${basePath}overlay/?preview=1&boss=iki-turso`}>Testipöytä</a>
          </div>
        </header>
      )}

      {preview && !devEmbedded && (referenceWater ? (
        <header ref={previewToolbar} className="preview-toolbar water-trial-toolbar">
          <h1>Iki-Turso · Vesikoe</h1>
          <div className="preview-actions">
            <a href={`${basePath}overlay/?preview=1&boss=iki-turso`}>Vertaa nykyiseen meripöytään</a>
          </div>
        </header>
      ) : (
        <header ref={previewToolbar} className="preview-toolbar">
          <h1><img className="pirstale-logo" src={pirstaleLogo} alt="Pirstale" /></h1>
          <div className="preview-actions">
            {controls && !arenaEmbed && seaActive && (
              <a href={`${basePath}overlay/Iki-Turso-Meripoyta.html`}>Live-meripöytä</a>
            )}
            <span className="table-status">
              {connected ? `${card.name} · ${card.stats.role} · ${card.stats.attack} hyökkäys` : 'Odotetaan yhteyttä korttipajaan'}
            </span>
            <a href={`${basePath}play`}>Pelaa</a>
            <a href={`${basePath}play/#workshop`}>Korttipaja</a>
            <a href={`${basePath}admin`}>Admin</a>
            <button type="button" onClick={() => setFlippedIds((c) => ({ ...c, 'local-slot': !c['local-slot'] }))}>
              {flippedIds['local-slot'] ? 'Näytä etupuoli' : 'Näytä kääntöpuoli'}
            </button>
            <button type="button" onClick={() => setBackdrop((value) => !value)} aria-pressed={backdrop}>
              Taustaruutu
            </button>
            <a href={`${basePath}overlay?obs=1`}>
              OBS-näkymä <span aria-hidden="true">↗</span>
            </a>
          </div>
        </header>
      ))}
    </main>
  )
}

const forcedView = document.querySelector<HTMLMetaElement>('meta[name="pirstale-view"]')?.content?.trim()
const previewQuery = new URLSearchParams(location.search)
const extensionComponent = forcedView === 'extension-component' || forcedView === 'viewer'
const extensionOverlay = forcedView === 'extension-overlay' || previewQuery.get('view') === 'extension-overlay'
if (extensionOverlay) {
  document.documentElement.classList.add('pirstale-ext-overlay-root')
  document.body?.classList.add('pirstale-ext-overlay-root')
}
const websiteLegacyKorttipaja = !forcedView && (relativePath === '/viewer' || relativePath === '/korttipaja')
if (websiteLegacyKorttipaja) {
  location.replace(`${basePath}play/#workshop`)
}
const viewer = extensionComponent
const player = forcedView ? forcedView === 'player' : relativePath === '/play'
const admin = forcedView ? forcedView === 'admin' : relativePath === '/admin'
const ExtensionVideoOverlay = lazy(() => import('./viewer/ExtensionVideoOverlay'))
const DungeonRaid = lazy(() => import('./dungeon/DungeonRaid'))
const BossArtGallery = lazy(() => import('./overlay/BossArtGallery'))
const UsvaGallery = lazy(() => import('./viewer/UsvaGallery'))
const StreamDemo = lazy(() => import('./admin/StreamDemo'))
const PackDrop = lazy(() => import('./overlay/drop/PackDrop'))
const DungeonOverlayWidget = lazy(() => import('./overlay/DungeonOverlayWidget'))
const ArcadeOverlayWidget = lazy(() => import('./overlay/ArcadeOverlayWidget'))
const HomePage = lazy(() => import('./home/HomePage'))
const homePage = !forcedView && !extensionOverlay && relativePath === '/' && !previewQuery.has('obs') && !previewQuery.has('preview') && !previewQuery.has('arena')
const dropOnly = relativePath === '/overlay' && previewQuery.get('mode') === 'drop'
const dungeonObsPreview = relativePath === '/overlay' && previewQuery.get('mode') === 'dungeon-obs'
const arcadeObsPreview = relativePath === '/overlay' && (previewQuery.get('mode') === 'claw' || previewQuery.get('mode') === 'wheel')
const dropAlert = <ViewErrorBoundary fallback={null}><Suspense fallback={null}><PackDrop /></Suspense></ViewErrorBoundary>
const dungeonObsAlert = <ViewErrorBoundary fallback={null}><Suspense fallback={null}><DungeonOverlayWidget /></Suspense></ViewErrorBoundary>
const arcadeObsAlert = <ViewErrorBoundary fallback={null}><Suspense fallback={null}><ArcadeOverlayWidget /></Suspense></ViewErrorBoundary>
const dungeonPreview = relativePath === '/overlay' && (preview || !controls) && previewQuery.get('mode') === 'dungeon'
const scenePreview = preview && relativePath === '/overlay' ? previewQuery.get('scene') : null
const minotaurPreview = preview && relativePath === '/overlay' && previewQuery.get('arena') === 'minotaurus'
createRoot(document.getElementById('root')!).render(
  homePage ? (
    <ViewErrorBoundary fallback={<p role="alert">Etusivu ei latautunut.</p>}>
      <Suspense fallback={null}><HomePage /></Suspense>
    </ViewErrorBoundary>
  ) : dropOnly ? dropAlert : dungeonObsPreview ? dungeonObsAlert : arcadeObsPreview ? arcadeObsAlert : relativePath === '/demo' ? (
    <ViewErrorBoundary fallback={<p role="alert">Striimidemo ei latautunut.</p>}>
      <Suspense fallback={null}><StreamDemo /></Suspense>
    </ViewErrorBoundary>
  ) : extensionOverlay ? (
    <ViewErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <ExtensionVideoOverlay />
      </Suspense>
    </ViewErrorBoundary>
  ) : viewer ? (
    <ViewErrorBoundary
      fallback={
        <div className="workshop-message" role="alert">
          Korttipaja ei latautunut. <button onClick={() => location.reload()}>Päivitä sivu</button>
        </div>
      }
    >
      <Suspense fallback={<p className="workshop-message" role="status">Korttipajaa ladataan…</p>}>
        <Workshop extensionMode="component" />
      </Suspense>
    </ViewErrorBoundary>
  ) : player ? (
    <ViewErrorBoundary
      fallback={
        <div className="workshop-message" role="alert">
          Pelaajasivu ei latautunut. <button onClick={() => location.reload()}>Päivitä sivu</button>
        </div>
      }
    >
      <Suspense fallback={<p className="workshop-message" role="status">Ladataan pelaajasivua…</p>}><PlayerHub /></Suspense>
    </ViewErrorBoundary>
  ) : admin ? (
    <ViewErrorBoundary
      fallback={
        <div className="workshop-message" role="alert">
          Admin-paneeli ei latautunut. <button onClick={() => location.reload()}>Päivitä sivu</button>
        </div>
      }
    >
      <Suspense fallback={<p className="workshop-message" role="status">Admin-paneelia ladataan…</p>}>
        <AdminPanel />
      </Suspense>
    </ViewErrorBoundary>
  ) : localPreview && relativePath === '/overlay' && previewQuery.get('mode') === 'usvavala' ? (
    <ViewErrorBoundary fallback={<p role="alert">Usvavala ei latautunut.</p>}>
      <Suspense fallback={null}><UsvaGallery /></Suspense>
    </ViewErrorBoundary>
  ) : localPreview && relativePath === '/overlay' && previewQuery.get('mode') === 'boss-cards' ? (
    <ViewErrorBoundary fallback={<p role="alert">Bossikortit eivät latautuneet.</p>}>
      <Suspense fallback={null}><BossArtGallery /></Suspense>
    </ViewErrorBoundary>
  ) : dungeonPreview ? (
    <ViewErrorBoundary fallback={controls ? <p role="alert">Luolasto ei latautunut.</p> : null}>
      <Suspense fallback={null}><DungeonRaid /></Suspense>
    </ViewErrorBoundary>
  ) : scenePreview ? (
    <Suspense fallback={<p role="status">Ladataan kohtausta.</p>}><DioramaGallery selected={scenePreview} /></Suspense>
  ) : minotaurPreview ? (
    <Suspense fallback={<p role="status">Ladataan Minotaurusta.</p>}>
      {previewQuery.get('view') === 'raid' ? <MinotaurRaidPreview /> : <MinotaurTrial />}
    </Suspense>
  ) : (
    <>{obsBuild ? <ViewErrorBoundary fallback={<ObsRecovery delay={1500} />}><Overlay /></ViewErrorBoundary> : <Overlay />}{!showcase && !controls && !arenaEmbed && previewQuery.get('drops') !== '0' && dropAlert}{!showcase && !controls && !arenaEmbed && dungeonObsAlert}{!showcase && !controls && !arenaEmbed && arcadeObsAlert}</>
  ),
)
