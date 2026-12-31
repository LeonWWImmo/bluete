import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA, type VitePWAOptions } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import packageJson from './package.json' with { type: 'json' };
import { showPhoneCode } from './scripts/handy.ts';

type ManifestTransform = NonNullable<VitePWAOptions['workbox']['manifestTransforms']>[number];

const screenshot = (name: string, label: string) => ({
  src: `bilder/${name}.png`,
  sizes: '780x1688',
  type: 'image/png',
  form_factor: 'narrow' as const,
  label,
});

let outDir = 'dist';
const rememberOutDir: Plugin = {
  name: 'ausgabeordner-merken',
  configResolved(config) {
    outDir = config.build.outDir;
  },
};

/**
 * Prüfsumme für die Startseite. Direkt nach dem Veröffentlichen liefert GitHub kurz noch die alte
 * aus. Ohne Prüfung bliebe sie im Speicher, und die App fände nach dem Update ihre Dateien nicht.
 */
const withPageChecksum: ManifestTransform = (entries) => ({
  manifest: entries.map((entry) => {
    if (!entry.url.endsWith('.html')) return entry;
    const hash = createHash('sha256').update(readFileSync(join(outDir, entry.url)));
    return { ...entry, integrity: `sha256-${hash.digest('base64')}` };
  }),
});

export default defineConfig(({ mode, command }) => ({
  // Relativ, damit derselbe Build unter jeder Adresse läuft, auch unter github.io/bluete/.
  base: command === 'build' ? './' : '/',
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  plugins: [
    react(),
    rememberOutDir,
    // Handys geben die Kamera nur über HTTPS frei.
    mode === 'handy' && [basicSsl(), showPhoneCode()],
    VitePWA({
      // Wann die neue Version übernimmt, entscheidet src/services/updates.ts.
      registerType: 'prompt',
      manifest: {
        name: 'Blüte',
        short_name: 'Blüte',
        description: 'Essen fotografieren, Nährstoffe verstehen.',
        lang: 'de-CH',
        categories: ['health', 'food', 'lifestyle'],
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#12382c',
        theme_color: '#12382c',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        screenshots: [
          screenshot('heute', 'Der Tag als Blüte'),
          screenshot('mahlzeit', 'Was eine Mahlzeit deckt'),
          screenshot('hormone', 'Hormone und Körper'),
        ],
      },
      workbox: {
        // Schon der erste Besuch reicht, damit die App ohne Netz geht.
        clientsClaim: true,
        importScripts: ['sw-rettung.js'],
        manifestTransforms: [withPageChecksum],
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}', 'wasm/zxing_reader.wasm'],
        // Das Offline-Modell verwaltet src/services/offlineModel.ts selbst.
        globIgnores: ['models/**', 'ocr/**', 'bilder/**', 'wasm/ort-*', 'assets/ort-*', 'sw-*.js'],
        // Die Texterkennung lädt beim ersten Rezept und geht danach ohne Netz.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/backen/'),
            handler: 'CacheFirst',
            options: { cacheName: 'backbilder-v1' },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/ocr/'),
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
