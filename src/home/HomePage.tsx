import { useEffect, useState } from 'react'
import { pirstaleLogo } from '../cards/artUrls'
import { tableUrl } from '../cards/practice'
import { raidBosses } from '../cards/raidBosses.mjs'
import { StudioTopBar } from '../shared/StudioTopBar'
import './HomePage.css'

const basePath = import.meta.env.BASE_URL

type LiveSnapshot = {
  bossId?: string
  round?: { phase?: string; bossName?: string; phaseEndsAt?: number }
  nextBoss?: { bossId?: string; arrivesAt?: number }
}

const COMMANDS: [string, string][] = [
  ['!join', 'Liity aktiiviseen bossiraidiin tai ryhmäluolastoon'],
  ['!claim', 'Osallistu aarrearkun jakoon (kolikko tai korttipakka)'],
  ['!open', 'Avaa kaikki omat löydetyt arkut kerralla (1–3 kpl)'],
  ['!chests', 'Näytä avaamattomien arkkujesi määrä (0/3)'],
  ['!gold', 'Tarkista oma kolikkosaldosi'],
  ['!daily', 'Lunasta päivittäinen kolikkobonus (+0,25 kolikkoa / 24 h)'],
  ['!top', 'Näytä Top 5 rikkaimmat pelaajat'],
  ['!duel @nimi 1', 'Haasta katsoja kaksintaisteluun (!accept hyväksyy)'],
  ['!shop', 'Katso päivän korttipakat, hinnat ja kiintiöt'],
  ['!repair', 'Korjaa aktiivinen kulunut hahmokorttisi kullalla'],
  ['!kortit', 'Näytä hahmokorttien, pakkojen ja arkkujen määrä'],
  ['!boss', 'Katso aktiivinen bossiraidi tai seuraavan bossin aika'],
]

export default function HomePage() {
  const [liveStatus, setLiveStatus] = useState('Yhdistetään pelipalvelimeen…')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const u = new URL(tableUrl, location.href)
        u.searchParams.set('snapshot', '1')
        const res = await fetch(u.href, { cache: 'no-store' })
        if (!res.ok || cancelled) return
        const data = await res.json() as LiveSnapshot
        if (cancelled) return
        const round = data.round
        if (round?.phase === 'PLAY_CARD' || round?.phase === 'REVEAL_AND_BATTLE') {
          setLiveStatus(`Live-bossiraidi käynnissä: ${round.bossName || 'Bossi'}!`)
        } else if (data.nextBoss?.arrivesAt) {
          const mins = Math.max(1, Math.ceil((data.nextBoss.arrivesAt - Date.now()) / 60000))
          const nextName = (data.nextBoss.bossId && (raidBosses as Record<string, { name?: string }>)[data.nextBoss.bossId]?.name) || 'Seuraava bossi'
          setLiveStatus(`Seuraava bossiraidi (${nextName}) noin ${mins} min kuluttua`)
        } else {
          setLiveStatus('Pelipalvelin verkossa · Usvavala Season 1')
        }
      } catch {
        if (!cancelled) setLiveStatus('Usvavala Season 1 · Twitch & Kick')
      }
    }
    void load()
    const timer = window.setInterval(load, 30000)
    return () => { cancelled = true; clearInterval(timer) }
  }, [])

  return (
    <div className="home-shell">
      <StudioTopBar />
      <main className="home-main">
        <section className="home-hero">
          <div>
            <div className="home-badge">Glory Whole Games · Usvavala Season 1</div>
            <img className="home-logo" src={pirstaleLogo} alt="Pirstale" />
            <p className="home-lead">
              Striimiyhteisön kortti- ja raidipeli Twitchiin ja Kickiin. Kerää Usvavala-hahmokortteja,
              varusta sankarisi Korttipajassa, haasta tunnittaiset bossit ja sukella ryhmäluolastoihin
              yhdessä chatin kanssa.
            </p>
            <div className="home-cta-row">
              <a className="home-cta home-cta-primary" href={`${basePath}play/#battle`}>
                ⚔️ Pelaa Pirstaletta
              </a>
              <a className="home-cta" href={`${basePath}play/#workshop`}>
                ✎ Korttipaja
              </a>
              <a className="home-cta" href={`${basePath}play/#wiki`}>
                📖 Pelin Wiki
              </a>
              <a className="home-cta" href={`${basePath}admin/`}>
                ⚙ Admin
              </a>
            </div>
            <div className="home-live-pill" role="status">
              <span className="home-live-dot" aria-hidden="true" />
              <span>{liveStatus}</span>
            </div>
          </div>

          <div className="home-art-fan" aria-hidden="true">
            <div className="home-art-card">
              <img src={`${basePath}cards/nyx/usvavala/kaiku.webp`} alt="" />
            </div>
            <div className="home-art-card">
              <img src={`${basePath}cards/nyx/usvavala/sointu.webp`} alt="" />
            </div>
            <div className="home-art-card">
              <img src={`${basePath}cards/nyx/usvavala/kajo.webp`} alt="" />
            </div>
          </div>
        </section>

        <section className="home-grid" aria-label="Pelin ominaisuudet">
          <article className="home-card">
            <h2>⚔️ Tunnittaiset bossiraidit</h2>
            <p>Valitse vahvin Usvavala-hahmokorttisi taisteluun. Katso taistelun eteneminen suorana striimissä ja kerää kultaa sekä korttipakkoja.</p>
          </article>
          <article className="home-card">
            <h2>🏰 Ryhmäluolastot (!join)</h2>
            <p>Kokoa enintään 6 pelaajan ryhmä (1 kolikko, 24 h cooldown) ja valitse vaikeustaso Tier 1–3. Korkein taso palkitsee Usvavala-pakalla!</p>
          </article>
          <article className="home-card">
            <h2>📦 Aarrearkut (!claim &amp; !open)</h2>
            <p>Nappaa yhteisiä luuttibokseja chatista komennolla <code>!claim</code> ja löydä henkilökohtaisia arkkuja (enintään 3/3 varastossa), jotka avaat komennolla <code>!open</code>.</p>
          </article>
          <article className="home-card">
            <h2>🃏 Korttipaja &amp; Kauppa</h2>
            <p>Rakenna ja korjaa hahmokorttejasi, avaa Equipment-, Arsenal- ja Usvavala-pakkoja sekä käy kauppaa muiden pelaajien kanssa.</p>
          </article>
        </section>

        <section className="home-commands" aria-label="Twitch- ja Kick-chatkomennot">
          <h2>💬 Twitch- &amp; Kick-chatin komennot</h2>
          <ul className="home-cmd-list">
            {COMMANDS.map(([cmd, desc]) => (
              <li key={cmd}>
                <code>{cmd}</code>
                <span>{desc}</span>
              </li>
            ))}
          </ul>
        </section>

        <footer className="home-footer">
          <div className="home-footer-brand">
            <img src={`${basePath}glory-whole-games-logo.jpg`} alt="Glory Whole Games" />
            <span>© Glory Whole Games · Pirstale</span>
          </div>
          <div>
            <a href="https://omaquu.com/" target="_blank" rel="noopener noreferrer">omaquu.com</a>
            {' · '}
            <a href={`${basePath}play/#inventory`}>Varasto</a>
            {' · '}
            <a href={`${basePath}overlay/?obs=1`}>OBS-overlay</a>
          </div>
        </footer>
      </main>
    </div>
  )
}
