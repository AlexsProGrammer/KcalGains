import { expect, test } from '@playwright/test'
import { skipOnboarding } from './helpers'

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page)
})

test('an accent applies at once and survives a reload', async ({ page }) => {
  await page.goto('/more/appearance')
  await page.getByRole('button', { name: 'Rose' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'rose')
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'rose')
  await expect(page.getByRole('button', { name: 'Rose' })).toHaveAttribute('aria-pressed', 'true')
})

test('the storage message stays away after "Got it"', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.storage.persisted = async () => false
    navigator.storage.persist = async () => false
  })
  await page.goto('/today')
  const message = page.getByText('Your browser has not promised to keep your data')
  await page.getByRole('button', { name: 'Got it' }).click()
  await expect(message).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('navigation').first()).toBeAttached()
  await page.goto('/more/data')
  // The status stays under Data, where the message does not come back either.
  await expect(page.getByText('Persistent storage unavailable')).toBeVisible()
  await expect(page.getByText('No full backup has been exported')).toBeVisible()
  await expect(message).toHaveCount(0)
})

test('the header chip opens today\'s session and the GitHub link is on About', async ({ page }) => {
  await page.goto('/today')
  await expect(page.locator('header').getByRole('link', { name: 'GitHub' })).toHaveCount(0)
  await page.locator('header').getByRole('link', { name: /Open the training page/ }).click()
  await expect(page).toHaveURL(/\/train$/)

  await page.goto('/more/about')
  await expect(page.getByRole('link', { name: 'GitHub' })).toBeVisible()
})
