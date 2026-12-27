import type { Table } from 'dexie'

type Stamped = { createdAt?: string; updatedAt?: string }

/**
 * Keeps `updatedAt` current, which a backup merge uses to keep the newer record.
 * A timestamp that the write brings along (an import) is left alone.
 */
export function trackUpdatedAt(table: Table<object, string>): void {
  table.hook('creating', (_key, record: Stamped) => {
    record.updatedAt ??= record.createdAt ?? new Date().toISOString()
  })

  table.hook('updating', (changes) =>
    // An edit that rebuilds the record lists `updatedAt` as removed, so test the value.
    (changes as Stamped).updatedAt ? undefined : { updatedAt: new Date().toISOString() },
  )
}
