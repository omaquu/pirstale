// Casino hall graphics, tuned in the test table's hall preview. The hall and the game machines
// (slot machine, roulette and dealer) are pixelated separately, and the old mesh hall stays
// available as a backup with its own copy of the same settings.
import { useSyncExternalStore } from 'react'
import type { SplatShapeMode } from '../../overlay/devRenderSettings'

export type CasinoHallStyle = 'splat' | 'classic'

export type CasinoLayerTuning = {
  /** Screen pixels per rendered pixel. 1 renders at full resolution. */
  pixelSize: number
  /** Ordered dither with colour banding, 0 switches it off. */
  dither: number
  brightness: number
  saturation: number
}

export type CasinoStyleTuning = { hall: CasinoLayerTuning; games: CasinoLayerTuning }

export type CasinoDealerStyle = 'splat' | 'depth'

export type CasinoHallSettings = {
  style: CasinoHallStyle
  /** The roulette dealer as a Gaussian splat or as the depth-displaced portrait. */
  dealer: CasinoDealerStyle
  splatShape: SplatShapeMode
  splat: CasinoStyleTuning
  classic: CasinoStyleTuning
}

export const CASINO_TUNING = {
  pixelSize: { label: 'Pikselikoko', min: 1, max: 8, step: .25, unit: 'px' },
  dither: { label: 'Dither', min: 0, max: 1, step: .01, unit: '%' },
  brightness: { label: 'Kirkkaus', min: .4, max: 2, step: .01, unit: '' },
  saturation: { label: 'Värikylläisyys', min: 0, max: 2, step: .01, unit: '' },
} as const satisfies Record<keyof CasinoLayerTuning, { label: string; min: number; max: number; step: number; unit: string }>

export const DEFAULT_CASINO_HALL_SETTINGS: CasinoHallSettings = {
  style: 'splat',
  dealer: 'splat',
  splatShape: 'auto',
  splat: {
    hall: { pixelSize: 3, dither: .3, brightness: 1.08, saturation: 1.12 },
    games: { pixelSize: 2, dither: .12, brightness: 1.04, saturation: 1.08 },
  },
  classic: {
    hall: { pixelSize: 1, dither: 0, brightness: 1, saturation: 1 },
    games: { pixelSize: 1, dither: 0, brightness: 1, saturation: 1 },
  },
}

const STORAGE_KEY = 'pirstale-casino-hall-v1'

function clampTuning(value: unknown, fallback: CasinoLayerTuning): CasinoLayerTuning {
  const source = (value && typeof value === 'object' ? value : {}) as Partial<CasinoLayerTuning>
  const read = (key: keyof CasinoLayerTuning) => {
    const { min, max } = CASINO_TUNING[key]
    const number = source[key]
    return typeof number === 'number' && Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback[key]
  }
  return { pixelSize: read('pixelSize'), dither: read('dither'), brightness: read('brightness'), saturation: read('saturation') }
}

function readStyle(value: unknown, fallback: CasinoStyleTuning): CasinoStyleTuning {
  const source = (value && typeof value === 'object' ? value : {}) as Partial<CasinoStyleTuning>
  return { hall: clampTuning(source.hall, fallback.hall), games: clampTuning(source.games, fallback.games) }
}

export function readCasinoHallSettings(raw: unknown): CasinoHallSettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<CasinoHallSettings>
  const defaults = DEFAULT_CASINO_HALL_SETTINGS
  return {
    style: source.style === 'classic' ? 'classic' : 'splat',
    dealer: source.dealer === 'depth' ? 'depth' : 'splat',
    splatShape: source.splatShape === 'round' || source.splatShape === 'square' ? source.splatShape : 'auto',
    splat: readStyle(source.splat, defaults.splat),
    classic: readStyle(source.classic, defaults.classic),
  }
}

function load(): CasinoHallSettings {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY)
    return readCasinoHallSettings(raw ? JSON.parse(raw) : undefined)
  } catch {
    return readCasinoHallSettings(undefined)
  }
}

let current = load()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(listener => listener())

export const getCasinoHallSettings = () => current

export function updateCasinoHallSettings(next: CasinoHallSettings) {
  current = readCasinoHallSettings(next)
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(current)) } catch { /* private mode keeps the session copy */ }
  emit()
}

export function updateCasinoLayer(style: CasinoHallStyle, layer: keyof CasinoStyleTuning, patch: Partial<CasinoLayerTuning>) {
  updateCasinoHallSettings({ ...current, [style]: { ...current[style], [layer]: { ...current[style][layer], ...patch } } })
}

export function resetCasinoHallSettings(style?: CasinoHallStyle) {
  updateCasinoHallSettings(style ? { ...current, [style]: DEFAULT_CASINO_HALL_SETTINGS[style] } : DEFAULT_CASINO_HALL_SETTINGS)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const storage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    current = load()
    emit()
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
