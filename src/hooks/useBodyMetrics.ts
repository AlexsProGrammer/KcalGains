import { useDayData } from '@/hooks/useDaySummary'
import { summarizeDay } from '@/services/daySummaryService'
import { calculateEnergyNeeds } from '@/services/energyNeedsService'
import { getWeightForDate } from '@/services/weightService'
import { bmiCategory, calculateBMI, idealWeightRange } from '@/utils/bodyMetrics'

export function useBodyMetrics() {
  const data = useDayData()
  const profile = data?.profile ?? null
  const weightKg = data ? getWeightForDate(data.weights, profile, data.settings, data.today) : undefined
  const heightCm = profile?.heightCm
  const bmi = weightKg && heightCm ? calculateBMI(weightKg, heightCm) : undefined
  const summary = data ? summarizeDay(data, data.today) : undefined
  const energy = profile && profile.birthYear && profile.sex && weightKg && heightCm
    ? calculateEnergyNeeds(profile, weightKg, data?.settings.trainingCalories ?? 'separate')
    : undefined

  return {
    isLoading: data === undefined,
    profile,
    trainingCalories: data?.settings.trainingCalories ?? 'separate',
    weightKg,
    heightCm,
    bmi,
    bmiLabel: bmi === undefined ? undefined : bmiCategory(bmi),
    idealRange: heightCm ? idealWeightRange(heightCm) : undefined,
    bmr: energy?.bmr,
    tdee: energy?.tdee,
    /** Today's target, the same as everywhere else. */
    todayCalories: summary?.status === 'ready' ? summary.target.calories : undefined,
  }
}
