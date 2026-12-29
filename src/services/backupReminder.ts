/**
 * What this device knows about its own backups. Kept in localStorage and left out of
 * backups on purpose: an imported file must not claim that this device was backed up.
 */
const LAST_EXPORT_KEY = 'kcalgains.lastExportAt'
const WARNING_SEEN_KEY = 'kcalgains.storageWarningSeen'
const REMIND_AFTER_MS = 30 * 24 * 60 * 60 * 1000

const listeners = new Set<() => void>()

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Without storage the choice only lasts until the next start.
  }
  listeners.forEach((listener) => listener())
}

export function subscribeBackupReminder(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const lastExportAt = (): number | null => Number(read(LAST_EXPORT_KEY)) || null
export const markExported = (now = Date.now()): void => write(LAST_EXPORT_KEY, String(now))
export const isBackupDue = (last: number | null, now = Date.now()): boolean => last === null || now - last > REMIND_AFTER_MS
export const storageWarningSeen = (): boolean => read(WARNING_SEEN_KEY) === 'true'
export const markStorageWarningSeen = (): void => write(WARNING_SEEN_KEY, 'true')
