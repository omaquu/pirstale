export type TwitchAuth = {
  channelId: string
  clientId: string
  token: string
  userId: string
}

declare global {
  interface Window {
    Twitch?: {
      ext?: {
        onAuthorized: (cb: (auth: TwitchAuth) => void) => void
        listen?: (target: string, cb: (target: string, contentType: string, message: string) => void) => void
      }
    }
  }
}

let currentAuth: TwitchAuth | null = null
const listeners = new Set<(auth: TwitchAuth) => void>()

if (typeof window !== 'undefined' && window.Twitch?.ext?.onAuthorized) {
  window.Twitch.ext.onAuthorized((auth) => {
    currentAuth = auth
    for (const cb of listeners) cb(auth)
  })
}

export function isTwitchExtension(): boolean {
  return typeof window !== 'undefined' && Boolean(window.Twitch?.ext)
}

export function getTwitchAuth(): TwitchAuth | null {
  return currentAuth
}

export function getTwitchAuthToken(): string | null {
  return currentAuth?.token ?? null
}

export function subscribeTwitchAuth(cb: (auth: TwitchAuth) => void): () => void {
  listeners.add(cb)
  if (currentAuth) cb(currentAuth)
  return () => listeners.delete(cb)
}
