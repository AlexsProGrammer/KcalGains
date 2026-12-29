import { afterEach, describe, expect, it } from 'vitest'
import { db } from '@/db'
import { saveAiMeal, parseAndValidateAiResponse } from '@/services/aiResponseParserService'
import { buildMeal, itemFromFood, logItems, mealTypeForTime, quickItem, removeLogged, scaleItem } from '@/services/mealService'
import type { Food } from '@/types'

const rice = {
  id: 'rice', name: 'Reis', nameEn: 'Rice', servingSize: 150, calories: 130, protein: 3, carbs: 28, fat: 0.3, fiber: 0,
  micros: { ironMg: 1 }, allergenTags: [], allergenStatus: 'known', isCustom: true, createdAt: '2026-12-01T00:00:00.000Z',
} as unknown as Food

afterEach(async () => {
  await Promise.all([db.meals.clear(), db.foods.clear()])
})

describe('meals', () => {
  it('takes totals and micronutrients from the items', () => {
    const meal = buildMeal({ date: '2026-12-01', mealType: 'lunch', items: [itemFromFood(rice, 200, 'en'), quickItem('Cake', { calories: 100 })] })

    expect(meal.totalCalories).toBe(360)
    expect(meal.totalMicros.ironMg).toBe(2)
  })

  it('changes the amount of an item whose food was deleted', () => {
    expect(scaleItem(itemFromFood(rice, 200, 'en'), 100)).toMatchObject({ name: 'Rice', calories: 130, micros: { ironMg: 1 } })
  })

  it('adds to the meal of the day, and undo removes only what it added', async () => {
    const first = await logItems('2026-12-01', 'lunch', [itemFromFood(rice, 100, 'en')])
    await logItems('2026-12-01', 'lunch', [quickItem('Cake', { calories: 100 })])
    expect(await db.meals.count()).toBe(1)

    await removeLogged(first)
    const [meal] = await db.meals.toArray()
    expect(meal.items.map((item) => item.name)).toEqual(['Cake'])
    expect(meal.totalCalories).toBe(100)
  })

  it('preselects the meal by the time of day', () => {
    expect([8, 12, 19, 15, 1].map((hour) => mealTypeForTime(new Date(2026, 11, 1, hour)))).toEqual(['breakfast', 'lunch', 'dinner', 'snack', 'snack'])
  })
})

describe('AI import', () => {
  const answer = (grams: number) => JSON.stringify({
    title: 'Bowl', totalCalories: 390, totalProtein: 9, totalCarbs: 84, totalFat: 1,
    items: [{ name: 'Cooked rice', grams, calories: 390, protein: 9, carbs: 84, fat: 1 }],
  })

  it('stores a new food per 100 g', async () => {
    const parsed = parseAndValidateAiResponse(answer(300))
    if (!parsed.success) throw new Error('not parsed')

    const { meal } = await saveAiMeal(parsed.data.items, '2026-12-01', 'dinner')

    expect((await db.foods.toArray())[0]).toMatchObject({ calories: 130, protein: 3 })
    expect(meal).toMatchObject({ totalCalories: 390, date: '2026-12-01', mealType: 'dinner' })
  })

  it('rejects an item with 0 g and names it', () => {
    expect(parseAndValidateAiResponse(answer(0))).toEqual({ success: false, errors: [{ code: 'zeroGrams', name: 'Cooked rice' }] })
  })
})
