import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { assembleCard } from '../cards/card'
import { isBrowserLocalTable } from '../cards/practice'
import { maxUsesForTier } from '../cards/equipment.mjs'
import { MiniHeroCard } from '../viewer/HeroCard'
import DuelReplay from './DuelReplay'
import { RoomStage } from './RoomStage'
import type { DuelTableState } from './duel/DuelHall'
import { duelRequest, type DuelLobby, type DuelMatch, type OwnedHero, type Ranking } from './duels'
import './duels.css'

const rankings: Record<Ranking, string> = { wins: 'Voitot', collection: 'Suurin varasto', power: 'Vahvin kokoelma' }
const date = new Intl.DateTimeFormat('fi-FI', { dateStyle: 'short', timeStyle: 'short' })
const showError = (reason: unknown) => reason instanceof Error ? reason.message : 'Yhteys katkesi. Yritä uudelleen.'

export default function DuelRoom({ profile, name, heroes }: { profile: string; name?: string; heroes: OwnedHero[] | undefined }) {
  const [lobby, setLobby] = useState<DuelLobby>()
  const [selected, setSelected] = useState<string[]>([])
  const [opponent, setOpponent] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [standing, setStanding] = useState<Ranking>('wins')
  const [match, setMatch] = useState<{ data: DuelMatch; live: boolean }>()
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [history, setHistory] = useState<{ extra: DuelLobby['challenges']; next?: string | null }>()
  const [paging, setPaging] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const retry = useRef({ key: '', id: '' })
  const request = useRef(0)
  const playbackRequest = useRef(0)
  const prior = useRef<Map<string, string>>(new Map())
  const watching = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])
  const cards = useMemo(() => (heroes ?? []).map(row => ({
    id: row.hero.id,
    card: assembleCard(row.draft, row.condition),
    available: !row.condition.fallen && !(row.condition.repairingRounds ?? 0)
      && row.condition.spent < maxUsesForTier(row.hero.tier),
  })), [heroes])
  const selectedIds = cards.filter(c => selected.includes(c.id) && c.available).map(c => c.id)
  const myTeam = selected.filter(id => selectedIds.includes(id))
  const [stageFailed, setStageFailed] = useState(false)
  const lineupKey = myTeam.join(',')
  // The chosen lineup lies in the challenger's slots; the opponent's slots wait empty.
  const table = useMemo<DuelTableState>(() => ({
    sides: [[0, 1, 2].map(i => {
      const row = cards.find(c => c.id === myTeam[i])
      return row ? { card: row.card, hp: row.card.condition.hp, maxHp: Math.max(1, row.card.condition.maximum) } : undefined
    }), [undefined, undefined, undefined]],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [cards, lineupKey])
  const openMatch = useCallback(async (id: string, live: boolean) => {
    const seq = ++playbackRequest.current
    try {
      const data = await duelRequest<DuelMatch>(new URLSearchParams({ duels: '1', profile, match: id }))
      if (mounted.current && seq === playbackRequest.current) {
        watching.current = true
        setMatch({ data, live })
        setError('')
      }
    } catch (reason) { if (mounted.current && seq === playbackRequest.current) setError(showError(reason)) }
  }, [profile])

  const refresh = useCallback(async () => {
    const seq = ++request.current
    try {
      const params = new URLSearchParams({ duels: '1', profile })
      if (name?.trim()) params.set('name', name.trim())
      if (query) params.set('search', query)
      const data = await duelRequest<DuelLobby>(params)
      if (!mounted.current || request.current !== seq) return
      if (!Array.isArray(data.challenges)) throw new Error('Yhteinen palvelin odottaa kaksintaistelupäivitystä.')
      const justAccepted = data.challenges.find(c => c.status === 'accepted' && prior.current.get(c.id) === 'pending')
      prior.current = new Map(data.challenges.map(c => [c.id, c.status]))
      setLobby(data)
      setError('')
      if (justAccepted && !watching.current && !lock.current) void openMatch(justAccepted.id, true)
    } catch (reason) { if (mounted.current && seq === request.current) setError(showError(reason)) }
  }, [profile, name, query, openMatch])
  useEffect(() => {
    mounted.current = true
    void refresh()
    const timer = window.setInterval(() => { if (!document.hidden && !lock.current) void refresh() }, 5000)
    return () => { mounted.current = false; request.current++; playbackRequest.current++; clearInterval(timer) }
  }, [refresh])

  async function submit(action: 'create' | 'accept' | 'cancel' | 'decline', id?: string) {
    if (lock.current) return
    lock.current = true
    setBusy(true); setError(''); setStatus('')
    const key = JSON.stringify([action, id, opponent, myTeam])
    if (retry.current.key !== key) retry.current = { key, id: crypto.randomUUID() }
    try {
      const result = await duelRequest<{ id: string }>(new URLSearchParams({ duels: '1' }), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, profile, id, opponent, heroes: myTeam, requestId: retry.current.id }),
      })
      if (!mounted.current) return
      retry.current.key = ''
      await refresh()
      if (action === 'accept') await openMatch(result.id, true)
      if (mounted.current) setStatus({ create: 'Haaste odottaa vastustajan hyväksyntää.', accept: 'Haaste hyväksytty.',
        cancel: 'Haaste peruttu.', decline: 'Haaste hylätty.' }[action])
    } catch (reason) { if (mounted.current) setError(showError(reason)) }
    finally { lock.current = false; if (mounted.current) setBusy(false) }
  }

  const currentIds = new Set(lobby?.challenges.map(c => c.id))
  const rows = [...(lobby?.challenges ?? []), ...(history?.extra ?? []).filter(c => !currentIds.has(c.id))]
  const challenges = rows.filter(c => c.status === 'pending')
  const matches = rows.filter(c => c.status === 'accepted')
  const nextCursor = history ? history.next : lobby?.nextCursor
  async function olderMatches() {
    if (!nextCursor || paging) return
    setPaging(true)
    try {
      const data = await duelRequest<DuelLobby>(new URLSearchParams({ duels: '1', profile, before: nextCursor }))
      if (mounted.current) setHistory(old => ({ extra: [...(old?.extra ?? []), ...data.challenges], next: data.nextCursor }))
    } catch (reason) { if (mounted.current) setError(showError(reason)) }
    finally { if (mounted.current) setPaging(false) }
  }
  return <section className="duel-room player-panel" aria-label="Kaksintaistelut">
    <header className="duel-heading"><h2>Kaksintaistelut</h2>{lobby && <span>{lobby.self.name}</span>}</header>
    {lobby && isBrowserLocalTable() && <p>Selainpaikallinen testipöytä. Eri laitteilla pelaaminen edellyttää yhteistä pelipalvelinta.</p>}
    {error && <p role="alert">{error} <button type="button" className="player-button" onClick={() => void refresh()}>Päivitä</button></p>}
    {status && <p role="status">{status}</p>}
    {!lobby && !error && <p role="status">Avataan kaksintaistelupöytää.</p>}
    {match && <DuelReplay key={match.data.id} match={match.data} live={match.live} onClose={() => {
      playbackRequest.current++; watching.current = false; setMatch(undefined)
    }} />}
    {lobby && !match && !stageFailed && <div className="duel-stage">
      <RoomStage room="duel" shot="table" duel={table} onFailure={() => setStageFailed(true)} />
      <span className="duel-stage-name" data-side="challenged">Haastettava · {lobby.opponents.find(p => p.handle === opponent)?.name ?? 'valitse vastustaja'}</span>
      <span className="duel-stage-name" data-side="challenger">Haastaja · {lobby.self.name}</span>
    </div>}
    {lobby && <div className="duel-lobby">
      <section className="duel-compose">
        <h3>Oma kokoonpano</h3>
        <p>Valitse 1–3 hahmokorttia. Aseet ja varusteet tulevat korttien mukana.</p>
        {cards.length ? <div className="duel-roster">{cards.map(({ id, card, available }) => {
          const index = myTeam.indexOf(id)
          return <div key={id}><MiniHeroCard card={card} active={index >= 0}
            disabled={!available || busy || (myTeam.length >= 3 && index < 0)} onSelect={() => {
              setSelected(index < 0 ? [...myTeam, id] : myTeam.filter(x => x !== id))
            }} />{index >= 0 && <span className="duel-seat">Paikka {index + 1}</span>}</div>
        })}</div> : <p>{heroes ? 'Varastossa ei ole hahmokortteja.' : 'Haetaan omia kortteja.'}</p>}
        <div className="duel-compose-actions">
          <label>Hae pelaajaa<input type="search" value={search} maxLength={40}
            onChange={event => { setSearch(event.target.value); setOpponent('') }} /></label>
          <label>Vastustaja<select value={opponent} onChange={event => setOpponent(event.target.value)}>
            <option value="">Valitse pelaaja</option>
            {lobby.opponents.map(player => <option value={player.handle} key={player.handle}>{player.name} · {player.handle.slice(0,6)}</option>)}
          </select></label>
          <button type="button" className="player-button" disabled={busy || !myTeam.length || !lobby.opponents.some(p => p.handle === opponent)} onClick={() => void submit('create')}>Lähetä haaste</button>
        </div>
        {!lobby.opponents.length && <p>{query ? 'Haulla ei löytynyt pelaajia.' : 'Yhteiseltä pöydältä ei vielä löytynyt muita pelaajia.'}</p>}
      </section>
      <section><h3>Odottavat haasteet</h3>
        {!challenges.length && <p>Ei odottavia haasteita.</p>}
        <ul className="duel-inbox">{challenges.map(c => <li key={c.id}>
          <b>{c.opponent.name}</b> · {c.direction === 'incoming' ? 'saapunut haaste' : 'lähetetty haaste'}
          <small>{c.count} {c.count === 1 ? 'kortti' : 'korttia'} · Vastaa viimeistään {date.format(c.expiresAt)}</small>
          {c.direction === 'incoming' ? <div className="duel-controls">
            <button type="button" className="player-button" disabled={busy || myTeam.length !== c.count} onClick={() => void submit('accept', c.id)}>Hyväksy haaste</button>
            <button type="button" className="player-button" disabled={busy} onClick={() => void submit('decline', c.id)}>Hylkää</button>
            {myTeam.length !== c.count && <small>Valitse {c.count} {c.count === 1 ? 'kortti' : 'korttia'} hyväksyäksesi.</small>}
          </div> : <button type="button" className="player-button" disabled={busy} onClick={() => void submit('cancel', c.id)}>Peru haaste</button>}
        </li>)}</ul>
      </section>
      <section><h3>Omat ottelut</h3>
        {!matches.length && <p>Hyväksytyt ottelut ja niiden uusinnat näkyvät tässä.</p>}
        <ul className="duel-inbox">{matches.map(c => {
          const live = c.startedAt !== undefined && lobby.serverNow < c.startedAt + (c.durationMs ?? 0)
          return <li key={c.id}><b>{c.opponent.name}</b> · {live ? 'Käynnissä' : c.winner === 'self' ? 'Voitto' : c.winner === 'opponent' ? 'Tappio' : 'Tasapeli'}
            <small>{date.format(c.startedAt ?? c.createdAt)}</small>
            <button type="button" className="player-button" onClick={() => void openMatch(c.id, live)}>{live ? 'Katso suorana' : 'Katso uusinta'}</button>
          </li>
        })}</ul>
        {nextCursor && <button className="player-button" type="button" disabled={paging} onClick={() => void olderMatches()}>Aiemmat ottelut</button>}
      </section>
      <section><h3>Tuloslistat</h3>
        {lobby.indexing && <p role="status">Aiempien pelaajien kokoelmapisteitä lasketaan.</p>}
        <nav className="game-subnav" aria-label="Tuloslistat">{(Object.keys(rankings) as Ranking[]).map(id =>
          <button key={id} type="button" aria-pressed={standing === id} onClick={() => setStanding(id)}>{rankings[id]}</button>)}</nav>
        {standing === 'power' && <p>Kolmen vahvimman varustetun hahmokortin yhteispisteet.</p>}
        {standing === 'collection' && <p>Kaikki omistetut hahmo-, ase- ja varustekortit.</p>}
        {lobby.leaderboards[standing].length ? <table className="duel-leaders"><thead><tr><th>Sija</th><th>Pelaaja</th><th>{standing === 'wins' ? 'Voittoja' : standing === 'collection' ? 'Kortteja' : 'Pisteitä'}</th></tr></thead>
          <tbody>{lobby.leaderboards[standing].map(row => <tr key={row.handle} data-own={lobby.self.handle === row.handle}><td>{row.rank}</td><th scope="row">{row.name}</th><td>{row.score.toLocaleString('fi-FI')}</td></tr>)}</tbody>
        </table> : <p>Listalla ei vielä ole tuloksia.</p>}
      </section>
    </div>}
  </section>
}
