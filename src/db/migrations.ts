import type { Transaction } from 'dexie'
import type { TrainingDayContext, TrainingPlan } from '@/types'
import { addDays, getWeekStart, parseDateKey, toDateKey } from '@/utils/dates'

/**
 * Older versions calculated plan dates in UTC, so east of Greenwich a week
 * started on Sunday instead of Monday.
 */
export async function repairShiftedPlanDates(transaction: Transaction): Promise<void> {
  await transaction
    .table<TrainingPlan>('trainingPlans')
    .toCollection()
    .modify((plan) => {
      if (!plan.weekStart) return
      const isSunday = parseDateKey(plan.weekStart).getDay() === 0
      plan.weekStart = isSunday ? addDays(plan.weekStart, 1) : getWeekStart(plan.weekStart)
    })

  // Only the faulty plan sync and the setup wizard create future days without a
  // customMode. Today and past days may be the user's own choice.
  await transaction
    .table<TrainingDayContext>('trainingContext')
    .where('date')
    .above(toDateKey())
    .filter((context) => !context.customMode)
    .delete()
}

/** Older versions copied plan days into `trainingContext`, where they looked like a choice by hand. */
export function isCopiedPlanDay(context: { date?: unknown; customMode?: unknown }, today = toDateKey()): boolean {
  return typeof context.date === 'string' && context.date >= today && !context.customMode
}

/** Plan days are now calculated, and one plan is followed. */
export async function followOnePlan(transaction: Transaction): Promise<void> {
  await transaction
    .table<TrainingDayContext>('trainingContext')
    .toCollection()
    .filter((context) => isCopiedPlanDay(context))
    .delete()

  const plans = await transaction.table<TrainingPlan>('trainingPlans').toArray()
  if (plans.length !== 1) return

  await transaction
    .table('settings')
    .toCollection()
    .modify((settings: { activePlanId?: string | null }) => {
      if (settings.activePlanId === undefined) settings.activePlanId = plans[0].id
    })
}
