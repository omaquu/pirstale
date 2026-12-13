import { useArtHostScene } from './ArenaArtLayer'
import { use, useCallback, useLayoutEffect, useMemo, type RefObject } from 'react'
import { useLoader } from '@react-three/fiber'
import { FileLoader, Matrix4, Vector3, type Group } from 'three'
import { weaponStyle } from '../cards/equipment.mjs'
import { goldPickupSway } from '../cards/varjolukkiCinematic.mjs'
import type { GaussianModel } from './GaussianActor'
import type { ActorSlot } from './InkActors'
import { battleJointCount, createPlayerBattlePose, arrowJoint, offhandJoint, playerModelScale, releaseMs, weaponJoint, weaponScale } from './playerBattlePose.js'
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

// Optional read-only timeline input. Unlike live actors, replays register no global FX sockets.
export type PlayerPlayback = {
  ms: number; attackAt: number; hurtAt: number; danceAt: number; walkAge: number
  aim: [number, number, number]
  lamp?: Vector3
  stride?: number
}

export function usePlayerBattleSampler(slot: ActorSlot, reducedMotion: boolean, mount: RefObject<Group | null>, playback?: PlayerPlayback) {
  const scene = useArtHostScene()
  const rig = useMemo(() => ({
    sample: createPlayerBattlePose(), shot: new Float32Array(battleJointCount*16), aim: new Vector3(),
    transform: new Matrix4(), inverse: new Matrix4(), joint: new Matrix4(), rock: new Matrix4(), origin: new Vector3(),
    socket: {muzzle:new Vector3(),release:new Vector3(),releaseReady:false}, lastShot: -Infinity,
  }),[])
  const style = weaponStyle(slot.draft.weapon)
  useLayoutEffect(() => {
    if (playback || (style !== 'bow' && style !== 'relic' && style !== 'wand')) return
    rig.lastShot = -Infinity
    rig.socket.releaseReady = false
    return registerPlayerSocket(scene,slot.id,rig.socket)
  },[scene,slot.id,style,rig,playback])
  const phase = useMemo(() => Array.from(slot.id).reduce((value,c) => (value*31+c.charCodeAt(0))>>>0,0)%997/97,[slot.id])
  const [x,y,z] = slot.position
  const [aimX,aimY,aimZ] = slot.aimAt ?? [x,y+.8,z+2]
  const { yaw,scale,attackAt,followup,shieldBash,hurtAt,cheerAt,lootWon,goldAt,stunned,knockedDown } = slot
  return useCallback((pose: Float32Array,time: number) => {
    const now = playback?.ms ?? performance.now()
    const age = reducedMotion ? Infinity : (now-(playback?.attackAt ?? attackAt ?? -Infinity))/1000
    const clock = reducedMotion ? 0 : (playback ? now/1000 : time)+phase
    const hurt = reducedMotion ? Infinity : (now-(playback?.hurtAt ?? hurtAt ?? -Infinity))/1000
    const cheer = reducedMotion ? Infinity : lootWon ? clock%2.4 : (now-(playback?.danceAt ?? cheerAt ?? -Infinity))/1000
    rig.transform.makeRotationY(yaw).setPosition(x,y,z)
    rig.transform.scale(rig.origin.setScalar(scale*playerModelScale))
    if (mount.current) {
      mount.current.updateWorldMatrix(true,false)
      rig.transform.premultiply(mount.current.matrixWorld)
    }
    if (playback) rig.aim.fromArray(playback.aim)
    else rig.aim.set(aimX,aimY,aimZ)
    rig.aim.applyMatrix4(rig.inverse.copy(rig.transform).invert())
    rig.sample(pose,style,Boolean(followup),Boolean(shieldBash),age,0,rig.aim,clock,hurt,cheer,reducedMotion ? -1 : playback?.walkAge,playback?.stride)
    // Crisp gentle hit flinch (slight jolt, never flopping flat on back!), dizzy stun sway/spin, and staggered knockdown crouch!
    if (!reducedMotion) {
      const flinch = hurt >= 0 && hurt < 0.42
        ? Math.sin((hurt / 0.42) * Math.PI) * Math.exp(-hurt * 3.0)
        : 0
      if (knockedDown) {
        // Brief heavy stagger crouch (never flopping flat backward on normal hits!)
        const stag = 0.24 + 0.06 * Math.sin(clock * 8.0)
        rig.rock.makeRotationX(-stag)
        rig.rock.elements[13] = -0.05
        rig.rock.elements[14] = -0.10
        for (let i = 0; i < battleJointCount; i++) {
          rig.joint.fromArray(pose, i * 16).premultiply(rig.rock).toArray(pose, i * 16)
        }
      } else if (flinch > 0.005 || stunned) {
        const swayZ = stunned ? Math.sin(clock * 4.8) * 0.13 : 0
        const swayX = (stunned ? Math.cos(clock * 4.8) * 0.07 : 0) - 0.17 * flinch
        const twistY = (stunned ? Math.sin(clock * 2.9) * 0.38 : 0) + flinch * 0.16 * (phase > 5 ? 1 : -1)
        const cX = Math.cos(swayX), sX = Math.sin(swayX)
        const cY = Math.cos(twistY), sY = Math.sin(twistY)
        const cZ = Math.cos(swayZ), sZ = Math.sin(swayZ)
        rig.rock.set(
          cY * cZ + sY * sX * sZ, -cY * sZ + sY * sX * cZ, sY * cX, 0,
          cX * sZ, cX * cZ, -sX, 0.02 * flinch,
          -sY * cZ + cY * sX * sZ, sY * sZ + cY * sX * cZ, cY * cX, -0.09 * flinch,
          0, 0, 0, 1,
        )
        for (let i = 0; i < battleJointCount; i++) {
          rig.joint.fromArray(pose, i * 16).premultiply(rig.rock).toArray(pose, i * 16)
        }
      }
    }
    const goldRock = reducedMotion ? 0 : goldPickupSway((now - (goldAt ?? -Infinity)) / 1000)
    if (goldRock !== 0) {
      rig.rock.makeRotationZ(goldRock)
      for (let i = 0; i < battleJointCount; i++) {
        rig.joint.fromArray(pose, i * 16).premultiply(rig.rock).toArray(pose, i * 16)
      }
    }
    if (playback?.lamp) {
      const bow = style==='bow'
      playback.lamp.set(0, bow ? .13 : style ? .32 : 0, bow ? .055 : 0)
        .multiplyScalar(weaponScale).applyMatrix4(rig.joint.fromArray(pose,(bow ? offhandJoint : weaponJoint)*16))
        .applyMatrix4(rig.transform)
    }
    if (playback || (style!=='bow' && style!=='relic' && style!=='wand')) return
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
  },[rig,mount,style,x,y,z,yaw,scale,aimX,aimY,aimZ,attackAt,followup,shieldBash,hurtAt,cheerAt,lootWon,goldAt,stunned,knockedDown,phase,reducedMotion,playback])
}
