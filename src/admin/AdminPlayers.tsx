import { useEffect, useMemo, useState } from 'react'
import { assembleCard, type PracticeTable } from '../cards/card'
import { allConsumables, freshCondition, heroPowerScore, heroUpgradeLevel, maxGearSlotsForTier, type Draft } from '../cards/equipment.mjs'
import { heroAffinityOf, tiers } from '../cards/heroes.mjs'
import { activeHeroPacks } from '../cards/heroPacks.mjs'
import { workshopFetch } from '../cards/practice'
import { equipmentPack } from '../player/trading.mjs'
import { MiniHeroCard } from '../viewer/HeroCard'

type ActiveHeroSummary = {
  hero: NonNullable<PracticeTable['heroes']>[number]['hero']
  draft: Draft
  condition?: NonNullable<PracticeTable['heroes']>[number]['condition']
}

export type AdminPlayerSummary = {
  id: string
  player?: string
  heroCount?: number
  packs: number
  characterPacks?: number
  personalChests?: number
  gearTotal?: number
  gold?: number
  updatedAt?: number | null
  lastSeenAt?: number | null
  bannedAt?: number | null
  deleted?: boolean
  inRaid?: boolean
  activeHero?: ActiveHeroSummary | null
}

type Details = Pick<PracticeTable, 'active' | 'heroes' | 'gearStock' | 'heroPackInventory' | 'gold' | 'packs' | 'characterPacks'> & { lastSeenAt?: number | null }
type PlayerAction = 'grant_pack' | 'ban_player' | 'unban_player' | 'delete_player'
type Action = (label: string, query: string, payload: Record<string, unknown>) => Promise<boolean>
type PlayerFilter = 'all' | 'active24h' | 'inRaid' | 'banned'
type PlayerSort = 'activity' | 'gold' | 'heroes' | 'power' | 'name'

const number = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })
const date = new Intl.DateTimeFormat('fi-FI', { dateStyle: 'short', timeStyle: 'short' })
const itemNames = new Map(allConsumables.map(item => [item.id, item.label]))
const packNames = new Map(activeHeroPacks.map(pack => [pack.id, pack.name]))

function activityTs(player: AdminPlayerSummary): number {
  return Math.max(Number(player.lastSeenAt ?? 0), Number(player.updatedAt ?? 0))
}

function formatActivity(player: AdminPlayerSummary, nowMs: number): { label: string; tone: 'live' | 'recent' | 'idle' } {
  if (player.inRaid) return { label: 'Raidissa nyt', tone: 'live' }
  const ts = activityTs(player)
  if (!ts) return { label: 'Ei aktiivisuustietoa', tone: 'idle' }
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60000))
  if (diffMin < 5) return { label: 'Paikalla juuri nyt', tone: 'live' }
  if (diffMin < 60) return { label: `${diffMin} min sitten`, tone: 'live' }
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return { label: `${diffHours} t sitten`, tone: 'recent' }
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 14) return { label: `${diffDays} pv sitten`, tone: 'idle' }
  return { label: date.format(ts), tone: 'idle' }
}

function heroEquippedCount(draft?: Draft): number {
  if (!draft) return 0
  return (draft.weapon ? 1 : 0) + Object.values(draft.parts ?? {}).filter(Boolean).length
}

function PlayerDetails({ player, catalog }: { player: AdminPlayerSummary; catalog?: NonNullable<PracticeTable['rules']>['catalog'] }) {
  const [detail, setDetail] = useState<Details>()
  const [selectedHero, setSelectedHero] = useState<string>()
  const [error, setError] = useState('')
  useEffect(() => {
    const request = new AbortController()
    setError('')
    void workshopFetch(`?admin=1&targetProfile=${encodeURIComponent(player.id)}`, { signal: request.signal })
      .then(async response => {
        if (response.status === 401 || response.status === 403) throw new Error('auth')
        if (!response.ok) throw new Error('lookup')
        const data = await response.json() as Details
        if (!request.signal.aborted) setDetail(data)
      }).catch((err: unknown) => {
        if (request.signal.aborted) return
        setError(err instanceof Error && err.message === 'auth'
          ? 'Pelaajan korttien tarkastelu vaatii ylläpitoavaimen (PIRSTALE_ADMIN_TOKEN).'
          : 'Profiilin tietojen lataus epäonnistui. Varmista että HP705 on päivitetty.')
      })
    return () => request.abort()
  }, [player.id, player.updatedAt])

  if (error) return <p className="admin-empty" role="status">{error}</p>
  if (!detail) return <p className="admin-empty" role="status">Ladataan pelaajan tietoja…</p>
  const cards = detail.heroes ?? []
  const active = cards.find(row => row.hero.id === (selectedHero ?? detail.active))
  const inspected = active && assembleCard({ ...active.draft, hero: active.hero }, active.condition, catalog)
  const gear = Object.entries(detail.gearStock ?? {}).filter(([, count]) => count > 0)
  const packs = Object.entries(detail.heroPackInventory ?? {}).filter(([, count]) => count > 0)

  return (
    <div className="admin-player-details">
      <dl className="admin-kpi-mini-row">
        <div><dt>Kultaa</dt><dd>🪙 {number.format(detail.gold ?? 0)}</dd></div>
        <div><dt>Varustepakkoja</dt><dd>📦 {detail.packs ?? 0}</dd></div>
        <div><dt>Hahmopakkoja</dt><dd>🃏 {detail.characterPacks ?? 0}</dd></div>
        <div><dt>Viimeksi paikalla</dt><dd>{detail.lastSeenAt ? date.format(detail.lastSeenAt) : '–'}</dd></div>
      </dl>
      <h3>Hahmokortit ({cards.length})</h3>
      <div className="admin-player-cards">
        {cards.map(({ hero, draft, condition }) => (
          <MiniHeroCard
            key={hero.id}
            card={assembleCard({ ...draft, hero }, condition, catalog)}
            active={hero.id === (selectedHero ?? detail.active)}
            disabled={false}
            onSelect={() => setSelectedHero(hero.id)}
          />
        ))}
      </div>
      {inspected && (
        <p className="player-counts">
          <strong>{inspected.name}{inspected.upgradeLevel > 0 ? ` +${inspected.upgradeLevel}` : ''}</strong>
          <span>❤ {inspected.condition.hp}/{inspected.condition.maximum} HP</span>
          <span>⚔ Hyökk {inspected.stats.attack}</span>
          <span>🛡 Suoja {inspected.stats.shield}</span>
          <span>💥 Kritti {inspected.stats.critical}%</span>
          <span>⚡ Voima {heroPowerScore({ ...active.draft, hero: active.hero })}</span>
        </p>
      )}
      <h3>Aseet ja varusteet ({gear.reduce((total, [, count]) => total + count, 0)})</h3>
      {gear.length ? (
        <ul className="admin-player-inventory">
          {gear.map(([id, count]) => <li key={id}>{itemNames.get(id) ?? id} <strong>×{count}</strong></li>)}
        </ul>
      ) : (
        <p className="admin-empty">Varasto on tyhjä.</p>
      )}
      {packs.length > 0 && (
        <>
          <h3>Avaamattomat nimetyt hahmopakat</h3>
          <ul className="admin-player-inventory">
            {packs.map(([id, count]) => <li key={id}>{packNames.get(id) ?? id} <strong>×{count}</strong></li>)}
          </ul>
        </>
      )}
    </div>
  )
}

export function AdminPlayers({ profiles, playerModeration, busy, onAction, catalog }: {
  profiles: AdminPlayerSummary[]
  playerModeration: boolean
  busy: boolean
  onAction: Action
  catalog?: NonNullable<PracticeTable['rules']>['catalog']
}) {
  const [open, setOpen] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filterMode, setFilterMode] = useState<PlayerFilter>('all')
  const [sortBy, setSortBy] = useState<PlayerSort>('activity')
  const nowMs = Date.now()
  const dayAgo = nowMs - 24 * 3600 * 1000

  const stats = useMemo(() => {
    let active24h = 0
    let inRaid = 0
    let banned = 0
    for (const p of profiles) {
      if (p.bannedAt) banned++
      if (p.inRaid) inRaid++
      if (!p.deleted && (p.inRaid || activityTs(p) >= dayAgo)) active24h++
    }
    return { total: profiles.length, active24h, inRaid, banned }
  }, [profiles, dayAgo])

  const shown = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('fi')
    const list = profiles.filter((p) => {
      if (filterMode === 'active24h' && !p.inRaid && activityTs(p) < dayAgo) return false
      if (filterMode === 'inRaid' && !p.inRaid) return false
      if (filterMode === 'banned' && !p.bannedAt) return false
      if (q) {
        const heroName = p.activeHero?.hero?.name ?? ''
        const hay = `${p.player ?? ''} ${p.id} ${heroName}`.toLocaleLowerCase('fi')
        if (!hay.includes(q)) return false
      }
      return true
    })
    const powerOf = (p: AdminPlayerSummary) => p.activeHero?.draft ? heroPowerScore({ ...p.activeHero.draft, hero: p.activeHero.hero }) : 0
    list.sort((a, b) => {
      if (sortBy === 'gold') return (b.gold ?? 0) - (a.gold ?? 0) || activityTs(b) - activityTs(a)
      if (sortBy === 'heroes') return (b.heroCount ?? 0) - (a.heroCount ?? 0) || activityTs(b) - activityTs(a)
      if (sortBy === 'power') return powerOf(b) - powerOf(a) || activityTs(b) - activityTs(a)
      if (sortBy === 'name') return (a.player || 'Katsoja').localeCompare(b.player || 'Katsoja', 'fi')
      // Default: most active first (in-raid first, then newest activity timestamp!)
      return (b.inRaid ? 1 : 0) - (a.inRaid ? 1 : 0)
        || (a.deleted ? 1 : 0) - (b.deleted ? 1 : 0)
        || activityTs(b) - activityTs(a)
    })
    return list
  }, [profiles, search, filterMode, sortBy, dayAgo])

  function act(player: AdminPlayerSummary, action: PlayerAction, text: string, extra?: Record<string, unknown>) {
    return onAction(`${text} · ${player.player || 'Pelaaja'}`, '?admin=1', { action, targetProfile: player.id, ...extra })
  }

  return (
    <section className="admin-section">
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span>Pelaajia yhteensä</span>
          <strong>{stats.total}</strong>
        </div>
        <div className="admin-kpi-card is-green">
          <span>Aktiivisia (24h)</span>
          <strong>{stats.active24h}</strong>
        </div>
        <div className="admin-kpi-card is-gold">
          <span>Raidissa nyt</span>
          <strong>{stats.inRaid}</strong>
        </div>
        <div className="admin-kpi-card is-red">
          <span>Bännättyjä</span>
          <strong>{stats.banned}</strong>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-players-toolbar">
          <div className="admin-pill-group" role="group" aria-label="Pelaajasuodatin">
            <button type="button" className={filterMode === 'all' ? 'is-active' : ''} onClick={() => setFilterMode('all')}>
              Kaikki ({stats.total})
            </button>
            <button type="button" className={filterMode === 'active24h' ? 'is-active' : ''} onClick={() => setFilterMode('active24h')}>
              🟢 Aktiiviset 24h ({stats.active24h})
            </button>
            <button type="button" className={filterMode === 'inRaid' ? 'is-active' : ''} onClick={() => setFilterMode('inRaid')}>
              ⚔ Raidissa ({stats.inRaid})
            </button>
            <button type="button" className={filterMode === 'banned' ? 'is-active' : ''} onClick={() => setFilterMode('banned')}>
              🚫 Bännätyt ({stats.banned})
            </button>
          </div>
          <div className="admin-players-controls">
            <input
              type="search"
              className="admin-search-input"
              placeholder="🔍 Hae nimellä, pääkortilla tai ID:llä..."
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <select
              className="admin-select"
              aria-label="Järjestä pelaajat"
              value={sortBy}
              onChange={(e) => setSortBy(e.currentTarget.value as PlayerSort)}
            >
              <option value="activity">Aktiivisimmat ensin</option>
              <option value="gold">Kulta (eniten)</option>
              <option value="heroes">Hahmokortit (eniten)</option>
              <option value="power">Voimakkain pääkortti</option>
              <option value="name">Nimi (A–Ö)</option>
            </select>
          </div>
        </div>

        {shown.length === 0 && (
          <p className="admin-empty">{search.trim() || filterMode !== 'all' ? 'Suodatinta vastaavia pelaajia ei löytynyt.' : 'Ei tallennettuja pelaajia.'}</p>
        )}

        <div className="players-list">
          {shown.map((player) => {
            const name = player.player || 'Katsoja'
            const expanded = open === player.id
            const activity = formatActivity(player, nowMs)
            const heroSummary = player.activeHero
            const mainCard = heroSummary?.draft
              ? assembleCard({ ...heroSummary.draft, hero: heroSummary.hero }, heroSummary.condition ?? freshCondition, catalog)
              : null
            const mainPower = heroSummary?.draft ? heroPowerScore({ ...heroSummary.draft, hero: heroSummary.hero }) : 0
            const mainUp = heroSummary?.hero ? heroUpgradeLevel(heroSummary.hero) : 0
            const mainEq = heroEquippedCount(heroSummary?.draft)
            const mainTier = heroSummary?.hero ? (tiers[heroSummary.hero.tier] ?? tiers[0]) : null
            const totalPacks = (player.packs ?? 0) + (player.characterPacks ?? 0)

            return (
              <article key={player.id} className={`admin-player-card ${expanded ? 'is-expanded' : ''} ${player.inRaid ? 'is-in-raid' : ''}`}>
                <div className="admin-player-main">
                  {/* Player's Active Main HeroCard Thumbnail */}
                  <div
                    className="admin-player-card-thumb"
                    title={mainCard ? `Klikkaa tarkastellaksesi pelaajan ${name} kortteja` : 'Ei pääkorttia'}
                    onClick={() => { if (!player.deleted) setOpen(expanded ? null : player.id) }}
                  >
                    {mainCard ? (
                      <MiniHeroCard card={mainCard} active={Boolean(player.inRaid)} disabled={false} />
                    ) : (
                      <div className="admin-player-thumb-empty">🎴</div>
                    )}
                  </div>

                  {/* Player Identity, Activity, Main Card Stats & Resources */}
                  <div className="admin-player-meta">
                    <div className="admin-player-title-row">
                      <button
                        type="button"
                        className="admin-player-name-btn"
                        disabled={player.deleted}
                        aria-expanded={expanded}
                        onClick={() => setOpen(expanded ? null : player.id)}
                      >
                        {name}
                      </button>
                      <span className={`admin-activity-pill is-${activity.tone}`}>
                        {activity.label}
                      </span>
                      {player.bannedAt && <span className="pill-danger">🚫 Bännätty</span>}
                      {player.deleted && <span className="pill-subtle">Profiili poistettu</span>}
                    </div>

                    {mainCard && heroSummary && mainTier && (
                      <div className="admin-player-hero-line">
                        <span className="admin-rarity-dot" style={{ background: mainTier.color }} />
                        <strong>{mainCard.name}{mainUp > 0 ? ` +${mainUp}` : ''}</strong>
                        <span>{mainTier.label} · {heroAffinityOf(heroSummary.hero)}</span>
                        <span className="admin-power-chip">⚡ {mainPower}</span>
                        <span>⚔ {mainEq}/{maxGearSlotsForTier(heroSummary.hero) + 1} var.</span>
                      </div>
                    )}

                    {!player.deleted && (
                      <div className="admin-player-chips">
                        <span>🪙 <b>{number.format(player.gold ?? 0)}</b> kultaa</span>
                        <span>🎴 <b>{player.heroCount ?? 0}</b> hahmoa</span>
                        <span>📦 <b>{totalPacks}</b> pakkaa</span>
                        {typeof player.gearTotal === 'number' && <span>⚔ <b>{player.gearTotal}</b> varustetta</span>}
                        {(player.personalChests ?? 0) > 0 && <span>🎁 <b>{player.personalChests}/3</b> arkkua</span>}
                      </div>
                    )}
                    <code className="admin-player-id">{player.id}</code>
                  </div>

                  {/* Quick Actions */}
                  <div className="admin-player-actions">
                    {!player.deleted && (
                      <>
                        <button
                          type="button"
                          className="primary"
                          onClick={() => setOpen(expanded ? null : player.id)}
                        >
                          {expanded ? '▲ Sulje tiedot' : '👁 Kortit & tiedot'}
                        </button>
                        <button
                          type="button"
                          disabled={busy || Boolean(player.bannedAt)}
                          onClick={() => void act(player, 'grant_pack', 'Varustepakka annettu', { equipPacks: 1 })}
                        >
                          +1 {equipmentPack.name}
                        </button>
                        <button
                          type="button"
                          disabled={busy || Boolean(player.bannedAt)}
                          onClick={() => void act(player, 'grant_pack', 'Hahmopakka annettu', { heroPacks: 1 })}
                        >
                          +1 Hahmopakka
                        </button>
                      </>
                    )}
                    {playerModeration && (
                      <>
                        {player.bannedAt ? (
                          <button type="button" disabled={busy} onClick={() => void act(player, 'unban_player', 'Bänni poistettu')}>
                            Poista bänni
                          </button>
                        ) : (
                          <button type="button" disabled={busy} onClick={() => void act(player, 'ban_player', 'Pelaaja bännätty')}>
                            Bännää
                          </button>
                        )}
                        {!player.deleted && (
                          <button
                            type="button"
                            className="danger"
                            disabled={busy}
                            onClick={async () => {
                              if (!window.confirm(`Poistetaanko pelaajan ${name} profiili, kortit, kulta ja myynti-ilmoitukset pysyvästi?`)) return
                              if (await act(player, 'delete_player', 'Profiili poistettu')) setOpen(current => current === player.id ? null : current)
                            }}
                          >
                            Poista
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {expanded && !player.deleted && <PlayerDetails player={player} catalog={catalog} />}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
