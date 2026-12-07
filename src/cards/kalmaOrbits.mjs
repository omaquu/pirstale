// Spread skulls evenly around the living arc, keeping the primary target as the launch anchor.
export function castSkulls(living, first = living[0]) {
  const count = Math.min(4, living.length)
  const start = Math.max(0, living.indexOf(first))
  return Array.from({ length: count }, (_, i) => living[(start + Math.floor(i * living.length / count)) % living.length])
}

export function remainingSkulls(previous, living) {
  const result = previous.filter(id => living.includes(id))
  for (const id of living) {
    if (result.length >= previous.length) break
    if (!result.includes(id)) result.push(id)
  }
  return result
}
