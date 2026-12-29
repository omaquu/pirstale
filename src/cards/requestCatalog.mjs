import {activeHeroPacks} from './heroPacks.mjs'
import {supportsTier} from './usvavala.mjs'
import {tiers} from './heroes.mjs'
import {allConsumables,itemTier} from './equipment.mjs'
import {freeForgeHero} from './forgeMaterial.mjs'

// Orders specify a print. Only the player handing it over selects an instance.
export const heroPrint = h => `hero:${h.name}:${h.tier}`
export const maxOfferCards = 10
export const requestCatalog = new Map()
for (const pack of activeHeroPacks) for (const name of pack.heroes) {
  tiers.forEach(({label},tier)=>{
    if (supportsTier(name,tier)) requestCatalog.set(heroPrint({name,tier}), `${name} · ${label}`)
  })
}
for (const item of allConsumables) requestCatalog.set(`gear:${item.id}`, `${item.label} · ${itemTier(item.id).label}`)

// No invisible attachments, worn cards, or hidden improvements in a print-only order.
export function tradableHero(row, active, pending) {
  const c=row?.condition
  return freeForgeHero(row,active,pending) && !c?.spent && !c?.wounds && !c?.fallen && requestCatalog.has(heroPrint(row.hero))
}
