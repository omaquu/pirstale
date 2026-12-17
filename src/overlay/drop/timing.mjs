export function frame(drop, now) {
  if (!drop) return null
  const terminal = drop.phase === 'won' || drop.phase === 'expired'
  const left = (terminal ? drop.changedAt + 7000 : drop.endsAt) - now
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
