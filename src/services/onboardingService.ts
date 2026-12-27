import { syncTrainingPlanContexts } from '@/components/train/TrainingPlanGenerator'
import { db } from '@/db'
import { getProfile, updateProfile } from '@/db/profileRepository'
import { getSettings, updateSettings } from '@/db/settingsRepository'
import { ProfileSchema } from '@/schemas/profile.schema'
import { TRAINING_PLAN_DAY_KEYS, TrainingPlanSchema } from '@/schemas/trainingPlan.schema'
import { WeightEntrySchema } from '@/schemas/weightLog.schema'
import type { AccentName, ActivityLevel, AllergenTag, BiologicalSex, DietaryPattern, FitnessGoal, SweatType } from '@/types'
import { getWeekStart, toDateKey } from '@/utils/dates'

export type WizardForm = {
  heightCm: string
  birthYear: string
  sex: BiologicalSex | ''
  weightKg: string
  activityLevel: ActivityLevel
  goal: FitnessGoal
  goalRate: string
  dietaryPattern: DietaryPattern
  sweatType: SweatType
  allergens: AllergenTag[]
  accent: AccentName
  createPlan: boolean
}

export type StarterPlanTexts = { title: string }

/** The stored values the wizard starts with. */
export async function loadWizardForm(): Promise<WizardForm> {
  const [profile, settings, latestWeight, planCount] = await Promise.all([
    getProfile(),
    getSettings(),
    db.weightLogs.orderBy('date').last(),
    db.trainingPlans.count(),
  ])

  return {
    heightCm: profile.heightCm?.toString() ?? '',
    birthYear: profile.birthYear?.toString() ?? '',
    sex: profile.sex ?? '',
    weightKg: (latestWeight?.weightKg ?? profile.weightKg)?.toString() ?? '',
    activityLevel: profile.activityLevel,
    goal: profile.goal,
    goalRate: profile.goalRateKgPerWeek.toString(),
    dietaryPattern: profile.dietaryPattern,
    sweatType: profile.sweatType,
    allergens: profile.allergens,
    accent: settings.accent,
    createPlan: planCount === 0,
  }
}

// The ranges are the ones the schemas enforce when saving.
export const isValidHeight = (value: string) => ProfileSchema.shape.heightCm.unwrap().safeParse(Number(value)).success
export const isValidBirthYear = (value: string) => ProfileSchema.shape.birthYear.unwrap().safeParse(Number(value)).success
export const isValidWeight = (value: string) => WeightEntrySchema.shape.weightKg.safeParse(Number(value)).success

function buildStarterPlan(goal: FitnessGoal, { title }: StarterPlanTexts) {
  const muscle = goal === 'gain-muscle'
  const days = [
    ['strength', 'Main lift day'],
    ['rest', 'Recovery'],
    ['strength', 'Secondary lift day'],
    ['rest', 'Recovery'],
    ['strength', 'Upper-body emphasis'],
    muscle ? ['hypertrophy', 'Volume work'] : ['rest', 'Recovery'],
    ['rest', 'Full recovery'],
  ]

  return TrainingPlanSchema.parse({
    id: crypto.randomUUID(),
    title,
    repeatWeeks: 4,
    weekStart: getWeekStart(toDateKey()),
    days: TRAINING_PLAN_DAY_KEYS.map((dayKey, index) => ({
      id: `starter-${dayKey}`,
      dayKey,
      label: dayKey.charAt(0).toUpperCase() + dayKey.slice(1),
      trainingMode: days[index][0],
      notes: days[index][1],
    })),
  })
}

/** Writes the profile, today's weight, the starter plan and the settings, or nothing. */
export async function saveOnboarding(form: WizardForm, planTexts: StarterPlanTexts): Promise<void> {
  await db.transaction('rw', [db.profile, db.weightLogs, db.trainingPlans, db.trainingContext, db.settings], async () => {
    const weightKg = Number(form.weightKg)

    await updateProfile({
      heightCm: Number(form.heightCm),
      birthYear: Number(form.birthYear),
      sex: form.sex || undefined,
      weightKg,
      activityLevel: form.activityLevel,
      goal: form.goal,
      goalRateKgPerWeek: Number(form.goalRate) || 0,
      dietaryPattern: form.dietaryPattern,
      sweatType: form.sweatType,
      allergens: form.allergens,
    })

    // An unchanged weight on a later run is not a new measurement.
    const latest = await db.weightLogs.orderBy('date').last()
    if (latest?.weightKg !== weightKg) {
      const date = toDateKey()
      const today = await db.weightLogs.where('date').equals(date).last()
      await db.weightLogs.put(WeightEntrySchema.parse({
        ...today,
        id: today?.id ?? crypto.randomUUID(),
        date,
        weightKg,
        smoothedWeightKg: weightKg,
      }))
    }

    if (form.createPlan) {
      const plan = buildStarterPlan(form.goal, planTexts)
      await db.trainingPlans.put(plan)
      await syncTrainingPlanContexts(plan)
    }

    await updateSettings({ accent: form.accent, onboardingCompleted: true, onboardingDismissed: false })
  })
}
