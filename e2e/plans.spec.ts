import { expect, test } from '@playwright/test'
import { seedDatabase, skipOnboarding } from './helpers'

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

const plan = (reps: number) => ({
  id: 'plan', title: 'My plan', repeatWeeks: 999, weekStart: '2026-01-05', completedDayIds: [],
  days: DAY_KEYS.map((dayKey) => ({
    id: dayKey, dayKey, label: dayKey, trainingMode: 'strength',
    exercises: [{ id: 'e', exerciseId: 'bench', name: 'Bench', sets: [{ id: 's', reps, weightKg: 60 }] }],
  })),
})

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page)
})

test('today\'s session is started, finished and ticked', async ({ page }) => {
  await page.goto('/today')
  await seedDatabase(page, { trainingPlans: [plan(8)] })
  await page.goto('/train')

  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page.getByRole('button', { name: 'Finish workout' })).toBeHidden()

  await expect(page.getByText('Done', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeHidden()

  // Deleting the workout opens the day again.
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible()
})

test('a broken plan does not lock the page and can be repaired', async ({ page }) => {
  await page.goto('/today')
  await seedDatabase(page, { trainingPlans: [plan(5000)] })
  await page.goto('/train')
  await page.getByRole('link', { name: 'Manage plans' }).first().click()
  await page.getByRole('button', { name: 'Repair' }).click()
  await expect(page.getByText('Needs repair')).toBeHidden()
  await expect(page.getByText('1000', { exact: true }).first()).toBeVisible()
})

test('unsaved changes are kept until the user decides', async ({ page }) => {
  await page.goto('/today')
  await seedDatabase(page, { trainingPlans: [plan(8)] })
  await page.goto('/train/plans')
  await page.getByRole('button', { name: 'Edit mode' }).click()
  await page.getByLabel('Training profile name').fill('Renamed')
  await page.getByRole('link', { name: 'Back to Train' }).click()

  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(page).toHaveURL(/\/train\/plans$/)
  await page.getByRole('link', { name: 'Back to Train' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/train$/)
  await expect(page.getByText('Renamed')).toBeVisible()
})

test('the wizard leads to a day that can be started, ticked and seen in Progress', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 28, 10, 0)) // a Monday, a training day of the starter plan
  await page.addInitScript(() => window.localStorage.removeItem('kcalgains.onboardingState'))
  await page.goto('/onboarding')
  const next = () => page.getByRole('button', { name: 'Continue' }).click()
  await next()
  await page.getByLabel(/height/i).fill('180')
  await page.getByLabel(/birth year/i).fill('1995')
  await page.getByLabel(/^sex/i).selectOption('male')
  for (let step = 0; step < 4; step += 1) await next()
  await page.getByLabel(/weight \(kg\)/i).fill('80')
  await next()
  await page.getByRole('button', { name: /finish setup/i }).click()
  await expect(page.getByRole('button', { name: /finish setup/i })).toBeHidden()
  await page.goto('/train')

  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Exercise' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /bench/i }).first().click()
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page.getByRole('button', { name: 'Finish workout' })).toBeHidden()
  await expect(page.getByText('Done', { exact: true })).toBeVisible()

  await page.goto('/progress')
  await page.getByText('List', { exact: true }).click()
  await expect(page.getByText('Workout history')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Delete' }).first()).toBeVisible()
  await expect(page.getByText('No workouts logged yet.')).toBeHidden()
})
