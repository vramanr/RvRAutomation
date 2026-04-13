import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8001',
      '/ws': { target: 'http://127.0.0.1:8001', ws: true },
      '/reports': 'http://127.0.0.1:8001',
      '/screenshots': 'http://127.0.0.1:8001',
      '/recordings': 'http://127.0.0.1:8001',
      '/exports': 'http://127.0.0.1:8001',
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
})
