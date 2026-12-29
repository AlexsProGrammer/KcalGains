import { expect, test, type Page } from '@playwright/test'
import { seedDatabase, skipOnboarding } from './helpers'

const day = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })

const logged = (id: string, offset: number, weightKg: number) => ({
  id, date: day(offset), title: 'Push', startTime: `${day(offset)}T10:00:00.000Z`,
  exercises: [{ exerciseId: '00000000-0000-4000-8000-000000000001', exerciseName: 'Barbell Bench Press', sets: [{ setId: 's', setNumber: 1, type: 'normal', weightKg, reps: 8, isCompleted: true }] }],
})

const rows = {
  meals: [{ id: 'meal-1', date: day(), mealType: 'lunch', items: [{ foodId: 'x', name: 'Rice', kind: 'food', amountInGrams: 100, calories: 400, protein: 10, carbs: 80, fat: 2 }], totalCalories: 400, totalProtein: 10, totalCarbs: 80, totalFat: 2 }],
  workouts: [logged('11111111-1111-4111-8111-111111111111', -8, 60), logged('22222222-2222-4222-8222-222222222222', -1, 65)],
  weightLogs: [{ id: `weight-${day(-1)}`, date: day(-1), weightKg: 81.5, smoothedWeightKg: 81.5 }],
  foods: [{ id: 'mine', name: 'My shake', servingSize: 100, calories: 100, protein: 20, carbs: 3, fat: 1, fiber: 0, allergenTags: [], isCustom: true, createdAt: new Date().toISOString() }],
}

const stored = (page: Page, table: string) => page.evaluate((name) => new Promise<Array<Record<string, unknown>>>((resolve) => {
  const request = indexedDB.open('KcalGains')
  request.onsuccess = () => {
    const all = request.result.transaction(name).objectStore(name).getAll()
    all.onsuccess = () => { request.result.close(); resolve(all.result) }
  }
}), table)

test('every history entry opens its editor', async ({ page }, testInfo) => {
  await skipOnboarding(page)
  await page.goto('/progress')
  await seedDatabase(page, rows)
  await page.reload()

  await expect(page.locator('.recharts-bar-rectangle path').first()).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('graph.png'), fullPage: true })
  await page.getByText('List', { exact: true }).click()
  await expect(page.getByText('New record')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('list.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)

  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: /^Lunch ·/ }).click()
  await expect(dialog.getByRole('button', { name: 'Save meal' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: /^My shake/ }).click()
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: /^81.5 kg/ }).click()
  await dialog.getByLabel('Weight (kg)').fill('80,4')
  await dialog.getByLabel('Weight (kg)').press('Enter')
  await expect.poll(async () => (await stored(page, 'weightLogs')).map((entry) => entry.weightKg)).toEqual([80.4])

  await page.getByRole('button', { name: /^Push/ }).first().click()
  await expect(dialog.getByText(/Last time: 1 × 8 at 60 kg/)).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('workout.png') })
  await dialog.getByLabel('Duration (min)').fill('45')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(async () => (await stored(page, 'workouts')).map((entry) => entry.durationMinutes).filter(Boolean)).toEqual([45])
})
