import { expect, test, type Page } from '@playwright/test'
import { expectLoaded, ROUTES, skipOnboarding } from './helpers'

test('every route loads when opened directly', async ({ page }) => {
  await skipOnboarding(page)
  for (const route of ROUTES) await expectLoaded(page, route)
})

/** Stands in for the browser's offer to install, which tests do not get. */
async function offerInstall(page: Page) {
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => undefined,
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    })
    window.dispatchEvent(event)
  })
}

test('the install banner needs an install option and stays closed', async ({ page }) => {
  await skipOnboarding(page)
  await page.goto('/today')
  const banner = page.getByTestId('install-banner')
  await expect(page.locator('[data-testid="page"] > *').first()).toBeVisible()
  await expect(banner).toHaveCount(0)

  await offerInstall(page)
  await banner.getByRole('button', { name: 'Dismiss install banner' }).click()
  await expect(banner).toHaveCount(0)

  await page.reload()
  await expect(page.locator('[data-testid="page"] > *').first()).toBeVisible()
  await offerInstall(page)
  await expect(banner).toHaveCount(0)
})

test('no install banner before the wizard is finished', async ({ page }) => {
  await page.goto('/today')
  await expect(page.getByRole('dialog')).toBeVisible()
  await offerInstall(page)
  await expect(page.getByTestId('install-banner')).toHaveCount(0)
})
