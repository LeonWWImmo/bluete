import { defineConfig, devices } from '@playwright/test';

const PORT = '8799';

/** Testet den fertigen Build, denn nur er enthält den Service Worker für den Offline-Betrieb. */
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  // Der Server von GitHub ist deutlich langsamer als ein eigener Computer.
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
    // Sonst lädt jeder Test die 78 MB der Fotoerkennung. Ein eigener Test prüft das Laden.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: `http://localhost:${PORT}`,
          localStorage: [{ name: 'fotoerkennung-automatisch', value: 'aus' }],
        },
      ],
    },
  },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    // WebKit ist die Technik hinter Safari und damit hinter jeder App auf dem iPhone.
    { name: 'iphone', use: devices['iPhone SE'] },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 90_000,
  },
});
