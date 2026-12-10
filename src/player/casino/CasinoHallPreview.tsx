// Test table preview of the player Casino hall. Pick the splat hall or the old hall, and tune the
// hall and the game machines with separate pixel, dither and colour settings. The choice is saved in
// this browser and the player hub's Casino on the same site uses it straight away.
import { useEffect, useRef, useState } from 'react'
import { RoomStage } from '../RoomStage'
import type { CasinoGame, Station } from '../CasinoControls'
import { rouletteWheelOrder } from '../roulette.mjs'
import { canHoldAfter, holdChance, initialSlotSymbols, randomLosingSymbols, resolveHeldSpin, resolveSlotSpin, type SlotSymbol } from '../slotMachine.mjs'
import {
  CASINO_TUNING, resetCasinoHallSettings, updateCasinoHallSettings, updateCasinoLayer, useCasinoHallSettings,
  type CasinoHallStyle, type CasinoLayerTuning, type CasinoStyleTuning,
} from './casinoHallSettings'
import '../rooms.css'
import './casino-preview.css'

const styles: [CasinoHallStyle, string][] = [['splat', 'Uusi Gaussian-splattisali'], ['classic', 'Vanha pelisali (backup)']]
const layers: [keyof CasinoStyleTuning, string][] = [['hall', 'Pelisali'], ['games', 'Pelikoneet, ruletti ja diileri']]

function LayerSliders({ style, layer, label, tuning }: { style: CasinoHallStyle; layer: keyof CasinoStyleTuning; label: string; tuning: CasinoLayerTuning }) {
  return <fieldset className="casino-preview-layer">
    <legend>{label}</legend>
    {(Object.keys(CASINO_TUNING) as (keyof CasinoLayerTuning)[]).map(key => {
      const spec = CASINO_TUNING[key]
      const value = tuning[key]
      return <label key={key}>
        <span>{spec.label} <output>{spec.unit === '%' ? Math.round(value * 100) + ' %' : value.toFixed(2) + (spec.unit ? ' ' + spec.unit : '')}</output></span>
        <input type="range" min={spec.min} max={spec.max} step={spec.step} value={value}
          onChange={event => updateCasinoLayer(style, layer, { [key]: Number(event.target.value) })} />
      </label>
    })}
  </fieldset>
}

function useDemoCasino(station: Station | null, select: (station: Station | null) => void) {
  const [symbols, setSymbols] = useState<SlotSymbol[]>(initialSlotSymbols)
  const [spinning, setSpinning] = useState(false)
  const [holds, setHolds] = useState([false, false, false])
  const [holdable, setHoldable] = useState(false)
  const [result, setResult] = useState<{ prize: string; at: number }>()
  const [rolling, setRolling] = useState(false)
  const [number, setNumber] = useState<number>()
  const [chips, setChips] = useState<string[]>([])
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), [])
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }

  const holding = holdable && holds.some(Boolean)
  const spin = () => {
    if (spinning) return
    setSpinning(true)
    later(() => {
      const roll = Math.floor(Math.random() * 100)
      const outcome = holding
        ? resolveHeldSpin(roll, symbols, holds, Math.random)
        : resolveSlotSpin(roll)
      const shown = !holding && outcome.prize === 'loss' ? randomLosingSymbols(Math.random) : outcome.symbols
      setSymbols(shown)
      setHoldable(canHoldAfter(outcome))
      setHolds([false, false, false])
      setResult({ prize: outcome.prize, at: performance.now() })
      setSpinning(false)
    }, 1250)
  }
  const game: CasinoGame = {
    station, select, symbols, spinning, rolling, disabled: spinning, spin,
    wagers: Object.entries(chips.reduce<Record<string, number>>((all, id) => ({ ...all, [id]: (all[id] ?? 0) + 1 }), {})).map(([id, units]) => ({ id, units })),
    placeRouletteBet: rolling ? undefined : id => setChips(current => [...current, id].slice(-12)),
    spinRoulette: rolling ? undefined : () => {
      setRolling(true)
      later(() => {
        setNumber(rouletteWheelOrder[Math.floor(Math.random() * rouletteWheelOrder.length)])
        setChips([])
        setRolling(false)
      }, 1600)
    },
    holds: holdable ? holds : [false, false, false],
    canHold: holdable && !spinning,
    toggleHold: reel => setHolds(current => {
      const next = current.map((held, index) => index === reel ? !held : held)
      return next.filter(Boolean).length > 2 ? current : next
    }),
    result,
  }
  return { game, number, holding, odds: holding ? holdChance(symbols, holds) : undefined }
}

export default function CasinoHallPreview({ onClose }: { onClose: () => void }) {
  const settings = useCasinoHallSettings()
  const [station, setStation] = useState<Station | null>(null)
  const [dealerShot, setDealerShot] = useState(false)
  const [panelOpen, setPanelOpen] = useState(true)
  const { game, number, holding, odds } = useDemoCasino(station, setStation)
  const tuning = settings[settings.style]
  return <div className="casino-preview">
    <div className="casino-preview-stage">
      <RoomStage room="slots" shot={dealerShot ? 'dealer' : station ?? 'hall'} casino={game} number={number} />
    </div>
    <aside className="casino-preview-panel" data-open={panelOpen}>
      <header>
        <button type="button" onClick={() => setPanelOpen(open => !open)} aria-expanded={panelOpen}>Pelisalin säädöt {panelOpen ? '−' : '+'}</button>
        <button type="button" onClick={onClose}>Sulje esikatselu</button>
      </header>
      {panelOpen && <div className="casino-preview-body">
        <fieldset>
          <legend>Käytettävä pelisali</legend>
          {styles.map(([id, label]) => <label key={id} className="casino-preview-choice">
            <input type="radio" name="casino-hall-style" checked={settings.style === id}
              onChange={() => updateCasinoHallSettings({ ...settings, style: id })} /> {label}
          </label>)}
          <p className="casino-preview-note">Valinta ja säädöt tallentuvat tähän selaimeen, ja tämän sivuston pelaajasivun Casino käyttää niitä heti.</p>
        </fieldset>
        <fieldset>
          <legend>Kamera ja pelit</legend>
          <div className="casino-preview-row">
            {([[null, 'Sali'], ['machine', 'Hedelmäpeli'], ['roulette', 'Ruletti']] as const).map(([id, label]) =>
              <button key={label} type="button" aria-pressed={!dealerShot && station === id} onClick={() => { setDealerShot(false); setStation(id) }}>{label}</button>)}
            <button type="button" aria-pressed={dealerShot} onClick={() => { setStation(null); setDealerShot(true) }}>Diileri</button>
          </div>
          <div className="casino-preview-row">
            <button type="button" disabled={game.spinning} onClick={() => { setDealerShot(false); setStation('machine'); game.spin() }}>
              {holding ? 'Pyöräytä lukituin keloin' : 'Pyöräytä kone'}
            </button>
            <button type="button" disabled={!game.spinRoulette} onClick={() => { setDealerShot(false); setStation('roulette'); game.placeRouletteBet?.('red'); game.spinRoulette?.() }}>Pyöräytä ruletti</button>
          </div>
          <div className="casino-preview-row">
            {[0, 1, 2].map(reel => <button key={reel} type="button" aria-pressed={game.holds?.[reel]} disabled={!game.canHold}
              onClick={() => game.toggleHold?.(reel)}>{game.holds?.[reel] ? 'Lukittu' : 'Lukitse'} {reel + 1}</button>)}
          </div>
          <p className="casino-preview-note">{!game.canHold ? 'Lukitus aukeaa hävityn pyöräytyksen jälkeen.'
            : odds === undefined ? 'Lukitse 1–2 kelaa.' : `Voittomahdollisuus lukituilla keloilla ${odds} %.`}</p>
        </fieldset>
        <fieldset>
          <legend>Rulettidiileri</legend>
          {([['splat', 'Gaussian-splatti (tarkat kasvot)'], ['depth', 'Depth-kuva (Depth Studio -asetukset)']] as const).map(([id, label]) =>
            <label key={id} className="casino-preview-choice">
              <input type="radio" name="casino-dealer" checked={settings.dealer === id}
                onChange={() => updateCasinoHallSettings({ ...settings, dealer: id })} /> {label}
            </label>)}
        </fieldset>
        <fieldset>
          <legend>Gaussian-muoto</legend>
          <div className="casino-preview-row">
            {([['auto', 'Auto'], ['round', 'Pyöreä'], ['square', 'Neliö']] as const).map(([id, label]) =>
              <button key={id} type="button" aria-pressed={settings.splatShape === id}
                onClick={() => updateCasinoHallSettings({ ...settings, splatShape: id })}>{label}</button>)}
          </div>
        </fieldset>
        {layers.map(([layer, label]) => <LayerSliders key={layer} style={settings.style} layer={layer} label={label} tuning={tuning[layer]} />)}
        <div className="casino-preview-row">
          <button type="button" onClick={() => resetCasinoHallSettings(settings.style)}>Palauta tämän salin oletukset</button>
        </div>
      </div>}
    </aside>
  </div>
}
