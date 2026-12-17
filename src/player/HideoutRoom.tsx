import { useEffect, useMemo, useState } from 'react'
import type { Draft, HideoutState, PracticeTable } from '../cards/card'
import { freshCondition, maxUsesForTier } from '../cards/equipment.mjs'
import { tiers } from '../cards/heroes.mjs'
import { workshopFetch } from '../cards/practice'
import {
  CHEST_SHARDS_PER_CHEST,
  DAILY_HIDEOUT_COIN_CAP_CENTS,
  DUST_REFINE_SHARD_COST,
  dustRefineYield,
  heroExpeditionPower,
  HIDEOUT_BUILDING_IDS,
  HIDEOUT_BUILDINGS,
  MAX_HIDEOUT_LEVEL,
  MAX_PERSONAL_CHESTS,
  normalizeHideout,
  offlineCapHours,
  PATROL_MISSIONS,
  patrolHeroSlots,
  pendingPassiveYield,
  repairKitCost,
  upgradeCost,
} from './hideout.mjs'
import { HideoutScene25D, type BuildingId } from './HideoutScene25D'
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
  goldCents?: number
  chestFragments?: number
  gearWon?: string[]
  buildingId?: string
  level?: number
  heroName?: string
  spentRemaining?: number
  personalChests?: number
  dustGained?: number
  missionId?: string
}

type Props = {
  profileId: string
  state?: PracticeTable
  onStateChange: (next: Partial<PracticeTable>) => void
}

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
    if (res.empty) return 'Kätkössä ei ole vielä kerättävää — anna kaivoksen rullata hetki!'
    const parts = [
      res.shards ? `+${res.shards} sirpaletta` : '',
      res.dust ? `+${res.dust} riimupölyä` : '',
      res.goldCents ? `+${fmtCoins(res.goldCents)}` : '',
    ].filter(Boolean)
    return `Keräsit passiivisen saaliin: ${parts.join(', ')}.`
  }
  if (res.kind === 'upgrade' && res.buildingId) {
    const def = HIDEOUT_BUILDINGS[res.buildingId as BuildingId]
    return `${def?.icon ?? '🏗️'} ${def?.name ?? res.buildingId} päivitettiin tasolle ${res.level}!`
  }
  if (res.kind === 'start_patrol') return '🧭 Partioretki lähti matkaan!'
  if (res.kind === 'claim_patrol') {
    const parts = [
      res.shards ? `+${res.shards} sirpaletta` : '',
      res.dust ? `+${res.dust} riimupölyä` : '',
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
      res.dust ? `+${res.dust} pölyä` : '',
      res.goldCents ? `+${fmtCoins(res.goldCents)}` : '',
      res.chestFragments ? `+${res.chestFragments} arkun palanen!` : '',
    ].filter(Boolean)
    return `⚡ Usvapurkaus osui! Saalis: ${parts.join(', ')}.`
  }
  return 'Kätkötoiminto valmis.'
}

export default function HideoutRoom({ profileId, state, onStateChange }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const [subTab, setSubTab] = useState<'buildings' | 'patrol' | 'forge'>('buildings')
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingId>('campfire')
  const [selectedHeroes, setSelectedHeroes] = useState<string[]>([])
  const [selectedMission, setSelectedMission] = useState<string>(PATROL_MISSIONS[0].id)
  const [busy, setBusy] = useState(false)
  const [waveBusy, setWaveBusy] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const hideout: HideoutState = useMemo(
    () => normalizeHideout(state?.hideout, now) as HideoutState,
    [state?.hideout, now],
  )
  const heroes = (state?.heroes ?? []) as HeroEntry[]
  const goldCents = Math.round((state?.gold ?? 0) * 100)
  const personalChests = state?.personalChests ?? 0
  const pending = useMemo(() => pendingPassiveYield(hideout, now), [hideout, now])
  const hasPending = pending.shards > 0 || pending.dust > 0 || pending.goldCents > 0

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
      if (hideoutResult) setFeedback(describeHideoutResult(hideoutResult))
    } catch {
      setFeedback('Yhteysvirhe palvelimeen. Yritä hetken kuluttua uudelleen.')
    } finally {
      if (isWave) setWaveBusy(false)
      else setBusy(false)
    }
  }

  function togglePatrolHero(id: string) {
    setSelectedHeroes((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= maxPatrolSlots) return [...prev.slice(1), id]
      return [...prev, id]
    })
  }

  function handleSelectBuilding(id: BuildingId) {
    setSelectedBuilding(id)
    if (id === 'patrol' && hideout.patrol && now >= hideout.patrol.endsAt) {
      setSubTab('patrol')
    } else if (id === 'forge' || id === 'vault') {
      setSubTab('buildings')
    } else {
      setSubTab('buildings')
    }
  }

  const patrol = hideout.patrol
  const patrolReady = Boolean(patrol && now >= patrol.endsAt)
  const patrolRemainingMs = patrol ? Math.max(0, patrol.endsAt - now) : 0
  const patrolPct = patrol
    ? Math.max(0, Math.min(100, ((now - patrol.startedAt) / Math.max(1, patrol.endsAt - patrol.startedAt)) * 100))
    : 0
  const repairCost = repairKitCost(hideout.buildings.forge)

  return (
    <section className="hideout-room" aria-label="Usvakätkö IdleRPG">
      <header className="hideout-topbar">
        <div className="hideout-title">
          <h2>🏕️ Usvakätkö</h2>
          <p>Rakenna 2.5D-piilopaikkaasi, kerää sirpaleita offline-aikana ja lähetä korttejasi partioretkille.</p>
        </div>
        <div className="hideout-resources">
          <div className="hideout-res-pill" title="Usvasirpaleet — rakennusten päivityksiin ja pajaan">
            <span>💎 Sirpaleet</span>
            <strong>{hideout.shards}</strong>
          </div>
          <div className="hideout-res-pill" title="Riimupöly — korkeamman tason päivityksiin ja korjauskitteihin">
            <span>✨ Riimupöly</span>
            <strong>{hideout.dust}</strong>
          </div>
          <div className="hideout-res-pill" title="10 arkun palasta = 1 oikea avattava aarrearkku">
            <span>🗝️ Arkun palaset</span>
            <strong>{hideout.chestFragments} / {CHEST_SHARDS_PER_CHEST}</strong>
          </div>
          <div className="hideout-res-pill" title="Kätkön päivittäinen kolikkokatto (nollautuu keskiyöllä UTC)">
            <span>🪙 Päivän katto</span>
            <strong>{fmtCoins(hideout.dailyGoldCents)} / {fmtCoins(DAILY_HIDEOUT_COIN_CAP_CENTS)}</strong>
          </div>
        </div>
      </header>

      <div className="hideout-passive-bar">
        <div className="hideout-passive-info">
          <strong>⏳ Offline-kertymä ({fmtDuration(pending.elapsedMs)} / {offlineCapHours(hideout.buildings.campfire)} h):</strong>
          <span>
            +{pending.shards} sirpaletta · +{pending.dust} pölyä · +{fmtCoins(pending.goldCents)}
            {pending.capped && <em className="hideout-capped-badge"> TÄYNNÄ!</em>}
          </span>
        </div>
        <button
          type="button"
          className={`hideout-action-btn ${hasPending ? 'is-highlight' : ''}`}
          disabled={busy || !hasPending}
          onClick={() => void runHideoutAction({ kind: 'collect' })}
        >
          {busy ? 'Kerätään…' : hasPending ? '🎒 Kerää saalis' : 'Kerää saalis (0)'}
        </button>
      </div>

      {feedback && (
        <div className="hideout-feedback" role="status">
          {feedback}
        </div>
      )}

      <HideoutScene25D
        hideout={hideout}
        heroes={heroes}
        activeHeroId={state?.active}
        selectedBuilding={selectedBuilding}
        onSelectBuilding={handleSelectBuilding}
        onClaimWave={() => runHideoutAction({ kind: 'wave_claim' }, true)}
        waveBusy={waveBusy}
        now={now}
      />

      <nav className="hideout-subtabs" aria-label="Kätkön toiminnot">
        <button type="button" aria-pressed={subTab === 'buildings'} onClick={() => setSubTab('buildings')}>
          🏗️ Rakennukset
        </button>
        <button type="button" aria-pressed={subTab === 'patrol'} onClick={() => setSubTab('patrol')}>
          🧭 Partioretket {patrolReady ? '· VALMIS!' : patrol ? '· Käynnissä' : ''}
        </button>
        <button type="button" aria-pressed={subTab === 'forge'} onClick={() => setSubTab('forge')}>
          ⚒️ Paja & Arkku {hideout.chestFragments >= CHEST_SHARDS_PER_CHEST ? '· 🎁' : ''}
        </button>
      </nav>

      {subTab === 'buildings' && (
        <div className="hideout-buildings-grid">
          {HIDEOUT_BUILDING_IDS.map((id) => {
            const bid = id as BuildingId
            const def = HIDEOUT_BUILDINGS[bid]
            const level = hideout.buildings[bid] ?? 1
            const cost = upgradeCost(bid, level)
            const lockedByCampfire = bid !== 'campfire' && level + 1 > hideout.buildings.campfire
            const canAfford = Boolean(
              cost &&
              !lockedByCampfire &&
              hideout.shards >= cost.shards &&
              hideout.dust >= cost.dust &&
              goldCents >= cost.goldCents,
            )
            return (
              <article
                key={bid}
                className={`hideout-card ${selectedBuilding === bid ? 'is-selected' : ''}`}
                onClick={() => setSelectedBuilding(bid)}
              >
                <div className="hideout-card-head">
                  <h3>{def.icon} {def.name}</h3>
                  <span className="hideout-lvl-badge">Taso {level}/{MAX_HIDEOUT_LEVEL}</span>
                </div>
                <p className="hideout-card-desc">{def.summary}</p>
                <p className="hideout-card-effect">{def.effectByLevel(level)}</p>
                {cost ? (
                  <div className="hideout-upgrade-foot">
                    <div className="hideout-cost-row">
                      <span className={hideout.shards >= cost.shards ? 'ok' : 'low'}>💎 {cost.shards}</span>
                      <span className={hideout.dust >= cost.dust ? 'ok' : 'low'}>✨ {cost.dust}</span>
                      {cost.goldCents > 0 && (
                        <span className={goldCents >= cost.goldCents ? 'ok' : 'low'}>🪙 {fmtCoins(cost.goldCents)}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="hideout-action-btn"
                      disabled={busy || !canAfford}
                      onClick={(e) => {
                        e.stopPropagation()
                        void runHideoutAction({ kind: 'upgrade', buildingId: bid })
                      }}
                    >
                      {lockedByCampfire
                        ? `Vaatii Nuotio Lv.${level + 1}`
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

      {subTab === 'patrol' && (
        <div className="hideout-patrol-panel">
          {patrol ? (
            <div className="hideout-patrol-active">
              <h3>
                🧭 {PATROL_MISSIONS.find((m) => m.id === patrol.missionId)?.name ?? 'Partioretki'}
              </h3>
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
                  Valittu: {selectedHeroes.length}/{maxPatrolSlots} korttia (ei lukitse kortteja bossiraideilta!)
                </span>
                <button
                  type="button"
                  className="hideout-action-btn is-highlight"
                  disabled={busy || selectedHeroes.length === 0}
                  onClick={() => void runHideoutAction({ kind: 'start_patrol', missionId: selectedMission, heroIds: selectedHeroes })}
                >
                  🧭 Lähetä partioretkelle
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'forge' && (
        <div className="hideout-forge-grid">
          <article className="hideout-card">
            <div className="hideout-card-head">
              <h3>🎁 Aarrekomero · Kokoa Aarrearkku</h3>
              <span className="hideout-lvl-badge">Arkut: {personalChests}/{MAX_PERSONAL_CHESTS}</span>
            </div>
            <p className="hideout-card-desc">
              Yhdistä {CHEST_SHARDS_PER_CHEST} Arkun palasta oikeaksi avattavaksi aarrearkuksi (voit avata sen Varastossa tai chatissa <code>!open</code>).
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
                disabled={busy || hideout.chestFragments < CHEST_SHARDS_PER_CHEST || personalChests >= MAX_PERSONAL_CHESTS}
                onClick={() => void runHideoutAction({ kind: 'craft_chest' })}
              >
                {personalChests >= MAX_PERSONAL_CHESTS ? 'Arkkuvarasto täynnä (3/3)' : '🎁 Kokoa Aarrearkku'}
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
                disabled={busy || hideout.shards < DUST_REFINE_SHARD_COST}
                onClick={() => void runHideoutAction({ kind: 'refine_dust' })}
              >
                ✨ Jalosta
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
                        disabled={busy || !canCraft}
                        onClick={() => void runHideoutAction({ kind: 'craft_repair', targetId: row.hero.id })}
                      >
                        ⚒️ Korjaa -1 kuluma
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </article>
        </div>
      )}
    </section>
  )
}
