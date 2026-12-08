import type { Appearance } from '../cards/appearance.mjs'

type Face = NonNullable<Appearance['face']>
declare const __PIRSTALE_PLAYER_BASE__: boolean
declare const __PIRSTALE_PLAYER_MALE__: boolean
declare const __PIRSTALE_PLAYER_FACES__: Face[]
export const hasPlayerBase = __PIRSTALE_PLAYER_BASE__
export const hasMalePlayerBase = __PIRSTALE_PLAYER_MALE__
export const playerFaces: Face[] = ['original', ...__PIRSTALE_PLAYER_FACES__]
export const faceNames: Record<Face, string> = {
  original: 'Alkuperäinen', 'face-2': 'Naama 2 · Kupari', 'face-3': 'Naama 3', 'face-male': 'Miehen kasvot',
}

export function visiblePlayerFace(appearance?: Appearance, male = appearance?.body === 'perusasu-m' || appearance?.body === 'm'): Face {
  if (appearance?.face && playerFaces.includes(appearance.face)) return appearance.face
  return male && playerFaces.includes('face-male') ? 'face-male' : 'original'
}
