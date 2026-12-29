import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const API_URL = 'http://127.0.0.1:8780';

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    // Handys geben die Kamera nur über HTTPS frei.
    mode === 'handy' && basicSsl(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Blüte',
        short_name: 'Blüte',
        description: 'Essen fotografieren, Nährstoffe verstehen.',
        lang: 'de-CH',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#12382c',
        theme_color: '#12382c',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}', 'wasm/zxing_reader.wasm'],
        // Das Offline-Modell verwaltet src/services/offlineModel.ts selbst.
        globIgnores: ['models/**', 'wasm/ort-*', 'assets/ort-*'],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: { port: 5180, strictPort: true, proxy: { '/api': API_URL } },
  preview: { port: 4180, strictPort: true, proxy: { '/api': API_URL } },
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
}));
