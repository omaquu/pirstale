import { playerSession } from './account'

type Destination = {heroId:string; name:string} | {unit:number}
let pending: {owner:string; card:Destination} | undefined
// Navigation only. The authoritative campaign must still accept the assignment or training.
export function sendKatko43(card:Destination) {
  const owner=playerSession()?.profileId
  if(!owner)return
  pending={owner,card}
  location.hash='hideout'
}
export function takeKatko43(owner:string|undefined) {
  const next=pending
  pending=undefined
  return next && next.owner===owner ? next.card : undefined
}