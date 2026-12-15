import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }
// @ts-expect-error plain script module
import { SPLASH } from './scripts/sizes.mjs'

const base = '/ates-ilac-gunlugu/'
export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'safari16.4', chunkSizeWarningLimit: 2500 },
  test: { include: ['tests/unit/**/*.test.ts'] },
  plugins: [
    react(), tailwindcss(),
    { name: 'splash', transformIndexHtml: html => html.replace('<!-- splash -->', (SPLASH as number[][]).map(([w, h, r]) =>
      `<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" href="${base}splash/${w * r}x${h * r}.png" />`).join('\n    ')) },
    VitePWA({
      registerType: 'prompt', injectRegister: false, includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg}', '*.png'], cacheId: 'ates-ilac-gunlugu', cleanupOutdatedCaches: true, maximumFileSizeToCacheInBytes: 6_000_000, navigateFallback: base + 'index.html' },
      manifest: {
        id: base, start_url: base, scope: base, name: 'Ateş, İlaç ve Beslenme Günlüğü', short_name: 'Günlük', lang: 'tr', dir: 'ltr',
        description: 'Ateş, ilaç ve beslenme kayıtları. Tıbbi tavsiye vermez.', display: 'standalone', orientation: 'portrait', theme_color: '#FBF6F0', background_color: '#FBF6F0',
        icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      },
    }),
  ],
})
