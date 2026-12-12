// Shared Muumipappa (Haulikko & Muumitalo + Mörkö AoE Freeze) raid boss combat timings & target selection.

export const MUUMIPAPPA_BASE_Z = -1.68

export const muumipappaMoves = [
  ['intro', 'Intro (Muumitalon ovi)'],
  ['shotgun_blast', 'Haulikon paukku (3 kohd.)'],
  ['groke_freeze', 'Mörön tulo (AoE Jäädytys)'],
  ['pipe_smoke', 'Piippusavu (Sokeus · 3 kohd.)'],
  ['double_barrel', 'Tuplapiippu (Tainnutus · 2 kohd.)'],
]

export const muumipappaCombat = {
  intro: {
    label: 'Muumipapan Esittely',
    durationMs: 5200,
    impactMs: 2600,
    shout: '🎩 "MINUN MUUMITALOONI EI TULLA KUTSUMATTA!"',
  },
  shotgun_blast: {
    label: 'Haulikon paukku · 3 kohd.',
    durationMs: 3350,
    impactMs: 1080,
    maxTargets: 3,
    baseDamage: 16,
    shout: '💥 "HAULIKON PAUKKU — NÄPIT IRTI MUUMITALOSTA!"',
  },
  groke_freeze: {
    label: 'Mörön tulo · AoE Jäädytys',
    durationMs: 4900,
    impactMs: 2150,
    baseDamage: 15,
    freezeRounds: 1,
    shout: '❄️ "MÖRKÖ TULEE — KOKO LAAKSO JÄÄTYY!"',
  },
  pipe_smoke: {
    label: 'Piippusavu · Sokeus 3 kohd.',
    durationMs: 3450,
    impactMs: 1220,
    maxTargets: 3,
    baseDamage: 11,
    missRounds: 2,
    missChance: 0.30,
    shout: '💨 "PIIPPUSAVU — ETTE NÄE ETEENNE!"',
  },
  double_barrel: {
    label: 'Tuplapiippu · Tainnutus 2 kohd.',
    durationMs: 3450,
    impactMs: 880,
    impactTimesMs: [880, 1420],
    maxTargets: 2,
    stunRounds: 1,
    baseDamage: 14,
    shout: '🔫 "TUPLAPIIPPU — PYSÄHDYKÄÄ SIIHEN!"',
  },
}

/**
 * Pick up to `maxCount` distinct living targets spread across the party arc.
 */
export function pickMuumipappaTargets(living, allSlots, maxCount = 3, anchor = undefined) {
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
    const c = ordered[(start + i * step) % ordered.length]
    if (!picked.includes(c)) picked.push(c)
  }
  for (const h of ordered) {
    if (picked.length >= maxCount) break
    if (!picked.includes(h)) picked.push(h)
  }
  return picked
}
