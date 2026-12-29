import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db'
import { isBackupDue, lastExportAt } from '@/services/backupReminder'
import { exportDatabaseToJson } from '@/services/backupService'

const DAY = 24 * 60 * 60 * 1000

beforeEach(async () => {
  window.localStorage.clear()
  URL.createObjectURL = vi.fn(() => 'blob:test')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await db.open()
})

describe('backup reminder', () => {
  it('is due without an export and 30 days after one', () => {
    expect(isBackupDue(null)).toBe(true)
    expect(isBackupDue(1000, 1000 + 30 * DAY)).toBe(false)
    expect(isBackupDue(1000, 1000 + 30 * DAY + 1)).toBe(true)
  })

  it('counts full exports only', async () => {
    await exportDatabaseToJson({ meals: false })
    expect(lastExportAt()).toBeNull()

    await exportDatabaseToJson()
    expect(lastExportAt()).not.toBeNull()
  })
})
