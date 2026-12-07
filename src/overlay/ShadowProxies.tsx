import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { DirectionalLight, MeshBasicMaterial } from 'three'
import type { BossKind } from '../cards/card'
import { getDevRenderSettings } from './devRenderSettings'
import { BOSS_POS, BOSS_YAW, slotIndexFor } from './formation'
import { SeaFloatGroup } from './ikiTurso/SeaFloatMotion'
import type { ActorSlot } from './InkActors'

// Invisible shadow-only material: casts crisp directional shadows onto the tabletop shadow-catcher without drawing proxy geometry!
function useShadowOnlyMaterial() {
  return useMemo(() => {
    const mat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    return mat
  }, [])
}

export function DynamicShadowLight() {
  const lightRef = useRef<DirectionalLight>(null)

  useFrame(() => {
    if (!lightRef.current) return
    const cfg = getDevRenderSettings()
    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = (cfg.lightElevation * Math.PI) / 180
    const r = 9.5
    lightRef.current.position.set(
      Math.cos(el) * Math.sin(az) * r,
      Math.max(2.4, Math.sin(el) * r),
      Math.cos(el) * Math.cos(az) * r,
    )
    lightRef.current.intensity = 1.65 * cfg.keyIntensity
  })

  return (
    <directionalLight
      ref={lightRef}
      position={[-3.5, 7.2, 5.2]}
      intensity={1.65}
      castShadow
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-camera-near={1}
      shadow-camera-far={24}
      shadow-camera-left={-5.8}
      shadow-camera-right={5.8}
      shadow-camera-top={5.8}
      shadow-camera-bottom={-5.8}
      shadow-bias={-0.0006}
      shadow-radius={2.8}
    />
  )
}

export function ActorShadowProxies({
  actors,
  bossId,
  chestVisible,
  showBoss = true,
  sea = false,
}: {
  actors: ActorSlot[]
  bossId: BossKind
  chestVisible: boolean
  showBoss?: boolean
  sea?: boolean
}) {
  const shadowMat = useShadowOnlyMaterial()

  return (
    <group>
      {/* Low-poly humanoid silhouette proxy meshes for every standing hero */}
      {actors.map((slot, index) => {
        if (slot.fallen) return null
        const s = slot.scale
        return (
          <SeaFloatGroup key={`sp-${slot.id}`} active={sea} index={12 + slotIndexFor(index,actors.length)}>
          <group position={slot.position} rotation-y={slot.yaw} scale={s}>
            {/* Legs & skirt silhouette */}
            <mesh position={[0, 0.28, 0]} castShadow material={shadowMat}>
              <cylinderGeometry args={[0.13, 0.22, 0.56, 7]} />
            </mesh>
            {/* Torso */}
            <mesh position={[0, 0.68, 0]} castShadow material={shadowMat}>
              <cylinderGeometry args={[0.15, 0.12, 0.36, 7]} />
            </mesh>
            {/* Head */}
            <mesh position={[0, 0.98, 0]} castShadow material={shadowMat}>
              <sphereGeometry args={[0.145, 7, 6]} />
            </mesh>
            {/* Weapon silhouette */}
            <mesh position={[0.24, 0.66, 0.08]} rotation-z={-0.25} castShadow material={shadowMat}>
              <boxGeometry args={[0.07, 0.68, 0.07]} />
            </mesh>
          </group>
          </SeaFloatGroup>
        )
      })}

      {/* Boss / Treasure Chest silhouette proxy mesh at BOSS_POS */}
      {showBoss && <group position={BOSS_POS} rotation-y={BOSS_YAW}>
        {chestVisible ? (
          <mesh position={[0, 0.52, 0.12]} castShadow material={shadowMat}>
            <boxGeometry args={[1.18, 0.84, 0.82]} />
          </mesh>
        ) : bossId === 'spider' ? (
          <group>
            <mesh position={[0, 0.72, -0.15]} scale={[1.35, 0.72, 1.45]} castShadow material={shadowMat}>
              <sphereGeometry args={[0.78, 8, 6]} />
            </mesh>
            {[-1, 1].map((side) =>
              [-0.45, 0, 0.45].map((lz, i) => (
                <mesh key={`${side}-${i}`} position={[side * 1.05, 0.45, lz]} rotation-z={side * 0.55} castShadow material={shadowMat}>
                  <cylinderGeometry args={[0.08, 0.06, 1.05, 5]} />
                </mesh>
              )),
            )}
          </group>
        ) : bossId === 'angler' ? (
          <group>
            <mesh position={[0, 1.08, 0]} scale={[1.25, 0.98, 1.48]} castShadow material={shadowMat}>
              <sphereGeometry args={[0.92, 8, 6]} />
            </mesh>
            <mesh position={[0, 1.95, 0.52]} castShadow material={shadowMat}>
              <sphereGeometry args={[0.22, 6, 5]} />
            </mesh>
          </group>
        ) : bossId === 'wasp' ? (
          <group>
            <mesh position={[0, 1.25, -0.1]} scale={[0.95, 0.92, 1.55]} castShadow material={shadowMat}>
              <sphereGeometry args={[0.78, 8, 6]} />
            </mesh>
            {/* Outstretched hornet wings */}
            <mesh position={[-1.05, 1.78, -0.1]} rotation={[0.15, 0.25, 0.22]} castShadow material={shadowMat}>
              <boxGeometry args={[1.45, 0.08, 0.58]} />
            </mesh>
            <mesh position={[1.05, 1.78, -0.1]} rotation={[0.15, -0.25, -0.22]} castShadow material={shadowMat}>
              <boxGeometry args={[1.45, 0.08, 0.58]} />
            </mesh>
          </group>
        ) : (
          /* Warden & Ember armored titan silhouettes */
          <group>
            <mesh position={[0, 1.15, 0]} castShadow material={shadowMat}>
              <cylinderGeometry args={[0.82, 0.72, 1.95, 8]} />
            </mesh>
            <mesh position={[0, 2.28, 0.05]} castShadow material={shadowMat}>
              <sphereGeometry args={[0.42, 7, 6]} />
            </mesh>
            <mesh position={[-0.98, 1.38, 0.1]} castShadow material={shadowMat}>
              <cylinderGeometry args={[0.24, 0.20, 1.25, 6]} />
            </mesh>
            <mesh position={[0.98, 1.38, 0.1]} castShadow material={shadowMat}>
              <cylinderGeometry args={[0.24, 0.20, 1.25, 6]} />
            </mesh>
          </group>
        )}
      </group>}
    </group>
  )
}
