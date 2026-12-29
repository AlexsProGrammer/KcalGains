import { expect, test } from '@playwright/test'

test('a new user finishes the wizard and lands on Today with a first weight', async ({ page }) => {
  await page.goto('/today')
  const next = page.getByRole('button', { name: 'Continue' })

  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible()
  await next.click()
  await page.getByLabel('Height (cm)').fill('180')
  await page.getByLabel('Birth year').fill('1995')
  await page.getByLabel('Sex').selectOption('male')
  await next.click()
  await next.click()
  await next.click()
  await next.click()
  await page.getByLabel('Weight (kg)').fill('81.5')
  await next.click()
  await page.getByRole('button', { name: 'Finish setup' }).click()

  await expect(page.getByRole('heading', { name: 'Theme' })).toHaveCount(0)
  await expect(page).toHaveURL(/\/today$/)
  await expect(page.getByText(/\bkcal\b/i).filter({ visible: true }).first()).toBeVisible()

  await page.goto('/progress')
  await expect(page.getByText(/81\.5/).first()).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome' })).toHaveCount(0)
})
