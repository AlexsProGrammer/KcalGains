import type { Meal, DailyLog } from '@/types'
import { createEmptyMicronutrientTotals, mergeMicronutrientTotals, type MicronutrientTotals } from '@/services/micronutrientTargetService'
import { addDays, toDateKey } from '@/utils/dates'

export type DailyNutrition = {
  date: string
  caloriesConsumed: number
  proteinConsumed: number
  carbsConsumed: number
  fatConsumed: number
  microsConsumed: MicronutrientTotals
  targetCalories: number
  targetProtein: number
  targetCarbs: number
  targetFat: number
}

/**
 * Aggregate meals for a specific date into daily nutrition totals.
 */
export function aggregateMealsForDate(meals: Meal[], date: string, dailyLog?: DailyLog): DailyNutrition {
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
    targetCalories: dailyLog?.targetCalories ?? 2000,
    targetProtein: dailyLog?.targetProtein ?? 160,
    targetCarbs: dailyLog?.targetCarbs ?? 200,
    targetFat: dailyLog?.targetFat ?? 65,
  }
}

/**
 * Generate daily nutrition trend from a date range of meals and logs.
 */
export function generateNutritionTrend(
  meals: Meal[],
  dailyLogs: DailyLog[],
  startDate: string,
  endDate: string,
): DailyNutrition[] {
  const dates: string[] = []
  for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
    dates.push(date)
  }

  const logsMap = new Map(dailyLogs.map((log) => [log.date, log]))

  return dates.map((date) => aggregateMealsForDate(meals, date, logsMap.get(date)))
}

/**
 * Calculate the last N days of nutrition trend (defaults to 30).
 */
export function getRecentNutritionTrend(meals: Meal[], dailyLogs: DailyLog[], days = 30): DailyNutrition[] {
  const today = toDateKey()

  return generateNutritionTrend(meals, dailyLogs, addDays(today, 1 - days), today)
}
