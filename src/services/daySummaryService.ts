import { db } from '@/db'
import { updateProfile } from '@/db/profileRepository'
import { AppSettingsSchema, DEFAULT_APP_SETTINGS, SETTINGS_SINGLETON_ID } from '@/schemas/settings.schema'
import { PROFILE_SINGLETON_ID, ProfileSchema } from '@/schemas/profile.schema'
import { calculateEnergyNeeds } from '@/services/energyNeedsService'
import { resolveDayContext } from '@/services/plannedDay'
import { findPreset, presetCarbs, resolvePreset, type TrainingPreset } from '@/services/sportsPeriodizationService'
import { loadActivePlan } from '@/services/trainingPlanService'
import { getWeightForDate } from '@/services/weightService'
import type { AppSettings, DailyLog, Meal, Profile, TrainingDayContext, TrainingPlan, WeightEntry } from '@/types'
import { toDateKey } from '@/utils/dates'

export type Macros = { calories: number; protein: number; carbs: number; fat: number }

export type DayTraining = NonNullable<DailyLog['training']>

export type ResolvedDaySummary =
  | { status: 'no-profile'; eaten: Macros }
  | {
      status: 'ready'
      target: Macros
      eaten: Macros
      /** May be negative. */
      remaining: Macros
      /** Calories before training. */
      base: number
      training: DayTraining | null
      weightKg: number
      tdee: number
      source: 'goal' | 'manual'
    }

export type DaySummary = { status: 'loading' } | ResolvedDaySummary

type DayWorkout = { date: string; type?: string }

export type DayData = {
  today: string
  profile: Profile | null
  settings: AppSettings
  weights: WeightEntry[]
  mealsByDate: Map<string, Meal[]>
  workoutsByDate: Map<string, DayWorkout[]>
  contextsByDate: Map<string, TrainingDayContext>
  logsByDate: Map<string, DailyLog>
  plan: TrainingPlan | null
}

export type DayRecords = {
  today: string
  profile: Profile | null
  settings: AppSettings
  weights: WeightEntry[]
  meals: Meal[]
  workouts: DayWorkout[]
  contexts: TrainingDayContext[]
  logs: DailyLog[]
  plan: TrainingPlan | null
}

function byDate<T extends { date: string }>(records: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const record of records) {
    const list = map.get(record.date)
    if (list) list.push(record)
    else map.set(record.date, [record])
  }
  return map
}

export function prepareDayData({ meals, workouts, contexts, logs, ...rest }: DayRecords): DayData {
  return {
    ...rest,
    mealsByDate: byDate(meals),
    workoutsByDate: byDate(workouts),
    contextsByDate: new Map(contexts.map((context) => [context.date, context])),
    logsByDate: new Map(logs.map((log) => [log.date, log])),
  }
}

/** For use inside live queries: reads only. */
export async function loadDayData(today = toDateKey()): Promise<DayData> {
  const [storedProfile, storedSettings, weights, meals, workouts, contexts, logs, plan] = await Promise.all([
    db.profile.get(PROFILE_SINGLETON_ID).then(async (found) => found ?? db.profile.toCollection().first()),
    db.settings.get(SETTINGS_SINGLETON_ID),
    db.weightLogs.toArray(),
    db.meals.toArray(),
    db.workouts.toArray(),
    db.trainingContext.toArray(),
    db.dailyLogs.toArray(),
    loadActivePlan(),
  ])
  const profile = ProfileSchema.safeParse(storedProfile)
  const settings = AppSettingsSchema.safeParse(storedSettings)

  return prepareDayData({
    today,
    profile: profile.success ? profile.data : null,
    settings: settings.success ? settings.data : DEFAULT_APP_SETTINGS,
    weights,
    meals,
    workouts: workouts as DayWorkout[],
    contexts,
    logs,
    plan,
  })
}

export const usesAutomaticTargets = (settings: AppSettings) => settings.moduleChaining && settings.autoTargetsFromGoal

export function sumMeals(meals: Meal[]): Macros {
  return meals.reduce(
    (sum, meal) => ({
      calories: sum.calories + meal.totalCalories,
      protein: sum.protein + meal.totalProtein,
      carbs: sum.carbs + meal.totalCarbs,
      fat: sum.fat + meal.totalFat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

/** The preset that applies to a date. A workout on a rest day counts with the preset of its type. */
export function getDayPreset(data: DayData, dateKey: string): TrainingPreset | undefined {
  const modes = data.settings.trainingModes
  const context = resolveDayContext(data.contextsByDate.get(dateKey), data.plan, dateKey)
  const preset = resolvePreset(modes, context)
  if ((preset?.sportType ?? context?.sportType ?? 'rest') !== 'rest') return preset

  for (const workout of data.workoutsByDate.get(dateKey) ?? []) {
    // Logged workouts carry no type; the logger is for strength training.
    const match = findPreset(modes, workout.type ?? 'strength')
    if (match) return match
  }

  return preset
}

/** What the profile allows before training is added, or `null` when targets would be invented. */
function baseTargets(data: DayData, dateKey: string) {
  const { profile, settings } = data
  if (!profile) return null

  const weightKg = getWeightForDate(data.weights, profile, settings, dateKey)
  const complete = Boolean(weightKg && profile.heightCm && profile.birthYear && profile.sex)

  if (usesAutomaticTargets(settings)) {
    if (!complete) return null
    const energy = calculateEnergyNeeds(profile, weightKg, settings.trainingCalories ?? 'separate')
    return { macros: { calories: energy.recommendedIntake, ...energy.targetMacros }, tdee: energy.tdee, weightKg: weightKg!, source: 'goal' as const }
  }

  const macros = { calories: profile.targetCalories, ...profile.targetMacros }
  const tdee = complete ? calculateEnergyNeeds(profile, weightKg, settings.trainingCalories ?? 'separate').tdee : macros.calories
  return { macros, tdee, weightKg: weightKg ?? 0, source: 'manual' as const }
}

/** Past days keep their stored target; today and later are calculated. */
export function summarizeDay(data: DayData, dateKey: string): ResolvedDaySummary {
  const eaten = sumMeals(data.mealsByDate.get(dateKey) ?? [])
  const ready = (target: Macros, rest: Omit<Extract<ResolvedDaySummary, { status: 'ready' }>, 'status' | 'target' | 'eaten' | 'remaining'>): ResolvedDaySummary => ({
    status: 'ready',
    target,
    eaten,
    remaining: {
      calories: target.calories - eaten.calories,
      protein: target.protein - eaten.protein,
      carbs: target.carbs - eaten.carbs,
      fat: target.fat - eaten.fat,
    },
    ...rest,
  })

  const log = dateKey < data.today ? data.logsByDate.get(dateKey) : undefined
  if (log) {
    return ready(
      { calories: log.targetCalories, protein: log.targetProtein, carbs: log.targetCarbs, fat: log.targetFat },
      {
        base: log.baseCalories ?? log.targetCalories,
        training: log.training ?? null,
        weightKg: log.weightKg ?? getWeightForDate(data.weights, data.profile, data.settings, dateKey) ?? 0,
        tdee: log.tdee ?? log.targetCalories,
        source: usesAutomaticTargets(data.settings) ? 'goal' : 'manual',
      },
    )
  }

  const base = baseTargets(data, dateKey)
  if (!base) return { status: 'no-profile', eaten }

  const target = { ...base.macros }
  const preset = getDayPreset(data, dateKey)
  let training: DayTraining | null = null

  if (preset) {
    const adds = (data.settings.trainingCalories ?? 'separate') === 'separate'
    if (adds) {
      target.calories = Math.max(0, target.calories + Math.round(preset.caloriesDelta))
      target.protein = Math.max(0, target.protein + Math.round(preset.proteinDelta))
      target.fat = Math.max(0, target.fat + Math.round(preset.fatDelta))
      target.carbs = Math.max(0, target.carbs + presetCarbs(preset))
    }
    training = {
      presetId: preset.id,
      label: preset.label,
      kcal: target.calories - base.macros.calories,
      sodiumMg: preset.sodiumMgDelta,
      potassiumMg: preset.potassiumMgDelta,
      hydrationMl: preset.hydrationMl,
    }
  }

  return ready(target, { base: base.macros.calories, training, weightKg: base.weightKg, tdee: base.tdee, source: base.source })
}

/** Stores the target of every past day with meals that has none yet, so that later changes leave it alone. */
export async function ensureDailySnapshots(today = toDateKey()): Promise<void> {
  const data = await loadDayData(today)
  const logs: DailyLog[] = []

  for (const date of data.mealsByDate.keys()) {
    if (date >= today || data.logsByDate.has(date)) continue
    const summary = summarizeDay(data, date)
    if (summary.status !== 'ready') continue
    logs.push({
      id: date,
      date,
      targetCalories: summary.target.calories,
      targetProtein: summary.target.protein,
      targetCarbs: summary.target.carbs,
      targetFat: summary.target.fat,
      baseCalories: summary.base,
      tdee: summary.tdee,
      weightKg: summary.weightKg || undefined,
      training: summary.training ?? undefined,
    })
  }

  if (logs.length > 0) await db.dailyLogs.bulkPut(logs)
}

/** Manual targets start with the last calculated values. Call before switching automatic targets off. */
export async function copyCalculatedTargets(): Promise<void> {
  const data = await loadDayData()
  if (!usesAutomaticTargets(data.settings)) return
  const base = baseTargets(data, data.today)
  if (!base) return
  const { calories, ...macros } = base.macros
  await updateProfile({ targetCalories: calories, targetMacros: macros })
}
