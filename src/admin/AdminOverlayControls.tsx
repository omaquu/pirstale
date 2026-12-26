import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { adminEndpointFetch, isBrowserLocalTable, tableUrl } from '../cards/practice'
import { getDevRenderSettings, readRaidRenderProfileChanges } from '../overlay/devRenderSettings'
import type { OverlayAnchor, OverlayHudRules, OverlayRules, SaveRules } from './rules'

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
  dropClaimSeconds: 120,
  dropUsvavalaPercent: 5,
  dropArsenalPercent: 5,
  dropEquipmentPercent: 5,
  clawAnchor: 'bottom-left',
  clawOffsetX: 0,
  clawOffsetY: 0,
  clawScale: 1,
  wheelAnchor: 'bottom-right',
  wheelOffsetX: 0,
  wheelOffsetY: 0,
  wheelScale: 1,
  hideTableBossHp: false,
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
  changedAt?: number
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
    const body = isJson ? (await res.json().catch(() => null) as { ok?: boolean; error?: string; drop?: LiveDropStatus; chatProviders?: string[] } | null) : null
    if (!isJson && res.ok) {
      return { ok: false, message: 'Palvelin ei vastannut API-rajapinnasta (tarkista API-osoite tai päivitä HP705).' }
    }
    if (!res.ok) {
      if (res.status === 403) return { ok: false, message: 'Syötä ylläpitoavain (PIRSTALE_ADMIN_TOKEN) ennen aktivointia.' }
      if (res.status === 404) return { ok: false, message: 'Luuttiboksin käynnistysreittiä ei löytynyt palvelimelta — päivitä HP705.' }
      return { ok: false, message: body?.error ?? `Luuttiboksin käynnistys epäonnistui (HTTP ${res.status}).` }
    }
    const chats = body?.chatProviders?.length ? ` (${body.chatProviders.join(' & ')})` : ' (huom. ei yhdistettyä chattibottia — yhdistä Twitch/Kick yllä)'
    const secs = body?.drop?.changedAt ? Math.max(1, Math.round((body.drop.endsAt - body.drop.changedAt) / 1000)) : 120
    const durLabel = secs % 60 === 0 ? `${secs / 60} min` : `${secs} s`
    return {
      ok: true,
      message: `Korttipakkajako aktivoitu! Nopanheittoaika !roll (${durLabel}) käynnistyi OBS-overlayssa${chats}.`,
      drop: body?.drop ?? null,
    }
  } catch (err) {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : ''
    return { ok: false, message: `Yhteysvirhe palvelimeen${detail}. Tarkista että HP705 on käynnissä ja päivitetty.` }
  }
}

type BotProvider = 'twitch' | 'kick'
type BotStatus = {
  redirect: string
  messagesEnabled?: boolean
  twitch: { available: boolean; connected: boolean; listening: boolean; messagesEnabled?: boolean; login: string | null; channel?: string | null; clientId: string | null; authorize: string; scope: string }
  kick: {
    available: boolean
    connected: boolean
    listening: boolean
    subscriptionError?: string | null
    lastWebhookAt?: number | null
    lastDropReason?: string | null
    lastCommand?: string | null
    messagesEnabled?: boolean
    name: string | null
    channelId?: number | null
    channelSetting?: string
    clientId: string | null
    authorize: string
    scope: string
  }
}
const BOT_PENDING_KEY = 'pirstale.chatbot.pending'
const BOT_ENDPOINT = '/api/workshop/table?chat_bot=1'

async function botCall(init?: RequestInit): Promise<{ ok: boolean; body: any }> {
  try {
    const res = await adminEndpointFetch(BOT_ENDPOINT, init)
    const body = res.headers.get('content-type')?.includes('application/json') ? await res.json().catch(() => null) : null
    if (res.status === 403) return { ok: false, body: { error: 'Syötä ylläpitoavain (PIRSTALE_ADMIN_TOKEN) ensin.' } }
    if (!body) return { ok: false, body: { error: 'Palvelin ei tue chattibotin kirjautumista vielä — päivitä HP705 "Palvelin (HP705)" -välilehdeltä.' } }
    return { ok: res.ok, body }
  } catch {
    return { ok: false, body: { error: 'Yhteysvirhe palvelimeen.' } }
  }
}

export function ChatBotCard() {
  const [status, setStatus] = useState<BotStatus | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [twLogin, setTwLogin] = useState<string | null>(null)
  const [kickId, setKickId] = useState<string | null>(null)

  async function load() {
    if (isBrowserLocalTable()) return
    const res = await botCall()
    if (res.ok) setStatus(res.body as BotStatus)
    else setMessage(res.body?.error ?? '')
  }

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const code = params.get('chat_code')
    const state = params.get('chat_state') ?? ''
    const error = params.get('chat_error')
    if (code || error) {
      const clean = new URL(location.href)
      for (const k of ['chat_code', 'chat_state', 'chat_error']) clean.searchParams.delete(k)
      history.replaceState(null, '', clean)
      let pending: { state: string; verifier: string; provider: BotProvider } | null = null
      try { pending = JSON.parse(sessionStorage.getItem(BOT_PENDING_KEY) ?? 'null') } catch { /* ignore */ }
      sessionStorage.removeItem(BOT_PENDING_KEY)
      if (error || !code || !pending || pending.state !== state) {
        setMessage('Chattibotin kirjautuminen keskeytyi. Yritä uudelleen.')
      } else {
        setBusy(true)
        void botCall({ method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'connect', provider: pending.provider, code, verifier: pending.verifier }) })
          .then(res => {
            if (res.ok) { setStatus(res.body.status); setMessage(`${pending!.provider === 'twitch' ? 'Twitch' : 'Kick'}-chattibotti yhdistetty! Paina "Lähetä testiviesti".`) }
            else setMessage(res.body?.error ?? 'Yhdistäminen epäonnistui.')
          }).finally(() => setBusy(false))
        return
      }
    }
    void load()
  }, [])

  async function connect(provider: BotProvider) {
    if (!status) return
    const info = status[provider]
    if (!info.available || !info.clientId) { setMessage('OAuth-avaimet puuttuvat HP705:n asetuksista.'); return }
    const verifier = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
    const challenge = btoa(String.fromCharCode(...digest)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
    const state = 'chatbot:' + crypto.randomUUID()
    sessionStorage.setItem(BOT_PENDING_KEY, JSON.stringify({ state, verifier, provider }))
    const params = new URLSearchParams({
      client_id: info.clientId, redirect_uri: status.redirect, response_type: 'code', scope: info.scope,
      state, code_challenge_method: 'S256', code_challenge: challenge,
      ...(provider === 'twitch' ? { force_verify: 'true' } : {}),
    })
    location.assign(info.authorize + '?' + params)
  }

  async function saveChannel() {
    setBusy(true)
    const res = await botCall({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      action: 'channel', twitchLogin: twLogin ?? (status as any)?.twitch.channelSetting ?? '', kickId: kickId ?? status?.kick.channelSetting ?? '' }) })
    if (res.body?.status) { setStatus(res.body.status); setTwLogin(null); setKickId(null) }
    setMessage(res.ok ? 'Kanavat tallennettu.' : res.body?.error ?? '')
    setBusy(false)
  }

  async function toggleMessages(provider: BotProvider, enabled: boolean) {
    setBusy(true)
    const label = provider === 'twitch' ? 'Twitch' : 'Kick'
    const res = await botCall({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'messages', provider, enabled }),
    })
    if (res.body?.status) setStatus(res.body.status)
    setMessage(res.ok
      ? (enabled ? `${label}-botin chat-viestit otettu käyttöön.` : `${label}-botin chat-viestit pois käytöstä (komennot toimivat silti).`)
      : (res.body?.error ?? 'Asetuksen tallennus epäonnistui.'))
    setBusy(false)
  }

  async function act(action: 'disconnect' | 'test' | 'resubscribe', provider?: BotProvider) {
    setBusy(true)
    const res = await botCall({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, provider: provider ?? 'both' }) })
    if (res.body?.status) setStatus(res.body.status)
    if (action === 'test') {
      const r = res.body?.results as Record<string, { ok: boolean; error?: string }> | undefined
      setMessage(r ? Object.entries(r).map(([k, v]) => `${k}: ${v.ok ? 'viesti lähti chattiin ✔' : v.error}`).join(' · ') : res.body?.error ?? '')
    } else if (action === 'resubscribe') {
      setMessage(res.body?.ok ? 'Kick-webhook-kuuntelu aktivoitu ✔ (!join, !claim, komennot).' : (res.body?.error ?? 'Kick-webhook-tilaus epäonnistui.'))
    } else setMessage(res.ok ? 'Chattibotti irrotettu.' : res.body?.error ?? '')
    setBusy(false)
  }

  const rows: [BotProvider, string, string | null | undefined][] = status ? [
    ['twitch', 'Twitch', status.twitch.login],
    ['kick', 'Kick', status.kick.name],
  ] : []

  return (
    <article className="boss-card" style={{ marginBottom: 14 }}>
      <div className="boss-card-head">
        <div>
          <h2>🤖 Chattibotti (Twitch & Kick)</h2>
          <small>Kirjaudu botti-tilillä (voi olla moderaattori, ei tarvitse olla kanavan omistaja): botti lähettää arkku-/!join-viestit chattiin ja kuuntelee !claim / !join. Ei tarvitse SSH:ta.</small>
        </div>
      </div>
      <div className="admin-quick-bar" style={{ marginTop: 10, flexWrap: 'wrap', gap: 14 }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}>
          <input
            type="checkbox"
            disabled={busy || !status}
            checked={status?.twitch.messagesEnabled !== false}
            onChange={e => void toggleMessages('twitch', e.currentTarget.checked)}
          />
          💬 Twitch-chat viestit {status?.twitch.messagesEnabled === false ? '(mykistetty)' : ''}
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}>
          <input
            type="checkbox"
            disabled={busy || !status}
            checked={status?.kick.messagesEnabled !== false}
            onChange={e => void toggleMessages('kick', e.currentTarget.checked)}
          />
          💬 Kick-chat viestit {status?.kick.messagesEnabled === false ? '(mykistetty)' : ''}
        </label>
      </div>
      <div className="admin-quick-bar" style={{ marginTop: 8, flexWrap: 'wrap' }}>
        {rows.map(([provider, label, who]) => {
          const info = status![provider]
          return (
            <span key={provider} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <b>{label}:</b>
              {info.connected ? <span className="pill-active">Yhdistetty · {who}{provider === 'twitch' && status!.twitch.channel && status!.twitch.channel !== who ? ` → kanava ${status!.twitch.channel}` : ''}{provider === 'kick' ? (info.listening ? ' · 🎧 kuuntelee' : ' · ⚠️ ei webhook-tilausta') : ''}</span> : <span className="pill-subtle">{info.available ? 'Ei yhdistetty' : 'Avaimet puuttuvat'}</span>}
              {provider === 'kick' && info.connected && (
                <button type="button" disabled={busy} onClick={() => void act('resubscribe', 'kick')}>Aktivoi kuuntelu</button>
              )}
              <button type="button" className="primary" disabled={busy || !info.available} onClick={() => void connect(provider)}>
                {info.connected ? 'Kirjaudu uudelleen' : `Kirjaudu ${label}illä`}
              </button>
              {info.connected && <button type="button" disabled={busy} onClick={() => void act('disconnect', provider)}>Irrota</button>}
            </span>
          )
        })}
        <button type="button" disabled={busy || !status || (!status.twitch.connected && !status.kick.connected)} onClick={() => void act('test')}>
          Lähetä testiviesti chattiin
        </button>
      </div>
      {status && (
        <div className="admin-quick-bar" style={{ marginTop: 8, flexWrap: 'wrap' }}>
          <label>Twitch-kanavan nimi (jonne botti kirjoittaa):{' '}
            <input value={twLogin ?? (status.twitch as any).channelSetting ?? ''} placeholder="esim. omaquu" onChange={e => setTwLogin(e.currentTarget.value)} style={{ width: 140 }} />
          </label>
          <label>Kick-kanavan ID (numero):{' '}
            <input value={kickId ?? status.kick.channelSetting ?? ''} placeholder="tyhjä = botin oma" onChange={e => setKickId(e.currentTarget.value)} style={{ width: 120 }} />
          </label>
          <button type="button" disabled={busy || (twLogin === null && kickId === null)} onClick={() => void saveChannel()}>Tallenna kanavat</button>
        </div>
      )}
      {status && <small style={{ color: '#c8b4dc' }}>Kick: chattikomennot (!roll, !join, !claim, !boss, !open) vaativat Kick-sovelluksen Webhook-osoitteeksi <code>https://pirstale-api.omaquu.com/api/workshop/table?kick_webhook=1</code> (myös <code>/api/chat/kick</code> toimii). Redirect-osoite molemmissa: <code>{status.redirect}</code></small>}
      {status?.kick.connected && (
        <small style={{ display: 'block', marginTop: 4, color: status.kick.subscriptionError || status.kick.lastDropReason ? '#ffb4b4' : status.kick.listening ? '#9ee7c5' : '#ffd89a' }}>
          Kick-tila: {status.kick.subscriptionError ? `Webhook-tilausvirhe: ${status.kick.subscriptionError}` : status.kick.listening ? `Webhook-tilaus aktiivinen (kanava ${status.kick.channelId ?? '?'})` : 'Ei webhook-tilausta'}
          {status.kick.lastWebhookAt ? ` · viimeisin webhook ${new Date(status.kick.lastWebhookAt).toLocaleTimeString('fi-FI')}` : ' · ei vielä saapuneita webhookeja'}
          {status.kick.lastCommand ? ` · viimeisin: ${status.kick.lastCommand}` : ''}
          {status.kick.lastDropReason ? ` · ohitettu: ${status.kick.lastDropReason}` : ''}
        </small>
      )}
      {message && <p className="admin-notice" role="status">{message}</p>}
    </article>
  )
}

export function LootboxScheduleCard({ saved, revision, busy, onSave }: {
  saved?: OverlayRules
  revision?: number
  busy: boolean
  onSave: SaveRules
}) {
  const intervalSaved = saved?.dropIntervalMinutes ?? 60
  const chanceSaved = saved?.dropChancePercent ?? 100
  const claimSaved = saved?.dropClaimSeconds ?? 120
  const usvaSaved = saved?.dropUsvavalaPercent ?? 5
  const arsenalSaved = saved?.dropArsenalPercent ?? 5
  const equipSaved = saved?.dropEquipmentPercent ?? 5
  const [intervalDraft, setIntervalDraft] = useState<string | null>(null)
  const [chanceDraft, setChanceDraft] = useState<string | null>(null)
  const [claimDraft, setClaimDraft] = useState<string | null>(null)
  const [usvaDraft, setUsvaDraft] = useState<string | null>(null)
  const [arsenalDraft, setArsenalDraft] = useState<string | null>(null)
  const [equipDraft, setEquipDraft] = useState<string | null>(null)
  const [dropBusy, setDropBusy] = useState(false)
  const [dropMessage, setDropMessage] = useState('')
  const [scheduleMessage, setScheduleMessage] = useState('')
  const [liveDrop, setLiveDrop] = useState<LiveDropStatus>(null)
  const [nowMs, setNowMs] = useState(Date.now)

  const clampPct = (draft: string | null, fallback: number) => {
    if (draft === null) return fallback
    const num = Number(draft)
    return Number.isFinite(num) ? Math.round(Math.max(0, Math.min(100, num))) : fallback
  }
  const parsedInterval = intervalDraft === null ? intervalSaved : Math.round(Math.max(5, Math.min(240, Number(intervalDraft) || intervalSaved)))
  const parsedChance = chanceDraft === null ? chanceSaved : Math.round(Math.max(1, Math.min(100, Number(chanceDraft) || chanceSaved)))
  const parsedClaim = claimDraft === null ? claimSaved : Math.round(Math.max(15, Math.min(600, Number(claimDraft) || claimSaved)))
  const rawUsva = clampPct(usvaDraft, usvaSaved)
  const rawArsenal = clampPct(arsenalDraft, arsenalSaved)
  const rawEquip = clampPct(equipDraft, equipSaved)
  const rawPackSum = rawUsva + rawArsenal + rawEquip
  const rateScale = rawPackSum > 100 ? 100 / rawPackSum : 1
  const parsedUsva = Math.floor(rawUsva * rateScale)
  const parsedArsenal = Math.floor(rawArsenal * rateScale)
  const parsedEquip = Math.floor(rawEquip * rateScale)
  const coinPercent = Math.max(0, 100 - (parsedUsva + parsedArsenal + parsedEquip))

  const intervalText = intervalDraft ?? String(intervalSaved)
  const chanceText = chanceDraft ?? String(chanceSaved)
  const claimText = claimDraft ?? String(claimSaved)
  const usvaText = usvaDraft ?? String(usvaSaved)
  const arsenalText = arsenalDraft ?? String(arsenalSaved)
  const equipText = equipDraft ?? String(equipSaved)
  const dirty = intervalDraft !== null || chanceDraft !== null || claimDraft !== null
    || usvaDraft !== null || arsenalDraft !== null || equipDraft !== null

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
        dropClaimSeconds: parsedClaim,
        dropUsvavalaPercent: parsedUsva,
        dropArsenalPercent: parsedArsenal,
        dropEquipmentPercent: parsedEquip,
      } as OverlayRules,
    }, revision)
    if (ok) {
      setIntervalDraft(null)
      setChanceDraft(null)
      setClaimDraft(null)
      setUsvaDraft(null)
      setArsenalDraft(null)
      setEquipDraft(null)
      if (saved && saved.dropIntervalMinutes === undefined) {
        setScheduleMessage('Tallennettu, mutta HP705 ei vielä tue ajastusasetuksia — päivitä HP705 ensin "Palvelin (HP705)" -välilehdeltä.')
      } else {
        setScheduleMessage(`Luuttiboksin asetukset tallennettu (${parsedInterval} min · ${parsedChance} % · !claim ${parsedClaim} s · Dropit: 🪙${coinPercent}% / ✨${parsedUsva}% / ⚔️${parsedArsenal}% / 🛡️${parsedEquip}%).`)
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
          <h2>🎲 Korttipakkajako (!roll)</h2>
          <small>
            Painotukset: ⚔️ Arsenal ({parsedArsenal}) · 🛡️ Equipment ({parsedEquip}) · ✨ Usvavala ({parsedUsva}) · {parsedClaim} s !roll — korkein noppa (1–100) voittaa paketin!
          </small>
        </div>
        <div className="boss-card-pills">
          {activeNow ? (
            <span className="pill-active">
              Käynnissä · {secsLeft}s · {liveDrop.entries} heittoa
            </span>
          ) : (
            <span className="pill-subtle">
              Ajastus: {parsedInterval} min · {parsedChance} % · !roll {parsedClaim} s
            </span>
          )}
        </div>
      </div>

      <div className="admin-quick-bar" style={{ marginTop: 10 }}>
        <button type="button" className="primary" disabled={dropBusy || Boolean(activeNow)} onClick={() => void trigger()}>
          {dropBusy ? 'Aktivoidaan…' : activeNow ? `🎲 !roll auki (${secsLeft}s)` : '🎲 Aktivoi korttipakkajako nyt (!roll)'}
        </button>
        <a className="button-link" href={`${basePath}overlay/?preview=1&mode=drop`} target="_blank" rel="noopener noreferrer">
          Esikatsele !roll-jako ↗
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

        <label className="admin-field">
          <span>!claim-kestoaika (sekuntia): <b>{parsedClaim} s</b></span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              type="range"
              min={15}
              max={300}
              step={5}
              value={Math.min(300, parsedClaim)}
              onChange={e => { setScheduleMessage(''); setClaimDraft(String(e.currentTarget.valueAsNumber)) }}
              style={{ flex: 1 }}
            />
            <input
              type="number"
              min={15}
              max={600}
              value={claimText}
              onChange={e => { setScheduleMessage(''); setClaimDraft(e.currentTarget.value) }}
              onBlur={() => { if (claimDraft !== null) setClaimDraft(String(parsedClaim)) }}
              style={{ width: 68 }}
            />
          </div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
            {[30, 60, 90, 120, 180, 300].map(secs => (
              <button key={secs} type="button" onClick={() => { setScheduleMessage(''); setClaimDraft(String(secs)) }} style={{ fontSize: 12, padding: '2px 7px' }}>
                {secs >= 60 && secs % 60 === 0 ? `${secs / 60} min` : `${secs} s`}
              </button>
            ))}
          </div>
        </label>
      </div>

      <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <strong>🎲 Luuttiboksin drop-ratet (yhteensä 100 %)</strong>
          <span className="pill-subtle">
            🪙 1 kolikko (jaettuna): <b>{coinPercent} %</b>
            {rawPackSum > 100 ? ' (skaalattu 100 %:iin)' : ''}
          </span>
        </div>
        <div
          aria-label="Drop-jakauma"
          style={{ display: 'flex', height: 10, borderRadius: 999, overflow: 'hidden', background: '#171022', marginBottom: 10, border: '1px solid rgba(255,255,255,0.14)' }}
        >
          {parsedUsva > 0 && <div style={{ width: `${parsedUsva}%`, background: '#b87cff' }} title={`Usvavala ${parsedUsva} %`} />}
          {parsedArsenal > 0 && <div style={{ width: `${parsedArsenal}%`, background: '#f08b57' }} title={`Arsenal ${parsedArsenal} %`} />}
          {parsedEquip > 0 && <div style={{ width: `${parsedEquip}%`, background: '#5cd1b8' }} title={`Equipment ${parsedEquip} %`} />}
          {coinPercent > 0 && <div style={{ width: `${coinPercent}%`, background: '#f5cb66' }} title={`1 kolikko ${coinPercent} %`} />}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          <label className="admin-field">
            <span>✨ Usvavala-hahmopakka: <b>{parsedUsva} %</b></span>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={rawUsva}
                onChange={e => { setScheduleMessage(''); setUsvaDraft(String(e.currentTarget.valueAsNumber)) }}
                style={{ flex: 1 }}
              />
              <input
                type="number"
                min={0}
                max={100}
                value={usvaText}
                onChange={e => { setScheduleMessage(''); setUsvaDraft(e.currentTarget.value) }}
                onBlur={() => { if (usvaDraft !== null) setUsvaDraft(String(rawUsva)) }}
                style={{ width: 64 }}
              />
            </div>
          </label>
          <label className="admin-field">
            <span>⚔️ Arsenal-asepakka: <b>{parsedArsenal} %</b></span>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={rawArsenal}
                onChange={e => { setScheduleMessage(''); setArsenalDraft(String(e.currentTarget.valueAsNumber)) }}
                style={{ flex: 1 }}
              />
              <input
                type="number"
                min={0}
                max={100}
                value={arsenalText}
                onChange={e => { setScheduleMessage(''); setArsenalDraft(e.currentTarget.value) }}
                onBlur={() => { if (arsenalDraft !== null) setArsenalDraft(String(rawArsenal)) }}
                style={{ width: 64 }}
              />
            </div>
          </label>
          <label className="admin-field">
            <span>🛡️ Equipment-varustepakka: <b>{parsedEquip} %</b></span>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={rawEquip}
                onChange={e => { setScheduleMessage(''); setEquipDraft(String(e.currentTarget.valueAsNumber)) }}
                style={{ flex: 1 }}
              />
              <input
                type="number"
                min={0}
                max={100}
                value={equipText}
                onChange={e => { setScheduleMessage(''); setEquipDraft(e.currentTarget.value) }}
                onBlur={() => { if (equipDraft !== null) setEquipDraft(String(rawEquip)) }}
                style={{ width: 64 }}
              />
            </div>
          </label>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          <button type="button" style={{ fontSize: 12, padding: '3px 8px' }} onClick={() => { setScheduleMessage(''); setUsvaDraft('5'); setArsenalDraft('5'); setEquipDraft('5') }}>
            Oletus (85 / 5 / 5 / 5)
          </button>
          <button type="button" style={{ fontSize: 12, padding: '3px 8px' }} onClick={() => { setScheduleMessage(''); setUsvaDraft('15'); setArsenalDraft('15'); setEquipDraft('15') }}>
            Juhla-dropit (55 / 15 / 15 / 15)
          </button>
          <button type="button" style={{ fontSize: 12, padding: '3px 8px' }} onClick={() => { setScheduleMessage(''); setUsvaDraft('34'); setArsenalDraft('33'); setEquipDraft('33') }}>
            100 % Pakka (0 / 34 / 33 / 33)
          </button>
        </div>
      </div>

      <div className="admin-quick-bar" style={{ marginTop: 10 }}>
        <button type="button" className="primary" disabled={busy || !dirty} onClick={() => void saveSchedule()}>
          Tallenna luuttiboksin asetukset
        </button>
        {dirty && (
          <button type="button" disabled={busy} onClick={() => { setIntervalDraft(null); setChanceDraft(null); setClaimDraft(null); setUsvaDraft(null); setArsenalDraft(null); setEquipDraft(null); setScheduleMessage('') }}>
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
  const [hudNotice, setHudNotice] = useState('')
  const [chestBusy, setChestBusy] = useState(false)
  const [chestNotice, setChestNotice] = useState('')
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const previewBoxRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<{
    kind: 'table' | 'drop' | 'claw' | 'wheel' | 'bossBar' | 'deck' | 'bossCard'
    startX: number
    startY: number
    initX: number
    initY: number
    boxW: number
    boxH: number
  } | null>(null)
  const current = draft ?? initial
  const dirty = Boolean(draft)
  const rawHud: OverlayHudRules = current.hud ?? {
    overlayBossBarEnabled: false,
    overlayBossBarAnchor: 'bottom-center',
    overlayBossBarOffsetX: 0,
    overlayBossBarOffsetY: 0,
    overlayBossBarScale: 0.78,
    overlayDeckEnabled: false,
    overlayDeckLayout: 'row',
    overlayDeckDirection: 'right',
    overlayDeckOverlap: 53,
    overlayActiveCardOnBossBar: false,
    overlayDeckAnchor: 'bottom-left',
    overlayDeckOffsetX: 0,
    overlayDeckOffsetY: 0,
    overlayDeckScale: 0.88,
    overlayDeckFanAngle: 14,
    overlayBossCardEnabled: false,
    overlayBossCardAnchor: 'bottom-right',
    overlayBossCardOffsetX: 0,
    overlayBossCardOffsetY: 0,
    overlayBossCardScale: 1,
  }
  const hudPct = (v: number) => {
    if (!Number.isFinite(v)) return 0
    return Math.max(-90, Math.min(90, Math.round(Math.abs(v) > 55 ? v / 20 : v)))
  }
  const currentHud: OverlayHudRules = {
    ...rawHud,
    overlayBossBarOffsetX: hudPct(rawHud.overlayBossBarOffsetX),
    overlayBossBarOffsetY: hudPct(rawHud.overlayBossBarOffsetY),
    overlayDeckOffsetX: hudPct(rawHud.overlayDeckOffsetX),
    overlayDeckOffsetY: hudPct(rawHud.overlayDeckOffsetY),
    overlayBossCardOffsetX: hudPct(rawHud.overlayBossCardOffsetX),
    overlayBossCardOffsetY: hudPct(rawHud.overlayBossCardOffsetY),
  }

  function patch(changes: Partial<OverlayRules>) {
    setDraft(prev => ({ ...(prev ?? initial), ...changes }))
  }

  function patchHud(changes: Partial<OverlayHudRules>) {
    setHudNotice('')
    patch({ hud: { ...currentHud, ...changes } })
  }

  function startDrag(kind: 'table' | 'drop' | 'claw' | 'wheel' | 'bossBar' | 'deck' | 'bossCard', initX: number, initY: number) {
    return (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return
      const box = previewBoxRef.current?.getBoundingClientRect()
      if (!box || box.width <= 0 || box.height <= 0) return
      e.stopPropagation()
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      dragRef.current = { kind, startX: e.clientX, startY: e.clientY, initX, initY, boxW: box.width, boxH: box.height }
      setDraggingId(kind)
    }
  }

  function moveDrag(e: ReactPointerEvent<HTMLDivElement>) {
    const d = dragRef.current
    if (!d) return
    e.stopPropagation()
    const clampVal = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)))
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (d.kind === 'table') {
      patch({
        tableOffsetX: clampVal(d.initX + (dx / d.boxW) * 100, -50, 50),
        tableOffsetY: clampVal(d.initY + (dy / d.boxH) * 100, -50, 50),
      })
    } else if (d.kind === 'drop') {
      patch({
        dropOffsetX: clampVal(d.initX + (dx / d.boxW) * 100, -50, 50),
        dropOffsetY: clampVal(d.initY + (dy / d.boxH) * 100, -50, 50),
      })
    } else if (d.kind === 'claw') {
      patch({
        clawOffsetX: clampVal(d.initX + (dx / d.boxW) * 100, -90, 90),
        clawOffsetY: clampVal(d.initY + (dy / d.boxH) * 100, -90, 90),
      })
    } else if (d.kind === 'wheel') {
      patch({
        wheelOffsetX: clampVal(d.initX + (dx / d.boxW) * 100, -90, 90),
        wheelOffsetY: clampVal(d.initY + (dy / d.boxH) * 100, -90, 90),
      })
    } else if (d.kind === 'bossBar') {
      patchHud({
        overlayBossBarOffsetX: clampVal(d.initX + (dx / d.boxW) * 100, -90, 90),
        overlayBossBarOffsetY: clampVal(d.initY + (dy / d.boxH) * 100, -90, 90),
      })
    } else if (d.kind === 'deck') {
      patchHud({
        overlayDeckOffsetX: clampVal(d.initX + (dx / d.boxW) * 100, -90, 90),
        overlayDeckOffsetY: clampVal(d.initY + (dy / d.boxH) * 100, -90, 90),
      })
    } else if (d.kind === 'bossCard') {
      patchHud({
        overlayBossCardOffsetX: clampVal(d.initX + (dx / d.boxW) * 100, -90, 90),
        overlayBossCardOffsetY: clampVal(d.initY + (dy / d.boxH) * 100, -90, 90),
      })
    }
  }

  function endDrag(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return
    e.stopPropagation()
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* ignore */ }
    dragRef.current = null
    setDraggingId(null)
  }

  async function importDevHud() {
    const dev = getDevRenderSettings()
    const imported: OverlayHudRules = {
      overlayBossBarEnabled: dev.overlayBossBarEnabled,
      overlayBossBarAnchor: dev.overlayBossBarAnchor,
      overlayBossBarOffsetX: dev.overlayBossBarOffsetX,
      overlayBossBarOffsetY: dev.overlayBossBarOffsetY,
      overlayBossBarScale: dev.overlayBossBarScale,
      overlayDeckEnabled: dev.overlayDeckEnabled,
      overlayDeckLayout: dev.overlayDeckLayout,
      overlayDeckDirection: dev.overlayDeckDirection,
      overlayDeckOverlap: dev.overlayDeckOverlap,
      overlayActiveCardOnBossBar: dev.overlayActiveCardOnBossBar,
      overlayDeckAnchor: dev.overlayDeckAnchor,
      overlayDeckOffsetX: dev.overlayDeckOffsetX,
      overlayDeckOffsetY: dev.overlayDeckOffsetY,
      overlayDeckScale: dev.overlayDeckScale,
      overlayDeckFanAngle: dev.overlayDeckFanAngle,
      overlayBossCardEnabled: dev.overlayBossCardEnabled,
      overlayBossCardAnchor: dev.overlayBossCardAnchor,
      overlayBossCardOffsetX: dev.overlayBossCardOffsetX,
      overlayBossCardOffsetY: dev.overlayBossCardOffsetY,
      overlayBossCardScale: dev.overlayBossCardScale,
    }
    const renderChanges = readRaidRenderProfileChanges() as OverlayRules['render']
    const ok = await onSave({ overlay: { hud: imported, render: renderChanges } }, revision)
    if (ok) {
      setDraft(null)
      setHudNotice('Dev-demopöydän kaikki asetukset (cinematic-kamera, grafiikka, 2D-HUD, pelikortit & bossikortti) tallennettu live-OBS:ään ja taisteluareenaan!')
    } else {
      setHudNotice('Asetusten tallennus epäonnistui.')
    }
  }

  async function triggerTestViewerChest() {
    setChestBusy(true)
    setChestNotice('')
    try {
      const res = await adminEndpointFetch('/api/workshop/table?admin_chest=1', { method: 'POST' })
      const body = await res.json().catch(() => null) as { ok?: boolean; winner?: string; chests?: number; previewOnly?: boolean; error?: string } | null
      if (!res.ok || !body?.ok) {
        setChestNotice(body?.error ?? `Virhe (HTTP ${res.status})`)
      } else if (body.previewOnly) {
        setChestNotice('Testi-ilmoitus "Katsoja LÖYSI ARKUN!" (10s) lähetetty OBS-overlayhin.')
      } else {
        setChestNotice(`📦 ${body.winner} sai arkun (${body.chests}/3)! Ilmoitus näkyy OBS:ssä ja chatissa.`)
      }
    } catch {
      setChestNotice('Yhteysvirhe palvelimeen.')
    } finally {
      setChestBusy(false)
    }
  }

  async function save() {
    if (!draft) return
    const {
      tableScale, tableOffsetX, tableOffsetY,
      dropAnchor, dropOffsetX, dropOffsetY, dropScale,
      randomChestIntervalMinutes, promoIntervalMinutes,
      clawAnchor, clawOffsetX, clawOffsetY, clawScale,
      wheelAnchor, wheelOffsetX, wheelOffsetY, wheelScale,
      hideTableBossHp, hud,
    } = draft
    const ok = await onSave({
      overlay: {
        tableScale, tableOffsetX, tableOffsetY,
        dropAnchor, dropOffsetX, dropOffsetY, dropScale,
        randomChestIntervalMinutes, promoIntervalMinutes,
        clawAnchor, clawOffsetX, clawOffsetY, clawScale,
        wheelAnchor, wheelOffsetX, wheelOffsetY, wheelScale,
        hideTableBossHp, hud,
      },
    }, revision)
    if (ok) { setDraft(null); setHudNotice('OBS-asetukset tallennettu!') }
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

      <ChatBotCard />
      <LootboxScheduleCard saved={saved} revision={revision} busy={busy} onSave={onSave} />

      <article className="boss-card" style={{ marginBottom: 14 }}>
        <div className="boss-card-head">
          <div>
            <h2>🎁 Katsoja-arkut (!open / !chests) & chattimainos</h2>
            <small>Yksi OBS-osoite (<code>https://pirstale.omaquu.com/overlay/?obs=1</code>) näyttää kaikki: bossiraidit, 2D-HUD, luolastot, !claim-arkut ja katsoja-arkut (max 3/3 varastossa). Päivittyy automaattisesti ilman OBS-cachen tyhjennystä.</small>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginTop: 10 }}>
          <label className="admin-field">
            <span>Satunnainen katsoja-arkku välein (min, 0 = pois): <b>{current.randomChestIntervalMinutes ?? 25} min</b></span>
            <input type="number" min={0} max={240} value={current.randomChestIntervalMinutes ?? 25}
              onChange={e => patch({ randomChestIntervalMinutes: Math.max(0, Math.min(240, Number(e.currentTarget.value) || 0)) })} />
          </label>
          <label className="admin-field">
            <span>Pirstale-mainosviesti chattiin välein (min, 0 = pois): <b>{current.promoIntervalMinutes ?? 150} min</b></span>
            <input type="number" min={0} max={480} value={current.promoIntervalMinutes ?? 150}
              onChange={e => patch({ promoIntervalMinutes: Math.max(0, Math.min(480, Number(e.currentTarget.value) || 0)) })} />
          </label>
        </div>
        <div className="admin-quick-bar" style={{ marginTop: 10 }}>
          <button type="button" disabled={chestBusy} onClick={() => void triggerTestViewerChest()}>
            {chestBusy ? 'Arvotaan…' : '🎁 Testaa: arvo katsoja-arkku nyt'}
          </button>
          <button type="button" className="primary" disabled={busy || !dirty} onClick={() => void save()}>
            Tallenna asetukset
          </button>
        </div>
        {chestNotice && <p className="admin-notice" role="status">{chestNotice}</p>}
      </article>

      <article className="boss-card" style={{ marginBottom: 14 }}>
        <div className="boss-card-head">
          <div>
            <h2>🎛️ 2D Boss-HUD, pelikortit (korttiviuhka) & bossikortti (OBS)</h2>
            <small>Laita elementit päälle ja säädä niiden sijainti ja koko suoraan OBS-overlayhin. Pelikortit ilmestyvät heti kun vähintään 1 pelaaja on liittynyt bossiraidiin (!join / Pelaa).</small>
          </div>
        </div>
        <div className="admin-quick-bar" style={{ marginTop: 10, flexWrap: 'wrap' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={currentHud.overlayBossBarEnabled} onChange={e => patchHud({ overlayBossBarEnabled: e.currentTarget.checked })} />
            ❤️ 2D Boss HP-palkki
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={currentHud.overlayDeckEnabled} onChange={e => patchHud({ overlayDeckEnabled: e.currentTarget.checked })} />
            🃏 Pelikortit (korttiviuhka / rivi)
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={currentHud.overlayBossCardEnabled} onChange={e => patchHud({ overlayBossCardEnabled: e.currentTarget.checked })} />
            👹 Bossikortti
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={Boolean(current.hideTableBossHp)} onChange={e => patch({ hideTableBossHp: e.currentTarget.checked })} />
            🚫 Piilota 3D-pelipöydän HP-palkki (kaikki pelipöydät)
          </label>
        </div>

        <div className="boss-grid" style={{ marginTop: 12 }}>
          <div style={{ padding: 10, borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(173,138,224,0.22)' }}>
            <h4 style={{ margin: '0 0 8px' }}>🃏 Pelikortit (korttiviuhka / pakka)</h4>
            <label className="admin-field">
              <span>Ankkuripaikka</span>
              <select value={currentHud.overlayDeckAnchor} onChange={e => patchHud({ overlayDeckAnchor: e.currentTarget.value as OverlayAnchor })}>
                {ANCHOR_LABELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <label className="admin-field">
                <span>Tyyli</span>
                <select value={currentHud.overlayDeckLayout} onChange={e => patchHud({ overlayDeckLayout: e.currentTarget.value as 'row' | 'fan' })}>
                  <option value="fan">Viuhka (fan)</option>
                  <option value="row">Rivi (row)</option>
                </select>
              </label>
              <label className="admin-field">
                <span>Suunta</span>
                <select value={currentHud.overlayDeckDirection} onChange={e => patchHud({ overlayDeckDirection: e.currentTarget.value as 'left' | 'right' })}>
                  <option value="right">Oikealle</option>
                  <option value="left">Vasemmalle</option>
                </select>
              </label>
            </div>
            <label className="admin-field">
              <span>Koko: <b>{Math.round(currentHud.overlayDeckScale * 100)} %</b></span>
              <input type="range" min={0.4} max={1.6} step={0.02} value={currentHud.overlayDeckScale}
                onChange={e => patchHud({ overlayDeckScale: e.currentTarget.valueAsNumber })} />
            </label>
            <label className="admin-field">
              <span>Sijainti X: <b>{currentHud.overlayDeckOffsetX} %</b></span>
              <input type="range" min={-50} max={50} step={1} value={Math.max(-50, Math.min(50, currentHud.overlayDeckOffsetX))}
                onChange={e => patchHud({ overlayDeckOffsetX: e.currentTarget.valueAsNumber })} />
            </label>
            <label className="admin-field">
              <span>Sijainti Y: <b>{currentHud.overlayDeckOffsetY} %</b></span>
              <input type="range" min={-50} max={50} step={1} value={Math.max(-50, Math.min(50, currentHud.overlayDeckOffsetY))}
                onChange={e => patchHud({ overlayDeckOffsetY: e.currentTarget.valueAsNumber })} />
            </label>
            <label className="admin-field">
              <span>Päällekkäisyys: <b>{currentHud.overlayDeckOverlap} %</b></span>
              <input type="range" min={0} max={82} step={1} value={currentHud.overlayDeckOverlap}
                onChange={e => patchHud({ overlayDeckOverlap: e.currentTarget.valueAsNumber })} />
            </label>
            {currentHud.overlayDeckLayout === 'fan' && (
              <label className="admin-field">
                <span>Viuhkakulma: <b>{currentHud.overlayDeckFanAngle}°</b></span>
                <input type="range" min={0} max={40} step={1} value={currentHud.overlayDeckFanAngle}
                  onChange={e => patchHud({ overlayDeckFanAngle: e.currentTarget.valueAsNumber })} />
              </label>
            )}
          </div>

          <div style={{ padding: 10, borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(173,138,224,0.22)' }}>
            <h4 style={{ margin: '0 0 8px' }}>❤️ 2D Boss HP-palkki</h4>
            <label className="admin-field">
              <span>Ankkuripaikka</span>
              <select value={currentHud.overlayBossBarAnchor} onChange={e => patchHud({ overlayBossBarAnchor: e.currentTarget.value as OverlayAnchor })}>
                {ANCHOR_LABELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="admin-field">
              <span>Koko: <b>{Math.round(currentHud.overlayBossBarScale * 100)} %</b></span>
              <input type="range" min={0.4} max={1.6} step={0.02} value={currentHud.overlayBossBarScale}
                onChange={e => patchHud({ overlayBossBarScale: e.currentTarget.valueAsNumber })} />
            </label>
            <label className="admin-field">
              <span>Sijainti X: <b>{currentHud.overlayBossBarOffsetX} %</b></span>
              <input type="range" min={-50} max={50} step={1} value={Math.max(-50, Math.min(50, currentHud.overlayBossBarOffsetX))}
                onChange={e => patchHud({ overlayBossBarOffsetX: e.currentTarget.valueAsNumber })} />
            </label>
            <label className="admin-field">
              <span>Sijainti Y: <b>{currentHud.overlayBossBarOffsetY} %</b></span>
              <input type="range" min={-50} max={50} step={1} value={Math.max(-50, Math.min(50, currentHud.overlayBossBarOffsetY))}
                onChange={e => patchHud({ overlayBossBarOffsetY: e.currentTarget.valueAsNumber })} />
            </label>

            <h4 style={{ margin: '14px 0 8px' }}>👹 Bossikortti</h4>
            <label className="admin-field">
              <span>Ankkuripaikka</span>
              <select value={currentHud.overlayBossCardAnchor} onChange={e => patchHud({ overlayBossCardAnchor: e.currentTarget.value as OverlayAnchor })}>
                {ANCHOR_LABELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="admin-field">
              <span>Koko: <b>{Math.round(currentHud.overlayBossCardScale * 100)} %</b></span>
              <input type="range" min={0.4} max={1.6} step={0.02} value={currentHud.overlayBossCardScale}
                onChange={e => patchHud({ overlayBossCardScale: e.currentTarget.valueAsNumber })} />
            </label>
            <label className="admin-field">
              <span>Sijainti X: <b>{currentHud.overlayBossCardOffsetX} %</b></span>
              <input type="range" min={-50} max={50} step={1} value={Math.max(-50, Math.min(50, currentHud.overlayBossCardOffsetX))}
                onChange={e => patchHud({ overlayBossCardOffsetX: e.currentTarget.valueAsNumber })} />
            </label>
            <label className="admin-field">
              <span>Sijainti Y: <b>{currentHud.overlayBossCardOffsetY} %</b></span>
              <input type="range" min={-50} max={50} step={1} value={Math.max(-50, Math.min(50, currentHud.overlayBossCardOffsetY))}
                onChange={e => patchHud({ overlayBossCardOffsetY: e.currentTarget.valueAsNumber })} />
            </label>
          </div>
        </div>

        <div className="admin-quick-bar" style={{ marginTop: 10 }}>
          <button type="button" className="primary" disabled={busy || !dirty} onClick={() => void save()}>
            Tallenna HUD- ja korttiasetukset
          </button>
          <button type="button" disabled={busy} onClick={() => void importDevHud()}>
            📥 Tuo & tallenna Dev-demopöydän grafiikka, kamera & HUD OBS:ään
          </button>
        </div>
        {hudNotice && <p className="admin-notice" role="status">{hudNotice}</p>}
      </article>

      <p className="admin-muted" style={{ margin: '10px 0 4px', fontSize: 12 }}>
        💡 <b>Vedä ja siirrä hiirellä:</b> Klikkaa ja raahaa Kourakonetta, Onnenpyörää, Arkkua, Raidipöytää tai HUD-elementtejä suoraan esikatseluruudussa ja tallenna lopuksi alta.
      </p>
      <div
        ref={previewBoxRef}
        style={{
          position: 'relative',
          width: 'min(100%, 560px)',
          aspectRatio: '16 / 9',
          containerType: 'size',
          borderRadius: 12,
          border: '1px solid #594378',
          background: 'radial-gradient(ellipse at center, #251a38, #110b1b)',
          overflow: 'hidden',
          marginBlock: 8,
          userSelect: 'none',
          touchAction: 'none',
        }}
        aria-label="OBS 16:9 esikatselu"
      >
        <div
          title="Vedä siirtääksesi raidipöytää"
          onPointerDown={startDrag('table', current.tableOffsetX, current.tableOffsetY)}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{
            position: 'absolute',
            left: `${50 + current.tableOffsetX}%`,
            top: `${50 + current.tableOffsetY}%`,
            width: '47%',
            height: '52%',
            borderRadius: 10,
            border: draggingId === 'table' ? '2px solid #f0d6ff' : '2px dashed #c89bff',
            background: '#68449938',
            display: 'grid',
            placeItems: 'center',
            color: '#efe0ff',
            fontSize: 13,
            fontWeight: 700,
            cursor: draggingId === 'table' ? 'grabbing' : 'grab',
            transform: `translate(-50%, -50%) scale(${current.tableScale})`,
            transformOrigin: 'center center',
          }}
        >
          Raidipöytä ({Math.round(current.tableScale * 100)}%)
        </div>
        {(() => {
          const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
          const a = current.dropAnchor
          const cx = a.includes('right') ? clamp(current.dropOffsetX, -64, 2) : a.includes('left') ? clamp(current.dropOffsetX, -2, 64) : clamp(current.dropOffsetX, -33, 33)
          const cy = a.startsWith('bottom') ? clamp(current.dropOffsetY, -72, 3) : clamp(current.dropOffsetY, -3, 72)
          const ox = a.includes('left') ? 'left' : a.includes('right') ? 'right' : 'center'
          const oy = a.startsWith('bottom') ? 'bottom' : 'top'
          return (
            <div
              title="Vedä siirtääksesi aarrearkkua"
              onPointerDown={startDrag('drop', current.dropOffsetX, current.dropOffsetY)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={{
                position: 'absolute',
                ...pos,
                width: '32%',
                aspectRatio: '100 / 42',
                borderRadius: 6,
                border: '2px solid #ffd47a',
                boxShadow: draggingId === 'drop' ? '0 0 14px #ffd47a' : undefined,
                background: '#112a36e0',
                color: '#ffe9b0',
                fontSize: 11,
                fontWeight: 700,
                display: 'grid',
                placeItems: 'center',
                cursor: draggingId === 'drop' ? 'grabbing' : 'grab',
                transform: `${pos.tx ? `translateX(${pos.tx}) ` : ''}translate(${cx}cqw, ${cy}cqh) scale(${current.dropScale})`,
                transformOrigin: `${ox} ${oy}`,
              }}
            >
              📦 Arkku · !claim
            </div>
          )
        })()}
        {currentHud.overlayBossBarEnabled && (() => {
          const p = anchorPos[currentHud.overlayBossBarAnchor]
          return <div
            title="Vedä siirtääksesi Boss HP -palkkia"
            onPointerDown={startDrag('bossBar', currentHud.overlayBossBarOffsetX, currentHud.overlayBossBarOffsetY)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{
              position: 'absolute', ...p, padding: '3px 10px', borderRadius: 6,
              border: '1px solid #ff8c8c', background: '#4a121ce0', color: '#ffd8d8', fontSize: 10, fontWeight: 700,
              boxShadow: draggingId === 'bossBar' ? '0 0 12px #ff8c8c' : undefined,
              cursor: draggingId === 'bossBar' ? 'grabbing' : 'grab',
              transform: `${p.tx ? `translateX(${p.tx}) ` : ''}translate(${currentHud.overlayBossBarOffsetX}cqw, ${currentHud.overlayBossBarOffsetY}cqh) scale(${currentHud.overlayBossBarScale})`,
            }}
          >❤️ Boss HP</div>
        })()}
        {currentHud.overlayDeckEnabled && (() => {
          const p = anchorPos[currentHud.overlayDeckAnchor]
          return <div
            title="Vedä siirtääksesi pelikortteja"
            onPointerDown={startDrag('deck', currentHud.overlayDeckOffsetX, currentHud.overlayDeckOffsetY)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{
              position: 'absolute', ...p, padding: '4px 10px', borderRadius: 6,
              border: '1px solid #8ad8ff', background: '#10283de0', color: '#d7f0ff', fontSize: 10, fontWeight: 700,
              boxShadow: draggingId === 'deck' ? '0 0 12px #8ad8ff' : undefined,
              cursor: draggingId === 'deck' ? 'grabbing' : 'grab',
              transform: `${p.tx ? `translateX(${p.tx}) ` : ''}translate(${currentHud.overlayDeckOffsetX}cqw, ${currentHud.overlayDeckOffsetY}cqh) scale(${currentHud.overlayDeckScale})`,
            }}
          >🃏 Pelikortit ({currentHud.overlayDeckLayout})</div>
        })()}
        {currentHud.overlayBossCardEnabled && (() => {
          const p = anchorPos[currentHud.overlayBossCardAnchor]
          return <div
            title="Vedä siirtääksesi bossikorttia"
            onPointerDown={startDrag('bossCard', currentHud.overlayBossCardOffsetX, currentHud.overlayBossCardOffsetY)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{
              position: 'absolute', ...p, padding: '4px 8px', borderRadius: 6,
              border: '1px solid #ff6b6b', background: '#3a0e19e0', color: '#ffc9c9', fontSize: 10, fontWeight: 700,
              boxShadow: draggingId === 'bossCard' ? '0 0 12px #ff6b6b' : undefined,
              cursor: draggingId === 'bossCard' ? 'grabbing' : 'grab',
              transform: `${p.tx ? `translateX(${p.tx}) ` : ''}translate(${currentHud.overlayBossCardOffsetX}cqw, ${currentHud.overlayBossCardOffsetY}cqh) scale(${currentHud.overlayBossCardScale})`,
            }}
          >👹 Bossikortti</div>
        })()}
        {(() => {
          const p = anchorPos[current.clawAnchor ?? 'bottom-left']
          return <div
            title="Vedä siirtääksesi Kourakonetta"
            onPointerDown={startDrag('claw', current.clawOffsetX ?? 0, current.clawOffsetY ?? 0)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{
              position: 'absolute', ...p, padding: '5px 10px', borderRadius: 7, zIndex: draggingId === 'claw' ? 10 : 4,
              border: '1.5px solid #45ebff', background: '#170a2ce6', color: '#8ef5ff', fontSize: 10, fontWeight: 700,
              boxShadow: draggingId === 'claw' ? '0 0 14px #45ebff' : undefined,
              cursor: draggingId === 'claw' ? 'grabbing' : 'grab',
              transform: `${p.tx ? `translateX(${p.tx}) ` : ''}translate(${current.clawOffsetX ?? 0}cqw, ${current.clawOffsetY ?? 0}cqh) scale(${current.clawScale ?? 1})`,
            }}
          >🦾 Kourakone (!grab)</div>
        })()}
        {(() => {
          const p = anchorPos[current.wheelAnchor ?? 'bottom-right']
          return <div
            title="Vedä siirtääksesi Onnenpyörää"
            onPointerDown={startDrag('wheel', current.wheelOffsetX ?? 0, current.wheelOffsetY ?? 0)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{
              position: 'absolute', ...p, padding: '5px 10px', borderRadius: 7, zIndex: draggingId === 'wheel' ? 10 : 4,
              border: '1.5px solid #ff90ff', background: '#2a0b38e6', color: '#ffd9ff', fontSize: 10, fontWeight: 700,
              boxShadow: draggingId === 'wheel' ? '0 0 14px #ff90ff' : undefined,
              cursor: draggingId === 'wheel' ? 'grabbing' : 'grab',
              transform: `${p.tx ? `translateX(${p.tx}) ` : ''}translate(${current.wheelOffsetX ?? 0}cqw, ${current.wheelOffsetY ?? 0}cqh) scale(${current.wheelScale ?? 1})`,
            }}
          >🎡 Onnenpyörä (!gamble)</div>
        })()}
        <div style={{
          position: 'absolute',
          bottom: '4%',
          right: '4%',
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
            <input type="range" min={0.25} max={1.5} step={0.05} value={current.dropScale}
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

        <article className="boss-card">
          <h3>🦾 Kourakoneen (!grab) sijainti OBS:ssä</h3>
          <label className="admin-field">
            <span>Ankkuripaikka</span>
            <select value={current.clawAnchor ?? 'bottom-left'} onChange={e => patch({ clawAnchor: e.currentTarget.value as OverlayAnchor })}>
              {ANCHOR_LABELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="admin-field">
            <span>Koko: <b>{Math.round((current.clawScale ?? 1) * 100)} %</b></span>
            <input type="range" min={0.35} max={1.5} step={0.05} value={current.clawScale ?? 1}
              onChange={e => patch({ clawScale: e.currentTarget.valueAsNumber })} />
          </label>
          <label className="admin-field">
            <span>Hienosäätö X: <b>{current.clawOffsetX ?? 0} %</b></span>
            <input type="range" min={-90} max={90} step={1} value={current.clawOffsetX ?? 0}
              onChange={e => patch({ clawOffsetX: e.currentTarget.valueAsNumber })} />
          </label>
          <label className="admin-field">
            <span>Hienosäätö Y: <b>{current.clawOffsetY ?? 0} %</b></span>
            <input type="range" min={-90} max={90} step={1} value={current.clawOffsetY ?? 0}
              onChange={e => patch({ clawOffsetY: e.currentTarget.valueAsNumber })} />
          </label>
          <a className="button-link" href={`${basePath}overlay/?preview=1&mode=claw`} target="_blank" rel="noreferrer">
            Esikatsele Kourakone ↗
          </a>
        </article>

        <article className="boss-card">
          <h3>🎡 Onnenpyörän (!gamble) sijainti OBS:ssä</h3>
          <label className="admin-field">
            <span>Ankkuripaikka</span>
            <select value={current.wheelAnchor ?? 'bottom-right'} onChange={e => patch({ wheelAnchor: e.currentTarget.value as OverlayAnchor })}>
              {ANCHOR_LABELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="admin-field">
            <span>Koko: <b>{Math.round((current.wheelScale ?? 1) * 100)} %</b></span>
            <input type="range" min={0.35} max={1.5} step={0.05} value={current.wheelScale ?? 1}
              onChange={e => patch({ wheelScale: e.currentTarget.valueAsNumber })} />
          </label>
          <label className="admin-field">
            <span>Hienosäätö X: <b>{current.wheelOffsetX ?? 0} %</b></span>
            <input type="range" min={-90} max={90} step={1} value={current.wheelOffsetX ?? 0}
              onChange={e => patch({ wheelOffsetX: e.currentTarget.valueAsNumber })} />
          </label>
          <label className="admin-field">
            <span>Hienosäätö Y: <b>{current.wheelOffsetY ?? 0} %</b></span>
            <input type="range" min={-90} max={90} step={1} value={current.wheelOffsetY ?? 0}
              onChange={e => patch({ wheelOffsetY: e.currentTarget.valueAsNumber })} />
          </label>
          <a className="button-link" href={`${basePath}overlay/?preview=1&mode=wheel`} target="_blank" rel="noreferrer">
            Esikatsele Onnenpyörä ↗
          </a>
        </article>
      </div>

      <div className="admin-quick-bar" style={{ marginTop: 12 }}>
        <button type="button" className="primary" disabled={busy || !dirty} onClick={() => void save()}>
          Tallenna OBS-asetukset
        </button>
        <button type="button" disabled={busy} onClick={() => setDraft({ ...DEFAULT_OVERLAY, dropIntervalMinutes: current.dropIntervalMinutes, dropChancePercent: current.dropChancePercent, dropClaimSeconds: current.dropClaimSeconds })}>
          Palauta oletussijainnit
        </button>
      </div>
    </section>
  )
}
