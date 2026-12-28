import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FitnessTrackerDB } from '@/db/schema'

async function seedVersion13(plans: object[], contexts: object[], settings: object[] = []) {
  const old = new Dexie('KcalGains')
  old.version(13).stores({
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
  await old.table('trainingPlans').bulkAdd(plans)
  await old.table('trainingContext').bulkAdd(contexts)
  await old.table('settings').bulkAdd(settings)
  old.close()
}

const context = (date: string, extra: object = {}) => ({ id: `training-context-${date}`, date, ...extra })

describe('version 14: repair shifted plan dates', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 23, 0, 30))
  })

  afterEach(async () => {
    vi.useRealTimers()
    await Dexie.delete('KcalGains')
  })

  it('moves every week start to a Monday', async () => {
    await seedVersion13(
      [
        { id: 'sunday', weekStart: '2026-12-20' },
        { id: 'monday', weekStart: '2026-12-21' },
        { id: 'thursday', weekStart: '2026-12-24' },
        { id: 'none' },
      ],
      [],
    )

    const db = new FitnessTrackerDB()
    const plans = await db.trainingPlans.toArray()
    db.close()

    expect(Object.fromEntries(plans.map((plan) => [plan.id, plan.weekStart]))).toEqual({
      sunday: '2026-12-21',
      monday: '2026-12-21',
      thursday: '2026-12-21',
      none: undefined,
    })
  })

  it('deletes only future days without a custom mode', async () => {
    await seedVersion13(
      [],
      [context('2026-12-22'), context('2026-12-23'), context('2026-12-24'), context('2026-12-25', { customMode: { id: 'x' } })],
    )

    const db = new FitnessTrackerDB()
    const dates = await db.trainingContext.orderBy('date').toArray()
    db.close()

    // Version 16 also removes today's copied plan day.
    expect(dates.map((entry) => entry.date)).toEqual(['2026-12-22', '2026-12-25'])
  })
})

describe('version 16: follow one plan', () => {
  afterEach(async () => {
    await Dexie.delete('KcalGains')
  })

  it('follows the only plan', async () => {
    await seedVersion13([{ id: 'only' }], [], [{ id: 'app-settings' }])
    const db = new FitnessTrackerDB()
    expect((await db.settings.get('app-settings'))?.activePlanId).toBe('only')
    db.close()
  })

  it('asks when there is more than one plan', async () => {
    await seedVersion13([{ id: 'a' }, { id: 'b' }], [])
    const db = new FitnessTrackerDB()
    expect((await db.settings.get('app-settings'))?.activePlanId).toBeUndefined()
    db.close()
  })
})
