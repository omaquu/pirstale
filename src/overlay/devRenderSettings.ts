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
/** Manual render pipeline selector for Iki-Turso: high-detail original React pipeline vs archived HTML iframe vs procedural V2. */
export type RenderPipelineMode = 'iki-react' | 'iki-archive-html' | 'iki-v2'
export type HudAnchor = 'bottom-center' | 'top-center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export type OverlayDeckLayout = 'row' | 'fan'
export type OverlayDeckDirection = 'left' | 'right'
/** 'iki' is Iki-Turso's whole-frame look (fine raster, glow, vignette, soft colour grade), usable on any arena. */
export type RasterStyle = 'none' | 'lcd' | 'scanline' | 'halftone' | 'posterize' | 'rgb' | 'iki'
export const RASTER_STYLE_INDEX: Record<RasterStyle, number> = { none: 0, lcd: 1, scanline: 2, halftone: 3, posterize: 4, rgb: 5, iki: 6 }

export const CRT_TUNING = {
  crtMaskWidth: { label: 'Fosforitriadin leveys', min: 3, max: 12, step: 3, initial: 3, unit: 'px' },
  crtMaskStrength: { label: 'Fosforimaskin voimakkuus', min: 0, max: 1, step: .01, initial: .04, unit: '%' },
  crtScanlineThickness: { label: 'Juovan paksuus', min: .02, max: .9, step: .01, initial: .16, unit: '%' },
  crtBeamSoftness: { label: 'Säteen pehmeys', min: .02, max: .85, step: .01, initial: .66, unit: '%' },
  crtBeamIntensity: { label: 'Juovien tummuus', min: 0, max: 1, step: .01, initial: .28, unit: '%' },
  crtBeamTangent: { label: 'Säteen kallistus (minor tangent)', min: -2, max: 2, step: .1, initial: 0, unit: '°' },
  crtGamma: { label: 'CRT-gamma', min: .5, max: 2.5, step: .05, initial: 1, unit: '' },
} as const

type CrtTuningKey = keyof typeof CRT_TUNING
export const CRT_TUNING_KEYS = Object.keys(CRT_TUNING) as CrtTuningKey[]
const crtDefaults = Object.fromEntries(CRT_TUNING_KEYS.map((key) => [key, CRT_TUNING[key].initial])) as Record<CrtTuningKey, number>

export type DevRenderSettings = Record<CrtTuningKey, number> & {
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
  crtEnabled: boolean
  crtStrength: number
  vhsEnabled: boolean
  vhsStrength: number
  lightAzimuth: number
  lightElevation: number
  keyIntensity: number
  ambientFill: number
  rimIntensity: number
  beacon: number
  buoyLights: number
  streetLights: number
  cameraYaw: number
  cameraPitch: number
  cameraZoom: number
  cinematicCamera: boolean
  tablePixelate: boolean
  tableAdaptivePixels: boolean
  tableSupersample2x: boolean
  tableHardPixel: boolean
  tablePaletteEnabled: boolean
  tablePalette: PaletteMode
  tableOutline: boolean
  tableOutlineStrength: number
  tableDither: boolean
  tablePixelSize: number
  tableCreaseStrength: number
  tableDitherStrength: number
  /** Independent render settings for player hero characters (ArenaArtLayer kind="actors"). */
  playerAdaptivePixels: boolean
  playerPixelSize: number
  playerSupersample2x: boolean
  playerHardPixel: boolean
  playerSplatShape: SplatShapeMode
  playerPaletteEnabled: boolean
  playerPalette: PaletteMode
  playerDither: number
  playerOutline: boolean
  playerOutlineStrength: number
  playerCreaseStrength: number
  playerRasterStyle: RasterStyle
  playerRasterStrength: number
  playerRasterSize: number
  /** The Casino dealer's own pixel layer, separate from the game machines. */
  dealerPixelate: boolean
  dealerPixelSize: number
  dealerDither: number
  /** The depth-image dealer: relief depth, edge softening, her own light and breathing. */
  dealerDepth: number
  dealerSoftening: number
  dealerLightAzimuth: number
  dealerLightElevation: number
  dealerLightIntensity: number
  dealerAmbient: number
  dealerBreathing: number
  /** Pixel size of the roulette felt's numbers and words (1 = sharp). */
  feltLabelPixelSize: number
  /** Iki-Turso's own reference look (fine raster, glow, vignette, smooth colour grade). Off = the same pipeline as the other arenas. */
  /** An extra raster style over the pixel layers: grid, scanlines, halftone, posterize or RGB stripes. */
  /** Raster style of the table and room layers, and of the characters (heroes, bosses, dealers, machines). */
  tableRasterStyle: RasterStyle
  tableRasterStrength: number
  actorRasterStyle: RasterStyle
  actorRasterStrength: number
  /** Manual scene render pipeline choice so changing raster style never silently switches scenes. */
  renderPipeline: RenderPipelineMode
  /** Raster cell size in CSS pixels, so the pattern shows even when the art pixels are tiny. */
  tableRasterSize: number
  actorRasterSize: number
  /** How much of the auction emperor's grey studio background (#808080) is keyed out. */
  emperorKey: number
  /** How far the auction emperor turns toward the camera, 0 = never. */
  emperorFacing: number
  /** How far the Casino camera turns toward the mouse, 0 = off. */
  cameraMouseFollow: number
  /** The Casino's chiptune music and sound effect volumes. */
  casinoMusicVolume: number
  casinoSfxVolume: number
  cardPixelSize: number
  cardDither: number
  actorNameScale: number
  actorNameBackdrop: number
  popupScale: number
  popupDuration: number
  popupOpacity: number
  // Global 3D Tabletop Boss HP Bar transform controls (apply across ALL boss raids!)
  tableBossBarVisible: boolean
  tableBossBarX: number
  tableBossBarY: number
  tableBossBarZ: number
  tableBossBarPitch: number
  tableBossBarYaw: number
  tableBossBarScale: number
  // Global Experimental 2D Overlay Boss HP Bar HUD (reuses tabletop boss HP bar canvas!)
  overlayBossBarEnabled: boolean
  overlayBossBarAnchor: HudAnchor
  overlayBossBarOffsetX: number
  overlayBossBarOffsetY: number
  overlayBossBarScale: number
  // Global Experimental 2.5D Playing Card Turn Deck HUD
  overlayDeckEnabled: boolean
  overlayDeckLayout: OverlayDeckLayout
  overlayDeckDirection: OverlayDeckDirection
  overlayDeckOverlap: number
  overlayActiveCardOnBossBar: boolean
  overlayDeckAnchor: HudAnchor
  overlayDeckOffsetX: number
  overlayDeckOffsetY: number
  overlayDeckScale: number
  overlayDeckFanAngle: number
  overlayDeckTestCycleCount: number
  // Global Experimental 2.5D Boss Playing Card Demo
  overlayBossCardEnabled: boolean
  overlayBossCardAnchor: HudAnchor
  overlayBossCardOffsetX: number
  overlayBossCardOffsetY: number
  overlayBossCardScale: number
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
  crtEnabled: false,
  crtStrength: 0.5,
  vhsEnabled: false,
  vhsStrength: 0.45,
  ...crtDefaults,
  lightAzimuth: -28,
  lightElevation: 44,
  keyIntensity: 1.14,
  ambientFill: 0.72,
  rimIntensity: 0.62,
  beacon: 1,
  buoyLights: 1,
  streetLights: 1,
  cameraYaw: 0,
  cameraPitch: 40,
  cameraZoom: 1.0,
  cinematicCamera: true,
  tablePixelate: true,
  tableAdaptivePixels: false,
  tableSupersample2x: true,
  tableHardPixel: true,
  tablePaletteEnabled: false,
  tablePalette: 'darkfantasy24',
  tableOutline: true,
  tableOutlineStrength: 0.46,
  tableDither: true,
  tablePixelSize: 3.0,
  tableDitherStrength: .34,
  tableCreaseStrength: .16,
  playerAdaptivePixels: false,
  playerPixelSize: 2,
  playerSupersample2x: true,
  playerHardPixel: true,
  playerSplatShape: 'auto',
  playerPaletteEnabled: false,
  playerPalette: 'darkfantasy24',
  playerDither: 0.06,
  playerOutline: true,
  playerOutlineStrength: 0.42,
  playerCreaseStrength: 0,
  playerRasterStyle: 'none',
  playerRasterStrength: 0.5,
  playerRasterSize: 4,
  dealerPixelate: true,
  dealerPixelSize: 2,
  dealerDither: 0.06,
  dealerDepth: 0.2,
  dealerSoftening: 1,
  dealerLightAzimuth: -25,
  dealerLightElevation: 35,
  dealerLightIntensity: 0.55,
  dealerAmbient: 0.62,
  dealerBreathing: 1,
  feltLabelPixelSize: 1,
  tableRasterStyle: 'none',
  tableRasterStrength: 0.5,
  actorRasterStyle: 'none',
  actorRasterStrength: 0.5,
  renderPipeline: 'iki-react',
  tableRasterSize: 4,
  actorRasterSize: 4,
  emperorKey: 0.07,
  emperorFacing: 0.8,
  cameraMouseFollow: 0.35,
  casinoMusicVolume: 0.35,
  casinoSfxVolume: 0.8,
  cardPixelSize: 1,
  cardDither: 0,
  actorNameScale: 1,
  actorNameBackdrop: .36,

  popupScale: 1.28,
  popupDuration: 3.4,
  popupOpacity: 1.0,
  tableBossBarVisible: true,
  tableBossBarX: 0,
  tableBossBarY: 0,
  tableBossBarZ: 0,
  tableBossBarPitch: -90,
  tableBossBarYaw: 0,
  tableBossBarScale: 1.0,
  overlayBossBarEnabled: false,
  overlayBossBarAnchor: 'bottom-center',
  overlayBossBarOffsetX: 0,
  overlayBossBarOffsetY: 0,
  overlayBossBarScale: 1.0,
  overlayDeckEnabled: false,
  overlayDeckLayout: 'row',
  overlayDeckDirection: 'right',
  overlayDeckOverlap: 54,
  overlayActiveCardOnBossBar: true,
  overlayDeckAnchor: 'bottom-left',
  overlayDeckOffsetX: 0,
  overlayDeckOffsetY: 0,
  overlayDeckScale: 1.0,
  overlayDeckFanAngle: 14,
  overlayDeckTestCycleCount: 0,
  overlayBossCardEnabled: false,
  overlayBossCardAnchor: 'bottom-right',
  overlayBossCardOffsetX: 0,
  overlayBossCardOffsetY: 0,
  overlayBossCardScale: 1.0,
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
export function adaptivePixelDimensions(width: number, height: number, maxTextureSize: number, supersample: number, pixelSize: number) {
  const viewHeight = Math.max(1, height)
  const rows = Math.max(1, Math.min(328, viewHeight * .62) * 2 / pixelSize)
  const cols = Math.max(1, rows * Math.max(1, width) / viewHeight)
  const limit = Math.max(1, Math.floor(maxTextureSize / supersample))
  const scale = Math.min(1, limit / Math.max(cols, rows))
  return { cols: Math.max(1, Math.round(cols * scale)), rows: Math.max(1, Math.round(rows * scale)) }
}

const STORAGE_KEY = 'pirstale-dev-render-v3'
const PIPELINE_KEY = 'pirstale-render-pipeline-v1'
const HUD_STORAGE_KEY = 'pirstale-raid-hud-v1'
const HUD_ANCHORS = new Set<HudAnchor>(['bottom-center', 'top-center', 'top-left', 'top-right', 'bottom-left', 'bottom-right'])
const GLOBAL_HUD_KEYS = [
  'overlayBossBarEnabled',
  'overlayBossBarAnchor',
  'overlayBossBarOffsetX',
  'overlayBossBarOffsetY',
  'overlayBossBarScale',
  'overlayDeckEnabled',
  'overlayDeckLayout',
  'overlayDeckDirection',
  'overlayDeckOverlap',
  'overlayActiveCardOnBossBar',
  'overlayDeckAnchor',
  'overlayDeckOffsetX',
  'overlayDeckOffsetY',
  'overlayDeckScale',
  'overlayDeckFanAngle',
  'overlayBossCardEnabled',
  'overlayBossCardAnchor',
  'overlayBossCardOffsetX',
  'overlayBossCardOffsetY',
  'overlayBossCardScale',
] as const

function loadSavedPipeline(): RenderPipelineMode {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PIPELINE_KEY) : null
    if (raw === 'iki-react' || raw === 'iki-archive-html' || raw === 'iki-v2') return raw
  } catch {}
  return 'iki-react'
}

function loadSavedGlobalHud(): Partial<DevRenderSettings> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(HUD_STORAGE_KEY) : null
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Partial<DevRenderSettings>
    const out: Record<string, unknown> = {}
    for (const k of GLOBAL_HUD_KEYS) {
      const val = parsed[k]
      if (val === undefined) continue
      if (k === 'overlayBossBarAnchor' || k === 'overlayDeckAnchor' || k === 'overlayBossCardAnchor') {
        if (typeof val === 'string' && HUD_ANCHORS.has(val as HudAnchor)) out[k] = val
      } else if (k === 'overlayDeckLayout') {
        if (val === 'row' || val === 'fan') out[k] = val
      } else if (k === 'overlayDeckDirection') {
        if (val === 'left' || val === 'right') out[k] = val
      } else if (typeof DEFAULT_DEV_RENDER_SETTINGS[k] === 'boolean') {
        if (typeof val === 'boolean') out[k] = val
      } else if (typeof val === 'number' && Number.isFinite(val)) {
        out[k] = val
      }
    }
    return out as Partial<DevRenderSettings>
  } catch {
    return {}
  }
}

function saveGlobalHud(settings: DevRenderSettings) {
  try {
    const data: Record<string, unknown> = {}
    for (const k of GLOBAL_HUD_KEYS) data[k] = settings[k]
    localStorage.setItem(HUD_STORAGE_KEY, JSON.stringify(data))
  } catch {}
}
const LEGACY_MERIPOYTA_KEY = 'pirstale-dev-render-meripoyta-v1'
const MERIPOYTA_KEY = 'pirstale-dev-render-meripoyta-v2'
const VARJOLUKKI_KEY = 'pirstale-dev-render-varjolukki-v1'
const MERIPOYTA_DEFAULTS: DevRenderSettings = {
  ...DEFAULT_DEV_RENDER_SETTINGS, ...meripoytaProfile,
  palette: 'rich128', splatShape: 'auto', tablePixelate: true, tableAdaptivePixels: true, tablePixelSize: 2,
  tableSupersample2x: meripoytaProfile.supersample2x, tableHardPixel: meripoytaProfile.hardPixel,
  tablePaletteEnabled: meripoytaProfile.paletteEnabled, tablePalette: 'rich128',
  tableOutline: meripoytaProfile.outline, tableOutlineStrength: meripoytaProfile.outlineStrength,
  playerAdaptivePixels: true, playerPixelSize: 2, playerSupersample2x: meripoytaProfile.supersample2x,
  playerHardPixel: meripoytaProfile.hardPixel, playerPaletteEnabled: meripoytaProfile.paletteEnabled,
  playerPalette: 'rich128', playerDither: meripoytaProfile.dither, playerOutline: meripoytaProfile.outline,
  playerOutlineStrength: meripoytaProfile.outlineStrength, playerCreaseStrength: 0,
  cameraPitch: 35, cinematicCamera: true,
  tableDitherStrength: meripoytaProfile.dither, tableCreaseStrength: meripoytaProfile.creaseStrength,
}
const VARJOLUKKI_DEFAULTS: DevRenderSettings = {
  ...DEFAULT_DEV_RENDER_SETTINGS,
  pixelSize: 2.5, adaptivePixels: false, supersample2x: true, hardPixel: true,
  splatShape: 'auto', paletteEnabled: true, palette: 'retro32', dither: .37,
  outline: true, outlineStrength: .34, creaseStrength: .28,
  tablePixelate: true, tableDither: true, tablePixelSize: 4.75,
  tableSupersample2x: true, tableHardPixel: true, tablePaletteEnabled: true, tablePalette: 'retro32',
  tableOutline: true, tableOutlineStrength: .34,
  tableDitherStrength: .33, tableCreaseStrength: .16,
  playerPixelSize: 2.5, playerSupersample2x: true, playerHardPixel: true,
  playerPaletteEnabled: true, playerPalette: 'retro32', playerDither: .37,
  playerOutline: true, playerOutlineStrength: .34, playerCreaseStrength: 0,
  cameraYaw: -4, cameraPitch: 43, cameraZoom: 1.45, cinematicCamera: true,
  brightness: 1.01, saturation: 1.21, lightAzimuth: 12, lightElevation: 62,
  keyIntensity: .15, ambientFill: .15, rimIntensity: .44,
}
const CASINO_KEY = 'pirstale-dev-render-casino-v1'
const CASINO_CLASSIC_KEY = 'pirstale-dev-render-casino-classic-v1'
const AUCTION_KEY = 'pirstale-dev-render-auction-v1'
const VAULT_KEY = 'pirstale-dev-render-vault-v1'
const SHOP_KEY = 'pirstale-dev-render-shop-v1'
/** Player Casino: the hall uses the table settings, the game machines the main pixel settings. */
const CASINO_DEFAULTS: DevRenderSettings = {
  ...DEFAULT_DEV_RENDER_SETTINGS,
  pixelSize: 2, adaptivePixels: false, supersample2x: true, hardPixel: true,
  splatShape: 'auto', paletteEnabled: false, dither: .1,
  outline: true, outlineStrength: .3, creaseStrength: .18,
  tablePixelate: true, tableAdaptivePixels: false, tableDither: true, tablePixelSize: 3,
  tableSupersample2x: true, tableHardPixel: true, tablePaletteEnabled: false, tableOutline: true, tableOutlineStrength: .3,
  tableDitherStrength: .3, tableCreaseStrength: .12,
  brightness: 1.08, saturation: 1.12,
  lightAzimuth: -31, lightElevation: 55, keyIntensity: 1.05, ambientFill: .95, rimIntensity: .7,
}
const CASINO_CLASSIC_DEFAULTS: DevRenderSettings = {
  ...CASINO_DEFAULTS,
  pixelSize: 1, outline: false, dither: 0, tablePixelate: false, tableOutline: false, tableDither: false, brightness: 1, saturation: 1,
}
/** The auction house: the same look as the Casino hall to start with, tuned separately. */
const AUCTION_DEFAULTS: DevRenderSettings = { ...CASINO_DEFAULTS, cameraPitch: 40 }
/** The vault and the shop are seen closer up, so their walls get finer pixels. */
const ROOM_DEFAULTS: DevRenderSettings = { ...AUCTION_DEFAULTS, tablePixelSize: 2, saturation: 1 }
export const EXTRA_BOSS_PROFILES = [
  'kitt', 'lilith', 'gunslinger', 'sandworm', 'godzilla', 'muumipappa',
  'wow-player', 'kalma', 'kela', 'minotaur', 'iki-v2', 'jackpot', 'mimic',
] as const
export type ExtraBossProfile = (typeof EXTRA_BOSS_PROFILES)[number]
export type ArenaRenderProfile = 'myrskymeri' | 'varjolukki' | ExtraBossProfile | 'casino' | 'casino-classic' | 'auction' | 'vault' | 'shop'
const extraBossProfileEntries = Object.fromEntries(
  EXTRA_BOSS_PROFILES.map((id) => [id, { key: `pirstale-dev-render-boss-${id}-v1`, defaults: { ...DEFAULT_DEV_RENDER_SETTINGS } }]),
) as Record<ExtraBossProfile, { key: string; defaults: DevRenderSettings }>
const PROFILES: Record<ArenaRenderProfile, { key: string; defaults: DevRenderSettings }> = {
  myrskymeri: { key: MERIPOYTA_KEY, defaults: MERIPOYTA_DEFAULTS },
  varjolukki: { key: VARJOLUKKI_KEY, defaults: VARJOLUKKI_DEFAULTS },
  ...extraBossProfileEntries,
  casino: { key: CASINO_KEY, defaults: CASINO_DEFAULTS },
  'casino-classic': { key: CASINO_CLASSIC_KEY, defaults: CASINO_CLASSIC_DEFAULTS },
  auction: { key: AUCTION_KEY, defaults: AUCTION_DEFAULTS },
  vault: { key: VAULT_KEY, defaults: ROOM_DEFAULTS },
  shop: { key: SHOP_KEY, defaults: ROOM_DEFAULTS },
}
let activeProfile: ArenaRenderProfile | undefined
let activeKey = STORAGE_KEY
let activeDefaults = DEFAULT_DEV_RENDER_SETTINGS

function previousMeripoytaSettings(): Partial<DevRenderSettings> {
  const cards = JSON.parse(localStorage.getItem(LEGACY_MERIPOYTA_KEY) ?? '{}')
  const profile = JSON.parse(localStorage.getItem('pirstale-actor-render-v1') ?? '{}').profiles?.['table:iki-turso']
  const source = profile?.mode === 'custom' ? profile.settings : null
  return {
    ...source,
    tablePixelSize: source?.pixelSize ?? MERIPOYTA_DEFAULTS.tablePixelSize,
    tableAdaptivePixels: source?.adaptivePixels ?? MERIPOYTA_DEFAULTS.tableAdaptivePixels,
    tableDitherStrength: source?.dither ?? MERIPOYTA_DEFAULTS.tableDitherStrength,
    tableCreaseStrength: source?.creaseStrength ?? MERIPOYTA_DEFAULTS.tableCreaseStrength,
    cardPixelSize: cards?.cardPixelSize,
    cardDither: cards?.cardDither,
  }
}

function loadSavedSettings(): DevRenderSettings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(activeKey) : null
    if (!raw && (activeKey !== MERIPOYTA_KEY || typeof localStorage === 'undefined')) {
      return { ...activeDefaults, ...loadSavedGlobalHud(), renderPipeline: loadSavedPipeline() }
    }
    const data = raw ? JSON.parse(raw) : previousMeripoytaSettings()
    const { stormDither, ...parsed } = data as Partial<DevRenderSettings> & { stormDither?: number }
    const merged = { ...activeDefaults, ...parsed, adaptivePixels: parsed.adaptivePixels ?? activeDefaults.adaptivePixels }
    merged.crtEnabled = parsed.crtEnabled === true
    merged.crtStrength = Number.isFinite(parsed.crtStrength)
      ? Math.min(1, Math.max(0, merged.crtStrength))
      : activeDefaults.crtStrength
    for (const key of CRT_TUNING_KEYS) merged[key] = normalizeCrtTuning(key, parsed[key])
    merged.vhsEnabled = parsed.vhsEnabled === true
    merged.vhsStrength = Number.isFinite(parsed.vhsStrength)
      ? Math.min(1, Math.max(0, merged.vhsStrength))
      : activeDefaults.vhsStrength
    if (Number.isFinite(stormDither) && stormDither !== undefined && (parsed.tableDitherStrength === undefined || parsed.tableDitherStrength === .4)) {
      merged.tableDitherStrength = Math.max(0, Math.min(1, stormDither))
      if (stormDither !== .34) merged.tableDither = stormDither > 0
    }
    if (!(merged.palette in PALETTE_INDEX)) merged.palette = 'darkfantasy24'
    if (parsed.tableSupersample2x === undefined && parsed.supersample2x !== undefined) merged.tableSupersample2x = parsed.supersample2x
    if (parsed.tableHardPixel === undefined && parsed.hardPixel !== undefined) merged.tableHardPixel = parsed.hardPixel
    if (parsed.tablePaletteEnabled === undefined && parsed.paletteEnabled !== undefined) merged.tablePaletteEnabled = parsed.paletteEnabled
    if (parsed.tablePalette === undefined && parsed.palette !== undefined && parsed.palette in PALETTE_INDEX) merged.tablePalette = parsed.palette
    if (!(merged.tablePalette in PALETTE_INDEX)) merged.tablePalette = 'darkfantasy24'
    if (parsed.tableOutline === undefined && parsed.outline !== undefined) merged.tableOutline = parsed.outline
    if (parsed.tableOutlineStrength === undefined && parsed.outlineStrength !== undefined) merged.tableOutlineStrength = parsed.outlineStrength
    if (parsed.playerAdaptivePixels === undefined && parsed.adaptivePixels !== undefined) merged.playerAdaptivePixels = parsed.adaptivePixels
    if (parsed.playerPixelSize === undefined && parsed.pixelSize !== undefined) merged.playerPixelSize = parsed.pixelSize
    if (parsed.playerSupersample2x === undefined && parsed.supersample2x !== undefined) merged.playerSupersample2x = parsed.supersample2x
    if (parsed.playerHardPixel === undefined && parsed.hardPixel !== undefined) merged.playerHardPixel = parsed.hardPixel
    if (parsed.playerSplatShape === undefined && parsed.splatShape !== undefined) merged.playerSplatShape = parsed.splatShape
    if (parsed.playerPaletteEnabled === undefined && parsed.paletteEnabled !== undefined) merged.playerPaletteEnabled = parsed.paletteEnabled
    if (parsed.playerPalette === undefined && parsed.palette !== undefined && parsed.palette in PALETTE_INDEX) merged.playerPalette = parsed.palette
    if (!(merged.playerPalette in PALETTE_INDEX)) merged.playerPalette = 'darkfantasy24'
    Object.assign(merged, loadSavedGlobalHud())
    merged.renderPipeline = loadSavedPipeline()
    if (parsed.playerDither === undefined && parsed.dither !== undefined) merged.playerDither = parsed.dither
    if (parsed.playerOutline === undefined && parsed.outline !== undefined) merged.playerOutline = parsed.outline
    if (parsed.playerOutlineStrength === undefined && parsed.outlineStrength !== undefined) merged.playerOutlineStrength = parsed.outlineStrength
    if (parsed.playerRasterStyle === undefined && parsed.actorRasterStyle !== undefined) merged.playerRasterStyle = parsed.actorRasterStyle
    if (parsed.playerRasterStrength === undefined && parsed.actorRasterStrength !== undefined) merged.playerRasterStrength = parsed.actorRasterStrength
    if (parsed.playerRasterSize === undefined && parsed.actorRasterSize !== undefined) merged.playerRasterSize = parsed.actorRasterSize
    merged.cardPixelSize = Number.isFinite(parsed.cardPixelSize) ? Math.min(8, Math.max(1, merged.cardPixelSize)) : 1
    merged.cardDither = Number.isFinite(parsed.cardDither) ? Math.min(1, Math.max(0, merged.cardDither)) : 0
    return merged
  } catch {
    return { ...activeDefaults }
  }
}

function normalizeCrtTuning(key: CrtTuningKey, value: unknown) {
  const { min, max, initial } = CRT_TUNING[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) return initial
  const clamped = Math.min(max, Math.max(min, value))
  return key === 'crtMaskWidth' ? Math.round(clamped / 3) * 3 : clamped
}

export function graphicsObsQuery(settings: DevRenderSettings) {
  const query = new URLSearchParams({
    obs: '1',
    crt: String(settings.crtEnabled ? Math.round(settings.crtStrength * 100) : 0),
    vhs: String(settings.vhsEnabled ? Math.round(settings.vhsStrength * 100) : 0),
  })
  for (const key of CRT_TUNING_KEYS) {
    if (settings[key] !== CRT_TUNING[key].initial) query.set(key, String(settings[key]))
  }
  if (settings.tableRasterStyle !== 'none') query.set('rt', `${settings.tableRasterStyle}:${Math.round(settings.tableRasterStrength * 100)}:${settings.tableRasterSize}`)
  if (settings.actorRasterStyle !== 'none') query.set('ra', `${settings.actorRasterStyle}:${Math.round(settings.actorRasterStrength * 100)}:${settings.actorRasterSize}`)
  return query.toString()
}

function obsEffectStrength(query: URLSearchParams, name: string) {
  const value = query.get(name)
  if (value === null || !/^\d{1,3}$/.test(value)) return
  const percent = Number(value)
  if (percent <= 100) return percent / 100
}

function loadSettings(): DevRenderSettings {
  const settings = loadSavedSettings()
  if (typeof window === 'undefined') return settings
  // An OBS browser source uses separate storage. Let its URL carry the video effects.
  const query = new URLSearchParams(window.location.search)
  // Portable map raster, separate from player, card and text resolutions.
  const mapGrid = query.get('mapPixel')
  if (mapGrid && ['1','2','3','4','5','6'].includes(mapGrid) && (query.has('preview') || query.has('obs'))) {
    settings.tablePixelate = mapGrid !== '1'
    settings.tableHardPixel = true
    settings.tableAdaptivePixels = false
    settings.tablePixelSize = Number(mapGrid)
  }
  // Portable review layout. Neither opening this URL nor changing arenas saves it.
  if (query.get('hud') === '1' && (query.get('obs') === '1' || query.get('preview') === '1')) {
    Object.assign(settings, {
      overlayBossBarEnabled: true, overlayBossBarAnchor: 'bottom-center',
      overlayBossBarScale: .78, overlayBossBarOffsetX: 0, overlayBossBarOffsetY: 0,
      overlayDeckEnabled: true, overlayDeckAnchor: 'bottom-left', overlayDeckLayout: 'row',
      overlayDeckScale: .88, overlayDeckOverlap: 53, overlayDeckDirection: 'right',
      overlayDeckOffsetX: 0, overlayDeckOffsetY: 0, overlayActiveCardOnBossBar: false,
      overlayBossCardEnabled: true, overlayBossCardAnchor: 'bottom-right',
      overlayBossCardScale: 1, overlayBossCardOffsetX: 0, overlayBossCardOffsetY: 0,
    } satisfies Partial<DevRenderSettings>)
  }
  if (query.get('obs') !== '1') return settings
  const crt = obsEffectStrength(query, 'crt')
  if (crt !== undefined) {
    settings.crtEnabled = crt > 0
    settings.crtStrength = crt
    for (const key of CRT_TUNING_KEYS) {
      const value = query.get(key)
      settings[key] = normalizeCrtTuning(key, value?.trim() ? Number(value) : undefined)
    }
  }
  for (const [param, layer] of [['rt', 'table'], ['ra', 'actor']] as const) {
    const [style, strength, cell] = (query.get(param) ?? '').split(':')
    if (!Object.hasOwn(RASTER_STYLE_INDEX, style)) continue
    settings[`${layer}RasterStyle`] = style as RasterStyle
    const percent = Number(strength)
    if (Number.isFinite(percent)) settings[`${layer}RasterStrength`] = Math.min(1, Math.max(0, percent / 100))
    const size = Number(cell)
    if (cell && Number.isFinite(size)) settings[`${layer}RasterSize`] = Math.min(16, Math.max(2, size))
  }
  const vhs = obsEffectStrength(query, 'vhs')
  if (vhs !== undefined) {
    settings.vhsEnabled = vhs > 0
    settings.vhsStrength = vhs
  }
  return settings
}

let current: DevRenderSettings = loadSettings()
const listeners = new Set<() => void>()

function emit() {
  for (const fn of listeners) fn()
}

export function getDevRenderSettings(): DevRenderSettings {
  return current
}

export function setArenaRenderProfile(arena?: ArenaRenderProfile) {
  const profile = arena ? PROFILES[arena] : undefined
  const key = profile?.key ?? STORAGE_KEY
  if (key === activeKey) return
  if (pendingSave !== undefined) {
    saveDevRenderSettings()
  }
  activeKey = key
  activeProfile = arena
  activeDefaults = profile?.defaults ?? defaultRaidDefaults
  current = loadSettings()
  emit()
}

export type CasinoRenderProfile = 'casino' | 'casino-classic' | 'auction' | 'vault' | 'shop'
export type RaidRenderProfile = 'default' | 'myrskymeri' | 'varjolukki' | ExtraBossProfile
const ALL_RAID_PROFILES: readonly RaidRenderProfile[] = ['default', 'myrskymeri', 'varjolukki', ...EXTRA_BOSS_PROFILES]
const CASINO_BASE: Record<CasinoRenderProfile, DevRenderSettings> = { casino: CASINO_DEFAULTS, 'casino-classic': CASINO_CLASSIC_DEFAULTS, auction: AUCTION_DEFAULTS, vault: ROOM_DEFAULTS, shop: ROOM_DEFAULTS }
const RAID_BASE: Record<RaidRenderProfile, DevRenderSettings> = {
  default: DEFAULT_DEV_RENDER_SETTINGS,
  myrskymeri: MERIPOYTA_DEFAULTS,
  varjolukki: VARJOLUKKI_DEFAULTS,
  ...(Object.fromEntries(EXTRA_BOSS_PROFILES.map((id) => [id, DEFAULT_DEV_RENDER_SETTINGS])) as Record<ExtraBossProfile, DevRenderSettings>),
}
let defaultRaidDefaults: DevRenderSettings = DEFAULT_DEV_RENDER_SETTINGS

/** Keep only values whose type matches the default, so a saved server profile can't break the renderer. */
function sanitizeProfile(base: DevRenderSettings, patch: unknown): Partial<DevRenderSettings> {
  if (!patch || typeof patch !== 'object') return {}
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    if (!Object.hasOwn(base, key)) continue
    const expected = typeof (base as Record<string, unknown>)[key]
    if (expected === 'number' ? typeof value === 'number' && Number.isFinite(value) : typeof value === expected) out[key] = value
  }
  if (out.palette !== undefined && !((out.palette as string) in PALETTE_INDEX)) delete out.palette
  if (out.tablePalette !== undefined && !((out.tablePalette as string) in PALETTE_INDEX)) delete out.tablePalette
  if (out.playerPalette !== undefined && !((out.playerPalette as string) in PALETTE_INDEX)) delete out.playerPalette
  return out as Partial<DevRenderSettings>
}

/** Casino settings saved by the admin become the defaults that every player sees. Local dev edits still win. */
export function setCasinoRenderDefaults(profiles: Partial<Record<CasinoRenderProfile, unknown>> | undefined) {
  for (const profile of Object.keys(CASINO_BASE) as CasinoRenderProfile[]) {
    const base = CASINO_BASE[profile]
    PROFILES[profile].defaults = { ...base, ...sanitizeProfile(base, profiles?.[profile]) }
  }
  if (activeProfile && activeProfile in CASINO_BASE) {
    activeDefaults = PROFILES[activeProfile].defaults
    current = loadSettings()
    emit()
  }
}

/** Raid arena settings saved by the admin become the defaults for OBS overlay & all players' Taistelu arena view. */
export function setRaidRenderDefaults(profiles: Partial<Record<RaidRenderProfile, unknown>> | undefined) {
  defaultRaidDefaults = { ...RAID_BASE.default, ...sanitizeProfile(RAID_BASE.default, profiles?.default) }
  PROFILES.myrskymeri.defaults = { ...RAID_BASE.myrskymeri, ...sanitizeProfile(RAID_BASE.myrskymeri, profiles?.myrskymeri) }
  PROFILES.varjolukki.defaults = { ...RAID_BASE.varjolukki, ...sanitizeProfile(RAID_BASE.varjolukki, profiles?.varjolukki) }
  for (const id of EXTRA_BOSS_PROFILES) {
    // Inherit saved default raid settings first, then apply this specific boss's overrides independently.
    PROFILES[id].defaults = { ...defaultRaidDefaults, ...sanitizeProfile(RAID_BASE[id], profiles?.[id]) }
  }
  const isRaidProfile = !activeProfile || !(activeProfile in CASINO_BASE)
  if (isRaidProfile) {
    activeDefaults = activeProfile ? PROFILES[activeProfile].defaults : defaultRaidDefaults
    current = loadSettings()
    emit()
  }
}

function diffRaidProfile(name: RaidRenderProfile): Partial<DevRenderSettings> {
  const base = RAID_BASE[name]
  let resolved: DevRenderSettings = name === 'default' ? defaultRaidDefaults : PROFILES[name].defaults
  if ((name === 'default' && !activeProfile) || activeProfile === name) {
    resolved = { ...current }
  } else {
    try {
      const storageKey = name === 'default' ? STORAGE_KEY : PROFILES[name].key
      const raw = localStorage.getItem(storageKey)
      if (raw) resolved = { ...resolved, ...sanitizeProfile(base, JSON.parse(raw)) }
    } catch { /* ignore */ }
  }
  const diff: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(resolved)) {
    if (k.startsWith('overlay')) continue // HUD keys are stored in rules.overlay.hud
    if ((base as Record<string, unknown>)[k] !== v) diff[k] = v
  }
  return diff as Partial<DevRenderSettings>
}

/** Capture only the currently active raid arena's render changes so saving on one boss never alters another. */
export function readActiveRaidRenderProfileChange(): Partial<Record<RaidRenderProfile, Partial<DevRenderSettings>>> {
  const target: RaidRenderProfile = activeProfile && !(activeProfile in CASINO_BASE) ? (activeProfile as RaidRenderProfile) : 'default'
  return { [target]: diffRaidProfile(target) }
}

/** Capture all non-default raid render settings from Dev-demopöytä (per boss arena) for saving to server. */
export function readRaidRenderProfileChanges(): Partial<Record<RaidRenderProfile, Partial<DevRenderSettings>>> {
  const out: Partial<Record<RaidRenderProfile, Partial<DevRenderSettings>>> = {}
  for (const name of ALL_RAID_PROFILES) {
    const diff = diffRaidProfile(name)
    if (Object.keys(diff).length) out[name] = diff
  }
  return out
}

/** The settings of a Casino profile as this browser would show them, for saving to the server. */
export function readCasinoRenderProfile(profile: CasinoRenderProfile): DevRenderSettings {
  if (activeProfile === profile) return { ...current }
  const defaults = PROFILES[profile].defaults
  try {
    const raw = localStorage.getItem(PROFILES[profile].key)
    return raw ? { ...defaults, ...sanitizeProfile(defaults, JSON.parse(raw)) } : { ...defaults }
  } catch {
    return { ...defaults }
  }
}

/** Only the values a profile changes from its built-in defaults: what the admin saves for every player. */
export function readCasinoRenderProfileChanges(profile: CasinoRenderProfile): Partial<DevRenderSettings> {
  const base = CASINO_BASE[profile] as unknown as Record<string, unknown>
  const settings = readCasinoRenderProfile(profile) as unknown as Record<string, unknown>
  const changes: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(settings)) if (value !== base[key]) changes[key] = value
  return changes as Partial<DevRenderSettings>
}

/** The render profile in use, so a temporary view can restore it. */
export function getArenaRenderProfile() {
  return activeProfile
}

let pendingSave: number | undefined
export function saveDevRenderSettings() {
  window.clearTimeout(pendingSave)
  pendingSave = undefined
  try {
    localStorage.setItem(activeKey, JSON.stringify(current))
    return true
  } catch {
    return false
  }
}

export function updateDevRenderSettings(patch: Partial<DevRenderSettings>) {
  if (patch.renderPipeline) {
    try { localStorage.setItem(PIPELINE_KEY, patch.renderPipeline) } catch {}
  }
  current = { ...current, ...patch }
  if (GLOBAL_HUD_KEYS.some((k) => k in patch)) {
    saveGlobalHud(current)
  }
  window.clearTimeout(pendingSave)
  pendingSave = window.setTimeout(saveDevRenderSettings, 150)
  emit()
}

export function resetDevRenderSettings() {
  try {
    localStorage.removeItem(PIPELINE_KEY)
    localStorage.removeItem(HUD_STORAGE_KEY)
  } catch {}
  current = { ...activeDefaults, renderPipeline: 'iki-react' }
  window.clearTimeout(pendingSave)
  pendingSave = undefined
  // Persist the reset so it also takes precedence over migrated versions.
  saveDevRenderSettings()
  emit()
}

export function applyCameraToAllBosses(camera: Pick<DevRenderSettings, 'cameraYaw' | 'cameraPitch' | 'cameraZoom'>) {
  const bossProfiles: ArenaRenderProfile[] = ['myrskymeri', 'varjolukki', ...EXTRA_BOSS_PROFILES]
  try {
    for (const id of bossProfiles) {
      const entry = PROFILES[id]
      const raw = localStorage.getItem(entry.key)
      const parsed = raw ? JSON.parse(raw) : {}
      localStorage.setItem(entry.key, JSON.stringify({ ...parsed, ...camera }))
    }
  } catch {}
  updateDevRenderSettings(camera)
}

export function applyTableBossBarToAllBosses(
  bar: Pick<DevRenderSettings, 'tableBossBarVisible' | 'tableBossBarX' | 'tableBossBarY' | 'tableBossBarZ' | 'tableBossBarPitch' | 'tableBossBarYaw' | 'tableBossBarScale'>,
) {
  const bossProfiles: ArenaRenderProfile[] = ['myrskymeri', 'varjolukki', ...EXTRA_BOSS_PROFILES]
  try {
    for (const id of bossProfiles) {
      const entry = PROFILES[id]
      const raw = localStorage.getItem(entry.key)
      const parsed = raw ? JSON.parse(raw) : {}
      localStorage.setItem(entry.key, JSON.stringify({ ...parsed, ...bar }))
    }
  } catch {}
  updateDevRenderSettings(bar)
}

export function subscribeDevRenderSettings(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { if (pendingSave !== undefined) saveDevRenderSettings() })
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

let obsHideTableBossHp = false
const obsHideListeners = new Set<() => void>()

export function setObsHideTableBossHp(hidden: boolean) {
  const next = Boolean(hidden)
  if (next === obsHideTableBossHp) return
  obsHideTableBossHp = next
  for (const fn of obsHideListeners) fn()
}

export function isObsOverlayMode(): boolean {
  if (typeof location === 'undefined') return false
  const p = new URLSearchParams(location.search)
  return p.get('obs') === '1' && p.get('arena') !== '1'
}

export function getObsHideTableBossHp(): boolean {
  return obsHideTableBossHp && isObsOverlayMode()
}

export function useObsHideTableBossHp(): boolean {
  return useSyncExternalStore(
    (fn) => { obsHideListeners.add(fn); return () => { obsHideListeners.delete(fn) } },
    getObsHideTableBossHp,
    () => false,
  )
}
