import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BossCard25D, BossHpPlaque } from '../overlay/RaidOverlayHud'
import { paintBottomHudPlate } from '../overlay/raidGaugePaint'
import { tableUrl } from '../cards/practice'
import { biomeId, biomes, coins, eventAt, party, routes, simulate, splitChest } from './simulation.mjs'
import { createPainter } from './draw'
import { PartyLayer, type PartyBridge } from './PartyLayer'
import { partyModels } from './partyModels.mjs'
import './dungeon.css'

const base=import.meta.env.BASE_URL

function Health({hp,max}:{hp:number;max:number}) {
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>paintBottomHudPlate(ref.current!,hp,max,0,{}),[hp,max])
  return <canvas ref={ref} width={148} height={44} aria-label={`${hp}/${max} HP`}/>
}

export default function DungeonRaid() {
  const query = new URLSearchParams(location.search)
  const embed = query.get('embed') === '1'
  const preview = !embed && query.get('preview') === '1' && query.get('obs') !== '1'
  const [biome,setBiome]=useState<keyof typeof biomes>(()=>biomeId(query.get('biome')))
  const region=biomes[biome]
  const bossId=region.boss.id as 'spider'|'minotaur'|'sandworm'
  const loop=query.get('loop')==='1'
  const [seed,setSeed] = useState(() => /^\d{1,9}$/.test(query.get('seed') ?? '') ? Number(query.get('seed')) : 55)
  const [route,setRoute] = useState(()=>query.get('route')==='0'?0:query.get('route')==='2'?2:1)
  const [panel,setPanel]=useState(()=>innerWidth>=1100)
  const [backdrop,setBackdrop]=useState(false)
  const foreground=useRef<HTMLCanvasElement>(null)
  const [speed,setSpeed] = useState(1)
  const [paused,setPaused] = useState(false)
  const run = useMemo(() => simulate(seed,route,biome),[seed,route,biome])
  const canvas = useRef<HTMLCanvasElement>(null)
  const bridge = useRef<PartyBridge>({ frame:[], lamps:[], tags:[] })
  const [members,setMembers] = useState<ReturnType<typeof partyModels> | null>(null)
  const [ready,setReady] = useState(false)
  const elapsed = useRef(0)
  const draw = useRef<ReturnType<typeof createPainter> | null>(null)
  const onReady = useCallback(()=>{
    setReady(true)
    draw.current?.(eventAt(run,elapsed.current),elapsed.current)
  },[run])
  useEffect(() => {
    // Read one public snapshot from the configured backend. Never join a raid or request a player profile.
    const controller = new AbortController()
    const timer = setTimeout(()=>controller.abort(),3000)
    let active = true
    fetch(`${tableUrl}?snapshot=1`,{ signal:controller.signal, credentials:'omit', cache:'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(partyModels).catch(()=>partyModels())
      .then(result=>{ if (active) setMembers(result) })
      .finally(()=>clearTimeout(timer))
    return () => { active=false; clearTimeout(timer); controller.abort() }
  },[])
  const progress = useRef<HTMLInputElement>(null)
  const [beat,setBeat] = useState(run.events[0])
  const current=useRef(beat)
  const seek = (ms: number) => {
    elapsed.current = ms
    const event = eventAt(run,ms)
    current.current=event
    setBeat(event)
    draw.current?.(event,ms)
    if (progress.current) progress.current.value = String(ms)
  }
  useEffect(() => {
    draw.current = createPainter(canvas.current!,foreground.current!,run,bridge.current)
    seek(0)
    return () => { draw.current = null }
  },[run])
  useEffect(() => {
    if (paused || !ready) return
    let previous = performance.now(), frame: number
    const tick = (now: number) => {
      const dt = now-previous
      if (dt>=1000/60-1) {
        previous=now
        elapsed.current+=dt*speed
        if (elapsed.current>=run.duration) {
          // The outcome itself holds for five simulation seconds. No reload or new snapshot.
          if (!loop) { seek(run.duration-1); setPaused(true); return }
          elapsed.current=0
        }
        const next = eventAt(run,elapsed.current)
        if (current.current!==next) { current.current=next; setBeat(next) }
        draw.current?.(next,elapsed.current)
        if (progress.current) progress.current.value=String(elapsed.current)
      }
      frame = requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  },[run,paused,speed,ready,loop])
  const message = beat.actor>=0 && members ? beat.text.replace(party[beat.actor].name,()=>members[beat.actor].name) : beat.text
  const living=beat.units.filter(Boolean).length
  const result=beat.kind==='win'||beat.kind==='loss'
  const distribution=result ? beat.shares : beat.kind==='loot' ? splitChest(party.length,beat.chests-1) : null
  const boss=beat.room===run.boss && beat.maxHp>0
  const title=beat.kind==='win'?'Voitto':beat.kind==='loss'?'Tappio':beat.kind==='clear'?'Huone tyhjä':
    beat.foe||(['open','loot'].includes(beat.kind)?'Aarrearkku':beat.kind==='heal'?'Parantava lähde':region.name)
  const controls=(<div className="trial-actions">
    <button onClick={()=>{if(paused && elapsed.current>=run.duration-1) seek(0);setPaused(v=>!v)}} aria-pressed={paused}>{paused?'Jatka':'Tauko'}</button>
    <button aria-label={`Toistonopeus ${speed}×`} onClick={()=>setSpeed(v=>v===4?1:v*2)}>{speed}×</button>
    <button onClick={()=>seek(0)}>Alusta</button>
    <button onClick={()=>{setSeed(n=>n+1);setPaused(false)}}>Uusi retki</button>
    <label>Alue<select value={biome} onChange={e=>setBiome(biomeId(e.target.value))}>
      {Object.entries(biomes).map(([id,r])=><option value={id} key={id}>{r.name}</option>)}
    </select></label>
    <label>Reitti<select value={route} onChange={e=>setRoute(Number(e.target.value))}>
      {routes.map((name,i)=><option value={i} key={name}>{name}</option>)}
    </select></label>
    <label>Siemen {seed}<input ref={progress} type="range" min="0" max={run.duration-1} defaultValue={elapsed.current} aria-label="Retken aikajana" onInput={e=>seek(Number(e.currentTarget.value))}/></label>
    <button onClick={()=>seek(run.events.find(e=>e.start>elapsed.current && ['encounter','open','heal','win','loss'].includes(e.kind))?.start??0)}>Seuraava tapahtuma ›</button>
    <button disabled={!run.events.some(e=>e.kind==='encounter' && e.units.length>=8)} onClick={()=>{
      const swarm=run.events.find(e=>e.kind==='encounter' && e.units.length>=8)
      if(swarm) seek(swarm.start+420)
      if(innerWidth<1100) setPanel(false)
    }}>{region.packs.swarm.name}</button>
    {(['open','boss'] as const).map(key=>{
      const target=run.events.find(e=>key==='open'?e.kind==='open':e.kind==='encounter'&&e.room===run.boss)
      return <button key={key} disabled={!target} onClick={()=>{
        if(target) seek(target.start+(key==='open'?0:500))
        if(innerWidth<1100) setPanel(false)
      }}>{key==='open'?'Arkku':region.boss.name}</button>
    })}
    <small>Testiretki · Ei oikeita palkintoja tai korttikulumaa.</small>
  </div>)
  return <section className={`dr ${embed ? 'dr-embed' : preview ? 'overlay dr-preview' : 'dr-obs'}${backdrop ? ' checkerboard' : ''}`} aria-label={region.name} data-biome={biome}
    data-seed={seed} data-event={beat.kind} data-ready={ready} data-alive={living}>
    {preview && <>
      <header className="preview-toolbar">
        <h1><img className="pirstale-logo" src={`${base}cards/pirstale-logo.webp`} alt="Pirstale"/></h1>
        <div className="preview-actions">
          <span className="table-status">Dungeon Raid · {region.name}</span>
          <a href={`${base}play/`}>Pelaa</a><a href={`${base}play/#workshop`}>Korttipaja</a><a href={`${base}admin/`}>Admin</a>
          <a href={`${base}overlay/?preview=1&boss=${region.boss.id}&hud=1`}>Bossiraidi</a>
          <button onClick={()=>setBackdrop(v=>!v)} aria-pressed={backdrop}>Taustaruutu</button>
          <a href={`${base}overlay/?obs=1&mode=dungeon&seed=${seed}&route=${route}&biome=${biome}${loop?'&loop=1':''}`}>OBS-näkymä ↗</a>
        </div>
      </header>
      <aside className="trial-panel">
        <button className="trial-toggle" onClick={()=>setPanel(v=>!v)} aria-expanded={panel}>Testipöytä <span>{panel?'−':'+'}</span></button>
        {panel && <div className="trial-body">{controls}</div>}
      </aside>
    </>}
    <div className="dr-stage">
      <div className="dr-view">
        <canvas ref={canvas} className="dr-world" width={520} height={312} role="img" aria-label={`${region.name} · ${message}`}/>
        {members && <PartyLayer biome={biome} members={members} bridge={bridge} ready={onReady}/>}
        <canvas ref={foreground} width={1200} height={720} aria-hidden="true"/>
        {members?.map(({name},i)=><div className="dr-foot" key={i} ref={tag=>{bridge.current.tags[i]=tag}}>
          <div className={`actor-nameplate${beat.actor===i?' active':''}`} title={name}>{name}</div>
          <Health hp={beat.hp[i]} max={party[i].hp}/>
        </div>)}
      </div>
    </div>
    <div className="raid-overlay-hud">
      <div className="round-banner">{region.name} · {beat.depth}/{run.path.length-1}　<span>{coins(beat.cents)} kolikkoa</span> · {beat.chests} {beat.chests===1?'arkku':'arkkua'}</div>
      <div className="dr-status" role="status">
        {beat.maxHp>0 && beat.enemyHp>0 && beat.kind!=='loss' ?
          <BossHpPlaque bossId={bossId} bossName={boss?title:`${title} × ${living}`} bossHp={beat.enemyHp} bossMaxHp={beat.maxHp}
            bossResistances={[]} bossWeaknesses={[]} chestMode={false}/> :
          <div className="actor-nameplate active">{ready?`${title} · ${message}`:'Ladataan retkikuntaa…'}</div>}
        {distribution && members && <div className="dr-split" aria-label={result?'Retken osuudet':'Arkun jako'}>
          {members.map(({name},i)=><span key={i}><b title={name}>{name}</b> {result?'':'+'}{coins(distribution[i])}</span>)}
        </div>}
      </div>
      {boss && preview && <div className="dr-boss"><BossCard25D bossId={bossId} bossName={beat.foe} bossHp={beat.enemyHp}
        bossMaxHp={beat.maxHp} bossResistances={[]} bossWeaknesses={[]} chestMode={false}/></div>}
    </div>
  </section>
}
