export const DICE_STEP_MS = 1600

export function frame(drop, now) {
  if (!drop) return null
  const terminal = drop.phase === 'won' || drop.phase === 'expired'
  const diceCount = drop.phase === 'won' && Array.isArray(drop.reward?.feed) ? drop.reward.feed.length : 0
  const terminalMs = diceCount > 0 ? Math.max(10500, diceCount * DICE_STEP_MS + 4800) : 7000
  const left = (terminal ? drop.changedAt + terminalMs : drop.endsAt) - now
  if (!(left > 0)) return null
  return { seconds: terminal ? 0 : Math.ceil(left / 1000), leaving: terminal && left <= 500 }
}

export function firstCue(drop, now, storage) {
  if (drop.phase === 'expired' || now - drop.changedAt > 5000) return false
  const key = `pirstale.drop.${drop.phase}`
  if (storage.getItem(key) === drop.id) return false
  storage.setItem(key, drop.id)
  return true
}
