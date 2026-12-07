export const rainChance = 0.30
export const rainBonus = 0.30
export const rainDescription = 'Vesisade · Bossin vahinko +30 % · Voitosta saalista +30 %'

export function rollRaidWeather(random = Math.random) {
  return random() < rainChance ? 'rain' : 'clear'
}

export function bossDamage(amount, weather) {
  return weather === 'rain' ? Math.round(amount * (1 + rainBonus)) : amount
}

// A pack is indivisible. Each normal drop has its own roll to award a second
// copy to its original recipient, so every pack type receives the same uplift.
export function addRainLoot(drops, random = Math.random) {
  const result = []
  for (const drop of drops) {
    result.push(drop)
    if (random() < rainBonus) {
      result.push({ ...drop, id: crypto.randomUUID(), weatherBonus: true })
    }
  }
  return result.map((drop, index) => {
    const launchAtMs = 750 + index * 480
    return { ...drop, launchAtMs, landAtMs: launchAtMs + (drop.landAtMs - drop.launchAtMs) }
  })
}
