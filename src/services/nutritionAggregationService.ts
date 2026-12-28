import type { Meal } from '@/types'
import { createEmptyMicronutrientTotals, mergeMicronutrientTotals, type MicronutrientTotals } from '@/services/micronutrientTargetService'

export type DailyNutrition = {
  date: string
  caloriesConsumed: number
  proteinConsumed: number
  carbsConsumed: number
  fatConsumed: number
  microsConsumed: MicronutrientTotals
  targetCalories?: number
  targetProtein?: number
  targetCarbs?: number
  targetFat?: number
}

/**
 * Aggregate meals for a specific date into daily nutrition totals.
 */
export function aggregateMealsForDate(meals: Meal[], date: string): DailyNutrition {
  const mealsForDate = meals.filter((m) => m.date === date)

  const consumed = mealsForDate.reduce(
    (acc, meal) => ({
      calories: acc.calories + meal.totalCalories,
      protein: acc.protein + meal.totalProtein,
      carbs: acc.carbs + meal.totalCarbs,
      fat: acc.fat + meal.totalFat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )

  const microsConsumed = mealsForDate.reduce(
    (acc, meal) => mergeMicronutrientTotals(acc, meal.totalMicros ?? createEmptyMicronutrientTotals()),
    createEmptyMicronutrientTotals(),
  )

  return {
    date,
    caloriesConsumed: consumed.calories,
    proteinConsumed: consumed.protein,
    carbsConsumed: consumed.carbs,
    fatConsumed: consumed.fat,
    microsConsumed,
  }
}

