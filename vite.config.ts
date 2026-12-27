import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    VitePWA({
      // Installs updates without reloading, so an open form keeps its contents.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      // Without skipWaiting, reloading never shows a new version: it waits until every open copy closes.
      workbox: { skipWaiting: true, globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'Eat Right',
        short_name: 'Eat Right',
        description: 'Log meals against a weekly points budget.',
        lang: 'en',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#F3F4EF',
        background_color: '#F3F4EF',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
  },
});
