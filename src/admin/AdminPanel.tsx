import { useCallback, useEffect, useState } from 'react'
import type { BossKind, PracticeTable } from '../cards/card'
import { collection, weapons } from '../cards/equipment.mjs'
import { heroAffinityOf, heroBonuses, heroUltimateOf, tiers } from '../cards/heroes.mjs'
import { workshopFetch } from '../cards/practice'
import { DevRenderPanel } from '../overlay/DevRenderPanel'
import { equipmentPack } from '../player/trading.mjs'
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
}

const HERO_NAMES = ['Nyx', 'Lilith', 'Vesper', 'Lyra', 'Selene', 'Iris', 'Astra', 'Mira', 'Kira']

const ELEMENT_LABELS: Record<string, string> = {
  fire: '🔥 Tuli',
  ice: '❄ Jää',
  water: '💧 Vesi',
  lightning: '⚡ Salama',
  shadow: '🌑 Varjo',
  gold: '✨ Pyhä',
}

const FALLBACK_BOSSES: BossSummary[] = [
  { id: 'iki-turso', name: 'Iki-Turso', element: 'water', baseline5Hp: 700, resistances: ['water', 'ice'],
    weaknesses: ['lightning'], equipDropMult: 1.45, heroDropMult: 1.43, rarityBonus: 24, difficulty: 1.26 },
  { id: 'warden', name: 'Luuvartija', element: 'ice', baseline5Hp: 520, resistances: ['ice'], weaknesses: ['fire', 'gold'], equipDropMult: 1.0, heroDropMult: 1.0, rarityBonus: 0, difficulty: 1.0 },
  { id: 'spider', name: 'Varjolukki', element: 'shadow', baseline5Hp: 560, resistances: ['shadow'], weaknesses: ['fire', 'gold'], equipDropMult: 1.15, heroDropMult: 1.12, rarityBonus: 8, difficulty: 1.08 },
  { id: 'ember', name: 'Tuhkakuningas', element: 'fire', baseline5Hp: 620, resistances: ['fire'], weaknesses: ['water', 'ice'], equipDropMult: 1.28, heroDropMult: 1.25, rarityBonus: 14, difficulty: 1.16 },
  { id: 'angler', name: 'Syvyysahven', element: 'water', baseline5Hp: 660, resistances: ['water'], weaknesses: ['lightning'], equipDropMult: 1.38, heroDropMult: 1.35, rarityBonus: 20, difficulty: 1.22 },
  { id: 'wasp', name: 'Ampiaiskuningatar', element: 'lightning', baseline5Hp: 710, resistances: ['lightning', 'shadow'], weaknesses: ['fire', 'ice'], equipDropMult: 1.52, heroDropMult: 1.48, rarityBonus: 28, difficulty: 1.3 },
]

const basePath = import.meta.env.BASE_URL

export default function AdminPanel() {
  const [tab, setTab] = useState<'bosses' | 'catalog' | 'players' | 'dev'>('bosses')
  const [data, setData] = useState<AdminPayload | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [needsAccess, setNeedsAccess] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const res = await workshopFetch('?admin=1')
      setNeedsAccess(res.status === 403)
      if (!res.ok) return
      const json = (await res.json()) as AdminPayload
      setData(json)
    } catch {
      // keep previous snapshot
    }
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

  const bosses = data?.bosses?.length ? data.bosses : FALLBACK_BOSSES
  const activeBossId = data?.table?.bossId ?? 'warden'
  const round = data?.table?.round
  const profiles = data?.profiles ?? []

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-brand">
          <h1>Pirstale · Admin-paneeli</h1>
          <span>
            Aktiivinen bossi: <b>{bosses.find((b) => b.id === activeBossId)?.name ?? activeBossId}</b> · Tila:{' '}
            <b>{round?.phase ?? 'IDLE'}</b> ({round?.slots?.length ?? 0}/10 korttia)
          </span>
        </div>
        <nav className="admin-links">
          <a href={`${basePath}?preview=1`}>Pelipöytä</a>
          <a href={`${basePath}viewer`}>Korttipaja</a>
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
        <button type="button" className={tab === 'bosses' ? 'active' : ''} onClick={() => setTab('bosses')}>
          Bossit &amp; Raid-ohjaus
        </button>
        <button type="button" className={tab === 'catalog' ? 'active' : ''} onClick={() => setTab('catalog')}>
          Hahmot &amp; Kortit ({HERO_NAMES.length} + {weapons.length + collection.length})
        </button>
        <button type="button" className={tab === 'players' ? 'active' : ''} onClick={() => setTab('players')}>
          Pelaajat ({profiles.length})
        </button>
        <button type="button" className={tab === 'dev' ? 'active' : ''} onClick={() => setTab('dev')}>
          Dev-grafiikkasäädöt
        </button>
      </nav>

      {notice && (
        <div className="admin-notice" role="status">
          {notice}
        </div>
      )}

      {tab === 'bosses' && (
        <section className="admin-section">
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
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction(`Bossi vaihdettu: ${boss.name}`, '?boss=1', { bossId: boss.id })}
                    >
                      Valitse bossi
                    </button>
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

      {tab === 'catalog' && (
        <section className="admin-section">
          <h2>Hahmot ({HERO_NAMES.length})</h2>
          <div className="catalog-grid">
            {HERO_NAMES.map((name) => {
              const sampleHero = { id: name.toLowerCase(), name, tier: 4, prefix: 0, suffix: 0, skill: 'nova', affinity: '', lore: '' }
              const affinity = heroAffinityOf(sampleHero)
              const ult = heroUltimateOf(name)
              const legBonus = heroBonuses(sampleHero)
              return (
                <article key={name} className="catalog-card">
                  <div className="catalog-card-head">
                    <strong>{name}</strong>
                    <span className="role-pill">{affinity}</span>
                  </div>
                  <p className="catalog-sub">
                    Ultimate: <b>{ult.name}</b> ({ult.kind})
                  </p>
                  <div className="stat-chips">
                    <span>⚔ +{legBonus.attack}</span>
                    <span>❤ +{legBonus.vitality}</span>
                    <span>🛡 +{legBonus.shield}</span>
                    {(legBonus.doubleAttack ?? 0) > 0 && <span className="hi">⚡ Tuplaisku +{legBonus.doubleAttack}%</span>}
                    {(legBonus.lootLuck ?? 0) > 0 && <span className="luck">🍀 Luutti +{legBonus.lootLuck}%</span>}
                    {(legBonus.rarityFind ?? 0) > 0 && <span className="luck">✨ Rarity +{legBonus.rarityFind}%</span>}
                    {(ult.shieldGrant ?? 0) > 0 && <span className="shield">🛡 Kilpi +{ult.shieldGrant}</span>}
                  </div>
                </article>
              )
            })}
          </div>

          <h2>Aseet ({weapons.length})</h2>
          <div className="catalog-grid">
            {weapons.map((w: any) => (
              <article key={w.id} className={`catalog-card tier-${w.rarity}`}>
                <div className="catalog-card-head">
                  <strong>{w.label}</strong>
                  <span className="role-pill">
                    {w.role} · {ELEMENT_LABELS[w.element] ?? w.element}
                  </span>
                </div>
                <div className="stat-chips">
                  <span>⚔ +{w.attack}</span>
                  <span>❤ +{w.vitality}</span>
                  <span>🛡 +{w.shield}</span>
                  <span>🎯 +{w.critical}%</span>
                  {w.heal > 0 && <span>💚 +{w.heal}</span>}
                  {(w.doubleAttack ?? 0) > 0 && <span className="hi">⚡ Tuplaisku +{w.doubleAttack}%</span>}
                  {(w.lootLuck ?? 0) > 0 && <span className="luck">🍀 Luutti +{w.lootLuck}%</span>}
                  {(w.rarityFind ?? 0) > 0 && <span className="luck">✨ Rarity +{w.rarityFind}%</span>}
                  {(w.shieldGrant ?? 0) > 0 && <span className="shield">🛡 Alkukilpi +{w.shieldGrant}</span>}
                </div>
              </article>
            ))}
          </div>

          <h2>Varustekortit ({collection.length})</h2>
          <div className="catalog-grid">
            {collection.map((item: any) => (
              <article key={item.id} className={`catalog-card tier-${item.rarity}`}>
                <div className="catalog-card-head">
                  <strong>{item.label}</strong>
                  <span className="role-pill">{item.rarity}</span>
                </div>
                <div className="stat-chips">
                  {item.attack > 0 && <span>⚔ +{item.attack}</span>}
                  {item.vitality > 0 && <span>❤ +{item.vitality}</span>}
                  {item.shield > 0 && <span>🛡 +{item.shield}</span>}
                  {item.critical > 0 && <span>🎯 +{item.critical}%</span>}
                  {item.heal > 0 && <span>💚 +{item.heal}</span>}
                  {(item.doubleAttack ?? 0) > 0 && <span className="hi">⚡ Tuplaisku +{item.doubleAttack}%</span>}
                  {(item.lootLuck ?? 0) > 0 && <span className="luck">🍀 Luutti +{item.lootLuck}%</span>}
                  {(item.rarityFind ?? 0) > 0 && <span className="luck">✨ Rarity +{item.rarityFind}%</span>}
                  {(item.shieldGrant ?? 0) > 0 && <span className="shield">🛡 Alkukilpi +{item.shieldGrant}</span>}
                </div>
              </article>
            ))}
          </div>

          <h2>Harvinaisuustasot</h2>
          <div className="tier-legend">
            {tiers.map((t) => (
              <span key={t.id} style={{ borderColor: t.color, color: t.color }}>
                {t.label} ({t.weight}%)
              </span>
            ))}
          </div>
        </section>
      )}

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
          <p className="admin-dev-hint">
            Kaikki säädöt tallentuvat selaimeen ja päivittyvät reaaliajassa avoinna olevalle pelipöydälle.
          </p>
          <DevRenderPanel embedded />
        </section>
      )}
    </main>
  )
}
