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
  | 'roomWindow'

export type PanelOffset = { x: number; y: number; viewport?: true }
export type PanelSize = { w?: number; h?: number }

export type UiSettings = {
  uiMode: UiMode
  chatPosition: ChatPosition
  showCombatLog: boolean
  showChat: boolean
  layoutLocked: boolean
  showPanelHandles: boolean
  panelOffsets: Partial<Record<V2PanelId, PanelOffset>>
  panelScales: Partial<Record<V2PanelId, number>>
  panelSizes: Partial<Record<V2PanelId, PanelSize>>
  layoutBaseViewport: { w: number; h: number } | null
}

const STORAGE_KEY = 'pirstale:ui-settings:v1'
export const DEFAULT_PANEL_SCALE = 1.4
export const MIN_PANEL_SCALE = 0.6
export const MAX_PANEL_SCALE = 2.0

const DEFAULT_SETTINGS: UiSettings = {
  uiMode: 'v2',
  chatPosition: 'right',
  showCombatLog: true,
  showChat: true,
  layoutLocked: false,
  showPanelHandles: false,
  panelOffsets: {},
  panelScales: {},
  panelSizes: {},
  layoutBaseViewport: null,
}

const VALID_PANELS = new Set<string>(['topLeft', 'topRight', 'bossHud', 'combatLog', 'chat', 'cardDock', 'statusBar', 'roomWindow'])
const listeners = new Set<() => void>()
let cached: UiSettings | null = null

// Keep desktop offsets intact on a smaller device; the panel fits to the
// current viewport without overwriting the user's saved 4K/ultrawide position.
function boundedOffset(id: string, x: number, y: number): PanelOffset {
  const shared = id === 'topLeft' || id === 'topRight' || id === 'chat'
  const maxX = shared ? 16384 : 2400
  const maxY = shared ? 16384 : 1600
  return {
    x: Math.round(Math.max(-maxX, Math.min(maxX, x))),
    y: Math.round(Math.max(-maxY, Math.min(maxY, y))),
  }
}

function sanitizeOffsets(raw: unknown): Partial<Record<V2PanelId, PanelOffset>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Partial<Record<V2PanelId, PanelOffset>> = {}
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_PANELS.has(key) || !val || typeof val !== 'object') continue
    const x = Number((val as { x?: unknown }).x)
    const y = Number((val as { y?: unknown }).y)
    if (Number.isFinite(x) && Number.isFinite(y)) {
      const point = boundedOffset(key, x, y)
      if (key === 'chat' && (val as PanelOffset).viewport === true) point.viewport = true
      out[key as V2PanelId] = point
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

function sanitizeSizes(raw: unknown): Partial<Record<V2PanelId, PanelSize>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Partial<Record<V2PanelId, PanelSize>> = {}
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_PANELS.has(key) || !val || typeof val !== 'object') continue
    const w = Number((val as { w?: unknown }).w)
    const h = Number((val as { h?: unknown }).h)
    const entry: PanelSize = {}
    if (Number.isFinite(w) && w >= 60) entry.w = Math.round(Math.max(60, Math.min(2400, w)))
    if (Number.isFinite(h) && h >= 40) entry.h = Math.round(Math.max(40, Math.min(1600, h)))
    if (entry.w !== undefined || entry.h !== undefined) out[key as V2PanelId] = entry
  }
  return out
}

function sanitizeViewport(raw: unknown): { w: number; h: number } | null {
  if (!raw || typeof raw !== 'object') return null
  const w = Number((raw as { w?: unknown }).w)
  const h = Number((raw as { h?: unknown }).h)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 300 || h < 300) return null
  return { w: Math.round(w), h: Math.round(h) }
}

function currentViewport(): { w: number; h: number } | null {
  if (typeof window === 'undefined') return null
  return { w: Math.max(320, Math.round(window.innerWidth)), h: Math.max(320, Math.round(window.innerHeight)) }
}

function readStorage(): UiSettings {
  if (cached) return cached
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UiSettings>
      cached = {
        uiMode: 'v2',
        chatPosition: parsed.chatPosition === 'left' ? 'left' : 'right',
        showCombatLog: typeof parsed.showCombatLog === 'boolean' ? parsed.showCombatLog : true,
        showChat: typeof parsed.showChat === 'boolean' ? parsed.showChat : true,
        layoutLocked: typeof parsed.layoutLocked === 'boolean' ? parsed.layoutLocked : false,
        showPanelHandles: typeof parsed.showPanelHandles === 'boolean' ? parsed.showPanelHandles : false,
        panelOffsets: sanitizeOffsets(parsed.panelOffsets),
        panelScales: sanitizeScales(parsed.panelScales),
        panelSizes: sanitizeSizes(parsed.panelSizes),
        layoutBaseViewport: sanitizeViewport(parsed.layoutBaseViewport),
      }
      return cached
    }
  } catch {}
  cached = { ...DEFAULT_SETTINGS, panelOffsets: {}, panelScales: {}, panelSizes: {} }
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
  const nextSizes = patch.panelSizes ? sanitizeSizes(patch.panelSizes) : cur.panelSizes
  if (patch.chatPosition && patch.chatPosition !== cur.chatPosition && nextOffsets.chat) {
    const { chat: _removed, ...rest } = nextOffsets
    nextOffsets = rest
  }
  commit({ ...cur, ...patch, panelOffsets: nextOffsets, panelScales: nextScales, panelSizes: nextSizes })
}

export function setPanelOffset(id: V2PanelId, offset: PanelOffset) {
  const cur = readStorage()
  const nextOffsets = { ...cur.panelOffsets }
  if (offset.x === 0 && offset.y === 0) delete nextOffsets[id]
  else {
    nextOffsets[id] = boundedOffset(id, offset.x, offset.y)
    if (id === 'chat' && (offset.viewport || cur.panelOffsets.chat?.viewport)) nextOffsets[id]!.viewport = true
  }
  commit({
    ...cur,
    panelOffsets: nextOffsets,
    layoutBaseViewport: cur.layoutBaseViewport ?? currentViewport(),
  })
}

export function setPanelScale(id: V2PanelId, scale: number) {
  const cur = readStorage()
  const clamped = clampScale(scale)
  const nextScales = { ...cur.panelScales }
  if (Math.abs(clamped - DEFAULT_PANEL_SCALE) <= 0.005) delete nextScales[id]
  else nextScales[id] = clamped
  commit({
    ...cur,
    panelScales: nextScales,
    layoutBaseViewport: cur.layoutBaseViewport ?? currentViewport(),
  })
}

export function setPanelSize(id: V2PanelId, size: PanelSize | null) {
  const cur = readStorage()
  const nextSizes = { ...cur.panelSizes }
  if (!size || (size.w === undefined && size.h === undefined)) {
    delete nextSizes[id]
  } else {
    const entry: PanelSize = {}
    if (size.w !== undefined && Number.isFinite(size.w)) entry.w = Math.round(Math.max(60, Math.min(2400, size.w)))
    if (size.h !== undefined && Number.isFinite(size.h)) entry.h = Math.round(Math.max(40, Math.min(1600, size.h)))
    nextSizes[id] = entry
  }
  commit({
    ...cur,
    panelSizes: nextSizes,
    layoutBaseViewport: cur.layoutBaseViewport ?? currentViewport(),
  })
}

export function resetPanelOffsets() {
  const cur = readStorage()
  commit({ ...cur, panelOffsets: {}, panelScales: {}, panelSizes: {}, layoutBaseViewport: null })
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