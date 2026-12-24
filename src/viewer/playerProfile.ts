import { playerSession } from '../player/account'
import { readDraft, starterDraft, type Draft } from '../cards/equipment.mjs'

const storageKey = (profile = playerSession()?.profileId) => 'card-raid.workshop.v3' + (profile?.[14] === '5' ? '.' + profile : '')
export const favoriteLimit = 6
export type Save = { draft: Draft; copies: Record<string, number>; profile: string; favorites?: string[]; pendingHero?: string; pendingHeroPack?: string; pendingPack?: string; pendingPackId?: string; generation?: number }

export function persist(save: Save) {
  try {
    localStorage.setItem(storageKey(save.profile), JSON.stringify(save))
  } catch {
    /* Continue with the current session. */
  }
}

export function loadCollection(): Save {
  const starting: Save = {
    draft: { ...starterDraft, player: playerSession()?.name ?? starterDraft.player },
    profile: playerSession()?.profileId ?? crypto.randomUUID(),
    copies: {},
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) ?? 'null')
    if (playerSession() && !saved) return starting
    const previous = JSON.parse(localStorage.getItem('card-raid.workshop.v2') ?? 'null')
    const draft =
      readDraft(saved?.draft ?? previous?.draft ?? JSON.parse(localStorage.getItem('card-raid.workshop.v1') ?? 'null')) ?? starterDraft
    if (saved?.copies && typeof saved.profile === 'string') {
      const favorites = Array.isArray(saved.favorites)
        ? Array.from(new Set(saved.favorites.filter((id: unknown): id is string => typeof id === 'string'))).slice(0, favoriteLimit)
        : []
      return { ...saved, draft: playerSession() ? { ...draft, player: playerSession()!.name } : draft, copies: {}, favorites }
    }
    return {
      ...starting,
      draft: { ...draft, player: draft.player.toLowerCase() === 'yksirotta' ? '' : draft.player },
      copies: {},
    }
  } catch {
    return starting
  }
}
