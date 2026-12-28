import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db'
import { applyImport, exportDatabaseToJson, previewImport, type ImportMode } from '@/services/backupService'
import { BACKUP_TABLES, EXCLUDED_TABLES, LOCAL_BACKUP_KEYS } from '@/services/backupTables'
import { DEFAULT_APP_SETTINGS } from '@/schemas/settings.schema'
import type { Meal } from '@/types'

const STAMP = '2026-12-01T10:00:00.000Z'

const food = (id: string, extra: object = {}) => ({
  id, name: id, servingSize: 100, calories: 100, protein: 10, carbs: 10, fat: 5, fiber: 2,
  allergenTags: [], allergenStatus: 'known', isCustom: true, createdAt: STAMP, updatedAt: STAMP, ...extra,
})

const meal = (id: string, extra: Partial<Meal> = {}): Meal => ({
  id, date: '2026-12-01', mealType: 'lunch',
  items: [{ foodId: 'food-1', name: 'food-1', kind: 'food', amountInGrams: 100, calories: 100, protein: 10, carbs: 10, fat: 5 }],
  totalCalories: 100, totalProtein: 10, totalCarbs: 10, totalFat: 5, totalMicros: {} as Meal['totalMicros'], updatedAt: STAMP, ...extra,
})

const workoutLog = {
  id: '11111111-1111-4111-8111-111111111111', date: '2026-12-01', startTime: STAMP, title: 'Push',
  exercises: [{ exerciseId: 'bench', exerciseName: 'Bench', sets: [] }],
}

const favorite = { id: 'fav-1', label: 'Oats', mealType: 'breakfast', date: '2026-12-01', items: [], createdAt: STAMP }
const plannerPlan = [{ mealType: 'lunch', locked: true }]

const day = (dayKey: string) => ({ id: dayKey, dayKey, label: dayKey, trainingMode: 'rest', exercises: [] })

async function fillEverything() {
  await db.foods.add(food('food-1') as never)
  await db.meals.add(meal('meal-1'))
  await db.workouts.add({ ...workoutLog, updatedAt: STAMP } as never)
  await db.dailyLogs.add({ id: 'log-1', date: '2026-12-01', targetCalories: 2000, targetProtein: 150, targetCarbs: 200, targetFat: 60 })
  await db.profile.add({
    id: 'primary-profile', targetCalories: 2000, targetMacros: { protein: 150, carbs: 200, fat: 60 },
    activityLevel: 'moderate', goal: 'maintain', allergens: [], dietaryPattern: 'standard',
    goalRateKgPerWeek: 0, updatedAt: STAMP,
  })
  await db.weightLogs.add({ id: 'weight-1', date: '2026-12-01', weightKg: 80, smoothedWeightKg: 80, updatedAt: STAMP })
  await db.exerciseDefinitions.add({ id: '00000000-0000-4000-8000-000000000001', name: 'Bench', category: 'chest', defaultRestSeconds: 90 })
  await db.settings.add({ ...DEFAULT_APP_SETTINGS, locale: 'de', foodNotice: { addedAllergens: ['peanuts'], checkFoods: ['Oats'], checkAiFoods: ['Bowl'] }, updatedAt: new Date(STAMP) })
  await db.trainingContext.add({ id: 'training-context-2026-12-01', date: '2026-12-01', sportType: 'strength', intensity: 'moderate', durationMinutes: 60, seasonPhase: 'offseason' })
  await db.trainingPlans.add({
    id: 'plan-1', title: 'Plan', repeatWeeks: 1, weekStart: '2026-11-30', completedDayIds: [], updatedAt: STAMP,
    days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day) as never,
  })
  localStorage.setItem(LOCAL_BACKUP_KEYS.favoriteMeals, JSON.stringify([favorite]))
  localStorage.setItem(LOCAL_BACKUP_KEYS.plannerPlan, JSON.stringify(plannerPlan))
  localStorage.setItem(LOCAL_BACKUP_KEYS.activeWorkout, JSON.stringify(workoutLog))
}

async function snapshot() {
  const tables: Record<string, unknown> = {}
  for (const table of db.tables) tables[table.name] = JSON.parse(JSON.stringify(await table.toArray()))
  for (const key of Object.values(LOCAL_BACKUP_KEYS)) tables[key] = JSON.parse(localStorage.getItem(key) ?? 'null')
  return tables
}

async function wipe() {
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
}

const asFile = (content: unknown) => new File([JSON.stringify(content)], 'backup.json', { type: 'application/json' })

async function importJson(content: unknown, mode: ImportMode) {
  const result = await previewImport(asFile(content))
  if (!result.success) throw new Error(result.error)
  return applyImport(result.preview, mode)
}

beforeEach(async () => {
  URL.createObjectURL = vi.fn(() => 'blob:test')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
  await wipe()
})

afterEach(() => {
  vi.restoreAllMocks()
})

it('lists every database table in the backup registry', () => {
  const known = [...BACKUP_TABLES.map((entry) => entry.name), ...EXCLUDED_TABLES]
  expect(db.tables.map((table) => table.name).sort()).toEqual(known.sort())
})

describe('export', () => {
  it('restores every table and the local data after a full wipe', async () => {
    await fillEverything()
    const before = await snapshot()
    const { payload } = await exportDatabaseToJson()

    await wipe()
    expect(await importJson(payload, 'overwrite')).toMatchObject({ success: true })
    expect(await snapshot()).toEqual(before)
  })

  it('keeps type and duration of an edited workout log', async () => {
    await db.workouts.add({ ...workoutLog, type: 'cardio', durationMinutes: 45, updatedAt: STAMP } as never)
    const { payload } = await exportDatabaseToJson()
    await db.workouts.clear()
    await importJson(payload, 'overwrite')
    expect(await db.workouts.toArray()).toMatchObject([{ type: 'cardio', durationMinutes: 45 }])
  })

  it('restores weights, favourites and the unfinished workout in merge mode on an empty profile', async () => {
    await fillEverything()
    const { payload } = await exportDatabaseToJson()

    await wipe()
    // The app writes an empty workout as soon as the Train page opens.
    localStorage.setItem(LOCAL_BACKUP_KEYS.activeWorkout, JSON.stringify({ ...workoutLog, exercises: [] }))
    await importJson(payload, 'merge')

    expect(await db.weightLogs.count()).toBe(1)
    expect(JSON.parse(localStorage.getItem(LOCAL_BACKUP_KEYS.favoriteMeals)!)).toEqual([favorite])
    expect(JSON.parse(localStorage.getItem(LOCAL_BACKUP_KEYS.activeWorkout)!).exercises).toHaveLength(1)
  })

  it('restores a planner plan that belongs to a day, over an empty one', async () => {
    const stored = { version: 2, date: '2026-12-01', meals: [{ mealType: 'lunch', loggedMealId: 'meal-1' }] }
    localStorage.setItem(LOCAL_BACKUP_KEYS.plannerPlan, JSON.stringify(stored))
    const { payload } = await exportDatabaseToJson()

    await wipe()
    // The planner writes a plan without meals as soon as its tab opens.
    localStorage.setItem(LOCAL_BACKUP_KEYS.plannerPlan, JSON.stringify({ version: 2, date: null, meals: [] }))
    await importJson(payload, 'merge')

    expect(JSON.parse(localStorage.getItem(LOCAL_BACKUP_KEYS.plannerPlan)!)).toEqual(stored)
  })

  it('sets an invalid record aside instead of failing', async () => {
    const broken = meal('broken', { items: [{ foodId: 'food-1', name: 'food-1', kind: 'food', amountInGrams: -1, calories: 0, protein: 0, carbs: 0, fat: 0 }] })
    await db.meals.bulkAdd([meal('good'), broken])

    const { payload, invalid } = await exportDatabaseToJson()

    expect(payload.meals).toEqual([expect.objectContaining({ id: 'good' })])
    expect(payload.invalidRecords).toEqual([expect.objectContaining({ table: 'meals', id: 'broken', record: broken })])
    expect(invalid).toEqual({ meals: 1 })
  })

  it('leaves out tables that were not selected', async () => {
    await fillEverything()
    const { payload } = await exportDatabaseToJson({ meals: false, local: false })

    expect(payload).not.toHaveProperty('meals')
    expect(payload).not.toHaveProperty('local')
    expect(payload).toHaveProperty('foods')
  })
})

describe('import', () => {
  const onlyFoodsAndMeals = { version: 2, exportedAt: STAMP, foods: [food('new-food')], meals: [meal('new-meal')] }

  it.each([
    ['a file without the other tables', onlyFoodsAndMeals],
    ['a version 1 file with empty lists', {
      ...onlyFoodsAndMeals, version: 1, workouts: [], dailyLogs: [], profile: [], settings: [],
      exerciseDefinitions: [], trainingContext: [], trainingPlans: [],
    }],
  ])('overwrite with %s keeps those tables', async (_label, content) => {
    await fillEverything()
    const before = await snapshot()

    await importJson(content, 'overwrite')
    const after = await snapshot()

    expect({ ...after, foods: null, meals: null }).toEqual({ ...before, foods: null, meals: null })
    expect((await db.foods.toArray()).map((row) => row.id)).toEqual(['new-food'])
  })

  it('keeps a table when nothing in the file can be read', async () => {
    await db.meals.add(meal('mine'))
    await importJson({ version: 2, exportedAt: STAMP, meals: [{ id: 'junk' }] }, 'overwrite')

    expect(await db.meals.count()).toBe(1)
  })

  it('keeps a local record whose copy in the file was set aside as invalid', async () => {
    await db.meals.add(meal('damaged'))
    await importJson({
      version: 2, exportedAt: STAMP, meals: [meal('other')],
      invalidRecords: [{ table: 'meals', id: 'damaged', issues: [], record: {} }],
    }, 'overwrite')

    expect((await db.meals.toArray()).map((row) => row.id).sort()).toEqual(['damaged', 'other'])
  })

  it('shows what will happen before writing anything', async () => {
    await fillEverything()
    const before = await snapshot()

    const result = await previewImport(asFile(onlyFoodsAndMeals))

    expect(result).toMatchObject({
      success: true,
      preview: { tables: { meals: { present: true, current: 1 }, weightLogs: { present: false, current: 1 } } },
    })
    expect(await snapshot()).toEqual(before)
  })

  it('does not replace a newer meal when merging an old backup', async () => {
    await db.meals.add(meal('meal-1', { totalCalories: 900, updatedAt: '2026-12-20T00:00:00.000Z' }))
    await importJson({ version: 2, exportedAt: STAMP, meals: [meal('meal-1'), meal('meal-2')] }, 'merge')

    expect((await db.meals.get('meal-1'))?.totalCalories).toBe(900)
    expect(await db.meals.count()).toBe(2)
  })

  it('keeps the local record when a timestamp is missing', async () => {
    await db.meals.add(meal('meal-1', { totalCalories: 900 }))
    const result = await importJson(
      { version: 2, exportedAt: STAMP, meals: [meal('meal-1', { updatedAt: undefined })] },
      'merge',
    )

    expect((await db.meals.get('meal-1'))?.totalCalories).toBe(900)
    expect(result).toMatchObject({ summary: { meals: { skipped: 1 } } })
  })

  it('leaves the database unchanged when a write fails halfway', async () => {
    await fillEverything()
    const before = await snapshot()
    vi.spyOn(db.meals, 'bulkAdd').mockRejectedValue(new Error('disk full'))

    const result = await importJson(
      { ...onlyFoodsAndMeals, local: { [LOCAL_BACKUP_KEYS.favoriteMeals]: [] } },
      'overwrite',
    )

    expect(result).toEqual({ success: false, error: 'write-failed' })
    expect(await snapshot()).toEqual(before)
  })

  it('rejects files from a newer version', async () => {
    const result = await previewImport(asFile({ ...onlyFoodsAndMeals, version: 7 }))
    expect(result).toEqual({ success: false, error: 'newer-version' })
  })

  it('rejects JSON that is not a backup', async () => {
    expect(await previewImport(asFile({ hello: 'world' }))).toEqual({ success: false, error: 'not-a-backup' })
  })
})

describe('a backup from an older version', () => {
  const oldProfile = {
    id: 'primary-profile', targetCalories: 2000, targetMacros: { protein: 150, carbs: 200, fat: 60 },
    allergens: ['nuts'], updatedAt: STAMP,
  }
  const oldRice = {
    ...food('food-004'), name: 'Basmatireis, gekocht', calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4,
    isCustom: false, allergenStatus: undefined, allergenTags: ['eggs'],
  }

  it('is repaired on import', async () => {
    await importJson({ version: 2, exportedAt: STAMP, foods: [oldRice], profile: [oldProfile] }, 'overwrite')

    expect((await db.foods.get('food-004'))?.allergenTags).toEqual([])
    expect((await db.profile.get('primary-profile'))?.allergens).toEqual(['nuts', 'peanuts'])
    expect((await db.settings.get('app-settings'))?.foodNotice?.addedAllergens).toEqual(['peanuts'])
  })

  it('reports no added allergen when the profile on this device is kept', async () => {
    await db.profile.add({ ...oldProfile, updatedAt: '2026-12-20T00:00:00.000Z' } as never)
    await importJson({ version: 2, exportedAt: STAMP, profile: [oldProfile] }, 'merge')

    expect((await db.settings.get('app-settings'))?.foodNotice).toBeUndefined()
  })
})

describe('updatedAt', () => {
  it('is set on create and moves on a change', async () => {
    await db.meals.add(meal('meal-1', { updatedAt: undefined }))
    expect((await db.meals.get('meal-1'))?.updatedAt).toEqual(expect.any(String))

    await db.meals.put(meal('meal-2'))
    await db.meals.put({ ...(await db.meals.get('meal-2'))!, totalCalories: 1 })
    expect((await db.meals.get('meal-2'))?.updatedAt).not.toBe(STAMP)
  })

  it('moves on when an edit rebuilds the record without it', async () => {
    await db.meals.add(meal('meal-1'))
    await db.meals.put(meal('meal-1', { updatedAt: undefined, totalCalories: 1 }))

    const stored = await db.meals.get('meal-1')
    expect(stored?.updatedAt).toEqual(expect.any(String))
    expect(stored?.updatedAt).not.toBe(STAMP)
  })

  it('keeps an imported timestamp', async () => {
    await importJson({ version: 2, exportedAt: STAMP, meals: [meal('meal-1')] }, 'merge')
    expect((await db.meals.get('meal-1'))?.updatedAt).toBe(STAMP)
  })
})

describe('backups from before one weight per day', () => {
  it('merges weights and keeps training in the activity level', async () => {
    await fillEverything()
    const { payload } = await exportDatabaseToJson()
    const old = JSON.parse(JSON.stringify({ ...payload, version: 4 }))
    old.weightLogs.push({ ...old.weightLogs[0], id: 'weight-2', weightKg: 82, updatedAt: '2026-12-02T10:00:00.000Z' })
    delete old.settings[0].trainingCalories

    await wipe()
    expect(await importJson(old, 'overwrite')).toMatchObject({ success: true })

    expect(await db.weightLogs.toArray()).toMatchObject([{ id: 'weight-2026-12-01', weightKg: 82 }])
    expect((await db.dailyLogs.toArray()).map((log) => log.id)).toEqual(['2026-12-01'])
    expect((await db.settings.toArray())[0].trainingCalories).toBe('included')
  })
})
