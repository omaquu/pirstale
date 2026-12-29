import {maxOfferCards,heroPrint,requestCatalog,tradableHero} from '../src/cards/requestCatalog.mjs'
import {marketTaxPercent} from '../src/player/trading.mjs'

export const requestKinds = ['request_card','fill_request','cancel_request']
export function publicRequest(row, owner) {
  return {id:row.id, own:row.seller===owner, sellerName:row.sellerName, wanted:row.wanted,
    cards:row.cards, offered:row.cards[0], priceCents:row.goldCents, createdAt:row.createdAt}
}

// The caller commits both profiles, the row and its receipt under the Workshop
// writer lock. Work only on the proposed profile, including partial reservations.
export async function planRequest({input,key,next,now,cents,storage,getProfile,raidIds,deliver,activity,name}) {
  const {kind,heroId,itemId,wanted,priceCents,listingId}=input
  const hasCard = heroId != null || itemId != null
  const invalid = {status:400}, unavailable = {status:409}
  if ((heroId != null && itemId != null) || input.awakenedId != null || input.packId != null) return invalid
  const note = (p,title,detail) => activity(p,{category:'shop',icon:'⚖️',title,detail},now)
  const label = id => requestCatalog.get(id)
  function reserve(card) {
    if (!card || typeof card!=='object' || Array.isArray(card) || Object.keys(card).length!==1) return null
    const {heroId,itemId}=card
    if (typeof heroId==='string') {
      const row=next.heroes.find(r=>r.hero.id===heroId)
      if (!tradableHero(row,next.active,next.pendingUpgrade?.targetId) || next.heroes.length<=1) return null
      if (raidIds.includes(heroId)) return null
      next.heroes=next.heroes.filter(r=>r.hero.id!==heroId)
      return {print:heroPrint(row.hero),item:{packId:'card',escrow:row}}
    }
    if(typeof itemId!=='string' || !label(`gear:${itemId}`) || !(next.gearStock?.[itemId]>0)) return null
    next.gearStock={...next.gearStock,[itemId]:next.gearStock[itemId]-1}
    return {print:`gear:${itemId}`,item:{packId:itemId}}
  }
  if (kind==='request_card') {
    if (!label(wanted) || (hasCard && (input.cards!=null || priceCents!=null))) return invalid
    const cards=hasCard ? [heroId!=null?{heroId}:{itemId}] : (input.cards??[])
    if (!Array.isArray(cards) || cards.length>maxOfferCards) return invalid
    const goldCents=priceCents??0
    if (!Number.isSafeInteger(goldCents) || goldCents<0 || goldCents>100000 || (!cards.length&&!goldCents)) return invalid
    if (cents<goldCents) return unavailable
    const mine=await storage.listPackListings(key,now)
    if (mine.filter(r=>r.seller===key && r.mode==='request').length>=10) return unavailable
    const held=[]
    for (const card of cards) {
      const entry=reserve(card)
      if (!entry || entry.print===wanted) return unavailable
      held.push(entry)
    }
    next.gold=(cents-goldCents)/100
    // SQL requires a positive price even for a barter. Only goldCents settles.
    const row={id:crypto.randomUUID(),seller:key,sellerName:name,mode:'request',packId:'request',
      priceCents:goldCents||1,goldCents,createdAt:now,wanted,
      cards:held.map(e=>e.print),reserved:held.map(e=>e.item)}
    return {next:note(next,held.length?'Vaihtotarjous jätetty':'Ostopyyntö jätetty',label(wanted)),listingToAdd:row}
  }
  if (input.cards!=null || priceCents!=null) return invalid
  if (typeof listingId!=='string'|| !/^[a-f0-9-]{36}$/i.test(listingId)) return invalid
  const row=await storage.getPackListing(listingId)
  if (row?.mode!=='request'||!label(row.wanted)) return unavailable
  const own=row.seller===key
  if (own !== (kind==='cancel_request')) return {status:403}
  if (!Array.isArray(row.reserved) || !Number.isSafeInteger(row.goldCents)) return unavailable
  const transfer=(to,from,priceCents)=>({toOwner:to,fromOwner:from,event:'auction',at:now,priceCents})
  function release(credit) {
    let target={...next,gold:(cents+credit)/100}
    for (const item of row.reserved) {
      target=deliver(target,item,!own,own?null:transfer(name,row.sellerName,0))
      if (!target) return null
    }
    return target
  }
  if (own) {
    const refund=release(row.goldCents)
    if (!refund) return unavailable
    return {next:note(refund,'Pyyntö peruttu · varaus palautettu',label(row.wanted)),listingToRemove:row.id}
  }
  const given=reserve(heroId!=null?{heroId}:{itemId})
  if (!given || given.print!==row.wanted) return unavailable
  const owner=await getProfile(row.seller)
  const received=deliver(owner,given.item,true,transfer(row.sellerName,name,row.goldCents))
  if (!received) return unavailable
  const net=row.goldCents-Math.round(row.goldCents*marketTaxPercent/100)
  const paid=release(net)
  if (!paid) return unavailable
  const what=label(row.wanted)
  const terms=amount=>[...row.cards.map(label),...(amount?[`${amount/100} kultaa`]:[])].join(' + ')
  return {listingToRemove:row.id,next:note(paid,`Luovutit: ${what}`,`Sait: ${terms(net)}`),
    other:[row.seller,note(received,`Sait: ${what}`,`Annoit: ${terms(row.goldCents)}`)]}
}
