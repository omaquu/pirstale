import { readDraft, starterDraft } from '../cards/equipment.mjs'
import { playerClips } from '../overlay/playerMotion.js'
import { releaseMs } from '../overlay/playerBattlePose.js'
import { party } from './simulation.mjs'

// Display-only examples: actual wardrobe and weapon IDs, never submitted as player cards.
/** @type {import('../cards/equipment.mjs').Draft[]} */
const examples = [
  { ...starterDraft, appearance:{ body:'perusasu', face:'face-3', hair:3, color:'silver' },
    parts:{ ...starterDraft.parts, clothing:'tidewatch', ears:'ax_frost_head' }, weapon:'shield' },
  { ...starterDraft, appearance:{ body:'perusasu', face:'original', hair:2, color:'purple' },
    parts:{ ...starterDraft.parts, clothing:'eclipse-regalia', ears:'horns' }, weapon:'jaaruusu' },
  { ...starterDraft, appearance:{ body:'perusasu', face:'face-2', hair:4, color:'copper' },
    parts:{ ...starterDraft.parts, clothing:'dawnweave', ears:'fox' }, weapon:'suokaarijousi' },
]

export function partyModels(snapshot = {}) {
  const slots = snapshot?.round?.slots
  const drafts = Array.isArray(slots) ? slots.map(slot => readDraft(slot?.draft)).filter(Boolean) : []
  if (!drafts.length) {
    const published = readDraft(snapshot?.draft)
    // The local API also returns a blank Nyx when nothing has been published.
    if (published && (published.player || published.appearance || published.weapon ||
      Object.values(published.parts).some(Boolean) || published.hero?.id !== 'starter')) drafts.push(published)
  }
  return party.map((member, i) => {
    const draft = drafts[i]
    if (!draft) return { name:member.name, draft:examples[i], example:true }
    const name = draft.player?.trim() || 'Katsoja'
    return { name, draft:{ ...draft, player:'' }, example:false }
  })
}

// Absolute per-actor tracks: later events on another slot must not cancel an ongoing clip.
/** @param {ReturnType<import('./simulation.mjs').simulate>} run */
export function partyTracks(run) {
  const roster = run.roster ?? party
  const tracks = roster.map((_,i) => run.events.filter(e => e.actor===i))
  return (i, beat, ms) => {
    let attackAt = -Infinity, hurtAt = -Infinity
    for (const e of tracks[i] ?? []) {
      if (e.start > ms + releaseMs) break
      if (e.kind==='strike') attackAt = e.start - releaseMs
      if (e.kind==='hurt' && e.start<=ms) hurtAt = e.start
    }
    const victory = beat.kind==='win'
    const walking = beat.kind==='walk'
    const age = ms-beat.start
    return {
      ms, attackAt: walking || victory ? -Infinity : attackAt, hurtAt,
      danceAt: victory ? ms-age%2400 : -Infinity,
      walkAge: walking ? age/1000 + i*playerClips.walk/Math.max(1, roster.length) : -1,
      visible: Boolean(beat.hp[i]) || ms-hurtAt<420,
    }
  }
}
