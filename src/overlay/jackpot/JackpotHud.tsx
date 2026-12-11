// Bottom strip for the Onnenpotti raid: whose turn it is, the three fruit reels and every
// hero's result so far. It stays readable even when the camera looks straight down.
import { useEffect, useRef, useState } from 'react'
import { jackpotResultText, jackpotSymbols } from '../../cards/jackpotRaid.mjs'
import { currentTurn, isWin, reelOrder, reelPosition, reelState, type JackpotShow } from './jackpotPlayback'

const CELL = 46
const prizeIcon = { hero: '🃏', gear: '⚔️', gold: '🪙', coinRain: '🌧️🪙', loss: '💔' } as const

export function JackpotHud({ show }: { show: JackpotShow }) {
  const strips = useRef<(HTMLDivElement | null)[]>([])
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    let frame = 0
    let last = 0
    const tick = () => {
      // performance.now(), not the rAF timestamp: the show times use the same clock.
      const time = performance.now()
      strips.current.forEach((strip, reel) => {
        if (!strip) return
        const p = reelPosition(reel, show, time)
        const wrapped = ((p % reelOrder.length) + reelOrder.length) % reelOrder.length
        // The strip is listed in reverse so symbols fall downwards like the 3D drums. Three copies
        // let the window wrap without a seam; row `centre` sits on the payline.
        const centre = 2 * reelOrder.length - 1 - wrapped
        strip.style.transform = `translateY(${-centre * CELL + 12}px)`
      })
      if (time - last > 120) {
        last = time
        setNow(time)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [show])

  const turns = show.turns ?? []
  if (!turns.length) return null
  const { turn, index } = currentTurn(show, now)
  const showResult = turn && now >= turn.resultAt
  const finale = show.finaleAt !== undefined && now >= show.finaleAt
  const headline = finale
    ? show.finaleWon ? '🎉 Onnenpotti maksoi! Voitot lentävät voittajille.' : '💔 Kukaan ei voittanut tällä kertaa.'
    : turn ? `Vuorossa: ${turn.name}` : 'Onnenpotti valmistautuu…'
  const resultClass = !showResult || !turn ? 'pending' : isWin(turn.prize) ? 'win' : 'loss'

  return <div className={`jackpot-hud ${finale ? (show.finaleWon ? 'finale-win' : 'finale-loss') : resultClass}`} aria-live="polite">
    <div className="jackpot-hud-reels" role="img" aria-label={turn ? turn.symbols.map((symbol) => jackpotSymbols[symbol].name).join(', ') : 'Kelat'}>
      {[0, 1, 2].map((reel) => <div key={reel} className="jackpot-hud-reel">
        <div className="jackpot-hud-strip" ref={(el) => { strips.current[reel] = el }}>
          {[0, 1, 2].flatMap((copy) => [...reelOrder].reverse().map((symbol) => <span key={`${copy}-${symbol}`}>{jackpotSymbols[symbol].icon}</span>))}
        </div>
      </div>)}
      <i className="jackpot-hud-payline" />
    </div>
    <div className="jackpot-hud-info">
      <div className="jackpot-hud-head">
        <strong>🎰 {headline}</strong>
        {!finale && turn && <span>{index + 1}/{turns.length}</span>}
      </div>
      <div className="jackpot-hud-result">
        {finale ? '' : turn && showResult ? jackpotResultText(turn.prize, turn.gold, show.rewards) : turn ? reelState(show, now).tease ? '🤞 Viimeinen kela ratkaisee…' : 'Kelat pyörivät…' : ''}
      </div>
      <ol className="jackpot-hud-players">
        {turns.map((row, i) => {
          const done = now >= row.resultAt
          const active = i === index && !done
          return <li key={row.slotId} className={active ? 'active' : done ? isWin(row.prize) ? 'win' : 'loss' : ''}>
            <span>{done ? prizeIcon[row.prize] : active ? '🎰' : '⏳'}</span>{row.name}
          </li>
        })}
      </ol>
    </div>
  </div>
}
