// The Casino room: a Gaussian-splat hall (or the old mesh hall as a backup) behind the game
// machines, each layer pixelated with its own settings.
import { Suspense } from 'react'
import { CasinoShell } from '../CasinoStage'
import { CasinoStation, type CasinoGame } from '../CasinoControls'
import { RouletteFelt } from '../RouletteFelt'
import { initialSlotSymbols } from '../slotMachine.mjs'
import { CasinoDealer } from './CasinoDealer'
import { CasinoDealerSplat } from './CasinoDealerSplat'
import { PayTableSign } from './PayTableSign'
import { CasinoLayer, CasinoPixelLayers, GAMES_LAYER, HALL_LAYER } from './CasinoPixelLayers'
import { SplatHall, SplatRouletteTable, SplatSlotMachine } from './CasinoSplats'
import { useCasinoHallSettings, type CasinoHallSettings } from './casinoHallSettings'

export const CASINO_BACKGROUND = { splat: '#12060f', classic: '#35172a' } as const
const noop = () => {}
const DEALER_POSITION: [number, number, number] = [0.3, 1.225, -1.28]

/** Positions of the two game stations, shared by RoomStage's camera shots. */
export const CASINO_STATIONS = {
  machine: { position: [-2.45, 0, -1.07] as [number, number, number], rotation: [0, 0.15, 0] as [number, number, number] },
  roulette: { position: [1.3, 0, -0.36] as [number, number, number], rotation: [0, -0.17, 0] as [number, number, number] },
}

function CasinoGames({ game, number, settings }: { game: CasinoGame; number?: number; settings: CasinoHallSettings }) {
  const { station, select, symbols, spinning, rolling, disabled, spin, wagers, placeRouletteBet, spinRoulette } = game
  const atMachine = station === 'machine'
  const atRoulette = station === 'roulette'
  return <>
    <CasinoStation {...CASINO_STATIONS.machine} active={atMachine} onPick={() => select('machine')}>
      <SplatSlotMachine symbols={symbols} spinning={spinning} holds={game.holds ?? [false, false, false]}
        canHold={atMachine && Boolean(game.canHold) && !spinning} toggleHold={atMachine ? game.toggleHold : undefined}
        onLever={atMachine ? spin : undefined} leverDisabled={disabled} result={game.result} shape={settings.splatShape} />
      <PayTableSign position={[-1.25, 0, 0.12]} rotation={[0, 0.38, 0]} />
    </CasinoStation>
    <CasinoStation {...CASINO_STATIONS.roulette} active={atRoulette} onPick={() => select('roulette')}>
      <SplatRouletteTable number={number} rolling={rolling} onSpin={atRoulette ? spinRoulette : undefined} shape={settings.splatShape}
        felt={<RouletteFelt wagers={atRoulette ? wagers : []} onPlace={atRoulette ? placeRouletteBet : undefined} />} />
      <Suspense fallback={null}>{settings.dealer === 'depth'
        ? <CasinoDealer position={DEALER_POSITION} height={2.45} />
        : <CasinoDealerSplat position={DEALER_POSITION} height={2.45} square={settings.splatShape === 'square'} />}</Suspense>
    </CasinoStation>
  </>
}

/** A still demo game for previews that have no player behind them. */
export const previewCasinoGame: CasinoGame = {
  station: null, select: noop, symbols: initialSlotSymbols, spinning: false, rolling: false, disabled: true, spin: noop, wagers: [],
}

export function CasinoRoom({ game, number, settings: override }: { game: CasinoGame; number?: number; settings?: CasinoHallSettings }) {
  const saved = useCasinoHallSettings()
  const settings = override ?? saved
  const tuning = settings[settings.style]
  const art = `${import.meta.env.BASE_URL}cards/market/`
  return <>
    {settings.style === 'classic' && <fog attach="fog" args={['#211622', 12, 24]} />}
    <CasinoLayer layers={[HALL_LAYER]}>
      <Suspense fallback={null}>
        {settings.style === 'classic' ? <CasinoShell art={art} /> : <SplatHall shape={settings.splatShape} />}
      </Suspense>
    </CasinoLayer>
    <CasinoLayer layers={[GAMES_LAYER]}>
      <CasinoGames game={game} number={number} settings={settings} />
    </CasinoLayer>
    <CasinoPixelLayers hall={tuning.hall} games={tuning.games} background={CASINO_BACKGROUND[settings.style]} />
  </>
}
