import { useEffect } from 'react'
import { DEFAULT_PANEL_SCALE, resetPanelOffsets, updateUiSettings, useUiSettings } from './uiSettings'

export function UiSettingsModal({
  open,
  onClose,
  musicMuted,
  onToggleMusic,
  layoutEditMode = false,
  onToggleLayoutEdit,
}: {
  open: boolean
  onClose: () => void
  musicMuted: boolean
  onToggleMusic: () => void
  layoutEditMode?: boolean
  onToggleLayoutEdit?: () => void
}) {
  const settings = useUiSettings()
  const hasCustomLayout =
    Object.values(settings.panelOffsets).some((o) => o && (o.x !== 0 || o.y !== 0))
    || Object.values(settings.panelScales).some((s) => typeof s === 'number' && Math.abs(s - DEFAULT_PANEL_SCALE) > 0.005)
    || Object.values(settings.panelSizes).some((sz) => sz && (sz.w !== undefined || sz.h !== undefined))

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="ui-settings-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Käyttöliittymän asetukset"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="ui-settings-card">
        <header className="ui-settings-head">
          <div>
            <h2>⚙ Asetukset</h2>
            <p>Vaihda käyttöliittymää ja paneelien näkyvyyttä</p>
          </div>
          <button type="button" className="ui-settings-close" aria-label="Sulje asetukset" onClick={onClose}>✕</button>
        </header>

        <section className="ui-settings-section">
          <h3>Käyttöliittymä (UI-tyyli)</h3>
          <div className="ui-mode-grid">
            <button
              type="button"
              className={`ui-mode-option ${settings.uiMode === 'classic' ? 'is-selected' : ''}`}
              aria-pressed={settings.uiMode === 'classic'}
              onClick={() => updateUiSettings({ uiMode: 'classic' })}
            >
              <span className="ui-mode-badge">Vakio</span>
              <strong>Vanha UI (Klassinen)</strong>
              <small>Tuttu alkuperäinen asettelu — aina turvallisesti tallella.</small>
            </button>
            <button
              type="button"
              className={`ui-mode-option ${settings.uiMode === 'v2' ? 'is-selected' : ''}`}
              aria-pressed={settings.uiMode === 'v2'}
              onClick={() => updateUiSettings({ uiMode: 'v2' })}
            >
              <span className="ui-mode-badge is-beta">Uusi · Beta</span>
              <strong>Uusi UI (Obsidian)</strong>
              <small>Täysruudun areena, kelluva korttipakka, boss-HUD ja live-chat.</small>
            </button>
          </div>
        </section>

        {settings.uiMode === 'v2' && (
          <section className="ui-settings-section">
            <h3>Uuden UI:n asettelu</h3>
            <div className="ui-settings-row">
              <span>Chatin sijainti</span>
              <div className="ui-segmented">
                <button
                  type="button"
                  aria-pressed={settings.chatPosition === 'left'}
                  onClick={() => updateUiSettings({ chatPosition: 'left' })}
                >
                  Vasen
                </button>
                <button
                  type="button"
                  aria-pressed={settings.chatPosition === 'right'}
                  onClick={() => updateUiSettings({ chatPosition: 'right' })}
                >
                  Oikea
                </button>
              </div>
            </div>
            <label className="ui-settings-toggle">
              <span>💬 Live-chat näkyvissä</span>
              <input
                type="checkbox"
                checked={settings.showChat}
                onChange={(e) => updateUiSettings({ showChat: e.target.checked })}
              />
            </label>
            <label className="ui-settings-toggle">
              <span>⚔ Taisteluloki näkyvissä</span>
              <input
                type="checkbox"
                checked={settings.showCombatLog}
                onChange={(e) => updateUiSettings({ showCombatLog: e.target.checked })}
              />
            </label>
            <label className="ui-settings-toggle">
              <span>{settings.layoutLocked ? '🔒' : '🔓'} Lukitse ikkunoiden paikat ja koot</span>
              <input
                type="checkbox"
                checked={settings.layoutLocked}
                onChange={(e) => updateUiSettings({ layoutLocked: e.target.checked })}
              />
            </label>
            <label className="ui-settings-toggle">
              <span>🔧 Näytä ikkunoiden siirtopalkit aina (erikoissäädöt)</span>
              <input
                type="checkbox"
                checked={settings.showPanelHandles}
                onChange={(e) => updateUiSettings({ showPanelHandles: e.target.checked })}
              />
            </label>
            <div className="ui-layout-actions">
              {onToggleLayoutEdit && (
                <button
                  type="button"
                  className="ui-layout-btn is-gold"
                  onClick={() => {
                    onToggleLayoutEdit()
                    onClose()
                  }}
                >
                  {layoutEditMode ? '✓ Lopeta asettelun muokkaus' : '✥ Siirrä & skaalaa paneeleja'}
                </button>
              )}
              <button
                type="button"
                className="ui-layout-btn"
                disabled={!hasCustomLayout}
                onClick={() => resetPanelOffsets()}
              >
                ↺ Palauta paikat & koot
              </button>
            </div>
          </section>
        )}

        <section className="ui-settings-section">
          <h3>Äänet</h3>
          <label className="ui-settings-toggle">
            <span>{musicMuted ? '🔇' : '🔊'} 8-bit taustamusiikki</span>
            <input
              type="checkbox"
              checked={!musicMuted}
              onChange={onToggleMusic}
            />
          </label>
        </section>

        <footer className="ui-settings-foot">
          <button type="button" className="ui-settings-done" onClick={onClose}>Valmis</button>
        </footer>
      </div>
    </div>
  )
}
