import { useEffect, useMemo, useState } from 'react'
import type { Draft, HideoutState, PracticeTable } from '../cards/card'
import { freshCondition, maxUsesForTier } from '../cards/equipment.mjs'
import { tiers } from '../cards/heroes.mjs'
import { workshopFetch } from '../cards/practice'
import {
  CHEST_SHARDS_PER_CHEST,
  dailyHideoutCoinCapCents,
  DUST_REFINE_SHARD_COST,
  dustRefineYield,
  FACTORY_MACHINE_IDS,
  FACTORY_MACHINES,
  factoryUpgradeCost,
  getActiveQuest,
  heroExpeditionPower,
  HIDEOUT_BUILDING_IDS,
  HIDEOUT_BUILDINGS,
  HIDEOUT_QUESTS,
  MAX_HIDEOUT_LEVEL,
  MAX_PERSONAL_CHESTS,
  MAX_TOWER_LEVEL,
  normalizeHideout,
  offlineCapHours,
  PATROL_MISSIONS,
  patrolHeroSlots,
  pendingPassiveYield,
  powerGridStats,
  repairKitCost,
  SECTOR_DEFS,
  SECTOR_IDS,
  sectorBuildingUpgradeCost,
  TOWER_DEFS,
  TOWER_PAD_COUNT,
  TOWER_TYPES,
  towerBuildCost,
  towerDefenseRating,
  upgradeCost,
  WORKER_DEFS,
  WORKER_IDS,
  workerHireCost,
  workerHourlyYield,
} from './hideout.mjs'
import { HideoutScene3D, type HideoutSelection } from './HideoutScene3D'
import { OpenWorldScene3D } from './OpenWorldScene3D'
import type { FactoryMachineId, HideoutBuildingId, SectorId, TowerType, WorkerId } from './hideoutSplatData'
import './hideout.css'

type HeroEntry = {
  hero: { id: string; name: string; tier: number }
  draft: Draft
  condition: typeof freshCondition
}

type HideoutResult = {
  kind: string
  empty?: boolean
  shards?: number
  dust?: number
  ore?: number
  ingots?: number
  crystals?: number
  goldCents?: number
  chestFragments?: number
  gearWon?: string[]
  buildingId?: string
  buildingName?: string
  machineId?: string
  workerId?: string
  sectorId?: string
  sectorName?: string
  questId?: string
  title?: string
  shardsSpent?: number
  nodeName?: string
  biome?: string
  stopped?: boolean
  elite?: boolean
  count?: number
  type?: string
  padIndex?: number
  level?: number
  heroName?: string
  spentRemaining?: number
  personalChests?: number
  dustGained?: number
  mode?: string
  focus?: string
}

type Props = {
  profileId: string
  state?: PracticeTable
  onStateChange: (next: Partial<PracticeTable>) => void
}

const PAD_LABELS = ['Länsi-pohjoinen', 'Itä-pohjoinen', 'Pohjoisportti V', 'Pohjoisportti O', 'Leirin länsi', 'Leirin itä']

function fmtCoins(cents: number) {
  return `${(cents / 100).toFixed(2).replace('.', ',')} 🪙`
}

function fmtDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h} h ${m} min`
  if (m > 0) return `${m} min ${sec} s`
  return `${sec} s`
}

function describeHideoutResult(res: HideoutResult): string {
  if (res.kind === 'collect') {
    if (res.empty) return 'Kätkössä ja tehtaassa ei ole vielä kerättävää — anna hihnojen pyöriä hetki!'
    const parts = [
      res.shards ? `+${res.shards} sirpaletta` : '',
      res.dust ? `+${res.dust} pölyä` : '',
      res.ore ? `+${res.ore} malmia` : '',
      res.ingots ? `+${res.ingots} harkkoa` : '',
      res.crystals ? `+${res.crystals} voimakidettä` : '',
      res.chestFragments ? `+${res.chestFragments} arkun palasta` : '',
      res.goldCents ? `+${fmtCoins(res.goldCents)}` : '',
    ].filter(Boolean)
    return `Keräsit kätkön & tehtaan tuotot: ${parts.join(', ')}.`
  }
  if (res.kind === 'upgrade' && res.buildingId) {
    const def = HIDEOUT_BUILDINGS[res.buildingId as HideoutBuildingId]
    return res.level === 1
      ? `${def?.icon ?? '🏗️'} ${def?.name ?? res.buildingId} rakennettiin (Lv.1)!`
      : `${def?.icon ?? '🏗️'} ${def?.name ?? res.buildingId} päivitettiin tasolle ${res.level}!`
  }
  if (res.kind === 'upgrade_factory' && res.machineId) {
    const def = FACTORY_MACHINES[res.machineId as FactoryMachineId]
    return `${def?.icon ?? '🏭'} ${def?.name ?? res.machineId} nyt tasolla Lv.${res.level}!`
  }
  if (res.kind === 'ship_crystals') {
    return res.mode === 'coins'
      ? `📦 Voimakiteet lähetetty! Sait +${fmtCoins(res.goldCents ?? 0)}.`
      : `📦 Voimakiteet pakattu! Sait +${res.chestFragments ?? 1} Arkun palasen.`
  }
  if (res.kind === 'build_tower' && res.type) {
    const def = TOWER_DEFS[res.type as TowerType]
    return `${def?.icon ?? '🏰'} ${def?.name ?? res.type} (Lv.${res.level}) rakennettu paikalle ${(res.padIndex ?? 0) + 1}!`
  }
  if (res.kind === 'demolish_tower') {
    return `🏚️ Torni purettiin — palautettiin +${res.shards ?? 0} sirpaletta ja +${res.ingots ?? 0} harkkoa.`
  }
  if (res.kind === 'hire_worker' && res.workerId) {
    const def = WORKER_DEFS[res.workerId as WorkerId]
    return `${def?.icon ?? '👷'} Palkkasit keräilijän: ${def?.name ?? res.workerId} (nyt ${res.count}/${def?.maxCount ?? 4})! Näet hänet keräämässä 3D-leirissä.`
  }
  if (res.kind === 'unlock_sector') {
    return `🗺️ Uusi neliö vallattu: ${res.sectorName ?? res.sectorId}! Nyt kaikki avatut neliöt tuottavat samanaikaisesti.`
  }
  if (res.kind === 'upgrade_sector_building') {
    return `🏗️ ${res.buildingName ?? res.buildingId} päivitettiin tasolle Lv.${res.level}!`
  }
  if (res.kind === 'claim_quest') {
    const parts = [
      res.shards ? `+${res.shards}💎` : '',
      res.ore ? `+${res.ore}🪨` : '',
      res.ingots ? `+${res.ingots}🧱` : '',
      res.dust ? `+${res.dust}✨` : '',
    ].filter(Boolean)
    return `📜 Tehtävä valmis (${res.title ?? ''})! Palkinto: ${parts.join(' ')}.`
  }
  if (res.kind === 'repair_conduit_pulse') {
    return ''
  }
  if (res.kind === 'set_factory_focus') {
    if (res.focus === 'ingots') return '🔥 Harkkotuotanto tehostettu (+50 %) — kaikki harkot säästyvät suoraan varastoon!'
    if (res.focus === 'gold') return '🪙 Kultalinjasto priorisoitu (+35 %) — harkot ohjataan ensisijaisesti kolikoiksi!'
    if (res.focus === 'crystals') return '🔷 Voimakiteet priorisoitu (+35 %) — harkot ohjataan ensisijaisesti Kokoajalle!'
    return '⚖️ Tehdas palautettu tasapainotilaan.'
  }
  if (res.kind === 'world_mob_kill') {
    const parts = [
      res.goldCents ? `+${fmtCoins(res.goldCents)}` : '',
      res.shards ? `+${res.shards}💎` : '',
      res.ore ? `+${res.ore}🪨` : '',
      res.dust ? `+${res.dust}✨` : '',
      res.chestFragments ? `+${res.chestFragments}🗝️` : '',
    ].filter(Boolean)
    return `⚔️ ${res.elite ? 'Eliittimobi' : 'Mobi'} kaatui! Saalis: ${parts.join(' ')}`
  }
  if (res.kind === 'world_mine_hit') {
    const parts = [
      res.shards ? `+${res.shards}💎` : '',
      res.ore ? `+${res.ore}🪨` : '',
      res.dust ? `+${res.dust}✨` : '',
    ].filter(Boolean)
    return `⛏️ Louhinta onnistui: ${parts.join(' ')}`
  }
  if (res.kind === 'world_start_afk_mining') {
    return `⛏️ ${res.heroName} jäi louhimaan kohdetta ${res.nodeName} (${res.biome})! Voit nyt sulkea selaimen — louhinta jatkuu offline-aikana.`
  }
  if (res.kind === 'world_collect_afk_mining') {
    const parts = [
      res.shards ? `+${res.shards}💎` : '',
      res.ore ? `+${res.ore}🪨` : '',
      res.dust ? `+${res.dust}✨` : '',
      res.goldCents ? `+${fmtCoins(res.goldCents)}` : '',
    ].filter(Boolean)
    return `🎒 Keräsit AFK-louhinnan saaliin${res.stopped ? ' ja lopetit louhinnan' : ''}: ${parts.join(' ') || '0'}.`
  }
  if (res.kind === 'start_patrol') return '🧭 Partioretki lähti matkaan!'
  if (res.kind === 'claim_patrol') {
    const parts = [
      res.shards ? `+${res.shards} sirpaletta` : '',
      res.ore ? `+${res.ore} malmia` : '',
      res.dust ? `+${res.dust} pölyä` : '',
      res.goldCents ? `+${fmtCoins(res.goldCents)}` : '',
      res.chestFragments ? `+${res.chestFragments} arkun palasta` : '',
      res.gearWon?.length ? `+1 varustekortti (${res.gearWon[0]})` : '',
    ].filter(Boolean)
    return `🧭 Partioretki palasi! Saalis: ${parts.join(', ')}.`
  }
  if (res.kind === 'craft_repair') {
    return `⚒️ Korjauskitti käytetty korttiin ${res.heroName}! Kulumaa jäljellä: ${res.spentRemaining}.`
  }
  if (res.kind === 'craft_chest') {
    return `🎁 Kokosit uuden aarrearkun! Avaamattomia arkkuja nyt ${res.personalChests}/${MAX_PERSONAL_CHESTS}.`
  }
  if (res.kind === 'refine_dust') {
    return `✨ Jalostit ${DUST_REFINE_SHARD_COST} sirpaleesta +${res.dustGained} riimupölyä.`
  }
  if (res.kind === 'wave_claim') {
    const parts = [
      res.shards ? `+${res.shards} sirpaletta` : '',
      res.ore ? `+${res.ore} malmia` : '',
      res.dust ? `+${res.dust} pölyä` : '',
      res.goldCents ? `+${fmtCoins(res.goldCents)}` : '',
      res.chestFragments ? `+${res.chestFragments} arkun palanen!` : '',
    ].filter(Boolean)
    return `⚡ Usvapurkaus osui! Aaltosaalis: ${parts.join(', ')}.`
  }
  return 'Kätkötoiminto valmis.'
}

export default function HideoutRoom({ profileId, state, onStateChange }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const [viewMode, setViewMode] = useState<'base' | 'openworld'>('base')
  const [activeSector, setActiveSector] = useState<SectorId>('camp')
  const [subTab, setSubTab] = useState<'towers' | 'factory' | 'workers' | 'sectors' | 'buildings' | 'patrol' | 'forge'>('buildings')
  const [showAllTabs, setShowAllTabs] = useState(false)
  const [towerHpSnap, setTowerHpSnap] = useState<number[]>(() => Array(TOWER_PAD_COUNT).fill(100))
  const [manualRepairPad, setManualRepairPad] = useState<{ padIndex: number; seq: number } | null>(null)
  const [selection, setSelection] = useState<HideoutSelection>({ kind: 'tower', padIndex: 0 })
  const [popoverAnchor, setPopoverAnchor] = useState<{ x: number; y: number } | null>(null)
  const [selectedHeroes, setSelectedHeroes] = useState<string[]>([])
  const [selectedMission, setSelectedMission] = useState<string>(PATROL_MISSIONS[0].id)
  const [busy, setBusy] = useState(false)
  const [waveBusy, setWaveBusy] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPopoverAnchor(null) }
    window.addEventListener('keydown', onKey)
    return () => { window.clearInterval(timer); window.removeEventListener('keydown', onKey) }
  }, [])

  const hideout: HideoutState = useMemo(
    () => normalizeHideout(state?.hideout, now) as HideoutState,
    [state?.hideout, now],
  )
  const heroes = (state?.heroes ?? []) as HeroEntry[]
  const goldCents = Math.round((state?.gold ?? 0) * 100)
  const personalChests = state?.personalChests ?? 0
  const pending = useMemo(() => pendingPassiveYield(hideout, now), [hideout, now])
  const grid = useMemo(() => powerGridStats(hideout), [hideout])
  const tdRating = useMemo(() => towerDefenseRating(hideout.towers, hideout), [hideout])
  const workerYield = useMemo(() => workerHourlyYield(hideout.workers, hideout), [hideout])
  const unlockedSectors = hideout.sectors?.unlocked ?? ['camp']
  const activeQuest = useMemo(() => getActiveQuest(hideout), [hideout])
  const completedCount = hideout.completedQuests?.length ?? 0

  // Step-by-step progressive tab visibility so new players build one layer at a time!
  const workersUnlocked = showAllTabs || completedCount >= 3 || hideout.buildings.mine >= 1 || workerYield.totalWorkers >= 1
  const factoryUnlocked = showAllTabs || completedCount >= 3 || hideout.buildings.mine >= 1 || hideout.factory.machines.depot >= 1
  const expansionUnlocked = showAllTabs || completedCount >= 8 || hideout.buildings.campfire >= 2 || unlockedSectors.length > 1
  const extrasUnlocked = showAllTabs || completedCount >= 6 || hideout.buildings.forge >= 1 || hideout.buildings.patrol >= 1 || hideout.buildings.vault >= 1

  const workerHouseReady = (wid: WorkerId) => {
    if (wid === 'shard_miner') return (hideout.buildings.mine ?? 0) >= 1
    if (wid === 'ore_hauler') return (hideout.factory.machines.depot ?? 0) >= 1 || (hideout.factory.machines.extractor ?? 0) >= 1
    return (hideout.factory.machines.depot ?? 0) >= 1 || (hideout.buildings.forge ?? 0) >= 1
  }

  const hasPending = pending.shards > 0 || pending.dust > 0 || pending.goldCents > 0 ||
    pending.extractedOre > 0 || pending.smeltedIngots > 0 || pending.assembledCrystals > 0 || pending.chestFragments > 0

  const maxPatrolSlots = patrolHeroSlots(hideout.buildings.patrol)
  const damagedHeroes = useMemo(
    () => heroes.filter((r) => (r.condition.spent ?? 0) > 0 && (r.condition.repairingRounds ?? 0) === 0),
    [heroes],
  )

  async function runHideoutAction(payload: Record<string, unknown>, isWave = false) {
    if (isWave ? waveBusy : busy) return
    if (isWave) setWaveBusy(true)
    else setBusy(true)
    try {
      const response = await workshopFetch('?hideout=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, profile: profileId }),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) {
        setFeedback(data?.error || 'Kätkötoiminto epäonnistui.')
        return
      }
      const { hideoutResult, ...rest } = data as PracticeTable & { hideoutResult?: HideoutResult }
      onStateChange(rest)
      window.dispatchEvent(new Event('pirstale:inventory'))
      if (hideoutResult) {
        const msg = describeHideoutResult(hideoutResult)
        if (msg) setFeedback(msg)
      }
    } catch {
      setFeedback('Yhteysvirhe palvelimeen. Yritä hetken kuluttua uudelleen.')
    } finally {
      if (isWave) setWaveBusy(false)
      else setBusy(false)
    }
  }

  function handleSceneSelect(sel: HideoutSelection, anchor?: { x: number; y: number }) {
    setSelection(sel)
    if (anchor) setPopoverAnchor(anchor)
    if (sel.kind === 'tower') setSubTab('towers')
    else if (sel.kind === 'factory') setSubTab('factory')
    else if (sel.kind === 'sector_building') setSubTab('sectors')
    else if (sel.id === 'patrol' && hideout.patrol && now >= hideout.patrol.endsAt) setSubTab('patrol')
    else setSubTab('buildings')
  }

  function handleSelectSector(sector: SectorId) {
    setPopoverAnchor(null)
    if (unlockedSectors.includes(sector)) {
      setActiveSector(sector)
      if (sector !== 'camp') setSubTab('sectors')
    } else {
      setSubTab('sectors')
      setFeedback(`🔒 ${SECTOR_DEFS[sector].name} on vielä lukittu — katso avaamisehdot Neliöt & Laajennus -välilehdeltä!`)
    }
  }

  function renderWorldPopover() {
    if (!popoverAnchor) return null
    const style = { left: `${popoverAnchor.x}px`, top: `${popoverAnchor.y}px` }

    if (selection.kind === 'tower') {
      const idx = selection.padIndex
      const built = hideout.towers[idx]
      const hp = towerHpSnap[idx] ?? 100
      return (
        <div className="hideout-world-popover" style={style} role="dialog" aria-label={`Tornipaikka ${idx + 1}`}>
          <div className="hideout-popover-head">
            <strong>
              {built
                ? `${TOWER_DEFS[built.type].icon} ${TOWER_DEFS[built.type].name} Lv.${built.level}`
                : `🏰 Tornipaikka ${idx + 1} (${PAD_LABELS[idx]})`}
            </strong>
            <button type="button" className="hideout-popover-close" onClick={() => setPopoverAnchor(null)} aria-label="Sulje">✕</button>
          </div>
          {built ? (
            <>
              <div className="hideout-popover-meta">
                <span>Kunto: <strong>{hp}% HP</strong></span>
                <span>⚡ {TOWER_DEFS[built.type].mw * built.level} MW</span>
              </div>
              {(() => {
                const upCost = towerBuildCost(built.type, built.level)
                if (!upCost) return <div className="hideout-maxed">✦ Maksimitaso (Lv.{MAX_TOWER_LEVEL})</div>
                const canUp = hideout.shards >= upCost.shards && hideout.factory.ingots >= upCost.ingots
                return (
                  <div className="hideout-popover-row">
                    <div className="hideout-cost-row">
                      <span className={hideout.shards >= upCost.shards ? 'ok' : 'low'}>💎 {upCost.shards}</span>
                      <span className={hideout.factory.ingots >= upCost.ingots ? 'ok' : 'low'}>🧱 {upCost.ingots}</span>
                    </div>
                    <button
                      type="button"
                      className="hideout-action-btn is-highlight"
                      disabled={busy || !canUp}
                      onClick={() => void runHideoutAction({ kind: 'build_tower', padIndex: idx })}
                    >
                      ⬆️ Lv.{built.level + 1}
                    </button>
                  </div>
                )
              })()}
              <div className="hideout-popover-actions">
                <button
                  type="button"
                  className="hideout-action-btn"
                  disabled={hp >= 100}
                  onClick={() => setManualRepairPad({ padIndex: idx, seq: Date.now() })}
                >
                  🔧 Korjaa
                </button>
                <button
                  type="button"
                  className="hideout-action-btn"
                  disabled={busy}
                  onClick={() => void runHideoutAction({ kind: 'demolish_tower', padIndex: idx })}
                >
                  🏚️ Pura
                </button>
              </div>
            </>
          ) : (
            <div className="hideout-popover-list">
              {TOWER_TYPES.map((tId) => {
                const tt = tId as TowerType
                const def = TOWER_DEFS[tt]
                const cost = towerBuildCost(tt, 0)!
                const canBuild = hideout.shards >= cost.shards && hideout.factory.ingots >= cost.ingots
                return (
                  <div key={tt} className="hideout-popover-row">
                    <div>
                      <strong>{def.icon} {def.name}</strong>
                      <div className="hideout-cost-row">
                        <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                        {cost.ingots > 0 && <span className={hideout.factory.ingots >= cost.ingots ? 'ok' : 'low'}>🧱 {cost.ingots}</span>}
                        <span>⚡ {def.mw}MW</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="hideout-action-btn is-highlight"
                      disabled={busy || !canBuild}
                      onClick={() => void runHideoutAction({ kind: 'build_tower', padIndex: idx, type: tt })}
                    >
                      Rakenna
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )
    }

    const renderHouseWorkerRow = (wid: WorkerId) => {
      const wDef = WORKER_DEFS[wid]
      const count = hideout.workers?.[wid] ?? 0
      const wCost = workerHireCost(wid, count)
      const canHire = Boolean(
        wCost &&
        workerHouseReady(wid) &&
        hideout.shards >= wCost.shards &&
        hideout.factory.ingots >= wCost.ingots &&
        hideout.dust >= wCost.dust,
      )
      return (
        <div key={`pop-wk-${wid}`} className="hideout-popover-row hideout-popover-extra">
          <div>
            <strong>{wDef.icon} {wDef.name} ({count}/{wDef.maxCount})</strong>
            {wCost ? (
              <div className="hideout-cost-row">
                <span className={hideout.shards >= wCost.shards ? 'ok' : 'low'}>💎 {wCost.shards}</span>
                {wCost.ingots > 0 && <span className={hideout.factory.ingots >= wCost.ingots ? 'ok' : 'low'}>🧱 {wCost.ingots}</span>}
                {wCost.dust > 0 && <span className={hideout.dust >= wCost.dust ? 'ok' : 'low'}>✨ {wCost.dust}</span>}
              </div>
            ) : (
              <div className="hideout-maxed">✦ Täysi miehitys</div>
            )}
          </div>
          {wCost && (
            <button
              type="button"
              className="hideout-action-btn is-highlight"
              disabled={busy || !canHire}
              onClick={() => void runHideoutAction({ kind: 'hire_worker', workerId: wid })}
            >
              👷 Palkkaa
            </button>
          )}
        </div>
      )
    }

    if (selection.kind === 'factory') {
      const mid = selection.id
      const def = FACTORY_MACHINES[mid]
      const lvl = hideout.factory.machines[mid] ?? 0
      const cost = factoryUpgradeCost(mid, lvl)
      const canAfford = Boolean(
        cost &&
        hideout.shards >= cost.shards &&
        hideout.factory.ingots >= cost.ingots &&
        hideout.dust >= cost.dust,
      )
      const conduitLvl = hideout.factory.machines.repair_conduit ?? 0
      const conduitCost = mid === 'repair_hub' && lvl >= 1 ? factoryUpgradeCost('repair_conduit', conduitLvl) : null
      const canConduit = Boolean(
        conduitCost &&
        hideout.shards >= conduitCost.shards &&
        hideout.factory.ingots >= conduitCost.ingots &&
        hideout.dust >= conduitCost.dust,
      )
      const isBelt = mid === 'main_belt' || mid === 'shard_belt'
      return (
        <div className="hideout-world-popover" style={style} role="dialog" aria-label={def.name}>
          <div className="hideout-popover-head">
            <strong>{def.icon} {def.name} Lv.{lvl}/{MAX_HIDEOUT_LEVEL}</strong>
            <button type="button" className="hideout-popover-close" onClick={() => setPopoverAnchor(null)} aria-label="Sulje">✕</button>
          </div>
          <p className="hideout-popover-desc">{def.summary}</p>
          <p className="hideout-card-effect">{def.effectByLevel(lvl)}</p>
          {cost ? (
            <div className="hideout-popover-row">
              <div className="hideout-cost-row">
                <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                {cost.ingots > 0 && <span className={hideout.factory.ingots >= cost.ingots ? 'ok' : 'low'}>🧱 {cost.ingots}</span>}
                {cost.dust > 0 && <span className={hideout.dust >= cost.dust ? 'ok' : 'low'}>✨ {cost.dust}</span>}
              </div>
              <button
                type="button"
                className="hideout-action-btn is-highlight"
                disabled={busy || !canAfford}
                onClick={() => void runHideoutAction({ kind: 'upgrade_factory', machineId: mid })}
              >
                {isBelt ? (lvl === 0 ? 'Rakenna linjasto' : `Pidennä Lv.${lvl + 1}`) : lvl === 0 ? 'Rakenna Lv.1' : `⬆️ Lv.${lvl + 1}`}
              </button>
            </div>
          ) : (
            <div className="hideout-maxed">✦ Maksimitaso</div>
          )}
          {mid === 'depot' && lvl >= 1 && (
            <>
              {renderHouseWorkerRow('ore_hauler')}
              {renderHouseWorkerRow('rune_collector')}
            </>
          )}
          {mid === 'extractor' && lvl >= 1 && renderHouseWorkerRow('ore_hauler')}
          {(mid === 'smelter' || mid === 'mint' || mid === 'assembler') && lvl >= 1 && (() => {
            const targetFocus = mid === 'smelter' ? 'ingots' : mid === 'mint' ? 'gold' : 'crystals'
            const isActive = (hideout.factory.focus ?? 'balanced') === targetFocus
            const label = mid === 'smelter'
              ? (isActive ? '🔥 Harkkotehostus PÄÄLLÄ (+50 %)' : '🔥 Tehosta harkkoja (+50 % · säästä varastoon)')
              : mid === 'mint'
                ? (isActive ? '🪙 Kultaprioriteetti PÄÄLLÄ (+35 %)' : '🪙 Priorisoi kulta (+35 %)')
                : (isActive ? '🔷 Kideprioriteetti PÄÄLLÄ (+35 %)' : '🔷 Priorisoi kiteet (+35 %)')
            return (
              <div className="hideout-popover-row hideout-popover-extra">
                <button
                  type="button"
                  className={`hideout-action-btn ${isActive ? 'is-highlight' : ''}`}
                  disabled={busy}
                  onClick={() => void runHideoutAction({ kind: 'set_factory_focus', focus: isActive ? 'balanced' : targetFocus })}
                >
                  {label}
                </button>
              </div>
            )
          })()}
          {conduitCost && (
            <div className="hideout-popover-row hideout-popover-extra">
              <div>
                <strong>🔌 Korjauslinjastot Lv.{conduitLvl}</strong>
                <div className="hideout-cost-row">
                  <span className={hideout.shards >= conduitCost.shards ? 'ok' : 'low'}>💎 {conduitCost.shards}</span>
                  {conduitCost.ingots > 0 && <span className={hideout.factory.ingots >= conduitCost.ingots ? 'ok' : 'low'}>🧱 {conduitCost.ingots}</span>}
                  {conduitCost.dust > 0 && <span className={hideout.dust >= conduitCost.dust ? 'ok' : 'low'}>✨ {conduitCost.dust}</span>}
                </div>
              </div>
              <button
                type="button"
                className="hideout-action-btn is-highlight"
                disabled={busy || !canConduit}
                onClick={() => void runHideoutAction({ kind: 'upgrade_factory', machineId: 'repair_conduit' })}
              >
                {conduitLvl === 0 ? 'Kytke linjat' : `⬆️ Lv.${conduitLvl + 1}`}
              </button>
            </div>
          )}
        </div>
      )
    }

    if (selection.kind === 'building') {
      const bid = selection.id
      const def = HIDEOUT_BUILDINGS[bid]
      const lvl = hideout.buildings[bid] ?? 0
      const cost = upgradeCost(bid, lvl)
      const lockedByCamp = bid !== 'campfire' && lvl + 1 > hideout.buildings.campfire
      const canAfford = Boolean(
        cost && !lockedByCamp &&
        hideout.shards >= cost.shards &&
        hideout.dust >= cost.dust &&
        goldCents >= cost.goldCents,
      )
      return (
        <div className="hideout-world-popover" style={style} role="dialog" aria-label={def.name}>
          <div className="hideout-popover-head">
            <strong>{def.icon} {def.name} Lv.{lvl}/{MAX_HIDEOUT_LEVEL}</strong>
            <button type="button" className="hideout-popover-close" onClick={() => setPopoverAnchor(null)} aria-label="Sulje">✕</button>
          </div>
          <p className="hideout-popover-desc">{def.summary}</p>
          <p className="hideout-card-effect">{def.effectByLevel(lvl)}</p>
          {cost ? (
            <div className="hideout-popover-row">
              <div className="hideout-cost-row">
                <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                {cost.dust > 0 && <span className={hideout.dust >= cost.dust ? 'ok' : 'low'}>✨ {cost.dust}</span>}
                {cost.goldCents > 0 && <span className={goldCents >= cost.goldCents ? 'ok' : 'low'}>🪙 {fmtCoins(cost.goldCents)}</span>}
              </div>
              <button
                type="button"
                className="hideout-action-btn is-highlight"
                disabled={busy || !canAfford}
                onClick={() => void runHideoutAction({ kind: 'upgrade', buildingId: bid })}
              >
                {lockedByCamp
                  ? (hideout.buildings.campfire <= 0 ? 'Rakenna ensin Nuotio Lv.1' : `Vaatii Linnoitus Lv.${lvl + 1}`)
                  : lvl === 0
                    ? '🏗️ Rakenna Lv.1'
                    : `⬆️ Päivitä Lv.${lvl + 1}`}
              </button>
            </div>
          ) : (
            <div className="hideout-maxed">✦ Maksimitaso</div>
          )}
          {bid === 'mine' && lvl >= 1 && renderHouseWorkerRow('shard_miner')}
          {bid === 'forge' && lvl >= 1 && renderHouseWorkerRow('rune_collector')}
        </div>
      )
    }

    if (selection.kind === 'sector_building') {
      const sec = SECTOR_DEFS[selection.sectorId]
      const b = sec.buildings.find((x) => x.id === selection.id)
      if (!b) return null
      const lvl = hideout.sectors?.buildings?.[b.id] ?? 0
      const cost = sectorBuildingUpgradeCost(selection.sectorId, lvl)
      const canAfford = Boolean(
        cost &&
        hideout.shards >= cost.shards &&
        hideout.factory.ingots >= cost.ingots &&
        hideout.dust >= cost.dust &&
        hideout.factory.crystals >= cost.crystals,
      )
      return (
        <div className="hideout-world-popover" style={style} role="dialog" aria-label={b.name}>
          <div className="hideout-popover-head">
            <strong>{b.icon} {b.name} Lv.{lvl}/{MAX_HIDEOUT_LEVEL}</strong>
            <button type="button" className="hideout-popover-close" onClick={() => setPopoverAnchor(null)} aria-label="Sulje">✕</button>
          </div>
          <p className="hideout-popover-desc">{b.summary}</p>
          <p className="hideout-card-effect">{b.effectByLevel(lvl)}</p>
          {cost ? (
            <div className="hideout-popover-row">
              <div className="hideout-cost-row">
                <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                {cost.ingots > 0 && <span className={hideout.factory.ingots >= cost.ingots ? 'ok' : 'low'}>🧱 {cost.ingots}</span>}
                {cost.dust > 0 && <span className={hideout.dust >= cost.dust ? 'ok' : 'low'}>✨ {cost.dust}</span>}
                {cost.crystals > 0 && <span className={hideout.factory.crystals >= cost.crystals ? 'ok' : 'low'}>🔷 {cost.crystals}</span>}
              </div>
              <button
                type="button"
                className="hideout-action-btn is-highlight"
                disabled={busy || !canAfford}
                onClick={() => void runHideoutAction({ kind: 'upgrade_sector_building', buildingId: b.id })}
              >
                {lvl === 0 ? 'Rakenna Lv.1' : `⬆️ Päivitä Lv.${lvl + 1}`}
              </button>
            </div>
          ) : (
            <div className="hideout-maxed">✦ Maksimitaso</div>
          )}
        </div>
      )
    }
    return null
  }

  function togglePatrolHero(id: string) {
    setSelectedHeroes((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= maxPatrolSlots) return [...prev.slice(1), id]
      return [...prev, id]
    })
  }

  const patrol = hideout.patrol
  const patrolReady = Boolean(patrol && now >= patrol.endsAt)
  const patrolRemainingMs = patrol ? Math.max(0, patrol.endsAt - now) : 0
  const patrolPct = patrol
    ? Math.max(0, Math.min(100, ((now - patrol.startedAt) / Math.max(1, patrol.endsAt - patrol.startedAt)) * 100))
    : 0
  const repairCost = repairKitCost(hideout.buildings.forge, hideout)
  const activePadIndex = selection.kind === 'tower' ? selection.padIndex : 0
  const activeTower = hideout.towers[activePadIndex]

  return (
    <section className="hideout-room" aria-label="Usvakätkö 3D IdleRPG, Tower Defense & Tehdas">
      <header className="hideout-topbar">
        <div className="hideout-title">
          <div className="hideout-mode-row">
            <h2>🏕️ Usvakätkö · 3D Puolustus & Tehdas</h2>
            <button
              type="button"
              className={`hideout-action-btn ${viewMode === 'openworld' ? 'is-highlight' : ''}`}
              onClick={() => setViewMode((m) => (m === 'base' ? 'openworld' : 'base'))}
            >
              {viewMode === 'openworld'
                ? '🏕️ Takaisin tukikohtaan'
                : hideout.worldMining
                  ? `🌍 Avoin maailma (⛏️ AFK ${hideout.worldMining.chunkX},${hideout.worldMining.chunkY})`
                  : '🌍 Lähde Avoimeen maailmaan (Mini-RPG)'}
            </button>
          </div>
          <p>Rakenna Gaussian Splat -tukikohtaa tai lähde hahmollasi proseduraaliseen avoimeen maailmaan metsästämään ja louhimaan!</p>
        </div>
        <div className="hideout-resources">
          <div className="hideout-res-pill"><span>💎 Sirpaleet</span><strong>{hideout.shards}</strong></div>
          <div className="hideout-res-pill"><span>🪨 Malmi</span><strong>{hideout.factory.ore}</strong></div>
          <div className="hideout-res-pill"><span>🧱 Harkot</span><strong>{hideout.factory.ingots}</strong></div>
          <div className="hideout-res-pill"><span>🔷 Voimakiteet</span><strong>{hideout.factory.crystals}</strong></div>
          <div className="hideout-res-pill"><span>✨ Pöly</span><strong>{hideout.dust}</strong></div>
          <div className="hideout-res-pill"><span>🗝️ Arkku</span><strong>{hideout.chestFragments}/{CHEST_SHARDS_PER_CHEST}</strong></div>
          <div className="hideout-res-pill" title="Nousee Päärakennuksen tason mukaan: Lv.1 0,75 · Lv.2 1 · Lv.3 2 · Lv.4 4 · Lv.5 6 🪙/pv. Lunasta kullat päivittäin, muuten kultalinjasto pysähtyy kattoon!">
            <span>🪙 Päivän katto</span>
            <strong>{fmtCoins(hideout.dailyGoldCents)} / {fmtCoins(dailyHideoutCoinCapCents(hideout.buildings.campfire))}</strong>
          </div>
        </div>
      </header>

      <div className="hideout-passive-bar">
        <div className="hideout-passive-info">
          <strong>⏳ Kertymä ({fmtDuration(pending.elapsedMs)} / {offlineCapHours(hideout.buildings.campfire, hideout)} h · teho {Math.round(grid.efficiency * 100)}%):</strong>
          <span>
            +{Math.max(0, pending.shards)}💎 · +{pending.extractedOre}🪨 · +{pending.smeltedIngots}🧱 · +{pending.assembledCrystals}🔷 · +{pending.dust}✨ · +{fmtCoins(pending.goldCents)}
            {pending.capped && <em className="hideout-capped-badge"> TÄYNNÄ!</em>}
            {pending.goldCents > 0 && pending.goldCapFull && (
              <em className="hideout-capped-badge"> 🔒 Kultakatto täynnä — lunasta tänään!</em>
            )}
            {pending.dailyGoldRemainingCents <= 0 && (
              <em className="hideout-capped-badge"> ✓ Päivän kullat lunastettu (seuraava huomenna)</em>
            )}
          </span>
        </div>
        <button
          type="button"
          className={`hideout-action-btn ${hasPending ? 'is-highlight' : ''}`}
          disabled={busy || !hasPending}
          onClick={() => void runHideoutAction({ kind: 'collect' })}
        >
          {busy
            ? 'Kerätään…'
            : pending.goldCents > 0 && pending.goldCapFull
              ? `🪙 Lunasta päivän kullat (+${fmtCoins(pending.goldCents)})`
              : hasPending
                ? '🎒 Kerää tuotot'
                : 'Kerää tuotot (0)'}
        </button>
      </div>

      {viewMode === 'openworld' ? (
        <OpenWorldScene3D
          hideout={hideout}
          heroes={heroes}
          activeHeroId={state?.active}
          onMobKill={(cx, cy, elite) => {
            void runHideoutAction({ kind: 'world_mob_kill', chunkX: cx, chunkY: cy, elite }, true)
          }}
          onMineHit={(cx, cy, nodeKind) => {
            void runHideoutAction({ kind: 'world_mine_hit', chunkX: cx, chunkY: cy, nodeKind }, true)
          }}
          onStartAfkMining={(cx, cy, nodeKind) =>
            runHideoutAction({ kind: 'world_start_afk_mining', chunkX: cx, chunkY: cy, nodeKind })
          }
          onCollectAfkMining={(stop) => runHideoutAction({ kind: 'world_collect_afk_mining', stop })}
          onReturnToBase={() => setViewMode('base')}
          busy={busy}
          now={now}
        />
      ) : (
      <>
      {activeQuest && (
        <div className={`hideout-quest-banner ${activeQuest.ready ? 'is-ready' : ''}`}>
          <div className="hideout-quest-main">
            <span className="hideout-quest-badge">📜 Vaihe {activeQuest.step} / {HIDEOUT_QUESTS.length}</span>
            <div>
              <strong>{activeQuest.title}</strong>
              <p>{activeQuest.description}</p>
            </div>
          </div>
          <div className="hideout-quest-actions">
            <span className="hideout-quest-reward">
              Palkinto: {activeQuest.reward.shards ? `+${activeQuest.reward.shards}💎 ` : ''}
              {activeQuest.reward.ore ? `+${activeQuest.reward.ore}🪨 ` : ''}
              {activeQuest.reward.ingots ? `+${activeQuest.reward.ingots}🧱 ` : ''}
              {activeQuest.reward.dust ? `+${activeQuest.reward.dust}✨` : ''}
            </span>
            {activeQuest.ready ? (
              <button
                type="button"
                className="hideout-action-btn is-highlight"
                disabled={busy}
                onClick={() => void runHideoutAction({ kind: 'claim_quest', questId: activeQuest.id })}
              >
                🎁 Lunasta & seuraava vaihe →
              </button>
            ) : (
              <button
                type="button"
                className="hideout-action-btn"
                onClick={() => {
                  const target = activeQuest.targetTab as typeof subTab
                  setShowAllTabs(true)
                  setSubTab(target)
                }}
              >
                Näytä kohde →
              </button>
            )}
          </div>
        </div>
      )}

      {feedback && <div className="hideout-feedback" role="status">{feedback}</div>}

      <HideoutScene3D
        hideout={hideout}
        heroes={heroes}
        activeHeroId={state?.active}
        activeSector={activeSector}
        onSelectSector={handleSelectSector}
        selection={selection}
        onSelect={handleSceneSelect}
        onDismissPopover={() => setPopoverAnchor(null)}
        popover={renderWorldPopover()}
        onClaimWave={() => runHideoutAction({ kind: 'wave_claim' }, true)}
        onAutoRepairPulse={(shards) => {
          void workshopFetch('?hideout=1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kind: 'repair_conduit_pulse', count: shards, profile: profileId }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d) {
                const { hideoutResult: _hr, ...rest } = d as PracticeTable & { hideoutResult?: HideoutResult }
                onStateChange(rest)
              }
            })
            .catch(() => {})
        }}
        onTowerHpSnapshot={setTowerHpSnap}
        manualRepairPad={manualRepairPad}
        waveBusy={waveBusy}
        now={now}
      />

      <nav className="hideout-subtabs" aria-label="Kätkön toiminnot">
        <button type="button" aria-pressed={subTab === 'buildings'} onClick={() => { setActiveSector('camp'); setSubTab('buildings') }}>
          🏗️ Tukikohta (Lv.{hideout.buildings.campfire})
        </button>
        <button type="button" aria-pressed={subTab === 'towers'} onClick={() => { setActiveSector('camp'); setSubTab('towers') }}>
          🏰 Tornipuolustus ({hideout.towers.filter(Boolean).length}/{TOWER_PAD_COUNT})
        </button>
        {workersUnlocked && (
          <button type="button" aria-pressed={subTab === 'workers'} onClick={() => setSubTab('workers')}>
            👷 Keräilijät ({workerYield.totalWorkers})
          </button>
        )}
        {factoryUnlocked && (
          <button type="button" aria-pressed={subTab === 'factory'} onClick={() => { setActiveSector('camp'); setSubTab('factory') }}>
            🏭 Tehdas & Linjastot ({grid.usedMW}/{grid.capacityMW} MW)
          </button>
        )}
        {expansionUnlocked && (
          <button type="button" aria-pressed={subTab === 'sectors'} onClick={() => setSubTab('sectors')}>
            🗺️ Neliöt & Laajennus ({unlockedSectors.length}/{SECTOR_IDS.length})
          </button>
        )}
        {extrasUnlocked && (
          <button type="button" aria-pressed={subTab === 'patrol'} onClick={() => setSubTab('patrol')}>
            🧭 Partioretket {patrolReady ? '· VALMIS!' : patrol ? '· Käynnissä' : ''}
          </button>
        )}
        {extrasUnlocked && (
          <button type="button" aria-pressed={subTab === 'forge'} onClick={() => setSubTab('forge')}>
            ⚒️ Paja & Arkku {hideout.chestFragments >= CHEST_SHARDS_PER_CHEST ? '· 🎁' : ''}
          </button>
        )}
        {(!workersUnlocked || !factoryUnlocked || !expansionUnlocked || !extrasUnlocked) && (
          <button type="button" className="hideout-reveal-all" onClick={() => setShowAllTabs(true)}>
            🔓 Näytä kaikki
          </button>
        )}
      </nav>

      {/* 1. TOWER DEFENSE PANEL */}
      {subTab === 'towers' && (
        <div className="hideout-patrol-panel">
          <div className="hideout-card-head">
            <h3>🏰 Tornipuolustus · Puolustusvoima {tdRating} (nostaa aaltosaalista!)</h3>
            <span className="hideout-lvl-badge">Klikkaa paikkaa 3D-kentältä tai alta</span>
          </div>
          <div className="hideout-pad-strip">
            {Array.from({ length: TOWER_PAD_COUNT }, (_, idx) => {
              const t = hideout.towers[idx]
              const isSel = activePadIndex === idx
              return (
                <button
                  key={idx}
                  type="button"
                  className={`hideout-hero-chip ${isSel ? 'is-picked' : ''}`}
                  onClick={() => setSelection({ kind: 'tower', padIndex: idx })}
                >
                  <strong>
                    {t
                      ? `${TOWER_DEFS[t.type].icon} ${TOWER_DEFS[t.type].name} Lv.${t.level} · ${towerHpSnap[idx] ?? 100}% HP`
                      : `➕ Paikka ${idx + 1} (Tyhjä)`}
                  </strong>
                  <span>{PAD_LABELS[idx]}</span>
                </button>
              )
            })}
          </div>

          {activeTower ? (
            <div className="hideout-card is-selected">
              <div className="hideout-card-head">
                <h3>{TOWER_DEFS[activeTower.type].icon} {TOWER_DEFS[activeTower.type].name} — {PAD_LABELS[activePadIndex]}</h3>
                <span className="hideout-lvl-badge">Taso {activeTower.level}/{MAX_TOWER_LEVEL} · {TOWER_DEFS[activeTower.type].mw * activeTower.level} MW</span>
              </div>
              <p className="hideout-card-desc">{TOWER_DEFS[activeTower.type].summary}</p>
              <div className="hideout-upgrade-foot">
                {(() => {
                  const upCost = towerBuildCost(activeTower.type, activeTower.level)
                  if (!upCost) return <span className="hideout-maxed">✦ Maksimitaso saavutettu</span>
                  const canUp = hideout.shards >= upCost.shards && hideout.factory.ingots >= upCost.ingots
                  return (
                    <>
                      <div className="hideout-cost-row">
                        <span className={hideout.shards >= upCost.shards ? 'ok' : 'low'}>💎 {upCost.shards}</span>
                        <span className={hideout.factory.ingots >= upCost.ingots ? 'ok' : 'low'}>🧱 {upCost.ingots}</span>
                      </div>
                      <button
                        type="button"
                        className="hideout-action-btn is-highlight"
                        disabled={busy || !canUp}
                        onClick={() => void runHideoutAction({ kind: 'build_tower', padIndex: activePadIndex })}
                      >
                        Päivitä → Lv.{activeTower.level + 1}
                      </button>
                    </>
                  )
                })()}
                <button
                  type="button"
                  className="hideout-action-btn is-highlight"
                  disabled={(towerHpSnap[activePadIndex] ?? 100) >= 100}
                  onClick={() => setManualRepairPad({ padIndex: activePadIndex, seq: Date.now() })}
                >
                  🔧 Korjaa käsin ({towerHpSnap[activePadIndex] ?? 100}% HP)
                </button>
                <button
                  type="button"
                  className="hideout-action-btn"
                  disabled={busy}
                  onClick={() => void runHideoutAction({ kind: 'demolish_tower', padIndex: activePadIndex })}
                >
                  🏚️ Pura (50% palautus)
                </button>
              </div>
            </div>
          ) : (
            <div className="hideout-buildings-grid">
              {TOWER_TYPES.map((tId) => {
                const tt = tId as TowerType
                const def = TOWER_DEFS[tt]
                const cost = towerBuildCost(tt, 0)!
                const canBuild = hideout.shards >= cost.shards && hideout.factory.ingots >= cost.ingots
                return (
                  <article key={tt} className="hideout-card">
                    <div className="hideout-card-head">
                      <h3>{def.icon} {def.name}</h3>
                      <span className="hideout-lvl-badge">{def.mw} MW</span>
                    </div>
                    <p className="hideout-card-desc">{def.summary}</p>
                    <div className="hideout-upgrade-foot">
                      <div className="hideout-cost-row">
                        <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                        {cost.ingots > 0 && <span className={hideout.factory.ingots >= cost.ingots ? 'ok' : 'low'}>🧱 {cost.ingots}</span>}
                      </div>
                      <button
                        type="button"
                        className="hideout-action-btn is-highlight"
                        disabled={busy || !canBuild}
                        onClick={() => void runHideoutAction({ kind: 'build_tower', padIndex: activePadIndex, type: tt })}
                      >
                        Rakenna paikalle {activePadIndex + 1}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. MINI-SATISFACTORY FACTORY PANEL */}
      {subTab === 'factory' && (
        <div className="hideout-patrol-panel">
          <div className="hideout-factory-flow">
            <span>💎 Sirpalelinjasto (Lv.{hideout.factory.machines.shard_belt ?? 0})</span>
            <span>·</span>
            <span>📥 Keräysasema (Lv.{hideout.factory.machines.depot})</span>
            <span>➜</span>
            <span>🛤️ Malmilinjasto (Lv.{hideout.factory.machines.main_belt})</span>
            <span>➜</span>
            <span>🔥 Sulatto ({hideout.factory.ingots} harkkoa)</span>
            <span>➜</span>
            <span>🪙 Kultalinjasto (Lv.{hideout.factory.machines.mint ?? 0})</span>
            <span>·</span>
            <span>⚙️ Kokoaja ({hideout.factory.crystals} kidettä)</span>
            <span>➜</span>
            <span>📦 Pakkaamo</span>
            <span>·</span>
            <span>🛠️ Korjauslinjat ({hideout.factory.machines.repair_conduit > 0 ? 'AUTO ✓' : 'Käsin'})</span>
          </div>

          <div className="hideout-power-banner">
            <span>
              🎛️ <strong>Tehdasprioriteetti:</strong>{' '}
              {hideout.factory.focus === 'ingots'
                ? '🔥 Sulatto +50 % · Kokoaja & Kultalinjasto tauolla (kaikki harkot varastoon!)'
                : hideout.factory.focus === 'gold'
                  ? '🪙 Kultalinjasto +35 % · Harkot ensisijaisesti kolikoiksi!'
                  : hideout.factory.focus === 'crystals'
                    ? '🔷 Kokoaja +35 % · Harkot ensisijaisesti Voimakiteiksi!'
                    : '⚖️ Tasapaino · Kaikki linjastot käyvät normaalisti'}
            </span>
            <div className="hideout-ship-actions">
              {(
                [
                  ['balanced', '⚖️ Tasapaino'],
                  ['ingots', '🔥 Tehosta harkkoja +50 %'],
                  ['gold', '🪙 Priorisoi kulta +35 %'],
                  ['crystals', '🔷 Priorisoi kiteet +35 %'],
                ] as const
              ).map(([modeId, modeLabel]) => {
                const active = (hideout.factory.focus ?? 'balanced') === modeId
                return (
                  <button
                    key={modeId}
                    type="button"
                    className={`hideout-action-btn ${active ? 'is-highlight' : ''}`}
                    aria-pressed={active}
                    disabled={busy || active}
                    onClick={() => void runHideoutAction({ kind: 'set_factory_focus', focus: modeId })}
                  >
                    {modeLabel}
                  </button>
                )
              })}
            </div>
          </div>

          <div className={`hideout-power-banner ${grid.overloaded ? 'is-overloaded' : ''}`}>
            <span>
              ⚡ Sähköverkko: <strong>{grid.usedMW} / {grid.capacityMW} MW</strong> · Tuotantoteho <strong>{Math.round(grid.efficiency * 100)}%</strong>
              {grid.overloaded && ' — YLIKUORMA! Päivitä Riimugeneraattori tai Nuotioalttari!'}
            </span>
            <div className="hideout-ship-actions">
              <button
                type="button"
                className="hideout-action-btn is-highlight"
                disabled={busy || hideout.factory.crystals < 4}
                onClick={() => void runHideoutAction({ kind: 'ship_crystals', mode: 'chest_fragment' })}
              >
                📦 4🔷 → +1 Arkun palanen
              </button>
              <button
                type="button"
                className="hideout-action-btn"
                disabled={busy || hideout.factory.crystals < 5}
                onClick={() => void runHideoutAction({ kind: 'ship_crystals', mode: 'coins' })}
              >
                🪙 5🔷 → +0,08 🪙
              </button>
            </div>
          </div>

          <div className="hideout-buildings-grid">
            {FACTORY_MACHINE_IDS.map((id) => {
              const mid = id as FactoryMachineId
              const def = FACTORY_MACHINES[mid]
              const level = hideout.factory.machines[mid] ?? 0
              const cost = factoryUpgradeCost(mid, level)
              const selected = selection.kind === 'factory' && selection.id === mid
              const canAfford = Boolean(
                cost &&
                hideout.shards >= cost.shards &&
                hideout.factory.ingots >= cost.ingots &&
                hideout.dust >= cost.dust,
              )
              return (
                <article
                  key={mid}
                  className={`hideout-card ${selected ? 'is-selected' : ''}`}
                  onClick={() => setSelection({ kind: 'factory', id: mid })}
                >
                  <div className="hideout-card-head">
                    <h3>{def.icon} {def.name}</h3>
                    <span className="hideout-lvl-badge">Lv.{level}/{MAX_HIDEOUT_LEVEL}</span>
                  </div>
                  <p className="hideout-card-desc">{def.summary}</p>
                  <p className="hideout-card-effect">{def.effectByLevel(level)}</p>
                  {cost ? (
                    <div className="hideout-upgrade-foot">
                      <div className="hideout-cost-row">
                        <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                        {cost.ingots > 0 && <span className={hideout.factory.ingots >= cost.ingots ? 'ok' : 'low'}>🧱 {cost.ingots}</span>}
                        {cost.dust > 0 && <span className={hideout.dust >= cost.dust ? 'ok' : 'low'}>✨ {cost.dust}</span>}
                      </div>
                      <button
                        type="button"
                        className="hideout-action-btn"
                        disabled={busy || !canAfford}
                        onClick={(e) => {
                          e.stopPropagation()
                          void runHideoutAction({ kind: 'upgrade_factory', machineId: mid })
                        }}
                      >
                        {level === 0 ? 'Rakenna Lv.1' : `Päivitä → Lv.${level + 1}`}
                      </button>
                    </div>
                  ) : (
                    <div className="hideout-maxed">✦ Maksimitaso saavutettu</div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      )}

      {/* 3. HIREABLE GATHERERS (KERÄILIJÄT) */}
      {subTab === 'workers' && (
        <div className="hideout-patrol-panel">
          <div className="hideout-card-head">
            <h3>👷 Palkatut Keräilijät ({workerYield.totalWorkers} kpl)</h3>
            <span className="hideout-lvl-badge">
              Tuotto: +{workerYield.shards}💎/h · +{workerYield.ore}🪨/h · +{workerYield.dust}✨/h
            </span>
          </div>
          <p className="hideout-card-desc">
            Voit palkata keräilijöitä klikkaamalla suoraan heidän taloaan 3D-kentällä (⛏️ Sirpalekaivos, 📥 Keräysasema, 🪨 Malmikaivuri tai ⚒️ Kätköpaja) tai alta! Kaivajat kulkevat tyhjin repuin kohteelle ja kantavat keltaisen kuorman omalle linjastolleen.
          </p>
          <div className="hideout-buildings-grid">
            {WORKER_IDS.map((wid) => {
              const id = wid as WorkerId
              const def = WORKER_DEFS[id]
              const count = hideout.workers?.[id] ?? 0
              const cost = workerHireCost(id, count)
              const houseOk = workerHouseReady(id)
              const canHire = Boolean(
                cost &&
                houseOk &&
                hideout.shards >= cost.shards &&
                hideout.factory.ingots >= cost.ingots &&
                hideout.dust >= cost.dust,
              )
              return (
                <article key={id} className="hideout-card">
                  <div className="hideout-card-head">
                    <h3>{def.icon} {def.name}</h3>
                    <span className="hideout-lvl-badge">{count} / {def.maxCount} · {def.houseLabel}</span>
                  </div>
                  <p className="hideout-card-desc">{def.summary}</p>
                  <p className="hideout-card-effect">
                    Aktiivinen tuotto: {def.shardsPerHour ? `+${count * def.shardsPerHour}💎/h ` : ''}
                    {def.orePerHour ? `+${count * def.orePerHour}🪨/h ` : ''}
                    {def.dustPerHour ? `+${count * def.dustPerHour}✨/h` : ''}
                  </p>
                  {cost ? (
                    <div className="hideout-upgrade-foot">
                      <div className="hideout-cost-row">
                        <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                        {cost.ingots > 0 && <span className={hideout.factory.ingots >= cost.ingots ? 'ok' : 'low'}>🧱 {cost.ingots}</span>}
                        {cost.dust > 0 && <span className={hideout.dust >= cost.dust ? 'ok' : 'low'}>✨ {cost.dust}</span>}
                      </div>
                      <button
                        type="button"
                        className="hideout-action-btn is-highlight"
                        disabled={busy || !canHire}
                        onClick={() => void runHideoutAction({ kind: 'hire_worker', workerId: id })}
                      >
                        {!houseOk ? `Rakenna ensin ${def.houseLabel}` : `👷 Palkkaa ({count + 1}/${def.maxCount})`}
                      </button>
                    </div>
                  ) : (
                    <div className="hideout-maxed">✦ Täysi miehitys palkattu</div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      )}

      {/* 4. MULTI-SQUARE WORLD EXPANSION (NELIÖT & LAAJENNUS) */}
      {subTab === 'sectors' && (
        <div className="hideout-patrol-panel">
          <div className="hideout-card-head">
            <h3>🗺️ Maailmanlaajennus · 2×2 Neliökartta</h3>
            <span className="hideout-lvl-badge">Kaikki avatut neliöt tuottavat samanaikaisesti!</span>
          </div>
          <div className="hideout-sector-grid">
            {SECTOR_IDS.map((sid) => {
              const id = sid as SectorId
              const def = SECTOR_DEFS[id]
              const unlocked = unlockedSectors.includes(id)
              const active = activeSector === id
              const req = def.unlockReq
              const prevUnlocked = !req?.prevSector || unlockedSectors.includes(req.prevSector as SectorId)
              const canUnlock = Boolean(
                !unlocked && req && prevUnlocked &&
                hideout.buildings.campfire >= req.campfire &&
                hideout.shards >= req.shards &&
                hideout.factory.ingots >= req.ingots &&
                hideout.factory.crystals >= req.crystals,
              )
              return (
                <article key={id} className={`hideout-card ${active ? 'is-selected' : ''}`}>
                  <div className="hideout-card-head">
                    <h3>{def.icon} Neliö {def.index}: {def.name}</h3>
                    <span className="hideout-lvl-badge">{unlocked ? (active ? 'NÄKYVISSÄ' : 'AVATTU ✓') : 'LUKITTU 🔒'}</span>
                  </div>
                  <p className="hideout-card-desc">{def.subtitle}</p>
                  {unlocked ? (
                    <div className="hideout-upgrade-foot">
                      <span className="hideout-card-effect">
                        {id === 'camp'
                          ? 'Tuottaa sirpaleita, malmia & hihnaketjua'
                          : `${def.buildings.filter((b) => (hideout.sectors?.buildings?.[b.id] ?? 0) > 0).length}/${def.buildings.length} rakennusta aktiivisena`}
                      </span>
                      <button
                        type="button"
                        className={`hideout-action-btn ${active ? '' : 'is-highlight'}`}
                        onClick={() => setActiveSector(id)}
                      >
                        {active ? '3D-näkymässä' : 'Siirry neliölle →'}
                      </button>
                    </div>
                  ) : req && (
                    <div className="hideout-upgrade-foot">
                      <div className="hideout-cost-row">
                        <span className={hideout.buildings.campfire >= req.campfire ? 'ok' : 'low'}>🔥 Nuotio Lv.{req.campfire}</span>
                        <span className={hideout.shards >= req.shards ? 'ok' : 'low'}>💎 {req.shards}</span>
                        {req.ingots > 0 && <span className={hideout.factory.ingots >= req.ingots ? 'ok' : 'low'}>🧱 {req.ingots}</span>}
                        {req.crystals > 0 && <span className={hideout.factory.crystals >= req.crystals ? 'ok' : 'low'}>🔷 {req.crystals}</span>}
                      </div>
                      <button
                        type="button"
                        className="hideout-action-btn is-highlight"
                        disabled={busy || !canUnlock}
                        onClick={async () => {
                          await runHideoutAction({ kind: 'unlock_sector', sectorId: id })
                          setActiveSector(id)
                        }}
                      >
                        {!prevUnlocked ? 'Avaa edellinen ensin' : `🗺️ Valtaa Neliö ${def.index}`}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>

          {activeSector !== 'camp' && unlockedSectors.includes(activeSector) && (
            <>
              <h3 style={{ margin: '6px 0 0', color: '#d6fff4' }}>
                {SECTOR_DEFS[activeSector].icon} {SECTOR_DEFS[activeSector].name} — Uudet rakennukset
              </h3>
              <div className="hideout-buildings-grid">
                {SECTOR_DEFS[activeSector].buildings.map((b) => {
                  const lvl = hideout.sectors?.buildings?.[b.id] ?? 0
                  const cost = sectorBuildingUpgradeCost(activeSector, lvl)
                  const isSel = selection.kind === 'sector_building' && selection.id === b.id
                  const canAfford = Boolean(
                    cost &&
                    hideout.shards >= cost.shards &&
                    hideout.factory.ingots >= cost.ingots &&
                    hideout.dust >= cost.dust &&
                    hideout.factory.crystals >= cost.crystals,
                  )
                  return (
                    <article
                      key={b.id}
                      className={`hideout-card ${isSel ? 'is-selected' : ''}`}
                      onClick={() => setSelection({ kind: 'sector_building', sectorId: activeSector, id: b.id })}
                    >
                      <div className="hideout-card-head">
                        <h3>{b.icon} {b.name}</h3>
                        <span className="hideout-lvl-badge">Lv.{lvl}/{MAX_HIDEOUT_LEVEL}</span>
                      </div>
                      <p className="hideout-card-desc">{b.summary}</p>
                      <p className="hideout-card-effect">{b.effectByLevel(lvl)}</p>
                      {cost ? (
                        <div className="hideout-upgrade-foot">
                          <div className="hideout-cost-row">
                            <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                            {cost.ingots > 0 && <span className={hideout.factory.ingots >= cost.ingots ? 'ok' : 'low'}>🧱 {cost.ingots}</span>}
                            {cost.dust > 0 && <span className={hideout.dust >= cost.dust ? 'ok' : 'low'}>✨ {cost.dust}</span>}
                            {cost.crystals > 0 && <span className={hideout.factory.crystals >= cost.crystals ? 'ok' : 'low'}>🔷 {cost.crystals}</span>}
                          </div>
                          <button
                            type="button"
                            className="hideout-action-btn is-highlight"
                            disabled={busy || !canAfford}
                            onClick={(e) => {
                              e.stopPropagation()
                              void runHideoutAction({ kind: 'upgrade_sector_building', buildingId: b.id })
                            }}
                          >
                            {lvl === 0 ? 'Rakenna Lv.1' : `Päivitä → Lv.${lvl + 1}`}
                          </button>
                        </div>
                      ) : (
                        <div className="hideout-maxed">✦ Maksimitaso saavutettu</div>
                      )}
                    </article>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* 5. CORE HIDEOUT BUILDINGS */}
      {subTab === 'buildings' && (
        <div className="hideout-buildings-grid">
          {HIDEOUT_BUILDING_IDS.map((id) => {
            const bid = id as HideoutBuildingId
            const def = HIDEOUT_BUILDINGS[bid]
            const level = hideout.buildings[bid] ?? 0
            const cost = upgradeCost(bid, level)
            const lockedByCampfire = bid !== 'campfire' && level + 1 > hideout.buildings.campfire
            const canAfford = Boolean(
              cost &&
              !lockedByCampfire &&
              hideout.shards >= cost.shards &&
              hideout.dust >= cost.dust &&
              goldCents >= cost.goldCents,
            )
            const selected = selection.kind === 'building' && selection.id === bid
            return (
              <article
                key={bid}
                className={`hideout-card ${selected ? 'is-selected' : ''}`}
                onClick={() => setSelection({ kind: 'building', id: bid })}
              >
                <div className="hideout-card-head">
                  <h3>{def.icon} {def.name}</h3>
                  <span className="hideout-lvl-badge">{level === 0 ? 'Ei rakennettu' : `Taso ${level}/${MAX_HIDEOUT_LEVEL}`}</span>
                </div>
                <p className="hideout-card-desc">{def.summary}</p>
                <p className="hideout-card-effect">{def.effectByLevel(level)}</p>
                {cost ? (
                  <div className="hideout-upgrade-foot">
                    <div className="hideout-cost-row">
                      <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                      {cost.dust > 0 && <span className={hideout.dust >= cost.dust ? 'ok' : 'low'}>✨ {cost.dust}</span>}
                      {cost.goldCents > 0 && (
                        <span className={goldCents >= cost.goldCents ? 'ok' : 'low'}>🪙 {fmtCoins(cost.goldCents)}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`hideout-action-btn ${level === 0 ? 'is-highlight' : ''}`}
                      disabled={busy || !canAfford}
                      onClick={(e) => {
                        e.stopPropagation()
                        void runHideoutAction({ kind: 'upgrade', buildingId: bid })
                      }}
                    >
                      {lockedByCampfire
                        ? (hideout.buildings.campfire <= 0 ? 'Rakenna ensin Nuotio Lv.1' : `Vaatii Nuotio Lv.${level + 1}`)
                        : level === 0
                          ? '🏗️ Rakenna Lv.1'
                          : `Päivitä → Lv.${level + 1}`}
                    </button>
                  </div>
                ) : (
                  <div className="hideout-maxed">✦ Maksimitaso saavutettu</div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {/* 4. PATROL EXPEDITIONS */}
      {subTab === 'patrol' && (
        <div className="hideout-patrol-panel">
          {patrol ? (
            <div className="hideout-patrol-active">
              <h3>🧭 {PATROL_MISSIONS.find((m) => m.id === patrol.missionId)?.name ?? 'Partioretki'}</h3>
              <p>
                Retkellä: <strong>{patrol.heroNames.join(', ') || `${patrol.heroIds.length} korttia`}</strong> · Voima {patrol.power}
              </p>
              <div className="hideout-progress-track">
                <div className="hideout-progress-fill" style={{ width: `${patrolPct}%` }} />
              </div>
              <div className="hideout-patrol-active-foot">
                <span>{patrolReady ? '✨ Partioretki on palannut leiriin!' : `⏱️ Aikaa jäljellä: ${fmtDuration(patrolRemainingMs)}`}</span>
                <button
                  type="button"
                  className={`hideout-action-btn ${patrolReady ? 'is-highlight' : ''}`}
                  disabled={busy || !patrolReady}
                  onClick={() => void runHideoutAction({ kind: 'claim_patrol' })}
                >
                  {patrolReady ? '🎁 Lunasta partioretken saalis' : 'Odottaa paluuta…'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="hideout-patrol-section">
                <h3>1. Valitse retkikunta (enintään {maxPatrolSlots} korttia · Partiokartta Lv.{hideout.buildings.patrol})</h3>
                {heroes.length === 0 ? (
                  <p className="hideout-empty-hint">
                    Sinulla ei ole vielä Usvavala-hahmokorttia. Kirjoita <code>!join</code> chattiin bossiraidin aikana saadaksesi ilmaisen <strong>Starter-arkun</strong>!
                  </p>
                ) : (
                  <div className="hideout-hero-picker">
                    {heroes.map((row) => {
                      const picked = selectedHeroes.includes(row.hero.id)
                      const tier = tiers[row.hero.tier ?? 0] ?? tiers[0]
                      const pwr = heroExpeditionPower(row)
                      return (
                        <button
                          key={row.hero.id}
                          type="button"
                          className={`hideout-hero-chip ${picked ? 'is-picked' : ''}`}
                          style={{ borderColor: picked ? tier.color : undefined }}
                          onClick={() => togglePatrolHero(row.hero.id)}
                        >
                          <strong style={{ color: tier.color }}>{row.hero.name}</strong>
                          <span>{tier.label} · Voima {pwr}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="hideout-patrol-section">
                <h3>2. Valitse partioreitti</h3>
                <div className="hideout-missions-grid">
                  {PATROL_MISSIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`hideout-mission-card ${selectedMission === m.id ? 'is-selected' : ''}`}
                      onClick={() => setSelectedMission(m.id)}
                    >
                      <div className="hideout-card-head">
                        <strong>{m.name}</strong>
                        <span className="hideout-lvl-badge">{m.durationLabel}</span>
                      </div>
                      <p>{m.description}</p>
                      <small>
                        💎 {m.baseShards[0]}–{m.baseShards[1]} · ✨ {m.baseDust[0]}–{m.baseDust[1]} · 🪙 {(m.baseCents[0] / 100).toFixed(2)}–{(m.baseCents[1] / 100).toFixed(2)}
                      </small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="hideout-patrol-launch">
                <span>
                  {hideout.buildings.patrol <= 0
                    ? 'Rakenna ensin 🧭 Partiokartta Lv.1 (Tukikohta-välilehti tai 3D-tontti)!'
                    : `Valittu: ${selectedHeroes.length}/${maxPatrolSlots} korttia (ei lukitse kortteja bossiraideilta!)`}
                </span>
                <button
                  type="button"
                  className="hideout-action-btn is-highlight"
                  disabled={busy || hideout.buildings.patrol <= 0 || selectedHeroes.length === 0}
                  onClick={() => void runHideoutAction({ kind: 'start_patrol', missionId: selectedMission, heroIds: selectedHeroes })}
                >
                  🧭 Lähetä partioretkelle
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 5. FORGE & CHEST CRAFTING */}
      {subTab === 'forge' && (
        <div className="hideout-forge-grid">
          <article className="hideout-card">
            <div className="hideout-card-head">
              <h3>🎁 Aarrekomero · Kokoa Aarrearkku</h3>
              <span className="hideout-lvl-badge">Arkut: {personalChests}/{MAX_PERSONAL_CHESTS}</span>
            </div>
            <p className="hideout-card-desc">
              Yhdistä {CHEST_SHARDS_PER_CHEST} Arkun palasta oikeaksi avattavaksi aarrearkuksi (avaa Varastossa tai chatissa <code>!open</code>).
            </p>
            <div className="hideout-progress-track">
              <div
                className="hideout-progress-fill"
                style={{ width: `${Math.min(100, (hideout.chestFragments / CHEST_SHARDS_PER_CHEST) * 100)}%` }}
              />
            </div>
            <div className="hideout-upgrade-foot">
              <span>🗝️ {hideout.chestFragments} / {CHEST_SHARDS_PER_CHEST} palasta</span>
              <button
                type="button"
                className="hideout-action-btn is-highlight"
                disabled={busy || hideout.buildings.vault <= 0 || hideout.chestFragments < CHEST_SHARDS_PER_CHEST || personalChests >= MAX_PERSONAL_CHESTS}
                onClick={() => void runHideoutAction({ kind: 'craft_chest' })}
              >
                {hideout.buildings.vault <= 0
                  ? 'Rakenna ensin Aarrekomero Lv.1'
                  : personalChests >= MAX_PERSONAL_CHESTS
                    ? 'Arkkuvarasto täynnä (3/3)'
                    : '🎁 Kokoa Aarrearkku'}
              </button>
            </div>
          </article>

          <article className="hideout-card">
            <div className="hideout-card-head">
              <h3>✨ Jalosta Riimupölyä</h3>
              <span className="hideout-lvl-badge">Paja Lv.{hideout.buildings.forge}</span>
            </div>
            <p className="hideout-card-desc">
              Muunna ylimääräisiä Usvasirpaleita Riimupölyksi päivityksiä ja korjauskittejä varten.
            </p>
            <div className="hideout-upgrade-foot">
              <span>💎 {DUST_REFINE_SHARD_COST} sirpaletta → ✨ +{dustRefineYield(hideout.buildings.forge)} pölyä</span>
              <button
                type="button"
                className="hideout-action-btn"
                disabled={busy || hideout.buildings.forge <= 0 || hideout.shards < DUST_REFINE_SHARD_COST}
                onClick={() => void runHideoutAction({ kind: 'refine_dust' })}
              >
                {hideout.buildings.forge <= 0 ? 'Rakenna ensin Kätköpaja Lv.1' : '✨ Jalosta'}
              </button>
            </div>
          </article>

          <article className="hideout-card hideout-card-wide">
            <div className="hideout-card-head">
              <h3>⚒️ Korjauskitti (Kätköpaja Lv.{hideout.buildings.forge})</h3>
              <span className="hideout-lvl-badge">💎 {repairCost.shards} · ✨ {repairCost.dust}</span>
            </div>
            <p className="hideout-card-desc">
              Korjaa välittömästi <strong>-1 kulumaa</strong> valitulta kuluneelta hahmokortilta ilman kultakuluja tai korjaamojonoa!
            </p>
            {damagedHeroes.length === 0 ? (
              <p className="hideout-empty-hint">Kaikki hahmokorttisi ovat täydessä kunnossa (tai korjaamolla).</p>
            ) : (
              <div className="hideout-repair-list">
                {damagedHeroes.map((row) => {
                  const maxU = maxUsesForTier(row.hero.tier ?? 0)
                  const left = Math.max(0, maxU - (row.condition.spent ?? 0))
                  const canCraft = hideout.shards >= repairCost.shards && hideout.dust >= repairCost.dust
                  return (
                    <div key={row.hero.id} className="hideout-repair-row">
                      <span>
                        <strong>{row.hero.name}</strong> · Kestävyys {left}/{maxU} (kuluma {row.condition.spent})
                      </span>
                      <button
                        type="button"
                        className="hideout-action-btn"
                        disabled={busy || hideout.buildings.forge <= 0 || !canCraft}
                        onClick={() => void runHideoutAction({ kind: 'craft_repair', targetId: row.hero.id })}
                      >
                        {hideout.buildings.forge <= 0 ? 'Vaatii Paja Lv.1' : '⚒️ Korjaa -1 kuluma'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </article>
        </div>
      )}
      </>
      )}
    </section>
  )
}
