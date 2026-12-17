import { useState } from 'react'
import { pirstaleLogo } from '../cards/artUrls'
import { tableUrl } from '../cards/practice'
import './streamDemo.css'

const base = new URL(import.meta.env.BASE_URL,location.origin)
const player = new URL('play/',base).href
const address = (query:string) => new URL(`overlay/?${query}`,base).href
const maps = [
  ['vault','Seittiholvi','sumu'],['forest','Metsä','otava'],['desert','Aavikko','vaski'],
].map(([id,title,art])=>({title,art,query:`mode=dungeon&biome=${id}&route=1&seed=55&loop=1`,
  text:'Automaattinen retki. Arkku jakaa 0,20 testikolikkoa ryhmän kesken. Saalis ei siirry pelaajien tileille.'}))
const modes = [
  {title:'Usvavalan näytös',art:'halla',query:'mode=showcase&hud=1&mapPixel=3&playerFx=1',text:'12 sankaria haastaa vuorotellen Minotauruksen ja Kalman. Pyörii itsestään ilman tilejä. Katsojat eivät voi liittyä näytökseen.'},
  {title:'Katsojaraidi',art:'kaiku',query:'hud=1&mapPixel=3&playerFx=1',text:'Näyttää palvelimen yhteisen pöydän. Avaa kierros Raidikeskuksessa ja jaa pelaajasivu katsojille. Tyhjä lähde on levossa läpinäkyvä.'},
  ...maps,
  {title:'Tuntilöytö',art:'sointu',query:'mode=drop',text:'Erillinen läpinäkyvä ilmoituslähde. Ota OBS:n ääni käyttöön. Palvelin tarvitsee oman chat-valtuutuksen. Esikatselu on äänitesti eikä anna oikeaa pakkaa.'},
]
const isLocal=['localhost','127.0.0.1','[::1]'].includes(location.hostname)

function LinkField({label,value}:{label:string;value:string}) {
  const [status,setStatus]=useState('Kopioi')
  return <div className="stream-url"><label>{label}<input readOnly value={value} onFocus={e=>e.currentTarget.select()}/></label>
    <button onClick={async()=>{try{await navigator.clipboard.writeText(value);setStatus('Kopioitu')}catch{setStatus('Kopioi kentästä')}}} aria-live="polite">{status}</button>
  </div>
}

async function check(path:string, signal:AbortSignal) {
  try {
    const response=await fetch(new URL(path,new URL(tableUrl,location.href)),{cache:'no-store',credentials:'omit',signal})
    if (!response.ok) return `HTTP ${response.status}`
    if (!response.headers.get('content-type')?.includes('application/json')) return 'Ei rajapintaa'
    const data=await response.json()
    if(path.includes('snapshot'))return data.version===6 ? `Pöytä v6 · ${data.round?.bossName || 'lepo'}` : 'Versio ei täsmää'
    if (!data.id || !data.authorize) return 'Asetus puuttuu'
    return data.redirect===player ? 'Paluuosoite täsmää' : 'Eri paluuosoite'
  } catch {return 'Ei yhteyttä'}
}

export default function StreamDemo() {
  const [selected,select]=useState(0)
  const [checks,setChecks]=useState<string[]>([])
  const [busy,setBusy]=useState(false)
  const mode=modes[selected]
  const url=address('obs=1&'+mode.query)
  const preview=selected===0?url:address('preview=1&'+mode.query+(selected===1?'&boss=minotaur':''))
  async function inspect() {
    setBusy(true)
    const signal=AbortSignal.timeout(6500)
    const paths=['/api/workshop/table?snapshot=1','/api/auth/player?provider=twitch','/api/auth/player?provider=kick']
    setChecks(await Promise.all(paths.map(path=>check(path,signal))))
    setBusy(false)
  }
  return <main className="stream-demo">
    <div className="stream-wrap">
      <header><img src={pirstaleLogo} alt="Pirstale"/><span>STRIIMIDEMO</span><a href={new URL('admin/#bosses',base).href}>Ylläpito ↗</a></header>
      <div className="stream-grid">
        <section><small>01　/　LÄHDE</small><h1>Valitse lähetys</h1>
          {modes.map((m,i)=><button key={m.query} aria-pressed={i===selected} onClick={()=>select(i)}><img alt="" src={new URL(`cards/nyx/usvavala/${m.art}.webp`,base).href}/><span>{m.title}</span><b>{i===1||m.query==='mode=drop'?'YHTEINEN':'DEMO'}</b></button>)}
        </section>
        <article><small>02　/　OBS · SELAINLÄHDE</small><h2>{mode.title}</h2><p>{mode.text}</p>
          <LinkField key={url} label="Selainlähteen osoite · 1920 × 1080" value={url}/>
          <div className="stream-links"><a href={preview} target="_blank" rel="noreferrer">{selected===1?'Kokeile testipöydällä':'Katso näytös'} ↗</a><a href={address('preview=1&mode=usvavala')}>Avaa koepakka ↗</a></div>
          <hr/><small>03　/　TWITCH JA KICK</small>
          {isLocal ? <p>Olet omalla koneella. OBS toimii tällä koneella, mutta katsojille tarvitaan julkaistu HTTPS-osoite. Älä jaa localhost-linkkiä.</p> : <LinkField label="Pelaajasivu katsojille" value={player}/>}
          <p>Katsoja kirjautuu pelaajasivulla, valitsee kortin ja liittyy raidiin. Chat-komentoa tai laajennusta ei tarvita.</p>
          <div className="stream-links"><button onClick={inspect} disabled={busy}>{busy?'Tarkistetaan…':'Tarkista yhteydet'}</button><a href={player}>Pelaajasivu ↗</a></div>
          <div role="status">{checks.map((s,i)=><div key={i}>{['API','Twitch','Kick'][i]} · {s}</div>)}{checks.length>0&&<p>Tarkistus ei kirjaudu palveluihin. Testaa vielä molemmat kirjautumiset itse.</p>}</div>
        </article>
      </div>
    </div>
  </main>
}
