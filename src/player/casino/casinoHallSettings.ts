// Which Casino hall and dealer to show. All pixel, palette, dither and light settings come from the
// project's Dev settings (devRenderSettings), in a render profile of their own for each hall.
import { useSyncExternalStore } from 'react'

export type CasinoHallStyle = 'splat' | 'classic'
export type CasinoDealerStyle = 'volume' | 'splat' | 'depth'

export type CasinoHallSettings = {
  /** The new Gaussian-splat hall, or the old mesh hall as a backup. */
  style: CasinoHallStyle
  /** The roulette dealer: a full 3D Gaussian splat, a depth-relief splat or the depth-displaced portrait. */
  dealer: CasinoDealerStyle
}

export const DEFAULT_CASINO_HALL_SETTINGS: CasinoHallSettings = { style: 'splat', dealer: 'volume' }

const STORAGE_KEY = 'pirstale-casino-hall-v1'

export function readCasinoHallSettings(raw: unknown): CasinoHallSettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<CasinoHallSettings>
  return { style: source.style === 'classic' ? 'classic' : 'splat', dealer: source.dealer === 'depth' || source.dealer === 'splat' ? source.dealer : 'volume' }
}

/** The choice the admin saved for everyone. A choice made in this browser's dev view wins. */
let shared: CasinoHallSettings = { ...DEFAULT_CASINO_HALL_SETTINGS }

function load(): CasinoHallSettings {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY)
    return raw ? readCasinoHallSettings({ ...shared, ...JSON.parse(raw) }) : { ...shared }
  } catch {
    return { ...shared }
  }
}

let current = load()
const listeners = new Set<() => void>()

export const getCasinoHallSettings = () => current

export function updateCasinoHallSettings(patch: Partial<CasinoHallSettings>) {
  current = readCasinoHallSettings({ ...current, ...patch })
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(current)) } catch { /* private mode keeps the session copy */ }
  listeners.forEach(listener => listener())
}

export function setSharedCasinoHallSettings(raw: unknown) {
  const next = readCasinoHallSettings(raw)
  if (next.style === shared.style && next.dealer === shared.dealer) return
  shared = next
  current = load()
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const storage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    current = load()
    listeners.forEach(fn => fn())
  }
  window.addEventListener('storage', storage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', storage)
  }
}

export function useCasinoHallSettings() {
  return useSyncExternalStore(subscribe, getCasinoHallSettings, getCasinoHallSettings)
}
