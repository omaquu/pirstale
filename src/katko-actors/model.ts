import { BufferAttribute, BufferGeometry } from 'three'
import { decode42 } from '../katko/rig42-skin.mjs'
import { makeRig } from './motion.mjs'
import { modelFiles } from './units.mjs'

const count = 65536

async function get(name: string) {
  const response = await fetch(`${import.meta.env.BASE_URL}katko43/art/${name}`)
  if (!response.ok) throw Error(`${name}: ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

async function load(id: number) {
  const [low, high, bin] = await Promise.all(modelFiles(id).map(get))
  if (low.length !== count * 10 || high.length !== count * 10) throw Error(`Vajaa IDOL-malli: ${id}`)
  const bytes = new Uint8Array(count * 20)
  bytes.set(low)
  bytes.set(high, low.length)
  const doc = makeRig(id)
  // Validates layout 44 + species and restores sparse corrected points BEFORE upload.
  const { bottom, skin } = decode42(bytes, doc, bin)
  if (!Number.isFinite(bottom)) throw Error(`Virheellinen korkeus: ${id}`)
  // idolView's mixed 20-byte records cannot use a single typed Three interleaved
  // buffer. Split once, keeping the original precision and both skin indices.
  const xyz = new Int16Array(count * 3), shorts = new Int16Array(bytes.buffer)
  const paint = new Uint8Array(count * 4), radius = new Uint8Array(count * 3)
  const q = new Int8Array(count * 4), normals = new Int8Array(count * 3)
  for (let i = 0; i < count; i++) {
    const o = 20 * i
    for (let k = 0; k < 3; k++) {
      xyz[3*i+k] = shorts[10*i+k]
      radius[3*i+k] = bytes[o+10+k]
      normals[3*i+k] = bytes[o+17+k]
    }
    for (let k = 0; k < 4; k++) {
      paint[4*i+k] = bytes[o+6+k]
      q[4*i+k] = bytes[o+13+k]
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(xyz, 3, true))
  geometry.setAttribute('paint', new BufferAttribute(paint, 4, true))
  geometry.setAttribute('radius', new BufferAttribute(radius, 3))
  geometry.setAttribute('q', new BufferAttribute(q, 4, true))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3, true))
  geometry.setAttribute('packedSkin', new BufferAttribute(skin, 4))
  const shadow = new BufferGeometry()
  for (const key of ['position', 'packedSkin']) shadow.setAttribute(key, geometry.getAttribute(key))
  shadow.setDrawRange(0, 8192)
  return { geometry, shadow, doc, bottom }
}

export type RaidModel = Awaited<ReturnType<typeof load>>
const models = new Map<number, { users: number; ready: Promise<RaidModel | null> }>()

// Only geometry and immutable clip data are shared. Every seat owns its pose.
export function acquire(id: number) {
  let entry = models.get(id)
  if (!entry) {
    entry = { users: 0, ready: load(id).catch(error => {
      console.warn('Kätkö: raidihahmoa ei voitu ladata', id, error)
      return null
    }) }
    models.set(id, entry)
  }
  const lease = entry
  lease.users++
  return { ready: lease.ready, release() {
    if (--lease.users) return
    // Keep an in-flight load across a StrictMode remount or seat reassignment.
    void lease.ready.then(model => {
      if (lease.users || models.get(id) !== lease) return
      models.delete(id)
      model?.shadow.dispose()
      model?.geometry.dispose()
    })
  } }
}
