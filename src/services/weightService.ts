import { db } from '@/db'
import { WeightEntrySchema, weightId } from '@/schemas/weightLog.schema'
import type { AppSettings, Profile, WeightEntry } from '@/types'

/**
 * The only way a weight is written. Logging a day again updates it.
 * Without a `note` the stored one stays; an empty one removes it.
 */
export async function saveWeight(date: string, weightKg: number, note?: string): Promise<WeightEntry> {
  return db.transaction('rw', db.weightLogs, async () => {
    const existing = await db.weightLogs.where('date').equals(date).toArray()
    const entry = WeightEntrySchema.parse({
      id: weightId(date),
      date,
      weightKg,
      smoothedWeightKg: weightKg,
      note: (note === undefined ? existing[0]?.note : note.trim()) || undefined,
    })

    await db.weightLogs.bulkDelete(existing.map((other) => other.id).filter((id) => id !== entry.id))
    await db.weightLogs.put(entry)
    return entry
  })
}

/** The latest entry up to that date, or the profile weight. */
export function getWeightForDate(
  entries: WeightEntry[],
  profile: Profile | null | undefined,
  settings: Pick<AppSettings, 'moduleChaining' | 'autoWeightFromLogs'>,
  dateKey: string,
): number | undefined {
  if (settings.moduleChaining && settings.autoWeightFromLogs) {
    let latest: WeightEntry | undefined
    for (const entry of entries) {
      if (entry.date <= dateKey && (!latest || entry.date > latest.date)) latest = entry
    }
    if (latest) return latest.weightKg
  }

  return profile?.weightKg
}
