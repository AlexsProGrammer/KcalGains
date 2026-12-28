import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db'
import { SETTINGS_SINGLETON_ID } from '@/schemas/settings.schema'
import { getActivePlan, readPlans } from '@/services/trainingPlanService'

export function useTrainingPlans() {
  const stored = useLiveQuery(async () => ({
    records: await db.trainingPlans.toArray(),
    activePlanId: (await db.settings.get(SETTINGS_SINGLETON_ID))?.activePlanId,
  }), [])

  return useMemo(() => {
    const read = readPlans(stored?.records ?? [])
    const activePlanId = stored?.activePlanId
    const activePlan = stored ? getActivePlan(activePlanId, read) : null
    return {
      ...read,
      isLoading: !stored,
      activePlan,
      /** Several plans and no answer yet. */
      needsChoice: Boolean(stored) && activePlanId === undefined && !activePlan && read.plans.length > 0,
    }
  }, [stored])
}
