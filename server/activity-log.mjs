// Shared player activity log helper used across raids, dungeons, hideout, market, shop, binder, and hourly drops.

export const MAX_ACTIVITY_LOG = 120

const VALID_CATEGORIES = new Set([
  'hideout',
  'battle',
  'dungeon',
  'market',
  'shop',
  'loot',
  'binder',
  'casino',
])

export function normalizeActivityLog(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.title === 'string' && entry.title.trim())
    .slice(0, MAX_ACTIVITY_LOG)
    .map((entry) => ({
      id: typeof entry.id === 'string' && entry.id ? entry.id : `${Number(entry.at) || 0}-${Math.random().toString(36).slice(2, 8)}`,
      at: Number.isFinite(Number(entry.at)) ? Number(entry.at) : 0,
      category: VALID_CATEGORIES.has(entry.category) ? entry.category : 'loot',
      icon: typeof entry.icon === 'string' && entry.icon ? entry.icon : '📜',
      title: String(entry.title).slice(0, 140),
      ...(typeof entry.detail === 'string' && entry.detail.trim() ? { detail: entry.detail.trim().slice(0, 240) } : {}),
      ...(entry.offline ? { offline: true } : {}),
    }))
}

export function appendActivity(profile, entry, now = Date.now()) {
  if (!profile || !entry?.title) return profile
  const item = {
    id: entry.id || `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    at: Number.isFinite(Number(entry.at)) ? Number(entry.at) : now,
    category: VALID_CATEGORIES.has(entry.category) ? entry.category : 'loot',
    icon: entry.icon || '📜',
    title: String(entry.title).slice(0, 140),
    ...(entry.detail ? { detail: String(entry.detail).slice(0, 240) } : {}),
    ...(entry.offline ? { offline: true } : {}),
  }
  const existing = Array.isArray(profile.activityLog) ? profile.activityLog : []
  return {
    ...profile,
    activityLog: [item, ...existing].slice(0, MAX_ACTIVITY_LOG),
  }
}

export function formatGoldFi(amount) {
  return `${Number(amount ?? 0).toFixed(2).replace('.', ',')} kultaa`
}

export function formatCentsFi(cents) {
  return formatGoldFi((Number(cents) || 0) / 100)
}
