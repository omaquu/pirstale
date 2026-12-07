export const spiderArrival = { land: 1.65, cast: 2.01, end: 4.56 }
export const spiderDefeat = {
  decayEnd: 3.25, chestFall: 3.42, chestLand: 4.18, chestSettled: 4.65, chestOpen: 5.38,
}

export function spiderCue(age, start, end) {
  const t = Math.max(0, Math.min(1, (age - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

export function spiderDescent(age) {
  const drop = Math.max(0, Math.min(1, age / spiderArrival.land))
  return 2.85 * (1 - drop ** 2.35)
}

export function spiderTremor(age) {
  return age >= 0 && age < .75 ? Math.sin(age * 56) * Math.exp(-age * 6.6) : 0
}

export function goldPickupSway(age) {
  const t = age / .46
  return t >= 0 && t < 1 ? Math.sin(t * Math.PI * 2) * (1 - t) ** 2 * .135 : 0
}
