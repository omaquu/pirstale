/** Preserve only rotations of the current left-to-right roster, never a partial previous party. */
export function reconcileHudOrder(previous, roster) {
  if (!roster.length || previous.length !== roster.length) return roster
  const pivot = roster.indexOf(previous[0])
  return pivot >= 0 && previous.every((id, i) => id === roster[(pivot + i) % roster.length]) ? previous : roster
}

/** Only cast events start a highlight. A multi-target impact must not restart it. */
export function bossCastKey(event) {
  switch (event.kind) {
    case 'mimic_reveal': return 'reveal'
    case 'spider_web': case 'spider_bite': case 'web_rain': return event.kind
    case 'iki_move': return event.move
    default: {
      if (!event.kind.endsWith('_move')) return undefined
      const boss = event.kind.slice(0, -5).replace(/_([a-z])/g, (_, c) => c.toUpperCase())
      return event[`${boss}Move`]
    }
  }
}

/** An exact event id beats partial translated shouts (e.g. piippu vs tuplapiippu). */
export function findBossSkill(skills, hint) {
  const key = hint?.trim().toLowerCase()
  if (!key || ['intro', 'death', 'shatter'].includes(key)) return -1
  let best = -1, length = 0
  for (const [i, skill] of skills.entries()) {
    for (const word of [skill.name, ...skill.matchKeys]) {
      const token = word.toLowerCase()
      if (token === key) return i
      if (token.length > length && key.includes(token)) {
        best = i
        length = token.length
      }
    }
  }
  return best
}
