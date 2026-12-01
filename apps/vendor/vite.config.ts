import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createRequire } from 'node:module'

// createRequire (not a static import): the plugin's ESM build can't dynamic-require
// medusa-config.ts, so it silently falls back to base "/" and 404s panel assets.
const require = createRequire(import.meta.url)
const { mercurDashboardPlugin } = require('@mercurjs/dashboard-sdk/vite')
const talaroMark = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"%3E%3Crect width="96" height="96" rx="24" fill="%23090909"/%3E%3Cpath d="M24 26h48v12H55v32H41V38H24V26Z" fill="white"/%3E%3C/svg%3E'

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
        name: 'Talaro Seller',
        logo: talaroMark,
      }),
    ],
  }
})
