import { expect, it } from 'vitest'
import { db } from '@/db'
import { seedDatabaseIfEmpty } from '@/db/seed'
import { getFoodsInOrder, listFoodsForBrowsing } from '@/hooks/useFoodSearch'
import { initializeSearchIndex, searchFoods } from '@/services/searchIndexService'

it('finds German foods by their English name and keeps the ranking', async () => {
  await seedDatabaseIfEmpty(db)
  await initializeSearchIndex()

  const ids = searchFoods('chicken').map((result) => result.id)
  const foods = await getFoodsInOrder(ids)

  expect(foods.map((food) => food.name)).toContain('Hähnchenbrust')
  expect(foods.map((food) => food.id)).toEqual(ids)
})

it('lists recently logged foods first, then all others A–Z', async () => {
  await db.meals.add({
    id: 'm', date: '2026-12-01', mealType: 'lunch', totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0, totalMicros: {} as never,
    items: [{ name: 'Test', kind: 'food', foodId: 'food-099', amountInGrams: 100, calories: 0, protein: 0, carbs: 0, fat: 0 }],
  })

  const names = (await listFoodsForBrowsing('en')).map((food) => food.nameEn!)

  expect(names[0]).toBe('Trout')
  expect(names.slice(1)).toEqual([...names.slice(1)].sort((left, right) => left.localeCompare(right, 'en')))
})
