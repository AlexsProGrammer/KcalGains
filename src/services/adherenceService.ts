import { addDays } from '@/utils/dates'

export const ON_TARGET_TOLERANCE = 0.1

/** Within 10% of the calorie target, above or below. A day without food or target is not. */
export function isOnTarget(eaten: number, target: number | undefined): boolean {
  // The small addition keeps exactly 10% inside despite floating point.
  return Boolean(target && eaten > 0 && Math.abs(eaten - target) <= target * ON_TARGET_TOLERANCE + 1e-9)
}

export function daysOnTarget(days: Array<{ caloriesConsumed: number; targetCalories?: number }>): number {
  return days.filter((day) => isOnTarget(day.caloriesConsumed, day.targetCalories)).length
}

/** Consecutive days with food logged, up to today. A today that is still empty does not break it. */
export function loggingStreak(loggedDays: { has: (dateKey: string) => boolean }, today: string): number {
  let date = loggedDays.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (loggedDays.has(date)) {
    streak += 1
    date = addDays(date, -1)
  }
  return streak
}
