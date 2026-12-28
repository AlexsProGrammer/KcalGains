import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { FitnessTrackerDB } from '@/db/schema'
import { dropDefaultMicronutrientTargets, mergeWeightsPerDay } from '@/db/targetMigrations'

async function seedVersion16(rows: Record<string, object[]>) {
  const old = new Dexie('KcalGains')
  old.version(16).stores({
    foods: 'id, name, brand, barcode, isCustom, createdAt',
    meals: 'id, date, mealType, [date+mealType]',
    workouts: 'id, date, type',
    dailyLogs: 'id, date',
    profile: 'id',
    weightLogs: 'id, date',
    exerciseDefinitions: 'id, name, category',
    settings: 'id',
    trainingContext: 'id, date',
    trainingPlans: 'id, weekStart, goal, sportType',
  })
  for (const [table, entries] of Object.entries(rows)) await old.table(table).bulkAdd(entries)
  old.close()
}

const weight = (id: string, date: string, weightKg: number, extra: object = {}) => ({ id, date, weightKg, smoothedWeightKg: weightKg, ...extra })

async function upgrade() {
  const db = new FitnessTrackerDB()
  const result = {
    weights: await db.weightLogs.orderBy('date').toArray(),
    logs: await db.dailyLogs.toArray(),
    profile: (await db.profile.toArray())[0] as unknown as Record<string, unknown> | undefined,
    settings: (await db.settings.toArray())[0],
  }
  db.close()
  return result
}

afterEach(async () => {
  await Dexie.delete('KcalGains')
})

describe('version 17: shared day data', () => {
  it('keeps the newest weight of a day, or the average without timestamps', async () => {
    await seedVersion16({
      weightLogs: [
        weight('a', '2026-12-01', 80, { updatedAt: '2026-12-01T08:00:00.000Z' }),
        weight('b', '2026-12-01', 81, { updatedAt: '2026-12-01T20:00:00.000Z' }),
        weight('c', '2026-12-02', 80, { note: 'Morning' }),
        weight('d', '2026-12-02', 81),
        weight('e', '2026-12-03', 82),
      ],
    })

    const { weights } = await upgrade()

    expect(weights).toMatchObject([
      { id: 'weight-2026-12-01', weightKg: 81 },
      { id: 'weight-2026-12-02', weightKg: 80.5, note: 'Morning · Average of 80 kg, 81 kg' },
      { id: 'weight-2026-12-03', weightKg: 82 },
    ])
    // Rekeying is not an edit.
    expect(weights[2].updatedAt).toBeUndefined()
  })

  it('keeps training in the activity level of existing users', async () => {
    await seedVersion16({
      profile: [{ id: 'primary-profile', sweatType: 'normal', micronutrientTargets: { ironMg: 15, zincMg: 20, vitaminDMcg: 16 } }],
      settings: [{ id: 'app-settings', snapshotTargetsToDailyLog: true }],
      dailyLogs: [{ id: 'log-1', date: '2026-12-01', targetCalories: 2000 }],
    })

    const { settings, profile, logs } = await upgrade()

    expect(settings).toMatchObject({ trainingCalories: 'included', trainingCaloriesNotice: true })
    expect(settings).not.toHaveProperty('snapshotTargetsToDailyLog')
    expect(profile?.micronutrientTargets).toEqual({ zincMg: 20 })
    expect(profile).not.toHaveProperty('sweatType')
    expect(logs.map((log) => log.id)).toEqual(['2026-12-01'])
  })

  it('leaves a device without a profile on the new default', async () => {
    await seedVersion16({ settings: [{ id: 'app-settings' }] })
    expect((await upgrade()).settings?.trainingCalories).toBeUndefined()
  })

  it('changes nothing on data that is already right', () => {
    const weights = [weight('weight-2026-12-01', '2026-12-01', 80)]
    expect(mergeWeightsPerDay(weights)[0]).toBe(weights[0])
    const profile = { micronutrientTargets: { zincMg: 20 } }
    expect(dropDefaultMicronutrientTargets(profile)).toBe(profile)
  })
})
