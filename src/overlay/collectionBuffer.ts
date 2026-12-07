import accessories from '../../public/cards/actors/gear-accessories.json'
import weapons from '../../public/cards/actors/gear-weapons.json'

const manifests = { 'gear-accessories': accessories, 'gear-weapons': weapons }
type Bundle = keyof typeof manifests
const cache = new Map<Bundle,Promise<ArrayBuffer>>()

export function collectionBuffer(bundle: Bundle, ids: (string | null)[]) {
  const manifest = manifests[bundle]
  if (!ids.some(id => id && Object.hasOwn(manifest,id))) return null
  const existing = cache.get(bundle)
  if (existing) return existing
  const size = Math.max(...Object.values(manifest).map(([offset,length])=>offset+length*16))
  const pending = fetch(import.meta.env.BASE_URL+'cards/actors/'+bundle+'.splatbin?v='+size)
    .then(async response => {
      if (!response.ok) throw new Error('Varusteen geometriaa ei voitu ladata.')
      const data = await response.arrayBuffer()
      if (data.byteLength!==size) throw new Error('Virheellinen varustetiedosto.')
      return data
    }).catch(error=>{cache.delete(bundle);throw error})
  cache.set(bundle,pending)
  return pending
}
