import { defineConfig } from '@playwright/test'

const baseURL = 'https://localhost:4173'

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    // `pnpm preview` uses a self-signed certificate.
    ignoreHTTPSErrors: true,
    serviceWorkers: 'block',
    timezoneId: 'Europe/Berlin',
  },
  projects: [
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
  ],
  webServer: {
    command: 'pnpm build && pnpm preview --port 4173 --strictPort',
    url: baseURL,
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
