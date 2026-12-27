import { useCallback, useEffect, useRef, useState } from 'react'
import { adminEndpointFetch, isBrowserLocalTable, tableUrl } from '../cards/practice'

type UpdateStatus = {
  state: 'idle' | 'running' | 'succeeded' | 'failed'
  message?: string
  commit?: string | null
  startedAt?: number | null
  finishedAt?: number | null
  log?: string
}

type ServerUpdateInfo = {
  katkoSeason?: { number: number; strategy: boolean } | null
  configured: boolean
  repo: string
  deployedCommit: string | null
  shortDeployed: string | null
  latest: { sha: string; shortSha: string; message: string; date: string | null } | null
  checkError: string | null
  updateAvailable: boolean
  running: boolean
  seasonChanging?: boolean
  status: UpdateStatus | null
}

const dateFormat = new Intl.DateTimeFormat('fi-FI', { dateStyle: 'short', timeStyle: 'short' })
const ONE_TIME_CMD = `curl -fsSL https://codeload.github.com/omaquu/pirstale/tar.gz/main | tar -xz -C /tmp && bash /tmp/pirstale-main/scripts/install-hp705-updater.sh && rm -rf /tmp/pirstale-main`

export function AdminServerUpdate({ onUpdated }: { onUpdated?: () => void }) {
  const [info, setInfo] = useState<ServerUpdateInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [katko, setKatko] = useState<boolean | null>(null)
  const [changing, setChanging] = useState(false)
  const [confirming, setConfirming] = useState<number | null>(null)
  const [confirmation, setConfirmation] = useState('')
  const [copied, setCopied] = useState(false)
  const polling = useRef(false)
  const prevRunning = useRef(false)
  const local = isBrowserLocalTable()

  const load = useCallback(async (check = false, silent = false) => {
    if (local) return
    if (!silent) { setLoading(true); confirmSeason(null) }
    try {
      const res = await adminEndpointFetch(`/api/workshop/table?server_update=1${check ? '&check=1' : ''}`)
      if (res.status === 401 || res.status === 403) {
        setError('Syötä ylläpitoavain (PIRSTALE_ADMIN_TOKEN) tarkistaaksesi tai päivittääksesi HP705-palvelimen.')
        return
      }
      if (res.status === 404 || !res.headers.get('content-type')?.includes('application/json')) {
        setError('HP705 ajaa vanhempaa API-versiota (tai paikallista kehityspalvelinta), jossa ei vielä ole Admin-päivittäjää. Aja alla oleva kertaluonteinen asennuskomento kerran Proxmox-konsolissa.')
        return
      }
      if (!res.ok) {
        setError(`Palvelimen tilan haku epäonnistui (HTTP ${res.status}).`)
        return
      }
      const data = await res.json() as Partial<ServerUpdateInfo>
      if (typeof data?.configured !== 'boolean') {
        setError('HP705 ajaa vielä aiempaa versiota. Aja kerran /usr/local/sbin/pirstale-update-hp705 (tai alla oleva asennuskomento) Proxmox-konsolissa, niin yhden napin päivitys aktivoituu.')
        return
      }
      setInfo(data as ServerUpdateInfo)
      const idle = !data.running && !data.seasonChanging
      polling.current = !idle
      const deploymentFinished = prevRunning.current && idle
      if (!data.seasonChanging) prevRunning.current = Boolean(data.running)
      if (idle) {
        const api = new URL(tableUrl, location.href)
        api.searchParams.set('drops', '1')
        const status = await fetch(api, {cache:'no-store', signal:AbortSignal.timeout(6000)})
          .then(r => r.ok ? r.json() : null).catch(() => null)
        setKatko(status ? status.katko43 === true : null)
      }
      setError('')
      if (deploymentFinished && data.status?.state === 'succeeded') {
        setNotice(data.status.message || 'HP705 päivitetty.')
        onUpdated?.()
      }
    } catch {
      if (!polling.current) setError('Yhteys palvelimeen katkesi.')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [local, onUpdated])

  useEffect(() => {
    void load(true)
  }, [load])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (polling.current) void load(false, true)
    }, 2500)
    return () => window.clearInterval(id)
  }, [load])

  async function triggerUpdate() {
    if (!window.confirm('Päivitetäänkö HP705-palvelin uusimpaan GitHub main -versioon? Uusi Kätkö korvaa vanhan. Palvelin ottaa SQLite-varmuuskopion ja käynnistyy uudelleen. Kausi ei vaihdu.')) {
      return
    }
    setStarting(true)
    setError('')
    setNotice('')
    try {
      const res = await adminEndpointFetch('/api/workshop/table?server_update=1', { method: 'POST' })
      const body = await res.json().catch(() => null) as { error?: string; ok?: boolean } | null
      if (!res.ok) {
        setError(body?.error ?? `Päivityksen käynnistys epäonnistui (HTTP ${res.status}).`)
        return
      }
      polling.current = true
      prevRunning.current = true
      setNotice('Päivitys käynnistetty! API käynnistyy hetken kuluttua uudelleen uuteen versioon…')
      window.setTimeout(() => void load(false, true), 1500)
    } catch {
      setError('Yhteysvirhe päivityksen käynnistyksessä.')
    } finally {
      setStarting(false)
    }
  }

  function confirmSeason(number: number | null) {
    setConfirming(number)
    setConfirmation('')
  }

  async function startSeason(expected: number) {
    if (busy || confirming !== expected || confirmation !== `VAIHDA ${expected}`) return
    setChanging(true)
    setNotice('')
    setError('')
    confirmSeason(null)
    let failure = ''
    try {
      const res = await adminEndpointFetch('/api/workshop/table?admin_katko_season=1', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({expected, confirmation}), signal:AbortSignal.timeout(90000),
      })
      const result = await res.json()
      if (res.ok && result.number === expected + 1 && result.strategy === true) {
        setNotice(`Kätkö 2.0 · Kausi ${result.number} alkoi kaikille. Avaa Kätkö uudelleen ja valitse kaksi sankaria.`)
      } else {
        failure = result.error || 'Tarkista kausinumero ennen uutta yritystä.'
      }
    } catch {
      failure = 'Vahvistusta ei saatu. Tarkista nykyinen kausi ennen uutta yritystä.'
    } finally {
      setInfo(null)
      await load()
      if (failure) setError(failure)
      setChanging(false)
    }
  }

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(ONE_TIME_CMD)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch { /* ignore */ }
  }

  if (local) {
    return (
      <section className="admin-section">
        <h2>Palvelin (HP705)</h2>
        <p>Olet paikallisessa selaintilassa. HP705-palvelimen päivitys on käytettävissä julkaistussa ylläpitonäkymässä.</p>
      </section>
    )
  }

  const season = info?.katkoSeason
  const seasonChanging = changing || Boolean(info?.seasonChanging)
  const busy = seasonChanging || loading || starting || Boolean(info?.running)
  const host = new URL(tableUrl, location.origin).host

  return (
    <section className="admin-section">
      <h2>HP705-palvelimen päivitys ({host})</h2>
      <p>Päivittää HP705:n suoraan GitHubin <code>omaquu/pirstale</code>-haaran <code>main</code> uusimpaan versioon ilman SSH-yhteyttä. Ennen vaihtoa otetaan automaattinen SQLite-varmuuskopio ja ajetaan testit.</p>

      {info && !info.running && !seasonChanging && <p role="status">Kätkö: {katko === null ? 'tilaa ei voitu tarkistaa' : katko ? 'käytössä' : 'ei käytössä · tarkista päivitys ja huoltoasetus'}</p>}
      {error && <p className="admin-notice" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      {info && (
        <div className="boss-stats-grid" style={{ maxWidth: 680 }}>
          <div>
            <span>HP705 käytössä oleva versio</span>
            <b><code>{info.shortDeployed ?? 'tuntematon'}</code></b>
          </div>
          <div>
            <span>GitHub main (uusin)</span>
            <b>{info.latest ? <><code>{info.latest.shortSha}</code> · {info.latest.message}</> : (info.checkError ?? 'Ei tarkistettu')}</b>
          </div>
          <div>
            <span>Päivityksen tila</span>
            <b>
              {info.running ? 'Päivitetään…'
                : info.status?.state === 'succeeded' ? 'OK · ' + (info.status.message ?? 'Päivitetty')
                : info.status?.state === 'failed' ? 'Virhe · ' + (info.status.message ?? 'Epäonnistui')
                : info.updateAvailable ? 'Päivitys saatavilla' : 'Ajan tasalla'}
            </b>
          </div>
          <div>
            <span>Viimeisin päivitys</span>
            <b>{info.status?.finishedAt ? dateFormat.format(info.status.finishedAt) : '–'}</b>
          </div>
        </div>
      )}

      <div className="admin-quick-bar">
        <button type="button" disabled={loading || starting || changing} onClick={() => void load(true)}>
          {loading ? 'Tarkistetaan…' : 'Tarkista päivitykset'}
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy || !info?.configured || confirming !== null}
          onClick={() => void triggerUpdate()}
        >
          {info?.running || starting ? 'Päivitetään HP705…' : '⬇ Päivitä HP705 uusimpaan versioon'}
        </button>
      </div>

      {seasonChanging && <p role="status">Varmistetaan tietokanta ja vaihdetaan Kätkön kausi…</p>}
      {info && !info.running && !changing && (
        <section className="boss-card" style={{ maxWidth: 780 }} aria-label="Kätkön kaudenvaihto">
          <h3>Kätkön kausi</h3>
          {!season ? <p>{katko === false ? 'Kätkö ei ole käytössä.' : 'Päivitä HP705 ensin. Tavallinen päivitys ei vaihda kautta.'}</p> : <>
            <p>Nykyinen kausi: <strong>{season.number} · {season.strategy ? 'Kätkö 2.0' : 'Klassinen'}</strong></p>
            <p>Kaikki aloittavat uudesta T1-kylästä ja valitsevat sankarit uudelleen. Vanhat resurssit, rakennukset ja tuotanto jäävät arkistoon. Kortit, tähdet, pakat ja tilikulta säilyvät.</p>
            <p>Palvelin ottaa ensin varmuuskopion. Tee vaihto raidien välissä.</p>
            {confirming !== season.number ? (
              <button type="button" disabled={busy || !!error} onClick={() => confirmSeason(season.number)}>Aloita uusi Kätkö 2.0 -kausi</button>
            ) : <>
              <label>Kirjoita <strong>VAIHDA {season.number}</strong> vahvistaaksesi vaihdon kaikille pelaajille.{' '}
                <input aria-label="Kaudenvaihdon vahvistus" autoComplete="off" value={confirmation} onChange={e => setConfirmation(e.target.value)} />
              </label>
              <div className="admin-quick-bar">
                <button type="button" onClick={() => confirmSeason(null)}>Peruuta</button>
                <button type="button" disabled={busy || !!error || confirmation !== `VAIHDA ${season.number}`} onClick={() => void startSeason(season.number)}>Vahvista kausi {season.number + 1} kaikille</button>
              </div>
            </>}
          </>}
        </section>
      )}

      {!changing && (!info || !info.configured) && (
        <div className="boss-card" style={{ maxWidth: 780 }}>
          <h3>Kertaluonteinen käyttöönotto HP705:llä</h3>
          <p>Jotta Admin-paneeli voi päivittää HP705:n jatkossa yhdellä napilla ilman SSH:ta, aja tämä komento <strong>yhden kerran</strong> Proxmoxin <code>pirstale</code>-konsolissa (root):</p>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', background: '#120c1c', padding: 10, borderRadius: 8, fontSize: 12 }}>{ONE_TIME_CMD}</pre>
          <div>
            <button type="button" onClick={() => void copyCommand()}>{copied ? 'Kopioitu!' : 'Kopioi asennuskomento'}</button>
          </div>
        </div>
      )}

      {info?.status?.log && (
        <details style={{ maxWidth: 780 }}>
          <summary>Viimeisimmän päivityksen loki</summary>
          <pre style={{ whiteSpace: 'pre-wrap', background: '#120c1c', padding: 10, borderRadius: 8, fontSize: 11.5, maxHeight: 320, overflow: 'auto' }}>
            {info.status.log}
          </pre>
        </details>
      )}
    </section>
  )
}