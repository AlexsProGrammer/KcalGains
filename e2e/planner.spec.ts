import { expect, test, type Page } from '@playwright/test'
import { seedDatabase, skipOnboarding } from './helpers'

const day = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })

const food = (id: string, name: string, calories: number, protein: number, carbs: number, fat: number) => ({
  id, name, servingSize: 100, calories, protein, carbs, fat, fiber: 0, allergenTags: [], allergenStatus: 'known', isCustom: true, createdAt: '2026-12-01T00:00:00.000Z',
})

const profile = { id: 'profile', allergens: ['nuts'], targetCalories: 2751, targetMacros: { protein: 170, carbs: 310, fat: 90 }, heightCm: 180, weightKg: 80, birthYear: 1990, sex: 'male' }

async function open(page: Page, route: string) {
  await skipOnboarding(page)
  await page.goto('/today')
  await seedDatabase(page, {
    foods: [food('chicken', 'Test chicken', 110, 23, 0, 1), food('rice', 'Test rice', 350, 7, 78, 1), food('oil', 'Test oil', 900, 0, 0, 100), food('beans', 'Test beans', 90, 5, 14, 1)],
    profile: [profile],
  })
  await page.goto(route)
}

const meals = (page: Page) => page.evaluate(() => new Promise<Array<{ mealType: string; date: string }>>((resolve) => {
  const request = indexedDB.open('KcalGains')
  request.onsuccess = () => {
    const all = request.result.transaction('meals').objectStore('meals').getAll()
    all.onsuccess = () => { request.result.close(); resolve(all.result) }
  }
}))

test('"Log all" creates each planned meal once, and a deleted one can be logged again', async ({ page }) => {
  await open(page, '/nutrition?tab=plan')
  await page.getByRole('button', { name: 'Plan my day' }).click()
  await page.getByRole('button', { name: 'Log all 4 meals' }).dblclick()

  await expect(page.getByText('Logged', { exact: true })).toHaveCount(4)
  await expect.poll(async () => (await meals(page)).length).toBe(4)
  await expect(page.getByRole('button', { name: /^Log all/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Log all 4 meals' })).toBeVisible()
})

test('a plan from yesterday is offered, not shown as today’s', async ({ page }) => {
  await open(page, '/nutrition?tab=plan')
  await page.getByRole('button', { name: 'Plan my day' }).click()
  await expect(page.getByRole('heading', { name: 'Lunch' })).toBeVisible()
  await page.evaluate((date) => {
    const stored = JSON.parse(window.localStorage.getItem('kcalgains.planner.plan')!)
    window.localStorage.setItem('kcalgains.planner.plan', JSON.stringify({ ...stored, date }))
  }, day(-1))
  await page.reload()

  await expect(page.getByText(/^This plan is from /)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Lunch' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Use for today' }).click()
  await expect(page.getByRole('heading', { name: 'Lunch' })).toBeVisible()
})

test('the balancer keeps a typed target and shows a wrong amount at the field', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(error.message))
  await open(page, '/nutrition?tab=balance')

  await expect(page.getByTestId('remaining-basis')).toHaveText(/^([\d,]+) kcal left of \1$/)
  await page.getByLabel('Calories', { exact: true }).fill('600')
  await page.getByRole('combobox', { name: /^Meal/ }).selectOption('dinner')
  await expect(page.getByLabel('Calories', { exact: true })).toHaveValue('600')

  await page.getByRole('combobox', { name: 'Search foods' }).fill('Test rice')
  await page.getByRole('option', { name: /Test rice/ }).click()
  await page.getByLabel('Test rice maximum grams').fill('')
  await expect(page.getByRole('alert')).toHaveText('Enter a maximum.')
  await page.getByLabel('Test rice maximum grams').fill('100')
  await page.getByLabel('Test rice minimum grams').fill('200')
  await expect(page.getByRole('alert')).toHaveText('The minimum is above the maximum.')
  expect(errors).toEqual([])
})
