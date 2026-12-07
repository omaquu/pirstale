import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  Color, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, Object3D, Vector3,
} from 'three'
import { spiderArrival, spiderCue, spiderDefeat, spiderDescent } from '../../cards/varjolukkiCinematic.mjs'
import { WEB_SHOT_LAUNCH_MS, WebShot } from '../../effects/boss/lukki/seittilaukaus/effect'
import { BOSS_POS } from '../formation'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { caveFloorHeight } from './SpiderCavern'

const caveCeiling = [0, 4.65, -3.32] as const
const webTargets: [number, number, number][] = [[.2, 4.26, -3.45], [-1.52, 3.78, -3.65], [1.50, 3.91, -3.35]]
const webOrigin: [number, number, number] = [0, 1.48, -3.23]
const yAxis = new Vector3(0, 1, 0)
const chestScale = .87
export const spiderChestPosition: [number, number, number] = [0, caveFloorHeight(0, -2.02), -2.02]
export const spiderLootOrigin: [number, number, number] = [
  spiderChestPosition[0], spiderChestPosition[1] + .23, spiderChestPosition[2],
]

const pseudoRandom = (seed: number) => {
  const n = Math.sin(seed * 134.73 + 14.81) * 43758.5453
  return n - Math.floor(n)
}

const stones = Array.from({ length: 30 }, (_, i) => {
  const random = (offset: number) => pseudoRandom(i * 11 + offset)
  return {
    x: (random(1) - .5) * 5.4, z: -3.35 + random(2) * 2.12,
    startY: 3.9 + random(3) * .75, delay: random(4) * .78,
    size: .035 + random(5) ** 2 * .12, twist: random(6) * 6.28,
    slide: (random(7) - .5) * .32, color: new Color().setHSL(.70, .15, .16 + random(8) * .25),
  }
})

const dustPuffs = Array.from({ length: 23 }, (_, i) => ({
  azimuth: i * 2.399963, speed: .47 + pseudoRandom(i + 319) * 1.2,
  lift: pseudoRandom(i + 179) * .35, scale: .13 + pseudoRandom(i + 96) * .19,
}))

function CaveDebris({ impactAt, chest = false, reducedMotion }: {
  impactAt: number; chest?: boolean; reducedMotion: boolean
}) {
  const rockMesh = useRef<InstancedMesh>(null)
  const dustMesh = useRef<InstancedMesh>(null)
  const dustMaterial = useRef<MeshBasicMaterial>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const [centerX, , centerZ] = chest ? spiderChestPosition : BOSS_POS

  useFrame(() => {
    const age = (performance.now() - impactAt) / 1000
    const rocks = rockMesh.current
    const dust = dustMesh.current
    if (rocks) {
      rocks.visible = !reducedMotion && age >= -.46 && age < 3.2
      if (rocks.visible) {
        stones.forEach((stone, i) => {
          const x = chest ? stone.x * .34 + centerX : stone.x
          const z = chest ? centerZ + (stone.z + 2.3) * .46 : stone.z
          const t = age + .46 - stone.delay
          const size = t > 0 ? stone.size * (1 - spiderCue(age, 2.38, 3.18)) : 0
          const floor = caveFloorHeight(x, z) + size * .5
          const contact = Math.sqrt((stone.startY - floor) / 7.9)
          const elapsed = Math.max(0, t)
          const after = Math.max(0, t - contact)
          const bounce = Math.max(0, after * (1.13 - after * 4.8))
          dummy.position.set(x + Math.min(after, .24) * stone.slide, Math.max(floor, stone.startY - 7.9 * elapsed ** 2) + bounce, z)
          const spin = stone.twist + Math.min(elapsed, contact + .24) * (3 + stone.twist)
          dummy.rotation.set(spin, stone.twist, spin * .6)
          dummy.scale.set(size * 1.16, size * .8, size)
          dummy.updateMatrix()
          rocks.setMatrixAt(i, dummy.matrix)
        })
        rocks.instanceMatrix.needsUpdate = true
      }
    }
    if (dust && dustMaterial.current) {
      dust.visible = age >= 0 && age < 1.42
      if (!dust.visible) return
      dustMaterial.current.opacity = (reducedMotion ? .10 : .24)
        * spiderCue(age, 0, .13) * (1 - spiderCue(age, .32, 1.42))
      dustPuffs.forEach((puff, i) => {
        const reach = (chest ? .36 : .85) * (.24 + Math.sqrt(age) * puff.speed)
        const size = puff.scale * (.58 + age * .73)
        dummy.position.set(centerX + Math.cos(puff.azimuth) * reach, .015 + puff.lift * age,
          centerZ + Math.sin(puff.azimuth) * reach)
        dummy.rotation.set(0, puff.azimuth, 0)
        dummy.scale.set(size * 1.4, size * .48, size)
        dummy.updateMatrix()
        dust.setMatrixAt(i, dummy.matrix)
      })
      dust.instanceMatrix.needsUpdate = true
    }
  })

  return <>
    <instancedMesh args={[undefined, undefined, stones.length]} frustumCulled={false} visible={false}
      ref={mesh => {
        rockMesh.current = mesh
        if (mesh) stones.forEach((stone, i) => mesh.setColorAt(i, stone.color))
      }}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#cdbfe7" roughness={.99} flatShading />
    </instancedMesh>
    <instancedMesh ref={dustMesh} args={[undefined, undefined, dustPuffs.length]} frustumCulled={false} visible={false}>
      <sphereGeometry args={[1, 8, 5]} />
      <meshBasicMaterial ref={dustMaterial} color={chest ? '#cab189' : '#9d8eac'} transparent depthWrite={false} />
    </instancedMesh>
  </>
}

export function SpiderArrivalEffects({ startedAt, reducedMotion, bossPose }: {
  startedAt: number; reducedMotion: boolean; bossPose: RefObject<Group | null>
}) {
  const thread = useRef<Mesh>(null)
  const silk = useRef<MeshBasicMaterial>(null)
  const shots = useMemo(() => webTargets.map((target, i) => {
    const shot = new WebShot(i + 2)
    shot.setPath(webOrigin, target)
    return shot
  }), [])
  useEffect(() => () => shots.forEach(shot => shot.dispose()), [shots])
  const [anchor, tip, axis, muzzle] = useMemo(() => [new Vector3(...caveCeiling), new Vector3(), new Vector3(), new Vector3()], [])
  const launched = useRef(shots.map(() => -Infinity))
  const muzzlePoint = useMemo(() => [0, 0, 0] as [number, number, number], [])

  useFrame(() => {
    const age = (performance.now() - startedAt) / 1000
    const descent = reducedMotion ? 0 : spiderDescent(age)
    if (thread.current && silk.current) {
      thread.current.visible = !reducedMotion && age >= 0 && age < spiderArrival.land + .33
      if (thread.current.visible) {
        tip.set(.035 * Math.sin(age * 5), 1.48 + descent, -3.05)
        if (bossPose.current) bossPose.current.localToWorld(tip.set(0, 1.72, -.83))
        axis.subVectors(anchor, tip)
        thread.current.position.lerpVectors(tip, anchor, .5)
        thread.current.scale.y = axis.length()
        thread.current.quaternion.setFromUnitVectors(yAxis, axis.normalize())
        silk.current.opacity = .94 * (1 - spiderCue(age, spiderArrival.land, spiderArrival.land + .33))
      }
    }
    shots.forEach((shot, i) => {
      const shotAge = age - spiderArrival.cast - i * .12
      if (shotAge >= WEB_SHOT_LAUNCH_MS / 1000 && launched.current[i] !== startedAt) {
        const pose = bossPose.current
        if (pose) pose.localToWorld(muzzle.set(0, 1.43, -1.31)).toArray(muzzlePoint)
        shot.setPath(pose ? muzzlePoint : webOrigin, webTargets[i])
        launched.current[i] = startedAt
      }
      shot.seek(shotAge, 1.14, reducedMotion)
    })
  })

  return <group name="Varjolukin laskeutuminen">
    <mesh ref={thread} visible={false}>
      <cylinderGeometry args={[.016, .012, 1, 6]} />
      <meshBasicMaterial ref={silk} color="#ded9f3" transparent depthWrite={false} toneMapped={false} />
    </mesh>
    {shots.map((shot, i) => <primitive key={i} object={shot} />)}
    <CaveDebris impactAt={startedAt + spiderArrival.land * 1000} reducedMotion={reducedMotion} />
  </group>
}

export function SpiderTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const lidAngle = useRef(0)
  useFrame(() => {
    if (!chest.current) return
    const age = (performance.now() - startedAt) / 1000
    const fall = MathUtils.clamp((age - spiderDefeat.chestFall) / (spiderDefeat.chestLand - spiderDefeat.chestFall), 0, 1)
    const landingAge = age - spiderDefeat.chestLand
    const rebound = Math.max(0, landingAge * (1.66 - landingAge * 5.9))
    chest.current.visible = age >= spiderDefeat.chestFall
    chest.current.position.y = spiderChestPosition[1] + (reducedMotion ? 0 : 4.18 * (1 - fall * fall) + rebound)
    chest.current.rotation.set(reducedMotion ? 0 : -.12 * Math.sin(Math.PI * fall) + rebound * 1.3,
      .27 - (reducedMotion ? 0 : (1 - fall) * .65), reducedMotion ? 0 : -.22 * Math.sin(Math.PI * fall))
    lidAngle.current = 1.78 * (reducedMotion ? Number(age >= spiderDefeat.chestOpen)
      : spiderCue(age, spiderDefeat.chestSettled, spiderDefeat.chestOpen))
    if (shine.current) shine.current.opacity = .55 * spiderCue(landingAge, 0, .27)
  }, -2)
  return <>
    <group ref={chest} name="Katosta putoava aarrearkku" position={spiderChestPosition} visible={false}>
      <IkiTreasureChest position={[0, -1.132 * chestScale, -.18 * chestScale]} scale={chestScale} lidAngle={() => lidAngle.current} />
      <mesh position-y={.076}>
        <boxGeometry args={[1.10, .032, .62]} />
        <meshStandardMaterial color="#39241a" roughness={.94} />
      </mesh>
      <mesh position-y={.29} castShadow>
        <boxGeometry args={[1.1, .53, .59]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={.025}>
        <ringGeometry args={[.62, .641, 32]} />
        <meshBasicMaterial ref={shine} color="#f0bb73" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
    <CaveDebris impactAt={startedAt + spiderDefeat.chestLand * 1000} chest reducedMotion={reducedMotion} />
  </>
}
