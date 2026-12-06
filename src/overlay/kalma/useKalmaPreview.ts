import { useState } from 'react'
import { practiceMaxHealth } from '../../cards/equipment.mjs'
import { type KalmaTrial } from './kalmaTrial'
import type { TableCardSlot } from '../RaidScene'

const empty = () => ({
  shieldMaxHp: Math.ceil(practiceMaxHealth / 3), shieldHp: 0, shieldAt: -Infinity,
  skullsAt: -Infinity, skullTargetIndex: -1, skullHitAt: -Infinity,
  lostHp: 0, injuries: {} as Record<number, number>,
})

export function useKalmaPreview() {
  const [trial, setTrial] = useState<KalmaTrial>()
  const [combat, setCombat] = useState(empty)
  function play(next: KalmaTrial | undefined) {
    setTrial(next)
    if (!next || next.move === 'intro') { setCombat(empty()); return }
    setCombat(previous => {
      const state = { ...previous }
      if (Number.isFinite(state.skullsAt) && next.move !== 'skulls') {
        const index = state.skullTargetIndex
        state.injuries = { ...state.injuries, [index]: (state.injuries[index] ?? 0) + 5 }
        state.skullHitAt = next.at
      }
      if (next.move === 'skulls' && !Number.isFinite(state.skullsAt)) {
        state.skullsAt = next.at
        state.skullTargetIndex = next.targetIndex ?? 5
      }
      if (next.move === 'shield' && state.shieldHp <= 0) {
        state.shieldHp = state.shieldMaxHp
        state.shieldAt = next.at
      }
      return state
    })
  }
  function strike(damage: number, at: number) {
    setCombat(previous => {
      const blocked = Math.min(damage, previous.shieldHp)
      const index = previous.skullTargetIndex
      return { ...previous, shieldHp: previous.shieldHp - blocked,
        lostHp: Math.min(practiceMaxHealth, previous.lostHp + damage - blocked),
        skullHitAt: index >= 0 ? at : previous.skullHitAt,
        injuries: index >= 0 ? { ...previous.injuries, [index]: (previous.injuries[index] ?? 0) + 5 } : previous.injuries,
      }
    })
  }
  function crew(slots: TableCardSlot[]) {
    return slots.map((slot, index) => {
      const injury = combat.injuries[index] ?? 0
      if (!injury) return slot
      const hp = Math.max(0, slot.hp - injury)
      return { ...slot, hp, fallen: !hp, hitAt: combat.skullTargetIndex === index ? combat.skullHitAt : slot.hitAt }
    })
  }
  return { trial, combat, play, strike, crew, hp: practiceMaxHealth - combat.lostHp }
}
