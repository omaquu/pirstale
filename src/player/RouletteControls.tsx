import { useState } from 'react'
import { rouletteGroups, rouletteSpot, type RouletteWager } from './roulette.mjs'

export function RouletteControls({ wagers, ready, rolling, place, spin, undo, clear }: {
  wagers: RouletteWager[]; ready: boolean; rolling: boolean;
  place?: (id: string) => void; spin?: () => void; undo?: () => void; clear?: () => void
}) {
  const [picked, setPicked] = useState('straight:0')
  const chips = wagers.reduce((count, wager) => count + wager.units, 0)
  return <section className="roulette-controls" aria-label="Ruletin kierros">
    {ready && <p>Klikkaa numeroa tai panosaluetta. Valitse yhdistelmä klikkaamalla viivaa tai risteystä. Merkki maksaa yhden kullan.</p>}
    <div className="roulette-actions">
      <strong aria-live="polite">{chips === 1 ? 'Panos 1 kulta' : `Panokset ${chips} kultaa`}</strong>
      <button type="button" className="player-button" onClick={spin} disabled={!spin}>
        {rolling ? 'Pyörii…' : 'Pyöräytä rulettia'}
      </button>
      {chips > 0 && <>
        <button type="button" className="player-button" onClick={undo} disabled={!undo}>Poista viimeisin</button>
        <button type="button" className="player-button" onClick={clear} disabled={!clear}>Tyhjennä panokset</button>
      </>}
    </div>
    {chips > 0 && <ul className="roulette-wagers" aria-label="Asetetut panokset">
      {wagers.map(({ id, units }) => <li key={id}>{rouletteSpot(id)?.label} × {units}</li>)}
    </ul>}
    <details open={ready ? undefined : true}>
      <summary>Valitse panos luettelosta</summary>
      <div className="roulette-actions">
        <label>Panos <select value={picked} onChange={event => setPicked(event.currentTarget.value)}>
          {rouletteGroups.map(({ name, spots }) => <optgroup key={name} label={name}>
            {spots.map(area => <option key={area.id} value={area.id}>{area.label} ({area.payout}:1)</option>)}
          </optgroup>)}
        </select></label>
        <button type="button" className="player-button" disabled={!place} onClick={() => place?.(picked)}>Aseta yksi merkki</button>
      </div>
    </details>
  </section>
}
