import { isOfficialRaidBoss, officialRaidBosses, officialRaidBossId } from '../cards/raidBosses.mjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BossKind, PracticeTable } from '../cards/card'
import { workshopFetch } from '../cards/practice'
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

const FALLBACK_BOSSES = Object.values(officialRaidBosses) as BossSummary[]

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

export default function AdminPanel() {
  const [tab, setTab] = useState(getTab)
  const [data, setData] = useState<AdminPayload | null>(null)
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
      setNeedsAccess(res.status === 403)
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
    return () => clearInterval(id)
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
        if (res.status === 403) setNeedsAccess(true)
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

  const available = data?.bosses?.filter(boss => isOfficialRaidBoss(boss.id))
  const bosses = available?.length ? available : FALLBACK_BOSSES
  const activeBossId = officialRaidBossId(data?.table?.bossId)
  const round = data?.table?.round
  const profiles = data?.profiles ?? []

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-brand">
          <h1>Pirstale · Admin-paneeli</h1>
          <span>
            Aktiivinen bossi: <b>{bosses.find((b) => b.id === activeBossId)?.name ?? activeBossId}</b> · Tila:{' '}
            <b>{round?.phase ?? 'IDLE'}</b> ({round?.slots?.length ?? 0}/12 korttia)
          </span>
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
          if (typeof token === 'string') sessionStorage.setItem('pirstale.admin.access', token)
          void refresh()
        }}>
          <label>Ylläpitoavain <input type="password" name="access" required /></label>
          <button type="submit">Avaa ylläpito</button>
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
          <BossRotation bosses={bosses} saved={data?.rules?.bosses} revision={data?.rules?.revision} busy={busy} onSave={saveRules} />
          <div className="admin-quick-bar">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => runAction('5 kortin raid käynnistetty!', '?demoRaid=1', { bossId: activeBossId, count: 5 })}
            >
              ⚔ Käynnistä 5 kortin raid
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => runAction('10 kortin raid käynnistetty!', '?demoRaid=1', { bossId: activeBossId, count: 10 })}
            >
              ⚔ Käynnistä 10 kortin raid
            </button>
            <button
              type="button"
              disabled={busy || round?.phase !== 'PLAY_CARD'}
              onClick={() => runAction('PLAY_CARD-kierros aloitettu!', '?start=1', {})}
            >
              ▶ Aloita odottava kierros ({round?.slots?.length ?? 0})
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction('Aarrearkku-luutti testattu!', '?admin=1', { action: 'trigger_chest', bossId: activeBossId, count: 5 })
              }
            >
              🎁 Testaa Aarrearkku (5)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction('10 pelaajan Aarrearkku testattu!', '?admin=1', { action: 'trigger_chest', bossId: activeBossId, count: 10 })
              }
            >
              🎁 Testaa Aarrearkku (10)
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
              const isSelected = boss.id === activeBossId
              return (
                <article key={boss.id} className={`boss-card${isSelected ? ' active' : ''}`}>
                  <div className="boss-card-head">
                    <div>
                      <h2>{boss.name}</h2>
                      <small>
                        Elementti: {ELEMENT_LABELS[boss.element] ?? boss.element} · Vaikeus ×{boss.difficulty.toFixed(2)}
                      </small>
                    </div>
                    {isSelected && <span className="pill-active">Aktiivinen</span>}
                  </div>
                  <div className="boss-stats-grid">
                    <div>
                      <span>5 pelaajan HP</span>
                      <b>{boss.baseline5Hp} HP</b>
                    </div>
                    <div>
                      <span>10 pelaajan HP (2×)</span>
                      <b>{boss.baseline5Hp * 2} HP</b>
                    </div>
                    <div>
                      <span>Varuste-drop ×</span>
                      <b>{boss.equipDropMult.toFixed(2)}×</b>
                    </div>
                    <div>
                      <span>Hahmo-drop × / Rarity</span>
                      <b>
                        {boss.heroDropMult.toFixed(2)}× · +{boss.rarityBonus}%
                      </b>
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
                    {bosses.length > 1 && <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction(`Bossi vaihdettu: ${boss.name}`, '?boss=1', { bossId: boss.id })}
                    >
                      Valitse bossi
                    </button>}
                    <button
                      type="button"
                      className="primary"
                      disabled={busy}
                      onClick={() => runAction(`${boss.name} (10 kortin raid) käynnistetty!`, '?demoRaid=1', { bossId: boss.id, count: 10 })}
                    >
                      10p Raid
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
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
