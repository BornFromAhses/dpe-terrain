import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base : sous-dossier GitHub Pages (surchargeable par BASE=/ pour un autre hébergeur)
export default defineConfig({
  base: process.env.BASE ?? '/dpe-terrain/',
  worker: { format: 'es' },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'DPE terrain',
        short_name: 'DPE terrain',
        description: 'Diagnostics de performance énergétique, sur le terrain, même sans réseau',
        lang: 'fr',
        theme_color: '#173c3a',
        background_color: '#eef2f1',
        display: 'standalone',
        orientation: 'any',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Tout le bundle (moteur 3CL et tables comprises) est pré-caché : démarrage hors ligne.
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,webmanifest}'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        navigateFallback: 'index.html'
      }
    })
  ],
});
