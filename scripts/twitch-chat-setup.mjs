import { once } from 'node:events'
import { createServer } from 'node:http'
import { createChatAuthorization } from '../server/twitch-chat.mjs'

// Standalone operator process; never mount on the public player API.
export async function listen({ env, fetch, port = 8799 }) {
  const flow = createChatAuthorization({ env, fetch })
  const server = createServer({ headersTimeout: 5000, requestTimeout: 10000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('Connection', 'close')
    if (req.method !== 'GET' || req.headers.host !== 'localhost:8799') return res.writeHead(403).end()
    if (flow.used) return res.writeHead(409).end()
    if (req.url === '/start') return res.writeHead(302, { Location: flow.url }).end()
    if (!req.url.startsWith('/api/chat/twitch?')) return res.writeHead(404).end()
    try {
      await flow.finish(new URL(req.url, 'http://localhost:8799'))
      server.authorized = true
      res.end('Twitch-chat valtuutettu. Sulje välilehti ja palaa palvelinkonsoliin.')
    } catch {
      res.writeHead(400).end('Valtuutus epäonnistui. Tarkista kanavan tili ja aloita alusta.')
    }
    if (flow.used) server.close()
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  const expiry = setTimeout(() => server.close(), 300000)
  server.once('close', () => clearTimeout(expiry))
  return server
}

if (import.meta.main) {
  process.exitCode = 1
  try {
    const server = await listen({ env: process.env })
    console.log('Avaa SSH-tunnelin kautta viidessä minuutissa: http://localhost:8799/start')
    await once(server, 'close')
    if (!server.authorized) throw new Error()
    console.log('Valtuutus tallennettu.')
    process.exitCode = 0
  } catch {
    console.error('Valtuutus ei onnistunut. Tarkista asetukset, portti ja käyttöoikeudet.')
  }
}
