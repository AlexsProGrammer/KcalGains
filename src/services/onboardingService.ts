import { db } from '@/db'
import { getProfile, updateProfile } from '@/db/profileRepository'
import { getSettings, updateSettings } from '@/db/settingsRepository'
import { followPlan, writePlan } from '@/services/trainingPlanService'
import { saveWeight } from '@/services/weightService'
import { ProfileSchema } from '@/schemas/profile.schema'
import { TRAINING_PLAN_DAY_KEYS, TrainingPlanSchema } from '@/schemas/trainingPlan.schema'
import { WeightEntrySchema } from '@/schemas/weightLog.schema'
import type { AccentName, ActivityLevel, AllergenTag, BiologicalSex, DietaryPattern, FitnessGoal, TrainingCalories } from '@/types'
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
  /** Not edited here; it decides what the activity levels mean. */
  trainingCalories: TrainingCalories
  allergens: AllergenTag[]
  accent: AccentName
  createPlan: boolean
}

export type StarterPlanTexts = {
  title: string
  notes: Record<'main' | 'recovery' | 'secondary' | 'upper' | 'volume' | 'full', string>
}

/** The stored values the wizard starts with. */
export async function loadWizardForm(): Promise<WizardForm> {
  const [profile, settings, latestWeight, planCount, profileCount] = await Promise.all([
    getProfile(),
    getSettings(),
    db.weightLogs.orderBy('date').last(),
    db.trainingPlans.count(),
    db.profile.count(),
  ])
  const trainingCalories = settings.trainingCalories ?? 'separate'
  const activityLevel = profileCount === 0 && trainingCalories === 'separate' ? 'light' : profile.activityLevel

  return {
    heightCm: profile.heightCm?.toString() ?? '',
    birthYear: profile.birthYear?.toString() ?? '',
    sex: profile.sex ?? '',
    weightKg: (latestWeight?.weightKg ?? profile.weightKg)?.toString() ?? '',
    activityLevel: trainingCalories === 'separate' && activityLevel === 'athlete' ? 'active' : activityLevel,
    trainingCalories,
    goal: profile.goal,
    goalRate: profile.goalRateKgPerWeek.toString(),
    dietaryPattern: profile.dietaryPattern,
    allergens: profile.allergens,
    accent: settings.accent,
    createPlan: planCount === 0,
  }
}

// The ranges are the ones the schemas enforce when saving.
export const isValidHeight = (value: string) => ProfileSchema.shape.heightCm.unwrap().safeParse(Number(value)).success
export const isValidBirthYear = (value: string) => ProfileSchema.shape.birthYear.unwrap().safeParse(Number(value)).success
export const isValidWeight = (value: string) => WeightEntrySchema.shape.weightKg.safeParse(Number(value)).success

function buildStarterPlan(goal: FitnessGoal, { title, notes }: StarterPlanTexts) {
  const muscle = goal === 'gain-muscle'
  const days = [
    ['strength', notes.main],
    ['rest', notes.recovery],
    ['strength', notes.secondary],
    ['rest', notes.recovery],
    ['strength', notes.upper],
    muscle ? ['hypertrophy', notes.volume] : ['rest', notes.recovery],
    ['rest', notes.full],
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
      allergens: form.allergens,
    })

    // An unchanged weight on a later run is not a new measurement.
    const latest = await db.weightLogs.orderBy('date').last()
    if (latest?.weightKg !== weightKg) await saveWeight(toDateKey(), weightKg)

    if (form.createPlan) {
      const plan = buildStarterPlan(form.goal, planTexts)
      await writePlan(plan)
      await followPlan(plan.id)
    }

    await updateSettings({ accent: form.accent, onboardingCompleted: true, onboardingDismissed: false })
  })
}
