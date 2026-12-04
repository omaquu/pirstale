import type { BattleEvent } from '../cards/card'

const faces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']

export function InitiativeDice({ event, age, boss }: { event: BattleEvent; age: number; boss: string }) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const rolling = !reduced && age < 660
  const face = rolling ? 1 + Math.floor(Math.max(0, age) / 95) % 6 : event.roll ?? 1
  return (
    <span className="initiative-dice">
      <span className="initiative-die" aria-hidden="true">{faces[face - 1]}</span>
      {rolling ? 'Arvotaan aloittajaa' : `${event.roll}/6 · ${event.startingSide === 'boss' ? `${boss} aloittaa` : 'Pelaajat aloittavat'}`}
    </span>
  )
}
