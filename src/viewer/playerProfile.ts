import { collection, readDraft, starterCollection, starterDraft, starterWeapons, type Draft } from '../cards/equipment.mjs'

const storageKey = 'card-raid.workshop.v3'
export const favoriteLimit = 5
export type Save = { draft: Draft; copies: Record<string, number>; profile: string; favorites?: string[]; pendingHero?: string; pendingHeroPack?: string; pendingPack?: string; generation?: number }

export function persist(save: Save) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(save))
  } catch {
    /* Continue with the current session. */
  }
}

export function loadCollection(): Save {
  const defaultCopies = Object.fromEntries([...starterCollection, ...starterWeapons].map((id) => [id, 1]))
  const starting: Save = {
    draft: starterDraft,
    profile: crypto.randomUUID(),
    copies: defaultCopies,
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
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
      return { ...saved, draft, copies: mergedCopies, favorites }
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
