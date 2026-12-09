// Shared Sandworm (Hiekkamato) combat timings & target selection for server timeline and 3D SandwormArena.

export const SANDWORM_BASE_Z = -1.72

export const sandwormMoves = [
  ['intro', 'Intro (Dyyninousu)'],
  ['burrow_quake', 'Maanjäristys (3× AoE)'],
  ['sky_dive', 'Ilmasyöksy (4 kohdetta)'],
  ['rock_spit', 'Kivisylky (3 kiveä)'],
]

export const sandwormCombat = {
  intro: {
    label: 'Dyyninousu',
    durationMs: 6800,
    impactMs: 1850,
    breachMs: 1850,
    settleMs: 3600,
    shout: '🏜 "SHAI-HULUD NOUSEE DYYNEISTÄ!"',
  },
  burrow_quake: {
    label: 'Maanjäristys (3× AoE)',
    durationMs: 4650,
    impactMs: 1350,
    impactTimesMs: [1350, 2150, 2950],
    baseDamage: 7,
    shout: '🌋 "MAANJÄRISTYS · KOLME AALTOA!"',
  },
  sky_dive: {
    label: 'Ilmasyöksy (4 kohdetta)',
    durationMs: 4350,
    impactMs: 1850,
    baseDamage: 19,
    maxTargets: 4,
    shout: '☄ "ILMASYÖKSY · 4 KOHDETTA!"',
  },
  rock_spit: {
    label: 'Kivisylky (3 kiveä)',
    durationMs: 3450,
    impactMs: 1080,
    impactTimesMs: [1080, 1340, 1600],
    baseDamage: 8,
    shout: '🪨 "KIVISYLKY · KOLME KIVEÄ!"',
  },
}

/**
 * Pick up to `maxCount` contiguous living heroes along the tabletop arc around `anchor`.
 */
export function pickSandwormCluster(living, allSlots, maxCount, anchor) {
  if (!living.length) return []
  if (living.length <= maxCount) return [...living]
  const ordered = [...living].sort(
    (a, b) => allSlots.findIndex(s => s.id === a.id) - allSlots.findIndex(s => s.id === b.id),
  )
  const anchorIdx = anchor ? ordered.findIndex(s => s.id === anchor.id) : Math.floor(ordered.length / 2)
  const center = anchorIdx >= 0 ? anchorIdx : Math.floor(ordered.length / 2)
  const half = Math.floor(maxCount / 2)
  const start = Math.max(0, Math.min(ordered.length - maxCount, center - half))
  return ordered.slice(start, start + maxCount)
}
