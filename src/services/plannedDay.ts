import type { TrainingDayContext, TrainingPlan, TrainingPlanDay } from '@/types'
import { addDays, getWeekStart, parseDateKey, toDateKey } from '@/utils/dates'
import { TRAINING_PLAN_DAY_KEYS } from '@/schemas/trainingPlan.schema'

/** `repeatWeeks` of a plan that never ends. */
export const ENDLESS_WEEKS = 999

export type PlannedDay = {
  day: TrainingPlanDay
  /** Monday of the calendar week that contains the date. */
  weekStart: string
  /** 1 for the plan's first week. */
  week: number
}

/** Rounded, because a day with a clock change is not 24 hours long. */
function daysBetween(from: string, to: string): number {
  return Math.round((parseDateKey(to).getTime() - parseDateKey(from).getTime()) / 86_400_000)
}

/** What the plan says for a date, or `null` before it starts and after its last week. */
export function getPlannedDay(plan: TrainingPlan, dateKey: string): PlannedDay | null {
  const start = getWeekStart(plan.weekStart ?? toDateKey())
  const offset = daysBetween(start, dateKey)
  if (offset < 0) return null

  const week = Math.floor(offset / 7) + 1
  if (plan.repeatWeeks < ENDLESS_WEEKS && week > plan.repeatWeeks) return null

  const day = plan.days.find((entry) => entry.dayKey === TRAINING_PLAN_DAY_KEYS[offset % 7])
  return day ? { day, weekStart: addDays(start, (week - 1) * 7), week } : null
}

export function isPlanFinished(plan: TrainingPlan, dateKey: string): boolean {
  return getPlannedDay(plan, dateKey) === null && getWeekStart(plan.weekStart ?? dateKey) <= dateKey
}

export function contextForMode(date: string, mode: string): TrainingDayContext {
  const rest = mode === 'rest'
  return {
    id: `training-context-${date}`,
    date,
    sportType: mode,
    // A plan day names a preset id, or a sport type in plans from older versions.
    presetId: mode,
    intensity: rest ? 'low' : 'moderate',
    durationMinutes: rest ? 0 : 60,
    seasonPhase: rest ? 'recovery' : 'offseason',
    createdAt: new Date().toISOString(),
  }
}

/** The choice made by hand for this date, else the planned day, else nothing (a rest day). */
export function resolveDayContext(
  manual: TrainingDayContext | null | undefined,
  plan: TrainingPlan | null | undefined,
  dateKey: string,
): TrainingDayContext | null {
  if (manual) return manual
  const planned = plan ? getPlannedDay(plan, dateKey) : null
  return planned ? contextForMode(dateKey, planned.day.trainingMode) : null
}

/** A tick for "done without logging". Stored in `completedDayIds`. */
export const manualTick = (weekStart: string, dayId: string) => `${weekStart}:${dayId}`

type LoggedWorkout = { plan?: { planId: string; dayId: string; weekStart: string } }

export function isDayLogged(workouts: LoggedWorkout[], planId: string, dayId: string, weekStart: string): boolean {
  return workouts.some(({ plan }) => plan?.planId === planId && plan.dayId === dayId && plan.weekStart === weekStart)
}

export function isDayDone(workouts: LoggedWorkout[], plan: TrainingPlan, dayId: string, weekStart: string): boolean {
  return plan.completedDayIds.includes(manualTick(weekStart, dayId)) || isDayLogged(workouts, plan.id, dayId, weekStart)
}
