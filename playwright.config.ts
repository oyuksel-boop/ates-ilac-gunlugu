import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e', timeout: 90_000, workers: 3, reporter: 'list',
  use: { actionTimeout: 8_000, browserName: 'webkit', baseURL: 'http://localhost:4173/ates-ilac-gunlugu/', viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/London', acceptDownloads: true },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/ates-ilac-gunlugu/', reuseExistingServer: true },
})
