import { useFrame } from '@react-three/fiber'
import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react'
import { Euler, Group, Matrix4, Vector3 } from 'three'
import { tableSlotTransform } from '../formation'
import { ikiDiveWaterContacts, introWaterContact, seaActorTransform, type IkiTrial } from './rig'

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

export function SeaFloatMotion({ active, reducedMotion, trial, children }: {
  active: boolean; reducedMotion: boolean; trial?: IkiTrial; children: ReactNode
}) {
  const transforms = useMemo(() => berths.map(() => new Matrix4()), [])
  const scratch = useMemo(() => ({ angles: new Euler(), pivot: new Vector3(), yaw: new Matrix4(), tilt: new Matrix4() }), [])
  const contacts = useMemo(() => trial?.move === 'dive' ? ikiDiveWaterContacts() : trial?.move === 'intro' ? [introWaterContact] : [], [trial?.move])
  useFrame(({ clock }) => {
    if (!active || reducedMotion) return
    const t = clock.elapsedTime, age = trial ? (performance.now() - trial.at) / 1000 : -1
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
      pivot.set(f.x,0,f.z).applyMatrix4(m)
      m.setPosition(f.x-pivot.x,h-pivot.y,f.z-pivot.z)
    })
  }, -5)
  return <FloatContext.Provider value={active && !reducedMotion ? transforms : still}>{children}</FloatContext.Provider>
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
