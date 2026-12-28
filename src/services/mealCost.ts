import type { Food, Meal } from '@/types'

/** `undefined` when no price is known. That is not the same as free. */
export function foodPricePer100g(food: Pick<Food, 'costPer100g' | 'price'>): number | undefined {
  return [food.costPer100g, food.price].find((value) => typeof value === 'number' && Number.isFinite(value))
}

export type Cost = {
  /** Of the foods with a known price only. */
  cost: number
  unpriced: number
}

export function costOfAmounts(amounts: Array<{ foodId: string; grams: number }>, foods: Map<string, Food>): Cost {
  let cost = 0
  let unpriced = 0

  for (const { foodId, grams } of amounts) {
    if (grams <= 0) continue
    const food = foods.get(foodId)
    const price = food ? foodPricePer100g(food) : undefined
    if (price === undefined) unpriced += 1
    else cost += (price / 100) * grams
  }

  return { cost, unpriced }
}

/** What the logged meals of a day have used of the budget, as far as prices are known. */
export function costOfMeals(meals: Meal[], foods: Map<string, Food>): number {
  return costOfAmounts(meals.flatMap((meal) => meal.items.map((item) => ({ foodId: item.foodId, grams: item.amountInGrams }))), foods).cost
}
