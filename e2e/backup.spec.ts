import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { seedDatabase, skipOnboarding } from './helpers'

const weight = { id: 'weight-1', date: '2026-07-01', weightKg: 81.5, smoothedWeightKg: 81.5 }

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page)
})

test('a backup restores data on a fresh profile after a preview and a confirmation', async ({ page, browser }) => {
  await page.goto('/more/data')
  await seedDatabase(page, { weightLogs: [weight] })

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export Backup (.json)' }).click()
  const path = await (await download).path()
  expect(JSON.parse(await readFile(path, 'utf8'))).toMatchObject({ version: 6, weightLogs: [weight] })

  const context = await browser.newContext({ ignoreHTTPSErrors: true })
  const fresh = await context.newPage()
  await skipOnboarding(fresh)
  await fresh.goto('https://localhost:4173/more/data')
  await fresh.getByLabel('Import mode').selectOption('overwrite')
  await fresh.locator('input[type="file"]').setInputFiles(path)
  await expect(fresh.getByText('0 now → 1 from the file')).toBeVisible()

  const safetyBackup = fresh.waitForEvent('download')
  fresh.once('dialog', (dialog) => void dialog.accept())
  await fresh.getByRole('button', { name: 'Overwrite my data' }).click()
  expect((await safetyBackup).suggestedFilename()).toContain('safety')
  await expect(fresh.getByText('Backup imported.')).toBeVisible()
  await context.close()
})

test('the production build has no developer section, and reset needs the typed word', async ({ page }) => {
  await page.goto('/more/developer')
  await expect(page.getByRole('link', { name: 'Developer' })).toHaveCount(0)
  await expect(page.getByText('Database debugger')).toHaveCount(0)

  await page.goto('/more/danger')
  const reset = page.getByRole('button', { name: 'Delete all local data and reset the app' })
  await expect(reset).toBeDisabled()
  await page.getByRole('textbox').fill('RESET')
  await expect(reset).toBeEnabled()
})
