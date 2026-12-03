import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  base: './',
  resolve: {
    alias: { '@field-renderer': fileURLToPath(new URL('./src/excavation/threeScene.ts', import.meta.url)) },
  },
  build: { chunkSizeWarningLimit: 650 },
})
