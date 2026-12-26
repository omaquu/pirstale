import { createPortal, useFrame } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react'
import { DirectionalLight, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Vector3 } from 'three'
import { useArtHostScene } from './ArenaArtLayer'
import { playerModelScale } from './playerBattlePose.js'
import type { BossKind } from '../cards/card'
import { getDevRenderSettings } from './devRenderSettings'
import { BOSS_POS, BOSS_YAW, slotIndexFor } from './formation'
import { SeaFloatGroup } from './ikiTurso/SeaFloatMotion'
import type { ActorSlot } from './InkActors'

// Invisible shadow-only material: casts crisp directional shadows onto the tabletop shadow-catcher without drawing proxy geometry!
function useShadowOnlyMaterial() {
  const material = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])
  useEffect(() => () => material.dispose(), [material])
  return material
}

type JointPoint = readonly [x: number, y: number, z: number, joint: number]
type ShadowSegment = readonly [from: JointPoint, to: JointPoint, radius: number, depth?: number]
const playerSegments: readonly ShadowSegment[] = [
  [[0,.94,-.02,1],[0,1.36,-.03,2],.155,.10],
  [[0,1.42,-.037,2],[0,1.68,-.032,2],.108,.102],
  [[.16,1.357,-.057,5],[.232,1.151,-.025,6],.062],
  [[.232,1.151,-.025,6],[.332,.884,.058,7],.047],
  [[-.16,1.357,-.060,9],[-.222,1.148,-.026,10],.062],
  [[-.222,1.148,-.026,10],[-.332,.884,.044,11],.047],
  [[.085,.942,-.031,13],[.098,.507,-.020,14],.081],
  [[.098,.507,-.020,14],[.116,.065,-.021,15],.055],
  [[-.085,.942,-.031,17],[-.098,.507,-.020,18],.081],
  [[-.098,.507,-.020,18],[-.116,.065,-.021,19],.055],
]
const up = new Vector3(0, 1, 0)

export function usePlayerShadowProxy(slot: ActorSlot, enabled: boolean) {
  const mesh = useRef<InstancedMesh>(null)
  const host = useArtHostScene()
  const material = useShadowOnlyMaterial()
  const scratch = useMemo(() => ({
    joint: new Matrix4(), a: new Vector3(), b: new Vector3(), delta: new Vector3(),
    shape: new Object3D(), scale: new Vector3(),
  }), [])
  const [x,y,z] = slot.position
  const { scale, yaw } = slot
  const update = useCallback((pose: Float32Array, mount: Group | null) => {
    const caster = mesh.current
    if (!caster || !mount) return
    const { joint, a, b, delta, shape, scale: worldScale } = scratch
    for (const [i,[start,end,radius,depth]] of playerSegments.entries()) {
      a.set(start[0],start[1],start[2]).applyMatrix4(joint.fromArray(pose,start[3]*16))
      b.set(end[0],end[1],end[2]).applyMatrix4(joint.fromArray(pose,end[3]*16))
      const length = delta.subVectors(b,a).length()
      shape.position.copy(a).lerp(b,.5)
      shape.quaternion.setFromUnitVectors(up,delta.normalize())
      shape.scale.set(radius,length*.57,depth ?? radius)
      shape.updateMatrix()
      caster.setMatrixAt(i,shape.matrix)
    }
    caster.instanceMatrix.needsUpdate = true
    caster.matrix.makeRotationY(yaw).setPosition(x,y,z).scale(worldScale.setScalar(scale*playerModelScale))
    caster.matrix.premultiply(mount.matrixWorld)
    caster.matrixWorldNeedsUpdate = true
    caster.visible = true
  }, [scratch,x,y,z,yaw,scale])
  const element = enabled && createPortal(
    <instancedMesh ref={mesh} name="Perusasun animoitu varjoverkko" args={[undefined,material,playerSegments.length]}
      matrixAutoUpdate={false} frustumCulled={false} castShadow visible={false}>
      <sphereGeometry args={[1,8,6]} />
    </instancedMesh>, host)
  return { element, update }
}

// Same rest joints as the alternating four-leg groups in the actor bake.
const spiderLegs = [
  [-1,.30,-.96,2.08,.94],[1,.30,.96,2.08,.94],
  [-1,.14,-1.32,2.22,.42],[1,.14,1.32,2.22,.42],
  [-1,-.04,-1.38,2.02,-.24],[1,-.04,1.38,2.02,-.24],
  [-1,-.22,-1.10,1.76,-.82],[1,-.22,1.10,1.76,-.82],
]
function SpiderProxy({ target, material }: { target?: RefObject<Group | null>; material: MeshBasicMaterial }) {
  const dummy = useMemo(() => new Object3D(), [])
  const batches = useMemo(() => [[0,3,4,7],[1,2,5,6]].map(indices => indices.flatMap(i => {
    const [sign,rootZ,kneeX,kneeY,footZ] = spiderLegs[i]
    const path = [[sign*.26,0,rootZ-.04],[kneeX*.78,kneeY-.96,rootZ+(footZ-rootZ)*.35-.04],
      [kneeX*1.08,kneeY*.56-.96,footZ*.88-.04],[kneeX*.94,.025-.96,footZ-.04]]
    return path.slice(1).map((end,j) => {
      const a = new Vector3().fromArray(path[j]), b = new Vector3().fromArray(end)
      const delta = b.clone().sub(a)
      dummy.position.copy(a).lerp(b,.5)
      dummy.quaternion.setFromUnitVectors(up,delta.clone().normalize())
      dummy.scale.set(.075-j*.014,delta.length()*.58,.075-j*.014)
      dummy.updateMatrix()
      return dummy.matrix.clone()
    })
  })), [dummy])
  return <group ref={target} name="Varjolukin animoitu varjoverkko"
    position={[BOSS_POS[0], BOSS_POS[1] + .068, BOSS_POS[2]]} rotation-y={BOSS_YAW} scale={.96}>
    {batches.map((matrices,i) => <group key={i} position={[0,.96,.04]}>
      <instancedMesh args={[undefined,material,matrices.length]} castShadow
        ref={mesh => {
          if (!mesh) return
          matrices.forEach((matrix,index) => mesh.setMatrixAt(index,matrix))
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}>
        <sphereGeometry args={[1,7,5]} />
      </instancedMesh>
    </group>)}
    <mesh position={[0,1.36,-.58]} scale={[.56,.48,.72]} castShadow material={material}>
      <sphereGeometry args={[1,9,7]} />
    </mesh>
    <mesh position={[0,.96,.18]} scale={[.35,.28,.38]} castShadow material={material}>
      <sphereGeometry args={[1,8,6]} />
    </mesh>
  </group>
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
  gaussianPlayers = false,
  spiderProxy,
}: {
  actors: ActorSlot[]
  bossId: BossKind
  chestVisible: boolean
  showBoss?: boolean
  sea?: boolean
  gaussianPlayers?: boolean
  spiderProxy?: RefObject<Group | null>
}) {
  const shadowMat = useShadowOnlyMaterial()

  return (
    <group>
      {/* Low-poly humanoid silhouette proxy meshes for every standing hero */}
      {!gaussianPlayers && actors.map((slot, index) => {
        if (slot.fallen || slot.katkoUnit != null) return null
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
      {showBoss && bossId === 'spider' && !chestVisible && <SpiderProxy target={spiderProxy} material={shadowMat} />}
      {showBoss && (bossId !== 'spider' || chestVisible) && <group position={BOSS_POS} rotation-y={BOSS_YAW}>
        {chestVisible ? (
          <mesh position={[0, 0.52, 0.12]} castShadow material={shadowMat}>
            <boxGeometry args={[1.18, 0.84, 0.82]} />
          </mesh>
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
