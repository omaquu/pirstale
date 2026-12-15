import { createPracticeRaid } from '../cards/practice'
import type { PracticeTable } from '../cards/card'

// Standalone OBS rehearsal: no subscription, user profiles, storage or admin calls.
export function startShowcase(onTable: (table: PracticeTable) => void, first: string | null) {
  const rotation = ['minotaur','kalma'] as const
  let index = first === 'kalma' ? 1 : 0
  let timer = 0
  let active = true
  async function begin() {
    const engine = createPracticeRaid(true)
    const id = rotation[index]
    index = (index+1)%rotation.length
    async function advance(start: boolean) {
      if (!active) return
      try {
        const table = start ? await engine.start(id,12,false,undefined,'clear') : await engine.snapshot()
        if (!active) return
        const round = table?.round
        if (!table || !round || round.bossId !== id || round.phase === 'IDLE') {
          timer = window.setTimeout(begin, 800)
          return
        }
        onTable(table)
        const delay = Math.max(100, round.phaseEndsAt-Date.now()+40)
        timer = window.setTimeout(round.phase==='REWARD' ? begin : () => advance(false), delay)
      } catch (error) {
        console.error('Näytösraidi keskeytyi',error)
        if (active) timer = window.setTimeout(begin, 5000)
      }
    }
    await advance(true)
  }
  void begin()
  return () => {active=false; window.clearTimeout(timer)}
}
