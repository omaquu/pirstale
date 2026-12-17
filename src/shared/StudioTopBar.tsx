import { useState } from 'react'
import './StudioTopBar.css'

const basePath = import.meta.env.BASE_URL
const studioLogoUrl = `${basePath}glory-whole-games-logo.jpg`

export function StudioTopBar() {
  const [showPortal, setShowPortal] = useState(false)

  return (
    <>
      <nav className="studio-topbar" aria-label="Glory Whole Games -studio">
        <div className="studio-topbar-brand">
          <img
            className="studio-topbar-logo"
            src={studioLogoUrl}
            alt="Glory Whole Games"
          />
          <span className="studio-topbar-title">Glory Whole Games</span>
        </div>

        <div className="studio-topbar-nav">
          <button
            type="button"
            className={`studio-topbar-btn${showPortal ? ' studio-topbar-btn-return' : ''}`}
            aria-pressed={!showPortal}
            onClick={() => setShowPortal(false)}
          >
            {showPortal ? '← Palaa Pirstaleeseen' : '⚔️ Pirstale'}
          </button>
          <button
            type="button"
            className="studio-topbar-btn"
            aria-pressed={showPortal}
            onClick={() => setShowPortal(v => !v)}
          >
            🎮 omaquu.com · Muut pelit
          </button>
          <a
            className="studio-topbar-ext"
            href="https://omaquu.com/"
            target="_blank"
            rel="noopener noreferrer"
            title="Avaa omaquu.com uuteen välilehteen"
          >
            omaquu.com ↗
          </a>
        </div>
      </nav>

      {showPortal && (
        <div className="studio-iframe-overlay" role="region" aria-label="omaquu.com pelisivusto">
          <iframe
            className="studio-iframe-frame"
            src="https://omaquu.com/"
            title="Glory Whole Games — omaquu.com"
            allow="fullscreen"
          />
        </div>
      )}
    </>
  )
}
