export const hairStyles = {
  f: ['Polkka', 'Pitkät laineet', 'Korkea poninhäntä', 'Lettikruunu'],
  m: ['Sivujakaus', 'Siili', 'Keskijakaus', 'Niskanuttura'],
}

export const hairColors = [
  { id: 'natural', label: 'Luonnollinen', tint: null },
  { id: 'black', label: 'Musta', tint: '#48404a' },
  { id: 'brown', label: 'Ruskea', tint: '#9b6248' },
  { id: 'copper', label: 'Kupari', tint: '#e49260' },
  { id: 'blonde', label: 'Vaalea', tint: '#f5daa3' },
  { id: 'silver', label: 'Hopea', tint: '#dce4f7' },
  { id: 'purple', label: 'Violetti', tint: '#af78e3' },
]

export const skinTones = {
  original: { label: 'Luonnollinen', gain: [1, 1, 1] },
  porcelain: { label: 'Posliini', gain: [1.08, 1.10, 1.12] },
  olive: { label: 'Oliivi', gain: [.88, .84, .71] },
  bronze: { label: 'Pronssi', gain: [.77, .65, .53] },
  deep: { label: 'Syvä', gain: [.54, .41, .35] },
}

/** @typedef {{ chest?: number, waist?: number, hips?: number }} BodyShape */
/** @typedef {{ body?: 'f' | 'm' | 'perusasu' | 'perusasu-m', face?: 'original' | 'face-2' | 'face-3' | 'face-male', hair?: 1 | 2 | 3 | 4, color?: string, tone?: keyof typeof skinTones, shape?: BodyShape }} Appearance */

/** @returns {Appearance | undefined} */
export function readAppearance(value) {
  if (!value || typeof value !== 'object') return undefined
  const { body, hair, color, face, tone, shape } = value
  const validBody = ['f', 'm', 'perusasu', 'perusasu-m'].includes(body)
  const validFace = ['original', 'face-2', 'face-3', 'face-male'].includes(face)
  const validShape = Object.fromEntries(['chest', 'waist', 'hips'].flatMap(key => {
    const number = shape?.[key]
    return Number.isFinite(number) && number > 0 ? [[key, Math.min(100, Math.round(number))]] : []
  }))
  const appearance = {
    ...(validBody ? { body } : {}),
    ...(validFace ? { face } : {}),
    ...([1, 2, 3, 4].includes(hair) ? { hair } : {}),
    ...(hairColors.some(entry => entry.id === color) ? { color } : {}),
    ...(typeof tone === 'string' && Object.hasOwn(skinTones, tone) ? { tone } : {}),
    ...(Object.keys(validShape).length ? { shape: validShape } : {}),
  }
  return Object.keys(appearance).length ? appearance : undefined
}

export function sameAppearance(left, right) {
  return JSON.stringify(readAppearance(left)) === JSON.stringify(readAppearance(right))
}

/** @param {import('./equipment.mjs').Draft} draft @returns {'f' | 'm'} */
export function bodyFor(draft) {
  if (draft.appearance?.body === 'perusasu-m') return 'm'
  return (draft.appearance?.body ?? (draft.hero?.name === 'Kaarna' ? 'm' : 'f')) === 'm' ? 'm' : 'f'
}

/** @param {import('./equipment.mjs').Draft} draft */
export function hairPartFor(draft) {
  if (draft.appearance?.body?.startsWith('perusasu')) return null
  const body = bodyFor(draft)
  const style = draft.appearance?.hair ?? (body === 'm' || draft.hero?.name === 'Kaarna' ? 1 : undefined)
  return style ? `hair_${body}_${style}` : null
}
