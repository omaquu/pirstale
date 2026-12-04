const tearWaves = [
  { amplitude: .028, frequency: 31, seeded: true },
  { amplitude: .012, frequency: 117, seeded: true },
  { amplitude: .006, frequency: 275, seeded: false },
]

export function cardTearSeed(name: string) {
  return Array.from(name).reduce((seed, letter) => (seed * 31 + letter.charCodeAt(0)) % 997, 0) / 997 * 31
}

export function cardTearX(y: number, seed: number) {
  return .49 + .11 * (y - .5) + tearWaves.reduce((x, wave) =>
    x + wave.amplitude * Math.sin(y * wave.frequency + (wave.seeded ? seed : 0)), 0)
}

export const cardTearShader = `
float seam(float y) {
  return 0.49 + 0.11 * (y - 0.5)${tearWaves.map(({ amplitude, frequency, seeded }) =>
    ` + ${amplitude} * sin(y * ${frequency}.0${seeded ? ' + seed' : ''})`).join('')};
}
`
