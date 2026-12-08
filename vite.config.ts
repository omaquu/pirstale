import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createWorkshopHandler } from './server/workshop.mjs'
import { myrskymeriRaidPlugin } from './scripts/myrskymeri-html.mjs'

export default defineConfig({
  define: {
    __PIRSTALE_PLAYER_FACES__: JSON.stringify(['face-2', 'face-3', 'face-male'].filter(
      id => existsSync(new URL('./public/cards/actors/perusasu/' + id + '.splat.gz', import.meta.url)),
    )),
    __PIRSTALE_PLAYER_BASE__: existsSync(new URL('./public/cards/actors/player-base.splat.gz', import.meta.url)),
    __PIRSTALE_PLAYER_MALE__: existsSync(new URL('./public/cards/actors/perusasu/player-male.splat.gz', import.meta.url)),
  },
  base: process.env.VITE_BASE || '/',
  plugins: [react(), myrskymeriRaidPlugin(), {
    name: 'bake-customizable-avatar',
    buildStart() {
      execFileSync(process.execPath, ['scripts/ensure-avatar.mjs'], { stdio: 'inherit' })
    },
  }, {
    name: 'local-card-workshop',
    configureServer(server) { server.middlewares.use(createWorkshopHandler()) },
    configurePreviewServer(server) { server.middlewares.use(createWorkshopHandler()) },
  }],
})
