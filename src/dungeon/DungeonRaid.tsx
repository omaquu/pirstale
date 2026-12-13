import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { heroPortraitFile } from '../cards/heroes.mjs'
import { eventAt, party, routes, simulate } from './simulation.mjs'
import { createPainter } from './draw'
import { PartyLayer, type PartyBridge } from './PartyLayer'
import { partyModels } from './partyModels.mjs'
import './dungeon.css'

function Crest() {
  return <svg viewBox="0 0 56 60" width="48" height="52" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M28 2 47 23 28 56 9 23Z M5 10 16 24 6 36M51 10 40 24 50 36 M4 22l16 8-7 14 M52 22 36 30l7 14"/>
    <path d="M28 11 38 24 28 41 18 24Z" fill="#13413e"/><path d="M28 17 33 24 28 32 23 24Z" fill="#8cf7d2" stroke="none"/>
  </svg>
}
function Coin() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <ellipse cx="10" cy="15" rx="8" ry="3"/><path d="M2 15v4c0 4 16 4 16 0v-4M7 12V8m15 0v5q0 2-4 3"/>
    <ellipse cx="14.5" cy="8" rx="7.5" ry="3"/>
  </svg>
}

export default function DungeonRaid() {
  const query = new URLSearchParams(location.search)
  const preview = query.get('preview') === '1' && query.get('obs') !== '1'
  const [seed,setSeed] = useState(() => /^\d{1,9}$/.test(query.get('seed') ?? '') ? Number(query.get('seed')) : 55)
  const [route,setRoute] = useState(1)
  const [speed,setSpeed] = useState(1)
  const [paused,setPaused] = useState(false)
  const run = useMemo(() => simulate(seed,route),[seed,route])
  const canvas = useRef<HTMLCanvasElement>(null)
  const bridge = useRef<PartyBridge>({ frame:[] })
  const [members,setMembers] = useState<ReturnType<typeof partyModels> | null>(null)
  const [ready,setReady] = useState(false)
  const onReady = useCallback(()=>setReady(true),[])
  useEffect(() => {
    // Read one public local snapshot. Never join a raid or request a player profile.
    const controller = new AbortController()
    const timer = setTimeout(()=>controller.abort(),3000)
    let active = true
    fetch('/api/workshop/table?snapshot=1',{ signal:controller.signal, credentials:'omit', cache:'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(partyModels).catch(()=>partyModels())
      .then(result=>{ if (active) setMembers(result) })
      .finally(()=>clearTimeout(timer))
    return () => { active=false; clearTimeout(timer); controller.abort() }
  },[])
  const progress = useRef<HTMLInputElement>(null)
  const elapsed = useRef(0)
  const [beat,setBeat] = useState(run.events[0])
  const draw = useRef<ReturnType<typeof createPainter> | null>(null)
  const seek = (ms: number) => {
    elapsed.current = ms
    const event = eventAt(run,ms)
    setBeat(event)
    draw.current?.(event,ms)
    if (progress.current) progress.current.value = String(ms)
  }
  useEffect(() => {
    draw.current = createPainter(canvas.current!,run,bridge.current)
    seek(0)
    return () => { draw.current = null }
  },[run])
  useEffect(() => {
    if (paused || !ready) return
    let previous = performance.now(), frame: number
    let current = eventAt(run,elapsed.current)
    const tick = (now: number) => {
      const dt = now-previous
      if (dt>=1000/60-1) {
        previous=now
        elapsed.current+=dt*speed
        if (elapsed.current>=run.duration) { setSeed(n=>n+1); return }
        const next = eventAt(run,elapsed.current)
        if (current!==next) { current=next; setBeat(next) }
        draw.current?.(next,elapsed.current)
        if (progress.current) progress.current.value=String(elapsed.current)
      }
      frame = requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  },[run,paused,speed,ready])
  const message = beat.actor>=0 && members ? beat.text.replace(party[beat.actor].name,()=>members[beat.actor].name) : beat.text
  const finished = beat.kind==='win'||beat.kind==='loss'
  const fighting = beat.enemyHp>0 && !finished
  const title = finished ? beat.kind==='win'?'Voitto':'Tappio' : fighting ? beat.foe :
    beat.kind==='loot'?'Aarrearkku':beat.kind==='heal'?'Parantava lähde':beat.kind==='walk'?'Matkalla':'Seittiholvi'
  const gold = <span className="dr-gold"><Coin/>{beat.gold} kultaa</span>
  return <section className={`dr ${preview?'dr-preview':'dr-obs'}`} aria-label="Seittiholvi" data-seed={seed} data-event={beat.kind} data-ready={ready}>
    {preview && <header className="dr-head">
      <Crest/><div><small>Dungeon Raid</small><h1>Seittiholvi</h1></div>
      <div className="dr-local"><strong>Paikallinen simulaatio</strong><span>Ei oikeita palkintoja tai korttikulumaa</span></div>
    </header>}
    <div className="dr-stage">
      <div className="dr-view">
        <canvas ref={canvas} width={800} height={480} role="img" aria-label={`Seittiholvi · ${message}`}/>
        {members && <PartyLayer members={members} bridge={bridge} ready={onReady}/>}
      </div>
      {preview && <div className="dr-party">{party.map((h,i) => <div key={h.name} className={beat.hp[i]?'':'dr-dead'}>
        <span className="dr-face" style={{borderColor:h.color}}><img src={`${import.meta.env.BASE_URL}cards/nyx/${heroPortraitFile(members?.[i].name ?? h.name)}`} alt=""/></span>
        <div><strong>{members?.[i].name ?? h.name}</strong><span className="dr-hp"><i style={{width:`${100*beat.hp[i]/h.hp}%`,background:h.color}}/></span>
          <span>{beat.hp[i]?`${beat.hp[i]} / ${h.hp} HP`:'Kaatunut'}</span></div>
      </div>)}</div>}
      {preview && <div className="dr-depth"><small>Syvyys</small><b>{beat.depth} <span>/ {run.path.length-1}</span></b>
        <div className="dr-stones">{run.path.slice(1).map((id,i)=><i key={id} className={i<beat.depth?'is-lit':''}/>)}</div>
        {gold}<span>{beat.chests} {beat.chests===1?'arkku':'arkkua'}</span>
      </div>}
      <div className="dr-status" role="status">
        <small>{title}{fighting && ` · ${beat.enemyHp} / ${beat.maxHp} HP`}</small>
        <strong>{ready ? message : 'Ladataan retkikuntaa…'}</strong>
        {!preview && <div>Syvyys {beat.depth}/{run.path.length-1} {gold}</div>}
      </div>
    </div>
    {preview && <footer className="dr-deck">
      <div className="dr-timeline"><span>Siemen {seed}</span>
        <input ref={progress} type="range" min="0" max={run.duration-1} defaultValue="0" aria-label="Retken aikajana" onInput={e=>seek(Number(e.currentTarget.value))}/>
        <button onClick={()=>seek(run.events.find(e=>e.start>elapsed.current && ['encounter','loot','heal','win','loss'].includes(e.kind))?.start ?? 0)}>
          {finished?'Alkuun':'Seuraava tapahtuma'} <span aria-hidden="true">›</span></button>
      </div>
      <div className="dr-controls">
        <button className="dr-primary" onClick={()=>setPaused(v=>!v)}>{paused?'Jatka':'Tauko'}</button>
        <button aria-label={`Toistonopeus ${speed}×`} onClick={()=>setSpeed(v=>v===4?1:v*2)}>{speed}×</button>
        <button onClick={()=>seek(0)}>Alusta</button>
        <label>Reitti<select value={route} onChange={e=>setRoute(Number(e.target.value))} title="Reitin vaihto aloittaa retken alusta">
          {routes.map((name,i)=><option value={i} key={name}>{name}</option>)}
        </select></label>
        <button onClick={()=>{setSeed(n=>n+1);setPaused(false)}}>Uusi retki</button>
      </div>
    </footer>}
  </section>
}
