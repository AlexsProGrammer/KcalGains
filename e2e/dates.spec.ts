import { expect, test } from '@playwright/test'
import { seedDatabase, skipOnboarding } from './helpers'

// 00:30 in Berlin is still the previous day in UTC.
const HALF_PAST_MIDNIGHT = new Date('2026-07-15T00:30:00+02:00')

const favorite = {
  id: 'favorite-1',
  label: 'Night snack',
  mealType: 'snack',
  items: [],
  totalCalories: 432,
  totalProtein: 20,
  totalCarbs: 40,
  totalFat: 10,
  createdAt: '2026-07-01T00:00:00.000Z',
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(HALF_PAST_MIDNIGHT)
  await skipOnboarding(page)
  await page.addInitScript((value) => window.localStorage.setItem('kcalgains.favoriteMeals', value), JSON.stringify([favorite]))
})

test('a meal logged after midnight appears on Today', async ({ page }) => {
  await page.goto('/nutrition?tab=favorites')
  await page.getByRole('button', { name: 'Add to log' }).click()

  // Wait for the write before leaving: loading another page could abort it.
  await expect.poll(() => page.evaluate(() => new Promise<string[]>((resolve) => {
    const open = indexedDB.open('KcalGains')
    open.onsuccess = () => {
      const all = open.result.transaction('meals').objectStore('meals').getAll()
      all.onsuccess = () => {
        open.result.close()
        resolve(all.result.map((meal) => meal.date))
      }
    }
  }))).toEqual(['2026-07-15'])

  await page.goto('/today')
  await expect(page.getByText('432').first()).toBeVisible()
})

test('Today and Train show the training day of the local date', async ({ page }) => {
  await page.goto('/today')
  await seedDatabase(page, {
    trainingContext: [{
      id: 'training-context-2026-07-15',
      date: '2026-07-15',
      sportType: 'cardio',
      intensity: 'moderate',
      durationMinutes: 60,
      seasonPhase: 'offseason',
    }],
  })

  await page.goto('/today')
  await expect(page.getByText(/cardio/i).first()).toBeVisible()

  await page.goto('/train')
  await expect(page.getByText(/60 min/).first()).toBeVisible()
})
