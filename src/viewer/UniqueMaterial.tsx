import {useEffect, useMemo, useState} from 'react'
import {allConsumables, itemTier} from '../cards/equipment.mjs'
import {tiers} from '../cards/heroes.mjs'
import {freeForgeHero} from '../cards/forgeMaterial.mjs'
import type {PracticeTable} from '../cards/card'
import {loadCollection} from './playerProfile'
import './uniqueMaterial.css'

type Material = {sacrificeKind:'gear'|'awakened'|'hero'; sacrificeId:string; label:string; rank:number}
const keyOf = (m:Material)=>`${m.sacrificeKind}:${m.sacrificeId}`

// Selection is scoped to the precise base and disappears on a stock change or attempt.
export function useUniqueMaterial(state:PracticeTable|undefined, itemId?:string, awakenedId?:string) {
  const [picked,setPicked] = useState('')
  const base = `${itemId}:${awakenedId ?? ''}`
  const choices = useMemo(()=>{
    const list:Material[]=[]
    if (!itemId || !state?.uniqueMaterial67) return list
    const favs=loadCollection().favorites ?? []
    for (const item of allConsumables) {
      const available=(state.gearStock?.[item.id]??0)-(!awakenedId && item.id===itemId ? 1:0)
      if (available<=0) continue
      const tier=itemTier(item.id)
      list.push({sacrificeKind:'gear',sacrificeId:item.id,label:`${item.label} · ${tier.label} ×${available}`,rank:tiers.findIndex(t=>t.id===tier.tier)})
    }
    for (const card of state.awakenedGear??[]) {
      const item=allConsumables.find(c=>c.id===card.itemId)
      if (item && card.id!==awakenedId) list.push({sacrificeKind:'awakened',sacrificeId:card.id,rank:7,
        label:`${item.label} · päivitetty ${card.qualityPct}% · ${card.id.slice(-6)}`})
    }
    for(const row of state.heroes??[]) {
      const hero=row.hero
      if (!freeForgeHero(row,state.active,state.pendingUpgrade?.targetId) || favs.includes(hero.id) || state.reservedRaidIds?.includes(hero.id)) continue
      list.push({sacrificeKind:'hero',sacrificeId:hero.id,rank:hero.tier,
        label:`${hero.name} · ${tiers[hero.tier]?.label} · ${hero.id.slice(-6)}`})
    }
    return list.sort((a,b)=>a.rank-b.rank || a.label.localeCompare(b.label,'fi'))
  },[state,itemId,awakenedId])
  const selected=choices.find(m=>base+'|'+keyOf(m)===picked)
  useEffect(()=>{ if(!selected && picked) setPicked('') },[selected,picked])
  const choose=(key:string)=>setPicked(key?base+'|'+key:'')
  return {supported:state?.uniqueMaterial67,choices,selected,choose,reset:()=>setPicked(''),payload:selected?{sacrificeKind:selected.sacrificeKind,sacrificeId:selected.sacrificeId}:{}}
}

export function UniqueMaterial({picker,busy}:{picker:ReturnType<typeof useUniqueMaterial>;busy:boolean}) {
  const {choices,selected,choose}=picker
  if (!picker.supported) return <p className="unique-material">Unique-päivitys odottaa pelipalvelimen päivitystä.</p>
  return <label className="unique-material">
    <b>Unique · 1 uhrikortti</b>
    <span>Mikä tahansa vapaa hahmo, ase tai varuste käy. Myös Common.</span>
    <select aria-label="Valitse uhrikortti" disabled={busy || !choices.length} value={selected?keyOf(selected):''} onChange={e=>choose(e.target.value)}>
      <option value="">{choices.length?'Valitse kortti…':'Ei vapaita kortteja'}</option>
      {choices.map(m=><option key={keyOf(m)} value={keyOf(m)}>{m.label}</option>)}
    </select>
    {selected && <strong>{selected.label}</strong>}
    <small>Uhrikortti kuluu myös epäonnistuessa. Pohjakortti säilyy.</small>
  </label>
}
