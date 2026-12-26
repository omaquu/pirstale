import { sendKatko43 } from './sendKatko43'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { workshopFetch } from '../cards/practice'
import { KatkoPackCard } from '../viewer/PackKatko43'
import prints from '../viewer/PackKatkoCards.json'
import './UnitRoster43.css'

export function UnitRoster43({ free }: { free: number[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [picked, choose] = useState<number | null>(null)
  const [notice, show] = useState('')
  const retry = useRef<{unit:number;action:string} | null>(null)
  const [busy, setBusy] = useState(false)
  const options = prints.filter(p => free[p.id] > 0)
  async function commit(unit: number) {
    if (busy || !free[unit]) return
    setBusy(true); show('Ilmoittaudutaan…')
    const args = retry.current?.unit === unit ? retry.current : {unit, action:crypto.randomUUID()}
    retry.current = args
    try {
      const res = await workshopFetch('?katko43=1', {method:'POST',headers:{'Content-Type':'application/json'},
        body: JSON.stringify({op:'unitJoin', args}),signal:AbortSignal.timeout(14000)})
      const data = await res.json()
      if (!res.ok || !data.raidJoined) {
        show(data.error || 'Tarkista, onko ilmoittautuminen auki.')
        if (res.status < 500) retry.current=null
        return
      }
      retry.current=null
      if (!dialog.current?.open) return
      dialog.current.close(); location.hash='battle'
    } catch { show('Vahvistusta ei saatu. Tarkista taistelu tai yritä uudelleen.') }
    finally { setBusy(false);window.dispatchEvent(new Event('pirstale:inventory')) }
  }
  return <>
    <button type="button" onClick={()=>{choose(null); show(''); dialog.current?.showModal()}}>Joukot · Bossiraidi</button>
    {createPortal(<dialog className="unit-roster43" ref={dialog} aria-label="Joukkokortit Kätköön tai bossiraidiin">
      <header><h2>Joukkokortit</h2><button onClick={()=>dialog.current?.close()}>Sulje</button></header>
      <p>Valitse kortti. Kätkössä voit kouluttaa ylimääräiset kappaleet. Raidiin lähtee yksi vapaa kortti sankarin sijasta.</p>
      {!options.length && <p>Ei vapaita joukkoja. Avaa Beast- tai Soldier-pakka Varastossa.</p>}
      <section>{options.map(p=><button type="button" key={p.id} disabled={busy} aria-pressed={p.id===picked}
        onClick={()=>{choose(p.id);show('')}}>
          <span><KatkoPackCard card={p}/></span>{p.name} · {free[p.id]} vapaana
        </button>)}</section>
      <footer><span role="status">{notice}</span>
        {picked!=null && <button disabled={busy||!free[picked]} onClick={()=>commit(picked)}>Lähetä raidiin · {prints[picked].name} · {prints[picked].hp} HP</button>}
        {picked!=null && <button type="button" disabled={busy||!free[picked]} onClick={()=>{
          dialog.current?.close();sendKatko43({unit:picked})
        }}>Lähetä Kätköön</button>}
      </footer>
    </dialog>,document.body)}
  </>
}