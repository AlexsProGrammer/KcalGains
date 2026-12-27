import type { Page } from '@playwright/test'

/** Call before the first navigation. */
export async function skipOnboarding(page: Page): Promise<void> {
  await page.addInitScript(() => window.localStorage.setItem('kcalgains.onboardingState', 'completed'))
}

/** Writes rows into the app's database. Call after a page has loaded, then reload or navigate. */
export async function seedDatabase(page: Page, rows: Record<string, object[]>): Promise<void> {
  // The app creates and upgrades the database; wait until it has seeded the foods.
  await page.waitForFunction(async () => {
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
  })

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
