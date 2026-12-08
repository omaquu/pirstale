import { useState } from 'react'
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

export function DevRenderPanel({ embedded = false, referenceWater = false, sea = false, arena = false }: {
  embedded?: boolean; storm?: boolean; referenceWater?: boolean; sea?: boolean; arena?: boolean
}) {
  const [open, setOpen] = useState(embedded)
  const [previewTick, setPreviewTick] = useState(1)
  const s = useDevRenderSettings()
  const [saved, setSaved] = useState<{ settings: typeof s; success: boolean }>()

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
          <div className="dev-section-label">Pikselirasteri &amp; Splatit</div>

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

          <div className="dev-section-label">Pelipöytä (Pikselöinti &amp; Dither)</div>

          <div className="dev-toggles">
            {!referenceWater && <label className="dev-check">
              <input
                type="checkbox"
                checked={s.tablePixelate}
                onChange={(e) => updateDevRenderSettings({ tablePixelate: e.target.checked })}
              />
              Pöydän pikselöinti
            </label>}
            <label className="dev-check">
              <input
                type="checkbox"
                checked={s.tableDither}
                onChange={(e) => updateDevRenderSettings({ tableDither: e.target.checked })}
              />
              {referenceWater ? 'Koko näkymän dither' : 'Pöydän dither'}
            </label>
          </div>

          {!referenceWater && <label className="dev-check">
            <input type="checkbox" checked={s.tableAdaptivePixels} disabled={!s.tablePixelate}
              onChange={event => updateDevRenderSettings({ tableAdaptivePixels: event.target.checked })} />
            Pöydän mukautuva pikselikoko
          </label>}

          {!referenceWater && <label className="dev-slider-row">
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
          </label>}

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
            <input type="range" min={0} max={1} step={.02} value={s.tableCreaseStrength}
              onChange={e => updateDevRenderSettings({ tableCreaseStrength: Number(e.target.value) })} />
          </label>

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

          {!referenceWater && <label className="dev-slider-row">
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
          </label>}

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

          <section className="dev-card-controls">
            <div className="dev-section-label">Pelikortit</div>
            <label className="dev-slider-row">
              <span>Korttien pikselikoko <b>{formatPx(s.cardPixelSize)}</b></span>
              <input type="range" min={1} max={8} step={.25} value={s.cardPixelSize}
                onChange={(e) => updateDevRenderSettings({ cardPixelSize: Number(e.target.value) })} />
            </label>
            <label className="dev-slider-row">
              <span>Korttien dither <b>{Math.round(s.cardDither * 100)}%</b></span>
              <input type="range" min={0} max={1} step={.01} value={s.cardDither}
                onChange={(e) => updateDevRenderSettings({ cardDither: Number(e.target.value) })} />
            </label>
          </section>

          {!referenceWater && <>
            <div className="dev-section-label">CRT</div>
            <div className="dev-toggles">
              <label className="dev-check">
                <input type="checkbox" checked={s.crtEnabled}
                  onChange={(e) => updateDevRenderSettings({ crtEnabled: e.target.checked })} />
                CRT-efekti
              </label>
            </div>
            <label className="dev-slider-row">
              <span>CRT-voimakkuus <b>{Math.round(s.crtStrength * 100)}%</b></span>
              <input type="range" min={0} max={1} step={.01} value={s.crtStrength}
                onChange={(e) => updateDevRenderSettings({ crtStrength: Number(e.target.value) })} />
            </label>
            {s.crtEnabled && <>
              {CRT_TUNING_KEYS.map((key) => {
                const { label, min, max, step, unit } = CRT_TUNING[key]
                const value = unit === '%' ? Math.round(s[key] * 100) : s[key]
                return (
                  <label key={key} className="dev-slider-row">
                    <span>{label} <b>{value}{unit}</b></span>
                    <input type="range" min={min} max={max} step={step} value={s[key]}
                      onChange={(e) => updateDevRenderSettings({ [key]: Number(e.target.value) })} />
                  </label>
                )
              })}
            </>}

            <div className="dev-section-label">VHS</div>
            <div className="dev-toggles">
              <label className="dev-check">
                <input type="checkbox" checked={s.vhsEnabled}
                  onChange={(e) => updateDevRenderSettings({ vhsEnabled: e.target.checked })} />
                VHS-efekti
              </label>
            </div>
            <label className="dev-slider-row">
              <span>VHS-voimakkuus <b>{Math.round(s.vhsStrength * 100)}%</b></span>
              <input type="range" min={0} max={1} step={.01} value={s.vhsStrength}
                onChange={(e) => updateDevRenderSettings({ vhsStrength: Number(e.target.value) })} />
            </label>
            {(s.crtEnabled || s.vhsEnabled) && (
              <a href={`${import.meta.env.BASE_URL}overlay/?${graphicsObsQuery(s)}`}
                target="_blank" rel="noopener">OBS-linkki grafiikka-asetuksilla</a>
            )}
          </>}

          <div className="dev-section-label">Kamera &amp; Kuvakulma</div>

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

          <div className="dev-section-label">Valaistus &amp; Värit</div>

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

          {sea && ([['beacon', 'Majakka'], ['buoyLights', 'Poijuvalot']] as const).map(([key,label]) => (
            <label key={key} className="dev-slider-row">
              <span>{label} <b>{Math.round(s[key] * 100)}%</b></span>
              <input type="range" min={0} max={2} step={.01} value={s[key]}
                onChange={event => updateDevRenderSettings({ [key]: Number(event.target.value) })} />
            </label>
          ))}

          <div className="dev-section-label">Taistelutekstit &amp; Esikatselu</div>

          <label className="dev-slider-row">
            <span>Hahmojen nimien koko <b>{Math.round(s.actorNameScale * 100)}%</b></span>
            <input type="range" min={.65} max={1.65} step={.05} value={s.actorNameScale}
              onChange={event => updateDevRenderSettings({ actorNameScale: Number(event.target.value) })} />
          </label>

          <label className="dev-slider-row">
            <span>Nimilapun taustan tummuus <b>{Math.round(s.actorNameBackdrop * 100)}%</b></span>
            <input type="range" min={0} max={1} step={.01} value={s.actorNameBackdrop}
              onChange={event => updateDevRenderSettings({ actorNameBackdrop: Number(event.target.value) })} />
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

          {arena && <>
            <button type="button" className="dev-save-btn"
              onClick={() => setSaved({ settings: s, success: saveDevRenderSettings() })}>
              Tallenna asetukset tälle areenalle
            </button>
            {saved?.settings === s && <span role="status">{saved.success ? 'Asetukset tallennettu.' : 'Selain ei voinut tallentaa asetuksia.'}</span>}
          </>}
          <button type="button" className="dev-reset-btn" onClick={resetDevRenderSettings}>
            Palauta oletukset
          </button>
        </div>
      )}
    </aside>
  )
}
