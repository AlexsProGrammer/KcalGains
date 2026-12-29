import { expect, test, type Page } from '@playwright/test'
import { seedDatabase, skipOnboarding } from './helpers'

const day = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })

const food = {
  id: 'oats', name: 'Test oats', barcode: '40000000', servingSize: 50, calories: 400, protein: 10, carbs: 60, fat: 8, fiber: 0,
  allergenTags: [], allergenStatus: 'known', isCustom: true, createdAt: '2026-12-01T00:00:00.000Z',
}

const earlier = {
  id: 'earlier', date: day(-2), mealType: 'breakfast', totalCalories: 320, totalProtein: 8, totalCarbs: 48, totalFat: 6.4, totalMicros: {},
  items: [{ foodId: 'oats', name: 'Test oats', kind: 'food', amountInGrams: 80, calories: 320, protein: 8, carbs: 48, fat: 6.4 }],
}

async function open(page: Page, rows: Record<string, object[]> = { foods: [food], meals: [earlier] }) {
  await skipOnboarding(page)
  await page.goto('/today')
  await seedDatabase(page, rows)
  await page.reload()
}

const meals = (page: Page) => page.evaluate(() => new Promise<Array<{ date: string; totalCalories: number; items: unknown[] }>>((resolve) => {
  const request = indexedDB.open('KcalGains')
  request.onsuccess = () => {
    const all = request.result.transaction('meals').objectStore('meals').getAll()
    all.onsuccess = () => { request.result.close(); resolve(all.result) }
  }
}))

const onDay = async (page: Page, date: string) => (await meals(page)).filter((meal) => meal.date === date)

test('a recent food is logged from Today in three taps, and undo takes it back', async ({ page }) => {
  await open(page)

  await page.getByRole('button', { name: 'Add food' }).click()
  await page.getByRole('option', { name: /Test oats/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Log', exact: true }).click()

  // The amount logged last is preselected.
  await expect.poll(async () => (await onDay(page, day())).map((meal) => meal.totalCalories)).toEqual([320])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await onDay(page, day())).length).toBe(0)
})

test('a scanned barcode is logged with the entered amount on the selected day', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Previous day' }).click()

  await page.getByRole('button', { name: 'Quick actions' }).click()
  await page.getByRole('button', { name: 'Scan barcode' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox', { name: 'Manual barcode' }).fill('40000000')
  await dialog.getByRole('button', { name: 'Lookup' }).click()

  await dialog.getByLabel('Amount (g)').fill('0')
  await dialog.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Enter an amount above 0 g.')

  await dialog.getByLabel('Amount (g)').fill('150')
  await expect(dialog.getByText('600 kcal', { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Log', exact: true }).click()

  await expect(page.getByText(/^Added to .+ on /).first()).toBeVisible()
  await expect.poll(async () => (await onDay(page, day(-1))).map((meal) => meal.totalCalories)).toEqual([600])
  expect(await onDay(page, day())).toEqual([])
})

test('a meal for yesterday is added, edited and deleted from Today', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Previous day' }).click()

  await page.getByRole('button', { name: 'Add food' }).click()
  await page.getByRole('option', { name: /Test oats/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Log', exact: true }).click()
  await expect.poll(async () => (await onDay(page, day(-1))).length).toBe(1)

  // The day stays selected on Nutrition.
  await page.getByRole('link', { name: 'Nutrition' }).filter({ visible: true }).click()
  await expect(page.getByTestId('selected-day')).not.toContainText('Today')
  await page.getByRole('link', { name: 'Today', exact: true }).filter({ visible: true }).click()

  await page.getByRole('button', { name: /^Edit .+ meal$/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Amount of Test oats in grams').fill('100')
  await dialog.getByRole('button', { name: 'Save meal' }).click()
  await expect.poll(async () => (await onDay(page, day(-1))).map((meal) => meal.totalCalories)).toEqual([400])

  await page.getByRole('button', { name: /^Delete .+ meal$/ }).click()
  await expect.poll(async () => (await onDay(page, day(-1))).length).toBe(0)
})

test('an empty meal and a quick entry without a name save nothing', async ({ page }) => {
  await open(page)
  await page.goto('/nutrition')
  await page.getByRole('button', { name: 'Add meal' }).click()
  const dialog = page.getByRole('dialog')

  await dialog.getByRole('button', { name: 'Save meal' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Add at least one food or quick entry.')

  await dialog.getByRole('button', { name: 'Quick entry' }).click()
  await dialog.getByRole('button', { name: 'Add entry' }).click()
  await expect(dialog.getByText('Enter a name.')).toBeVisible()
  expect(await onDay(page, day())).toEqual([])
})

test('an old meal keeps its name after its food is deleted', async ({ page }) => {
  await open(page, { meals: [earlier] })
  await page.goto('/nutrition')
  await page.getByRole('button', { name: 'Previous day' }).click()
  await page.getByRole('button', { name: 'Previous day' }).click()

  await page.getByRole('button', { name: 'Edit breakfast meal' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Amount of Test oats in grams').fill('40')
  await dialog.getByRole('button', { name: 'Save meal' }).click()

  await expect.poll(async () => (await onDay(page, day(-2))).map((meal) => meal.totalCalories)).toEqual([160])
})

test('a favorite gets a name, and the same items are not saved twice', async ({ page }) => {
  await open(page)
  await page.goto('/nutrition')
  await page.getByRole('button', { name: 'Previous day' }).click()
  await page.getByRole('button', { name: 'Previous day' }).click()

  await page.getByRole('button', { name: 'Save breakfast meal to favorites' }).click()
  await page.getByRole('dialog').getByLabel('Name of this favorite').fill('Porridge')
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()

  await page.getByRole('button', { name: 'Save breakfast meal to favorites' }).click()
  await expect(page.getByRole('dialog')).toContainText('already saved as “Porridge”')
})

test('an AI answer is logged once, on the chosen day', async ({ page }) => {
  await open(page)
  await page.goto('/more/ai')
  await page.getByRole('button', { name: 'Paste AI response' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('textarea').fill(JSON.stringify({
    title: 'Bowl', totalCalories: 390, totalProtein: 9, totalCarbs: 84, totalFat: 1,
    items: [{ name: 'Cooked rice', grams: 300, calories: 390, protein: 9, carbs: 84, fat: 1 }],
  }))
  await dialog.getByLabel('Day', { exact: true }).fill(day(-1))
  await dialog.getByRole('button', { name: 'Log meal and save foods' }).click()

  await expect(dialog.getByRole('button', { name: 'Log meal and save foods' })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'View meal' }).click()
  await expect(page.getByTestId('selected-day')).not.toContainText('Today')
  await expect(page.getByRole('button', { name: /^Edit .+ meal$/ })).toBeVisible()
  expect((await onDay(page, day(-1))).map((meal) => meal.totalCalories)).toEqual([390])
})

test('the library logs from a search result, and "Start workout" opens the session', async ({ page }) => {
  await open(page)
  await page.goto('/nutrition?tab=library')
  await page.locator('article', { hasText: 'Test oats' }).getByRole('button', { name: 'Log', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Log', exact: true }).click()
  await expect.poll(async () => (await onDay(page, day())).length).toBe(1)

  await page.getByRole('button', { name: 'Quick actions' }).click()
  await page.getByRole('button', { name: 'Start workout' }).click()
  await expect(page).toHaveURL(/\/train$/)
  await expect(page.getByRole('button', { name: 'Exercise', exact: true })).toBeInViewport()
})
