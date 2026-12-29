import { test } from '@playwright/test'
import { expectLoaded, ROUTES, skipOnboarding } from './helpers'

// The preview certificate is self-signed, which would block the service worker.
test.use({ serviceWorkers: 'allow', launchOptions: { args: ['--ignore-certificate-errors'] } })

test('every route loads offline after the first visit', async ({ page, context }) => {
  await skipOnboarding(page)
  await page.goto('/today')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  for (const route of ROUTES) await expectLoaded(page, route)
})
