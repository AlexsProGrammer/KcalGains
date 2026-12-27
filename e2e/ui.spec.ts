import { expect, test, type Locator, type Page } from '@playwright/test'
import { seedDatabase, skipOnboarding } from './helpers'

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page)
})

async function insideScreen(page: Page, locator: Locator) {
  const screen = page.viewportSize()!
  // Polled, because the dialog slides in.
  await expect.poll(async () => {
    const box = await locator.boundingBox()
    return box !== null && box.x >= 0 && box.y >= 0 && box.x + box.width <= screen.width && box.y + box.height <= screen.height
  }).toBe(true)
}

type Case = { name: string; route: string; open: (page: Page) => Locator; buttons?: string[] }

const dialogs: Case[] = [
  { name: 'quick actions', route: '/today', open: (page) => page.getByRole('button', { name: 'Quick actions' }) },
  { name: 'meal editor', route: '/nutrition', open: (page) => page.getByRole('button', { name: 'Add meal' }), buttons: ['Save meal'] },
  { name: 'weight', route: '/progress', open: (page) => page.getByRole('button', { name: 'Add weight' }), buttons: ['Save weight'] },
  { name: 'training preset', route: '/more/training', open: (page) => page.getByRole('button', { name: 'Add new preset' }), buttons: ['Save preset'] },
  { name: 'exercise', route: '/more/training', open: (page) => page.getByRole('button', { name: 'Add exercise' }), buttons: ['Save exercise'] },
  { name: 'food detail', route: '/nutrition?tab=library', open: (page) => page.locator('article > button').first(), buttons: ['Edit'] },
  { name: 'barcode scanner', route: '/nutrition?tab=barcode', open: (page) => page.getByRole('button', { name: 'Scan', exact: true }) },
  { name: 'exercise picker', route: '/train', open: (page) => page.getByRole('button', { name: 'Exercise', exact: true }) },
  { name: 'AI prompt', route: '/more/ai', open: (page) => page.getByRole('button', { name: 'Generate prompt' }) },
  { name: 'AI paste', route: '/more/ai', open: (page) => page.getByRole('button', { name: 'Paste AI response' }) },
]

for (const { name, route, open, buttons = [] } of dialogs) {
  test(`the ${name} dialog fits, closes with Escape and returns the focus`, async ({ page }) => {
    await page.goto(route)
    const opener = open(page)
    await opener.click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await insideScreen(page, dialog.getByRole('button', { name: 'Close' }).first())
    for (const button of buttons) await insideScreen(page, dialog.getByRole('button', { name: button, exact: true }))

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(opener).toBeFocused()
  })
}

test('Save stays visible while a food is edited', async ({ page }) => {
  await page.goto('/nutrition?tab=library')
  await page.locator('article > button').first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Edit' }).click()
  await insideScreen(page, dialog.locator('button[type="submit"]'))
})

test('closing with unsaved changes asks first', async ({ page }) => {
  await page.goto('/progress')
  await page.getByRole('button', { name: 'Add weight' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('80.0').fill('81')

  page.once('dialog', (confirm) => void confirm.dismiss())
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()

  page.once('dialog', (confirm) => void confirm.accept())
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('the wizard fits the screen and a tap beside it does not skip it', async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ ...testInfo.project.use, baseURL })
  const page = await context.newPage()
  await page.goto('/today')
  const dialog = page.getByRole('dialog')
  await insideScreen(page, dialog.getByRole('button', { name: 'Continue' }))
  await insideScreen(page, dialog.getByRole('button', { name: 'Close' }))

  await page.mouse.click(5, 5)
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await context.close()
})

test('the + button and the rest timer stay clear of the navigation', async ({ page }) => {
  await page.goto('/train')
  await page.getByRole('button', { name: 'Exercise', exact: true }).click()
  await page.getByRole('dialog').locator('.space-y-1 > button').first().click()
  await page.getByRole('button', { name: 'Add set' }).click()
  await page.getByRole('button', { name: 'Mark set complete' }).click()

  const timer = page.getByTestId('rest-timer')
  const plus = page.getByRole('button', { name: 'Quick actions' })
  await expect(timer).toBeVisible()

  const [timerBox, plusBox, navBox] = await Promise.all([timer.boundingBox(), plus.boundingBox(), page.locator('nav.fixed').boundingBox()])
  expect(timerBox!.y + timerBox!.height).toBeLessThanOrEqual(plusBox!.y)
  if (navBox) expect(plusBox!.y + plusBox!.height).toBeLessThanOrEqual(navBox.y)

  await timer.getByRole('button', { name: 'Add 30 seconds' }).click()
  await expect(timer).toContainText(/Rest [12]:\d\d/)
  await timer.getByRole('button', { name: 'Stop rest timer' }).click()
  await expect(timer).toHaveCount(0)
})

test('there is no + button on the More pages or while typing', async ({ page }) => {
  await page.goto('/more/profile')
  await expect(page.getByRole('button', { name: 'Quick actions' })).toHaveCount(0)

  await page.goto('/nutrition?tab=barcode')
  const plus = page.getByRole('button', { name: 'Quick actions' })
  await expect(plus).toBeVisible()
  await page.getByPlaceholder(/barcode/i).focus()
  await expect(plus).toBeHidden()
})

test('a deleted meal can be restored', async ({ page }) => {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })
  await page.goto('/nutrition')
  await seedDatabase(page, { meals: [{ id: 'meal-1', date: today, mealType: 'lunch', items: [], totalCalories: 432, totalProtein: 20, totalCarbs: 40, totalFat: 10 }] })
  await page.reload()

  await page.getByRole('button', { name: 'Delete lunch meal' }).click()
  await expect(page.getByText('Lunch deleted', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Delete lunch meal' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Delete lunch meal' })).toBeVisible()
})

test('a quick action opens the next dialog and leaves the page usable', async ({ page }) => {
  await page.goto('/today')
  await page.getByRole('button', { name: 'Quick actions' }).click()
  await page.getByRole('button', { name: 'Log weight' }).click()
  await expect(page.getByRole('dialog', { name: 'Log weight' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Previous day' }).click()
})

test('a food deleted from its dialog and a preset can be restored', async ({ page }) => {
  await page.goto('/nutrition?tab=library')
  await seedDatabase(page, {
    foods: [{ id: 'mine', name: 'Aaa own food', servingSize: 100, calories: 100, protein: 1, carbs: 1, fat: 1, fiber: 0, allergenTags: [], isCustom: true, createdAt: '2026-12-01T00:00:00.000Z' }],
  })
  await page.reload()
  await page.getByRole('button', { name: /Aaa own food/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Delete/ }).click()
  await expect(page.getByRole('button', { name: /Aaa own food/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: /Aaa own food/ })).toBeVisible()

  await page.goto('/more/training')
  const remove = page.getByRole('button', { name: /^Remove/ }).first()
  const label = await remove.getAttribute('aria-label')
  await remove.click()
  await expect(page.getByRole('button', { name: label!, exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: label!, exact: true })).toBeVisible()
})
