// Which Casino hall and dealer to show. All pixel, palette, dither and light settings come from the
// project's Dev settings (devRenderSettings), in a render profile of their own for each hall.
import { useSyncExternalStore } from 'react'

export type CasinoHallStyle = 'splat' | 'classic'
/**
 * The roulette dealers: photos on a depth relief mesh. The Gaussian-splat dealers (CasinoDealerSplat,
 * CasinoRigDealer) are kept in the code for later but are not offered: they slowed the hall down.
 */
export type CasinoDealerStyle = 'goth' | 'goth-chip' | 'cat' | 'vampire'

export type CasinoHallSettings = {
  /** The new Gaussian-splat hall, or the old mesh hall as a backup. */
  style: CasinoHallStyle
  /** The roulette dealer, see CasinoDealerStyle. */
  dealer: CasinoDealerStyle
}

export const DEFAULT_CASINO_HALL_SETTINGS: CasinoHallSettings = { style: 'splat', dealer: 'goth' }

const STORAGE_KEY = 'pirstale-casino-hall-v1'

const DEALERS: CasinoDealerStyle[] = ['goth', 'goth-chip', 'cat', 'vampire']
/** Older saves named splat versions of the same dealers. */
function readDealer(value: unknown): CasinoDealerStyle {
  if (DEALERS.includes(value as CasinoDealerStyle)) return value as CasinoDealerStyle
  return value === 'cat-rig' ? 'cat' : 'goth'
}

export function readCasinoHallSettings(raw: unknown): CasinoHallSettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<CasinoHallSettings>
  return { style: source.style === 'classic' ? 'classic' : 'splat', dealer: readDealer(source.dealer) }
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

export type CasinoSlotConfig = {
  slotOdds: Record<'hero' | 'weapons' | 'equipment' | 'gold' | 'bell' | 'lemon' | 'cherry' | 'grape', number>
  slotBoost: {
    bossWinMultiplier: number
    bossWinMinutes: number
    scheduleEnabled: boolean
    scheduleStart: string
    scheduleEnd: string
    scheduleMultiplier: number
    manualMultiplier: number
    manualEndsAt: number
  }
  lastRaidWinAt: number
}

import { DEFAULT_SLOT_BOOST, DEFAULT_SLOT_ODDS, normalizeSlotBoost, normalizeSlotOdds } from '../slotMachine.mjs'

const SLOT_STORAGE_KEY = 'pirstale-casino-slot-v1'

function loadSlotConfig(): CasinoSlotConfig {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(SLOT_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CasinoSlotConfig>
      return {
        slotOdds: normalizeSlotOdds(parsed.slotOdds),
        slotBoost: normalizeSlotBoost(parsed.slotBoost),
        lastRaidWinAt: Number.isFinite(parsed.lastRaidWinAt) ? Number(parsed.lastRaidWinAt) : 0,
      }
    }
  } catch { /* ignore storage errors */ }
  return {
    slotOdds: { ...DEFAULT_SLOT_ODDS },
    slotBoost: { ...DEFAULT_SLOT_BOOST },
    lastRaidWinAt: 0,
  }
}

let slotConfig: CasinoSlotConfig = loadSlotConfig()
const slotListeners = new Set<() => void>()

export const getCasinoSlotConfig = () => slotConfig

export function setSharedCasinoSlotConfig(rawOdds: unknown, rawBoost: unknown, lastRaidWinAt?: number) {
  const nextOdds = rawOdds ? normalizeSlotOdds(rawOdds) : slotConfig.slotOdds
  const nextBoost = rawBoost ? normalizeSlotBoost(rawBoost) : slotConfig.slotBoost
  const nextWin = Number.isFinite(lastRaidWinAt) ? Number(lastRaidWinAt) : slotConfig.lastRaidWinAt
  const same = JSON.stringify(nextOdds) === JSON.stringify(slotConfig.slotOdds)
    && JSON.stringify(nextBoost) === JSON.stringify(slotConfig.slotBoost)
    && nextWin === slotConfig.lastRaidWinAt
  if (same) return
  slotConfig = { slotOdds: nextOdds, slotBoost: nextBoost, lastRaidWinAt: nextWin }
  try { localStorage.setItem(SLOT_STORAGE_KEY, JSON.stringify(slotConfig)) } catch { /* ignore storage errors */ }
  slotListeners.forEach(fn => fn())
}

function subscribeSlotConfig(listener: () => void) {
  slotListeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SLOT_STORAGE_KEY && event.key !== null) return
    const next = loadSlotConfig()
    if (JSON.stringify(next) === JSON.stringify(slotConfig)) return
    slotConfig = next
    slotListeners.forEach(fn => fn())
  }
  window.addEventListener('storage', onStorage)
  return () => {
    slotListeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useCasinoSlotConfig() {
  return useSyncExternalStore(subscribeSlotConfig, getCasinoSlotConfig, getCasinoSlotConfig)
}
