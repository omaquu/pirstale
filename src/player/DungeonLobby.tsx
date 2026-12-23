import { useCallback, useEffect, useState } from 'react'
import type { PracticeTable } from '../cards/card'
import { tiers } from '../cards/heroes.mjs'
import { workshopFetch } from '../cards/practice'
import { biomes, DUNGEON_TIER_RULES, routes } from '../dungeon/simulation.mjs'
import { DungeonStagePlayer, type LiveDungeonState } from '../dungeon/DungeonStagePlayer'
import { gold } from './MarketScenes'

type CooldownInfo = {
  lastDungeonAt: number | null
  remainingMs: number
  available: boolean
}

type DungeonSnapshot = {
  now: number
  dungeon: LiveDungeonState | null
  cooldown: CooldownInfo | null
}

const TIER_INFO: Record<1 | 2 | 3, { title: string; difficulty: string; reward: string }> = {
  1: {
    title: 'Tier 1 · Aloittelija',
    difficulty: 'Suositus 6 pelaajaa (tai vähintään 3× Epic-korttia)',
    reward: '1,75 🪙 / pelaaja + arkut + 25 % Equipment/Arsenal-pakka',
  },
  2: {
    title: 'Tier 2 · Haastava',
    difficulty: 'Common-kortilla ei pääse läpi · vaatii Rare+ ryhmän',
    reward: '2,50 🪙 / pelaaja + arkut + varma Equipment/Arsenal-pakka',
  },
  3: {
    title: 'Tier 3 · Äärimmäinen',
    difficulty: 'Vain jos kaikilla (6 pel.) on vähintään Epic-tason kortit!',
    reward: '3,50 🪙 / pelaaja + arkut + varma Usvavala-hahmopakka',
  },
}

function formatDuration(ms: number) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  if (hours > 0) return `${hours} t ${mins} min`
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function DungeonLobby({
  profileId,
  playerState,
  onProfileChanged,
}: {
  profileId: string
  playerState?: PracticeTable
  onProfileChanged?: () => void
}) {
  const [snapshot, setSnapshot] = useState<DungeonSnapshot | null>(null)
  const [nowMs, setNowMs] = useState(Date.now)
  const [selectedHeroId, setSelectedHeroId] = useState<string>('')
  const [selectedBiome, setSelectedBiome] = useState<keyof typeof biomes>('vault')
  const [selectedRoute, setSelectedRoute] = useState<number>(1)
  const [selectedTier, setSelectedTier] = useState<1 | 2 | 3>(1)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const heroes = playerState?.heroes ?? []
  const activeHeroId = selectedHeroId && heroes.some(h => h.hero.id === selectedHeroId)
    ? selectedHeroId
    : (playerState?.active ?? heroes[0]?.hero.id ?? '')
  const chosenHero = heroes.find(h => h.hero.id === activeHeroId) ?? heroes[0]
  const balance = playerState?.gold ?? 0

  const fetchDungeon = useCallback(async () => {
    try {
      const res = await workshopFetch(`?dungeon=1&profile=${encodeURIComponent(profileId)}`)
      if (!res.ok) return
      const data = await res.json() as DungeonSnapshot
      setSnapshot(data)
    } catch { /* retry on next poll */ }
  }, [profileId])

  useEffect(() => {
    void fetchDungeon()
    const poll = window.setInterval(() => void fetchDungeon(), 3000)
    const clock = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => { clearInterval(poll); clearInterval(clock) }
  }, [fetchDungeon])

  async function act(payload: Record<string, unknown>, okMessage?: string) {
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      const res = await workshopFetch('?dungeon=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, profile: profileId }),
      })
      const body = await res.json().catch(() => null) as (DungeonSnapshot & { error?: string }) | null
      if (!res.ok) {
        setNotice(body?.error ?? `Toiminto epäonnistui (${res.status}).`)
        return
      }
      if (body) setSnapshot(body)
      if (okMessage) setNotice(okMessage)
      onProfileChanged?.()
    } catch {
      setNotice('Yhteysvirhe palvelimeen.')
    } finally {
      setBusy(false)
    }
  }

  const dungeon = snapshot?.dungeon ?? null
  const raidBusy = Boolean(playerState?.round && playerState.round.phase !== 'IDLE')
  const cooldown = snapshot?.cooldown ?? null
  const cooldownLeft = cooldown?.lastDungeonAt
    ? Math.max(0, cooldown.lastDungeonAt + 24 * 60 * 60 * 1000 - nowMs)
    : (cooldown?.remainingMs ?? 0)
  const onCooldown = cooldownLeft > 0
  const isMember = Boolean(dungeon?.members.some(m => m.profileId === profileId))
  const isLeader = Boolean(dungeon && dungeon.leaderId === profileId)
  const recruitLeft = dungeon?.phase === 'recruiting' ? Math.max(0, dungeon.expiresAt - nowMs) : 0

  const cardTier = chosenHero?.hero.tier ?? 0
  const tierWarning = (selectedTier === 2 && cardTier === 0)
    ? '⚠️ Common-kortilla ei pääse läpi Tier 2:sta!'
    : (selectedTier === 3 && cardTier < 3)
      ? '⚠️ Tier 3 vaatii kaikilta vähintään Epic-tason kortit!'
      : ''

  if (dungeon && (dungeon.phase === 'running' || dungeon.phase === 'finished') && dungeon.run) {
    const won = dungeon.run.won
    const finished = dungeon.phase === 'finished'
    return (
      <section className="arena-frame dungeon-frame" aria-label="Luolastoretki käynnissä">
        <div className="arena-head">
          <div className="arena-title">
            <p data-live={!finished}><i />{finished ? (won ? 'Luolasto läpäisty!' : 'Ryhmä kaatui') : `Luolasto käynnissä · Tier 1–${dungeon.maxTier}`}</p>
            <h2>{dungeon.biomeName}</h2>
          </div>
          <div className="raid-countdown">
            <span>Ryhmä</span>
            <strong>{dungeon.members.length}/{dungeon.maxPlayers}</strong>
            <small>Johtaja: {dungeon.leaderName}</small>
          </div>
        </div>
        <div className="arena-viewport">
          <div className="player-board dungeon-board" style={{ position: 'relative', overflow: 'hidden' }}>
            <DungeonStagePlayer dungeon={dungeon} />
          </div>
        </div>
        {finished && (
          <div className="dungeon-result-banner" data-won={won || undefined}>
            <strong>
              {won
                ? `🏆 Voitto! Läpäisitte kaikki ${dungeon.maxTier} tieriä (${DUNGEON_TIER_RULES[dungeon.maxTier].name})!`
                : `💀 Tappio Tierillä ${(dungeon.run.clearedTiers ?? 0) + 1}/${dungeon.maxTier}.`}
            </strong>
            {won && dungeon.rewards && dungeon.rewards.length > 0 && (
              <ul className="dungeon-reward-list">
                {dungeon.rewards.map(r => (
                  <li key={r.profileId}>
                    <b>{r.name}</b>: +{gold(r.coinsCents / 100)}
                    {r.packLabel ? ` · 🎁 ${r.packLabel}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="arena-footer">
          <span>Osallistujat: {dungeon.members.map(m => `${m.name} (${tiers[m.tier]?.label ?? ''})`).join(' · ')}</span>
          <span>1× / päivä (24h cooldown)</span>
        </div>
      </section>
    )
  }

  return (
    <section className="arena-frame dungeon-lobby-frame" aria-label="Luolastoryhmä">
      <div className="arena-head">
        <div className="arena-title">
          <p data-live={Boolean(dungeon)}><i />{dungeon ? 'Etsitään ryhmää (!join)' : 'Luolasto · 1,00 🪙 sisäänpääsy'}</p>
          <h2>{dungeon ? `${dungeon.biomeName} · Tier 1–${dungeon.maxTier}` : 'Luolastoretki'}</h2>
        </div>
        <div className="raid-countdown">
          <span>{dungeon ? 'Haku sulkeutuu' : 'Päiväkiintiö'}</span>
          <strong>{dungeon ? formatDuration(recruitLeft) : onCooldown ? formatDuration(cooldownLeft) : 'Valmis'}</strong>
          <small>{dungeon ? `${dungeon.members.length}/${dungeon.maxPlayers} pelaajaa` : onCooldown ? '24h cooldown käynnissä' : '1 luolasto / päivä'}</small>
        </div>
      </div>

      <div className="dungeon-lobby-body">
        {notice && <p className="dungeon-notice" role="status">{notice}</p>}

        {dungeon && dungeon.phase === 'recruiting' ? (
          <div className="dungeon-recruit-grid">
            <div className="dungeon-recruit-card">
              <h3>Ryhmä haussa ({dungeon.members.length}/{dungeon.maxPlayers})</h3>
              <p className="dungeon-sub">
                Chattiin voi myös kirjoittaa <code>!join</code> (maksaa <strong>1,00 kolikon</strong>, käyttää aktiivista hahmokorttia).
                Suositus on <strong>6 pelaajaa</strong> — pienemmällä porukalla läpäisy on erittäin vaikeaa.
              </p>
              <ul className="dungeon-member-list">
                {dungeon.members.map((m, idx) => (
                  <li key={m.profileId}>
                    <span className="dungeon-member-slot">#{idx + 1}</span>
                    <b>{m.name}{m.profileId === dungeon.leaderId ? ' 👑' : ''}</b>
                    <span className="dungeon-member-hero">{m.heroName}</span>
                    <span className="dungeon-tier-pill" data-tier={m.tier}>{tiers[m.tier]?.label ?? 'Common'}</span>
                  </li>
                ))}
                {Array.from({ length: Math.max(0, dungeon.maxPlayers - dungeon.members.length) }, (_, i) => (
                  <li key={`empty-${i}`} className="dungeon-member-empty">
                    <span className="dungeon-member-slot">#{dungeon.members.length + i + 1}</span>
                    <span>Vapaa paikka (!join · 1,00 🪙)</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="dungeon-recruit-card">
              {isLeader ? (
                <>
                  <h3>Ryhmänjohtajan asetukset</h3>
                  <p className="dungeon-sub">Valitse ennen käynnistystä kuinka monta tieriä (1–3) luolasto etenee:</p>
                  <div className="dungeon-tier-buttons">
                    {([1, 2, 3] as const).map(t => (
                      <button
                        key={t}
                        type="button"
                        className="dungeon-tier-btn"
                        aria-pressed={dungeon.maxTier === t}
                        disabled={busy}
                        onClick={() => void act({ action: 'configure', maxTier: t })}
                      >
                        <strong>{TIER_INFO[t].title}</strong>
                        <small>{TIER_INFO[t].difficulty}</small>
                        <span>{TIER_INFO[t].reward}</span>
                      </button>
                    ))}
                  </div>
                  <div className="dungeon-inline-selects">
                    <label>
                      <span>Alue</span>
                      <select
                        value={dungeon.biome}
                        disabled={busy}
                        onChange={e => void act({ action: 'configure', biome: e.target.value })}
                      >
                        {Object.entries(biomes).map(([id, r]) => <option key={id} value={id}>{r.name}</option>)}
                      </select>
                    </label>
                    <label>
                      <span>Reitti</span>
                      <select
                        value={dungeon.route}
                        disabled={busy}
                        onChange={e => void act({ action: 'configure', route: Number(e.target.value) })}
                      >
                        {routes.map((label, i) => <option key={label} value={i}>{label}</option>)}
                      </select>
                    </label>
                  </div>
                  {dungeon.members.length < 6 && (
                    <p className="dungeon-warn">
                      ⚠️ Mukana {dungeon.members.length}/6 pelaajaa. Voit käynnistää nytkin, mutta täysi 6 pelaajan ryhmä on suositeltu (vajaalla ryhmällä läpäisy on lähes mahdotonta ilman kovia kortteja).
                    </p>
                  )}
                  <div className="dungeon-actions">
                    <button
                      type="button"
                      className="player-button dungeon-primary-btn"
                      disabled={busy}
                      onClick={() => void act({ action: 'start' }, 'Luolastoretki käynnistyi!')}
                    >
                      ▶ Aloita luolasto nyt ({dungeon.members.length}/6)
                    </button>
                    <button
                      type="button"
                      className="player-button"
                      disabled={busy}
                      onClick={() => void act({ action: 'cancel' }, 'Ryhmä peruutettu ja 1 kolikko palautettu kaikille.')}
                    >
                      ✕ Peruuta (palauta kolikot)
                    </button>
                  </div>
                </>
              ) : isMember ? (
                <>
                  <h3>Olet mukana ryhmässä!</h3>
                  <p className="dungeon-sub">
                    Odotetaan ryhmänjohtajan (<strong>{dungeon.leaderName}</strong>) käynnistystä.
                    Valittu taso: <strong>{TIER_INFO[dungeon.maxTier].title}</strong>.
                  </p>
                  <p className="dungeon-sub">{TIER_INFO[dungeon.maxTier].difficulty}</p>
                  <p className="dungeon-sub">Palkinto läpäisystä: <strong>{TIER_INFO[dungeon.maxTier].reward}</strong></p>
                </>
              ) : (
                <>
                  <h3>Liity luolastoryhmään (1,00 🪙)</h3>
                  <p className="dungeon-sub">
                    Valitse hahmokortti, jolla lähdet mukaan. Osallistuminen maksaa <strong>1,00 kolikon</strong> ja käynnistää 24 tunnin cooldownin retken alkaessa.
                  </p>
                  <label className="dungeon-hero-picker">
                    <span>Valitse hahmokortti</span>
                    <select
                      value={activeHeroId}
                      disabled={busy || !heroes.length}
                      onChange={e => setSelectedHeroId(e.target.value)}
                    >
                      {heroes.length ? heroes.map(row => (
                        <option key={row.hero.id} value={row.hero.id}>
                          {row.hero.name} · {tiers[row.hero.tier]?.label ?? 'Common'}
                        </option>
                      )) : <option value="">Ei hahmokortteja</option>}
                    </select>
                  </label>
                  {onCooldown && <p className="dungeon-warn">⏳ Olet jo käynyt luolastossa tänään (jäljellä {formatDuration(cooldownLeft)}).</p>}
                  {!onCooldown && balance < 1 && <p className="dungeon-warn">🪙 Tarvitset vähintään 1,00 kolikon (saldo: {gold(balance)}).</p>}
                  <div className="dungeon-actions">
                    <button
                      type="button"
                      className="player-button dungeon-primary-btn"
                      disabled={busy || onCooldown || balance < 1 || !heroes.length || dungeon.members.length >= dungeon.maxPlayers}
                      onClick={() => void act({ action: 'join', heroId: activeHeroId }, 'Liityit luolastoryhmään! (-1,00 🪙)')}
                    >
                      ⚔ Liity ryhmään (1,00 🪙)
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="dungeon-create-panel">
            <div className="dungeon-create-col">
              <h3>Perusta luolastoryhmä (maksaa 1,00 🪙)</h3>
              <p className="dungeon-sub">
                Luolasto ei ala itsestään. Kun perustat ryhmän, OBS-overlayhin ja chattiin lähtee kutsu <code>!join</code> (1 kolikko / pelaaja).
                Jokainen pelaaja voi osallistua luolastoon <strong>kerran päivässä (24h cooldown)</strong>.
              </p>

              <label className="dungeon-hero-picker">
                <span>Valitse hahmokortti luolastoon</span>
                <select
                  value={activeHeroId}
                  disabled={busy || !heroes.length}
                  onChange={e => setSelectedHeroId(e.target.value)}
                >
                  {heroes.length ? heroes.map(row => (
                    <option key={row.hero.id} value={row.hero.id}>
                      {row.hero.name} · {tiers[row.hero.tier]?.label ?? 'Common'}
                    </option>
                  )) : <option value="">Ei hahmokortteja — hanki pakka ensin</option>}
                </select>
              </label>

              <div className="dungeon-inline-selects">
                <label>
                  <span>Alue</span>
                  <select value={selectedBiome} onChange={e => setSelectedBiome(e.target.value as keyof typeof biomes)}>
                    {Object.entries(biomes).map(([id, r]) => <option key={id} value={id}>{r.name}</option>)}
                  </select>
                </label>
                <label>
                  <span>Reitti</span>
                  <select value={selectedRoute} onChange={e => setSelectedRoute(Number(e.target.value))}>
                    {routes.map((label, i) => <option key={label} value={i}>{label}</option>)}
                  </select>
                </label>
              </div>

              {raidBusy && <p className="dungeon-warn">⚔️ Bossiraidi on juuri käynnissä — luolaston voi aloittaa 5 min raidin päättymisen jälkeen.</p>}
              {tierWarning && <p className="dungeon-warn">{tierWarning}</p>}
              {onCooldown && <p className="dungeon-warn">⏳ Luolasto-cooldown: voit pelata kerran päivässä (jäljellä {formatDuration(cooldownLeft)}).</p>}
              {!onCooldown && balance < 1 && <p className="dungeon-warn">🪙 Saldo ei riitä sisäänpääsyyn (tarvitaan 1,00 🪙, sinulla {gold(balance)}).</p>}

              <div className="dungeon-actions">
                <button
                  type="button"
                  className="player-button dungeon-primary-btn"
                  disabled={busy || raidBusy || onCooldown || balance < 1 || !heroes.length}
                  onClick={() => void act(
                    { action: 'create', heroId: activeHeroId, biome: selectedBiome, route: selectedRoute, maxTier: selectedTier },
                    'Luolastoryhmä avattu! Kutsu !join lähetetty.',
                  )}
                >
                  ⚔ Perusta ryhmä & avaa !join (1,00 🪙)
                </button>
              </div>
            </div>

            <div className="dungeon-create-col">
              <h3>Valitse vaikeustaso (1–3 tieriä)</h3>
              <div className="dungeon-tier-buttons">
                {([1, 2, 3] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    className="dungeon-tier-btn"
                    aria-pressed={selectedTier === t}
                    onClick={() => setSelectedTier(t)}
                  >
                    <strong>{TIER_INFO[t].title}</strong>
                    <small>{TIER_INFO[t].difficulty}</small>
                    <span>{TIER_INFO[t].reward}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="arena-footer">
        <span>Sisäänpääsy: 1,00 🪙 / pelaaja</span>
        <span>Suositus: 6 pelaajaa · Max 3 tieriä</span>
        <span>Cooldown: 24h / pelaaja</span>
      </div>
    </section>
  )
}
