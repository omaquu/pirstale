import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { tiers } from '../cards/heroes.mjs'
import { KatkoPackCard } from '../viewer/PackKatko43'
import prints from '../viewer/PackKatkoCards.json'
import { useKatkoPacks } from './katkoPacks'
import { sendKatko43 } from './sendKatko43'
import './unit-album.css'

export type UnitPocket = {
  kind: 'unit'; print: typeof prints[number]; id: string; name: string; tierId: string
  inBinderCount: number; inInvCount: number; protectedInvCount?: number; known: boolean
}

export function useUnitAlbum() {
  const {account} = useKatkoPacks()
  return useMemo(() => {
    const owned = account?.ownedUnits
    const slots = prints.map((print): UnitPocket => ({
      kind:'unit', print, id:`katko43-${print.id}`, name:print.name,
      tierId:tiers.find(t => t.label === print.tier)!.id,
      known: Number.isInteger(owned?.[print.id]),
      inBinderCount:owned?.[print.id] ?? 0, inInvCount:account?.freeUnits?.[print.id] ?? 0,
    }))
    const group = (name:string) => {
      const cards = slots.filter(s => s.print.kind === name)
      return {cards, total:cards.length, collected:cards.filter(s => s.inBinderCount > 0).length}
    }
    return {Beast:group('Beast'), Soldier:group('Soldier'), known:slots.every(s => s.known),
      total:slots.length, collected:slots.filter(s=>s.inBinderCount>0).length,
      copies:slots.reduce((n,s)=>n+s.inBinderCount,0)}
  },[account])
}

export function UnitPocketFace({ slot }: { slot: UnitPocket }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const card = slot.print
  return <>
    <button className="unit-album-face" type="button" aria-label={`Katso kortti: ${card.name}`} onClick={()=>{setOpen(true);ref.current?.showModal()}}>
      <KatkoPackCard card={card} thumbnail />
    </button>
    {createPortal(<dialog className="unit-album-detail" ref={ref} aria-label={card.name}
      onClose={()=>setOpen(false)}>
      <div className="unit-album-print">{open && <KatkoPackCard card={card} />}</div>
      <p>{slot.known ? `Omistat ${slot.inBinderCount} · Vapaana raidiin ${slot.inInvCount}` : 'Kokoelmatietoa ei saatu.'}</p>
      <p>Ensimmäinen kappale jää kokoelmaan. Ylimääräisiä voi kouluttaa Kätkössä.</p>
      <button type="button" className="v2-btn-obsidian" onClick={()=>ref.current?.close()}>Sulje</button>{' '}
      {slot.inBinderCount>0 ? <button className="v2-btn-gold" onClick={()=>{ref.current?.close();sendKatko43({unit:card.id})}}>Lähetä Kätköön</button>
        : <button className="v2-btn-gold" onClick={()=>{ref.current?.close();location.hash='shop'}}>Mirellan kauppaan</button>}
    </dialog>,document.body)}
  </>
}