// The Casino room: a Gaussian-splat hall (or the old mesh hall as a backup) behind the game
// machines. Both go through the project's pixel-art pipeline: the hall uses the Dev settings' table
// values and the machines the main pixel values, from a render profile of each hall's own.
// Everything with text (pay table, machine buttons, roulette felt) stays outside the pipeline so it is sharp.
import { Suspense, useEffect } from 'react'
import { ArenaArtLayer } from '../../overlay/ArenaArtLayer'
import { getArenaRenderProfile, setArenaRenderProfile, useRenderSetting } from '../../overlay/devRenderSettings'
import { CasinoShell } from '../CasinoStage'
import { CasinoStation, type CasinoGame } from '../CasinoControls'
import { RouletteFelt, RouletteFeltBase } from '../RouletteFelt'
import { initialSlotSymbols } from '../slotMachine.mjs'
import { DEALER_PORTRAITS } from './CasinoDealerSplat'
import { CasinoDepthDealer } from './CasinoDepthDealer'
import { CasinoMachineControls } from './CasinoMachineControls'
import { CasinoCoins } from './CasinoCoins'
import { CasinoShadows } from './CasinoShadows'
import { CASINO_STATIONS } from './casinoStations'
import { PayTableSign } from './PayTableSign'
import { setCasinoMusic, setReelsTurning, setRouletteRolling, stopCasinoOnlyMusic } from './casinoSounds'
import { SplatHall, SplatRouletteTable, SplatSlotMachine } from './CasinoSplats'
import { SplatClawMachine, SplatWheelOfFortune } from './ArcadeSplats'
import { useCasinoHallSettings, type CasinoHallSettings, type CasinoHallStyle } from './casinoHallSettings'

export const CASINO_BACKGROUND = { splat: '#12060f', classic: '#35172a' } as const
const noop = () => {}
const DEALER_POSITION: [number, number, number] = [0.3, 1.225, -1.28]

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

/** Quiet 8-bit background music: the hall loop, or the Onnenpotti tune at the machine. */
function CasinoMusic({ station, gamble }: { station: CasinoGame['station']; gamble: boolean }) {
  // The tuplaus music plays for as long as a win can be doubled, not only while the gamble reel runs.
  useEffect(() => { setCasinoMusic(station === 'machine' ? gamble ? 'double' : 'machine' : 'hall') }, [station, gamble])
  useEffect(() => () => {
    stopCasinoOnlyMusic()
    setReelsTurning(false)
    setRouletteRolling(false)
  }, [])
  return null
}

function CasinoGames({ game, number }: { game: CasinoGame; number?: number }) {
  const shape = useRenderSetting('splatShape')
  const { station, select, symbols, spinning, rolling, spinRoulette } = game
  const atMachine = station === 'machine'
  const atRoulette = station === 'roulette'
  const atClaw = station === 'claw'
  const atWheel = station === 'wheel'
  return <>
    <CasinoStation {...CASINO_STATIONS.machine} active={atMachine} onPick={() => select('machine')}>
      <SplatSlotMachine symbols={symbols} spinning={spinning && !game.onReelsStopped} holds={game.holds ?? [false, false, false]}
        doubling={game.doubling && !game.onReelsStopped} onReelsStopped={game.onReelsStopped}
        doubleReel={game.doubleReel} result={game.result} shape={shape} />
    </CasinoStation>
    <CasinoStation {...CASINO_STATIONS.roulette} active={atRoulette} onPick={() => select('roulette')}>
      <SplatRouletteTable number={number} rolling={rolling} onSpin={atRoulette ? spinRoulette : undefined} shape={shape} />
      <RouletteFeltBase />
    </CasinoStation>
    <CasinoStation {...CASINO_STATIONS.claw} active={atClaw} onPick={() => select('claw')}>
      <SplatClawMachine attempt={game.clawAttempt} shape={shape} boostMultiplier={game.boostMultiplier} onGrab={atClaw ? game.playClaw : undefined} />
    </CasinoStation>
    <CasinoStation {...CASINO_STATIONS.wheel} active={atWheel} onPick={() => select('wheel')}>
      <SplatWheelOfFortune spin={game.wheelSpin} shape={shape} boostMultiplier={game.boostMultiplier} onSpin={atWheel ? game.spinWheel : undefined} />
    </CasinoStation>
  </>
}

/** The roulette dealer, in a pixel layer of its own so the Dev settings can pixelate it apart from the machines. */
function CasinoDealer({ game, settings }: { game: CasinoGame; settings: CasinoHallSettings }) {
  const { position, rotation } = CASINO_STATIONS.roulette
  return <group position={position} rotation={rotation}>
    <Suspense fallback={null}>
      <CasinoDepthDealer portrait={DEALER_PORTRAITS[settings.dealer]} position={DEALER_POSITION} height={2.45} spinning={game.rolling} />
    </Suspense>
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
  return <>
    <color attach="background" args={[CASINO_BACKGROUND[settings.style]]} />
    <CasinoShadows />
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
      <CasinoDealer game={game} settings={settings} />
    </ArenaArtLayer>
    <CasinoSharpParts game={game} />
    <CasinoMusic station={game.station} gamble={Boolean(game.doubling || game.canDouble)} />
  </>
}
