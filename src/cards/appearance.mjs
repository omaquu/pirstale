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

/** @typedef {{ body?: 'f' | 'm' | 'perusasu' | 'perusasu-m', face?: 'original' | 'face-2' | 'face-3' | 'face-male', hair?: 1 | 2 | 3 | 4, color?: string }} Appearance */

/** @returns {Appearance | undefined} */
export function readAppearance(value) {
  if (!value || typeof value !== 'object') return undefined
  const { body, hair, color, face } = value
  const validBody = ['f', 'm', 'perusasu', 'perusasu-m'].includes(body)
  const validFace = ['original', 'face-2', 'face-3', 'face-male'].includes(face)
  if (!validBody && !validFace && ![1, 2, 3, 4].includes(hair) && !hairColors.some(entry => entry.id === color)) return undefined
  return {
    ...(validBody ? { body } : {}),
    ...(validFace ? { face } : {}),
    ...([1, 2, 3, 4].includes(hair) ? { hair } : {}),
    ...(hairColors.some(entry => entry.id === color) ? { color } : {}),
  }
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
