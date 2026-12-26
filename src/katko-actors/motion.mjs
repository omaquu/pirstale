// Kuunruukki 0.43 / LuuPaja 44. Share the campaign's source rigs, not editor overrides.
import { makeRig35, pose35 } from '../katko/rig42.mjs'
import { soldierRig42 } from '../katko/soldier42.mjs'
import { step42, strike42, yaw42 } from '../katko/rig42-motion.mjs'
import { units } from './units.mjs'
import { releaseMs } from '../overlay/playerBattlePose.js'

export const makeRig = id => id < 24 ? makeRig35(id) : soldierRig42(id)
// Three faces +Z. IDOL faces +X except the two +Z rigs. Kätkö rotates in the XZ plane.
export const raidYaw = (id, yaw) => yaw - Math.PI / 2 - yaw42(id)
const smooth = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t))

// castUnit emits two attack events 440 ms apart, even though each belongs
// to the same take. Only merge the pair for the two printed double strikes.
const pairMs = 440
const paired = id => id === 0 || id === 13
const beats = [{ op: 'hit', local: .43 }, { op: 'hit', local: .66 }]
export function castStart(id, previous, next) {
  return paired(id) && Math.abs(next - previous - pairMs) < 1 ? previous : next
}

// Align the original FIFO's release/contact with the raid's FX clock.
function actionTime(id, age, ultimate) {
  const contact = ultimate ? 680 : releaseMs
  const release = id === 13 ? .19 : id === 25 || id === 28 ? .11 : .43
  if (!ultimate && paired(id)) {
    if (age <= contact) return release * age / contact
    if (age < contact + pairMs) return release + .23 * (age - contact) / pairMs
    return release + .23 + (.77 - release) * (age - contact - pairMs) / 710
  }
  if (!ultimate && release < .43) {
    if (age <= contact) return release * age / contact
    if (age < 960) return release + (.43 - release) * (age - contact) / (960 - contact)
    return .43 + .57 * (age - 960) / 650
  }
  return age < contact ? .43 * age / contact : .43 + .57 * (age - contact) / 710
}

export function poseAt(doc, slot, now, reduced, phase = 0) {
  const { id } = doc
  const unit = units[id]
  const idleTime = reduced || slot.frozen ? 0 : (now / 1000 + phase) / doc.clips.idle.duration % 1
  const attack = slot.attackAt ?? -Infinity, ult = slot.ultAt ?? -Infinity
  const age = now - Math.max(attack, ult)
  const hurt = (now - (slot.hurtAt ?? -Infinity)) / (doc.clips.hit.duration * 1000)
  const dodge = (now - (slot.dodgeAt ?? -Infinity)) / 600
  const guard = (now - (slot.guardAt ?? -Infinity)) / 690
  const p = actionTime(id, age, ult > attack)
  const fly = unit.moveMode === 'fly'
  let cue, advance = 0, side = 0, flash = 0, lift = fly ? .052 : 0
  // Open the resting profile towards the middle of the arc so the OBS camera
  // sees more than the tail. Keep tighter ranks nearly straight; aim on attack.
  const offset = (slot.scale < 1 ? .33 : .87) * Math.max(0, 1 - Math.abs(slot.position[0]) / 2.1)
  let yaw = slot.yaw + (slot.position[0] > 0 ? offset : -offset)
  if (!reduced && !slot.frozen) {
    if (fly) lift += .02 * Math.sin(now * .00183 + phase)
    if (dodge >= 0 && dodge < 1) {
      cue = step42(id, dodge, dodge, 1)
      side = .18 * Math.sin(Math.PI * dodge)
    } else if (hurt >= 0 && hurt < 1) {
      cue = { clip: 'hit', time: hurt, mix: smooth(hurt / .08) * smooth((1 - hurt) / .15) }
      flash = (1 - hurt) ** 5
      advance = -.14 * Math.sin(Math.PI * hurt) * (1 - hurt)
    } else if (guard >= 0 && guard < 1) {
      cue = strike42(id, guard, false, [], true)
    } else if (p >= 0 && p < 1) {
      const target = slot.aimAt
      const dx = target ? target[0] - slot.position[0] : 0
      const dz = target ? target[2] - slot.position[2] : 0
      const gap = Math.hypot(dx, dz)
      const near = gap > 0 && gap < 1.35
      const close = unit.style === 'close' || (near && (id === 1 || id === 3))
      cue = strike42(id, p, near, paired(id) ? beats : [])
      const turn = smooth(p / .11) * smooth((1 - p) / .21)
      const delta = Math.atan2(dx, dz) - yaw
      if (gap) yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * turn
      const reach = smooth((p - .135) / .295) * smooth((1 - p) / (paired(id) ? .34 : .57))
      const wind = smooth(p / .16) * smooth((.34 - p) / .18)
      // Stop short of the boss volume rather than occupying its centre tile.
      // Nuolasiili braces throughout both volleys. Its release poses and
      // quill fan already carry the motion; do not slide between shots.
      if (id !== 13) advance = (close ? Math.max(0, gap - 1.14) : .065) * reach - .065 * wind
      lift += (fly ? .2 : 0) * Math.sin(Math.PI * smooth((p - .11) / .48))
    } else if (slot.lootWon || (now >= slot.cheerAt && now - slot.cheerAt < 1200)) {
      const step = (now - (Number.isFinite(slot.cheerAt) ? slot.cheerAt : 0)) % 1200 / 1200
      cue = step42(id, step, step, 1)
      lift += .07 * Math.sin(step * Math.PI) ** 2
    }
  }
  const from = cue?.from
  const base = cue && cue.mix < 1 ? pose35(doc, from?.clip ?? 'idle', from?.time ?? idleTime) : null
  const pose = pose35(doc, cue?.clip ?? 'idle', cue?.time ?? idleTime, undefined, false, base, cue?.mix)
  return { pose, yaw: raidYaw(id, yaw), lift, flash,
    x: Math.sin(yaw) * advance + Math.cos(yaw) * side,
    z: Math.cos(yaw) * advance - Math.sin(yaw) * side }
}
