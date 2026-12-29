import { useMemo } from 'react'
import { useDayData } from '@/hooks/useDaySummary'
import { summarizeDay } from '@/services/daySummaryService'
import { aggregateMealsForDate, type DailyNutrition } from '@/services/nutritionAggregationService'
import { addDays } from '@/utils/dates'

/** Days without a known target have none; what was eaten is always there. */
export function useNutritionTrend(days = 30) {
  const data = useDayData()

  const trend = useMemo<DailyNutrition[]>(() => {
    if (!data) return []

    return Array.from({ length: days }, (_, index) => {
      const date = addDays(data.today, index - days + 1)
      const summary = summarizeDay(data, date)
      const target = summary.status === 'ready' ? summary.target : undefined
      return {
        ...aggregateMealsForDate(data.mealsByDate.get(date) ?? [], date),
        targetCalories: target?.calories,
        targetProtein: target?.protein,
        targetCarbs: target?.carbs,
        targetFat: target?.fat,
      }
    })
  }, [data, days])

  return { trend, isLoading: data === undefined }
}
