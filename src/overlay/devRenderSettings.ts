import { useSyncExternalStore } from 'react'
import { meripoytaProfile } from './ikiTurso/meripoytaProfile.js'

export type PaletteMode =
  | 'rich128'
  | 'retro32'
  | 'darkfantasy24'
  | 'sweetie16'
  | 'pico8'
  | 'endesga32'
  | 'bloodmoon16'
  | 'cyberneon16'
  | 'frostbite16'
  | 'gameboy4'

export type SplatShapeMode = 'auto' | 'square' | 'round'

export type DevRenderSettings = {
  pixelSize: number
  adaptivePixels: boolean
  supersample2x: boolean
  hardPixel: boolean
  splatShape: SplatShapeMode
  paletteEnabled: boolean
  palette: PaletteMode
  dither: number
  outline: boolean
  outlineStrength: number
  creaseStrength: number
  brightness: number
  saturation: number
  lightAzimuth: number
  lightElevation: number
  keyIntensity: number
  ambientFill: number
  rimIntensity: number
  beacon: number
  buoyLights: number
  cameraYaw: number
  cameraPitch: number
  cameraZoom: number
  cinematicCamera: boolean
  tablePixelate: boolean
  tableDither: boolean
  tablePixelSize: number
  tableCreaseStrength: number
  tableDitherStrength: number
  cardPixelSize: number
  cardDither: number
  popupScale: number
  popupDuration: number
  popupOpacity: number
}

export const DEFAULT_DEV_RENDER_SETTINGS: DevRenderSettings = {
  pixelSize: 2,
  adaptivePixels: false,
  supersample2x: true,
  hardPixel: true,
  splatShape: 'auto',
  paletteEnabled: false,
  palette: 'darkfantasy24',
  dither: 0.06,
  outline: true,
  outlineStrength: 0.46,
  creaseStrength: 0.24,
  brightness: 1.16,
  saturation: 1.16,
  lightAzimuth: -28,
  lightElevation: 44,
  keyIntensity: 1.14,
  ambientFill: 0.72,
  rimIntensity: 0.62,
  beacon: 1,
  buoyLights: 1,
  cameraYaw: 0,
  cameraPitch: 40,
  cameraZoom: 1.0,
  cinematicCamera: false,
  tablePixelate: false,
  tableDither: true,
  tablePixelSize: 3.0,
  tableDitherStrength: .34,
  tableCreaseStrength: .16,
  cardPixelSize: 1,
  cardDither: 0,

  popupScale: 1.28,
  popupDuration: 3.4,
  popupOpacity: 1.0,
}

export const PALETTE_INDEX: Record<PaletteMode, number> = {
  rich128: 1,
  retro32: 2,
  darkfantasy24: 3,
  sweetie16: 4,
  pico8: 5,
  endesga32: 6,
  bloodmoon16: 7,
  cyberneon16: 8,
  frostbite16: 9,
  gameboy4: 10,
}

export const SHAPE_INDEX: Record<SplatShapeMode, number> = {
  auto: 0,
  square: 1,
  round: 2,
}

/** Match the local player model's full-body raster in CSS pixels. */
export function adaptivePixelDimensions(width: number, height: number, maxTextureSize: number, supersample: number) {
  const viewHeight = Math.max(1, height)
  const rows = Math.max(1, Math.min(328, Math.round(viewHeight * .62)))
  const cols = Math.max(1, Math.min(1920, Math.round(rows * Math.max(1, width) / viewHeight)))
  const limit = Math.max(1, Math.floor(maxTextureSize / supersample))
  const scale = Math.min(1, limit / Math.max(cols, rows))
  return { cols: Math.max(1, Math.round(cols * scale)), rows: Math.max(1, Math.round(rows * scale)) }
}

const STORAGE_KEY = 'pirstale-dev-render-v3'
const MERIPOYTA_KEY = 'pirstale-dev-render-meripoyta-v1'
const MERIPOYTA_DEFAULTS: DevRenderSettings = {
  ...DEFAULT_DEV_RENDER_SETTINGS, ...meripoytaProfile,
  palette: 'rich128', splatShape: 'auto', tablePixelate: true,
  tableDitherStrength: meripoytaProfile.dither, tableCreaseStrength: meripoytaProfile.creaseStrength,
}
let activeKey = STORAGE_KEY
let activeDefaults = DEFAULT_DEV_RENDER_SETTINGS

function loadSettings(): DevRenderSettings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(activeKey) : null
    if (!raw) return { ...activeDefaults }
    const { stormDither, ...parsed } = JSON.parse(raw) as Partial<DevRenderSettings> & { stormDither?: number }
    const merged = { ...activeDefaults, ...parsed, adaptivePixels: parsed.adaptivePixels ?? activeDefaults.adaptivePixels }
    if (Number.isFinite(stormDither) && stormDither !== undefined && (parsed.tableDitherStrength === undefined || parsed.tableDitherStrength === .4)) {
      merged.tableDitherStrength = Math.max(0, Math.min(1, stormDither))
      if (stormDither !== .34) merged.tableDither = stormDither > 0
    }
    if (!(merged.palette in PALETTE_INDEX)) merged.palette = 'darkfantasy24'
    merged.cardPixelSize = Number.isFinite(parsed.cardPixelSize) ? Math.min(8, Math.max(1, merged.cardPixelSize)) : 1
    merged.cardDither = Number.isFinite(parsed.cardDither) ? Math.min(1, Math.max(0, merged.cardDither)) : 0
    return merged
  } catch {
    return { ...activeDefaults }
  }
}

let current: DevRenderSettings = loadSettings()
const listeners = new Set<() => void>()

function emit() {
  for (const fn of listeners) fn()
}

export function getDevRenderSettings(): DevRenderSettings {
  return current
}

export function isMeripoytaRenderProfile() {
  return activeKey === MERIPOYTA_KEY
}

export function setMeripoytaRenderProfile(active: boolean) {
  const key = active ? MERIPOYTA_KEY : STORAGE_KEY
  if (key === activeKey) return
  if (pendingSave !== undefined) {
    window.clearTimeout(pendingSave)
    saveSettings()
  }
  activeKey = key
  activeDefaults = active ? MERIPOYTA_DEFAULTS : DEFAULT_DEV_RENDER_SETTINGS
  current = loadSettings()
  emit()
}

let pendingSave: number | undefined
function saveSettings() {
  pendingSave = undefined
  try {
    localStorage.setItem(activeKey, JSON.stringify(current))
  } catch {
    // ignore storage errors
  }
}

export function updateDevRenderSettings(patch: Partial<DevRenderSettings>) {
  current = { ...current, ...patch }
  window.clearTimeout(pendingSave)
  pendingSave = window.setTimeout(saveSettings, 150)
  emit()
}

export function resetDevRenderSettings() {
  current = { ...activeDefaults }
  window.clearTimeout(pendingSave)
  pendingSave = undefined
  try {
    localStorage.removeItem(activeKey)
  } catch {
    // ignore storage errors
  }
  emit()
}

export function subscribeDevRenderSettings(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { if (pendingSave !== undefined) saveSettings() })
  window.addEventListener('storage', (event) => {
    if (event.key === activeKey || event.key === null) {
      current = loadSettings()
      emit()
    }
  })
}

export function useDevRenderSettings(): DevRenderSettings {
  return useSyncExternalStore(subscribeDevRenderSettings, getDevRenderSettings, getDevRenderSettings)
}

export function useRenderSetting<K extends keyof DevRenderSettings>(key: K) {
  const snapshot = () => current[key]
  return useSyncExternalStore(subscribeDevRenderSettings, snapshot, snapshot)
}
