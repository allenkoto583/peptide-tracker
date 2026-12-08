import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// base is set to './' so the built app works no matter what
// subfolder GitHub Pages serves it from. We'll revisit at deploy time.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Precache the self-hosted font too, so the app looks right offline.
      // push-sw.js (in public/) adds the morning push handlers.
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png}'], importScripts: ['push-sw.js'] },
      // Let the plugin inherit Vite's `base` above; don't hardcode an
      // absolute path so it stays correct on GitHub Pages.
      manifest: {
        name: 'Peptide Tracker',
        short_name: 'Peptides',
        description: 'A personal peptide tracker.',
        theme_color: '#111b30',
        background_color: '#111b30',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  base: './',
})
