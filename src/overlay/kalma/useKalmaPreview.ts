import { useRef, useState } from 'react'
import { practiceMaxHealth } from '../../cards/equipment.mjs'
import { type KalmaTrial } from './kalmaTrial'
import type { TableCardSlot } from '../RaidScene'

import { castSkulls, remainingSkulls } from '../../cards/kalmaOrbits.mjs'
import { TABLE_SLOT_COUNT } from '../formation'

const empty = () => ({
  shieldMaxHp: Math.ceil(practiceMaxHealth / 3), shieldHp: 0, shieldAt: -Infinity,
  skullsAt: -Infinity, skullTargetIndices: [] as number[], skullHitAt: -Infinity,
  lostHp: 0, injuries: {} as Record<number, number>,
})

export function useKalmaPreview() {
  const [trial, setTrial] = useState<KalmaTrial>()
  const [combat, setCombat] = useState(empty)
  const baseHp = useRef<number[]>(Array(TABLE_SLOT_COUNT).fill(practiceMaxHealth))
  function living(state: ReturnType<typeof empty>): number[] {
    return baseHp.current.flatMap((hp, index) => hp > (state.injuries[index] ?? 0) ? [index] : [])
  }
  function strikeWithSkulls(state: ReturnType<typeof empty>, at: number) {
    if (!state.skullTargetIndices.length) return
    state.skullTargetIndices = remainingSkulls(state.skullTargetIndices, living(state))
    state.injuries = { ...state.injuries }
    for (const index of state.skullTargetIndices) state.injuries[index] = (state.injuries[index] ?? 0) + 5
    state.skullHitAt = at
  }
  function play(next: KalmaTrial | undefined) {
    setTrial(next)
    if (!next || next.move === 'intro') { setCombat(empty()); return }
    setCombat(previous => {
      const state = { ...previous }
      if (next.move === 'skulls' && !Number.isFinite(state.skullsAt)) {
        state.skullsAt = next.at
        state.skullTargetIndices = castSkulls(living(state), next.targetIndex ?? 5)
      } else {
        strikeWithSkulls(state, next.at)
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
      const state = { ...previous, shieldHp: previous.shieldHp - blocked,
        lostHp: Math.min(practiceMaxHealth, previous.lostHp + damage - blocked) }
      if (state.lostHp < practiceMaxHealth) strikeWithSkulls(state, at)
      return state
    })
  }
  function crew(slots: TableCardSlot[]) {
    baseHp.current = slots.map(slot => slot.hp)
    return slots.map((slot, index) => {
      const injury = combat.injuries[index] ?? 0
      if (!injury) return slot
      const hp = Math.max(0, slot.hp - injury)
      return { ...slot, hp, fallen: !hp, hitAt: combat.skullTargetIndices.includes(index) ? combat.skullHitAt : slot.hitAt }
    })
  }
  return { trial, combat, play, strike, crew, hp: practiceMaxHealth - combat.lostHp }
}
