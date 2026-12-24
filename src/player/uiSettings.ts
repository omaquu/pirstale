import { useSyncExternalStore } from 'react'

export type UiMode = 'classic' | 'v2'
export type ChatPosition = 'right' | 'left'
export type V2PanelId =
  | 'topLeft'
  | 'topRight'
  | 'bossHud'
  | 'combatLog'
  | 'chat'
  | 'cardDock'
  | 'statusBar'

export type PanelOffset = { x: number; y: number }

export type UiSettings = {
  uiMode: UiMode
  chatPosition: ChatPosition
  showCombatLog: boolean
  showChat: boolean
  panelOffsets: Partial<Record<V2PanelId, PanelOffset>>
  panelScales: Partial<Record<V2PanelId, number>>
}

const STORAGE_KEY = 'pirstale:ui-settings:v1'
const DEFAULT_SETTINGS: UiSettings = {
  uiMode: 'classic',
  chatPosition: 'right',
  showCombatLog: true,
  showChat: true,
  panelOffsets: {},
  panelScales: {},
}

export const MIN_PANEL_SCALE = 0.55
export const MAX_PANEL_SCALE = 1.65

const VALID_PANELS = new Set<string>(['topLeft', 'topRight', 'bossHud', 'combatLog', 'chat', 'cardDock', 'statusBar'])
const listeners = new Set<() => void>()
let cached: UiSettings | null = null

function sanitizeOffsets(raw: unknown): Partial<Record<V2PanelId, PanelOffset>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Partial<Record<V2PanelId, PanelOffset>> = {}
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_PANELS.has(key) || !val || typeof val !== 'object') continue
    const x = Number((val as { x?: unknown }).x)
    const y = Number((val as { y?: unknown }).y)
    if (Number.isFinite(x) && Number.isFinite(y)) {
      out[key as V2PanelId] = {
        x: Math.round(Math.max(-2400, Math.min(2400, x))),
        y: Math.round(Math.max(-1600, Math.min(1600, y))),
      }
    }
  }
  return out
}

function clampScale(raw: number): number {
  return Math.round(Math.max(MIN_PANEL_SCALE, Math.min(MAX_PANEL_SCALE, raw)) * 100) / 100
}

function sanitizeScales(raw: unknown): Partial<Record<V2PanelId, number>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Partial<Record<V2PanelId, number>> = {}
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_PANELS.has(key)) continue
    const n = Number(val)
    if (Number.isFinite(n)) out[key as V2PanelId] = clampScale(n)
  }
  return out
}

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
        panelOffsets: sanitizeOffsets(parsed.panelOffsets),
        panelScales: sanitizeScales(parsed.panelScales),
      }
      return cached
    }
  } catch {}
  cached = { ...DEFAULT_SETTINGS, panelOffsets: {}, panelScales: {} }
  return cached
}

function commit(next: UiSettings) {
  cached = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {}
  for (const listener of listeners) listener()
}

export function getUiSettings(): UiSettings {
  return readStorage()
}

export function updateUiSettings(patch: Partial<UiSettings>) {
  const cur = readStorage()
  let nextOffsets = patch.panelOffsets ? sanitizeOffsets(patch.panelOffsets) : cur.panelOffsets
  const nextScales = patch.panelScales ? sanitizeScales(patch.panelScales) : cur.panelScales
  // When user switches chat left <-> right, reset any manual chat drag offset so it snaps cleanly to the chosen side.
  if (patch.chatPosition && patch.chatPosition !== cur.chatPosition && nextOffsets.chat) {
    const { chat: _removed, ...rest } = nextOffsets
    nextOffsets = rest
  }
  commit({ ...cur, ...patch, panelOffsets: nextOffsets, panelScales: nextScales })
}

export function setPanelOffset(id: V2PanelId, offset: PanelOffset) {
  const cur = readStorage()
  commit({
    ...cur,
    panelOffsets: {
      ...cur.panelOffsets,
      [id]: {
        x: Math.round(Math.max(-2400, Math.min(2400, offset.x))),
        y: Math.round(Math.max(-1600, Math.min(1600, offset.y))),
      },
    },
  })
}

export function setPanelScale(id: V2PanelId, scale: number) {
  const cur = readStorage()
  commit({
    ...cur,
    panelScales: {
      ...cur.panelScales,
      [id]: clampScale(scale),
    },
  })
}

export function resetPanelOffsets() {
  const cur = readStorage()
  commit({ ...cur, panelOffsets: {}, panelScales: {} })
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
