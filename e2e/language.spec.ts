import { expect, test } from '@playwright/test'
import { seedDatabase, setLocale, skipOnboarding } from './helpers'

const routes = [
  '/today', '/train', '/train/plans', '/progress', '/onboarding',
  ...['log', 'favorites', 'barcode', 'micros', 'plan', 'balance', 'library'].map((tab) => `/nutrition?tab=${tab}`),
  ...['profile', 'training', 'appearance', 'modules', 'data', 'ai', 'about', 'danger'].map((section) => `/more/${section}`),
]

/** Typical English terms that have a German text. */
const ENGLISH = [
  'Rest', 'Goal', 'Save', 'Browser storage', 'Today', 'Search', 'Delete', 'Edit', 'Add', 'Cancel', 'Carbs', 'Weight',
  'Meal', 'Settings', 'Loading', 'Progress', 'Overview', 'Unavailable', 'Lock', 'Sodium', 'Breakfast', 'Lunch',
  'offseason', 'lose-fat', 'moderate', 'strength',
]

const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })
const meal = { id: 'meal-1', date: today, mealType: 'breakfast', items: [], totalCalories: 1234.5678, totalProtein: 123.4567, totalCarbs: 234.5678, totalFat: 45.6789 }
const workout = { id: 'workout-1', date: today, type: 'strength', durationMinutes: 60, sets: [{ weight: 82.25, reps: 8 }] }

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page)
  await page.goto('/today')
  await seedDatabase(page, { meals: [meal], workouts: [workout], weightLogs: [{ id: 'weight-1', date: today, weightKg: 80.46, smoothedWeightKg: 80.46 }] })
  await setLocale(page, 'de')
})

test('German mode shows no English text and no long decimals', async ({ page }) => {
  const pattern = new RegExp(`(?<![\\p{L}-])(${ENGLISH.join('|')})(?![\\p{L}-])`, 'iu')
  const found: string[] = []

  for (const route of routes) {
    await page.goto(route)
    await expect(page.locator('main .rounded-card, main h2, [role="dialog"]').first(), route).toBeVisible()
    await page.waitForTimeout(400)
    const texts = await page.evaluate(() => [
      ...document.body.innerText.split('\n'),
      ...Array.from(document.querySelectorAll('[aria-label], [placeholder], [title]')).flatMap((element) =>
        ['aria-label', 'placeholder', 'title'].flatMap((name) => element.getAttribute(name) ?? [])),
    ])
    for (const text of texts) {
      if (pattern.test(text) || /\d,\d{3,}/.test(text)) found.push(`${route}: ${text}`)
    }
  }

  expect([...new Set(found)]).toEqual([])
})

test('decimal fields take a comma', async ({ page }) => {
  await page.goto('/more/profile')
  const height = page.getByLabel('Größe (cm)')
  await height.fill('')
  await height.pressSequentially('180,5')
  await expect(height).toHaveValue('180,5')

  await page.goto('/progress')
  await page.getByRole('button', { name: 'Gewicht hinzufügen' }).first().click()
  const weight = page.getByRole('dialog').getByLabel('Gewicht (kg)')
  await weight.fill('80,5')
  await page.getByRole('button', { name: 'Gewicht speichern' }).click()
  await expect(page.getByRole('status').filter({ hasText: '80,5 kg' })).toBeVisible()
})
