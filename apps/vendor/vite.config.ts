import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createRequire } from 'node:module'

// createRequire (not a static import): the plugin's ESM build can't dynamic-require
// medusa-config.ts, so it silently falls back to base "/" and 404s panel assets.
const require = createRequire(import.meta.url)
const { mercurDashboardPlugin } = require('@mercurjs/dashboard-sdk/vite')

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const railwayDomain = process.env.RAILWAY_PUBLIC_DOMAIN || env.RAILWAY_PUBLIC_DOMAIN
  // Baked into the panel at build time. For a backend-served production build
  // (e.g. Railway, Medusa Cloud) set it to the deployed backend origin so API calls are
  // same-origin; it defaults to http://localhost:9000 for development.
  const backendUrl =
    env.VITE_MERCUR_BACKEND_URL ||
    env.MERCUR_BACKEND_URL ||
    (railwayDomain ? `https://${railwayDomain}` : undefined) ||
    (mode === 'production' || process.env.NODE_ENV === 'production'
      ? 'https://talaro-production.up.railway.app'
      : 'http://localhost:9000')

  return {
    plugins: [
      react(),
      mercurDashboardPlugin({
        medusaConfigPath: '../../packages/api/medusa-config.ts',
        backendUrl,
      }),
    ],
  }
})
