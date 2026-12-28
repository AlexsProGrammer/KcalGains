import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db'
import { DEFAULT_APP_SETTINGS } from '@/schemas/settings.schema'
import { resolveDailyTargets } from '@/services/targetResolverService'
import type { DynamicMacroTargets } from '@/services/dynamicTargetService'
import { useToday } from '@/hooks/useToday'
import { resolveDayContext } from '@/services/plannedDay'
import { loadActivePlan } from '@/services/trainingPlanService'

const fallbackSettings = DEFAULT_APP_SETTINGS

export function useDynamicTargets(dateOverride?: string): DynamicMacroTargets & {
  targets: DynamicMacroTargets
  isWorkoutDay: boolean
  source: 'goal' | 'manual'
  reason?: string
} {
  const today = useToday()
  const dateKey = dateOverride && /^\d{4}-\d{2}-\d{2}$/.test(dateOverride) ? dateOverride : today

  const state = useLiveQuery(async () => {
    const profile = await db.profile.toCollection().first()
    const settings = await db.settings.get('app-settings') ?? fallbackSettings
    const workouts = await db.workouts.toArray()
    const manual = await db.trainingContext.where('date').equals(dateKey).first()
    const trainingContext = resolveDayContext(manual, await loadActivePlan(), dateKey)
    const isWorkoutDay = workouts.some((workout) => 'date' in workout && workout.date === dateKey) || Boolean(trainingContext && trainingContext.sportType !== 'rest')
    const resolved = resolveDailyTargets({ profile, settings, recentWeightKg: profile?.weightKg, isWorkoutDay, trainingContext })

    return {
      targets: {
        calories: resolved.calories,
        protein: resolved.protein,
        carbs: resolved.carbs,
        fat: resolved.fat,
      },
      isWorkoutDay,
      source: resolved.source,
      reason: resolved.reason,
    }
  }, [dateKey], {
    targets: {
      calories: 2000,
      protein: 150,
      carbs: 220,
      fat: 65,
    },
    isWorkoutDay: false,
    source: 'goal',
    reason: 'Baseline daily targets',
  })

  const resolvedTargets = state?.targets ?? {
    calories: 2000,
    protein: 150,
    carbs: 220,
    fat: 65,
  }

  const source: 'goal' | 'manual' = state?.source === 'manual' ? 'manual' : 'goal'

  return {
    ...resolvedTargets,
    targets: resolvedTargets,
    isWorkoutDay: state?.isWorkoutDay ?? false,
    source,
    reason: state?.reason ?? 'Baseline daily targets',
  }
}
