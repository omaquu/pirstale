import { use, useCallback, useMemo } from 'react'
import { Euler, Matrix4, Vector3 } from 'three'
import { GaussianActor, type GaussianModel } from './GaussianActor'
import type { ActorSlot } from './InkActors'
import { bodyJoint, makePlayerPose, playerHeadJoint, playerJointCount } from './playerMotion.js'

import { hasPlayerBase } from './playerBaseAvailable'
import { hairColors } from '../cards/appearance.mjs'

export function usesPlayerGaussian(slot: ActorSlot) {
  return hasPlayerBase && (slot.draft.appearance?.body === 'perusasu' || (!slot.draft.appearance && slot.draft.hero?.name === 'Selia'))
}

let playerData: Promise<GaussianModel> | undefined
function loadPlayer() {
  return playerData ??= (async () => {
    const response = await fetch(`${import.meta.env.BASE_URL}cards/actors/player-base.splat.gz`)
    if (!response.ok || !response.body) throw new Error('Pelaajahahmon splattitiedosto puuttuu.')
    const binary = new DataView(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    const count = binary.getUint32(0, true)
    if (count < 1 || binary.byteLength !== count * 17 + 4) throw new Error('Pelaajahahmon splattitiedosto on vioittunut.')
    const points = new Float32Array(count * 10)
    const rotations = new Float32Array(count * 4)
    const skin = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const p = i * 10, q = i * 4
      for (let axis = 0; axis < 3; axis++) {
        points[p + axis] = binary.getInt16(4 + (i + axis * count) * 2, true) / 8192
        points[p + 3 + axis] = binary.getUint8(4 + i + (6 + axis) * count) / 3800
        points[p + 6 + axis] = binary.getUint8(4 + i + (9 + axis) * count) / 255
        rotations[q + axis] = binary.getInt8(4 + i + (13 + axis) * count) / 127
      }
      points[p + 9] = binary.getUint8(4 + i + 12 * count) / 255
      rotations[q + 3] = Math.sqrt(Math.max(0, 1 - rotations[q] ** 2 - rotations[q + 1] ** 2 - rotations[q + 2] ** 2))
      skin[i] = binary.getUint8(4 + i + 16 * count) ? playerHeadJoint : bodyJoint(points[p], points[p + 1], false)
    }
    return { points, rotations, skin, jointCount: playerJointCount }
  })()
}

export function PlayerGaussian({ slot, reducedMotion }: { slot: ActorSlot; reducedMotion: boolean }) {
  const model = use(loadPlayer())
  const tint = hairColors.find(color => color.id === slot.draft.appearance?.color)?.tint
  const data = useMemo(() => {
    if (!tint) return model
    const points = model.points.slice()
    const rgb = [1, 3, 5].map(start => parseInt(tint.slice(start, start + 2), 16) / 255)
    for (let i = 0; i < model.skin.length; i++) {
      if (model.skin[i] !== playerHeadJoint) continue
      const p = i * 10
      const [x, y, z] = points.subarray(p, p + 3)
      if (z > -.02 && Math.abs(x) < .069 && y < 1.67) continue
      const light = points[p + 6] * .30 + points[p + 7] * .59 + points[p + 8] * .11
      if (light > .41 || points[p + 6] - points[p + 8] > .16) continue
      const shade = .24 + Math.sqrt(light) * 1.17
      for (let channel = 0; channel < 3; channel++) points[p + 6 + channel] = Math.min(1, rgb[channel] * shade)
    }
    return { ...model, points }
  }, [model, tint])
  const bones = useMemo(() => makePlayerPose({ Euler, Matrix4, Vector3 }), [])
  const head = useMemo(() => {
    const pivot = new Vector3(.003, 1.516, -.041)
    const fit = new Matrix4().makeRotationX(-11 * Math.PI / 180)
    const shift = pivot.clone().add(new Vector3(0, -.0135, .032)).sub(pivot.applyMatrix4(fit))
    return fit.setPosition(shift)
  }, [])
  const sample = useCallback((pose: Float32Array, time: number) => {
    const age = (performance.now() - (slot.attackAt ?? -Infinity)) / 1000
    const attacking = !reducedMotion && age >= 0 && age < .92
    bones(attacking ? 'scratch' : 'idle', attacking ? age : 0, head, pose)
    const recoil = Math.max(0, .28 - (performance.now() - (slot.hurtAt ?? -Infinity)) / 1000)
    const sway = reducedMotion ? 0 : .004 * Math.sin(time * 2.4) + recoil * .15
    for (let i = 1; i < playerJointCount; i++) pose[i * 16 + 13] += sway
  }, [slot.attackAt, slot.hurtAt, reducedMotion, bones, head])
  return <GaussianActor name="Selia â€“ pelaajamalli" data={data} position={slot.position} yaw={slot.yaw}
    scale={slot.scale * .67} sample={sample} />
}
