const sessionKey = 'pirstale.account.session'
export type PlayerSession = { name: string; profileId: string; token: string; exp: number; provider: string }
export function playerSession(): PlayerSession | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null')
    return value?.exp > Date.now() ? value : undefined
  } catch { return undefined }
}
export function storeSession(value?: PlayerSession) {
  if (value) sessionStorage.setItem(sessionKey, JSON.stringify(value))
  else sessionStorage.removeItem(sessionKey)
}
