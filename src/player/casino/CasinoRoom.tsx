// The Casino room: a Gaussian-splat hall (or the old mesh hall as a backup) behind the game
// machines. Both go through the project's pixel-art pipeline: the hall uses the Dev settings' table
// values and the machines the main pixel values, from a render profile of each hall's own.
// The pay table stays outside the pipeline so its text is sharp.
import { Suspense, useEffect } from 'react'
import { ArenaArtLayer } from '../../overlay/ArenaArtLayer'
import { getArenaRenderProfile, setArenaRenderProfile, useRenderSetting } from '../../overlay/devRenderSettings'
import { CasinoShell } from '../CasinoStage'
import { CasinoStation, type CasinoGame } from '../CasinoControls'
import { RouletteFelt } from '../RouletteFelt'
import { initialSlotSymbols } from '../slotMachine.mjs'
import { CasinoDealer } from './CasinoDealer'
import { CasinoDealerSplat } from './CasinoDealerSplat'
import { PayTableSign } from './PayTableSign'
import { SplatHall, SplatRouletteTable, SplatSlotMachine } from './CasinoSplats'
import { useCasinoHallSettings, type CasinoHallSettings, type CasinoHallStyle } from './casinoHallSettings'

export const CASINO_BACKGROUND = { splat: '#12060f', classic: '#35172a' } as const
const noop = () => {}
const DEALER_POSITION: [number, number, number] = [0.3, 1.225, -1.28]

/** Positions of the two game stations, shared by RoomStage's camera shots. */
export const CASINO_STATIONS = {
  machine: { position: [-2.45, 0, -1.07] as [number, number, number], rotation: [0, 0.15, 0] as [number, number, number] },
  roulette: { position: [1.3, 0, -0.36] as [number, number, number], rotation: [0, -0.17, 0] as [number, number, number] },
}

/** Lights for meshes inside an art layer, which renders its own scene. */
function CasinoLights({ classic }: { classic: boolean }) {
  return <>
    <ambientLight intensity={classic ? 1.1 : 1.3} />
    <directionalLight position={[2, 4, 5]} intensity={classic ? 2.1 : 2.4} />
    <pointLight position={[-2, 2, -1]} color="#f0ae76" intensity={12} distance={6} />
    {classic && <pointLight position={[3.3, 2.7, -2]} color="#c999ef" intensity={8} distance={8} />}
  </>
}

function CasinoGames({ game, number, settings }: { game: CasinoGame; number?: number; settings: CasinoHallSettings }) {
  const shape = useRenderSetting('splatShape')
  const { station, select, symbols, spinning, rolling, disabled, spin, wagers, placeRouletteBet, spinRoulette } = game
  const atMachine = station === 'machine'
  const atRoulette = station === 'roulette'
  return <>
    <CasinoStation {...CASINO_STATIONS.machine} active={atMachine} onPick={() => select('machine')}>
      <SplatSlotMachine symbols={symbols} spinning={spinning} holds={game.holds ?? [false, false, false]}
        canHold={atMachine && Boolean(game.canHold) && !spinning} toggleHold={atMachine ? game.toggleHold : undefined}
        onLever={atMachine ? spin : undefined} leverDisabled={disabled} result={game.result} shape={shape} />
    </CasinoStation>
    <CasinoStation {...CASINO_STATIONS.roulette} active={atRoulette} onPick={() => select('roulette')}>
      <SplatRouletteTable number={number} rolling={rolling} onSpin={atRoulette ? spinRoulette : undefined} shape={shape}
        felt={<RouletteFelt wagers={atRoulette ? wagers : []} onPlace={atRoulette ? placeRouletteBet : undefined} />} />
      <Suspense fallback={null}>{settings.dealer === 'depth'
        ? <CasinoDealer position={DEALER_POSITION} height={2.45} />
        : <CasinoDealerSplat position={DEALER_POSITION} height={2.45} square={shape === 'square'} />}</Suspense>
    </CasinoStation>
  </>
}

/** A still demo game for previews that have no player behind them. */
export const previewCasinoGame: CasinoGame = {
  station: null, select: noop, symbols: initialSlotSymbols, spinning: false, rolling: false, disabled: true, spin: noop, wagers: [],
}

/** The pay table, drawn sharp in the main scene at the machine station. */
function CasinoPayTable({ active, onPick }: { active: boolean; onPick: () => void }) {
  return <CasinoStation {...CASINO_STATIONS.machine} active={active} onPick={onPick}>
    <PayTableSign position={[-1.25, 0, 0.12]} rotation={[0, 0.38, 0]} />
  </CasinoStation>
}

/** Point the Dev settings at the hall's own render profile while the Casino is open. */
function useCasinoRenderProfile(style: CasinoHallStyle) {
  useEffect(() => {
    const previous = getArenaRenderProfile()
    setArenaRenderProfile(style === 'classic' ? 'casino-classic' : 'casino')
    return () => setArenaRenderProfile(previous)
  }, [style])
}

export function CasinoRoom({ game, number, settings: override }: { game: CasinoGame; number?: number; settings?: CasinoHallSettings }) {
  const saved = useCasinoHallSettings()
  const settings = override ?? saved
  const classic = settings.style === 'classic'
  useCasinoRenderProfile(settings.style)
  const shape = useRenderSetting('splatShape')
  const art = `${import.meta.env.BASE_URL}cards/market/`
  return <>
    <color attach="background" args={[CASINO_BACKGROUND[settings.style]]} />
    {classic && <fog attach="fog" args={['#211622', 12, 24]} />}
    <ArenaArtLayer kind="table" renderOrder={1} solidSurface>
      <CasinoLights classic={classic} />
      <Suspense fallback={null}>{classic ? <CasinoShell art={art} /> : <SplatHall shape={shape} />}</Suspense>
    </ArenaArtLayer>
    <ArenaArtLayer kind="boss" renderOrder={4}>
      <CasinoLights classic={classic} />
      <CasinoGames game={game} number={number} settings={settings} />
    </ArenaArtLayer>
    <CasinoPayTable active={game.station === 'machine'} onPick={() => game.select('machine')} />
  </>
}
