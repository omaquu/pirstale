import { useArtHostScene } from './ArenaArtLayer'
import { use, useCallback, useLayoutEffect, useMemo, type RefObject } from 'react'
import { useLoader } from '@react-three/fiber'
import { FileLoader, Matrix4, Vector3, type Group } from 'three'
import { weaponStyle } from '../cards/equipment.mjs'
import { goldPickupSway } from '../cards/varjolukkiCinematic.mjs'
import type { GaussianModel } from './GaussianActor'
import type { ActorSlot } from './InkActors'
import { battleJointCount, createPlayerBattlePose, arrowJoint, playerModelScale, releaseMs, weaponJoint, weaponScale } from './playerBattlePose.js'
import { attachPlayerWeapon, raidSplatUrl } from './playerWeaponParts'
import { collectionBuffer } from './collectionBuffer'
import { registerPlayerSocket } from './playerSockets'

export function usePlayerWeaponModel(model: GaussianModel, weapon: string | null) {
  const data = useLoader(FileLoader, raidSplatUrl, loader => loader.setResponseType('arraybuffer')) as ArrayBuffer
  const style = weaponStyle(weapon)
  const request = collectionBuffer('gear-weapons',[weapon])
  const extra = request ? use(request) : undefined
  return useMemo(() => attachPlayerWeapon(model,style,data,weapon,extra),[data,model,style,weapon,extra])
}

export function usePlayerBattleSampler(slot: ActorSlot, reducedMotion: boolean, mount: RefObject<Group | null>) {
  const scene = useArtHostScene()
  const rig = useMemo(() => ({
    sample: createPlayerBattlePose(), shot: new Float32Array(battleJointCount*16), aim: new Vector3(),
    transform: new Matrix4(), inverse: new Matrix4(), joint: new Matrix4(), rock: new Matrix4(), origin: new Vector3(),
    socket: {muzzle:new Vector3(),release:new Vector3(),releaseReady:false}, lastShot: -Infinity,
  }),[])
  const style = weaponStyle(slot.draft.weapon)
  useLayoutEffect(() => {
    if (style !== 'bow' && style !== 'relic' && style !== 'wand') return
    rig.lastShot = -Infinity
    rig.socket.releaseReady = false
    return registerPlayerSocket(scene,slot.id,rig.socket)
  },[scene,slot.id,style,rig])
  const phase = useMemo(() => Array.from(slot.id).reduce((value,c) => (value*31+c.charCodeAt(0))>>>0,0)%997/97,[slot.id])
  const [x,y,z] = slot.position
  const [aimX,aimY,aimZ] = slot.aimAt ?? [x,y+.8,z+2]
  const { yaw,scale,attackAt,followup,shieldBash,hurtAt,cheerAt,lootWon,goldAt } = slot
  return useCallback((pose: Float32Array,time: number) => {
    const now = performance.now(), age = reducedMotion ? Infinity : (now-(attackAt ?? -Infinity))/1000
    const clock = reducedMotion ? 0 : time+phase
    const hurt = reducedMotion ? Infinity : (now-(hurtAt ?? -Infinity))/1000
    const cheer = reducedMotion ? Infinity : lootWon ? clock%2.4 : (now-(cheerAt ?? -Infinity))/1000
    rig.transform.makeRotationY(yaw).setPosition(x,y,z)
    rig.transform.scale(rig.origin.setScalar(scale*playerModelScale))
    if (mount.current) {
      mount.current.updateWorldMatrix(true,false)
      rig.transform.premultiply(mount.current.matrixWorld)
    }
    rig.aim.set(aimX,aimY,aimZ).applyMatrix4(rig.inverse.copy(rig.transform).invert())
    rig.sample(pose,style,Boolean(followup),Boolean(shieldBash),age,0,rig.aim,clock,hurt,cheer)
    const goldRock = reducedMotion ? 0 : goldPickupSway((now - (goldAt ?? -Infinity)) / 1000)
    if (goldRock !== 0) {
      rig.rock.makeRotationZ(goldRock)
      for (let i = 0; i < battleJointCount; i++) {
        rig.joint.fromArray(pose, i * 16).premultiply(rig.rock).toArray(pose, i * 16)
      }
    }
    if (style!=='bow' && style!=='relic' && style!=='wand') return
    const bone = style==='bow' ? arrowJoint : weaponJoint
    if (style==='bow') rig.origin.set(.014,.012,.245)
    else rig.origin.set(0,.43,0)
    rig.origin.multiplyScalar(weaponScale)
    rig.socket.muzzle.copy(rig.origin).applyMatrix4(rig.joint.fromArray(pose,bone*16)).applyMatrix4(rig.transform)
    if (attackAt !== rig.lastShot) rig.socket.releaseReady = false
    // Sample at release so a turn of the model or a rocking raft during wind-up
    // is included in the world-space launch point. The beam follows the live tip.
    if (attackAt !== undefined && Number.isFinite(attackAt) && !rig.socket.releaseReady && age >= releaseMs/1000) {
      rig.lastShot = attackAt
      const late = reducedMotion ? 0 : age - releaseMs/1000
      rig.sample(rig.shot,style,Boolean(followup),Boolean(shieldBash),reducedMotion ? Infinity : releaseMs/1000,0,rig.aim,clock-late,hurt-late,cheer-late)
      rig.socket.release.copy(rig.origin).applyMatrix4(rig.joint.fromArray(rig.shot,bone*16)).applyMatrix4(rig.transform)
      rig.socket.releaseReady = true
    }
  },[rig,mount,style,x,y,z,yaw,scale,aimX,aimY,aimZ,attackAt,followup,shieldBash,hurtAt,cheerAt,lootWon,goldAt,phase,reducedMotion])
}
