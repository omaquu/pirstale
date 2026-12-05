import { playerSession } from '../player/account'
import { collection, readDraft, starterCollection, starterDraft, starterWeapons, type Draft } from '../cards/equipment.mjs'

const storageKey = (profile = playerSession()?.profileId) => 'card-raid.workshop.v3' + (profile?.[14] === '5' ? '.' + profile : '')
export const favoriteLimit = 5
export type Save = { draft: Draft; copies: Record<string, number>; profile: string; favorites?: string[]; pendingHero?: string; pendingHeroPack?: string; pendingPack?: string; pendingPackId?: string; generation?: number }

export function persist(save: Save) {
  try {
    localStorage.setItem(storageKey(save.profile), JSON.stringify(save))
  } catch {
    /* Continue with the current session. */
  }
}

export function loadCollection(): Save {
  const defaultCopies = Object.fromEntries([...starterCollection, ...starterWeapons].map((id) => [id, 1]))
  const starting: Save = {
    draft: { ...starterDraft, player: playerSession()?.name ?? starterDraft.player },
    profile: playerSession()?.profileId ?? crypto.randomUUID(),
    copies: defaultCopies,
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) ?? 'null')
    if (playerSession() && !saved) return starting
    const previous = JSON.parse(localStorage.getItem('card-raid.workshop.v2') ?? 'null')
    const draft =
      readDraft(saved?.draft ?? previous?.draft ?? JSON.parse(localStorage.getItem('card-raid.workshop.v1') ?? 'null')) ?? starterDraft
    const equipped = Object.values(draft.parts)
    if (saved?.copies && typeof saved.profile === 'string') {
      // Seamlessly seed consumable weapon copies for migrated saves that predate consumable weapons
      const mergedCopies = { ...saved.copies }
      for (const wid of starterWeapons) {
        if (mergedCopies[wid] === undefined) mergedCopies[wid] = draft.weapon === wid ? 0 : 1
      }
      const favorites = Array.isArray(saved.favorites)
        ? Array.from(new Set(saved.favorites.filter((id: unknown): id is string => typeof id === 'string'))).slice(0, favoriteLimit)
        : []
      return { ...saved, draft: playerSession() ? { ...draft, player: playerSession()!.name } : draft, copies: mergedCopies, favorites }
    }
    const owned = Array.isArray(previous?.owned) ? previous.owned : starterCollection
    const gearCopies = Object.fromEntries(collection.filter(({ id }) => owned.includes(id) && !equipped.includes(id)).map(({ id }) => [id, 1]))
    const weaponCopies = Object.fromEntries(starterWeapons.filter((id) => draft.weapon !== id).map((id) => [id, 1]))
    return {
      ...starting,
      draft: { ...draft, player: draft.player.toLowerCase() === 'yksirotta' ? '' : draft.player },
      copies: { ...gearCopies, ...weaponCopies },
    }
  } catch {
    return starting
  }
}
