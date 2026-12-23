import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { BossOutcomeStat } from '../cards/card'
import { bossRewardsFor, officialRaidBosses } from '../cards/raidBosses.mjs'
import { isBrowserLocalTable, setWorkshopAdminAccess, tableUrl, workshopFetch } from '../cards/practice'
import { getCasinoHallSettings } from '../player/casino/casinoHallSettings'
import {
  applyCameraToAllBosses,
  applyTableBossBarToAllBosses,
  CRT_TUNING,
  CRT_TUNING_KEYS,
  getArenaRenderProfile,
  graphicsObsQuery,
  readActiveRaidRenderProfileChange,
  readCasinoRenderProfileChanges,
  resetDevRenderSettings,
  saveDevRenderSettings,
  updateDevRenderSettings,
  useDevRenderSettings,
  type CasinoRenderProfile,
  type HudAnchor,
  type PaletteMode,
  type RenderPipelineMode,
  type SplatShapeMode,
  type RasterStyle,
} from './devRenderSettings'

const CASINO_ROOM_PROFILES = new Set<string>(['casino', 'casino-classic', 'auction', 'vault', 'shop'])

const HUD_ANCHOR_OPTIONS: { id: HudAnchor; label: string }[] = [
  { id: 'bottom-center', label: 'Alhaalla keskellä' },
  { id: 'top-center', label: 'Ylhäällä keskellä' },
  { id: 'bottom-left', label: 'Alhaalla vasemmalla' },
  { id: 'bottom-right', label: 'Alhaalla oikealla' },
  { id: 'top-left', label: 'Ylhäällä vasemmalla' },
  { id: 'top-right', label: 'Ylhäällä oikealla' },
]

const PIPELINE_OPTIONS: { id: RenderPipelineMode; label: string; hint: string }[] = [
  { id: 'iki-react', label: 'Yhtenäinen React-putki (Alkuperäinen malli)', hint: 'Alkuperäinen korkealaatuinen Iki-Turso-malli Pirstaleen ArenaArtLayer-putkessa (kaikki pikselisäädöt toimivat)' },
  { id: 'iki-archive-html', label: 'Arkisto: Vanha Myrskymeri (HTML-iframe)', hint: 'Alkuperäinen erillinen HTML-meriskene (arkistoitu sellaisenaan)' },
  { id: 'iki-v2', label: 'Kokeellinen: Iki-Turso V2 (Proseduraalinen)', hint: 'Kevyt proseduraalinen splat-versio (arkistoitu vertailuun)' },
]

const PALETTE_OPTIONS: { id: PaletteMode; label: string }[] = [
  { id: 'darkfantasy24', label: 'Dark Fantasy 24' },
  { id: 'sweetie16', label: 'Sweetie 16' },
  { id: 'pico8', label: 'PICO-8 (16)' },
  { id: 'endesga32', label: 'Endesga 32' },
  { id: 'bloodmoon16', label: 'Gothic Bloodmoon 16' },
  { id: 'cyberneon16', label: 'Cyber Neon 16' },
  { id: 'frostbite16', label: 'Frostbite Ice 16' },
  { id: 'gameboy4', label: 'Game Boy (4)' },
  { id: 'retro32', label: 'Retro 32-lvl' },
  { id: 'rich128', label: 'Rich 128-lvl' },
]

const SHAPE_OPTIONS: { id: SplatShapeMode; label: string }[] = [
  { id: 'auto', label: 'Auto (Pyöreä + Neliö)' },
  { id: 'square', label: 'Kaikki Neliö' },
  { id: 'round', label: 'Kaikki Pyöreä' },
]

function formatPx(px: number) {
  return Number.isInteger(px) ? `${px}px` : `${px.toFixed(2).replace(/0$/, '')}px`
}

export function DevSection({
  title,
  open,
  onToggle,
  children,
}: {
  title: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <section className={`dev-accordion${open ? ' open' : ''}`}>
      <button type="button" className="dev-accordion-btn" onClick={onToggle} aria-expanded={open}>
        <span>{title}</span>
        <span className="dev-accordion-icon">{open ? '−' : '+'}</span>
      </button>
      {open && <div className="dev-accordion-body">{children}</div>}
    </section>
  )
}

const RASTER_STYLES: [RasterStyle, string][] = [
  ['none', 'Ei mitään'], ['lcd', 'LCD-ruudukko'], ['scanline', 'Juovat (joka toinen rivi)'], ['halftone', 'Rasteripisteet (halftone)'],
  ['posterize', 'Posterointi (vähemmän sävyjä)'], ['rgb', 'RGB-raidat'],
  ['iki', 'Iki-Turson oma ilme'],
]

function RasterStylePicker({ label, style, strength, size, onStyle, onStrength, onSize }: {
  label: string; style: RasterStyle; strength: number; size: number
  onStyle: (style: RasterStyle) => void; onStrength: (value: number) => void; onSize: (value: number) => void
}) {
  return <>
    <label className="dev-slider-row">
      <span>{label}</span>
      <select value={style} onChange={(e) => onStyle(e.target.value as RasterStyle)}>
        {RASTER_STYLES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    <label className="dev-slider-row">
      <span>Voimakkuus <b>{Math.round(strength * 100)}%</b></span>
      <input type="range" min={0} max={1} step={0.01} value={strength} disabled={style === 'none'}
        aria-label={`${label}: voimakkuus`} onChange={(e) => onStrength(Number(e.target.value))} />
    </label>
    {style !== 'none' && style !== 'iki' && style !== 'posterize' && <label className="dev-slider-row">
      <span>Rasterin koko <b>{size} px</b></span>
      <input type="range" min={2} max={16} step={1} value={size} onChange={(e) => onSize(Number(e.target.value))} />
    </label>}
  </>
}

export function DevRenderPanel({ embedded = false, referenceWater = false, sea = false, kitt = false, arena = false, casino, initialOpen = false }: {
  initialOpen?: boolean
  embedded?: boolean; storm?: boolean; referenceWater?: boolean; sea?: boolean; kitt?: boolean; arena?: boolean
  /** Casino hall preview: hall choice and dealer, with the table settings driving the hall. */
  casino?: ReactNode
}) {
  const [open, setOpen] = useState(embedded || initialOpen)
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({})
  const [previewTick, setPreviewTick] = useState(1)
  const s = useDevRenderSettings()
  const [saveBusy, setSaveBusy] = useState(false)
  const [saved, setSaved] = useState<{ settings: typeof s; message: string; needsAccess?: boolean }>()

  async function saveForAllPlayers() {
    const localOk = saveDevRenderSettings()
    if (isBrowserLocalTable()) {
      setSaved({ settings: s, message: localOk ? 'Tallennettu paikallisesti (demotila).' : 'Selain ei voinut tallentaa asetuksia.' })
      return
    }
    setSaveBusy(true)
    try {
      const profile = getArenaRenderProfile()
      const isRoom = Boolean(profile && CASINO_ROOM_PROFILES.has(profile))
      const payload = isRoom
        ? {
            casino: {
              ...getCasinoHallSettings(),
              render: { [profile as CasinoRenderProfile]: readCasinoRenderProfileChanges(profile as CasinoRenderProfile) },
            },
          }
        : {
            overlay: {
              render: readActiveRaidRenderProfileChange(),
            },
          }
      const res = await workshopFetch('?admin_rules=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        setSaved({ settings: s, message: 'Tallennettu kaikille pelaajille!' })
      } else if (res.status === 401 || res.status === 403) {
        setSaved({ settings: s, message: 'Syötä ylläpitoavain tallentaaksesi kaikille pelaajille.', needsAccess: true })
      } else {
        setSaved({ settings: s, message: `Palvelintallennus epäonnistui (HTTP ${res.status}).` })
      }
    } catch {
      setSaved({ settings: s, message: 'Yhteysvirhe palvelimeen — tarkista yhteys ja yritä uudelleen.' })
    } finally {
      setSaveBusy(false)
    }
  }

  const toggleSection = (key: string) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  const [bossStats, setBossStats] = useState<Record<string, BossOutcomeStat> | null>(null)
  const [bossRulesSnap, setBossRulesSnap] = useState<unknown>(undefined)
  const [statsLoading, setStatsLoading] = useState(false)
  const loadBossStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      const res = await workshopFetch('?snapshot=1')
      if (!res.ok) return
      const json = await res.json() as { bossStats?: Record<string, BossOutcomeStat>; rules?: { bosses?: unknown } }
      setBossStats(json.bossStats ?? {})
      setBossRulesSnap(json.rules?.bosses)
    } catch { /* ignore */ } finally {
      setStatsLoading(false)
    }
  }, [])
  useEffect(() => {
    if (openSections.bossStats && bossStats === null) void loadBossStats()
  }, [openSections.bossStats, bossStats, loadBossStats])

  return (
    <aside className={`dev-render-panel${embedded ? ' embedded' : ''}`} aria-label="Dev-grafiikkasäädöt">
      {!embedded && (
        <button
          type="button"
          className="dev-render-toggle"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <span>Dev-säädöt · {s.adaptivePixels ? 'Auto ' : ''}{formatPx(s.pixelSize)}</span>
          <span>{open ? '−' : '+'}</span>
        </button>
      )}

      {(open || embedded) && (
        <div className="dev-render-body">
          {casino}
          {!casino && sea && (
            <DevSection
              title="Renderöintiputki (Iki-Turso)"
              open={Boolean(openSections.pipeline)}
              onToggle={() => toggleSection('pipeline')}
            >
              <label className="dev-select-row">
                <span>Aktiivinen putki</span>
                <select
                  value={s.renderPipeline}
                  onChange={(e) => updateDevRenderSettings({ renderPipeline: e.target.value as RenderPipelineMode })}
                >
                  {PIPELINE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="dev-hint" style={{ fontSize: 11, opacity: 0.78, marginTop: 4 }}>
                {PIPELINE_OPTIONS.find((o) => o.id === s.renderPipeline)?.hint}
              </div>
              <div className="dev-hint" style={{ fontSize: 11, opacity: 0.65, marginTop: 4 }}>
                Rasterityylin vaihto ei enää vaihda skeneä. Muut bossiraidit käyttävät aina yhtenäistä React/ArenaArtLayer-putkea.
              </div>
            </DevSection>
          )}
          <DevSection
            title={casino ? 'Pelikoneet (Pikselirasteri & Splatit)' : 'Bossi (Pikselirasteri & Splatit)'}
            open={Boolean(openSections.raster)}
            onToggle={() => toggleSection('raster')}
          >
            <RasterStylePicker label="Pelipöydän ja salin rasterityyli" style={s.tableRasterStyle} strength={s.tableRasterStrength}
              onStyle={(style) => updateDevRenderSettings({ tableRasterStyle: style })}
              size={s.tableRasterSize} onSize={(value) => updateDevRenderSettings({ tableRasterSize: value })}
              onStrength={(value) => updateDevRenderSettings({ tableRasterStrength: value })} />
            <RasterStylePicker label="Hahmojen rasterityyli" style={s.actorRasterStyle} strength={s.actorRasterStrength}
              onStyle={(style) => updateDevRenderSettings({ actorRasterStyle: style })}
              size={s.actorRasterSize} onSize={(value) => updateDevRenderSettings({ actorRasterSize: value })}
              onStrength={(value) => updateDevRenderSettings({ actorRasterStrength: value })} />
            <label className="dev-check">
              <input
                type="checkbox"
                checked={s.adaptivePixels}
                onChange={(e) => updateDevRenderSettings({ adaptivePixels: e.target.checked })}
              />
              Mukautuva pikselikoko
            </label>

            <label className="dev-slider-row">
              <span>
                Pixel Size <b>{s.adaptivePixels ? 'Auto ' : ''}{formatPx(s.pixelSize)}</b>
              </span>
              <input
                type="range"
                min={1}
                max={6}
                step={0.25}
                value={s.pixelSize}
                onChange={(e) => updateDevRenderSettings({ pixelSize: Number(e.target.value) })}
              />
            </label>

            <div className="dev-seg">
              {[1, 2, 3, 4].map((px) => (
                <button
                  key={px}
                  type="button"
                  className={Math.abs(s.pixelSize - px) < 0.01 ? 'active' : ''}
                  onClick={() => updateDevRenderSettings({ pixelSize: px })}
                >
                  {px}px
                </button>
              ))}
            </div>

            <div className="dev-toggles">
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.supersample2x}
                  onChange={(e) => updateDevRenderSettings({ supersample2x: e.target.checked })}
                />
                2×2 Supersample
              </label>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.hardPixel}
                  onChange={(e) => updateDevRenderSettings({ hardPixel: e.target.checked })}
                />
                Hard Pixel
              </label>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.paletteEnabled}
                  onChange={(e) => updateDevRenderSettings({ paletteEnabled: e.target.checked })}
                />
                Paletti
              </label>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.outline}
                  onChange={(e) => updateDevRenderSettings({ outline: e.target.checked })}
                />
                Outline
              </label>
            </div>

            <label className="dev-select-row">
              <span>Splat-muoto</span>
              <select
                value={s.splatShape}
                onChange={(e) => updateDevRenderSettings({ splatShape: e.target.value as SplatShapeMode })}
              >
                {SHAPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {s.paletteEnabled && (
              <label className="dev-select-row">
                <span>Paletti</span>
                <select
                  value={s.palette}
                  onChange={(e) => updateDevRenderSettings({ palette: e.target.value as PaletteMode })}
                >
                  {PALETTE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {!referenceWater && (
              <label className="dev-slider-row">
                <span>
                  Dither <b>{Math.round(s.dither * 100)}%</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.dither}
                  onChange={(e) => updateDevRenderSettings({ dither: Number(e.target.value) })}
                />
              </label>
            )}

            {s.outline && (
              <>
                <label className="dev-slider-row">
                  <span>
                    Ulkoreuna (Outline) <b>{Math.round(s.outlineStrength * 100)}%</b>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={s.outlineStrength}
                    onChange={(e) => updateDevRenderSettings({ outlineStrength: Number(e.target.value) })}
                  />
                </label>

                <label className="dev-slider-row">
                  <span>
                    Sisäviivat (Crease) <b>{Math.round(s.creaseStrength * 100)}%</b>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={0.85}
                    step={0.02}
                    value={s.creaseStrength}
                    onChange={(e) => updateDevRenderSettings({ creaseStrength: Number(e.target.value) })}
                  />
                </label>
              </>
            )}
          </DevSection>

          {!casino && (
            <DevSection
              title="Pelaajahahmot (Pikselirasteri & Splatit)"
              open={Boolean(openSections.players)}
              onToggle={() => toggleSection('players')}
            >
              <RasterStylePicker label="Pelaajahahmojen rasterityyli" style={s.playerRasterStyle} strength={s.playerRasterStrength}
                onStyle={(style) => updateDevRenderSettings({ playerRasterStyle: style })}
                size={s.playerRasterSize} onSize={(value) => updateDevRenderSettings({ playerRasterSize: value })}
                onStrength={(value) => updateDevRenderSettings({ playerRasterStrength: value })} />

              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.playerAdaptivePixels}
                  onChange={(e) => updateDevRenderSettings({ playerAdaptivePixels: e.target.checked })}
                />
                Mukautuva pikselikoko
              </label>

              <label className="dev-slider-row">
                <span>
                  Pixel Size <b>{s.playerAdaptivePixels ? 'Auto ' : ''}{formatPx(s.playerPixelSize)}</b>
                </span>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.25}
                  value={s.playerPixelSize}
                  onChange={(e) => updateDevRenderSettings({ playerPixelSize: Number(e.target.value) })}
                />
              </label>

              <div className="dev-seg">
                {[1, 2, 3, 4].map((px) => (
                  <button
                    key={px}
                    type="button"
                    className={Math.abs(s.playerPixelSize - px) < 0.01 ? 'active' : ''}
                    onClick={() => updateDevRenderSettings({ playerPixelSize: px })}
                  >
                    {px}px
                  </button>
                ))}
              </div>

              <div className="dev-toggles">
                <label className="dev-check">
                  <input
                    type="checkbox"
                    checked={s.playerSupersample2x}
                    onChange={(e) => updateDevRenderSettings({ playerSupersample2x: e.target.checked })}
                  />
                  2×2 Supersample
                </label>
                <label className="dev-check">
                  <input
                    type="checkbox"
                    checked={s.playerHardPixel}
                    onChange={(e) => updateDevRenderSettings({ playerHardPixel: e.target.checked })}
                  />
                  Hard Pixel
                </label>
                <label className="dev-check">
                  <input
                    type="checkbox"
                    checked={s.playerPaletteEnabled}
                    onChange={(e) => updateDevRenderSettings({ playerPaletteEnabled: e.target.checked })}
                  />
                  Paletti
                </label>
                <label className="dev-check">
                  <input
                    type="checkbox"
                    checked={s.playerOutline}
                    onChange={(e) => updateDevRenderSettings({ playerOutline: e.target.checked })}
                  />
                  Ulkoreunat
                </label>
              </div>

              <label className="dev-select-row">
                <span>Splat-muoto</span>
                <select
                  value={s.playerSplatShape}
                  onChange={(e) => updateDevRenderSettings({ playerSplatShape: e.target.value as SplatShapeMode })}
                >
                  {SHAPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              {s.playerPaletteEnabled && (
                <label className="dev-select-row">
                  <span>Paletti</span>
                  <select
                    value={s.playerPalette}
                    onChange={(e) => updateDevRenderSettings({ playerPalette: e.target.value as PaletteMode })}
                  >
                    {PALETTE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="dev-slider-row">
                <span>
                  Dither <b>{Math.round(s.playerDither * 100)}%</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.playerDither}
                  onChange={(e) => updateDevRenderSettings({ playerDither: Number(e.target.value) })}
                />
              </label>

              {s.playerOutline && (
                <>
                  <label className="dev-slider-row">
                    <span>
                      Ulkoreuna (Outline) <b>{Math.round(s.playerOutlineStrength * 100)}%</b>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={s.playerOutlineStrength}
                      onChange={(e) => updateDevRenderSettings({ playerOutlineStrength: Number(e.target.value) })}
                    />
                  </label>
                  <label className="dev-slider-row">
                    <span>
                      Sisäviivat (Crease) <b>{Math.round(s.playerCreaseStrength * 100)}%</b>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.02}
                      value={s.playerCreaseStrength}
                      onChange={(e) => updateDevRenderSettings({ playerCreaseStrength: Number(e.target.value) })}
                    />
                  </label>
                </>
              )}
            </DevSection>
          )}

          {casino && (
            <DevSection title="Diileri & huutokauppakeisari (Pikselöinti, syvyys & valo)" open={Boolean(openSections.dealer)} onToggle={() => toggleSection('dealer')}>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.dealerPixelate}
                  onChange={(e) => updateDevRenderSettings({ dealerPixelate: e.target.checked })}
                />
                Diilerin pikselöinti
              </label>
              <label className="dev-slider-row">
                <span>Diilerin pikselikoko <b>{formatPx(s.dealerPixelSize)}</b></span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.25}
                  value={s.dealerPixelSize}
                  disabled={!s.dealerPixelate}
                  onChange={(e) => updateDevRenderSettings({ dealerPixelSize: Number(e.target.value) })}
                />
              </label>
              <label className="dev-slider-row">
                <span>Diilerin dither <b>{Math.round(s.dealerDither * 100)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.dealerDither}
                  onChange={(e) => updateDevRenderSettings({ dealerDither: Number(e.target.value) })}
                />
              </label>
              <label className="dev-slider-row">
                <span>Diilerin syvyys <b>{Math.round(s.dealerDepth * 100)}%</b></span>
                <input type="range" min={0} max={0.6} step={0.01} value={s.dealerDepth}
                  onChange={(e) => updateDevRenderSettings({ dealerDepth: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Diilerin reunojen pehmennys <b>{Math.round(s.dealerSoftening * 100)}%</b></span>
                <input type="range" min={0} max={1} step={0.05} value={s.dealerSoftening}
                  onChange={(e) => updateDevRenderSettings({ dealerSoftening: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Diilerin valon suunta <b>{Math.round(s.dealerLightAzimuth)}°</b></span>
                <input type="range" min={-180} max={180} step={1} value={s.dealerLightAzimuth}
                  onChange={(e) => updateDevRenderSettings({ dealerLightAzimuth: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Diilerin valon korkeus <b>{Math.round(s.dealerLightElevation)}°</b></span>
                <input type="range" min={0} max={90} step={1} value={s.dealerLightElevation}
                  onChange={(e) => updateDevRenderSettings({ dealerLightElevation: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Diilerin valon voimakkuus <b>{Math.round(s.dealerLightIntensity * 100)}%</b></span>
                <input type="range" min={0} max={2} step={0.05} value={s.dealerLightIntensity}
                  onChange={(e) => updateDevRenderSettings({ dealerLightIntensity: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Diilerin täyttövalo <b>{Math.round(s.dealerAmbient * 100)}%</b></span>
                <input type="range" min={0} max={1.5} step={0.05} value={s.dealerAmbient}
                  onChange={(e) => updateDevRenderSettings({ dealerAmbient: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Diilerin hengitys <b>{Math.round(s.dealerBreathing * 100)}%</b></span>
                <input type="range" min={0} max={2} step={0.05} value={s.dealerBreathing}
                  onChange={(e) => updateDevRenderSettings({ dealerBreathing: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Keisarin harmaan taustan poisto <b>{Math.round(s.emperorKey * 100)}%</b></span>
                <input type="range" min={0} max={0.2} step={0.005} value={s.emperorKey}
                  onChange={(e) => updateDevRenderSettings({ emperorKey: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Keisari kääntyy kameraan <b>{Math.round(s.emperorFacing * 100)}%</b></span>
                <input type="range" min={0} max={1} step={0.05} value={s.emperorFacing}
                  onChange={(e) => updateDevRenderSettings({ emperorFacing: Number(e.target.value) })} />
              </label>
            </DevSection>
          )}

          {casino && (
            <DevSection title="Ruletin numerot, Onnenpotti ja voittotaulu" open={Boolean(openSections.feltLabels)} onToggle={() => toggleSection('feltLabels')}>
              <label className="dev-slider-row">
                <span>Tekstien ja rullien pikselikoko <b>{s.feltLabelPixelSize <= 1 ? 'terävä' : formatPx(s.feltLabelPixelSize)}</b></span>
                <input type="range" min={1} max={8} step={0.5} value={s.feltLabelPixelSize}
                  onChange={(e) => updateDevRenderSettings({ feltLabelPixelSize: Number(e.target.value) })} />
              </label>
            </DevSection>
          )}

          {casino && (
            <DevSection title="Kasinon äänet & musiikki" open={Boolean(openSections.casinoAudio)} onToggle={() => toggleSection('casinoAudio')}>
              <label className="dev-slider-row">
                <span>Taustamusiikki <b>{Math.round(s.casinoMusicVolume * 100)}%</b></span>
                <input type="range" min={0} max={1} step={0.05} value={s.casinoMusicVolume}
                  onChange={(e) => updateDevRenderSettings({ casinoMusicVolume: Number(e.target.value) })} />
              </label>
              <label className="dev-slider-row">
                <span>Ääniefektit <b>{Math.round(s.casinoSfxVolume * 100)}%</b></span>
                <input type="range" min={0} max={1} step={0.05} value={s.casinoSfxVolume}
                  onChange={(e) => updateDevRenderSettings({ casinoSfxVolume: Number(e.target.value) })} />
              </label>
            </DevSection>
          )}

          <DevSection
            title={casino ? 'Pelisali (Pikselöinti, Paletti & Reunat)' : 'Pelipöytä (Pikselöinti, Paletti & Reunat)'}
            open={Boolean(openSections.table)}
            onToggle={() => toggleSection('table')}
          >
            <div className="dev-toggles">
              {!referenceWater && (
                <label className="dev-check">
                  <input
                    type="checkbox"
                    checked={s.tablePixelate}
                    onChange={(e) => updateDevRenderSettings({ tablePixelate: e.target.checked })}
                  />
                  Pöydän pikselöinti
                </label>
              )}
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.tableDither}
                  onChange={(e) => updateDevRenderSettings({ tableDither: e.target.checked })}
                />
                {referenceWater ? 'Koko näkymän dither' : 'Pöydän dither'}
              </label>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.tableSupersample2x}
                  onChange={(e) => updateDevRenderSettings({ tableSupersample2x: e.target.checked })}
                />
                2×2 Supersample
              </label>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.tableHardPixel}
                  onChange={(e) => updateDevRenderSettings({ tableHardPixel: e.target.checked })}
                />
                Hard Pixel
              </label>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.tablePaletteEnabled}
                  onChange={(e) => updateDevRenderSettings({ tablePaletteEnabled: e.target.checked })}
                />
                Paletti
              </label>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.tableOutline}
                  onChange={(e) => updateDevRenderSettings({ tableOutline: e.target.checked })}
                />
                Ulkoreunat
              </label>
            </div>

            {s.tablePaletteEnabled && (
              <label className="dev-select-row">
                <span>Pöydän paletti</span>
                <select
                  value={s.tablePalette}
                  onChange={(e) => updateDevRenderSettings({ tablePalette: e.target.value as PaletteMode })}
                >
                  {PALETTE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {!referenceWater && (
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.tableAdaptivePixels}
                  disabled={!s.tablePixelate}
                  onChange={(event) => updateDevRenderSettings({ tableAdaptivePixels: event.target.checked })}
                />
                Pöydän mukautuva pikselikoko
              </label>
            )}

            {!referenceWater && (
              <label className="dev-slider-row">
                <span>
                  Pöydän pikselikoko <b>{s.tableAdaptivePixels && s.tablePixelate ? 'Auto ' : ''}{formatPx(s.tablePixelSize)}</b>
                </span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.25}
                  value={s.tablePixelSize}
                  onChange={(e) => updateDevRenderSettings({ tablePixelSize: Number(e.target.value) })}
                />
              </label>
            )}

            <label className="dev-slider-row">
              <span>
                {referenceWater ? 'Koko näkymän dither' : 'Pöydän dither'} <b>{Math.round(s.tableDitherStrength * 100)}%</b>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={s.tableDitherStrength}
                onChange={(e) => updateDevRenderSettings({ tableDitherStrength: Number(e.target.value) })}
              />
            </label>
            {s.tableOutline && (
              <label className="dev-slider-row">
                <span>Pöydän ulkoreunat <b>{Math.round(s.tableOutlineStrength * 100)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={s.tableOutlineStrength}
                  onChange={(e) => updateDevRenderSettings({ tableOutlineStrength: Number(e.target.value) })}
                />
              </label>
            )}
            <label className="dev-slider-row">
              <span>Pöydän sisäviivat <b>{Math.round(s.tableCreaseStrength * 100)}%</b></span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={s.tableCreaseStrength}
                onChange={(e) => updateDevRenderSettings({ tableCreaseStrength: Number(e.target.value) })}
              />
            </label>
          </DevSection>

          <DevSection
            title="Pelikortit"
            open={Boolean(openSections.cards)}
            onToggle={() => toggleSection('cards')}
          >
            <section className="dev-card-controls">
              <label className="dev-slider-row">
                <span>Korttien pikselikoko <b>{formatPx(s.cardPixelSize)}</b></span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.25}
                  value={s.cardPixelSize}
                  onChange={(e) => updateDevRenderSettings({ cardPixelSize: Number(e.target.value) })}
                />
              </label>
              <label className="dev-slider-row">
                <span>Korttien dither <b>{Math.round(s.cardDither * 100)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.cardDither}
                  onChange={(e) => updateDevRenderSettings({ cardDither: Number(e.target.value) })}
                />
              </label>
            </section>
          </DevSection>

          {!referenceWater && (
            <DevSection
              title="CRT & VHS"
              open={Boolean(openSections.video)}
              onToggle={() => toggleSection('video')}
            >
              <div className="dev-toggles">
                <label className="dev-check">
                  <input
                    type="checkbox"
                    checked={s.crtEnabled}
                    onChange={(e) => updateDevRenderSettings({ crtEnabled: e.target.checked })}
                  />
                  CRT-efekti
                </label>
                <label className="dev-check">
                  <input
                    type="checkbox"
                    checked={s.vhsEnabled}
                    onChange={(e) => updateDevRenderSettings({ vhsEnabled: e.target.checked })}
                  />
                  VHS-efekti
                </label>
              </div>
              <label className="dev-slider-row">
                <span>CRT-voimakkuus <b>{Math.round(s.crtStrength * 100)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.crtStrength}
                  onChange={(e) => updateDevRenderSettings({ crtStrength: Number(e.target.value) })}
                />
              </label>
              {s.crtEnabled && (
                <>
                  {CRT_TUNING_KEYS.map((key) => {
                    const { label, min, max, step, unit } = CRT_TUNING[key]
                    const value = unit === '%' ? Math.round(s[key] * 100) : s[key]
                    return (
                      <label key={key} className="dev-slider-row">
                        <span>{label} <b>{value}{unit}</b></span>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          step={step}
                          value={s[key]}
                          onChange={(e) => updateDevRenderSettings({ [key]: Number(e.target.value) })}
                        />
                      </label>
                    )
                  })}
                </>
              )}
              <label className="dev-slider-row">
                <span>VHS-voimakkuus <b>{Math.round(s.vhsStrength * 100)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.vhsStrength}
                  onChange={(e) => updateDevRenderSettings({ vhsStrength: Number(e.target.value) })}
                />
              </label>
              {(s.crtEnabled || s.vhsEnabled) && (
                <a
                  href={`${import.meta.env.BASE_URL}overlay/?${graphicsObsQuery(s)}`}
                  target="_blank"
                  rel="noopener"
                >
                  OBS-linkki grafiikka-asetuksilla
                </a>
              )}
            </DevSection>
          )}

          <DevSection
            title="Kamera & Kuvakulma"
            open={Boolean(openSections.camera)}
            onToggle={() => toggleSection('camera')}
          >
            <div className="dev-toggles">
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.cinematicCamera}
                  onChange={(e) => updateDevRenderSettings({ cinematicCamera: e.target.checked })}
                />
                Cinematic Camera
              </label>
            </div>

            <label className="dev-slider-row">
              <span>
                Kamerakulma (Yaw) <b>{Math.round(s.cameraYaw)}°</b>
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                step={2}
                value={s.cameraYaw}
                onChange={(e) => updateDevRenderSettings({ cameraYaw: Number(e.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Kamerakorkeus (Pitch) <b>{Math.round(s.cameraPitch)}°</b>
              </span>
              <input
                type="range"
                min={18}
                max={68}
                step={1}
                value={s.cameraPitch}
                onChange={(e) => updateDevRenderSettings({ cameraPitch: Number(e.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Zoom <b>{s.cameraZoom.toFixed(2)}×</b>
              </span>
              <input
                type="range"
                min={0.7}
                max={1.45}
                step={0.05}
                value={s.cameraZoom}
                onChange={(e) => updateDevRenderSettings({ cameraZoom: Number(e.target.value) })}
              />
            </label>
            {!casino && (
              <button
                type="button"
                className="dev-save-btn"
                onClick={() => {
                  applyCameraToAllBosses({ cameraYaw: s.cameraYaw, cameraPitch: s.cameraPitch, cameraZoom: s.cameraZoom })
                  setSaved({ settings: s, message: 'Sama kamerakoko ja -kulma asetettu kaikille bossiareenoille!' })
                }}
              >
                ⚖️ Sama kamerakoko kaikille bosseille
              </button>
            )}
            {casino && <label className="dev-slider-row">
              <span>Hiiriseuranta <b>{s.cameraMouseFollow <= 0 ? 'pois' : Math.round(s.cameraMouseFollow * 100) + '%'}</b></span>
              <input type="range" min={0} max={1} step={0.05} value={s.cameraMouseFollow}
                onChange={(e) => updateDevRenderSettings({ cameraMouseFollow: Number(e.target.value) })} />
            </label>}
          </DevSection>

          <DevSection
            title="Valaistus & Värit"
            open={Boolean(openSections.lighting)}
            onToggle={() => toggleSection('lighting')}
          >
            <label className="dev-slider-row">
              <span>
                Valoisuus <b>{Math.round(s.brightness * 100)}%</b>
              </span>
              <input
                type="range"
                min={0.55}
                max={1.75}
                step={0.02}
                value={s.brightness}
                onChange={(e) => updateDevRenderSettings({ brightness: Number(e.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Värikylläisyys <b>{Math.round(s.saturation * 100)}%</b>
              </span>
              <input
                type="range"
                min={0.75}
                max={1.55}
                step={0.02}
                value={s.saturation}
                onChange={(e) => updateDevRenderSettings({ saturation: Number(e.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Valon suunta <b>{Math.round(s.lightAzimuth)}°</b>
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                step={2}
                value={s.lightAzimuth}
                onChange={(e) => updateDevRenderSettings({ lightAzimuth: Number(e.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Valon korkeus <b>{Math.round(s.lightElevation)}°</b>
              </span>
              <input
                type="range"
                min={10}
                max={85}
                step={1}
                value={s.lightElevation}
                onChange={(e) => updateDevRenderSettings({ lightElevation: Number(e.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Päävalo (Key) <b>{Math.round(s.keyIntensity * 100)}%</b>
              </span>
              <input
                type="range"
                min={0.15}
                max={1.85}
                step={0.02}
                value={s.keyIntensity}
                onChange={(e) => updateDevRenderSettings({ keyIntensity: Number(e.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Ympäristövalo (Ambient) <b>{Math.round(s.ambientFill * 100)}%</b>
              </span>
              <input
                type="range"
                min={0.15}
                max={1.15}
                step={0.02}
                value={s.ambientFill}
                onChange={(e) => updateDevRenderSettings({ ambientFill: Number(e.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Reunavalo (Rim) <b>{Math.round(s.rimIntensity * 100)}%</b>
              </span>
              <input
                type="range"
                min={0}
                max={sea ? 2 : 1.6}
                step={0.02}
                value={s.rimIntensity}
                onChange={(e) => updateDevRenderSettings({ rimIntensity: Number(e.target.value) })}
              />
            </label>

            {sea && ([['beacon', 'Majakka'], ['buoyLights', 'Poijuvalot']] as const).map(([key, label]) => (
              <label key={key} className="dev-slider-row">
                <span>{label} <b>{Math.round(s[key] * 100)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.01}
                  value={s[key]}
                  onChange={(event) => updateDevRenderSettings({ [key]: Number(event.target.value) })}
                />
              </label>
            ))}

            {(kitt || (arena && !sea)) && (
              <label className="dev-slider-row">
                <span>{kitt ? 'Katuvalot' : 'Sivuvalot'} <b>{Math.round(s.streetLights * 100)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.01}
                  value={s.streetLights}
                  onChange={(event) => updateDevRenderSettings({ streetLights: Number(event.target.value) })}
                />
              </label>
            )}
          </DevSection>

          <DevSection
            title="Taistelutekstit & Esikatselu"
            open={Boolean(openSections.text)}
            onToggle={() => toggleSection('text')}
          >
            <label className="dev-slider-row">
              <span>Hahmojen nimien koko <b>{Math.round(s.actorNameScale * 100)}%</b></span>
              <input
                type="range"
                min={0.65}
                max={1.65}
                step={0.05}
                value={s.actorNameScale}
                onChange={(event) => updateDevRenderSettings({ actorNameScale: Number(event.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>Nimilapun taustan tummuus <b>{Math.round(s.actorNameBackdrop * 100)}%</b></span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={s.actorNameBackdrop}
                onChange={(event) => updateDevRenderSettings({ actorNameBackdrop: Number(event.target.value) })}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Tekstien koko <b>{Math.round(s.popupScale * 100)}%</b>
              </span>
              <input
                type="range"
                min={0.75}
                max={2.1}
                step={0.05}
                value={s.popupScale}
                onChange={(e) => {
                  updateDevRenderSettings({ popupScale: Number(e.target.value) })
                  setPreviewTick((v) => v + 1)
                }}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Fade-out kesto <b>{s.popupDuration.toFixed(1)}s</b>
              </span>
              <input
                type="range"
                min={1.0}
                max={15.0}
                step={0.2}
                value={s.popupDuration}
                onChange={(e) => {
                  updateDevRenderSettings({ popupDuration: Number(e.target.value) })
                  setPreviewTick((v) => v + 1)
                }}
              />
            </label>

            <label className="dev-slider-row">
              <span>
                Tekstien läpinäkyvyys <b>{Math.round(s.popupOpacity * 100)}%</b>
              </span>
              <input
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={s.popupOpacity}
                onChange={(e) => {
                  updateDevRenderSettings({ popupOpacity: Number(e.target.value) })
                  setPreviewTick((v) => v + 1)
                }}
              />
            </label>

            <div
              className={`dev-live-preview${s.tablePixelate ? ' pixelated' : ''}`}
              style={
                {
                  '--popup-scale': s.popupScale,
                  '--popup-dur': `${s.popupDuration}s`,
                  '--popup-opacity': s.popupOpacity,
                } as React.CSSProperties
              }
            >
              <div className="dev-preview-head">
                <span>Live-esikatselu</span>
                <button type="button" onClick={() => setPreviewTick((v) => v + 1)}>
                  Toista ↻
                </button>
              </div>
              <div className="dev-preview-stage" key={previewTick}>
                <div className="table-number counter preview-pop">
                  <span className="damage-pop-num">-24</span>
                  <span className="frozen-tag">☠ MYRKKYPUREMA!</span>
                </div>
                <div className="table-number preview-pop">
                  <span className="buff-tag">⚡ BUFF: +HYÖKKÄYS &amp; KILPI!</span>
                </div>
              </div>
            </div>
          </DevSection>

          {!casino && (
            <DevSection
              title="Bossin HP-palkki & Overlay-korttipakka (Kokeellinen)"
              open={Boolean(openSections.raidHud)}
              onToggle={() => toggleSection('raidHud')}
            >
              <div className="dev-hint" style={{ fontSize: 11, opacity: 0.78, marginBottom: 6 }}>
                Toimii kaikissa bossiraideissa. Säädä 3D-pöydän HP-palkin sijaintia/kulmaa tai ota käyttöön 2D-overlay HP-palkki ja viuhkakorttipakka.
              </div>

              <strong style={{ fontSize: 11.5, display: 'block', margin: '6px 0 4px', opacity: 0.9 }}>
                1. Pöydän 3D HP-palkki (bossikohtainen: {getArenaRenderProfile() ?? 'default'})
              </strong>
              <div className="dev-hint" style={{ fontSize: 10.5, opacity: 0.72, marginBottom: 4 }}>
                Tallennetaan jokaiselle bossille erikseen, kun painat alta &ldquo;Tallenna asetukset kaikille pelaajille&rdquo;.
              </div>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.tableBossBarVisible}
                  onChange={(e) => updateDevRenderSettings({ tableBossBarVisible: e.target.checked })}
                />
                Näytä pöydän 3D HP-palkki
              </label>
              {s.tableBossBarVisible && (
                <>
                  <div className="dev-seg">
                    <button
                      type="button"
                      className={Math.abs(s.tableBossBarPitch + 90) < 2 && Math.abs(s.tableBossBarY) < 0.05 ? 'active' : ''}
                      onClick={() => updateDevRenderSettings({ tableBossBarX: 0, tableBossBarY: 0, tableBossBarZ: 0, tableBossBarPitch: -90, tableBossBarYaw: 0, tableBossBarScale: 1 })}
                    >
                      Pöydällä
                    </button>
                    <button
                      type="button"
                      className={Math.abs(s.tableBossBarPitch + 45) < 4 ? 'active' : ''}
                      onClick={() => updateDevRenderSettings({ tableBossBarY: 0.35, tableBossBarPitch: -45 })}
                    >
                      Viisto -45°
                    </button>
                    <button
                      type="button"
                      className={Math.abs(s.tableBossBarPitch) < 4 && s.tableBossBarY >= 1.5 ? 'active' : ''}
                      onClick={() => updateDevRenderSettings({ tableBossBarX: 0, tableBossBarY: 2.35, tableBossBarZ: -1.4, tableBossBarPitch: -10, tableBossBarYaw: 0, tableBossBarScale: 1.15 })}
                    >
                      Ylhäällä
                    </button>
                  </div>
                  <label className="dev-slider-row">
                    <span>Sijainti X <b>{s.tableBossBarX.toFixed(2)}</b></span>
                    <input type="range" min={-3} max={3} step={0.05} value={s.tableBossBarX}
                      onChange={(e) => updateDevRenderSettings({ tableBossBarX: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Korkeus Y <b>{s.tableBossBarY.toFixed(2)}</b></span>
                    <input type="range" min={-0.3} max={3.5} step={0.05} value={s.tableBossBarY}
                      onChange={(e) => updateDevRenderSettings({ tableBossBarY: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Syvyys Z <b>{s.tableBossBarZ.toFixed(2)}</b></span>
                    <input type="range" min={-3.5} max={3.5} step={0.05} value={s.tableBossBarZ}
                      onChange={(e) => updateDevRenderSettings({ tableBossBarZ: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Kallistuskulma (Pitch) <b>{Math.round(s.tableBossBarPitch)}°</b></span>
                    <input type="range" min={-90} max={45} step={1} value={s.tableBossBarPitch}
                      onChange={(e) => updateDevRenderSettings({ tableBossBarPitch: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Kierto (Yaw) <b>{Math.round(s.tableBossBarYaw)}°</b></span>
                    <input type="range" min={-45} max={45} step={1} value={s.tableBossBarYaw}
                      onChange={(e) => updateDevRenderSettings({ tableBossBarYaw: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Koko <b>{Math.round(s.tableBossBarScale * 100)}%</b></span>
                    <input type="range" min={0.5} max={1.8} step={0.05} value={s.tableBossBarScale}
                      onChange={(e) => updateDevRenderSettings({ tableBossBarScale: Number(e.target.value) })} />
                  </label>
                  <button
                    type="button"
                    className="dev-save-btn"
                    style={{ marginTop: 4 }}
                    onClick={() => {
                      applyTableBossBarToAllBosses({
                        tableBossBarVisible: s.tableBossBarVisible,
                        tableBossBarX: s.tableBossBarX,
                        tableBossBarY: s.tableBossBarY,
                        tableBossBarZ: s.tableBossBarZ,
                        tableBossBarPitch: s.tableBossBarPitch,
                        tableBossBarYaw: s.tableBossBarYaw,
                        tableBossBarScale: s.tableBossBarScale,
                      })
                      setSaved({ settings: s, message: '3D HP-palkin sijainti kopioitu kaikille bosseille!' })
                    }}
                  >
                    📋 Kopioi HP-palkki kaikille bosseille
                  </button>
                </>
              )}

              <strong style={{ fontSize: 11.5, display: 'block', margin: '10px 0 4px', opacity: 0.9 }}>
                2. Overlay Boss HP-palkki (2D)
              </strong>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.overlayBossBarEnabled}
                  onChange={(e) => updateDevRenderSettings({ overlayBossBarEnabled: e.target.checked })}
                />
                Näytä Overlay Boss HP-palkki
              </label>
              {s.overlayBossBarEnabled && (
                <>
                  <label className="dev-select-row">
                    <span>Sijainti / kulma</span>
                    <select
                      value={s.overlayBossBarAnchor}
                      onChange={(e) => updateDevRenderSettings({ overlayBossBarAnchor: e.target.value as HudAnchor })}
                    >
                      {HUD_ANCHOR_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="dev-slider-row">
                    <span>Vaakasäätö X <b>{Math.round(s.overlayBossBarOffsetX)}%</b></span>
                    <input type="range" min={-45} max={45} step={1} value={s.overlayBossBarOffsetX}
                      onChange={(e) => updateDevRenderSettings({ overlayBossBarOffsetX: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Pystysäätö Y <b>{Math.round(s.overlayBossBarOffsetY)}%</b></span>
                    <input type="range" min={-45} max={45} step={1} value={s.overlayBossBarOffsetY}
                      onChange={(e) => updateDevRenderSettings({ overlayBossBarOffsetY: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Koko <b>{Math.round(s.overlayBossBarScale * 100)}%</b></span>
                    <input type="range" min={0.5} max={1.6} step={0.05} value={s.overlayBossBarScale}
                      onChange={(e) => updateDevRenderSettings({ overlayBossBarScale: Number(e.target.value) })} />
                  </label>
                </>
              )}

              <strong style={{ fontSize: 11.5, display: 'block', margin: '10px 0 4px', opacity: 0.9 }}>
                3. Overlay 2.5D Korttipakka / Vuorojono
              </strong>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.overlayDeckEnabled}
                  onChange={(e) => updateDevRenderSettings({ overlayDeckEnabled: e.target.checked })}
                />
                Näytä pelattavien korttien 2.5D-pakka
              </label>
              {s.overlayDeckEnabled && (
                <>
                  <div className="dev-seg" style={{ marginTop: 4, marginBottom: 6 }}>
                    <button
                      type="button"
                      className={s.overlayDeckLayout === 'row' ? 'active' : ''}
                      onClick={() => updateDevRenderSettings({ overlayDeckLayout: 'row' })}
                    >
                      Rivissä
                    </button>
                    <button
                      type="button"
                      className={s.overlayDeckLayout === 'fan' ? 'active' : ''}
                      onClick={() => updateDevRenderSettings({ overlayDeckLayout: 'fan' })}
                    >
                      Viuhka
                    </button>
                  </div>
                  <div className="dev-seg" style={{ marginBottom: 6 }}>
                    <button
                      type="button"
                      className={s.overlayDeckDirection === 'left' ? 'active' : ''}
                      onClick={() => updateDevRenderSettings({ overlayDeckDirection: 'left' })}
                    >
                      ← Seuraava vasemmalta
                    </button>
                    <button
                      type="button"
                      className={s.overlayDeckDirection === 'right' ? 'active' : ''}
                      onClick={() => updateDevRenderSettings({ overlayDeckDirection: 'right' })}
                    >
                      Seuraava oikealta →
                    </button>
                  </div>
                  <label className="dev-slider-row">
                    <span>Korttien limitys (sisäkkäin) <b>{Math.round(s.overlayDeckOverlap)}%</b></span>
                    <input type="range" min={0} max={82} step={2} value={s.overlayDeckOverlap}
                      onChange={(e) => updateDevRenderSettings({ overlayDeckOverlap: Number(e.target.value) })} />
                  </label>
                  <label className="dev-check">
                    <input
                      type="checkbox"
                      checked={s.overlayActiveCardOnBossBar}
                      onChange={(e) => updateDevRenderSettings({ overlayActiveCardOnBossBar: e.target.checked })}
                    />
                    Pelattava kortti bossin HP-palkin päällä
                  </label>
                  <label className="dev-select-row">
                    <span>Sijainti / kulma</span>
                    <select
                      value={s.overlayDeckAnchor}
                      onChange={(e) => updateDevRenderSettings({ overlayDeckAnchor: e.target.value as HudAnchor })}
                    >
                      {HUD_ANCHOR_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="dev-slider-row">
                    <span>Vaakasäätö X <b>{Math.round(s.overlayDeckOffsetX)}%</b></span>
                    <input type="range" min={-45} max={45} step={1} value={s.overlayDeckOffsetX}
                      onChange={(e) => updateDevRenderSettings({ overlayDeckOffsetX: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Pystysäätö Y <b>{Math.round(s.overlayDeckOffsetY)}%</b></span>
                    <input type="range" min={-45} max={45} step={1} value={s.overlayDeckOffsetY}
                      onChange={(e) => updateDevRenderSettings({ overlayDeckOffsetY: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Koko <b>{Math.round(s.overlayDeckScale * 100)}%</b></span>
                    <input type="range" min={0.5} max={1.5} step={0.05} value={s.overlayDeckScale}
                      onChange={(e) => updateDevRenderSettings({ overlayDeckScale: Number(e.target.value) })} />
                  </label>
                  {s.overlayDeckLayout === 'fan' && (
                    <label className="dev-slider-row">
                      <span>Viuhkakulma <b>{Math.round(s.overlayDeckFanAngle)}°</b></span>
                      <input type="range" min={0} max={30} step={1} value={s.overlayDeckFanAngle}
                        onChange={(e) => updateDevRenderSettings({ overlayDeckFanAngle: Number(e.target.value) })} />
                    </label>
                  )}
                  <button
                    type="button"
                    className="dev-save-btn"
                    style={{ marginTop: 6 }}
                    onClick={() => updateDevRenderSettings({ overlayDeckTestCycleCount: s.overlayDeckTestCycleCount + 1 })}
                  >
                    🃏 Kieritä päällimmäinen kortti pakan alimmaiseksi (testi)
                  </button>
                </>
              )}

              <strong style={{ fontSize: 11.5, display: 'block', margin: '10px 0 4px', opacity: 0.9 }}>
                4. Bossin 2.5D-pelikortti (Demo)
              </strong>
              <label className="dev-check">
                <input
                  type="checkbox"
                  checked={s.overlayBossCardEnabled}
                  onChange={(e) => updateDevRenderSettings({ overlayBossCardEnabled: e.target.checked })}
                />
                Näytä bossin oma 2.5D-pelikortti
              </label>
              {s.overlayBossCardEnabled && (
                <>
                  <label className="dev-select-row">
                    <span>Sijainti / kulma</span>
                    <select
                      value={s.overlayBossCardAnchor}
                      onChange={(e) => updateDevRenderSettings({ overlayBossCardAnchor: e.target.value as HudAnchor })}
                    >
                      {HUD_ANCHOR_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="dev-slider-row">
                    <span>Vaakasäätö X <b>{Math.round(s.overlayBossCardOffsetX)}%</b></span>
                    <input type="range" min={-45} max={45} step={1} value={s.overlayBossCardOffsetX}
                      onChange={(e) => updateDevRenderSettings({ overlayBossCardOffsetX: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Pystysäätö Y <b>{Math.round(s.overlayBossCardOffsetY)}%</b></span>
                    <input type="range" min={-45} max={45} step={1} value={s.overlayBossCardOffsetY}
                      onChange={(e) => updateDevRenderSettings({ overlayBossCardOffsetY: Number(e.target.value) })} />
                  </label>
                  <label className="dev-slider-row">
                    <span>Koko <b>{Math.round(s.overlayBossCardScale * 100)}%</b></span>
                    <input type="range" min={0.5} max={1.5} step={0.05} value={s.overlayBossCardScale}
                      onChange={(e) => updateDevRenderSettings({ overlayBossCardScale: Number(e.target.value) })} />
                  </label>
                </>
              )}
            </DevSection>
          )}

          {!casino && (
            <DevSection
              title="📊 Bossitilastot (Voitot / Tappiot)"
              open={Boolean(openSections.bossStats)}
              onToggle={() => toggleSection('bossStats')}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 11, opacity: 0.78 }}>Bossi voitti / Pelaajat voitti · kultapalkinto</span>
                <button type="button" className="dev-reset-btn" style={{ padding: '2px 8px', fontSize: 11, width: 'auto' }} disabled={statsLoading} onClick={() => void loadBossStats()}>
                  {statsLoading ? '…' : '↻ Päivitä'}
                </button>
              </div>
              <div style={{ display: 'grid', gap: 4, fontSize: 11.5 }}>
                {Object.values(officialRaidBosses).filter((b) => b.id !== 'jackpot').map((boss) => {
                  const st = bossStats?.[boss.id]
                  const bw = st?.bossWins ?? 0
                  const pw = st?.partyWins ?? 0
                  const tot = bw + pw
                  const pct = tot > 0 ? Math.round((bw / tot) * 100) : null
                  const rew = bossRewardsFor(bossRulesSnap, boss.id)
                  return (
                    <div key={boss.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, borderBottom: '1px solid #ffffff14', paddingBottom: 3 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{boss.name}</span>
                      <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                        {tot > 0 ? <><b style={{ color: '#ff9ea8' }}>{bw}</b>/<b style={{ color: '#9ef2b8' }}>{pw}</b> ({pct}%)</> : <span style={{ opacity: 0.55 }}>0/0</span>}
                        {' · '}
                        <span style={{ color: '#ffe3a3' }}>{rew.goldReward}🪙</span>
                      </span>
                    </div>
                  )
                })}
              </div>
            </DevSection>
          )}

          {(arena || casino) && (
            <>
              {saved?.needsAccess ? (
                <form
                  className="casino-dev-auth"
                  onSubmit={(event) => {
                    event.preventDefault()
                    const form = event.currentTarget
                    const token = new FormData(form).get('access')
                    if (typeof token !== 'string' || !token.trim()) return
                    setWorkshopAdminAccess(token)
                    form.reset()
                    void saveForAllPlayers()
                  }}
                >
                  <label className="dev-slider-row">
                    <span>Ylläpitoavain · {new URL(tableUrl, location.origin).host}</span>
                    <input type="password" name="access" autoComplete="current-password" required />
                  </label>
                  <button type="submit" className="dev-save-btn" disabled={saveBusy}>
                    {saveBusy ? 'Tallennetaan…' : 'Tallenna kaikille pelaajille'}
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  className="dev-save-btn"
                  disabled={saveBusy}
                  onClick={() => void saveForAllPlayers()}
                >
                  {saveBusy ? 'Tallennetaan…' : 'Tallenna asetukset kaikille pelaajille'}
                </button>
              )}
              {saved && (
                <span role="status">{saved.message}</span>
              )}
            </>
          )}
          <button type="button" className="dev-reset-btn" onClick={resetDevRenderSettings}>
            Palauta oletukset
          </button>
        </div>
      )}
    </aside>
  )
}
