import type { WeightEntry } from '@/types'
import { addDays, parseDateKey } from '@/utils/dates'

const KCAL_PER_KG = 7700
export const TDEE_WINDOW_DAYS = 21
export const TDEE_REQUIRED_DAYS = 14
export const TDEE_REQUIRED_WEIGHT_SPAN = 14

export type MeasuredTdee = {
  /** Days in the window with enough food logged to be complete. */
  completeDays: number
  /** Days between the first and the last weigh-in in the window. */
  weightSpanDays: number
  /** `null` until both requirements are met. */
  tdee: number | null
  weeklyWeightDeltaKg: number
}

const daysBetween = (from: string, to: string) => Math.round((parseDateKey(to).getTime() - parseDateKey(from).getTime()) / 86_400_000)

/** Least-squares change per day. A moving average would lag and understate it. */
function slopePerDay(entries: WeightEntry[]): number {
  if (entries.length < 2) return 0
  const points = entries.map((entry) => ({ x: daysBetween(entries[0].date, entry.date), y: entry.weightKg }))
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length
  const spread = points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0)
  return spread > 0 ? points.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0) / spread : 0
}

/** Energy use measured from what was eaten and how the weight changed. */
export function computeMeasuredTdee({ weights, caloriesByDate, bmr, today }: {
  weights: WeightEntry[]
  caloriesByDate: Map<string, number>
  bmr: number
  today: string
}): MeasuredTdee {
  const start = addDays(today, -TDEE_WINDOW_DAYS)
  // Today is not over yet, so its meals are not counted.
  const complete = [...caloriesByDate]
    .filter(([date, calories]) => date >= start && date < today && calories > 0 && calories >= bmr * 0.5)
    .map(([, calories]) => calories)
  const window = weights
    .filter((entry) => entry.date >= start && entry.date <= today)
    .sort((left, right) => left.date.localeCompare(right.date))
  const weightSpanDays = window.length > 1 ? daysBetween(window[0].date, window[window.length - 1].date) : 0
  const slope = slopePerDay(window)
  const ready = complete.length >= TDEE_REQUIRED_DAYS && weightSpanDays >= TDEE_REQUIRED_WEIGHT_SPAN
  const intake = complete.reduce((sum, value) => sum + value, 0) / (complete.length || 1)

  return {
    completeDays: complete.length,
    weightSpanDays,
    tdee: ready ? Math.max(0, Math.round(intake - slope * KCAL_PER_KG)) : null,
    weeklyWeightDeltaKg: slope * 7,
  }
}
