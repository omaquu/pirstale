import type { Card, PracticeTable } from '../cards/card'
import { workshopFetch } from '../cards/practice'

export type OwnedHero = NonNullable<PracticeTable['heroes']>[number]
export type DuelPlayer = { handle: string; name: string }
type Challenge = {
  id: string; direction: 'incoming' | 'outgoing'; opponent: DuelPlayer
  status: 'pending' | 'accepted' | 'cancelled' | 'declined' | 'expired'
  count: number; createdAt: number; expiresAt: number; startedAt?: number; durationMs?: number; winner?: 'self' | 'opponent' | 'draw'
}
export type Ranking = 'wins' | 'collection' | 'power'
export type DuelLobby = {
  self: DuelPlayer; opponents: DuelPlayer[]; challenges: Challenge[]; serverNow: number; indexing?: boolean; nextCursor?: string | null
  leaderboards: Record<Ranking, (DuelPlayer & { rank: number; score: number })[]>
}
export type DuelEvent = { atMs: number; actorSide: 0 | 1; actorIndex: number; targetIndex: number; kind: 'hit' | 'heal' | 'dodge' | 'miss'; amount: number; hp: number; critical?: boolean }
export type DuelMatch = {
  id: string; startedAt: number; serverNow: number; ruleVersion: number; durationMs: number; winner: 0 | 1 | 'draw'
  sides: { name: string; cards: (Pick<OwnedHero, 'draft' | 'condition'> & { hp: number; stats?: Partial<Card['stats']> })[] }[]
  events: DuelEvent[]
}

export async function duelRequest<T>(params: URLSearchParams, init?: RequestInit): Promise<T> {
  const response = await workshopFetch('?' + params, init)
  if (!response.ok) {
    const errors: Record<number, string> = {
      400: 'Tarkista valitut kortit ja vastustaja.',
      401: 'Kirjaudu sisään pelaajasivun yläreunasta avataksesi yhteisen kaksintaistelupöydän.',
      403: 'Tämä ottelu kuuluu sen osallistujille.',
      404: 'Haastetta tai ottelua ei löytynyt.',
      409: 'Haaste tai valitut kortit ovat muuttuneet. Tarkista pöydän tilanne.',
      429: 'Odota hetki ennen uuden haasteen lähettämistä.',
      503: 'Yhteys kaksintaistelupalvelimeen puuttuu.',
    }
    throw new Error(errors[response.status] || 'Kaksintaistelupöytää ei voitu päivittää.')
  }
  const data = await response.json()
  return data as T
}
