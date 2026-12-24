import { packRelease } from '../cards/packRelease.mjs'
import { bossBalanceFor, bossRewardsFor, isOfficialRaidBoss, liveRaidBossId, officialRaidBosses, officialRaidBossId, validateBossRules } from '../cards/raidBosses.mjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BossKind, BossOutcomeStat, PracticeTable } from '../cards/card'
import { setWorkshopAdminAccess, tableUrl, workshopFetch } from '../cards/practice'
import { AdminCatalog } from './AdminCatalog'
import { AdminCraftingControls } from './AdminCraftingControls'
import { AdminOverlayControls, LootboxScheduleCard } from './AdminOverlayControls'
import { AdminCasinoSlotControls } from './AdminCasinoSlotControls'
import { AdminPlayers, type AdminPlayerSummary } from './AdminPlayers'
import { AdminServerUpdate } from './AdminServerUpdate'
import { BossRotation, hydrateBossRules } from './BossRotation'
import { JackpotFields, jackpotSettingsFor } from './JackpotFields'
import type { BossRules, GameRules, JackpotSettings, SaveRules } from './rules'
import { useRuleDraft } from './useRuleDraft'
import './admin.css'
import { AdminStudio, studioTab, type StudioTab } from './AdminStudio'

type BossSummary = {
  id: BossKind
  name: string
  element: string
  baseline5Hp: number
  resistances: string[]
  weaknesses: string[]
  equipDropMult: number
  heroDropMult: number
  rarityBonus: number
  goldReward?: number
  difficulty: number
}

export type AdminPayload = {
  table: PracticeTable
  bosses: BossSummary[]
  bossStats?: Record<string, BossOutcomeStat>
  profiles: AdminPlayerSummary[]
  playerModeration?: boolean
  rules?: GameRules
}

const ELEMENT_LABELS: Record<string, string> = {
  fire: '🔥 Tuli',
  ice: '❄ Jää',
  water: '💧 Vesi',
  lightning: '⚡ Salama',
  shadow: '🌑 Varjo',
  gold: '✨ Pyhä',
  poison: 'Myrkky',
}

const releasedBosses = Object.values(officialRaidBosses) as BossSummary[]
const basePath = import.meta.env.BASE_URL
const devDemoUrl = `${basePath}overlay/?preview=1&boss=iki-turso&dev=1`
const tabs = [
  { key: 'bosses', icon: '⚔', label: 'Raidit & Bossit', group: 'Peli' },
  { key: 'crafting', icon: '⚒', label: 'Craftaus & Päivitys', group: 'Peli' },
  { key: 'casino', icon: '🎰', label: 'Kasino & Luuttiboksi', group: 'Peli' },
  { key: 'catalog', icon: '🃏', label: 'Kortit & Pakat', group: 'Peli' },
  { key: 'players', icon: '👥', label: 'Pelaajat', group: 'Peli' },
  { key: 'overlay', icon: '📺', label: 'OBS & Overlay', group: 'Lähetys & Järjestelmä' },
  { key: 'dev', icon: '📊', label: 'Tilastot & Dev', group: 'Lähetys & Järjestelmä' },
  { key: 'server', icon: '🖥', label: 'Palvelin (HP705)', group: 'Lähetys & Järjestelmä' },
] as const
const studio = new URLSearchParams(location.search).get('studio') === '1'
type PanelTab = StudioTab | 'server' | 'overlay' | 'crafting' | 'casino'
const getTab = (): PanelTab => studio ? studioTab() : tabs.find((t) => location.hash === '#' + t.key)?.key ?? 'bosses'

function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

export default function AdminPanel() {
  if (studio && (!['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) || new URL(tableUrl, location.href).origin !== location.origin)) {
    return <main className="admin-shell"><p role="alert">Raidikeskus on paikallinen kokeilu. <a href={`${basePath}admin/#bosses`}>Avaa tuotannon seasonit ja raidit</a></p></main>
  }
  return <Panel />
}

function Panel() {
  const [tab, setTab] = useState(getTab)
  const [data, setData] = useState<AdminPayload | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [pending, setBusy] = useState(false)
  const [updated, setUpdated] = useState(0)
  const [failed, setFailed] = useState(false)
  const [notice, setNotice] = useState('')
  const [needsAccess, setNeedsAccess] = useState(false)
  const stale = studio && !needsAccess && (failed || Boolean(updated && nowMs - updated > 12000))
  const busy = pending || (studio && (needsAccess || !data || stale))
  const version = useRef(0)
  const saving = useRef(false)
  const bossEdit = useRuleDraft<BossRules>(data?.rules?.revision)

  const refresh = useCallback(async () => {
    if (saving.current) return
    const request = ++version.current
    try {
      const res = await workshopFetch('?admin=1')
      if (request !== version.current) return
      setNeedsAccess(res.status === 401 || res.status === 403)
      if (!res.ok) {
        if (studio) setFailed(true)
        return
      }
      const json = (await res.json()) as AdminPayload
      if (request !== version.current) return
      setData(json)
      if (studio) {
        setFailed(false)
        setUpdated(Date.now())
      }
    } catch {
      if (studio && request === version.current) setFailed(true)
    }
  }, [])

  useEffect(() => {
    const selectTab = () => setTab(getTab())
    window.addEventListener('hashchange', selectTab)
    return () => window.removeEventListener('hashchange', selectTab)
  }, [])

  useEffect(() => {
    refresh()
    const id = window.setInterval(refresh, 4000)
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => {
      window.clearInterval(id)
      window.clearInterval(tick)
    }
  }, [refresh])

  async function runAction(label: string, query: string, payload: Record<string, unknown>) {
    if (studio) {
      if (busy) return false
      if (payload.action === 'reset_round' && !window.confirm('Nollataanko pelipöytä? Nykyinen kierros ja sen jakamattomat palkinnot menetetään.')) return false
      if (payload.action === 'open_raid') {
        const warning = round?.phase === 'IDLE' ? '' : ' Nykyinen kierros keskeytyy.'
        if (!window.confirm(`Avataanko liittyminen nyt? Bossi: ${bossNameOf(payload.bossId as BossKind)}.${warning}`)) return false
      }
      if (payload.action === 'ban_player' && !window.confirm(`Estetäänkö pelaajan ${profiles.find(p => p.id === payload.targetProfile)?.player || payload.targetProfile} osallistuminen?`)) return false
    }
    setBusy(true)
    setNotice('')
    try {
      const res = await workshopFetch(query, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) setNeedsAccess(true)
        const error = await res.json().catch(() => null)
        setNotice(error?.error ?? `Toiminto epäonnistui (${res.status})`)
        return false
      } else {
        setNotice(label)
        await refresh()
        return true
      }
    } catch {
      setNotice('Yhteysvirhe palvelimeen')
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveRules: SaveRules = async (patch, expectedRevision) => {
    if (saving.current || (studio && busy)) return false
    saving.current = true
    version.current++
    setBusy(true)
    setNotice('')
    try {
      const res = await workshopFetch('?admin_rules=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...patch, expectedRevision }),
      })
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) setNeedsAccess(true)
        const message = res.status === 409
          ? 'Asetuksia muutettiin toisessa ikkunassa. Tarkista uusimmat arvot ennen tallennusta.'
          : `Tallennus epäonnistui (${res.status}).`
        setNotice(message)
        return false
      }
      const json = await res.json() as { rules: GameRules }
      if (!json.rules) throw new Error('Missing rules')
      setData(value => value && { ...value, rules: json.rules })
      setNotice('Asetukset tallennettu.')
      return true
    } catch {
      setNotice('Tallennus ei onnistunut. Tarkista yhteys ja yritä uudelleen.')
      return false
    } finally {
      saving.current = false
      setBusy(false)
      void refresh()
    }
  }

  const serverBosses = data?.bosses && new Map(data.bosses.map(boss => [boss.id, boss]))
  const bosses = releasedBosses.map(boss => serverBosses?.get(boss.id) ?? boss)
  const seasonBosses = serverBosses ? bosses.filter(boss => serverBosses.has(boss.id)) : bosses
  const bossConfig = hydrateBossRules(bossEdit.draft ?? data?.rules?.bosses, seasonBosses)
  const jackpotSettings = jackpotSettingsFor(bossConfig)
  const outdated = !!data?.rules && data.rules.packRelease !== packRelease
  let bossError = outdated ? 'Palvelin ei vielä tue Usvavalaa. Päivitä HP705 ennen tallennusta.' : ''
  if (bossEdit.draft) {
    try { validateBossRules(bossConfig) }
    catch (error) { bossError = error instanceof Error ? error.message : 'Tarkista seasonin asetukset.' }
  }
  function changeJackpot(settings: JackpotSettings) {
    bossEdit.change({ ...bossConfig, ...settings, seasons: bossConfig.seasons?.map(season =>
      season.id === bossConfig.activeSeason ? { ...season, ...settings } : season) })
  }
  async function saveBossDraft() {
    if (!data?.rules?.bosses || !bossEdit.draft || bossEdit.stale || bossError) return false
    const saved = await saveRules({ bosses: bossConfig }, bossEdit.expectedRevision)
    if (saved) bossEdit.discard()
    return saved
  }
  const liveBossId = liveRaidBossId(data?.table?.bossId) as BossKind
  const activeBossId = officialRaidBossId(data?.table?.bossId)
  const round = data?.table?.round
  const profiles = data?.profiles ?? []
  const bossNameOf = (id?: BossKind) => bosses.find((b) => b.id === id)?.name ?? id ?? '—'
  const nextBossInfo = data?.table?.nextBoss
  const upcomingBossId = nextBossInfo?.bossId && isOfficialRaidBoss(nextBossInfo.bossId) ? nextBossInfo.bossId : activeBossId
  const activeSeasonName =
    data?.rules?.bosses?.seasons?.find(s => s.id === data.rules?.bosses?.activeSeason)?.name ?? 'Season 1'

  const timerLabel = round?.phase === 'PLAY_CARD' && round.phaseEndsAt > 0
    ? `Liittyminen auki · Taistelu alkaa ${formatCountdown(round.phaseEndsAt - nowMs)}`
    : nextBossInfo
      ? nextBossInfo.pending && nextBossInfo.arrivesAt <= nowMs
        ? `Seuraava bossi: ${bossNameOf(upcomingBossId)} · Saapuu pian`
        : `Seuraava bossi: ${bossNameOf(upcomingBossId)} · Ilmestyy ${formatCountdown(nextBossInfo.arrivesAt - nowMs)}`
      : null
  const bossStats = data?.bossStats ?? data?.table?.bossStats ?? {}

  const phaseTone = round?.phase === 'PLAY_CARD' ? 'is-join' : round?.phase === 'REVEAL_AND_BATTLE' ? 'is-battle' : 'is-idle'
  const currentTabMeta = tabs.find((t) => t.key === tab)

  const mainContent = (
    <>
      {studio && tab === 'players' && data && !needsAccess && !data.playerModeration && (
        <p className="st-access">Moderointi ei ole käytössä. Profiilin tarkastelu, pelikiellot ja poistot vaativat palvelimen tuen ja ylläpito-oikeudet.</p>
      )}
      {(needsAccess || (tab === 'players' && Boolean(data) && !data?.playerModeration)) && (
        <form className="admin-auth-bar" onSubmit={(event) => {
          event.preventDefault()
          const token = new FormData(event.currentTarget).get('access')
          if (typeof token !== 'string' || !token.trim()) return
          setWorkshopAdminAccess(token)
          event.currentTarget.reset()
          void refresh()
        }}>
          <label>🔑 Ylläpitoavain <input type="password" name="access" autoComplete="current-password" required placeholder="Syötä PIRSTALE_ADMIN_TOKEN" /></label>
          <button type="submit" className="primary">Avaa ylläpito</button>
          <small>{new URL(tableUrl, location.origin).host} · <code>PIRSTALE_ADMIN_TOKEN</code></small>
        </form>
      )}

      {notice && (
        <div className="admin-notice" role="status">
          {notice}
        </div>
      )}
      {data && !data.rules && (tab === 'bosses' || tab === 'catalog' || tab === 'season' || tab === 'crafting' || tab === 'casino') && (
        <p className="admin-notice" role="status">Sääntöjen tallennus edellyttää pelipalvelimen API-päivitystä.</p>
      )}

      {(!studio || (data && !needsAccess)) && <>
      {(tab === 'season' || tab === 'bosses') && (
        <section className="admin-section">
          {outdated && <p className="admin-notice" role="status">{bossError}</p>}

          {!studio && (
            <div className="admin-card admin-live-raid-card">
              <div className="admin-card-header">
                <div>
                  <h2>⚔ Live-raidin pikahallinta</h2>
                  <p className="admin-card-sub">
                    Pöydällä: <b>{bossNameOf(liveBossId)}</b> · Tila: <b>{round?.phase ?? 'IDLE'}</b> ({round?.slots?.length ?? 0}/12 pelaajaa) · Seuraava: <b>{bossNameOf(upcomingBossId)}</b>
                  </p>
                </div>
                <div className="admin-quick-bar">
                  <button
                    type="button"
                    className="primary"
                    disabled={busy}
                    onClick={() => runAction(`${bossNameOf(upcomingBossId)} — raidi avattu, odotetaan pelaajia (1–12 pel.)!`, '?admin=1', { action: 'open_raid', bossId: upcomingBossId })}
                  >
                    ⚔ Käynnistä raidi ({bossNameOf(upcomingBossId)})
                  </button>
                  <button
                    type="button"
                    className="primary"
                    disabled={busy || round?.phase !== 'PLAY_CARD' || !(round?.slots?.length > 0)}
                    onClick={() => runAction('Taistelu aloitettu!', '?admin=1', { action: 'start_battle' })}
                  >
                    ▶ Aloita taistelu nyt ({round?.slots?.length ?? 0}/12)
                  </button>
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => runAction('Pelipöytä nollattu.', '?admin=1', { action: 'reset_round', bossId: activeBossId })}
                  >
                    ↺ Nollaa pelipöytä
                  </button>
                </div>
              </div>
            </div>
          )}

          {(!studio || tab === 'season') && <BossRotation bosses={seasonBosses} saved={outdated ? undefined : data?.rules?.bosses} config={bossConfig} edit={bossEdit} error={bossError} busy={busy} onSave={saveBossDraft} />}

          {tab === 'bosses' && <div className="boss-grid">
            {bosses.map((boss) => {
              const awaitingServer = serverBosses !== undefined && !serverBosses.has(boss.id)
              const isNext = boss.id === (studio ? nextBossInfo?.bossId : upcomingBossId)
              const isJackpot = boss.id === 'jackpot'
              const isSelected = boss.id === activeBossId
              const bal = bossBalanceFor(data?.rules?.bosses, boss.id)
              const rew = bossRewardsFor(data?.rules?.bosses, boss.id)
              const hp5 = Math.round(rew.baseHp * bal.hpMultiplier)
              const hp12 = Math.round(rew.baseHp * (12 / 5) * 1.35 * bal.hpMultiplier)
              const extra12Pct = Math.round(rew.extraAttackMax * 100)
              return (
                <article key={boss.id} className={`boss-card${isNext ? ' active' : ''}`}>
                  <div className="boss-card-head">
                    <div>
                      <h2>{boss.name}</h2>
                      <small>
                        {isJackpot ? 'Palkintoraidi' : `Elementti: ${ELEMENT_LABELS[boss.element] ?? boss.element} · DMG ×${bal.damageMultiplier}`}
                      </small>
                    </div>
                    <div className="boss-card-pills">
                      {isNext && <span className="pill-active">Seuraava bossi</span>}
                      {isSelected && (studio || !isNext) && <span className="pill-subtle">Pöydällä</span>}
                      {awaitingServer && <span className="pill-subtle">Odottaa API-päivitystä</span>}
                    </div>
                  </div>
                  {!isJackpot && <>
                  <div className="boss-stats-grid">
                    <div>
                      <span>5 pel. / 12 pel. HP</span>
                      <b>{hp5} / {hp12} HP</b>
                    </div>
                    <div>
                      <span>Lisähyökkäys (1→12p)</span>
                      <b>0% → {extra12Pct}%</b>
                    </div>
                    <div>
                      <span>Varuste / Hahmo-drop</span>
                      <b>{rew.equipDropMult.toFixed(2)}× / {rew.heroDropMult.toFixed(2)}×</b>
                    </div>
                    <div>
                      <span>Kolikot / Rarity</span>
                      <b>{rew.goldReward} 🪙 · +{rew.rarityBonus}%</b>
                    </div>
                    {(() => {
                      const st = bossStats[boss.id]
                      const total = (st?.bossWins ?? 0) + (st?.partyWins ?? 0)
                      const bossPct = total > 0 ? Math.round(((st?.bossWins ?? 0) / total) * 100) : null
                      return (
                        <div>
                          <span>Bossi / Pelaajat (voitto-%)</span>
                          <b>{total > 0 ? `${st.bossWins} / ${st.partyWins} (${bossPct}% bossi)` : 'Ei vielä raideja'}</b>
                        </div>
                      )
                    })()}
                  </div>
                  <div className="boss-el-row">
                    <div>
                      <span className="el-label">Kestää (-40%):</span>
                      {boss.resistances.map((r) => (
                        <span key={r} className="el-chip res">
                          {ELEMENT_LABELS[r] ?? r}
                        </span>
                      ))}
                    </div>
                    <div>
                      <span className="el-label">Heikko (+30%):</span>
                      {boss.weaknesses.map((w) => (
                        <span key={w} className="el-chip weak">
                          {ELEMENT_LABELS[w] ?? w}
                        </span>
                      ))}
                    </div>
                  </div>
                  </>}
                  {isJackpot && <details className="jackpot-card-settings">
                    <summary>Onnenpotti-bossiraidin asetukset · {bossConfig.seasons?.find(season => season.id === bossConfig.activeSeason)?.name ?? activeSeasonName}</summary>
                    <form onSubmit={event => {
                      event.preventDefault()
                      void saveBossDraft()
                    }}>
                      <fieldset disabled={busy || awaitingServer || !data?.rules?.bosses || bossEdit.stale}>
                        <JackpotFields settings={jackpotSettings} onChange={changeJackpot} />
                        <button type="submit" className="admin-edit-btn" disabled={!bossEdit.draft || Boolean(bossError)}>
                          Tallenna bossiraidin säädöt
                        </button>
                      </fieldset>
                      {bossEdit.stale && <button type="button" className="admin-edit-btn" onClick={bossEdit.discard}>Lataa tallennetut arvot</button>}
                      {bossEdit.draft && bossError && <p role="status">{bossError}</p>}
                    </form>
                  </details>}
                  <div className="boss-card-actions">
                    <a className="button-link" href={`${basePath}overlay/?preview=1&${boss.id === 'minotaur' ? 'arena=minotaurus&view=raid' : `boss=${boss.id}`}`} target="_blank" rel="noopener noreferrer">
                      Testipöytä ↗
                    </a>
                    <button
                      type="button"
                      disabled={busy || awaitingServer}
                      onClick={() => runAction(`Seuraavaksi bossiksi valittu: ${boss.name}`, '?boss=1', { bossId: boss.id, queueNext: true })}
                    >
                      Valitse seuraavaksi
                    </button>
                    <button
                      type="button"
                      className="primary"
                      disabled={busy || awaitingServer || Boolean(isJackpot && bossEdit.draft && (bossEdit.stale || bossError))}
                      onClick={async () => {
                        if (isJackpot && bossEdit.draft && !await saveBossDraft()) return
                        await runAction(`${boss.name} — raidi avattu, odotetaan pelaajia (1–12 pel.)!`, '?admin=1', { action: 'open_raid', bossId: boss.id })
                      }}
                    >
                      {isJackpot && bossEdit.draft ? 'Tallenna ja käynnistä raidi' : '⚔ Käynnistä raidi'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>}
        </section>
      )}

      {tab === 'crafting' && (
        <AdminCraftingControls
          saved={data?.rules?.crafting}
          revision={data?.rules?.revision}
          busy={busy}
          onSave={saveRules}
        />
      )}

      {tab === 'casino' && (
        <section className="admin-section">
          <AdminCasinoSlotControls
            saved={data?.rules?.casino}
            lastRaidWinAt={data?.table?.lastRaidWinAt}
            revision={data?.rules?.revision}
            busy={busy}
            onSave={saveRules}
          />
          <LootboxScheduleCard
            saved={data?.rules?.overlay}
            revision={data?.rules?.revision}
            busy={busy}
            onSave={saveRules}
          />
        </section>
      )}

      {tab === 'catalog' && <AdminCatalog saved={data?.rules?.catalog} revision={data?.rules?.revision} busy={busy} onSave={saveRules} />}

      {tab === 'players' && <AdminPlayers profiles={profiles} playerModeration={Boolean(data?.playerModeration)}
        busy={busy} onAction={runAction} catalog={data?.table?.rules?.catalog} />}

      {tab === 'overlay' && <AdminOverlayControls saved={data?.rules?.overlay} revision={data?.rules?.revision} busy={busy} onSave={saveRules} />}

      {tab === 'server' && <AdminServerUpdate onUpdated={refresh} />}

      {tab === 'dev' && (
        <section className="admin-section admin-dev-wrap">
          <div className="boss-card" style={{ padding: '14px 16px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
              <div>
                <h2 style={{ margin: 0 }}>📊 Bossien voitto- ja tappiotilasto</h2>
                <small style={{ color: '#cbb6e4' }}>
                  Tallentuu automaattisesti jokaisesta päättyneestä raidista reward- ja vaikeustasotasapainotusta varten.
                </small>
              </div>
              <button
                type="button"
                disabled={busy || Object.keys(bossStats).length === 0}
                onClick={() => {
                  if (window.confirm('Nollataanko kaikkien bossien voitto- ja tappiotilastot?')) {
                    void runAction('Bossitilastot nollattu.', '?admin=1', { action: 'reset_boss_stats' })
                  }
                }}
              >
                ↺ Nollaa kaikki tilastot
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #513b6e', textAlign: 'left', color: '#e6d3ff' }}>
                    <th style={{ padding: '6px 8px' }}>Bossi</th>
                    <th style={{ padding: '6px 8px' }}>Raidit</th>
                    <th style={{ padding: '6px 8px' }}>Bossi voitti</th>
                    <th style={{ padding: '6px 8px' }}>Pelaajat voitti</th>
                    <th style={{ padding: '6px 8px' }}>Bossin voitto-%</th>
                    <th style={{ padding: '6px 8px' }}>Ø Pelaajia</th>
                    <th style={{ padding: '6px 8px' }}>Rewardit (🪙 · varuste · hahmo)</th>
                    <th style={{ padding: '6px 8px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {bosses.filter(b => b.id !== 'jackpot').map(boss => {
                    const st = bossStats[boss.id]
                    const bossWins = st?.bossWins ?? 0
                    const partyWins = st?.partyWins ?? 0
                    const total = bossWins + partyWins
                    const bossPct = total > 0 ? Math.round((bossWins / total) * 100) : null
                    const avgPlayers = total > 0 ? ((st?.totalPlayers ?? 0) / total).toFixed(1) : '–'
                    const rew = bossRewardsFor(data?.rules?.bosses, boss.id)
                    return (
                      <tr key={boss.id} style={{ borderBottom: '1px solid #35254b' }}>
                        <td style={{ padding: '6px 8px', fontWeight: 600 }}>{boss.name}</td>
                        <td style={{ padding: '6px 8px' }}>{total}</td>
                        <td style={{ padding: '6px 8px', color: '#ff9ea8' }}>{bossWins}</td>
                        <td style={{ padding: '6px 8px', color: '#9ef2b8' }}>{partyWins}</td>
                        <td style={{ padding: '6px 8px', fontWeight: 700, color: bossPct === null ? '#9987b3' : bossPct >= 60 ? '#ff9ea8' : bossPct <= 30 ? '#9ef2b8' : '#ffe3a3' }}>
                          {bossPct !== null ? `${bossPct} %` : '–'}
                        </td>
                        <td style={{ padding: '6px 8px' }}>{avgPlayers}</td>
                        <td style={{ padding: '6px 8px', color: '#d8c5ee' }}>
                          {rew.goldReward} 🪙 · {rew.equipDropMult.toFixed(2)}× · {rew.heroDropMult.toFixed(2)}× (+{rew.rarityBonus}%)
                        </td>
                        <td style={{ padding: '6px 8px', textAlign: 'right' }}>
                          {total > 0 && (
                            <button
                              type="button"
                              disabled={busy}
                              style={{ padding: '3px 8px', fontSize: 11.5 }}
                              onClick={() => void runAction(`Tilasto nollattu: ${boss.name}`, '?admin=1', { action: 'reset_boss_stats', bossId: boss.id })}
                            >
                              Nollaa
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="admin-dev-head">
            <h2>Dev-demopöytä</h2>
            <a href={devDemoUrl} target="_blank" rel="noopener noreferrer">Avaa omassa välilehdessä ↗</a>
          </div>
          <iframe title="Dev-demopöytä" className="admin-demo-frame" src={devDemoUrl} allow="autoplay; fullscreen" />
        </section>
      )}
      </>}
    </>
  )
  if (studio) {
    return (
      <AdminStudio
        tab={tab === 'server' || tab === 'overlay' || tab === 'crafting' || tab === 'casino' ? 'raid' : tab}
        data={data}
        busy={pending}
        denied={needsAccess}
        stale={stale}
        updated={updated}
        now={nowMs}
        refresh={refresh}
        act={runAction}
        countdown={formatCountdown}
      >
        {mainContent}
      </AdminStudio>
    )
  }

  return (
    <div className="admin-shell">
      <div className="admin-dashboard">
        {/* LEFT NAVIGATION SIDEBAR */}
        <aside className="admin-sidebar" aria-label="Admin-navigaatio">
          <div className="admin-sidebar-brand">
            <span className="admin-logo-mark" aria-hidden="true">✦</span>
            <div>
              <h1>PIRSTALE</h1>
              <small>Ylläpitopaneeli · {activeSeasonName}</small>
            </div>
          </div>

          <div className="admin-sidebar-status">
            <span className={`admin-status-dot ${phaseTone}`} />
            <div>
              <strong>{bossNameOf(liveBossId)}</strong>
              <small>{round?.phase ?? 'IDLE'} · {round?.slots?.length ?? 0}/12 pelaajaa</small>
            </div>
          </div>
          {timerLabel && (
            <div className="admin-sidebar-timer" role="timer">
              ⏱ {timerLabel}
            </div>
          )}

          {(['Peli', 'Lähetys & Järjestelmä'] as const).map((groupName) => (
            <div key={groupName} className="admin-nav-group">
              <span className="admin-nav-group-label">{groupName}</span>
              <nav className="admin-sidebar-nav">
                {tabs.filter((t) => t.group === groupName).map((item) => (
                  <a
                    key={item.key}
                    href={`#${item.key}`}
                    className={`admin-nav-item ${tab === item.key ? 'is-active' : ''}`}
                    aria-current={tab === item.key ? 'page' : undefined}
                  >
                    <span className="admin-nav-ico" aria-hidden="true">{item.icon}</span>
                    <span className="admin-nav-label">{item.label}</span>
                    {item.key === 'players' && <span className="admin-nav-count">{profiles.length}</span>}
                  </a>
                ))}
              </nav>
            </div>
          ))}

          <div className="admin-sidebar-links">
            <a href={`${basePath}play/#workshop`}>⚔ Pelaajanäkymä ↗</a>
            <a href={`${basePath}overlay?obs=1`}>📺 OBS-overlay ↗</a>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main className="admin-main">
          <header className="admin-main-header">
            <div>
              <span className="admin-breadcrumb">{currentTabMeta?.group ?? 'Hallinta'}</span>
              <h2>{currentTabMeta ? `${currentTabMeta.icon} ${currentTabMeta.label}` : 'Pirstale Admin'}</h2>
            </div>
            <div className="admin-links">
              <button type="button" onClick={refresh} disabled={busy}>
                ↻ Päivitä tiedot
              </button>
            </div>
          </header>
          {mainContent}
        </main>
      </div>
    </div>
  )
}
