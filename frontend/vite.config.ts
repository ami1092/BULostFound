import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // PORT from frontend/.env. The photo bucket only accepts uploads from this port
  // (backend: npm run r2:cors), so fail rather than quietly move to another one.
  const env = loadEnv(mode, import.meta.dirname, '')

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
    server: {
      port: Number(env.PORT) || 5173,
      strictPort: true,
      // Backend has no CORS middleware, so proxy API calls to Express in dev
      proxy: {
        '/api': 'http://localhost:3000',
      },
    },
  }
})
