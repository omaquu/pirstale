import { bossBalanceFor, bossRewardsFor, isOfficialRaidBoss, liveRaidBossId, officialRaidBosses, officialRaidBossId, raidBosses } from '../cards/raidBosses.mjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BossKind, PracticeTable } from '../cards/card'
import { setWorkshopAdminAccess, tableUrl, workshopFetch } from '../cards/practice'
import { equipmentPack } from '../player/trading.mjs'
import { AdminCatalog } from './AdminCatalog'
import { BossRotation } from './BossRotation'
import type { GameRules, SaveRules } from './rules'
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

type StoredProfile = {
  id: string
  player?: string
  packs: number
  characterPacks?: number
  heroes?: { hero?: { id: string; name: string; tier: number } }[]
}

type AdminPayload = {
  table: PracticeTable
  bosses: BossSummary[]
  profiles: StoredProfile[]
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
const previewBosses = [
  { name: raidBosses.mimic.name, query: 'boss=mimic' },
  { name: raidBosses.kalma.name, query: 'boss=kalma' },
  { name: 'Minotaurus', query: 'arena=minotaurus&view=raid' },
]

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
        setNotice(`Toiminto epäonnistui (${res.status})`)
      } else {
        setNotice(label)
        await refresh()
      }
    } catch {
      setNotice('Yhteysvirhe palvelimeen')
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
  const liveBossId = liveRaidBossId(data?.table?.bossId) as BossKind
  const activeBossId = officialRaidBossId(data?.table?.bossId)
  const round = data?.table?.round
  const profiles = data?.profiles ?? []
  const bossNameOf = (id?: BossKind) => id === 'jackpot' ? '🎰 Onnenpotti (yllätys)' : bosses.find((b) => b.id === id)?.name ?? id ?? '—'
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

      {needsAccess && (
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
          <BossRotation bosses={seasonBosses} saved={data?.rules?.bosses} revision={data?.rules?.revision} busy={busy} onSave={saveRules} />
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
              disabled={busy || round?.phase === 'REVEAL_AND_BATTLE'}
              onClick={() => runAction('🎰 Onnenpotti avattu — yllätysraidi odottaa pelaajia!', '?admin=1', { action: 'open_raid', bossId: 'jackpot' })}
            >
              🎰 Käynnistä Onnenpotti nyt
            </button>
            <a className="button-link" href={`${basePath}overlay/?preview=1&boss=jackpot`} target="_blank" rel="noopener noreferrer">
              🎰 Onnenpotti-testipöytä ↗
            </a>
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
                        Elementti: {ELEMENT_LABELS[boss.element] ?? boss.element} · DMG ×{bal.damageMultiplier}
                      </small>
                    </div>
                    <div className="boss-card-pills">
                      {isNext && <span className="pill-active">Seuraava bossi</span>}
                      {isSelected && !isNext && <span className="pill-subtle">Pöydällä</span>}
                      {awaitingServer && <span className="pill-subtle">Odottaa API-päivitystä</span>}
                    </div>
                  </div>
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
                  <div className="boss-card-actions">
                    <a className="button-link" href={`${basePath}overlay/?preview=1&boss=${boss.id}`} target="_blank" rel="noopener noreferrer">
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
                      disabled={busy || awaitingServer}
                      onClick={() => runAction(`${boss.name} — raidi avattu, odotetaan pelaajia (1–12 pel.)!`, '?admin=1', { action: 'open_raid', bossId: boss.id })}
                    >
                      ⚔ Käynnistä raidi
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
          <section aria-labelledby="admin-preview-bosses">
            <h2 id="admin-preview-bosses">Esikatselubossit</h2>
            <div className="boss-grid">
              {previewBosses.map(({ name, query }) => <article key={query} className="boss-card">
                <header className="boss-card-head"><h2>{name}</h2></header>
                <div className="boss-card-actions">
                  <a className="button-link" href={`${basePath}overlay/?preview=1&${query}`} target="_blank" rel="noopener noreferrer">
                    Testipöytä ↗
                  </a>
                </div>
              </article>)}
            </div>
          </section>
        </section>
      )}

      {tab === 'catalog' && <AdminCatalog saved={data?.rules?.catalog} revision={data?.rules?.revision} busy={busy} onSave={saveRules} />}

      {tab === 'players' && (
        <section className="admin-section">
          <h2>Tallennetut pelaajaprofiilit ({profiles.length})</h2>
          {profiles.length === 0 ? (
            <p className="admin-empty">Ei tallennettuja profiileja vielä. Avaa Korttipaja luodaksesi profiilin.</p>
          ) : (
            <div className="players-list">
              {profiles.map((p) => (
                <article key={p.id} className="player-row">
                  <div>
                    <strong>{p.player || 'Katsoja'}</strong>
                    <code>{p.id}</code>
                    <div className="player-counts">
                      <span>Hahmoja: {p.heroes?.length ?? 1}</span>
                      <span>Varustepakkoja: {p.packs}</span>
                      <span>Hahmopakkoja: {p.characterPacks ?? 0}</span>
                    </div>
                  </div>
                  <div className="player-actions">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(`+1 ${equipmentPack.name} annettu (${p.player || p.id.slice(0, 8)})`, '?admin=1', {
                          action: 'grant_pack',
                          targetProfile: p.id,
                          equipPacks: 1,
                        })
                      }
                    >
                      +1 {equipmentPack.name}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(`+1 Hahmopakka annettu (${p.player || p.id.slice(0, 8)})`, '?admin=1', {
                          action: 'grant_pack',
                          targetProfile: p.id,
                          heroPacks: 1,
                        })
                      }
                    >
                      +1 Hahmopakka
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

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
