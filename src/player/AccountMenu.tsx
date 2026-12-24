import { useEffect, useState } from 'react'
import { tableUrl } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { playerSession, storeSession } from './account'

type Provider = 'twitch' | 'kick'
const pendingKey = 'pirstale.account.pending'
const endpoint = (provider: Provider) => new URL('/api/auth/player?provider='+provider, new URL(tableUrl, location.href))
async function begin(provider: Provider) {
  const response = await fetch(endpoint(provider), { cache:'no-store' })
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error()
  const { id, authorize, scope, redirect } = await response.json()
  if (new URL(redirect).origin !== location.origin) throw Error()
  const verifier = crypto.randomUUID().replaceAll('-','') + crypto.randomUUID().replaceAll('-','')
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  const challenge = btoa(String.fromCharCode(...digest)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
  const state = crypto.randomUUID()
  sessionStorage.setItem(pendingKey, JSON.stringify({state, verifier, provider, tab: location.hash}))
  const params = new URLSearchParams({ client_id:id, redirect_uri:redirect, response_type:'code', scope, state, code_challenge_method:'S256', code_challenge:challenge })
  location.assign(authorize+'?'+params)
}
async function finish(params: URLSearchParams) {
  const pending = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null')
  sessionStorage.removeItem(pendingKey)
  const clean = new URL(location.href)
  for (const k of ['code','state','scope','error','error_description']) clean.searchParams.delete(k)
  if (pending?.state === params.get('state') && typeof pending.tab === 'string') clean.hash = pending.tab
  history.replaceState(null,'',clean)
  if (!pending || pending.state !== params.get('state') || !params.get('code')) throw Error()
  const response = await fetch(endpoint(pending.provider), {method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({code:params.get('code'),verifier:pending.verifier})})
  if (!response.ok) throw Error()
  storeSession(await response.json())
  location.reload()
}
export function AccountMenu({ isAdmin = false, adminHref }: { isAdmin?: boolean; adminHref?: string } = {}) {
  const session = playerSession()
  const [message,setMessage] = useState('')
  const [adminMenuOpen, setAdminMenuOpen] = useState(false)
  useEffect(() => {
    if (!adminMenuOpen) return
    const close = () => setAdminMenuOpen(false)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [adminMenuOpen])
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const state = params.get('state') ?? ''
    if (state.startsWith('chatbot:') && (params.has('code') || params.has('error'))) {
      const dest = new URL(`${import.meta.env.BASE_URL}admin/`, location.origin)
      if (params.has('code')) dest.searchParams.set('chat_code', params.get('code') ?? '')
      if (params.has('error')) dest.searchParams.set('chat_error', params.get('error_description') || params.get('error') || 'cancelled')
      dest.searchParams.set('chat_state', state)
      dest.hash = '#overlay'
      location.replace(dest.href)
      return
    }
    if (params.has('state') && (params.has('code') || params.has('error'))) {
      void finish(params).catch(() => setMessage('Kirjautuminen keskeytyi. Voit yrittää uudelleen.'))
    }
  },[])
  if (isTwitchExtension()) return <div className="account-menu">Twitch-laajennus</div>
  return <div className="account-menu">
    {session ? <>
      {isAdmin && adminHref ? (
        <span className="account-admin-wrap" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="account-admin-trigger"
            aria-expanded={adminMenuOpen}
            onClick={() => setAdminMenuOpen((v) => !v)}
          >
            <strong>{session.name}</strong>
          </button>
          {adminMenuOpen && (
            <div className="account-admin-popover" role="menu">
              <a className="account-admin-link" href={adminHref} role="menuitem">⚙ Admin-paneeli</a>
            </div>
          )}
        </span>
      ) : <strong>{session.name}</strong>}
      <button onClick={() => {storeSession();location.reload()}}>Kirjaudu ulos</button>
    </> :
    (['twitch','kick'] as const).map(provider => <button key={provider} data-provider={provider} onClick={() => {
      void begin(provider).catch(() => setMessage('Kirjautumispalvelu ei ole käytettävissä. Voit jatkaa vieraana.'))
    }}>{provider === 'twitch' ? 'Kirjaudu Twitchillä' : 'Kirjaudu Kickillä'}</button>)}
    {message && <small role="status">{message}</small>}
  </div>
}
