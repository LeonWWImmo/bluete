import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { showPhoneCode } from './scripts/handy.ts';

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    // Handys geben die Kamera nur über HTTPS frei.
    mode === 'handy' && [basicSsl(), showPhoneCode()],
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
        globIgnores: ['models/**', 'ocr/**', 'wasm/ort-*', 'assets/ort-*'],
        // Die Texterkennung lädt beim ersten Rezept und geht danach ohne Netz.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/ocr/'),
            handler: 'CacheFirst',
            options: { cacheName: 'texterkennung-v1' },
          },
        ],
      },
    }),
  ],
  // Eigener Port, damit die Ansicht am Computer daneben offen bleiben kann.
  server: { port: mode === 'handy' ? 5181 : 5180, strictPort: true },
  preview: { port: 4180, strictPort: true },
  test: { include: ['src/**/*.test.ts'] },
}));
