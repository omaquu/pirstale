export type LoginEnv = {
  TWITCH_CLIENT_ID?: string; TWITCH_CLIENT_SECRET?: string; KICK_CLIENT_ID?: string; KICK_CLIENT_SECRET?: string
  PLAYER_REDIRECT_URI?: string; PLAYER_SESSION_SECRET?: string
}
type Provider = 'twitch' | 'kick'
const config = {
  twitch: { authorize: 'https://id.twitch.tv/oauth2/authorize', token: 'https://id.twitch.tv/oauth2/token', user: 'https://api.twitch.tv/helix/users', scope: '' },
  kick: { authorize: 'https://id.kick.com/oauth/authorize', token: 'https://id.kick.com/oauth/token', user: 'https://api.kick.com/public/v1/users', scope: 'user:read' },
}
const base64 = (bytes: Uint8Array) => btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0))
const encoder = new TextEncoder()
const key = (secret: string) => crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign','verify'])
type Session = { profileId: string; name: string; exp: number; provider?: Provider }
export async function verifySession(token: string, secret?: string): Promise<Session | null> {
  if (!secret || token.length > 2000) return null
  const [data, sig, extra] = token.split('.')
  try {
    if (extra || !await crypto.subtle.verify('HMAC', await key(secret), bytes(sig), encoder.encode(data))) return null
    const session: Session = JSON.parse(new TextDecoder().decode(bytes(data)))
    return session.exp > Date.now() ? session : null
  } catch { return null }
}

export async function loginRequest(request: Request, env: LoginEnv, profileId: (raw: string) => Promise<string>, isBanned?: (id: string) => Promise<boolean>) {
  const url = new URL(request.url)
  const redirect = env.PLAYER_REDIRECT_URI ?? 'https://omaquu.github.io/pirstale/play/'
  const headers = { 'Access-Control-Allow-Origin': new URL(redirect).origin, 'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Cache-Control': 'no-store', Vary: 'Origin' }
  const reply = (value: unknown, status = 200) => Response.json(value, { status, headers })
  if (request.method === 'OPTIONS') return new Response(null, {status:204, headers})
  const provider = url.searchParams.get('provider')
  if (provider !== 'twitch' && provider !== 'kick') return reply({},400)
  const id = provider === 'twitch' ? env.TWITCH_CLIENT_ID : env.KICK_CLIENT_ID
  const secret = provider === 'twitch' ? env.TWITCH_CLIENT_SECRET : env.KICK_CLIENT_SECRET
  if (!id || !secret || !env.PLAYER_SESSION_SECRET) return reply({},503)
  const { authorize, token, user, scope } = config[provider as Provider]
  if (request.method === 'GET') return reply({ id, authorize, scope, redirect })
  if (request.method !== 'POST' || request.headers.get('Origin') !== new URL(redirect).origin) return reply({},403)
  try {
    const { code, verifier } = await request.json<{ code: string; verifier: string }>()
    if (typeof code !== 'string' || code.length > 2048 || !/^[a-zA-Z0-9_-]{43,128}$/.test(verifier)) return reply({},400)
    const result = await fetch(token,{method:'POST', body:new URLSearchParams({ client_id:id, client_secret:secret,
      grant_type:'authorization_code', redirect_uri:redirect, code, code_verifier:verifier })})
    if (!result.ok) return reply({},401)
    const { access_token } = await result.json<{ access_token: string }>()
    const me = await fetch(user, {headers:{Authorization:'Bearer '+access_token, ...(provider === 'twitch' ? {'Client-Id':id} : {})}})
    if (!me.ok) return reply({},401)
    const {data} = await me.json<{data: { id?:string; user_id?:number; display_name?:string; name?:string }[]}>()
    const member = data[0]
    const rawId = provider === 'twitch' ? member?.id : member?.user_id
    const name = provider === 'twitch' ? member?.display_name : member?.name
    if (!rawId || !name) return reply({},401)
    const session = { profileId: await profileId(provider === 'twitch' ? String(rawId) : 'kick:'+rawId), name: name.slice(0,25), exp:Date.now()+86400000 }
    if (await isBanned?.(session.profileId)) return reply({ error: 'player_banned' }, 403)
    const data64 = base64(encoder.encode(JSON.stringify({...session,provider})))
    const sig = base64(new Uint8Array(await crypto.subtle.sign('HMAC',await key(env.PLAYER_SESSION_SECRET),encoder.encode(data64))))
    return reply({...session, token:data64+'.'+sig, provider})
  } catch { return reply({},400) }
}
