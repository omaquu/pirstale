import { useState } from 'react'
import { adminEndpointFetch } from '../cards/practice'
import type { OverlayAnchor, OverlayRules, SaveRules } from './rules'

const DEFAULT_OVERLAY: OverlayRules = {
  tableScale: 1,
  tableOffsetX: 0,
  tableOffsetY: 0,
  dropAnchor: 'top-right',
  dropOffsetX: 0,
  dropOffsetY: 0,
  dropScale: 1,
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

export function AdminOverlayControls({ saved, revision, busy, onSave }: {
  saved?: OverlayRules
  revision?: number
  busy: boolean
  onSave: SaveRules
}) {
  const initial: OverlayRules = { ...DEFAULT_OVERLAY, ...saved }
  const [draft, setDraft] = useState<OverlayRules | null>(null)
  const [dropBusy, setDropBusy] = useState(false)
  const [dropMessage, setDropMessage] = useState('')
  const current = draft ?? initial
  const dirty = Boolean(draft)

  function patch(changes: Partial<OverlayRules>) {
    setDraft(prev => ({ ...(prev ?? initial), ...changes }))
  }

  async function save() {
    if (!draft) return
    const ok = await onSave({ overlay: draft }, revision)
    if (ok) setDraft(null)
  }

  async function triggerLootbox() {
    setDropBusy(true)
    setDropMessage('')
    try {
      const res = await adminEndpointFetch('/api/admin/drop', { method: 'POST' })
      const body = await res.json().catch(() => null) as { ok?: boolean; error?: string } | null
      if (!res.ok) {
        setDropMessage(body?.error ?? (res.status === 403 ? 'Syötä ylläpitoavain (PIRSTALE_ADMIN_TOKEN).' : `Luuttiboksin käynnistys epäonnistui (${res.status}).`))
      } else {
        setDropMessage('Aarrearkku aktivoitu! Osallistumisaika !claim (2 min) käynnistyi OBS-overlayssa.')
      }
    } catch {
      setDropMessage('Yhteysvirhe palvelimeen.')
    } finally {
      setDropBusy(false)
    }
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
      <p>Säädä raidipöydän ja tunnin välein ilmestyvän aarrearkun sijaintia ja kokoa OBS-näkymässä. Muutokset tulevat voimaan heti tallennuksen jälkeen.</p>

      <div className="admin-quick-bar">
        <button type="button" className="primary" disabled={dropBusy} onClick={() => void triggerLootbox()}>
          {dropBusy ? 'Aktivoidaan…' : '📦 Aktivoi luuttiboksi nyt (!claim)'}
        </button>
        <a className="button-link" href={`${basePath}overlay/?preview=1&mode=drop`} target="_blank" rel="noopener noreferrer">
          Esikatsele arkku ↗
        </a>
        <a className="button-link" href={`${basePath}overlay/?obs=1&drops=1`} target="_blank" rel="noopener noreferrer">
          Avaa live OBS-lähde ↗
        </a>
      </div>
      {dropMessage && <p className="admin-notice" role="status">{dropMessage}</p>}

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
        <button type="button" disabled={busy} onClick={() => setDraft({ ...DEFAULT_OVERLAY })}>
          Palauta oletussijainnit
        </button>
      </div>
    </section>
  )
}
