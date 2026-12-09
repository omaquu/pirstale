// Shared Billy the Kid (Wild West Standoff Gunslinger) combat timings & target selection.

export const GUNSLINGER_BASE_Z = -1.78

export const gunslingerMoves = [
  ['intro', 'Intro (Kaksintaistelu)'],
  ['quick_draw', 'Pikaveto (3 laukausta)'],
  ['twin_stun', 'Tuplalaukaus (2 kohd. · Stun 2k)'],
  ['stare_down', 'Tuijotus (Pelko -30% · 5k)'],
  ['dual_barrage', 'Tuplarevolverit (Ult AoE)'],
]

export const gunslingerCombat = {
  intro: {
    label: 'Kaksintaistelu',
    durationMs: 5600,
    impactMs: 2600,
    shout: '🤠 "TÄMÄ KAUPUNKI ON LIIAN PIENI MEILLE!"',
  },
  quick_draw: {
    label: 'Pikaveto (3 laukausta)',
    durationMs: 3450,
    impactMs: 880,
    impactTimesMs: [880, 1140, 1400],
    maxTargets: 3,
    baseDamage: 16,
    shout: '🔫 "PIKAVETO · KOLME LAUKAUSTA!"',
  },
  twin_stun: {
    label: 'Tuplalaukaus (Stun 2k)',
    durationMs: 3350,
    impactMs: 1050,
    maxTargets: 2,
    stunRounds: 2,
    baseDamage: 15,
    shout: '⚡ "TUPLALAUKAUS · SEIS SIIHEN!"',
  },
  stare_down: {
    label: 'Tuijotus (Pelko -30% · 5k)',
    durationMs: 3200,
    impactMs: 1450,
    baseDamage: 5,
    fearFactor: 0.70,
    fearRounds: 5,
    shout: '👁 "TUIJOTUS · PELKO VALTAA RYHMÄN!"',
  },
  dual_barrage: {
    label: 'Tuplarevolverit (Ultimate AoE)',
    durationMs: 4100,
    impactMs: 1350,
    baseDamage: 18,
    shout: '🔥 "TUPLAREVOLVERIT · KAIKKI MATALAKSI!"',
  },
}

/**
 * Pick up to `maxCount` distinct living targets across the party arc for Quick Draw's 3 rapid shots.
 */
export function pickQuickDrawTargets(living, allSlots, maxCount = 3, anchor = undefined) {
  if (!living.length) return []
  const ordered = [...living].sort(
    (a, b) => allSlots.findIndex(s => s.id === a.id) - allSlots.findIndex(s => s.id === b.id),
  )
  if (ordered.length <= maxCount) return ordered
  const anchorIdx = anchor ? ordered.findIndex(s => s.id === anchor.id) : 0
  const start = anchorIdx >= 0 ? anchorIdx : 0
  const step = Math.max(1, Math.floor(ordered.length / maxCount))
  const picked = []
  for (let i = 0; i < maxCount; i++) {
    const candidate = ordered[(start + i * step) % ordered.length]
    if (!picked.includes(candidate)) picked.push(candidate)
  }
  for (const h of ordered) {
    if (picked.length >= maxCount) break
    if (!picked.includes(h)) picked.push(h)
  }
  return picked
}
