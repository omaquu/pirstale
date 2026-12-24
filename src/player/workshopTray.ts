export type WorkshopTray = {
  heroes: string[]
  gear: string[]
}

const KEY_PREFIX = 'pirstale:workshop-tray:'
export const WORKSHOP_TRAY_EVENT = 'pirstale:workshop-tray'

function storageKey(profileId: string): string {
  return `${KEY_PREFIX}${profileId || 'local'}`
}

export function loadWorkshopTray(profileId: string): WorkshopTray {
  try {
    const raw = window.localStorage.getItem(storageKey(profileId))
    if (!raw) return { heroes: [], gear: [] }
    const parsed = JSON.parse(raw) as Partial<WorkshopTray>
    return {
      heroes: Array.isArray(parsed.heroes) ? Array.from(new Set(parsed.heroes.map(String).filter(Boolean))) : [],
      gear: Array.isArray(parsed.gear) ? Array.from(new Set(parsed.gear.map(String).filter(Boolean))) : [],
    }
  } catch {
    return { heroes: [], gear: [] }
  }
}

export function saveWorkshopTray(profileId: string, tray: WorkshopTray): WorkshopTray {
  const clean: WorkshopTray = {
    heroes: Array.from(new Set(tray.heroes.filter(Boolean))),
    gear: Array.from(new Set(tray.gear.filter(Boolean))),
  }
  try {
    window.localStorage.setItem(storageKey(profileId), JSON.stringify(clean))
    window.dispatchEvent(new Event(WORKSHOP_TRAY_EVENT))
  } catch {}
  return clean
}

export function addHeroesToWorkshop(profileId: string, heroIds: string[]): WorkshopTray {
  const cur = loadWorkshopTray(profileId)
  return saveWorkshopTray(profileId, { ...cur, heroes: [...cur.heroes, ...heroIds] })
}

export function removeHeroesFromWorkshop(profileId: string, heroIds: string[]): WorkshopTray {
  const removeSet = new Set(heroIds)
  const cur = loadWorkshopTray(profileId)
  return saveWorkshopTray(profileId, { ...cur, heroes: cur.heroes.filter((id) => !removeSet.has(id)) })
}

export function addGearToWorkshop(profileId: string, itemId: string): WorkshopTray {
  const cur = loadWorkshopTray(profileId)
  return saveWorkshopTray(profileId, { ...cur, gear: [...cur.gear, itemId] })
}

export function removeGearFromWorkshop(profileId: string, itemId: string): WorkshopTray {
  const cur = loadWorkshopTray(profileId)
  return saveWorkshopTray(profileId, { ...cur, gear: cur.gear.filter((id) => id !== itemId) })
}
