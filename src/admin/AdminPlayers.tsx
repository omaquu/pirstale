import { useEffect, useState } from 'react'
import { assembleCard, type PracticeTable } from '../cards/card'
import { allConsumables } from '../cards/equipment.mjs'
import { activeHeroPacks } from '../cards/heroPacks.mjs'
import { workshopFetch } from '../cards/practice'
import { equipmentPack } from '../player/trading.mjs'
import { MiniHeroCard } from '../viewer/HeroCard'

export type AdminPlayerSummary = {
  id: string; player?: string; heroCount?: number; packs: number; characterPacks?: number; gold?: number
  updatedAt?: number | null; bannedAt?: number | null; deleted?: boolean
}
type Details = Pick<PracticeTable, 'active' | 'heroes' | 'gearStock' | 'heroPackInventory' | 'gold' | 'packs' | 'characterPacks'> & { lastSeenAt?: number | null }
type PlayerAction = 'grant_pack' | 'ban_player' | 'unban_player' | 'delete_player'
type Action = (label: string, query: string, payload: Record<string, unknown>) => Promise<boolean>
const number = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })
const date = new Intl.DateTimeFormat('fi-FI', { dateStyle: 'short', timeStyle: 'short' })
const itemNames = new Map(allConsumables.map(item => [item.id, item.label]))
const packNames = new Map(activeHeroPacks.map(pack => [pack.id, pack.name]))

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

  if (error) return <p role="status">{error}</p>
  if (!detail) return <p role="status">Ladataan pelaajan tietoja…</p>
  const cards = detail.heroes ?? []
  const active = cards.find(row => row.hero.id === (selectedHero ?? detail.active))
  const inspected = active && assembleCard({ ...active.draft, hero: active.hero }, active.condition, catalog)
  const gear = Object.entries(detail.gearStock ?? {}).filter(([, count]) => count > 0)
  const packs = Object.entries(detail.heroPackInventory ?? {}).filter(([, count]) => count > 0)

  return <div className="admin-player-details">
    <dl className="boss-stats-grid">
      <div><dt>Kultaa</dt><dd>{number.format(detail.gold ?? 0)}</dd></div>
      <div><dt>Varustepakkoja</dt><dd>{detail.packs ?? 0}</dd></div>
      <div><dt>Hahmopakkoja</dt><dd>{detail.characterPacks ?? 0}</dd></div>
      <div><dt>Viimeksi paikalla</dt><dd>{detail.lastSeenAt ? date.format(detail.lastSeenAt) : '–'}</dd></div>
    </dl>
    <h3>Hahmokortit ({cards.length})</h3>
    <div className="admin-player-cards">
      {cards.map(({ hero, draft, condition }) => <MiniHeroCard key={hero.id}
        card={assembleCard({ ...draft, hero }, condition, catalog)} active={hero.id === (selectedHero ?? detail.active)}
        disabled={false} onSelect={() => setSelectedHero(hero.id)} />)}
    </div>
    {inspected && <p className="player-counts">
      <strong>{inspected.name}</strong> · {inspected.condition.hp} HP · Hyökkäys {inspected.stats.attack} ·
      Kriittinen osuma {inspected.stats.critical} %
    </p>}
    <h3>Aseet ja varusteet ({gear.reduce((total, [, count]) => total + count, 0)})</h3>
    {gear.length ? <ul className="admin-player-inventory">{gear.map(([id, count]) =>
      <li key={id}>{itemNames.get(id) ?? id} <strong>×{count}</strong></li>)}</ul> : <p>Varasto on tyhjä.</p>}
    {packs.length > 0 && <>
      <h3>Avaamattomat nimetyt hahmopakat</h3>
      <ul className="admin-player-inventory">{packs.map(([id, count]) =>
        <li key={id}>{packNames.get(id) ?? id} <strong>×{count}</strong></li>)}</ul>
    </>}
  </div>
}

export function AdminPlayers({ profiles, playerModeration, busy, onAction, catalog }: {
  profiles: AdminPlayerSummary[]; playerModeration: boolean; busy: boolean; onAction: Action
  catalog?: NonNullable<PracticeTable['rules']>['catalog']
}) {
  const [open, setOpen] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const filter = search.trim().toLocaleLowerCase('fi')
  const shown = profiles.filter(p => !filter || (p.player ?? '').toLocaleLowerCase('fi').includes(filter) || p.id.includes(filter))

  function act(player: AdminPlayerSummary, action: PlayerAction, text: string, extra?: Record<string, unknown>) {
    return onAction(`${text} · ${player.player || 'Pelaaja'}`, '?admin=1', { action, targetProfile: player.id, ...extra })
  }

  return <section className="admin-section">
    <h2>Tallennetut pelaajat ({profiles.length})</h2>
    {profiles.length > 0 && <label className="admin-field admin-player-search">
      <span>Hae pelaajaa</span><input type="search" value={search} onChange={event => setSearch(event.currentTarget.value)} />
    </label>}
    {shown.length === 0 && <p className="admin-empty">{filter ? 'Hakua vastaavia pelaajia ei löytynyt.' : 'Ei tallennettuja pelaajia.'}</p>}
    <div className="players-list">{shown.map(player => {
      const name = player.player || 'Katsoja'
      const expanded = open === player.id
      return <article key={player.id} className="player-row">
        <div>
          <button type="button" className="admin-edit-btn" disabled={player.deleted} aria-expanded={expanded}
            onClick={() => setOpen(expanded ? null : player.id)}>{name}</button>
          {player.bannedAt && <span className="pill-subtle">Bännätty</span>}
          {player.deleted && <span className="pill-subtle">Profiili poistettu</span>}
          <code>{player.id}</code>
          {!player.deleted && <div className="player-counts">
            <span>Hahmoja {player.heroCount ?? '–'}</span><span>Kultaa {number.format(player.gold ?? 0)}</span>
          </div>}
        </div>
        <div className="player-actions">
          {!player.deleted && <>
            <button type="button" disabled={busy || Boolean(player.bannedAt)} onClick={() => void act(player, 'grant_pack', 'Varustepakka annettu', { equipPacks: 1 })}>+1 {equipmentPack.name}</button>
            <button type="button" disabled={busy || Boolean(player.bannedAt)} onClick={() => void act(player, 'grant_pack', 'Hahmopakka annettu', { heroPacks: 1 })}>+1 Hahmopakka</button>
          </>}
          {playerModeration && <>
            {player.bannedAt ? <button type="button" disabled={busy} onClick={() => void act(player, 'unban_player', 'Bänni poistettu')}>Poista bänni</button>
              : <button type="button" disabled={busy} onClick={() => void act(player, 'ban_player', 'Pelaaja bännätty')}>Bännää</button>}
            {!player.deleted && <button type="button" className="danger" disabled={busy} onClick={async () => {
              if (!window.confirm(`Poistetaanko pelaajan ${name} profiili, kortit, kulta ja myynti-ilmoitukset pysyvästi?`)) return
              if (await act(player, 'delete_player', 'Profiili poistettu')) setOpen(current => current === player.id ? null : current)
            }}>Poista profiili</button>}
          </>}
        </div>
        {expanded && !player.deleted && <PlayerDetails player={player} catalog={catalog} />}
      </article>
    })}</div>
  </section>
}
