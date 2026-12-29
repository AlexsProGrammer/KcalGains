import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db'
import { resolveDayContext } from '@/services/plannedDay'
import { loadActivePlan } from '@/services/trainingPlanService'

/** The training context of one day, and whether it was picked by hand. */
export function useDayContext(dateKey: string) {
  return useLiveQuery(async () => {
    const [manual, plan] = await Promise.all([db.trainingContext.where('date').equals(dateKey).first(), loadActivePlan()])
    return { context: resolveDayContext(manual, plan, dateKey), isManual: Boolean(manual), hasPlan: Boolean(plan) }
  }, [dateKey])
}
