import { use, useMemo, useRef } from 'react'
import { createPortal, useFrame, useLoader } from '@react-three/fiber'
import { FileLoader, Matrix4, Vector3, type Group } from 'three'
import { GaussianActor } from './GaussianActor'
import { playerFxEnabled } from './playerFx/catalog'
import { victoryTrack } from './playerFx/victory'
import type { ActorSlot } from './InkActors'
import { hasMalePlayerBase, hasPlayerBase, visiblePlayerFace } from './playerBaseAvailable'
import { fitPerusasu, readHairBuffer, readPlayerScan } from './perusasuFit'
import { usePlayerBattleSampler, usePlayerWeaponModel, type PlayerPlayback } from './PlayerWeapon'
import { bodyFor } from '../cards/appearance.mjs'
import { playerModelScale } from './playerBattlePose.js'
import { raidSplatUrl } from './playerWeaponParts'
import { requestGarment } from './fittedWardrobe'
import { collectionBuffer } from './collectionBuffer'
import { usePlayerShadowProxy } from './ShadowProxies'
import { useArtHostScene } from './ArenaArtLayer'
import { SpiderSilkBinding, spiderVenomStrength } from './scenes/SpiderPlayerEffects'

export function usesPlayerGaussian(_slot: ActorSlot) {
  return hasPlayerBase
}

export function StunBirdsHalo({ position, height, reducedMotion }: { position: [number, number, number]; height: number; reducedMotion: boolean }) {
  const haloRef = useRef<Group>(null)
  const wingRefs = useRef<(Group | null)[]>([])
  useFrame(({ clock }) => {
    if (!haloRef.current) return
    const t = reducedMotion ? 0 : clock.getElapsedTime()
    haloRef.current.rotation.y = t * 3.6
    haloRef.current.rotation.z = Math.sin(t * 2.4) * 0.16
    for (let i = 0; i < 3; i++) {
      const wg = wingRefs.current[i]
      if (wg) wg.rotation.z = Math.sin(t * 18 + i * 2.1) * 0.65
    }
  })
  return (
    <group position={[position[0], position[1] + height, position[2]]} renderOrder={12}>
      <group ref={haloRef}>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2
          const r = 0.24
          return (
            <group key={i} position={[Math.cos(a) * r, Math.sin(a * 2) * 0.03, Math.sin(a) * r]} rotation={[0, -a, 0]}>
              {/* Cute bright yellow cartoon stun bird */}
              <mesh>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshBasicMaterial color="#ffe438" toneMapped={false} />
              </mesh>
              {/* Tiny orange beak pointing forward along orbit */}
              <mesh position={[0, 0.005, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.018, 0.042, 6]} />
                <meshBasicMaterial color="#ff7e1a" toneMapped={false} />
              </mesh>
              {/* Flapping golden wings */}
              <group ref={(el) => { wingRefs.current[i] = el }}>
                <mesh position={[0.045, 0.012, -0.005]} rotation={[0, 0, 0.25]}>
                  <boxGeometry args={[0.055, 0.014, 0.036]} />
                  <meshBasicMaterial color="#fff380" toneMapped={false} />
                </mesh>
                <mesh position={[-0.045, 0.012, -0.005]} rotation={[0, 0, -0.25]}>
                  <boxGeometry args={[0.055, 0.014, 0.036]} />
                  <meshBasicMaterial color="#fff380" toneMapped={false} />
                </mesh>
              </group>
              {/* Tiny golden star sparkle trailing each bird */}
              <mesh position={[0, 0.03, -0.08]}>
                <octahedronGeometry args={[0.022, 0]} />
                <meshBasicMaterial color="#fff8b0" toneMapped={false} />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

export function PlayerGaussian({ slot, reducedMotion, castShadow = false, playback }: {
  slot: ActorSlot; reducedMotion: boolean; castShadow?: boolean; playback?: PlayerPlayback
}) {
  const appearance = slot.draft.appearance
  const male = bodyFor(slot.draft) === 'm'
  const face = visiblePlayerFace(appearance, male)
  const baseRequest = readPlayerScan(male && hasMalePlayerBase ? 'player-male' : 'original'), headRequest = readPlayerScan(face)
  const base = use(baseRequest), head = use(headRequest)
  const packed = useLoader(FileLoader, raidSplatUrl, loader => loader.setResponseType('arraybuffer')) as ArrayBuffer
  const style = appearance?.hair
  const hair = style ? use(readHairBuffer()) : undefined
  const { clothing, wings, glasses, ears, tail } = slot.draft.parts
  const request = requestGarment(clothing,male)
  const fitted = request ? use(request) : undefined
  const accessoryRequest = collectionBuffer('gear-accessories',[ears,glasses,tail,wings && wings+'_l'])
  const accessories = accessoryRequest ? use(accessoryRequest) : undefined
  const body = useMemo(() => fitPerusasu(base,head,face,male,appearance?.color,
    {clothing,wings,glasses,ears,tail},packed,style,hair,fitted,accessories,appearance?.shape,appearance?.tone),
    [base,head,face,male,appearance?.color,clothing,wings,glasses,ears,tail,packed,style,hair,fitted,accessories,appearance?.shape,appearance?.tone])
  const data = usePlayerWeaponModel(body,slot.draft.weapon)
  const mount = useRef<Group>(null)
  const silk = useRef<Group>(null)
  const sample = usePlayerBattleSampler(slot,reducedMotion,mount,playback)
  const celebrate = useMemo(() => playerFxEnabled ? victoryTrack(slot.id) : null, [slot.id])
  const shadow = usePlayerShadowProxy(slot,castShadow)
  const scene = useArtHostScene()
  const torso = useMemo(() => new Matrix4(), [])
  const scaleVector = useMemo(() => new Vector3(), [])
  const scale = slot.scale * playerModelScale
  const bound = slot.spiderStatus && slot.webbed
  return <group ref={mount}>
    <GaussianActor name="Perusasu" data={data} position={slot.position} yaw={slot.yaw}
      scale={scale} usePlayerSettings venom={slot.spiderStatus
        ? () => spiderVenomStrength(slot.poisoned, slot.poisonTickAt, reducedMotion) : undefined}
      frost={slot.frozen && !slot.fallen ? () => 0.72 : undefined}
      sample={(pose,time) => {
        sample(pose,time)
        if (celebrate && !reducedMotion && !playback) celebrate(pose,slot,performance.now())
        if (castShadow) shadow.update(pose,mount.current)
        if (silk.current && mount.current) {
          // Use the same animated torso matrix and world transform as the splats.
          silk.current.matrix.makeRotationY(slot.yaw).setPosition(...slot.position)
            .scale(scaleVector.setScalar(scale)).multiply(torso.fromArray(pose, 2 * 16))
            .premultiply(mount.current.matrixWorld)
          silk.current.matrixWorldNeedsUpdate = true
        }
      }} />
    {shadow.element}
    {bound && createPortal(<group ref={silk} matrixAutoUpdate={false}>
      <SpiderSilkBinding reducedMotion={reducedMotion} />
    </group>, scene)}
    {slot.frozen && !slot.fallen && createPortal(
      <group position={[slot.position[0], slot.position[1], slot.position[2]]} renderOrder={10}>
        {/* Crystalline frost encasement & chilled floor ice shimmer around frozen hero */}
        <mesh position={[0, 0.36 * scale, 0]}>
          <cylinderGeometry args={[0.28 * scale, 0.36 * scale, 0.72 * scale, 6]} />
          <meshStandardMaterial color="#8ae8ff" emissive="#2cb6ff" emissiveIntensity={0.65} transparent opacity={0.34} roughness={0.14} metalness={0.1} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.42 * scale, 12]} />
          <meshBasicMaterial color="#9ef0ff" transparent opacity={0.44} depthWrite={false} polygonOffset polygonOffsetFactor={-4} />
        </mesh>
      </group>,
      scene,
    )}
    {slot.stunned && !slot.fallen && (
      <StunBirdsHalo position={slot.position} height={1.82 * scale} reducedMotion={reducedMotion} />
    )}
  </group>
}
