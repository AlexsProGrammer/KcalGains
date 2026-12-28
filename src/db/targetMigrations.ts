import type { Transaction } from 'dexie'
import { restoreUnchanged } from '@/db/timestamps'
import { DEFAULT_APP_SETTINGS } from '@/schemas/settings.schema'
import { MICRONUTRIENT_KEYS, resolveMicronutrientTargets } from '@/services/micronutrientTargetService'
import { weightId } from '@/schemas/weightLog.schema'

type Loose = Record<string, any>

const isObject = (value: unknown): value is Loose => value !== null && typeof value === 'object' && !Array.isArray(value)

/** Records that are already right are returned as the same object. */
function onePerDay(records: unknown[], idFor: (date: string) => string, merge: (group: Loose[]) => Loose): unknown[] {
  const groups = new Map<string, Loose[]>()
  const result: unknown[] = []

  for (const record of records) {
    if (!isObject(record) || typeof record.date !== 'string') {
      result.push(record)
      continue
    }
    const group = groups.get(record.date)
    if (group) group.push(record)
    else groups.set(record.date, [record])
  }

  for (const [date, group] of groups) {
    const id = idFor(date)
    const kept = group.length === 1 ? group[0] : merge(group)
    result.push(kept.id === id ? kept : { ...kept, id })
  }

  return result
}

/** Keeps the newest entry of a day. Without timestamps, the average, with the original values in the note. */
export function mergeWeightsPerDay(entries: unknown[]): unknown[] {
  return onePerDay(entries, weightId, (group) => {
    const stamped = group.filter((entry) => typeof entry.updatedAt === 'string')
    if (stamped.length > 0) return stamped.reduce((newest, entry) => (entry.updatedAt > newest.updatedAt ? entry : newest))

    const values = group.map((entry) => Number(entry.weightKg))
    const average = Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2))
    const notes = group.map((entry) => entry.note).filter(Boolean)
    return {
      ...group[0],
      weightKg: average,
      smoothedWeightKg: average,
      note: [...notes, `Average of ${values.map((value) => `${value} kg`).join(', ')}`].join(' · '),
    }
  })
}

/** Daily logs are stored under their date. */
export const rekeyDailyLogs = (logs: unknown[]): unknown[] => onePerDay(logs, (date) => date, (group) => group[group.length - 1])

/** Older versions stored every micronutrient target, also those nobody had changed. */
export function dropDefaultMicronutrientTargets<T>(profile: T): T {
  if (!isObject(profile) || !isObject(profile.micronutrientTargets)) return profile

  const defaults = [resolveMicronutrientTargets({ sex: 'male' }), resolveMicronutrientTargets({ sex: 'female' })]
  const stored = profile.micronutrientTargets
  const changed = Object.fromEntries(
    MICRONUTRIENT_KEYS.filter((key) => {
      const value = stored[key]
      if (value === undefined) return false
      return !defaults.some((set) => {
        // With the reduction that older versions applied from age 65.
        const reduced = key === 'vitaminDMcg' ? Math.max(15, set[key] * 0.8) : key === 'calciumMg' ? Math.max(800, set[key] * 0.9) : set[key]
        return Math.abs(value - set[key]) < 0.001 || Math.abs(value - reduced) < 0.001
      })
    }).map((key) => [key, stored[key]]),
  )

  if (Object.keys(changed).length === Object.keys(stored).length) return profile
  const next: Loose = { ...profile, micronutrientTargets: changed }
  if (Object.keys(changed).length === 0) delete next.micronutrientTargets
  return next as T
}

/** For settings of a user from before the setting: their activity level contains sport. */
export function keepTrainingInActivity(settings: Loose): void {
  if (settings.trainingCalories !== undefined) return
  settings.trainingCalories = 'included'
  settings.trainingCaloriesNotice = true
}

export async function rewrite(transaction: Transaction, name: string, change: (records: unknown[]) => unknown[]): Promise<void> {
  const table = transaction.table(name)
  const records = await table.toArray()
  const next = change(records)
  const known = new Set<unknown>(records)
  if (next.length === records.length && next.every((record) => known.has(record))) return

  await table.clear()
  await table.bulkAdd(next.map((record) => restoreUnchanged(record)))
}

/** One weight per day, dated daily logs, and no stored defaults. */
export async function unifyTargetData(transaction: Transaction): Promise<void> {
  await rewrite(transaction, 'weightLogs', mergeWeightsPerDay)
  await rewrite(transaction, 'dailyLogs', rekeyDailyLogs)

  await transaction
    .table('profile')
    .toCollection()
    .modify((profile: Loose, ref: { value: Loose }) => {
      delete profile.sweatType
      ref.value = dropDefaultMicronutrientTargets(profile)
    })

  // Without a profile there were no targets to keep.
  const hasProfile = (await transaction.table('profile').count()) > 0
  const settings = transaction.table('settings')
  if (hasProfile && (await settings.count()) === 0) await settings.add({ ...DEFAULT_APP_SETTINGS })
  await settings.toCollection().modify((record: Loose) => {
    delete record.snapshotTargetsToDailyLog
    if (hasProfile) keepTrainingInActivity(record)
  })
}
