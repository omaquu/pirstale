import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { BossKind, PracticeTable } from '../cards/card'
import { isBrowserLocalTable } from '../cards/practice'
import type { AdminPayload } from './AdminPanel'
import './studio.css'

const base = import.meta.env.BASE_URL
const overlay = `${base}overlay/`
const obs = `${overlay}?obs=1`
const links = [
  ['Usvavala · hahmopakka', '?preview=1&mode=usvavala'],
  ['Bossikortit · kuvagalleria', '?preview=1&mode=boss-cards'],
  ['Kela · HUD ja pelaajaefektit', '?preview=1&boss=kela&hud=1&playerFx=1'],
  ['Luolasto · esikatselu', '?preview=1&mode=dungeon'],
  ['Luolasto · OBS-lähde', '?obs=1&mode=dungeon'],
] as const

const icons = {
  raid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  bosses: 'M3 6l5 5 4-8 4 8 5-5-2 11H5z M6 21h12',
  season: 'M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6 M21 14a9 9 0 0 1-16 4l-2-3m0 6v-6h6',
  catalog: 'M9 5l11 2-2.5 15-11-2z M5 16L2 4l11-2 M13.5 10l2 3-3 3-2-3z',
  players: 'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4a4 4 0 0 1 0 7m1 4q4 1 4 6',
  dev: 'M9 3h6 M10 3v7L3 20q0 1 2 1h14q2 0 2-1l-7-10V3 M7 15h10',
  external: 'M6 18 18 6 M7 6h11v11',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  play: 'M6 4v16l13-8z',
  obs: 'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2z M8 21h8m-4-3v3 M10 8v6l5-3z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  copy: 'M9 9h12v12H9z M5 15H3V3h12v2',
  back: 'M4 12h16M10 6l-6 6 6 6',
  shield: 'M12 2l8 3v6q0 6-8 11-8-5-8-11V5z M9 12l2 2 4-5',
  seat: 'M17 20v-1a5 5 0 0 0-10 0v1 M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
}
function Icon({ name }: { name: keyof typeof icons }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true"><path d={icons[name]} /></svg>
}

const sections = {
  raid: 'Raidikeskus', bosses: 'Bossit', season: 'Kausi ja kierto',
  players: 'Pelaajat', catalog: 'Kortit ja pakat', dev: 'Testipöytä',
}
export type StudioTab = keyof typeof sections
export function studioTab(): StudioTab {
  const key = location.hash.slice(1)
  return Object.hasOwn(sections, key) ? key as StudioTab : 'raid'
}
const phaseLabel = { IDLE: 'Odotustila', PLAY_CARD: 'Liittyminen auki', REVEAL_AND_BATTLE: 'Raidi käynnissä', REWARD: 'Palkintojen jako' }
const weather = { clear: 'Selkeää', rain: 'Sade', sandstorm: 'Hiekkamyrsky', sunlight: 'Auringonpaiste' }
const clock = new Intl.DateTimeFormat('fi-FI', { hour: '2-digit', minute: '2-digit' })
const syncTime = new Intl.DateTimeFormat('fi-FI', { timeStyle: 'medium' })

type StudioProps = {
  tab: StudioTab
  data: AdminPayload | null
  busy: boolean
  denied: boolean
  stale: boolean
  updated: number
  now: number
  refresh: () => Promise<void>
  countdown: (ms: number) => string
  act: (label: string, query: string, payload: Record<string, unknown>) => Promise<boolean>
  children: ReactNode
}

function Broadcast() {
  const [copied, setCopied] = useState<'ok' | 'manual' | null>(null)
  const address = new URL(obs, location.href).href
  useEffect(() => {
    if (copied !== 'ok') return
    const id = window.setTimeout(() => setCopied(null), 2600)
    return () => window.clearTimeout(id)
  }, [copied])
  async function copy() {
    try { await navigator.clipboard.writeText(address); setCopied('ok') }
    catch { setCopied('manual') }
  }
  return <section className="st-block st-obs">
    <h2><Icon name="obs" />OBS-lähde</h2>
    <p>Läpinäkyvä raidipöytä · 1920 × 1080</p>
    <div className="st-actions">
      <button onClick={copy} className="st-button" aria-live="polite"><Icon name="copy" />{copied === 'ok' ? 'Kopioitu' : 'Kopioi osoite'}</button>
      <a className="st-link" href={obs} target="_blank" rel="noreferrer">Avaa <Icon name="external" /></a>
    </div>
    {copied === 'manual' && <label>Kopioi osoite käsin<input readOnly value={address} onFocus={event => event.target.select()} /></label>}
    <a className="st-row" href={`${base}demo/`} target="_blank" rel="noreferrer">Striimidemo · valitse OBS-lähde <Icon name="external" /></a>
    <h3>Paikalliset kokeilut</h3>
    {links.map(([label, query]) => <a key={query} className="st-row" href={overlay + query} target="_blank" rel="noreferrer">{label}<Icon name="external" /></a>)}
  </section>
}

function Party({ table }: { table: PracticeTable }) {
  const slots = table.round?.slots ?? []
  return <section className="st-block st-party">
    <div className="st-line"><h2><Icon name="players" />Raidiryhmä <small>{slots.length} / 12</small></h2>
      <span>Jonossa <b>{table.queueLength ?? '–'}</b></span></div>
    <ol aria-label="Raidipaikat">
      {Array.from({ length: 12 }, (_, i) => {
        const slot = slots[i]
        return <li key={i} className={slot ? 'occupied' : undefined}>
          <span>{String(i + 1).padStart(2, '0')}</span>
          {slot ? <div><b>{slot.draft.player || 'Katsoja'}</b><small>{slot.draft.hero?.name}{slot.bot && ' · Botti'}</small></div>
            : <><Icon name="seat" />Vapaa</>}
        </li>
      })}
    </ol>
    <a className="st-link" href="#players">Pelaajat ja moderointi<Icon name="arrow" /></a>
  </section>
}

function RaidDesk({ data, now, act, busy, countdown }: Pick<StudioProps, 'now' | 'act' | 'busy' | 'countdown'> & { data: AdminPayload }) {
  const { table, bosses, rules } = data
  const { round, nextBoss } = table
  const current = bosses.find(b => b.id === (round?.bossId ?? table.bossId))
  const next = bosses.find(b => b.id === nextBoss?.bossId)
  const season = rules?.bosses.seasons?.find(s => s.id === rules.bosses.activeSeason)
  const open = round?.phase === 'PLAY_CARD'
  const idle = round?.phase === 'IDLE'
  const hero = round?.bossName || current?.name || '–'
  const preview = (id: BossKind) => `${overlay}?preview=1&boss=${id}&hud=1`
  return <div className="st-grid">
    <section className="st-block st-stage" style={{ backgroundImage: `url("${base}cards/nyx/bg-moon.png")` }}>
      <div className="st-line"><h3>Pöydällä</h3><span className="st-phase">{round ? phaseLabel[round.phase] : 'Tila puuttuu'}</span></div>
      <h2>{hero}</h2>
      <div className="st-meta">
        {season && <span>{season.name}</span>}
        {round?.weather && <span>{weather[round.weather]}</span>}
        {round && !idle && round.phaseEndsAt > 0 && <span role="timer">{open ? 'Alkuun' : 'Vaihetta jäljellä'} {countdown(round.phaseEndsAt - now)}</span>}
      </div>
      <div className="st-actions">
        {idle && current && <button className="st-button main" disabled={busy} onClick={() => act(`Liittyminen avattu: ${hero}`, '?admin=1', { action: 'open_raid', bossId: current.id })}><Icon name="play" />Avaa liittyminen</button>}
        {open && <button className="st-button main" disabled={busy || !round.slots.length} onClick={() => act('Raidi alkoi.', '?admin=1', { action: 'start_battle' })}><Icon name="play" />Aloita nyt ({round.slots.length}/12)</button>}
        {current && <a className="st-button" href={preview(current.id)} target="_blank" rel="noreferrer">Esikatsele <Icon name="external" /></a>}
      </div>
    </section>
    <section className="st-block st-next">
      <h3><Icon name="clock" />Seuraava bossi</h3>
      <h2>{next?.name ?? 'Ei tiedossa'}</h2>
      {nextBoss && <div className="st-line"><strong role="timer">{nextBoss.pending ? 'Odottaa vuoroa' : countdown(nextBoss.arrivesAt - now)}</strong><span>klo {clock.format(nextBoss.arrivesAt)}</span></div>}
      <a href="#bosses" className="st-row">Vaihda seuraava bossi <Icon name="arrow" /></a>
    </section>
    <Party table={table} />
    <Broadcast />
    <section className="st-block st-tools">
      <a href="#season"><Icon name="season" /><div><b>{season?.name ?? 'Kausi ja kierto'}</b><small>{season ? `${season.rotation.length} bossia kierrossa` : 'Avaa asetukset'}</small></div><Icon name="arrow" /></a>
      <a href="#players"><Icon name="shield" /><div><b>Moderointi</b><small>{data.playerModeration ? 'Käytössä' : 'Rajoitetut oikeudet'} · Profiileja {data.profiles.length}</small></div><Icon name="arrow" /></a>
      {current && <button className="st-button reset" disabled={busy} onClick={() => act('Pelipöytä nollattu.', '?admin=1', { action: 'reset_round', bossId: current.id })}>Nollaa pelipöytä</button>}
    </section>
  </div>
}

export function AdminStudio(props: StudioProps) {
  const { tab, data, denied, stale, updated, refresh, children } = props
  const main = useRef<HTMLDivElement>(null)
  useEffect(() => {
    main.current?.scrollTo(0, 0)
    main.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [tab])
  const available = data && !denied
  return <main className="admin-shell studio">
    <aside className="st-rail">
      <a className="st-logo" href="#raid"><img src={`${base}cards/pirstale-logo.webp`} alt="Pirstale" /></a>
      <nav aria-label="Ylläpito">
        {(Object.keys(sections) as StudioTab[]).map(key => <a key={key} href={`#${key}`} aria-current={tab === key ? 'page' : undefined}><Icon name={key} />{sections[key]}</a>)}
      </nav>
      <div className="st-other">
        <a href={`${base}play/`} target="_blank" rel="noreferrer">Pelaajasivu <Icon name="external" /></a>
        <a href={`${base}play/#workshop`} target="_blank" rel="noreferrer">Korttipaja <Icon name="external" /></a>
        <a href={`${base}admin/`}><Icon name="back" />Vanha ylläpito</a>
      </div>
    </aside>
    <div ref={main} className="st-main"><div className="st-content">
      <header className="st-head">
        <h1 tabIndex={-1}>{sections[tab]}</h1>
        <span className={available && !stale ? 'online' : ''}>{denied ? 'Pääsy estetty' : stale ? 'Yhteysvirhe' : available ? `${isBrowserLocalTable() ? 'Selainpeli' : 'Paikallinen'} · ${syncTime.format(updated)}` : 'Yhdistetään…'}</span>
        <button className="st-button" disabled={props.busy} onClick={refresh}><Icon name="season" />Päivitä</button>
      </header>
      {stale && <p className="admin-notice" role="alert">Tietoja ei voitu päivittää.{data && ' Näytetään viimeisin tilanne. Muutokset on estetty.'}</p>}
      {children}
      {tab === 'raid' && available && <RaidDesk {...props} data={data} busy={props.busy || stale} />}
      <footer className="st-footer"><a href={`${base}play/`}>Pelaajasivu</a><a href={`${base}play/#workshop`}>Korttipaja</a><a href={`${base}admin/`}>Vanha ylläpito</a></footer>
    </div></div>
  </main>
}
