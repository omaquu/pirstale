import { bossBalanceFor, bossRewardsFor, isOfficialRaidBoss, liveRaidBossId, officialRaidBosses, officialRaidBossId, validateBossRules } from '../cards/raidBosses.mjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BossKind, PracticeTable } from '../cards/card'
import { setWorkshopAdminAccess, tableUrl, workshopFetch } from '../cards/practice'
import { AdminCatalog } from './AdminCatalog'
import { AdminPlayers, type AdminPlayerSummary } from './AdminPlayers'
import { BossRotation, hydrateBossRules } from './BossRotation'
import { JackpotFields, jackpotSettingsFor } from './JackpotFields'
import type { BossRules, GameRules, JackpotSettings, SaveRules } from './rules'
import { useRuleDraft } from './useRuleDraft'
import './admin.css'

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

type AdminPayload = {
  table: PracticeTable
  bosses: BossSummary[]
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
  ['bosses', 'Bossit ja raidit'],
  ['catalog', 'Kortit ja korttipakat'],
  ['players', 'Pelaajat'],
  ['dev', 'Dev-demopöytä'],
] as const
type Tab = typeof tabs[number][0]
const getTab = (): Tab => tabs.find(([key]) => location.hash === '#' + key)?.[0] ?? 'bosses'

function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

export default function AdminPanel() {
  const [tab, setTab] = useState(getTab)
  const [data, setData] = useState<AdminPayload | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [needsAccess, setNeedsAccess] = useState(false)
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
      if (!res.ok) return
      const json = (await res.json()) as AdminPayload
      if (request === version.current) setData(json)
    } catch {
      // keep previous snapshot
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
    if (saving.current) return false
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
  let bossError = ''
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
      ? `Seuraava bossi: ${bossNameOf(upcomingBossId)} · Ilmestyy ${formatCountdown(nextBossInfo.arrivesAt - nowMs)}`
      : null

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-brand">
          <h1>Pirstale · Admin-paneeli</h1>
          <span>
            Aktiivinen: <b>{bossNameOf(liveBossId)}</b> · Tila: <b>{round?.phase ?? 'IDLE'}</b> ({round?.slots?.length ?? 0}/12 korttia) ·{' '}
            <b>{activeSeasonName}</b>
          </span>
          {timerLabel && (
            <span className="admin-boss-timer" role="timer">
              ⏱ {timerLabel}
            </span>
          )}
        </div>
        <nav className="admin-links">
          <a href="#dev">Dev-demopöytä</a>
          <a href={`${basePath}korttipaja/`}>Korttipaja</a>
          <a href={`${basePath}overlay?obs=1`}>OBS-näkymä ↗</a>
          <button type="button" onClick={refresh} disabled={busy}>
            Päivitä
          </button>
        </nav>
      </header>

      {(needsAccess || (tab === 'players' && Boolean(data) && !data?.playerModeration)) && (
        <form className="admin-topbar" onSubmit={(event) => {
          event.preventDefault()
          const token = new FormData(event.currentTarget).get('access')
          if (typeof token !== 'string' || !token.trim()) return
          setWorkshopAdminAccess(token)
          event.currentTarget.reset()
          void refresh()
        }}>
          <label>Ylläpitoavain <input type="password" name="access" autoComplete="current-password" required /></label>
          <button type="submit">Avaa ylläpito</button>
          <small>{new URL(tableUrl, location.origin).host} · <code>PIRSTALE_ADMIN_TOKEN</code></small>
        </form>
      )}
      <nav className="admin-tabs" aria-label="Admin-osiot">
        {tabs.map(([key, label]) => (
          <a key={key} href={`#${key}`} aria-current={tab === key ? 'page' : undefined}>
            {label}{key === 'players' ? ` (${profiles.length})` : ''}
          </a>
        ))}
      </nav>

      {notice && (
        <div className="admin-notice" role="status">
          {notice}
        </div>
      )}
      {data && !data.rules && (tab === 'bosses' || tab === 'catalog') && (
        <p className="admin-notice" role="status">Bossikierron ja korttien asetusten tallennus edellyttää pelipalvelimen API-päivitystä.</p>
      )}

      {tab === 'bosses' && (
        <section className="admin-section">
          <BossRotation bosses={seasonBosses} saved={data?.rules?.bosses} config={bossConfig} edit={bossEdit} error={bossError} busy={busy} onSave={saveBossDraft} />
          <div className="admin-quick-bar">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => runAction(`${bossNameOf(upcomingBossId)} — raidi avattu, odotetaan pelaajia (1–12 pel.)!`, '?admin=1', { action: 'open_raid', bossId: upcomingBossId })}
            >
              ⚔ Käynnistä raidi (avaa liittyminen · {bossNameOf(upcomingBossId)})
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

          <div className="boss-grid">
            {bosses.map((boss) => {
              const awaitingServer = serverBosses !== undefined && !serverBosses.has(boss.id)
              const isNext = boss.id === upcomingBossId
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
                      {isSelected && !isNext && <span className="pill-subtle">Pöydällä</span>}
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
                    <summary>Onnenpotin asetukset · {bossConfig.seasons?.find(season => season.id === bossConfig.activeSeason)?.name ?? activeSeasonName}</summary>
                    <form onSubmit={event => {
                      event.preventDefault()
                      void saveBossDraft()
                    }}>
                      <fieldset disabled={busy || awaitingServer || !data?.rules?.bosses || bossEdit.stale}>
                        <JackpotFields settings={jackpotSettings} onChange={changeJackpot} />
                        <button type="submit" className="admin-edit-btn" disabled={!bossEdit.draft || Boolean(bossError)}>
                          Tallenna Onnenpotin säädöt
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
          </div>
        </section>
      )}

      {tab === 'catalog' && <AdminCatalog saved={data?.rules?.catalog} revision={data?.rules?.revision} busy={busy} onSave={saveRules} />}

      {tab === 'players' && <AdminPlayers profiles={profiles} playerModeration={Boolean(data?.playerModeration)}
        busy={busy} onAction={runAction} catalog={data?.table?.rules?.catalog} />}

      {tab === 'dev' && (
        <section className="admin-section admin-dev-wrap">
          <div className="admin-dev-head">
            <h2>Dev-demopöytä</h2>
            <a href={devDemoUrl} target="_blank" rel="noopener noreferrer">Avaa omassa välilehdessä ↗</a>
          </div>
          <iframe title="Dev-demopöytä" className="admin-demo-frame" src={devDemoUrl} allow="autoplay; fullscreen" />
        </section>
      )}
    </main>
  )
}
