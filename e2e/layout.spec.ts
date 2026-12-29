import { expect, test, type Page } from '@playwright/test'
import { seedDatabase, setLocale, skipOnboarding } from './helpers'

const routes = [
  '/today', '/train', '/train/plans', '/progress',
  ...['log', 'favorites', 'barcode', 'micros', 'plan', 'balance', 'library'].map((tab) => `/nutrition?tab=${tab}`),
  ...['profile', 'training', 'appearance', 'modules', 'data', 'ai', 'about', 'danger'].map((section) => `/more/${section}`),
]

const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })
const meal = { id: 'meal-1', date: today, mealType: 'breakfast', items: [], totalCalories: 1234.56, totalProtein: 123.45, totalCarbs: 234.56, totalFat: 45.67 }
const workout = { id: 'workout-1', date: today, type: 'strength', durationMinutes: 60, sets: [{ weight: 100, reps: 8 }] }

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Phone widths only')
  await skipOnboarding(page)
  await page.goto('/today')
  await seedDatabase(page, { meals: [meal], workouts: [workout], weightLogs: [{ id: 'weight-1', date: today, weightKg: 81.5, smoothedWeightKg: 81.5 }] })
})

// The fixed number, not window.innerWidth: mobile browsers widen that along with the page.
const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth)

for (const locale of ['en', 'de'] as const) {
  test(`no page is wider than the screen (${locale})`, async ({ page }) => {
    await setLocale(page, locale)
    const tooWide: string[] = []
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })

    for (const route of routes) {
      await page.goto(route)
      await expect(page.locator('main .rounded-card, main h2').first(), `${route} ${errors.join()}`).toBeVisible()
      await page.waitForTimeout(300)
      const width = await pageWidth(page)
      if (width > 390) tooWide.push(`${route}: ${width}`)
    }

    expect(tooWide).toEqual([])
  })
}

test('the active tab is scrolled into view', async ({ page }) => {
  await page.goto('/nutrition?tab=library')
  await expect(page.getByRole('tab', { name: 'Library' })).toBeInViewport({ ratio: 1 })
})
