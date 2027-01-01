/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// `base: './'` keeps every asset path relative, so the build works from any folder or sub-path
// of a plain static file server (no rewrites needed: the info view uses a hash link).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // the UI offers a new version; it never replaces one being played
      injectRegister: false, // registered from src/pwa.ts so the UI can show offline readiness
      manifest: {
        name: 'Online Omnichord',
        short_name: 'Omnichord',
        description:
          'Play an omnichord in your browser: chord buttons, a strumplate harp, a rhythm section and a looper, with songs to learn.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#1f1e1c',
        theme_color: '#1f1e1c',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the whole app including every sample, so it plays offline after the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,mp3}'],
        // The link-preview image is for crawlers, not for playing.
        globIgnores: ['og-image.png'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // Vitest empties stylesheets unless told otherwise; accents.test.ts reads the colours in this one.
    css: { include: [/src\/styles\.css/] },
  },
});
