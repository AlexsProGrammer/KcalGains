import { afterEach, beforeAll, expect, it } from 'vitest'
import { toastStore } from '@/components/ui/toastStore'
import { db } from '@/db'
import { deleteWithUndo } from '@/services/deleteWithUndo'

beforeAll(async () => { await db.open() })
afterEach(async () => {
  toastStore.clear()
  await db.weightLogs.clear()
})

/** Written past the hooks, like a record from before timestamps existed. */
async function storeRaw(record: object) {
  await new Promise<void>((resolve, reject) => {
    const request = db.backendDB().transaction('weightLogs', 'readwrite')
    request.objectStore('weightLogs').put(record)
    request.oncomplete = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

async function undo() {
  const [toast] = toastStore.get()
  toast.onUndo?.()
  await expect.poll(() => db.weightLogs.count()).toBe(1)
}

it.each([
  ['with a timestamp', { updatedAt: '2026-07-02T08:00:00.000Z' }],
  ['without a timestamp', {}],
])('puts back an identical record %s', async (_name, extra) => {
  const record = { id: 'w1', date: '2026-07-01', weightKg: 80, smoothedWeightKg: 80, ...extra }
  await storeRaw(record)

  await deleteWithUndo(db.weightLogs, record, '80 kg')
  expect(await db.weightLogs.count()).toBe(0)
  expect(toastStore.get()).toMatchObject([{ message: '80 kg deleted', duration: 6000 }])

  await undo()
  expect(await db.weightLogs.get('w1')).toStrictEqual(record)
})
