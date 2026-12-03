import { useState } from 'react'
import {
  resetDevRenderSettings,
  updateDevRenderSettings,
  useDevRenderSettings,
  type PaletteMode,
  type SplatShapeMode,
} from './devRenderSettings'

const PALETTE_OPTIONS: { id: PaletteMode; label: string }[] = [
  { id: 'darkfantasy24', label: 'Dark Fantasy 24' },
  { id: 'sweetie16', label: 'Sweetie 16' },
  { id: 'pico8', label: 'PICO-8 (16)' },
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

export function DevRenderPanel() {
  const [open, setOpen] = useState(false)
  const s = useDevRenderSettings()

  return (
    <aside className="dev-render-panel" aria-label="Dev-grafiikkasäädöt">
      <button
        type="button"
        className="dev-render-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>Dev-säädöt · {formatPx(s.pixelSize)}</span>
        <span>{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="dev-render-body">
          <div className="dev-section-label">Pikselirasteri &amp; Splatit</div>

          <label className="dev-slider-row">
            <span>
              Pixel Size <b>{formatPx(s.pixelSize)}</b>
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
              Palette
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

          <label className="dev-slider-row">
            <span>
              Dither <b>{Math.round(s.dither * 100)}%</b>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={s.dither}
              onChange={(e) => updateDevRenderSettings({ dither: Number(e.target.value) })}
            />
          </label>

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
              min={0}
              max={2}
              step={0.05}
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
              max={1.3}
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
              max={1.5}
              step={0.05}
              value={s.rimIntensity}
              onChange={(e) => updateDevRenderSettings({ rimIntensity: Number(e.target.value) })}
            />
          </label>

          <button type="button" className="dev-reset-btn" onClick={resetDevRenderSettings}>
            Palauta oletukset
          </button>
        </div>
      )}
    </aside>
  )
}
