import { useEffect, useMemo, useRef, useState } from 'react'
import { assembleCard } from '../../cards/card'
import { starterDraft } from '../../cards/equipment.mjs'
import { lilithHero, starterHero } from '../../cards/heroes.mjs'
import { TABLE_SLOT_COUNT } from '../formation'
import type { DamagePopup, TableCardSlot } from '../RaidScene'
import { ikiHits, type IkiMove, type IkiTrial } from './rig'

const middle = Math.floor((TABLE_SLOT_COUNT - 1) / 2)
export const IKI_LOCAL_SLOT = middle
const damageByMove = { dive: 18, sweep: 15, attack: 23, bite: 28, intro: 0 }
const sampleCrew = Array.from({ length: TABLE_SLOT_COUNT }, (_, index) => {
  const draft = {
    ...starterDraft,
    player: `Pelaaja ${index + 1}`,
    hero: index % 2 ? lilithHero : starterHero,
    weapon: ['blade', 'bow', 'shield', 'wand', 'relic'][index % 5],
  }
  const card = assembleCard(draft)
  return {
    id: `iki-player-${index + 1}`, draft, card, hp: card.condition.hp, maxHp: card.condition.maximum,
    wear: 0, ult: 0, seed: index + 1, keepVisible: true,
  } satisfies TableCardSlot
})

export function useIkiTrial(enabled: boolean, localSlot: TableCardSlot) {
  const [trial, setTrial] = useState<IkiTrial>()
  const [hits, setHits] = useState<Record<number, { total: number; at: number }>>({})
  const [popups, setPopups] = useState<DamagePopup[]>([])
  const [hitCount, setHitCount] = useState(0)
  const nextTarget = useRef(middle)
  useEffect(() => {
    if (!enabled || !trial) return
    const damage = damageByMove[trial.move]
    const timeouts: number[] = []
    for (const { index, ms, position } of ikiHits(trial.move, trial.targetIndex)) {
      timeouts.push(window.setTimeout(() => {
        const now = performance.now()
        const id = `iki-hit-${trial.at}-${index}`
        setHits(previous => ({ ...previous, [index]: { total: (previous[index]?.total ?? 0) + damage, at: now } }))
        setHitCount(count => count + 1)
        setPopups(previous => [...previous, {
          id, damage, position: [position[0], position[1] + .98, position[2]],
        }])
        timeouts.push(window.setTimeout(() => setPopups(previous => previous.filter(popup => popup.id !== id)), 2200))
      }, Math.max(0, trial.at + ms - performance.now())))
    }
    return () => timeouts.forEach(window.clearTimeout)
  }, [enabled, trial])

  const slots = useMemo(() => sampleCrew.map((sample, index): TableCardSlot => {
    const slot = index === middle ? localSlot : sample
    const hit = hits[index]
    return hit ? { ...slot, hp: Math.max(0, slot.hp - hit.total), hitAt: hit.at, fallen: slot.hp <= hit.total } : slot
  }), [hits, localSlot])
  return {
    trial, slots, popups, hitCount,
    play(move: IkiMove) {
      setPopups([])
      setHitCount(0)
      const targetIndex = move === 'attack' || move === 'bite'
        ? Array.from({ length: slots.length }, (_, offset) => (nextTarget.current + offset) % slots.length)
          .find(index => slots[index].hp > 0) : undefined
      if (targetIndex !== undefined) nextTarget.current = (targetIndex + 3) % slots.length
      setTrial({ move, at: performance.now(), targetIndex })
    },
    reset() {
      nextTarget.current = middle
      setTrial(undefined)
      setHits({})
      setPopups([])
      setHitCount(0)
    },
  }
}
