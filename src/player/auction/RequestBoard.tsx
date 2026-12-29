import {useState} from 'react'
import {maxOfferCards, heroPrint, requestCatalog, tradableHero} from '../../cards/requestCatalog.mjs'
import type {PracticeTable} from '../../cards/card'
import {marketTaxPercent} from '../trading.mjs'
import type {MarketAction} from '../MarketScenes'
import './requests.css'

export type CardRequest = {id:string;own:boolean;sellerName:string;wanted:string;cards:string[];priceCents:number}
type Props = {
  rows?:CardRequest[];heroes:PracticeTable['heroes'];stock:Record<string,number>
  active?:string|null;pending?:string;balance:number;blocked:boolean;trade:(action:MarketAction,onCommitted?:()=>void)=>Promise<void>
}
type Copy = {id:string;print:string;label:string;count?:number;payload:{heroId:string}|{itemId:string}}
const catalog = [...requestCatalog.entries()].sort((a,b)=>a[1].localeCompare(b[1],'fi'))
const money = (c:number)=>`${(c/100).toFixed(2).replace('.',',')} kultaa`
const net = (c:number)=>money(c-Math.round(c*marketTaxPercent/100))
const label = (id:string)=>requestCatalog.get(id) ?? 'Tuntematon kortti'

function terms(cards:string[],price:number) {
  const counts=new Map<string,number>()
  for(const id of cards) counts.set(id,(counts.get(id)??0)+1)
  const parts=[...counts].map(([id,n])=>`${n} × ${label(id)}`)
  if(price) parts.push(money(price))
  return parts.join(' + ')
}

function RequestRow({row,copies,trade,blocked}:Pick<Props,'trade'|'blocked'> & {row:CardRequest;copies:Copy[]}) {
  const [picked,setPicked]=useState('')
  const eligible=copies.filter(c=>c.print===row.wanted)
  const copy=eligible.find(c=>c.id===picked)
  const offered=terms(row.cards,row.priceCents)
  const copyLabel=(c:Copy)=>'heroId' in c.payload ? `Kappale · ${c.payload.heroId.slice(-6)}` : `Luovuta 1 (varastossa ${c.count})`
  return <article className="request-row">
    <small>{row.own?'Oma pyyntö':row.sellerName} · {row.cards.length?'Vaihto':'Ostopyyntö'}</small>
    <h4>{label(row.wanted)}</h4><p>Tarjous: <b>{offered}</b></p>
    {row.own ? <button className="player-button" disabled={blocked} onClick={()=>void trade({kind:'cancel_request',listingId:row.id})}>Peru ja palauta varaus</button>
      : !eligible.length ? <small>Ei vapaata, täysikuntoista korttia.</small> : <>
        <select aria-label="Luovutettava kortti" value={copy?.id??''} onChange={e=>setPicked(e.target.value)}>
          <option value="">Valitse luovutettava kortti…</option>
          {eligible.map(c=><option key={c.id} value={c.id}>{copyLabel(c)}</option>)}
        </select>
        {row.priceCents>0 && <p>Kultaa veron jälkeen: {net(row.priceCents)}.</p>}
        <button className="player-button" disabled={!copy || blocked} onClick={()=>{
          if(copy) void trade({kind:'fill_request',listingId:row.id,...copy.payload})
        }}>{row.cards.length?'Hyväksy vaihto':'Myy valittu kortti'}</button>
      </>}
  </article>
}

export function RequestBoard({rows,heroes,stock,active,pending,balance,trade,blocked}:Props) {
  const [swap,setSwap]=useState(false)
  const [wanted,setWanted]=useState('')
  const [basket,setBasket]=useState<Copy[]>([])
  const [amount,setAmount]=useState('')
  const [filter,setFilter]=useState('')
  if(!rows) return <aside className="auction-wing request-board">Vaihdot ja ostopyynnöt vaativat ajantasaisen pelipalvelimen.</aside>
  const copies:Copy[]=[]
  for(const row of heroes??[]) if(tradableHero(row,active,pending)) {
    const print=heroPrint(row.hero), heroId=row.hero.id
    copies.push({id:`copy:${heroId}`,print,label:`${label(print)} · ${heroId.slice(-6)}`,payload:{heroId}})
  }
  for(const [itemId,count] of Object.entries(stock)) {
    const print=`gear:${itemId}`
    if(count>0 && requestCatalog.has(print)) copies.push({id:print,print,count,label:`${label(print)} ×${count}`,payload:{itemId}})
  }
  const available=(id:string)=>copies.find(c=>c.id===id)
  const used=(id:string)=>basket.filter(c=>c.id===id).length
  const remaining=(c:Copy)=>(c.count??1)-used(c.id)
  const intact=basket.every(c=>{
    const current=available(c.id)
    return current && current.print===c.print && current.print!==wanted && remaining(current)>=0
  })
  const priceCents=/^\d{1,4}([.,]\d{1,2})?$/.test(amount)?Math.round(Number(amount.replace(',','.'))*100):0
  const goldOK=(amount==='' && swap) || (priceCents>0 && priceCents<=100000 && priceCents<=Math.round(balance*100))
  const valid=goldOK && (!swap || (basket.length>0 && intact))
  const count=rows.filter(r=>r.own).length
  const visible=rows.filter(r=>[label(r.wanted),...r.cards.map(label),r.sellerName].join(' ').toLowerCase().includes(filter.trim().toLowerCase()))
  return <>
    <aside className="auction-wing request-board" aria-label="Uusi korttipyyntö">
      <h3 className="auction-wing-title">Uusi pyyntö · {count}/10</h3>
      <div className="auction-nav">{['Ostopyyntö','Korttivaihto'].map((name,i)=><button type="button" className="player-button" key={name} aria-pressed={swap===!!i} disabled={blocked} onClick={()=>{if(swap!==!!i){setSwap(!!i);setAmount('');setBasket([])}}}>{name}</button>)}</div>
      <label>Haluan kortin<select disabled={blocked} value={wanted} onChange={e=>{setWanted(e.target.value);setBasket([])}}>
        <option value="">Valitse kortti…</option>
        {['hero:','gear:'].map(prefix=><optgroup key={prefix} label={prefix==='hero:'?'Hahmot':'Aseet ja varusteet'}>
          {catalog.filter(([id])=>id.startsWith(prefix)).map(([id,title])=><option value={id} key={id}>{title}</option>)}
        </optgroup>)}
      </select></label>
      {swap && <>
        <label>Tarjoan vaihdossa · {basket.length}/{maxOfferCards}
          <select aria-label="Lisää kortti tarjoukseen" value="" disabled={blocked || !wanted || basket.length>=maxOfferCards} onChange={e=>{
            const chosen=available(e.target.value)
            if(chosen && remaining(chosen)>0 && chosen.print!==wanted) setBasket([...basket,chosen])
          }}>
            <option value="">{wanted?'Lisää kortti…':'Valitse ensin haluamasi kortti'}</option>
            {copies.filter(c=>c.print!==wanted && remaining(c)>0).map(c=><option key={c.id} value={c.id}>{c.count?`${label(c.print)} ×${remaining(c)}`:c.label}</option>)}
          </select>
        </label>
        {basket.map((c,i)=><div className="offer-copy" key={`${c.id}-${i}`}>
          <span>{c.count?label(c.print):c.label}</span>
          <button type="button" className="player-button" aria-label={`Poista ${c.label}`} disabled={blocked} onClick={()=>setBasket(basket.filter((_,k)=>i!==k))}>Poista</button>
        </div>)}
        {!intact && <small role="alert">Varasto muuttui. Poista puuttuva kortti tarjouksesta.</small>}
      </>}
      <label>{swap?'Kultaa lisäksi (valinnainen)':'Tarjoan kultaa'}<input disabled={blocked} value={amount} inputMode="decimal" placeholder="0,01–1 000,00" onChange={e=>setAmount(e.target.value.trim())}/></label>
      {amount && !goldOK && <small role="alert">Tarkista summa ja kultasaldosi.</small>}
      {wanted && valid && <p>Saat <b>{label(wanted)}</b>. Annat {terms(basket.map(c=>c.print),priceCents)}.</p>}
      <button className="player-button" disabled={blocked || !wanted || !valid || count>=10} onClick={()=>{
        if(!wanted || !valid) return
        void trade({kind:'request_card',wanted,cards:basket.map(c=>c.payload),priceCents},()=>{setAmount('');setBasket([])})
      }}>{swap?'Julkaise vaihtotarjous':'Julkaise ostopyyntö'}</button>
      <small>Varaamme tarjouksesi heti hyväksymiseen tai peruutukseen asti. Vero on {marketTaxPercent} % vain kullan osuudesta.</small>
      <small>Voit vaihtaa vapaita, täysikuntoisia peruskortteja ilman varusteita tai päivityksiä. Aktiivinen hahmo ja Kätkön sankarit eivät ole vaihdettavissa.</small>
    </aside>
    <div className="auction-wing-center" aria-hidden="true"/>
    <aside className="auction-wing request-board" aria-label="Avoimet pyynnöt">
      <h3 className="auction-wing-title">Avoimet pyynnöt · {visible.length}</h3>
      <input type="search" aria-label="Etsi pyyntöä" value={filter} placeholder="Hae korttia tai pelaajaa" onChange={e=>setFilter(e.target.value)}/>
      {!visible.length && <p>{filter?'Ei hakutuloksia.':'Ei vielä pyyntöjä. Voit jättää ensimmäisen.'}</p>}
      {visible.map(row=><RequestRow key={row.id} row={row} copies={copies} trade={trade} blocked={blocked}/>)}
    </aside>
  </>
}
