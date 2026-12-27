import { useEffect, useRef, useState } from 'react'
import './katko-frame.css'
import { isBrowserLocalTable, tableUrl, workshopFetch } from '../cards/practice'
import { KatkoPackOpening, type KatkoPackKind } from '../viewer/PackKatko43'
import { takeKatko43 } from './sendKatko43'
import { playerSession } from './account'

const build = document.querySelector<HTMLMetaElement>('meta[name="pirstale-build"]')?.content
const revision = build ? `?v=${encodeURIComponent(build)}` : ''
const commands = new Set(['sync', 'turn', 'assign', 'enlist'])
const tabs = new Set(['battle', 'inventory', 'shop', 'market', 'workshop'])
type Reveal = { kind: KatkoPackKind; picks: number[] }
export default function Katko43({ layoutEditMode = false }: { layoutEditMode?: boolean }) {
  const [mode, setMode] = useState<'pending'|'maintenance'|'active'|'error'>('pending')
  const [retry, setRetry] = useState(0)
  const frame = useRef<HTMLIFrameElement>(null)
  const [reveal, setReveal] = useState<Reveal | null>(null)
  useEffect(() => {
    if (isBrowserLocalTable()) { setMode('maintenance'); return }
    let alive = true
    // The pre-upgrade host answers unknown paths with a CORS-less 404. Use
    // its existing read-only announcement endpoint during the rollout instead.
    const api = new URL(tableUrl, location.href)
    api.searchParams.set('drops', '1')
    void fetch(api, {cache:'no-store',signal:AbortSignal.timeout(9000)})
      .then(async r => {
        if (!r.ok) throw Error()
        const v = await r.json()
        if (typeof v.katko43 === 'boolean') return v.katko43
        if (Number.isFinite(v.now) && 'drop' in v) return false
        throw Error()
      }).then(enabled => { if (alive) setMode(enabled ? 'active' : 'maintenance') })
      .catch(() => { if (alive) setMode('error') })
    return () => { alive = false }
  }, [retry])
  useEffect(() => {
    if (mode !== 'active') return
    let alive = true
    const owner = playerSession()?.profileId
    const onMessage = async (e: MessageEvent) => {
      const target = frame.current?.contentWindow
      if (!target || e.source !== target || e.origin !== location.origin) return
      const { type, id, body, tab } = e.data ?? {}
      if (type === 'pirstale:forge43') { location.hash = 'workshop/fusion'; return }
      if (type === 'pirstale:route43' && tabs.has(tab)) { location.hash = tab; return }
      if (type !== 'pirstale:command43' || typeof id !== 'string' || !commands.has(body?.op)) return
      const reply = (data: object) => {
        if (alive && target === frame.current?.contentWindow) target.postMessage({type:'pirstale:reply43', id, ...data}, location.origin)
      }
      if (playerSession()?.profileId !== owner) { reply({error:'Pelaajatili vaihtui. Avaa Kätkö uudelleen.'}); return }
      const json = JSON.stringify(body)
      const send = () => workshopFetch('?katko43=1', {method:'POST', headers:{'Content-Type':'application/json'},
        body:json, signal:AbortSignal.timeout(10500)})
      try {
        const response = await send().catch(error => {
          if (!alive || !body.args?.action || playerSession()?.profileId !== owner) throw error
          return send()
        })
        const state = await response.json()
        if (!alive || playerSession()?.profileId !== owner) return
        if (!response.ok || state.error) { reply({error:state.error || 'Tarkista kirjautuminen Pirstaleeseen.'}); return }
        if (body.op === 'turn' && ['open42','open'].includes(body.args.k) && state.reply?.picks?.length === 3) {
          setReveal({kind:body.args.a === 'Soldier' ? 'Soldier' : 'Beast',picks:state.reply.picks})
          delete state.reply
        }
        if(body.op==='sync') state.vault43=takeKatko43(owner)
        if(owner) state.selectionOwner43=owner
        reply({state})
        if (body.op !== 'sync') window.dispatchEvent(new Event('pirstale:inventory'))
      } catch { reply({error:'Kätkö ei vastannut. Päivitä pelitilanne.'}) }
    }
    window.addEventListener('message',onMessage)
    return () => { alive = false; window.removeEventListener('message',onMessage) }
  }, [mode])
  useEffect(() => {
    if ((mode !== 'maintenance' && mode !== 'error') || isBrowserLocalTable()) return
    const timer = window.setTimeout(() => setRetry(n => n + 1), 20000)
    return () => clearTimeout(timer)
  }, [mode, retry])
  if (mode !== 'active') return (
    <div className="katko43-status">
      <section role="status" style={{textAlign:'center',padding:24,width:'min(94vw,480px)',boxSizing:'border-box',color:'#fff2d6',border:'1px solid #b78a48',borderRadius:14,background:'#21192e'}}>
        <h2 style={{fontFamily:'Georgia,serif',color:'#ffdc95',marginTop:0}}>Kätkö 0.43</h2>
        <p>{mode === 'error' ? 'Yhteys pelipalvelimeen katkesi.' : mode === 'pending' ? 'Tarkistetaan valtakuntaa…' : isBrowserLocalTable() ? 'Kätkö vaatii yhteyden Pirstaleen pelipalvelimeen.' : 'Uusi Kätkö odottaa palvelimen päivitystä. Peli avautuu automaattisesti, kun päivitys on valmis.'}</p>
        <div style={{display:'flex',justifyContent:'center',gap:12,flexWrap:'wrap'}}>
          {mode !== 'pending' && <button className="v2-btn-gold" onClick={()=>{setMode('pending');setRetry(n=>n+1)}}>Tarkista uudelleen</button>}
          <button className="v2-btn-obsidian" onClick={()=>{location.hash='battle'}}>Takaisin taisteluun</button>
        </div>
      </section>
    </div>)
  return (<>
    <iframe ref={frame} title="Kätkö 0.43" src={`${import.meta.env.BASE_URL}katko43/index.html${revision}`}
      className="katko43-frame" data-layout-edit={layoutEditMode ? '1' : undefined} />
    {reveal && <KatkoPackOpening {...reveal} muted={false} onClose={()=>{setReveal(null);frame.current?.focus()}} />}
  </>)
}