import { useMemo, useState } from 'react'
import type { ActivityLogEntry } from '../cards/card'
import './binder.css'

type FilterGroup = 'all' | 'hideout' | 'combat' | 'trade' | 'loot' | 'binder'

const CATEGORY_GROUPS: Record<FilterGroup, { label: string; icon: string; match: (cat: ActivityLogEntry['category']) => boolean }> = {
  all: { label: 'Kaikki', icon: '📜', match: () => true },
  hideout: { label: 'Kätkö', icon: '🏕', match: (c) => c === 'hideout' },
  combat: { label: 'Taistelut & Luolastot', icon: '⚔', match: (c) => c === 'battle' || c === 'dungeon' },
  trade: { label: 'Kauppa & Huutokauppa', icon: '⚖', match: (c) => c === 'market' || c === 'shop' },
  loot: { label: 'Pakat & Arkut', icon: '🎁', match: (c) => c === 'loot' || c === 'casino' },
  binder: { label: 'Korttikansio', icon: '📖', match: (c) => c === 'binder' },
}

function formatActivityTime(at: number, now: number): { relative: string; clock: string } {
  if (!Number.isFinite(at) || at <= 0) return { relative: '—', clock: '' }
  const diffSec = Math.max(0, Math.floor((now - at) / 1000))
  let relative = 'juuri äsken'
  if (diffSec >= 86400) {
    const days = Math.floor(diffSec / 86400)
    relative = `${days} pv sitten`
  } else if (diffSec >= 3600) {
    const hours = Math.floor(diffSec / 3600)
    relative = `${hours} t sitten`
  } else if (diffSec >= 60) {
    const mins = Math.floor(diffSec / 60)
    relative = `${mins} min sitten`
  }
  const d = new Date(at)
  const clock = `${d.getDate()}.${d.getMonth() + 1}. ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return { relative, clock }
}

export default function ActivityLog({
  entries,
  requiresLogin = false,
  previousSeenAt = 0,
}: {
  entries: ActivityLogEntry[]
  requiresLogin?: boolean
  previousSeenAt?: number
}) {
  const [group, setGroup] = useState<FilterGroup>('all')
  const [offlineOnly, setOfflineOnly] = useState(false)
  const [search, setSearch] = useState('')
  const now = Date.now()

  const offlineCount = useMemo(() => entries.filter((e) => e.offline).length, [entries])
  const newOfflineCount = useMemo(
    () => entries.filter((e) => e.offline && e.at > previousSeenAt).length,
    [entries, previousSeenAt],
  )

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return entries.filter((e) => {
      if (!CATEGORY_GROUPS[group].match(e.category)) return false
      if (offlineOnly && !e.offline) return false
      if (needle && !e.title.toLowerCase().includes(needle) && !(e.detail ?? '').toLowerCase().includes(needle)) return false
      return true
    })
  }, [entries, group, offlineOnly, search])

  return (
    <section className="player-panel activity-log-room" aria-label="Pelaajan tapahtumaloki">
      <header className="binder-head">
        <div>
          <h2>📜 Tapahtumaloki</h2>
          <p className="binder-lead">
            Täydellinen loki kaikista tapahtumista — Kätkön tuotot ja rakennukset, bossiraidit, luolastot, huutokaupan myynnit ja ylitetyt tarjoukset, pakat sekä offline-palkinnot.
          </p>
        </div>
        <div className="binder-overall-stat">
          <span>Tapahtumia lokissa</span>
          <strong>{entries.length}</strong>
          <small>🌙 Offline / tausta: {offlineCount}</small>
        </div>
      </header>

      {requiresLogin && (
        <p className="player-feedback" role="status">
          Kirjaudu Twitch- tai Kick-tilillä nähdäksesi oman tilisi tapahtumalokin.
        </p>
      )}

      {newOfflineCount > 0 && (
        <div className="activity-offline-banner" role="status">
          <span>🌙 Poissa ollessasi tapahtui <strong>{newOfflineCount}</strong> uutta taustatapahtumaa (esim. raidi, luolasto, arkku tai huutokauppa).</span>
          <button type="button" className="player-button" onClick={() => setOfflineOnly((v) => !v)}>
            {offlineOnly ? 'Näytä kaikki' : 'Suodata offline-tapahtumat'}
          </button>
        </div>
      )}

      <div className="activity-controls">
        <div className="vault-filter-bar" role="group" aria-label="Suodata lokin kategoria">
          {(Object.entries(CATEGORY_GROUPS) as [FilterGroup, (typeof CATEGORY_GROUPS)[FilterGroup]][]).map(([id, meta]) => {
            const count = entries.filter((e) => meta.match(e.category)).length
            return (
              <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}>
                {meta.icon} {meta.label} <span>{count}</span>
              </button>
            )
          })}
          <button type="button" aria-pressed={offlineOnly} onClick={() => setOfflineOnly((v) => !v)}>
            🌙 Offline / tausta <span>{offlineCount}</span>
          </button>
        </div>
        <input
          type="search"
          className="binder-search"
          placeholder="Hae lokista (esim. kätkö, huutokauppa, Kalma)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length > 0 ? (
        <ol className="activity-list">
          {filtered.map((entry) => {
            const t = formatActivityTime(entry.at, now)
            const isFresh = previousSeenAt > 0 && entry.at > previousSeenAt
            return (
              <li
                key={entry.id}
                className="activity-row"
                data-cat={entry.category}
                data-offline={entry.offline ? '1' : undefined}
                data-fresh={isFresh ? '1' : undefined}
              >
                <span className="activity-icon" aria-hidden="true">{entry.icon}</span>
                <div className="activity-main">
                  <div className="activity-title-line">
                    <strong>{entry.title}</strong>
                    {entry.offline && <span className="activity-badge-offline">🌙 Offline / tausta</span>}
                    {isFresh && <span className="activity-badge-new">Uusi</span>}
                  </div>
                  {entry.detail && <p className="activity-detail">{entry.detail}</p>}
                </div>
                <div className="activity-time" title={t.clock}>
                  <span>{t.relative}</span>
                  <small>{t.clock}</small>
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="binder-empty">
          {entries.length === 0
            ? 'Tapahtumaloki on vielä tyhjä. Kätkön keräykset, raidit, pakkojen avaukset ja huutokaupat tallentuvat tänne automaattisesti.'
            : 'Valituilla suodattimilla ei löytynyt tapahtumia.'}
        </p>
      )}
    </section>
  )
}
