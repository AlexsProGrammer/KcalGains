import { expect, type Page } from '@playwright/test'

/** Call before the first navigation. */
export async function skipOnboarding(page: Page): Promise<void> {
  await page.addInitScript(() => window.localStorage.setItem('kcalgains.onboardingState', 'completed'))
}

/** Writes rows into the app's database. Call after a page has loaded, then reload or navigate. */
export async function seedDatabase(page: Page, rows: Record<string, object[]>): Promise<void> {
  // The app creates and upgrades the database; wait until it has seeded the foods.
  // Polled from here: `waitForFunction` does not ask an async predicate again after `false`.
  await expect.poll(() => page.evaluate(async () => {
    if (!(await indexedDB.databases()).some((entry) => entry.name === 'KcalGains')) return false
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('KcalGains')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const ready = db.objectStoreNames.contains('foods') && await new Promise<boolean>((resolve) => {
      const request = db.transaction('foods').objectStore('foods').count()
      request.onsuccess = () => resolve(request.result > 0)
    })
    db.close()
    return ready
  })).toBe(true)

  if (Object.keys(rows).length === 0) return

  await page.evaluate(async (data) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('KcalGains')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const transaction = db.transaction(Object.keys(data), 'readwrite')
    for (const [table, entries] of Object.entries(data)) {
      for (const entry of entries) transaction.objectStore(table).put(entry)
    }
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
    })
    db.close()
  }, rows)
}

/** Switches the interface language. Call after a page has loaded, then navigate. */
export async function setLocale(page: Page, locale: 'en' | 'de'): Promise<void> {
  await seedDatabase(page, {})
  // The settings record appears once the app has read it for the first time.
  await expect.poll(() => page.evaluate(() => new Promise<number>((resolve) => {
    const open = indexedDB.open('KcalGains')
    open.onsuccess = () => {
      const request = open.result.transaction('settings').objectStore('settings').count()
      request.onsuccess = () => { open.result.close(); resolve(request.result) }
    }
  }))).toBeGreaterThan(0)
  await page.evaluate((next) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('KcalGains')
    open.onsuccess = () => {
      const transaction = open.result.transaction('settings', 'readwrite')
      const store = transaction.objectStore('settings')
      const request = store.get('app-settings')
      request.onsuccess = () => store.put({ ...request.result, locale: next })
      transaction.oncomplete = () => { open.result.close(); resolve() }
      transaction.onerror = () => reject(transaction.error)
    }
  }), locale)
}

export const ROUTES = ['/today', '/nutrition', '/train', '/train/plans', '/progress', '/more/profile', '/more/data', '/more/ai', '/more/about', '/onboarding']

export async function expectLoaded(page: Page, route: string) {
  await page.goto(route)
  await expect(page.getByTestId('page-skeleton')).toHaveCount(0)
  // The page itself, or the wizard, which is a dialog above it.
  await expect(page.locator('[data-testid="page"] > *, [role="dialog"]').first()).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'could not be loaded' })).toHaveCount(0)
}
