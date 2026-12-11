import { useState, type ReactNode } from 'react'
import {
  CRT_TUNING,
  CRT_TUNING_KEYS,
  graphicsObsQuery,
  resetDevRenderSettings,
  saveDevRenderSettings,
  updateDevRenderSettings,
  useDevRenderSettings,
  type PaletteMode,
  type SplatShapeMode,
  type RasterStyle,
} from './devRenderSettings'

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
]

/** One raster style choice with its strength. The table's list also offers Iki-Turso's whole-frame look. */
function RasterStylePicker({ label, style, strength, size, iki = false, onStyle, onStrength, onSize }: {
  label: string; style: RasterStyle; strength: number; size: number; iki?: boolean
  onStyle: (style: RasterStyle) => void; onStrength: (value: number) => void; onSize: (value: number) => void
}) {
  return <>
    <label className="dev-slider-row">
      <span>{label}</span>
      <select value={style} onChange={(e) => {
        const next = e.target.value as RasterStyle
        onStyle(next)
        // Iki-Turso's look starts at full strength, as it was before the slider.
        if (next === 'iki') onStrength(1)
      }}>
        {RASTER_STYLES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        <option value="iki">{iki ? 'Iki-Turson oma ilme (alkuperäinen meripöytä)' : 'Iki-Turson ilme'}</option>
      </select>
    </label>
    {style !== 'none' && <label className="dev-slider-row">
      <span>Voimakkuus <b>{Math.round(strength * 100)}%</b></span>
      <input type="range" min={0} max={1} step={0.05} value={strength} onChange={(e) => onStrength(Number(e.target.value))} />
    </label>}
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
  const [saved, setSaved] = useState<{ settings: typeof s; success: boolean }>()

  const toggleSection = (key: string) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))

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
          <DevSection
            title={casino ? 'Pelikoneet (Pikselirasteri & Splatit)' : 'Pikselirasteri & Splatit'}
            open={Boolean(openSections.raster)}
            onToggle={() => toggleSection('raster')}
          >
            <RasterStylePicker label="Pelipöydän ja salin rasterityyli" style={s.tableRasterStyle} strength={s.tableRasterStrength} iki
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
                {referenceWater ? 'Vaihda Iki-Turson paletti' : 'Palette'}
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
            title={casino ? 'Pelisali (Pikselöinti & Dither)' : 'Pelipöytä (Pikselöinti & Dither)'}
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
            </div>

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

          {(arena || casino) && (
            <>
              <button
                type="button"
                className="dev-save-btn"
                onClick={() => setSaved({ settings: s, success: saveDevRenderSettings() })}
              >
                Tallenna asetukset tälle areenalle
              </button>
              {saved?.settings === s && (
                <span role="status">
                  {saved.success ? 'Asetukset tallennettu.' : 'Selain ei voinut tallentaa asetuksia.'}
                </span>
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
