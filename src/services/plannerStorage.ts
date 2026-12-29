import { PlannedMealSchema } from '@/schemas/plannerPlan.schema'
import type { PlannedMeal } from '@/services/mealPlannerService'

export const PLANNER_STORAGE_KEY = 'kcalgains.planner.plan'

/** `date` is null for plans from before plans belonged to a day. */
export type PlannerPlan = { date: string | null; meals: PlannedMeal[] }

export function readPlannerPlan(): PlannerPlan {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(PLANNER_STORAGE_KEY) ?? 'null')
    const old = Array.isArray(stored)
    const plan = stored as { date?: unknown; meals?: unknown } | null
    const meals = old ? stored : plan?.meals
    return {
      date: !old && typeof plan?.date === 'string' ? plan.date : null,
      meals: Array.isArray(meals) ? (meals.filter((meal) => PlannedMealSchema.safeParse(meal).success) as PlannedMeal[]) : [],
    }
  } catch {
    return { date: null, meals: [] }
  }
}

export function writePlannerPlan({ date, meals }: PlannerPlan): void {
  window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify({ version: 2, date, meals }))
}
