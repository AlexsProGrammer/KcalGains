import { z } from 'zod'
import { AllergenTagSchema } from '@/schemas/food.schema'

export const SETTINGS_SINGLETON_ID = 'app-settings'

export const ViewModeSchema = z.enum(['graph', 'list'])
export const AccentSchema = z.enum(['emerald', 'lime', 'teal', 'cyan', 'violet', 'amber', 'rose', 'blue'])
export const TodayHeroSchema = z.enum(['ring', 'weight', 'stats', 'streak'])
export const LocaleSchema = z.enum(['en', 'de'])
export const DensitySchema = z.enum(['comfortable', 'compact'])
export const ReduceMotionSchema = z.enum(['system', 'on', 'off'])
export const MicronutrientViewSchema = z.enum(['radar', 'list'])

/**
 * `separate`: the activity level describes daily life, and training days add the preset's calories.
 * `included`: the activity level already contains sport, and training days add nothing.
 */
export const TrainingCaloriesSchema = z.enum(['separate', 'included'])

export const TrainingModePresetSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  sportType: z.string().min(1),
  description: z.string().default(''),
  intensity: z.enum(['low', 'moderate', 'high']).default('moderate'),
  durationMinutes: z.number().int().min(0).max(600).default(60),
  seasonPhase: z.enum(['offseason', 'competition_prep', 'competition', 'recovery']).default('offseason'),
  caloriesDelta: z.number().default(0),
  proteinDelta: z.number().default(0),
  carbsDelta: z.number().default(0),
  fatDelta: z.number().default(0),
  sodiumMgDelta: z.number().default(0),
  potassiumMgDelta: z.number().default(0),
  hydrationMl: z.number().default(0),
  notes: z.string().default(''),
})

export const DEFAULT_TRAINING_MODES = [
  {
    id: 'strength',
    label: 'Gym',
    sportType: 'strength',
    description: 'Strength training day',
    intensity: 'moderate',
    durationMinutes: 60,
    seasonPhase: 'offseason',
    caloriesDelta: 180,
    proteinDelta: 30,
    carbsDelta: 15,
    fatDelta: 0,
    sodiumMgDelta: 0,
    potassiumMgDelta: 200,
    hydrationMl: 700,
    notes: 'Protein and glycogen support for lifting.',
  },
  {
    id: 'mma',
    label: 'MMA',
    sportType: 'mma',
    description: 'Combat training day',
    intensity: 'high',
    durationMinutes: 75,
    seasonPhase: 'competition_prep',
    caloriesDelta: 420,
    proteinDelta: 10,
    carbsDelta: 95,
    fatDelta: 0,
    sodiumMgDelta: 500,
    potassiumMgDelta: 250,
    hydrationMl: 1100,
    notes: 'Higher glycogen and electrolyte support.',
  },
  {
    id: 'cardio',
    label: 'Cardio',
    sportType: 'cardio',
    description: 'Conditioning session',
    intensity: 'moderate',
    durationMinutes: 50,
    seasonPhase: 'offseason',
    caloriesDelta: 220,
    proteinDelta: 0,
    carbsDelta: 55,
    fatDelta: 0,
    sodiumMgDelta: 200,
    potassiumMgDelta: 150,
    hydrationMl: 800,
    notes: 'Cardio-focused fuel and hydration.',
  },
  {
    id: 'hypertrophy',
    label: 'Hypertrophy',
    sportType: 'hypertrophy',
    description: 'Muscle-building day',
    intensity: 'moderate',
    durationMinutes: 65,
    seasonPhase: 'offseason',
    caloriesDelta: 220,
    proteinDelta: 20,
    carbsDelta: 35,
    fatDelta: 0,
    sodiumMgDelta: 0,
    potassiumMgDelta: 180,
    hydrationMl: 750,
    notes: 'Extra volume and recovery support.',
  },
  {
    id: 'rest',
    label: 'Rest',
    sportType: 'rest',
    description: 'Recovery day',
    intensity: 'low',
    durationMinutes: 0,
    seasonPhase: 'recovery',
    caloriesDelta: 0,
    proteinDelta: 0,
    carbsDelta: 0,
    fatDelta: 0,
    sodiumMgDelta: 0,
    potassiumMgDelta: 0,
    hydrationMl: 500,
    notes: 'Recovery and maintenance baseline.',
  },
] satisfies z.input<typeof TrainingModePresetSchema>[]

/** What the food data update changed, shown until the user dismisses it. */
export const FoodNoticeSchema = z.object({
  addedAllergens: z.array(AllergenTagSchema).default([]),
  /** Names of foods whose values may not be per 100 g. */
  checkFoods: z.array(z.string()).default([]),
  /** AI imports whose values may be for the whole amount instead of per 100 g. */
  checkAiFoods: z.array(z.string()).default([]),
})
export type FoodNotice = z.infer<typeof FoodNoticeSchema>

export const AppSettingsSchema = z.object({
  id: z.string().min(1).default(SETTINGS_SINGLETON_ID),
  /** When off, every module keeps its own manual targets instead of the resolved ones. */
  moduleChaining: z.boolean().default(true),
  autoWeightFromLogs: z.boolean().default(true),
  autoTargetsFromGoal: z.boolean().default(true),
  /** No default, so that the database upgrade can tell whether it was ever chosen. Missing means `separate`. */
  trainingCalories: TrainingCaloriesSchema.optional(),
  /** Shown once to users from before this setting existed. */
  trainingCaloriesNotice: z.boolean().optional(),
  defaultView: ViewModeSchema.default('graph'),
  accent: AccentSchema.default('emerald'),
  todayHero: TodayHeroSchema.default('ring'),
  locale: LocaleSchema.default('en'),
  density: DensitySchema.default('comfortable'),
  reduceMotion: ReduceMotionSchema.default('system'),
  micronutrientView: MicronutrientViewSchema.default('radar'),
  onboardingCompleted: z.boolean().default(false),
  onboardingDismissed: z.boolean().default(false),
  foodNotice: FoodNoticeSchema.optional(),
  /** The plan the user follows. `null` means none; missing means not asked yet. */
  activePlanId: z.string().nullable().optional(),
  trainingModes: z.array(TrainingModePresetSchema).default(DEFAULT_TRAINING_MODES),
  updatedAt: z.coerce.date().default(() => new Date()),
})

// Dated to the epoch so that untouched defaults never count as newer than a backup.
export const DEFAULT_APP_SETTINGS = AppSettingsSchema.parse({ updatedAt: new Date(0) })
