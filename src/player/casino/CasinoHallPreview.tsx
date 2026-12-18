// Test table preview of the player Casino hall. The hall and the game machines are tuned with the
// project's own Dev settings (the hall with the table values, the machines with the main pixel values),
// in a render profile of each hall's own. The hall, the dealer and the settings can be saved for every
// player from here; the admin panel's demo table opens this same view.
import { useEffect, useRef, useState } from 'react'
import { setWorkshopAdminAccess, subscribeTable, tableUrl, workshopFetch } from '../../cards/practice'
import { DevRenderPanel, DevSection } from '../../overlay/DevRenderPanel'
import { readCasinoRenderProfileChanges, saveDevRenderSettings } from '../../overlay/devRenderSettings'
import { RoomStage } from '../RoomStage'
import type { CasinoGame, Station } from '../CasinoControls'
import { rouletteWheelOrder } from '../roulette.mjs'
import { activeSlotMultiplier, canHoldAfter, doubleOfferAfter, effectiveSlotOdds, holdChance, resolveDouble, initialSlotSymbols, randomLosingSymbols, resolveHeldSpin, resolveSlotSpin, type SlotSymbol } from '../slotMachine.mjs'
import { rollClawAttempt, spinWheelOfFortune } from '../arcadeMachines.mjs'
import type { ClawAttemptVisual, WheelSpinVisual } from './ArcadeSplats'
import { updateCasinoHallSettings, useCasinoHallSettings, useCasinoSlotConfig, type CasinoDealerStyle, type CasinoHallStyle } from './casinoHallSettings'
import '../rooms.css'
import './casino-preview.css'

const styles: [CasinoHallStyle, string][] = [['splat', 'Uusi Gaussian-splattisali'], ['classic', 'Vanha pelisali (backup)']]
const dealers: [CasinoDealerStyle, string][] = [
  ['goth', 'Goth-diileri (Animoitu WebM)'], ['goth-chip', 'Goth-diileri pelimerkillä'], ['cat', 'Kissanainen'], ['vampire', 'Vampire-diileri'],
]

/** Save the hall, the dealer and both halls' Dev settings for every player. Needs admin access. */
async function saveCasinoForPlayers(style: CasinoHallStyle, dealer: CasinoDealerStyle) {
  saveDevRenderSettings()
  const casino = { style, dealer, render: Object.fromEntries((['casino', 'casino-classic', 'auction', 'vault', 'shop'] as const).map(profile => [profile, readCasinoRenderProfileChanges(profile)])) }
  try {
    const res = await workshopFetch('?admin_rules=1', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ casino }),
    })
    if (res.ok) return { message: 'Asetukset tallennettiin kaikille pelaajille.' }
    if (res.status === 413) return { message: 'Tallennus on liian suuri palvelimelle. Päivitä HP705 uusimpaan versioon.' }
    if (res.status === 403 || res.status === 401) return { message: 'Tallennus vaatii voimassa olevan ylläpitoavaimen.', needsAccess: true }
    return { message: `Tallennus epäonnistui (${res.status}).` }
  } catch {
    return { message: 'Tallennus ei onnistunut. Tarkista yhteys ja yritä uudelleen.' }
  }
}

export function RoomSettingsSave({ label }: { label: string }) {
  const settings = useCasinoHallSettings()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Awaited<ReturnType<typeof saveCasinoForPlayers>>>()
  const save = async () => {
    setBusy(true)
    setResult(await saveCasinoForPlayers(settings.style, settings.dealer))
    setBusy(false)
  }
  return <>
    {result?.needsAccess ? (
      <form className="casino-dev-auth" onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const token = new FormData(form).get('access')
        if (typeof token !== 'string' || !token.trim()) return
        setWorkshopAdminAccess(token)
        form.reset()
        void save()
      }}>
        <label className="dev-slider-row">
          <span>Ylläpitoavain · {new URL(tableUrl, location.origin).host}</span>
          <input type="password" name="access" autoComplete="current-password" required />
        </label>
        <button type="submit" className="dev-save-btn" disabled={busy}>
          {busy ? 'Tallennetaan…' : 'Tallenna ylläpitoavaimella'}
        </button>
      </form>
    ) : (
      <button type="button" className="dev-save-btn" disabled={busy} onClick={() => void save()}>
        {busy ? 'Tallennetaan…' : label}
      </button>
    )}
    {result && <p className="casino-dev-note" role="status">{result.message}</p>}
  </>
}

function CasinoDevSection() {
  const settings = useCasinoHallSettings()
  const [open, setOpen] = useState(true)
  return <DevSection title="Pelisali & diileri" open={open} onToggle={() => setOpen(value => !value)}>
    <div className="casino-dev-label">Pelisali</div>
    {styles.map(([id, label]) => <label key={id} className="dev-check">
      <input type="radio" name="casino-hall-style" checked={settings.style === id}
        onChange={() => updateCasinoHallSettings({ style: id })} /> {label}
    </label>)}
    <div className="casino-dev-label">Rulettidiileri</div>
    {dealers.map(([id, label]) => <label key={id} className="dev-check">
      <input type="radio" name="casino-dealer" checked={settings.dealer === id}
        onChange={() => updateCasinoHallSettings({ dealer: id })} /> {label}
    </label>)}
    <p className="casino-dev-note">Kummallakin salilla on omat säätönsä. Pelisali käyttää Pöytä-säätöjä, pelikoneet, ruletti ja diileri pikselirasterin säätöjä. Voittotaulua ei pikselöidä.</p>
    <RoomSettingsSave label="Tallenna pelisali kaikille pelaajille" />
  </DevSection>
}

function useDemoCasino(station: Station | null, select: (station: Station | null) => void) {
  const [symbols, setSymbols] = useState<SlotSymbol[]>(initialSlotSymbols)
  const [spinning, setSpinning] = useState(false)
  const [holds, setHolds] = useState([false, false, false])
  const [holdable, setHoldable] = useState(false)
  const [result, setResult] = useState<{ prize: string; at: number }>()
  const [offer, setOffer] = useState<{ cents: number; rounds: number } | null>(null)
  const [doubling, setDoubling] = useState(false)
  const [doubleReel, setDoubleReel] = useState<'x2' | 'miss'>()
  const [rolling, setRolling] = useState(false)
  const [number, setNumber] = useState<number>()
  const [chips, setChips] = useState<string[]>([])
  // Demo gold for the coin stacks beside the roulette table.
  const [balance, setBalance] = useState(23.5)
  const [rouletteWin, setRouletteWin] = useState<{ gold: number; at: number }>()
  const [clawAttempt, setClawAttempt] = useState<ClawAttemptVisual | null>(null)
  const [wheelSpin, setWheelSpin] = useState<WheelSpinVisual | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), [])
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }

  const triggerDemoClaw = (forceGrab?: boolean) => {
    const startedAt = Date.now()
    const outcome = forceGrab === true
      ? { grabbed: true, reward: { kind: 'usvavala' as const, packId: 'usvavala', label: 'Usvavala-pakka' } }
      : forceGrab === false
        ? { grabbed: false, reward: null }
        : rollClawAttempt(undefined)
    const id = `demo-claw-${startedAt}`
    setClawAttempt({
      id,
      startedAt,
      revealAt: startedAt + 4200,
      endsAt: startedAt + 6800,
      grabbed: outcome.grabbed,
      reward: outcome.reward as ClawAttemptVisual['reward'],
      targetX: Math.round(((Math.random() - 0.5) * 0.6) * 100) / 100,
      targetZ: Math.round(((Math.random() - 0.5) * 0.36) * 100) / 100,
    })
    later(() => setClawAttempt(cur => cur?.id === id ? null : cur), 7200)
  }

  const triggerDemoWheel = (forceJackpot?: boolean) => {
    const startedAt = Date.now()
    const rolled = forceJackpot
      ? { sectorIndex: 11, multiplier: 10, label: '10×', shortLabel: 'SUPER 10×', jackpot: true, betCents: 200, payoutCents: 2000 }
      : spinWheelOfFortune(100)
    const id = `demo-wheel-${startedAt}`
    setWheelSpin({
      id,
      startedAt,
      revealAt: startedAt + 4600,
      endsAt: startedAt + 7400,
      ...rolled,
    })
    later(() => setWheelSpin(cur => cur?.id === id ? null : cur), 7800)
  }

  const slotConfig = useCasinoSlotConfig()
  const holding = holdable && holds.some(Boolean)
  const spin = () => {
    if (spinning) return
    setSpinning(true)
    later(() => {
      const boost = activeSlotMultiplier(slotConfig.slotBoost, Date.now(), slotConfig.lastRaidWinAt)
      const activeOdds = effectiveSlotOdds(slotConfig.slotOdds, boost.multiplier)
      const roll = Math.random() * 100
      const outcome = holding
        ? resolveHeldSpin(roll, symbols, holds, Math.random, true, true, true, boost.multiplier, activeOdds)
        : resolveSlotSpin(roll, true, true, true, activeOdds)
      const shown = !holding && outcome.prize === 'loss' ? randomLosingSymbols(Math.random) : outcome.symbols
      setSymbols(shown)
      setHoldable(canHoldAfter(outcome))
      setHolds([false, false, false])
      setResult({ prize: outcome.prize, at: performance.now() })
      setOffer(doubleOfferAfter(outcome))
      setDoubleReel(undefined)
      setSpinning(false)
    }, 1250)
  }
  const game: CasinoGame = {
    station, select, symbols, spinning, rolling, disabled: spinning, spin,
    wagers: Object.entries(chips.reduce<Record<string, number>>((all, id) => ({ ...all, [id]: (all[id] ?? 0) + 1 }), {})).map(([id, units]) => ({ id, units })),
    placeRouletteBet: rolling ? undefined : id => setChips(current => [...current, id].slice(-12)),
    spinRoulette: rolling ? undefined : () => {
      setRolling(true)
      // The demo always pays, so the payout effect can be reviewed: 1–3 chips' worth at 35:1 or even money.
      const gold = chips.length ? chips.length * (Math.random() < 0.3 ? 36 : 2) : 12
      setBalance(current => current - chips.length)
      later(() => {
        setNumber(rouletteWheelOrder[Math.floor(Math.random() * rouletteWheelOrder.length)])
        setChips([])
        setRolling(false)
        setBalance(current => current + gold)
        setRouletteWin({ gold, at: performance.now() })
      }, 1600)
    },
    holds: holdable ? holds : [false, false, false],
    canHold: holdable && !spinning,
    toggleHold: reel => setHolds(current => {
      const next = current.map((held, index) => index === reel ? !held : held)
      return next.filter(Boolean).length > 2 ? current : next
    }),
    result,
    canDouble: Boolean(offer) && !doubling && !spinning, doubleStake: offer ? offer.cents / 100 : undefined, doubling, doubleReel,
    double: () => {
      if (!offer || doubling) return
      setDoubling(true)
      later(() => {
        const gamble = resolveDouble(offer, Math.random)
        setDoubleReel(gamble.reel)
        setOffer(gamble.next)
        setResult({ prize: gamble.won ? 'gold' : 'loss', at: performance.now() })
        setDoubling(false)
      }, 1250)
    },
    balance, rouletteWin,
    clawAttempt, playClaw: () => triggerDemoClaw(),
    wheelSpin, spinWheel: () => triggerDemoWheel(false),
  }
  return { game, number, holding, odds: holding ? holdChance(symbols, holds) : undefined, triggerDemoClaw, triggerDemoWheel }
}

export default function CasinoHallPreview({ onClose, initialStation = null }: { onClose: () => void; initialStation?: Station | null }) {
  const [station, setStation] = useState<Station | null>(initialStation)
  const [dealerShot, setDealerShot] = useState(false)
  useEffect(() => subscribeTable(() => {}, () => {}), [])
  const { game, number, holding, odds, triggerDemoClaw, triggerDemoWheel } = useDemoCasino(station, setStation)
  return <div className="casino-preview">
    <div className="casino-preview-stage">
      <RoomStage room="slots" shot={dealerShot ? 'dealer' : station ?? 'hall'} casino={game} number={number} />
    </div>
    <DevRenderPanel arena initialOpen casino={<CasinoDevSection />} />
    <aside className="casino-preview-panel">
      <header>
        <span>Kasino · esikatselu</span>
        <button type="button" onClick={onClose}>Sulje</button>
      </header>
      <div className="casino-preview-body">
        <div className="casino-preview-row">
          {([[null, 'Sali'], ['claw', '🦾 Kourakone'], ['machine', 'Hedelmäpeli'], ['roulette', 'Ruletti'], ['wheel', '🎡 Onnenpyörä']] as const).map(([id, label]) =>
            <button key={label} type="button" aria-pressed={!dealerShot && station === id} onClick={() => { setDealerShot(false); setStation(id) }}>{label}</button>)}
          <button type="button" aria-pressed={dealerShot} onClick={() => { setStation(null); setDealerShot(true) }}>Diileri</button>
        </div>
        <div className="casino-preview-row">
          <button type="button" disabled={game.spinning} onClick={() => { setDealerShot(false); setStation('machine'); game.spin() }}>
            {holding ? 'Pyöräytä lukituin keloin' : 'Pyöräytä kone'}
          </button>
          <button type="button" disabled={!game.canDouble} onClick={() => { setDealerShot(false); setStation('machine'); game.double?.() }}>
            Tuplaa{game.doubleStake ? ` ${game.doubleStake.toLocaleString('fi-FI')}` : ''}
          </button>
          <button type="button" disabled={!game.spinRoulette} onClick={() => { setDealerShot(false); setStation('roulette'); game.placeRouletteBet?.('red'); game.spinRoulette?.() }}>Pyöräytä ruletti</button>
        </div>
        <div className="casino-preview-row">
          <button type="button" onClick={() => { setDealerShot(false); setStation('claw'); triggerDemoClaw(true) }}>🦾 Koura (Voitto)</button>
          <button type="button" onClick={() => { setDealerShot(false); setStation('claw'); triggerDemoClaw(false) }}>🦾 Koura (Lipsahdus)</button>
          <button type="button" onClick={() => { setDealerShot(false); setStation('wheel'); triggerDemoWheel(false) }}>🎡 Pyöräytä</button>
          <button type="button" onClick={() => { setDealerShot(false); setStation('wheel'); triggerDemoWheel(true) }}>✨ 10× Jätti</button>
        </div>
        <div className="casino-preview-row">
          {[0, 1, 2].map(reel => <button key={reel} type="button" aria-pressed={game.holds?.[reel]} disabled={!game.canHold}
            onClick={() => game.toggleHold?.(reel)}>{game.holds?.[reel] ? 'Lukittu' : 'Lukitse'} {reel + 1}</button>)}
        </div>
        <p className="casino-preview-note">{!game.canHold ? 'Lukitus aukeaa hävityn pyöräytyksen jälkeen.'
          : odds === undefined ? 'Lukitse 1–2 kelaa.' : `Voittomahdollisuus lukituilla keloilla ${odds} %.`}</p>
      </div>
    </aside>
  </div>
}
