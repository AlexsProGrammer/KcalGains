import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { repairAiFoods, repairMeal } from '@/db/mealMigrations'
import { FitnessTrackerDB } from '@/db/schema'

const STAMP = '2026-12-01T10:00:00.000Z'

const food = (id: string, extra: object = {}) => ({
  id, name: 'Reis', nameEn: 'Rice', servingSize: 100, calories: 130, protein: 3, carbs: 28, fat: 0, fiber: 0,
  micros: { ironMg: 1 }, allergenTags: [], allergenStatus: 'known', isCustom: false, createdAt: STAMP, ...extra,
})

const item = (foodId: string, amountInGrams: number, calories: number) => ({ foodId, amountInGrams, calories, protein: 0, carbs: 0, fat: 0 })

const meal = (id: string, items: object[], totalCalories: number) => ({
  id, date: '2026-12-01', mealType: 'lunch', items, totalCalories, totalProtein: 0, totalCarbs: 0, totalFat: 0, totalMicros: {}, updatedAt: STAMP,
})

async function seedVersion17(rows: Record<string, object[]>) {
  const old = new Dexie('KcalGains')
  old.version(17).stores({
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

async function upgrade() {
  const db = new FitnessTrackerDB()
  const result = {
    meals: Object.fromEntries((await db.meals.toArray()).map((entry) => [entry.id, entry])),
    foods: Object.fromEntries((await db.foods.toArray()).map((entry) => [entry.id, entry])),
    settings: await db.settings.get('app-settings'),
  }
  db.close()
  return result
}

afterEach(async () => {
  await Dexie.delete('KcalGains')
})

describe('version 18: meal data', () => {
  it('names the items, keeps their micronutrients and turns bare calories into a quick entry', async () => {
    await seedVersion17({
      foods: [food('rice')],
      meals: [
        meal('known', [item('rice', 200, 260)], 260),
        meal('deleted', [item('gone', 50, 100)], 100),
        meal('bare', [], 432),
      ],
    })

    const { meals } = await upgrade()

    expect(meals.known.items[0]).toMatchObject({ name: 'Rice', kind: 'food', micros: { ironMg: 2 } })
    expect(meals.deleted.items[0].name).toBe('Deleted food')
    expect(meals.bare.items).toEqual([expect.objectContaining({ kind: 'quick', name: 'Quick entry', calories: 432 })])
    expect(meals.bare.totalCalories).toBe(432)
    // The upgrade is not an edit, so a backup merge does not prefer these records.
    expect(meals.known.updatedAt).toBe(STAMP)
  })

  it('leaves a meal that is already right as it is', () => {
    const right = meal('right', [{ ...item('rice', 100, 130), name: 'Rice', kind: 'food' }], 130)
    expect(repairMeal(right, new Map(), 'en')).toBe(right)
  })

  it('keeps calories that were typed in on top of the items, and follows the items when the totals are lower', () => {
    const above = repairMeal(meal('a', [item('rice', 100, 130)], 500), new Map(), 'en') as ReturnType<typeof meal>
    expect(above.items).toHaveLength(2)
    expect(above.items[1]).toMatchObject({ kind: 'quick', name: 'Other', calories: 370 })
    expect(above.totalCalories).toBe(500)

    const below = repairMeal(meal('b', [item('rice', 100, 130)], 90), new Map(), 'en') as ReturnType<typeof meal>
    expect(below.totalCalories).toBe(130)
  })

  it('converts an AI food that clearly holds the whole amount, and lists an unclear one', async () => {
    await seedVersion17({
      foods: [
        food('ai-clear', { name: 'Clear', nameEn: undefined, calories: 390, protein: 9, isCustom: true }),
        food('ai-unclear', { name: 'Unclear', nameEn: undefined, calories: 390, isCustom: true }),
      ],
      meals: [meal('m', [item('ai-clear', 300, 390), item('ai-unclear', 300, 200)], 590)],
    })

    const { foods, meals, settings } = await upgrade()

    expect(foods['ai-clear']).toMatchObject({ calories: 130, protein: 3 })
    expect(foods['ai-unclear'].calories).toBe(390)
    expect(meals.m.totalCalories).toBe(590)
    expect(settings?.foodNotice?.checkAiFoods).toEqual(['Unclear'])
  })

  it('changes nothing when the AI foods are already per 100 g', () => {
    const foods = [food('ai-ok', { calories: 130 })]
    const meals = [meal('m', [item('ai-ok', 300, 390)], 390)]
    expect(repairAiFoods(foods, meals)).toEqual({ foods, check: [] })
  })
})
