import { useEffect, useState } from 'react'
import { adminEndpointFetch, isBrowserLocalTable, tableUrl } from '../cards/practice'
import type { OverlayAnchor, OverlayRules, SaveRules } from './rules'

const DEFAULT_OVERLAY: OverlayRules = {
  tableScale: 1,
  tableOffsetX: 0,
  tableOffsetY: 0,
  dropAnchor: 'top-right',
  dropOffsetX: 0,
  dropOffsetY: 0,
  dropScale: 1,
  dropIntervalMinutes: 60,
  dropChancePercent: 100,
}

const ANCHOR_LABELS: [OverlayAnchor, string][] = [
  ['top-right', 'Yläoikea'],
  ['top-left', 'Ylävasen'],
  ['top-center', 'Yläkeski'],
  ['bottom-right', 'Alaoikea'],
  ['bottom-left', 'Alavasen'],
  ['bottom-center', 'Alakeski'],
]

const basePath = import.meta.env.BASE_URL

type LiveDropStatus = {
  phase: 'reserved' | 'open' | 'won' | 'expired'
  endsAt: number
  entries: number
  provider: string
} | null

async function requestTriggerLootbox(): Promise<{ ok: boolean; message: string; drop?: LiveDropStatus }> {
  if (isBrowserLocalTable()) {
    return {
      ok: false,
      message: 'Paikallisessa selaindemossa ei ole live-palvelinta. Käytä Esikatsele arkku -linkkiä tai julkaistua Admin-sivua.',
    }
  }
  try {
    const res = await adminEndpointFetch('/api/workshop/table?admin_drop=1', { method: 'POST' })
    const isJson = res.headers.get('content-type')?.includes('application/json')
    const body = isJson ? (await res.json().catch(() => null) as { ok?: boolean; error?: string; drop?: LiveDropStatus } | null) : null
    if (!isJson && res.ok) {
      return { ok: false, message: 'Palvelin ei vastannut API-rajapinnasta (tarkista API-osoite tai päivitä HP705).' }
    }
    if (!res.ok) {
      if (res.status === 403) return { ok: false, message: 'Syötä ylläpitoavain (PIRSTALE_ADMIN_TOKEN) ennen aktivointia.' }
      if (res.status === 404) return { ok: false, message: 'Luuttiboksin käynnistysreittiä ei löytynyt palvelimelta — päivitä HP705.' }
      return { ok: false, message: body?.error ?? `Luuttiboksin käynnistys epäonnistui (HTTP ${res.status}).` }
    }
    return {
      ok: true,
      message: 'Aarrearkku aktivoitu! Osallistumisaika !claim (2 min) käynnistyi OBS-overlayssa ja chateissa.',
      drop: body?.drop ?? null,
    }
  } catch (err) {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : ''
    return { ok: false, message: `Yhteysvirhe palvelimeen${detail}. Tarkista että HP705 on käynnissä ja päivitetty.` }
  }
}

export function LootboxScheduleCard({ saved, revision, busy, onSave }: {
  saved?: OverlayRules
  revision?: number
  busy: boolean
  onSave: SaveRules
}) {
  const intervalSaved = saved?.dropIntervalMinutes ?? 60
  const chanceSaved = saved?.dropChancePercent ?? 100
  const [intervalDraft, setIntervalDraft] = useState<string | null>(null)
  const [chanceDraft, setChanceDraft] = useState<string | null>(null)
  const [dropBusy, setDropBusy] = useState(false)
  const [dropMessage, setDropMessage] = useState('')
  const [scheduleMessage, setScheduleMessage] = useState('')
  const [liveDrop, setLiveDrop] = useState<LiveDropStatus>(null)
  const [nowMs, setNowMs] = useState(Date.now)

  const parsedInterval = intervalDraft === null ? intervalSaved : Math.round(Math.max(5, Math.min(240, Number(intervalDraft) || intervalSaved)))
  const parsedChance = chanceDraft === null ? chanceSaved : Math.round(Math.max(1, Math.min(100, Number(chanceDraft) || chanceSaved)))
  const intervalText = intervalDraft ?? String(intervalSaved)
  const chanceText = chanceDraft ?? String(chanceSaved)
  const dirty = intervalDraft !== null || chanceDraft !== null

  useEffect(() => {
    if (isBrowserLocalTable()) return
    let cancelled = false
    const poll = async () => {
      try {
        const url = new URL(tableUrl, window.location.href)
        url.searchParams.set('drops', '1')
        const res = await fetch(url.href, { cache: 'no-store' })
        if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return
        const data = await res.json() as { drop?: LiveDropStatus }
        if (!cancelled) setLiveDrop(data.drop ?? null)
      } catch { /* Non-fatal live status poll */ }
    }
    void poll()
    const pollTimer = window.setInterval(poll, 5000)
    const clockTimer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => { cancelled = true; clearInterval(pollTimer); clearInterval(clockTimer) }
  }, [])

  async function trigger() {
    setDropBusy(true)
    setDropMessage('')
    const res = await requestTriggerLootbox()
    setDropMessage(res.message)
    if (res.drop) setLiveDrop(res.drop)
    setDropBusy(false)
  }

  async function saveSchedule() {
    if (!dirty) return
    setScheduleMessage('')
    const ok = await onSave({
      overlay: {
        dropIntervalMinutes: parsedInterval,
        dropChancePercent: parsedChance,
      } as OverlayRules,
    }, revision)
    if (ok) {
      setIntervalDraft(null)
      setChanceDraft(null)
      if (saved && saved.dropIntervalMinutes === undefined) {
        setScheduleMessage('Tallennettu, mutta HP705 ei vielä tue ajastusasetuksia — päivitä HP705 ensin "Palvelin (HP705)" -välilehdeltä.')
      } else {
        setScheduleMessage(`Ajastus tallennettu (${parsedInterval} min · ${parsedChance} % sänssi).`)
      }
    } else {
      setScheduleMessage('Tallennus epäonnistui — tarkista ylläpitoavain (PIRSTALE_ADMIN_TOKEN) tai yhteys.')
    }
  }

  const secsLeft = liveDrop && liveDrop.endsAt > nowMs ? Math.ceil((liveDrop.endsAt - nowMs) / 1000) : 0
  const activeNow = liveDrop && (liveDrop.phase === 'open' || liveDrop.phase === 'reserved') && secsLeft > 0

  return (
    <article className="boss-card" style={{ marginBottom: 14 }}>
      <div className="boss-card-head">
        <div>
          <h2>📦 Luuttiboksi (!claim)</h2>
          <small>
            85 % 1 kolikko jaettuna · 5 % Arsenal-pakka · 5 % Equipment-pakka · 5 % Usvavala-pakka (2 min !claim)
          </small>
        </div>
        <div className="boss-card-pills">
          {activeNow ? (
            <span className="pill-active">
              Käynnissä · {secsLeft}s · {liveDrop.entries} mukana
            </span>
          ) : (
            <span className="pill-subtle">
              Ajastus: {parsedInterval} min · {parsedChance} % sänssi
            </span>
          )}
        </div>
      </div>

      <div className="admin-quick-bar" style={{ marginTop: 10 }}>
        <button type="button" className="primary" disabled={dropBusy || Boolean(activeNow)} onClick={() => void trigger()}>
          {dropBusy ? 'Aktivoidaan…' : activeNow ? `📦 Arkku auki (${secsLeft}s)` : '📦 Aktivoi luuttiboksi nyt (!claim)'}
        </button>
        <a className="button-link" href={`${basePath}overlay/?preview=1&mode=drop`} target="_blank" rel="noopener noreferrer">
          Esikatsele arkku ↗
        </a>
        <a className="button-link" href={`${basePath}overlay/?obs=1&drops=1`} target="_blank" rel="noopener noreferrer">
          Avaa live OBS-lähde ↗
        </a>
      </div>
      {dropMessage && <p className="admin-notice" role="status">{dropMessage}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginTop: 10 }}>
        <label className="admin-field">
          <span>Ilmestymisväli (minuuttia): <b>{parsedInterval} min</b></span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              type="range"
              min={5}
              max={180}
              step={5}
              value={Math.min(180, parsedInterval)}
              onChange={e => { setScheduleMessage(''); setIntervalDraft(String(e.currentTarget.valueAsNumber)) }}
              style={{ flex: 1 }}
            />
            <input
              type="number"
              min={5}
              max={240}
              value={intervalText}
              onChange={e => { setScheduleMessage(''); setIntervalDraft(e.currentTarget.value) }}
              onBlur={() => { if (intervalDraft !== null) setIntervalDraft(String(parsedInterval)) }}
              style={{ width: 68 }}
            />
          </div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
            {[15, 30, 45, 60, 90].map(mins => (
              <button key={mins} type="button" onClick={() => { setScheduleMessage(''); setIntervalDraft(String(mins)) }} style={{ fontSize: 12, padding: '2px 7px' }}>
                {mins} min
              </button>
            ))}
          </div>
        </label>

        <label className="admin-field">
          <span>Ilmestymistodennäköisyys per jakso: <b>{parsedChance} %</b></span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              type="range"
              min={1}
              max={100}
              step={1}
              value={parsedChance}
              onChange={e => { setScheduleMessage(''); setChanceDraft(String(e.currentTarget.valueAsNumber)) }}
              style={{ flex: 1 }}
            />
            <input
              type="number"
              min={1}
              max={100}
              value={chanceText}
              onChange={e => { setScheduleMessage(''); setChanceDraft(e.currentTarget.value) }}
              onBlur={() => { if (chanceDraft !== null) setChanceDraft(String(parsedChance)) }}
              style={{ width: 68 }}
            />
          </div>
          <small style={{ color: '#c8b4dc' }}>
            Esim. {parsedInterval} min välein ja {parsedChance} % sänssillä arkku ilmestyy keskimäärin kerran {Math.round((parsedInterval * 100) / Math.max(1, parsedChance))} minuutissa.
          </small>
        </label>
      </div>

      <div className="admin-quick-bar" style={{ marginTop: 10 }}>
        <button type="button" className="primary" disabled={busy || !dirty} onClick={() => void saveSchedule()}>
          Tallenna luuttiboksin ajastus
        </button>
        {dirty && (
          <button type="button" disabled={busy} onClick={() => { setIntervalDraft(null); setChanceDraft(null); setScheduleMessage('') }}>
            Peru muutokset
          </button>
        )}
      </div>
      {scheduleMessage && <p className="admin-notice" role="status">{scheduleMessage}</p>}
    </article>
  )
}

export function AdminOverlayControls({ saved, revision, busy, onSave }: {
  saved?: OverlayRules
  revision?: number
  busy: boolean
  onSave: SaveRules
}) {
  const initial: OverlayRules = { ...DEFAULT_OVERLAY, ...saved }
  const [draft, setDraft] = useState<OverlayRules | null>(null)
  const current = draft ?? initial
  const dirty = Boolean(draft)

  function patch(changes: Partial<OverlayRules>) {
    setDraft(prev => ({ ...(prev ?? initial), ...changes }))
  }

  async function save() {
    if (!draft) return
    const { tableScale, tableOffsetX, tableOffsetY, dropAnchor, dropOffsetX, dropOffsetY, dropScale } = draft
    const ok = await onSave({ overlay: { tableScale, tableOffsetX, tableOffsetY, dropAnchor, dropOffsetX, dropOffsetY, dropScale } }, revision)
    if (ok) setDraft(null)
  }

  // Mini 16:9 preview box coordinates for table & drop alert
  const anchorPos: Record<OverlayAnchor, { left?: string; right?: string; top?: string; bottom?: string; tx?: string }> = {
    'top-right': { top: '6%', right: '5%' },
    'top-left': { top: '6%', left: '5%' },
    'top-center': { top: '6%', left: '50%', tx: '-50%' },
    'bottom-right': { bottom: '6%', right: '5%' },
    'bottom-left': { bottom: '6%', left: '5%' },
    'bottom-center': { bottom: '6%', left: '50%', tx: '-50%' },
  }
  const pos = anchorPos[current.dropAnchor]

  return (
    <section className="admin-section">
      <h2>OBS-overlay & Tuntilöytö-arkku</h2>
      <p>Säädä raidipöydän ja aarrearkun sijaintia, kokoa ja ilmestymisväliä. Muutokset tulevat voimaan heti tallennuksen jälkeen.</p>

      <LootboxScheduleCard saved={saved} revision={revision} busy={busy} onSave={onSave} />

      <div style={{
        position: 'relative',
        width: 'min(100%, 560px)',
        aspectRatio: '16 / 9',
        borderRadius: 12,
        border: '1px solid #594378',
        background: 'radial-gradient(ellipse at center, #251a38, #110b1b)',
        overflow: 'hidden',
        marginBlock: 12,
      }} aria-label="OBS 16:9 esikatselu">
        <div style={{
          position: 'absolute',
          inset: '12% 16%',
          borderRadius: 10,
          border: '2px dashed #c89bff',
          background: '#68449938',
          display: 'grid',
          placeItems: 'center',
          color: '#efe0ff',
          fontSize: 13,
          fontWeight: 700,
          transform: `translate(${current.tableOffsetX}%, ${current.tableOffsetY}%) scale(${current.tableScale})`,
          transformOrigin: 'center center',
        }}>
          Raidipöytä ({Math.round(current.tableScale * 100)}%)
        </div>
        <div style={{
          position: 'absolute',
          ...pos,
          width: '32%',
          aspectRatio: '100 / 42',
          borderRadius: 6,
          border: '2px solid #ffd47a',
          background: '#112a36e0',
          color: '#ffe9b0',
          fontSize: 11,
          fontWeight: 700,
          display: 'grid',
          placeItems: 'center',
          transform: `${pos.tx ? `translateX(${pos.tx}) ` : ''}translate(${current.dropOffsetX}%, ${current.dropOffsetY}%) scale(${current.dropScale})`,
        }}>
          📦 Arkku · !claim
        </div>
        <div style={{
          position: 'absolute',
          bottom: '4%',
          left: '4%',
          padding: '2px 8px',
          borderRadius: 999,
          background: '#1a1127d9',
          border: '1px solid #9e74bf',
          color: '#e8d4ff',
          fontSize: 10,
        }}>
          VALITSE KORTTI · 60s
        </div>
      </div>

      <div className="boss-grid" style={{ maxWidth: 820 }}>
        <article className="boss-card">
          <h3>Raidipöydän koko ja sijainti</h3>
          <label className="admin-field">
            <span>Koko: <b>{Math.round(current.tableScale * 100)} %</b></span>
            <input type="range" min={0.3} max={1.2} step={0.02} value={current.tableScale}
              onChange={e => patch({ tableScale: e.currentTarget.valueAsNumber })} />
          </label>
          <label className="admin-field">
            <span>Vaakasijainti (X): <b>{current.tableOffsetX} %</b></span>
            <input type="range" min={-50} max={50} step={1} value={current.tableOffsetX}
              onChange={e => patch({ tableOffsetX: e.currentTarget.valueAsNumber })} />
          </label>
          <label className="admin-field">
            <span>Pystysijainti (Y): <b>{current.tableOffsetY} %</b></span>
            <input type="range" min={-50} max={50} step={1} value={current.tableOffsetY}
              onChange={e => patch({ tableOffsetY: e.currentTarget.valueAsNumber })} />
          </label>
        </article>

        <article className="boss-card">
          <h3>Aarrearkun (!claim) sijainti</h3>
          <label className="admin-field">
            <span>Ankkuripaikka</span>
            <select value={current.dropAnchor} onChange={e => patch({ dropAnchor: e.currentTarget.value as OverlayAnchor })}>
              {ANCHOR_LABELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="admin-field">
            <span>Koko: <b>{Math.round(current.dropScale * 100)} %</b></span>
            <input type="range" min={0.5} max={1.5} step={0.05} value={current.dropScale}
              onChange={e => patch({ dropScale: e.currentTarget.valueAsNumber })} />
          </label>
          <label className="admin-field">
            <span>Hienosäätö X: <b>{current.dropOffsetX} %</b></span>
            <input type="range" min={-50} max={50} step={1} value={current.dropOffsetX}
              onChange={e => patch({ dropOffsetX: e.currentTarget.valueAsNumber })} />
          </label>
          <label className="admin-field">
            <span>Hienosäätö Y: <b>{current.dropOffsetY} %</b></span>
            <input type="range" min={-50} max={50} step={1} value={current.dropOffsetY}
              onChange={e => patch({ dropOffsetY: e.currentTarget.valueAsNumber })} />
          </label>
        </article>
      </div>

      <div className="admin-quick-bar" style={{ marginTop: 12 }}>
        <button type="button" className="primary" disabled={busy || !dirty} onClick={() => void save()}>
          Tallenna OBS-asetukset
        </button>
        <button type="button" disabled={busy} onClick={() => setDraft({ ...DEFAULT_OVERLAY, dropIntervalMinutes: current.dropIntervalMinutes, dropChancePercent: current.dropChancePercent })}>
          Palauta oletussijainnit
        </button>
      </div>
    </section>
  )
}
