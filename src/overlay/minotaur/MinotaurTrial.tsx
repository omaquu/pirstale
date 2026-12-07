import { useEffect, useRef, useState } from 'react'
import { assembleCard } from '../../cards/card'
import { starterDraft } from '../../cards/equipment.mjs'
import { lilithHero, starterHero } from '../../cards/heroes.mjs'
import { DevRenderPanel } from '../DevRenderPanel'
import { actorTransform, TABLE_SLOT_COUNT } from '../formation'
import { RaidScene, type DamagePopup, type TableCardSlot } from '../RaidScene'
import { MinotaurArena } from './MinotaurArena'
import { moves, type MinotaurMove, type Trial } from './motion'
import './trial.css'

const bossHpMax=180
const trialCrew=Array.from({length:TABLE_SLOT_COUNT},(_,i):TableCardSlot=>{
  const draft={...starterDraft,hero:i%2?lilithHero:starterHero,player:`Pelaaja ${i+1}`,weapon:['blade','wand','bow','shield'][i%4]}
  const card=assembleCard(draft)
  return {id:`labyrinth-${i}`,draft,card,hp:card.condition.maximum,maxHp:card.condition.maximum,wear:0,ult:0,seed:i+1,keepVisible:true}
})
export default function MinotaurTrial(){
  const [slots,setSlots]=useState(trialCrew),[bossHp,setBossHp]=useState(bossHpMax)
  const [trial,setTrial]=useState<Trial>(),[busy,setBusy]=useState(false),[target,setTarget]=useState(5)
  const [popups,setPopups]=useState<DamagePopup[]>([]),[flipped,setFlipped]=useState<Record<string,boolean>>({})
  const [hitAt,setHitAt]=useState(-Infinity),[defeatAt,setDefeatAt]=useState(-Infinity)
  const timers=useRef<number[]>([])
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const clear=()=>{timers.current.forEach(window.clearTimeout);timers.current=[]}
  useEffect(()=>()=>{timers.current.forEach(window.clearTimeout)},[])
  function cast(move:MinotaurMove){
    if(busy||bossHp<=0||slots[target].hp<=0)return
    clear();setPopups([])
    const key=target,position=actorTransform(key,slots.length).position,at=performance.now()
    const {damage,impact,duration}=moves[move]
    setTrial({at,move,target:position});setBusy(true)
    timers.current.push(window.setTimeout(()=>{
      const now=performance.now()
      setSlots(old=>old.map((slot,i)=>i===key?{...slot,hp:Math.max(0,slot.hp-damage),hitAt:now,fallen:slot.hp<=damage}:slot))
      setPopups([{id:`minotaur-${at}`,position:[position[0],position[1]+.88,position[2]],damage}])
    },impact*1000),window.setTimeout(()=>{setBusy(false);setPopups([]);setTrial(undefined)},duration*1000))
  }
  function strikeBoss(){
    if(busy||bossHp<=0)return
    const now=performance.now(),damage=Math.min(bossHp,30),hp=bossHp-damage
    setBossHp(hp);setHitAt(now)
    setPopups([{id:`hero-${now}`,damage,position:[0,1.98,-2.36]}])
    clear();timers.current.push(window.setTimeout(()=>setPopups([]),1100))
    if(hp===0)setDefeatAt(now)
  }
  function reset(){
    clear();setSlots(trialCrew);setBossHp(bossHpMax);setTarget(5);setHitAt(-Infinity);setDefeatAt(-Infinity)
    setTrial(undefined);setPopups([]);setFlipped({});setBusy(false)
  }
  return <main className="labyrinth-trial">
    <div className="labyrinth-canvas">
      <RaidScene slots={slots} bossId="kalma" bossName="Minotaurus" bossHp={bossHp} bossMaxHp={bossHpMax}
        bossHitAt={hitAt} bossAttackAt={-Infinity} bossShatterAt={defeatAt} chestOpenAt={defeatAt}
        bossResistances={['stone']} bossWeaknesses={['ice']} popups={popups} reducedMotion={reduced}
        arenaPreview={<MinotaurArena trial={trial} defeated={bossHp<=0} reducedMotion={reduced}/>}
        flippedIds={flipped} onFlipSlot={id=>setFlipped(prev=>({...prev,[id]:!prev[id]}))}/>
    </div>
    <section className="labyrinth-controls" aria-label="Minotauruksen testiareena">
      <h1>Minotaurus <small>Testiareena</small></h1>
      <label>Kohde <select value={target} disabled={busy} onChange={e=>setTarget(Number(e.target.value))}>
        {slots.map((slot,i)=><option value={i} key={slot.id}>{slot.card.player} · {slot.hp} HP</option>)}
      </select></label>
      <div className="labyrinth-actions">
        {(['charge','slam'] as const).map(move=><button type="button" key={move} disabled={busy||!bossHp||!slots[target].hp} onClick={()=>cast(move)}>{moves[move].name}</button>)}
        <button type="button" disabled={busy||!bossHp} onClick={strikeBoss}>Iske bossia</button>
        <button type="button" onClick={reset}>Aloita alusta</button>
      </div>
    </section>
    <DevRenderPanel />
  </main>
}
