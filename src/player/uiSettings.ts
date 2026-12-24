import { useSyncExternalStore } from 'react'

export type UiMode = 'classic' | 'v2'
export type ChatPosition = 'right' | 'left'

export type UiSettings = {
  uiMode: UiMode
  chatPosition: ChatPosition
  showCombatLog: boolean
  showChat: boolean
}

const STORAGE_KEY = 'pirstale:ui-settings:v1'
const DEFAULT_SETTINGS: UiSettings = {
  uiMode: 'classic',
  chatPosition: 'right',
  showCombatLog: true,
  showChat: true,
}

const listeners = new Set<() => void>()
let cached: UiSettings | null = null

function readStorage(): UiSettings {
  if (cached) return cached
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UiSettings>
      cached = {
        uiMode: parsed.uiMode === 'v2' ? 'v2' : 'classic',
        chatPosition: parsed.chatPosition === 'left' ? 'left' : 'right',
        showCombatLog: typeof parsed.showCombatLog === 'boolean' ? parsed.showCombatLog : true,
        showChat: typeof parsed.showChat === 'boolean' ? parsed.showChat : true,
      }
      return cached
    }
  } catch {}
  cached = { ...DEFAULT_SETTINGS }
  return cached
}

export function getUiSettings(): UiSettings {
  return readStorage()
}

export function updateUiSettings(patch: Partial<UiSettings>) {
  const next: UiSettings = { ...readStorage(), ...patch }
  cached = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {}
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return
    cached = null
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useUiSettings(): UiSettings {
  return useSyncExternalStore(subscribe, readStorage, () => DEFAULT_SETTINGS)
}
