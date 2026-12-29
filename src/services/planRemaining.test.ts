import { describe, expect, it } from 'vitest'
import seedFoods from '@/data/seedFoods.json'
import { FoodSchema } from '@/schemas/food.schema'
import { validateBalancer } from '@/services/balancerValidation'
import { openMealTypes, planDay, splitTargetsForMeal, suggestMeal } from '@/services/mealPlannerService'
import { autoBalanceMeal } from '@/services/lpSolverService'
import type { Food } from '@/types'

const foods = (seedFoods as unknown[]).map((food) => FoodSchema.parse({ createdAt: '2026-01-01T00:00:00.000Z', isCustom: false, ...(food as object) })) as Food[]

/** Repeatable, so that a failure can be looked at again. */
function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

const food = (id: string, values: Partial<Food>): Food =>
  FoodSchema.parse({ id, name: id, servingSize: 100, calories: 100, protein: 10, carbs: 10, fat: 2, isCustom: true, createdAt: '2026-01-01T00:00:00.000Z', ...values }) as Food

describe('planning what is left', () => {
  it('divides the remaining amount among the meals that are not logged', () => {
    const open = openMealTypes(['breakfast'])
    expect(open).toEqual(['lunch', 'dinner', 'snack'])
    const remaining = { calories: 750, protein: 75, carbs: 75, fat: 75 }
    expect(open.map((type) => splitTargetsForMeal(remaining, type, open).calories)).toEqual([350, 300, 100])
  })

  it('never asks for a negative amount', () => {
    expect(splitTargetsForMeal({ calories: -200, protein: -5, carbs: 10, fat: -1 }, 'lunch', ['lunch'])).toEqual({ calories: 0, protein: 0, carbs: 10, fat: 0 })
  })

  it('plans about what is left and no logged meal type', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const remaining = { calories: 351, protein: 30, carbs: 35, fat: 10 }
      const { meals } = planDay(foods, remaining, openMealTypes(['breakfast']), { random: seeded(seed) })
      expect(meals.map((meal) => meal.mealType)).toEqual(['lunch', 'dinner', 'snack'])
      const planned = meals.reduce((sum, meal) => sum + meal.result.totalMacros.calories, 0)
      expect(Math.abs(planned - 351)).toBeLessThan(40)
    }
  })

  it('suggests nothing when the target is reached', () => {
    const reached = { calories: -100, protein: 0, carbs: 0, fat: 0 }
    expect(planDay(foods, reached, ['dinner'], {}).meals).toEqual([])
    expect(suggestMeal(foods, reached, 'dinner')).toBeNull()
  })
})

describe('budget', () => {
  const priced = [
    food('chicken', { calories: 110, protein: 23, carbs: 0, fat: 1, costPer100g: 1.2 }),
    food('rice', { calories: 350, protein: 7, carbs: 78, fat: 1, costPer100g: 0.3 }),
    food('oil', { calories: 900, protein: 0, carbs: 0, fat: 100, costPer100g: 0.8 }),
  ]
  const remaining = { calories: 2000, protein: 140, carbs: 220, fat: 60 }

  it('suggests nothing above the budget of the meal when something fits', () => {
    const planned = suggestMeal(priced, remaining, 'lunch', { budgetLeft: 100 })!
    expect(planned.result.totalCost).toBeLessThanOrEqual(planned.budget!)
    expect(planned.budget).toBeCloseTo(35)
  })

  it('shows the cheapest one when nothing fits', () => {
    const planned = suggestMeal(priced, remaining, 'lunch', { budgetLeft: 0.1 })!
    expect(planned.result.totalCost).toBeGreaterThan(planned.budget!)
  })

  it('is kept by auto-balance', () => {
    const result = autoBalanceMeal(
      { targets: { calories: 800, protein: 60, carbs: 90, fat: 20, priority: 'balanced', maxBudget: 1 }, ingredients: priced.map(({ id }) => ({ foodId: id, minGrams: 0, maxGrams: 1000 })) },
      new Map(priced.map((entry) => [entry.id, entry])),
    )
    expect(result.totalCost).toBeLessThanOrEqual(1)
  })
})

describe('priority in auto-balance', () => {
  const catalog = new Map([food('mixed', { calories: 200, protein: 10, carbs: 30, fat: 4 })].map((entry) => [entry.id, entry]))
  const run = (priority: 'protein-first' | 'exact-calories') =>
    autoBalanceMeal({ targets: { calories: 400, protein: 40, carbs: 50, fat: 10, priority }, ingredients: [{ foodId: 'mixed', minGrams: 0, maxGrams: 1000 }] }, catalog)

  it('changes the result', () => {
    expect(run('protein-first').totalMacros.protein).toBeGreaterThan(run('exact-calories').totalMacros.protein)
  })
})

describe('balancer input', () => {
  const targets = { calories: 500, protein: 40, carbs: 50, fat: 15, priority: 'balanced' as const }

  it('names the field with the problem', () => {
    const check = validateBalancer(targets, [
      { foodId: 'empty', minGrams: 0, maxGrams: Number.NaN },
      { foodId: 'crossed', minGrams: 200, maxGrams: 100 },
    ])
    expect(check.input).toBeUndefined()
    expect(check.ingredients).toEqual({ empty: 'maxMissing', crossed: 'minAboveMax' })
  })

  it('reads an empty minimum as 0 and accepts a lock at 0 g', () => {
    const check = validateBalancer(targets, [{ foodId: 'a', minGrams: Number.NaN, maxGrams: 0 }])
    expect(check.input?.ingredients[0]).toMatchObject({ minGrams: 0, maxGrams: 0 })
  })
})
