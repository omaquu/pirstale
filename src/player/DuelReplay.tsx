import { useEffect, useMemo, useRef, useState } from 'react'
import { assembleCard } from '../cards/card'
import { MiniHeroCard } from '../viewer/HeroCard'
import { RoomStage } from './RoomStage'
import type { DuelCardMoment, DuelTableState } from './duel/DuelHall'
import type { DuelEvent, DuelMatch } from './duels'
import './rooms.css'

const duelShots: [string, string][] = [['table', 'Pöytä'], ['challenger', 'Haastaja'], ['challenged', 'Haastettava'], ['side', 'Sivulta']]

const clock = (ms: number) => `${Math.floor(ms / 60000)}.${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
const targetSide = (event: DuelEvent) => event.kind === 'heal' ? event.actorSide : 1 - event.actorSide
function describe(match: DuelMatch, event: DuelEvent) {
  const actor = match.sides[event.actorSide].cards[event.actorIndex].draft.hero?.name ?? 'Sankari'
  const target = match.sides[targetSide(event)].cards[event.targetIndex].draft.hero?.name ?? 'Sankari'
  if (event.kind === 'heal') return `${actor} paransi kohdetta ${target} (+${event.amount} HP).`
  if (event.kind === 'dodge') return `${target} väisti hahmon ${actor} iskun.`
  if (event.kind === 'miss') return `${actor} löi ohi.`
  return `${actor} → ${target} · ${event.critical ? 'kriittinen osuma · ' : ''}${event.amount} vahinkoa`
}

export default function DuelReplay({ match, live, onClose }: { match: DuelMatch; live: boolean; onClose: () => void }) {
  const received = useRef(performance.now())
  const livePosition = () => Math.min(match.durationMs, Math.max(0, match.serverNow - match.startedAt + performance.now() - received.current))
  const [position, setPosition] = useState(() => live ? livePosition() : 0)
  const [playing, setPlaying] = useState(true)
  const [shot, setShot] = useState('table')
  const [stageFailed, setStageFailed] = useState(false)
  const anchor = useRef({ at: performance.now(), position })
  const cards = useMemo(() => match.sides.map(side => side.cards.map(row => {
    const card = assembleCard(row.draft, row.condition)
    return {
      ...card,
      condition: { ...card.condition, hp: row.hp, maximum: row.hp },
      stats: row.stats ? { ...card.stats, guaranteedCritical: false, missChance: 0, ...row.stats } : card.stats,
      heroPerks: match.ruleVersion >= 2 && row.stats?.guaranteedCritical !== undefined ? card.heroPerks : undefined,
    }
  })), [match])

  function seek(value: number, play: boolean) {
    const next = Math.max(0, Math.min(match.durationMs, value))
    anchor.current = { at: performance.now(), position: next }
    setPosition(next)
    setPlaying(play && next < match.durationMs)
  }

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      const current = Math.min(match.durationMs, anchor.current.position + performance.now() - anchor.current.at)
      setPosition(current)
      if (current >= match.durationMs) setPlaying(false)
    }, 100)
    return () => clearInterval(timer)
  }, [match.durationMs, playing])

  const seen = match.events.filter(event => event.atMs <= position)
  const hp = match.sides.map(side => side.cards.map(row => row.hp))
  for (const event of seen) hp[targetSide(event)][event.targetIndex] = event.hp
  const last = seen.at(-1)
  const hit = last && position - last.atMs < 350 ? last : undefined
  const done = position >= match.durationMs
  const atLive = match.serverNow - match.startedAt < match.durationMs && !done
  const momentKey = hit ? `${hit.atMs}:${hit.actorSide}:${hit.actorIndex}:${hit.targetIndex}:${hit.kind}` : ''
  const hpKey = hp.map(side => side.join(',')).join('|')
  const table = useMemo<DuelTableState>(() => ({
    sides: cards.map((side, s) => [0, 1, 2].map(i => {
      const card = side[i]
      if (!card) return undefined
      let moment: DuelCardMoment | undefined
      if (hit && targetSide(hit) === s && hit.targetIndex === i && hit.kind !== 'miss') {
        moment = hit.kind === 'hit' ? hit.critical ? 'critical' : 'hit' : hit.kind
      } else if (hit && hit.actorSide === s && hit.actorIndex === i) moment = 'active'
      return { card, hp: hp[s][i], maxHp: Math.max(1, match.sides[s].cards[i].hp), moment }
    })) as DuelTableState['sides'],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [cards, match, momentKey, hpKey])
  return <section className="duel-replay" aria-label="Ottelun katselu">
    <header className="duel-heading"><h2>{match.sides[0].name} <span>vs.</span> {match.sides[1].name}</h2>
      <button type="button" className="player-button" onClick={onClose}>Sulje ottelu</button></header>
    {!stageFailed && <div className="duel-stage">
      <RoomStage room="duel" shot={shot} duel={table} onFailure={() => setStageFailed(true)} />
      <span className="duel-stage-name" data-side="challenged">Haastettava · {match.sides[1].name}</span>
      <span className="duel-stage-name" data-side="challenger">Haastaja · {match.sides[0].name}</span>
      <nav className="duel-stage-shots" aria-label="Kamerakulma">{duelShots.map(([id, label]) =>
        <button key={id} type="button" aria-pressed={shot === id} onClick={() => setShot(id)}>{label}</button>)}</nav>
    </div>}
    <div className="duel-table" hidden={!stageFailed}>{match.sides.map((side, s) => <div className="duel-team" key={s}>
      <h3>{side.name}</h3>
      <div className="duel-fighters">{cards[s].map((card, i) => <div key={i} data-fallen={hp[s][i] <= 0}
        data-active={hit?.actorSide === s && hit.actorIndex === i}
        data-hit={hit && targetSide(hit) === s && hit.targetIndex === i ? hit.kind : undefined}>
        <MiniHeroCard card={card} active={false} disabled />
        <progress value={hp[s][i]} max={Math.max(1, side.cards[i].hp)} aria-label={card.name + ' elämäpisteet'} />
        <small>{hp[s][i]} / {side.cards[i].hp} HP</small>
      </div>)}</div>
    </div>)}</div>
    <div className="duel-playback">
      <button type="button" className="player-button" onClick={() => seek(done ? 0 : position, !playing || done)}>
        {done ? 'Katso alusta' : playing ? 'Tauko' : 'Jatka'}
      </button>
      <input type="range" min={0} max={match.durationMs} step={100} value={Math.floor(position)}
        onChange={event => seek(Number(event.target.value), false)} aria-label="Ottelun aikajana" />
      <output>{clock(position)} / {clock(match.durationMs)}</output>
      {atLive && <button className="player-button" type="button" onClick={() => seek(livePosition(), true)}>Siirry suoraan</button>}
      {!done && <button className="player-button" type="button" onClick={() => seek(match.durationMs, false)}>Lopputulos</button>}
    </div>
    <p className="duel-verdict" role="status">{done
      ? match.winner === 'draw' ? 'Ottelu päättyi tasapeliin.' : `Voittaja · ${match.sides[match.winner].name}`
      : last ? describe(match, last) : 'Kortit ovat pöydässä.'}</p>
    {seen.length > 0 && <details><summary>Ottelutapahtumat ({seen.length})</summary><ol className="duel-events">{seen.map((event, i) =>
      <li key={i}><time>{clock(event.atMs)}</time> {describe(match, event)}</li>)}</ol></details>}
  </section>
}
