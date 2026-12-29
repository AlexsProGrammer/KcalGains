import { showToast } from '@/components/ui/toastStore'
import { restoreUnchanged } from '@/db/timestamps'
import { getDictionary, getLocale } from '@/i18n'

export const UNDO_DURATION_MS = 6000

/** A database table, or anything else that can remove and restore one record. */
export type UndoableTable<T> = {
  get?: (id: string) => PromiseLike<T | undefined> | T | undefined
  delete: (id: string) => unknown
  put: (record: T) => unknown
}

/** Deletes at once and offers to put the same record back. */
export async function deleteWithUndo<T extends { id: string }>(table: UndoableTable<T>, record: T, label: string): Promise<void> {
  // The stored record, not the caller's copy, which a page may have reshaped for display.
  const stored = (await table.get?.(record.id)) ?? record
  await table.delete(record.id)
  showToast(getDictionary(getLocale()).common.deletedItem.replace('{name}', label), {
    duration: UNDO_DURATION_MS,
    onUndo: () => void table.put(restoreUnchanged(stored)),
  })
}
