import sheets from './fx-atlas.json'
export const effects = sheets
export type EffectId = keyof typeof sheets
export const effectIds = Object.keys(sheets) as EffectId[]
export const effectUrl = (id: EffectId) => `${import.meta.env.BASE_URL}cards/fx/${id}.png`

export function strikeFrame(weapon: string | null, seconds: number, reduced: boolean) {
  if (seconds < 0 || seconds >= 1.32) return null
  let id: EffectId
  let progress: number
  let travel = 1
  if (seconds < .64) {
    id = weapon === 'fireball' ? 'fireball' : weapon === 'bow' ? 'arrow' : weapon === 'relic' ? 'smite' : weapon === 'blade' ? 'scythe-reap' : 'arcane-orb'
    progress = seconds / .64
    if (!reduced && (id === 'fireball' || id === 'arrow' || id === 'arcane-orb')) travel = progress
  } else {
    id = 'hit-spark'
    progress = (seconds - .64) / .68
  }
  const sheet = effects[id]
  const index = Math.min(sheet.frames - 1, Math.floor((reduced ? .31 : progress) * sheet.frames))
  return { id, sheet, column: index % sheet.columns, row: Math.floor(index / sheet.columns), travel }
}
