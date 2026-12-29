import { db } from '@/db'
import { getLocale } from '@/i18n'
import { itemMicros, logItems, round, type Logged, type MealType } from '@/services/mealService'
import type { BalancerResult } from '@/types/balancer.types'
import type { MealItem } from '@/types'
import { foodName } from '@/utils/foodName'

export type { MealType }

/** The solver's amounts as meal items. */
export async function balancedItems(result: BalancerResult): Promise<MealItem[]> {
  const used = result.solution.filter((item) => item.grams > 0)
  const foods = await db.foods.bulkGet(used.map((item) => item.foodId))

  return used.map((item, index) => {
    const food = foods[index]
    return {
      foodId: item.foodId,
      name: food ? foodName(food, getLocale()) : item.foodId,
      kind: 'food',
      amountInGrams: item.grams,
      calories: round(item.computedCalories),
      protein: round(item.computedProtein),
      carbs: round(item.computedCarbs),
      fat: round(item.computedFat),
      micros: food ? itemMicros(food, item.grams) : undefined,
    }
  })
}

export async function commitBalancedMealToLog(result: BalancerResult, mealType: MealType, date: string): Promise<Logged> {
  return logItems(date, mealType, await balancedItems(result))
}

export function useMealLogger() {
  return { commitBalancedMealToLog }
}
