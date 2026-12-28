import { describe, expect, it } from 'vitest'
import seedFoods from '@/data/seedFoods.json'
import { ALLERGEN_TAGS, FoodSchema } from '@/schemas/food.schema'
import { filterFoodsByProfile } from '@/services/foodFilterService'
import { planDay } from '@/services/mealPlannerService'
import type { AllergenTag, Food } from '@/types'

const builtIn = FoodSchema.array().parse(seedFoods)
const food = (extra: Partial<Food>): Food => FoodSchema.parse({
  id: 'x', name: 'x', servingSize: 100, calories: 200, protein: 20, carbs: 20, fat: 5, isCustom: true, createdAt: '2026-12-01', ...extra,
})

/** A repeatable random number generator, so that a failure can be reproduced. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

it('keeps the allergen tags of the built-in foods (check changes by hand)', () => {
  expect(builtIn).toHaveLength(100)
  expect(builtIn.every((entry) => entry.allergenStatus === 'known' && entry.nameEn)).toBe(true)
  expect(builtIn.map((entry) => `${entry.id.slice(-3)} ${entry.name}: ${entry.allergenTags.join(', ') || '-'}`)).toMatchSnapshot()
})

describe('planned meals', () => {
  // Attractive foods that must never be suggested to someone with an allergy.
  const unknown = ['protein', 'carbs', 'fat'].map((macro) =>
    food({ id: `unknown-${macro}`, name: macro, protein: 0, carbs: 0, fat: 0, [macro]: 50 }))
  const pool = [...builtIn, ...unknown]

  it.each([...ALLERGEN_TAGS.map((tag) => [tag, [tag]] as const), ['all', ALLERGEN_TAGS] as const])(
    'never contain %s or unknown foods in 200 days',
    (_label, allergens) => {
      const selected = [...allergens] as AllergenTag[]
      const { filtered } = filterFoodsByProfile(pool, { allergens: selected })
      const byId = new Map(pool.map((entry) => [entry.id, entry]))
      const random = seeded(7)
      const used = new Set<string>()

      for (let day = 0; day < 200; day += 1) {
        for (const meal of planDay(filtered, { calories: 2200, protein: 150, carbs: 250, fat: 70 }, undefined, { random }).meals) {
          for (const item of meal.result.solution) if (item.grams > 0) used.add(item.foodId)
        }
      }

      expect(used.size).toBeGreaterThan(0)
      const unsafe = [...used].map((id) => byId.get(id)!).filter((entry) =>
        entry.allergenStatus !== 'known' || entry.allergenTags.some((tag) => selected.includes(tag)))
      expect(unsafe).toEqual([])
    },
    60_000,
  )
})

describe('reasons', () => {
  const foods = [
    food({ id: 'bread', allergenTags: ['gluten'], allergenStatus: 'known' }),
    food({ id: 'mystery' }),
    food({ id: 'sugar', carbs: 90, allergenStatus: 'known' }),
  ]
  const profile = { allergens: ['gluten' as const], dietaryPattern: 'ketogenic' as const }

  it('explains every hidden food', () => {
    const { hidden } = filterFoodsByProfile(foods, { allergens: ['gluten'] })
    expect(hidden.map((entry) => [entry.food.id, entry.reason])).toEqual([['bread', 'allergen'], ['mystery', 'unknown']])
    expect(filterFoodsByProfile(foods, profile).hidden.map((entry) => entry.reason)).toEqual(['allergen', 'diet', 'diet'])
  })

  it('keeps unknown foods visible in search, and in suggestions without allergies', () => {
    expect(filterFoodsByProfile(foods, { allergens: ['gluten'] }, 'search').filtered.map((entry) => entry.id)).toEqual(['mystery', 'sugar'])
    expect(filterFoodsByProfile(foods, { allergens: [] }).hidden).toEqual([])
  })

  it('does not trust Open Food Facts to rule out fructose', () => {
    const scanned = food({ id: 'off-1', isCustom: false, allergenStatus: 'known' })
    expect(filterFoodsByProfile([scanned], { allergens: ['fructose'] }).filtered).toEqual([])
    expect(filterFoodsByProfile([scanned], { allergens: ['gluten'] }).filtered).toEqual([scanned])
  })
})
