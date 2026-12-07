import { useFrame } from '@react-three/fiber'
import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react'
import { Euler, Group, Matrix4, Vector3 } from 'three'
import { CARD_SLOT_SCALE, TABLE_SLOT_COUNT, tableSlotTransform } from '../formation'
import { raidCardDebuffs, raidCardHealth } from '../raidCardLayout'
import { ikiDiveWaterContacts, introWaterContact, seaActorTransform, type IkiTrial, type WaterContact } from './rig'

export const seaRadii: [number, number] = [4.33 * .86, 4.33 * 1.08]
export const seaBuoyPositions = [[-3.18, -.56], [3.18, -.56]] as const
const berths = [
  ...Array.from({ length: 12 }, (_, i) => {
    const { position: [x,,z], rotation } = tableSlotTransform(i)
    return { x, z, yaw: rotation[2], phase: i * .39, rock: .64 }
  }),
  ...Array.from({ length: 12 }, (_, i) => {
    const { position: [x,,z], yaw } = seaActorTransform(i)
    return { x, z, yaw, phase: i * .86, rock: 1 }
  }),
  ...seaBuoyPositions.map(([x,z], i) => ({ x, z, yaw: 0, phase: i * 1.7, rock: 1.22 })),
]
const still = berths.map(() => new Matrix4())
const FloatContext = createContext(still)
export const useSeaFloats = () => useContext(FloatContext)

function smoothUnit(value: number) {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}

// Water displacement at a card berth. Keep these components and impact rings in
// step with seaSurface and impactWave in SeaSplatSurface. All distances are world units.
export function cardWaterHeight(x: number, z: number, t: number, age: number, contacts: WaterContact[]) {
  const px = x * 6.9 / seaRadii[0], pz = z * 8.6 / seaRadii[1] + 2.1
  const crest = Math.sin(.52*px + .83*pz - 1.44*t)
  let height = .62 * (.235*crest + .092*crest*crest - .046
    + .10*Math.sin(-1.69*px + 1.24*pz - 2.01*t) + .031*Math.sin(2.84*px + 1.59*pz + 2.57*t))
  for (const hit of contacts) {
    const s = age-hit.at
    if (s <= 0 || s >= 2.50) continue
    const front = .08 + 1.23*s, width = .14 + .075*s
    const d = (Math.hypot(x-hit.x,z-hit.z)-front)/width
    if (d > 3 || d < -5) continue
    const gain = .255 * hit.strength * smoothUnit(s/.11) * (1-smoothUnit((s-.75)/1.75)) / (1+.38*front)
    height += gain * (Math.exp(-d*d) + .39*Math.exp(-((d+2.3)**2)))
  }
  return -.10 + height
}

// Cover the front and both status strips so swell between seats cannot hide the HUD.
const cardSupports = berths.slice(0, TABLE_SLOT_COUNT).map(f => {
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw)
  const halfWidth = Math.max(raidCardHealth.width, raidCardDebuffs.width) * CARD_SLOT_SCALE / 2
  // The card's top end points toward negative berth-local Z.
  const near = (-raidCardHealth.y + raidCardHealth.height / 2) * CARD_SLOT_SCALE
  const far = (-raidCardDebuffs.y - raidCardDebuffs.height / 2) * CARD_SLOT_SCALE
  return Array.from({ length: 55 }, (_, k) => {
    const u = ((k % 5) / 4 * 2 - 1) * halfWidth
    const v = far + (near - far) * Math.floor(k / 5) / 10
    return { dx: c*u+s*v, dz: -s*u+c*v }
  })
})

export function SeaFloatMotion({ active, reducedMotion, trial, children }: {
  active: boolean; reducedMotion: boolean; trial?: IkiTrial; children: ReactNode
}) {
  const transforms = useMemo(() => berths.map(() => new Matrix4()), [])
  const scratch = useMemo(() => ({ angles: new Euler(), pivot: new Vector3(), yaw: new Matrix4(), tilt: new Matrix4() }), [])
  const contacts = useMemo(() => trial?.move === 'dive' ? ikiDiveWaterContacts() : trial?.move === 'intro' ? [introWaterContact] : [], [trial?.move])
  useFrame(({ clock }) => {
    if (!active) return
    const t = reducedMotion ? 0 : clock.elapsedTime, age = trial && !reducedMotion ? (performance.now() - trial.at) / 1000 : -1
    const { angles, pivot, yaw, tilt } = scratch
    berths.forEach((f,i) => {
      const px = f.x * 6.9 / seaRadii[0], pz = f.z * 8.6 / seaRadii[1] + 2.1
      const a = .52 * px + .83 * pz - t * 1.44, b = -1.69 * px + 1.24 * pz - t * 2.01
      const crest = Math.sin(a)
      let h = .44 * (.235 * crest + .092 * crest * crest - .046 + .10 * Math.sin(b))
      let pitch = .057 * f.rock * Math.sin(a + .83 + f.phase * .1)
      let roll = .071 * f.rock * Math.cos(b + f.phase * .16)
      for (const hit of contacts) {
        const s = age - hit.at
        if (s <= 0 || s >= 2.5) continue
        const dx = f.x - hit.x, dz = f.z - hit.z, distance = Math.hypot(dx, dz)
        const front = .08 + 1.23 * s, width = .14 + .075 * s
        const d = (distance - front) / width
        if (d > 3 || d < -5) continue
        const trailing = d + 2.3, lead = Math.exp(-d*d), back = .39 * Math.exp(-trailing*trailing)
        const gain = .255 * hit.strength * smoothUnit(s/.11) * (1-smoothUnit((s-.75)/1.75)) / (1+.38*front)
        h += gain * (lead+back) * .78
        const slope = Math.max(-.18,Math.min(.18,-2*gain*(d*lead+trailing*back)/width)) / Math.max(distance,.001)
        pitch -= slope * (Math.sin(f.yaw)*dx+Math.cos(f.yaw)*dz)
        roll += slope * (Math.cos(f.yaw)*dx-Math.sin(f.yaw)*dz)
      }
      const m = transforms[i]
      m.makeRotationY(f.yaw).multiply(tilt.makeRotationFromEuler(angles.set(pitch,0,roll,'XYZ'))).multiply(yaw.makeRotationY(-f.yaw))
      if (i < TABLE_SLOT_COUNT) {
        const e = m.elements
        // h keeps the card and the status strips above the same wave crest.
        h = -Infinity
        for (const { dx, dz } of cardSupports[i]) {
          const wx=f.x+e[0]*dx+e[8]*dz, wz=f.z+e[2]*dx+e[10]*dz
          const plane = e[1]*dx + e[9]*dz
          h = Math.max(h, cardWaterHeight(wx,wz,t,age,contacts) - plane)
        }
        h += .022
      }
      pivot.set(f.x,0,f.z).applyMatrix4(m)
      m.setPosition(f.x-pivot.x,h-pivot.y,f.z-pivot.z)
    })
    // Lift cards in troughs just enough to keep adjacent status strips readable
    // in the raid camera. Each card still clears its own crest and keeps its tilt.
    const maxHeightStep = .045
    for (let i = 1; i < TABLE_SLOT_COUNT; i++) {
      const current = transforms[i].elements
      current[13] = Math.max(current[13], transforms[i - 1].elements[13] - maxHeightStep)
    }
    for (let i = TABLE_SLOT_COUNT - 2; i >= 0; i--) {
      const current = transforms[i].elements
      current[13] = Math.max(current[13], transforms[i + 1].elements[13] - maxHeightStep)
    }
  }, -5)
  return <FloatContext.Provider value={active ? transforms : still}>{children}</FloatContext.Provider>
}

export function SeaFloatGroup({ index, active, children }: { index: number; active: boolean; children: ReactNode }) {
  const group = useRef<Group>(null)
  const transforms = useSeaFloats()
  useFrame(() => {
    if (group.current) {
      group.current.matrix.copy(transforms[index])
      group.current.matrixWorldNeedsUpdate = true
    }
  }, -4)
  return active ? <group ref={group} matrixAutoUpdate={false}>{children}</group> : <>{children}</>
}
