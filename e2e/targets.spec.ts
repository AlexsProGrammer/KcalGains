import { expect, test } from '@playwright/test'
import { seedDatabase, skipOnboarding } from './helpers'

const profile = {
  id: 'primary-profile', targetCalories: 2000, targetMacros: { protein: 150, carbs: 200, fat: 65 },
  heightCm: 180, weightKg: 80, birthYear: 1995, sex: 'male', activityLevel: 'light', goal: 'maintain', goalRateKgPerWeek: 0,
}

test('a logged weight reaches Today and Progress', async ({ page }) => {
  await skipOnboarding(page)
  await page.goto('/today')
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  await seedDatabase(page, {
    profile: [profile],
    weightLogs: [{ id: `weight-${today}`, date: today, weightKg: 95, smoothedWeightKg: 95 }],
  })
  await page.reload()

  // 10·95 + 6.25·180 − 5·age + 5, times 1.35 for a lightly active day.
  const calories = Math.round((950 + 1125 - 5 * (now.getFullYear() - 1995) + 5) * 1.35).toLocaleString('en-US')
  await expect(page.getByText('95.0 kg').first()).toBeVisible()
  await expect(page.getByText(`/ ${calories}`).first()).toBeVisible()

  await page.goto('/progress')
  await expect(page.getByText('95.0 kg').first()).toBeVisible()
  await expect(page.getByText(`${calories} kcal/day`).first()).toBeVisible()
})

test('without a profile no target is shown', async ({ page }) => {
  await skipOnboarding(page)
  await page.goto('/today')
  await expect(page.getByText('Complete your profile').first()).toBeVisible()
  await page.goto('/nutrition?tab=plan')
  await expect(page.getByText('Complete your profile').first()).toBeVisible()
})
