import { defineConfig, devices } from '@playwright/test';

const PORT = '8799';

/** Testet den fertigen Build, denn nur er enthält den Service Worker für den Offline-Betrieb. */
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
  },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    // WebKit ist die Technik hinter Safari und damit hinter jeder App auf dem iPhone.
    { name: 'iphone', use: devices['iPhone SE'] },
  ],
  webServer: {
    command: 'npm run build && npm start',
    url: `http://localhost:${PORT}/api/status`,
    env: { PORT, ANTHROPIC_API_KEY: '' },
    timeout: 90_000,
  },
});
