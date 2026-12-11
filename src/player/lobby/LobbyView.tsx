// The player hub's lobby (Aula): the Gothic splat hall with seven gates. Pointing at a gate lights it,
// choosing one glides the camera to its door and then opens the room. The gate list below the hall
// does the same from the keyboard (number keys 1-7) and for screen readers.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { RoomStage } from '../RoomStage'
import type { LobbyGate } from './lobbyHallSceneData'
import './lobby.css'

/** In the order the gates stand: the raid ahead, the hero's rooms on the right, the economy on the left. */
export const LOBBY_GATE_ORDER: LobbyGate[] = ['battle', 'duels', 'inventory', 'wiki', 'slots', 'market', 'shop']
const GATE_COLORS: Record<LobbyGate, string> = {
  battle: '#ff7a2e', duels: '#6fa8ff', inventory: '#3fe0c8', wiki: '#f3e2a0', slots: '#ff4fa8', market: '#b07bff', shop: '#ffd36a',
}
const HINTS: Record<LobbyGate, string> = {
  battle: 'Rautaportin takana odottaa raidin areena.',
  duels: 'Haasta toinen pelaaja korttiesi kanssa.',
  inventory: 'Sankarisi, varusteesi ja avaamattomat pakat.',
  wiki: 'Säännöt, kortit ja pakkojen sisällöt.',
  slots: 'Onnenpotti ja ruletti.',
  market: 'Osta ja myy kortteja muiden pelaajien kanssa.',
  shop: 'Mirellan pakat ja varusteet.',
}

export function LobbyView({ labels, notices, onEnter }: {
  /** The room names, as the menu shows them: [name, icon]. */
  labels: Record<LobbyGate, readonly [string, string]>
  /** A short badge for a gate, such as new loot in the vault. */
  notices?: Partial<Record<LobbyGate, string>>
  onEnter: (gate: LobbyGate) => void
}) {
  const [target, setTarget] = useState<LobbyGate>()
  const [focus, setFocus] = useState<LobbyGate>()
  const [failed, setFailed] = useState(false)
  const entering = useRef<LobbyGate | undefined>(undefined)
  const shown = target ?? focus

  const choose = (gate: LobbyGate) => {
    if (entering.current) return
    entering.current = gate
    setTarget(gate)
    // Without the 3D hall the room opens straight away; a slow device opens it after the glide's time.
    if (failed) onEnter(gate)
    else window.setTimeout(() => { if (entering.current === gate) onEnter(gate) }, 2400)
  }
  useEffect(() => () => { entering.current = undefined }, [])

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || (event.target as HTMLElement | null)?.closest('input, textarea, select')) return
      const gate = LOBBY_GATE_ORDER.at(Number(event.key) - 1)
      if (gate && /^[1-7]$/.test(event.key)) choose(gate)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  return <section className="aula" data-failed={failed || undefined} aria-label="Aula">
    {!failed && <RoomStage room="lobby" shot={target ?? 'hall'}
      lobby={{ highlight: shown, onHover: setFocus, onSelect: choose }}
      onSettled={() => { if (target && entering.current === target) { entering.current = undefined; onEnter(target) } }}
      onFailure={() => { setFailed(true); if (entering.current) onEnter(entering.current) }} />}
    <div className="aula-title" aria-live="polite">
      <h2>{shown ? labels[shown][0] : 'Pirstaleen aula'}</h2>
      <p>{shown ? HINTS[shown] : 'Valitse portti. Kristalli valaisee tien.'}</p>
    </div>
    <nav className="aula-gates" aria-label="Aulan portit">
      {LOBBY_GATE_ORDER.map((gate, i) => <button type="button" key={gate} style={{ '--gate': GATE_COLORS[gate] } as CSSProperties}
        aria-pressed={target === gate} aria-keyshortcuts={String(i + 1)} disabled={!!target && target !== gate}
        onMouseEnter={() => setFocus(gate)} onMouseLeave={() => setFocus(undefined)} onFocus={() => setFocus(gate)} onBlur={() => setFocus(undefined)}
        onClick={() => choose(gate)}>
        <kbd aria-hidden="true">{i + 1}</kbd>{labels[gate][0]}
        {notices?.[gate] && <span className="aula-notice">{notices[gate]}</span>}
      </button>)}
    </nav>
  </section>
}
