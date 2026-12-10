// The Casino room: a Gaussian-splat hall (or the old mesh hall as a backup) behind the game
// machines. Both go through the project's pixel-art pipeline: the hall uses the Dev settings' table
// values and the machines the main pixel values, from a render profile of each hall's own.
// Everything with text (pay table, machine buttons, roulette felt) stays outside the pipeline so it is sharp.
import { Suspense, useEffect, useRef } from 'react'
import { ArenaArtLayer } from '../../overlay/ArenaArtLayer'
import { getArenaRenderProfile, setArenaRenderProfile, useRenderSetting } from '../../overlay/devRenderSettings'
import { CasinoShell } from '../CasinoStage'
import { CasinoStation, type CasinoGame } from '../CasinoControls'
import { RouletteFelt } from '../RouletteFelt'
import { initialSlotSymbols } from '../slotMachine.mjs'
import { CasinoDealerSplat, DEALER_PORTRAITS } from './CasinoDealerSplat'
import { CAT_RIG, CasinoRigDealer, GOTH_RIG } from './CasinoRigDealer'
import { CasinoMachineControls } from './CasinoMachineControls'
import { CasinoCoins } from './CasinoCoins'
import { CasinoShadows } from './CasinoShadows'
import { CASINO_STATIONS } from './casinoStations'
import { PayTableSign } from './PayTableSign'
import { SplatHall, SplatRouletteTable, SplatSlotMachine } from './CasinoSplats'
import { useCasinoHallSettings, type CasinoHallSettings, type CasinoHallStyle } from './casinoHallSettings'

export const CASINO_BACKGROUND = { splat: '#12060f', classic: '#35172a' } as const
const noop = () => {}
const DEALER_POSITION: [number, number, number] = [0.3, 1.225, -1.28]
/** The rigged dealers stand on the floor; the Perusasu body is 1.76 m, scaled to the hall's 2.45 m dealer. */
const RIG_DEALER_POSITION: [number, number, number] = [0.3, 0, -1.28]
const RIG_DEALER_SCALE = 2.45 / 1.76

export { CASINO_STATIONS } from './casinoStations'

/** Lights for meshes inside an art layer, which renders its own scene. */
function CasinoLights({ classic }: { classic: boolean }) {
  // The old hall's meshes follow the Dev settings' light too, relative to the profile defaults.
  const key = useRenderSetting('keyIntensity')
  const ambient = useRenderSetting('ambientFill')
  const azimuth = useRenderSetting('lightAzimuth') * Math.PI / 180
  const elevation = useRenderSetting('lightElevation') * Math.PI / 180
  const spread = Math.cos(elevation) * 6
  const side = useRenderSetting('streetLights')
  return <>
    <ambientLight intensity={(classic ? 1.1 : 1.3) * ambient / 0.95} />
    <directionalLight position={[spread * Math.sin(azimuth), 6 * Math.sin(elevation), spread * Math.cos(azimuth)]}
      intensity={(classic ? 2.1 : 2.4) * key / 1.05} />
    <pointLight position={[-2, 2, -1]} color="#f0ae76" intensity={12 * side} distance={6} />
    {classic && <pointLight position={[3.3, 2.7, -2]} color="#c999ef" intensity={8 * side} distance={8} />}
  </>
}

function CasinoGames({ game, number }: { game: CasinoGame; number?: number }) {
  const shape = useRenderSetting('splatShape')
  const { station, select, symbols, spinning, rolling, spinRoulette } = game
  const atMachine = station === 'machine'
  const atRoulette = station === 'roulette'
  return <>
    <CasinoStation {...CASINO_STATIONS.machine} active={atMachine} onPick={() => select('machine')}>
      <SplatSlotMachine symbols={symbols} spinning={spinning} holds={game.holds ?? [false, false, false]}
        doubling={game.doubling} doubleReel={game.doubleReel} result={game.result} shape={shape} />
    </CasinoStation>
    <CasinoStation {...CASINO_STATIONS.roulette} active={atRoulette} onPick={() => select('roulette')}>
      <SplatRouletteTable number={number} rolling={rolling} onSpin={atRoulette ? spinRoulette : undefined} shape={shape} />
    </CasinoStation>
  </>
}

/** The roulette dealer, in a pixel layer of its own so the Dev settings can pixelate it apart from the machines. */
function CasinoDealer({ game, settings, onDealerPose }: {
  game: CasinoGame; settings: CasinoHallSettings; onDealerPose?: (pose: Float32Array) => void
}) {
  const shape = useRenderSetting('splatShape')
  const { position, rotation } = CASINO_STATIONS.roulette
  return <group position={position} rotation={rotation}>
    <Suspense fallback={null}>{settings.dealer === 'goth-rig' || settings.dealer === 'cat-rig'
      ? <CasinoRigDealer spec={settings.dealer === 'cat-rig' ? CAT_RIG : GOTH_RIG} position={RIG_DEALER_POSITION} scale={RIG_DEALER_SCALE}
        greet={game.station === 'roulette'} spinning={game.rolling} onPose={onDealerPose} />
      : <CasinoDealerSplat position={DEALER_POSITION} height={2.45} square={shape === 'square'} spinning={game.rolling}
        portrait={DEALER_PORTRAITS[settings.dealer]} volume={settings.dealer !== 'vampire' && settings.dealer !== 'goth-flat'} />}</Suspense>
  </group>
}

/** A still demo game for previews that have no player behind them. */
export const previewCasinoGame: CasinoGame = {
  station: null, select: noop, symbols: initialSlotSymbols, spinning: false, rolling: false, disabled: true, spin: noop, wagers: [],
}

/** Everything with text, drawn sharp in the main scene: the pay table, the machine's buttons and the roulette felt. */
function CasinoSharpParts({ game }: { game: CasinoGame }) {
  const atMachine = game.station === 'machine'
  const atRoulette = game.station === 'roulette'
  return <>
    <CasinoStation {...CASINO_STATIONS.machine} active={atMachine} onPick={() => game.select('machine')}>
      <PayTableSign position={[-1.25, 0, 0.12]} rotation={[0, 0.38, 0]} />
      <CasinoMachineControls game={game} active={atMachine} />
    </CasinoStation>
    <CasinoStation {...CASINO_STATIONS.roulette} active={atRoulette} onPick={() => game.select('roulette')}>
      <RouletteFelt wagers={atRoulette ? game.wagers : []} onPlace={atRoulette ? game.placeRouletteBet : undefined} />
      {game.balance !== undefined && <CasinoCoins balance={game.balance} win={game.rouletteWin} />}
    </CasinoStation>
  </>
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
  const dealerPose = useRef<Float32Array>(undefined)
  const rigged = settings.dealer === 'goth-rig' || settings.dealer === 'cat-rig'
  return <>
    <color attach="background" args={[CASINO_BACKGROUND[settings.style]]} />
    <CasinoShadows dealerPose={dealerPose} dealer={rigged ? { position: RIG_DEALER_POSITION, scale: RIG_DEALER_SCALE } : undefined} />
    {classic && <fog attach="fog" args={['#211622', 12, 24]} />}
    <ArenaArtLayer kind="table" renderOrder={1} solidSurface>
      <CasinoLights classic={classic} />
      <Suspense fallback={null}>{classic ? <CasinoShell art={art} /> : <SplatHall shape={shape} />}</Suspense>
    </ArenaArtLayer>
    <ArenaArtLayer kind="boss" renderOrder={4}>
      <CasinoLights classic={classic} />
      <CasinoGames game={game} number={number} />
    </ArenaArtLayer>
    <ArenaArtLayer kind="dealer" renderOrder={5}>
      <CasinoLights classic={classic} />
      <CasinoDealer game={game} settings={settings} onDealerPose={pose => { dealerPose.current = pose }} />
    </ArenaArtLayer>
    <CasinoSharpParts game={game} />
  </>
}
