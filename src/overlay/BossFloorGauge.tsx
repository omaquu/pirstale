import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Mesh, SRGBColorSpace } from 'three'
import type { BossKind } from '../cards/card'
import { paintBossFloorGauge, raidBossPlateSize } from './raidGaugePaint'
import { cardWaterHeight } from './ikiTurso/SeaFloatMotion'
import { ikiDiveWaterContacts, introWaterContact, type IkiTrial } from './ikiTurso/rig'
import { caveFloorHeight } from './scenes/SpiderCavern'
import { KALMA_ORIGIN } from './kalma/kalmaTrial'

export function BossFloorGauge({
  bossId,
  bossName,
  bossHp,
  bossMaxHp,
  resistances,
  weaknesses,
  chestMode,
  seaTrial,
  reducedMotion,
}: {
  bossId: BossKind
  bossName: string
  bossHp: number
  bossMaxHp: number
  resistances: string[]
  weaknesses: string[]
  chestMode: boolean
  seaTrial?: IkiTrial
  reducedMotion: boolean
}) {
  const plaque = useRef<Mesh>(null)
  const sea = bossId === 'iki-turso'
  const spider = bossId === 'spider'
  const kitt = bossId === 'kitt'
  const sandworm = bossId === 'sandworm'
  const gunslinger = bossId === 'gunslinger'
  const shallow = sea || spider || kitt || sandworm || gunslinger
  // The Mimic's plaque replaces the Onnenpotti reel stand, tilted the same way.
  const mimic = bossId === 'mimic'
  const origin = bossId === 'kalma' ? KALMA_ORIGIN : undefined
  const z = mimic ? -.75 : sea ? -.67 : spider ? -.52 : kitt ? .06 : sandworm ? .12 : gunslinger ? -.52 : -.34
  const contacts = useMemo(() => seaTrial?.move === 'dive' ? ikiDiveWaterContacts()
    : seaTrial?.move === 'intro' ? [introWaterContact] : [], [seaTrial?.move])
  useFrame(({ camera, clock }) => {
    const mesh = plaque.current
    if (!mesh) return
    if (sea) {
      const t = reducedMotion ? 0 : clock.elapsedTime
      const age = seaTrial && !reducedMotion ? (performance.now() - seaTrial.at) / 1000 : -1
      let crest = -Infinity
      for (let col = -4; col <= 4; col++) for (let row = -1; row <= 1; row++) {
        crest = Math.max(crest, cardWaterHeight(col * .285, z + row * .2615, t, age, contacts))
      }
      mesh.position.y = crest + .035
    } else if (origin) {
      const view = camera.matrixWorld.elements
      const yaw = Math.atan2(view[8], view[10])
      mesh.position.set(origin[0] + Math.sin(yaw) * .88, origin[1] + .72, origin[2] + Math.cos(yaw) * .88)
      mesh.quaternion.copy(camera.quaternion)
    }
  })
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = raidBossPlateSize.width
    c.height = raidBossPlateSize.height
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])

  const resKey = resistances.join(',')
  const weakKey = weaknesses.join(',')
  useEffect(() => {
    paintBossFloorGauge(
      tex.image as HTMLCanvasElement,
      bossId,
      bossName,
      bossHp,
      bossMaxHp,
      resistances,
      weaknesses,
      chestMode,
    )
    tex.needsUpdate = true
  }, [tex, bossId, bossName, bossHp, bossMaxHp, resKey, weakKey, chestMode])

  return (
    <mesh ref={plaque} name="Raid boss health plaque" position={[0, mimic ? .21 : spider ? caveFloorHeight(0, z) + .035 : kitt ? .012 : sandworm ? .085 : gunslinger ? .045 : shallow ? -.065 : .036, z]} rotation={[mimic ? -Math.PI / 2 + .42 : -Math.PI / 2, 0, 0]} renderOrder={11}>
      <planeGeometry args={origin || shallow ? [2.28, .523] : [2.55, .59]} />
      <meshBasicMaterial map={tex} transparent alphaTest={.05} depthWrite toneMapped={false} />
    </mesh>
  )
}
