import { raidUnit43, raidUnits43 as units } from '../cards/unitRaid43.mjs'
import { art42 } from '../katko/soldier42-art.mjs'

export { units }
/** @param {unknown} hero @returns {number | null} */
export function raidUnit(hero) {
  const unit = raidUnit43(hero)
  return unit && unit.id >= 0 && unit.id < 30 && unit.id === hero.katkoUnit ? unit.id : null
}

export function modelFiles(id) {
  const base = id < 24 ? String(id) : `soldier42-${id}`
  return [`${base}.low`, `${base}.high`, `${id < 24 ? 'rig42-' : ''}${base}.bin`]
}

export const portraitFile = id => `${art42(id) ?? id}.webp`
