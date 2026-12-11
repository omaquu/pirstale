// Mimic raid boss: disguised as the Onnenpotti slot machine. The party always starts; every
// spin of the disguise round loses, then the machine reveals itself, mirrors the hits back and
// fights with its own moves. Buff ultimates are stolen: the Mimic keeps the buff and the party
// gets the matching debuff. Timings are shared by the server timeline and the arena.

export const MIMIC_BOSS_ID = 'mimic'
/** The disguise round cannot take the Mimic below this share of its HP, so the reveal always happens. */
export const MIMIC_DISGUISE_HP_FLOOR = 0.4
/** Each stolen buff ultimate adds this much to the Mimic's damage, capped by mimicPowerMax. */
export const mimicPowerPerSteal = 0.15
export const mimicPowerMax = 1.6

export const mimicMoves = [
  ['intro', 'Intro (naamioitu Onnenpotti)'],
  ['reveal', 'Paljastus (Mimic!)'],
  ['mirror', 'Peilikosto (omat iskut takaisin)'],
  ['tongue_lash', 'Kielenisku (1 kohde · Stun)'],
  ['chomp', 'Ahmaisu (2 kohd. · Myrkky)'],
  ['coin_spit', 'Kolikkosylky (3 kohd.)'],
  ['reel_storm', 'Kelamyrsky (Kaikki · Sokeus 50 % vuoro)'],
  ['steal', 'Buffivarkaus'],
]

export const mimicCombat = {
  intro: {
    label: 'Onnenpotti saapui?',
    durationMs: 6200,
    impactMs: 0,
    shout: '',
  },
  reveal: {
    label: 'Se olikin MIMIC!',
    durationMs: 6400,
    impactMs: 3300,
    shout: '👅 "HAHAA! KUKAAN EI VOITA TÄÄLLÄ!"',
  },
  mirror: {
    label: 'Peilikosto',
    durationMs: 4600,
    impactMs: 1500,
    staggerMs: 140,
    shout: '🪞 "OTA OMASI TAKAISIN!"',
  },
  tongue_lash: {
    label: 'Kielenisku (Stun)',
    durationMs: 3400,
    impactMs: 1250,
    maxTargets: 1,
    stunRounds: 1,
    baseDamage: 24,
    shout: '👅 "TULE LÄHEMMÄS…"',
  },
  chomp: {
    label: 'Ahmaisu (Myrkky)',
    durationMs: 3600,
    impactMs: 1500,
    maxTargets: 2,
    poisonRounds: 2,
    baseDamage: 20,
    shout: '🦷 "NAMI NAMI!"',
  },
  coin_spit: {
    label: 'Kolikkosylky',
    durationMs: 3700,
    impactMs: 1700,
    maxTargets: 3,
    baseDamage: 17,
    shout: '🪙 "TÄSSÄ TEIDÄN VOITTONNE!"',
  },
  reel_storm: {
    label: 'Kelamyrsky (Sokeus)',
    durationMs: 4200,
    impactMs: 1900,
    baseDamage: 13,
    blindRounds: 2,
    /** Each blinded turn is lost with this chance. */
    loseTurnChance: 0.5,
    shout: '🎰 "PYÖRÄYTETÄÄN KAIKKI!"',
  },
  steal: {
    label: 'Buffivarkaus',
    durationMs: 2400,
    impactMs: 900,
    shout: '✨ "KIITOS LAHJASTA!"',
  },
}

/** Move rotation after the reveal and the mirror strike. */
export const mimicRotation = ['tongue_lash', 'reel_storm', 'chomp', 'coin_spit']

/** Adjacent heroes around an anchor, in seat order. */
export function pickMimicTargets(living, allSlots, maxCount = 2, anchor = undefined) {
  if (!living.length) return []
  const ordered = [...living].sort(
    (a, b) => allSlots.findIndex(s => s.id === a.slot.id) - allSlots.findIndex(s => s.id === b.slot.id),
  )
  if (ordered.length <= maxCount) return ordered
  const anchorIdx = anchor ? ordered.indexOf(anchor) : Math.floor(ordered.length / 2)
  const center = anchorIdx >= 0 ? anchorIdx : Math.floor(ordered.length / 2)
  const start = Math.max(0, Math.min(ordered.length - maxCount, center - Math.floor(maxCount / 2)))
  return ordered.slice(start, start + maxCount)
}

/** Death cinematic beats in seconds after boss_down. The Mimic spits the rewards out and stays as the chest. */
export const mimicDeath = {
  shudder: 0.0,
  chompFrenzy: 0.6,
  legsFold: 1.0,
  gape: 1.6,
  spit: 2.2,
  settle: 3.0,
  /** Loot packs and gold leave the mouth here. */
  lootFlight: 2.2,
}
