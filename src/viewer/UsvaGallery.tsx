import { useMemo, useRef, useState } from 'react'
import { assembleCard } from '../cards/card'
import { packArt, pirstaleLogo } from '../cards/artUrls'
import { starterDraft, collection } from '../cards/equipment.mjs'
import { starterHero, drawHero, tiers } from '../cards/heroes.mjs'
import { forPack, getCatalogRules } from '../cards/catalogRules.mjs'
import { drawPack, packCounts } from '../cards/packPools.mjs'
import { usvaPack, usvavala } from '../cards/usvavala.mjs'
import { heroPackChance } from '../cards/playerWikiCatalog.mjs'
import { HeroCard } from './HeroCard'
import { PackOpeningModal } from './PackOpeningModal'
import { awardedItems } from './PackRewardCards'
import './workshop.css'
import './usva.css'

const base = import.meta.env.BASE_URL
const designs = [...usvavala].reverse()
const percent = new Intl.NumberFormat('fi-FI',{style:'percent',maximumFractionDigits:2})

// A read-only print proof: use the same pools and card components, but never post a grant.
export default function UsvaGallery() {
  const [picked,setPicked] = useState(()=>designs.find(d=>d.id===location.hash.slice(1)) ?? designs[0])
  const [opening,setOpening] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const card = useMemo(()=>assembleCard({ ...starterDraft, background:usvaPack.background,
    hero:{ ...starterHero, ...picked, packId:usvaPack.id } }),[picked])
  function select(d:typeof picked) {
    setPicked(d); history.replaceState(null,'',`#${d.id}`)
  }
  async function samplePack() {
    const rules=forPack(getCatalogRules(),usvaPack.id)
    const hero=drawHero('preview',Math.random,0,usvaPack,rules)
    if(!hero) return null
    const items=awardedItems(drawPack([],0,packCounts.themedGear,collection,rules))
    return {heroes:[assembleCard({...starterDraft,background:usvaPack.background,hero})],items}
  }
  return <main className="usva">
    <header><img src={pirstaleLogo} alt="Pirstale"/><h1>Usvavala</h1><a href={`${base}play/#wiki/pakka/usvavala`}>Peliwiki ↗</a></header>
    <div className="usva-layout">
      <section className="usva-proof" aria-label="Kortin esikatselu">
        <HeroCard key={picked.id} card={card} fusion={0} target={stage}/>
        <p>{picked.tier>=2?'Liikuta osoitinta tai sormea kortin päällä.':'Painettu kuvitus · Ei syvyysliikettä'}</p>
      </section>
      <section className="usva-set">
        <div className="usva-summary">
          <button className="usva-foil" aria-label="Kokeile pakan avaamista" onClick={()=>setOpening(true)}><img alt="Usvavala" src={packArt(usvaPack.id)}/></button>
          <div><small>HAHMOSARJA　/　{usvavala.length} KORTTIA</small>
            <h2>{picked.name} · {picked.title}</h2><p>{tiers[picked.tier].label}　·　{picked.affinity}　·　{percent.format(heroPackChance(picked.name,picked.tier,usvaPack.id))} / pakka</p>
            <button className="usva-open" onClick={()=>setOpening(true)}>Avaa koepakka</button><span>Ei kuluta pakkoja</span>
          </div>
        </div>
        <div className="usva-grid">{designs.map(d=><button key={d.id} onClick={()=>select(d)} aria-pressed={d===picked}>
          <img src={`${base}cards/nyx/usvavala/${d.id}.webp`} alt=""/>
          <b>{d.name}</b><small style={{color:tiers[d.tier].color}}>{tiers[d.tier].label}</small>
        </button>)}</div>
      </section>
    </div>
    {opening && <PackOpeningModal packId={usvaPack.id} name="Usvavala · koepakka" onCut={samplePack} onClose={()=>setOpening(false)}
      collectLabel="Katso nostettua hahmoa" onCollect={pack=>{const d=designs.find(h=>h.name===pack.heroes[0].name);if(d) select(d);setOpening(false)}}/>}
  </main>
}
