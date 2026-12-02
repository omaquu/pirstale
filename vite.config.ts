import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createWorkshopHandler } from './server/workshop.mjs'

export default defineConfig({
  plugins: [react(), {
    name: 'local-card-workshop',
    configureServer(server) { server.middlewares.use(createWorkshopHandler()) },
    configurePreviewServer(server) { server.middlewares.use(createWorkshopHandler()) },
  }],
})
