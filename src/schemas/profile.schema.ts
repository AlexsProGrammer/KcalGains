import { z } from 'zod'
import { AllergenTagSchema } from '@/schemas/food.schema'

export const PROFILE_SINGLETON_ID = 'primary-profile'

export const BiologicalSexSchema = z.enum(['male', 'female'])

export const ActivityLevelSchema = z.enum(['sedentary', 'light', 'moderate', 'active', 'athlete'])

export const FitnessGoalSchema = z.enum(['lose-fat', 'maintain', 'gain-muscle', 'recomp', 'athletic'])

export const DietaryPatternSchema = z.enum(['standard', 'ketogenic', 'diabetic_friendly', 'low_fodmap'])

export const MicronutrientTargetSchema = z.object({
  sodiumMg: z.number().nonnegative(),
  potassiumMg: z.number().nonnegative(),
  magnesiumMg: z.number().nonnegative(),
  calciumMg: z.number().nonnegative(),
  zincMg: z.number().nonnegative(),
  ironMg: z.number().nonnegative(),
  seleniumMcg: z.number().nonnegative(),
  vitaminDMcg: z.number().nonnegative(),
  vitaminB6Mg: z.number().nonnegative(),
  vitaminB12Mcg: z.number().nonnegative(),
  vitaminCMg: z.number().nonnegative(),
}).partial().default({})

export const ProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).optional(),
  targetCalories: z.number().nonnegative(),
  targetMacros: z.object({
    protein: z.number().nonnegative(),
    carbs: z.number().nonnegative(),
    fat: z.number().nonnegative(),
  }),
  weightKg: z.number().positive().optional(),
  heightCm: z.number().min(80).max(260).optional(),
  birthYear: z.number().int().min(1900).max(new Date().getFullYear()).optional(),
  sex: BiologicalSexSchema.optional(),
  activityLevel: ActivityLevelSchema.default('moderate'),
  goal: FitnessGoalSchema.default('maintain'),
  allergens: z.array(AllergenTagSchema).default([]),
  dietaryPattern: DietaryPatternSchema.default('standard'),
  budgetPerDay: z.number().nonnegative().optional(),
  /** Only the targets the user changed; the others follow sex. */
  micronutrientTargets: MicronutrientTargetSchema.optional(),
  /** Set by "Use my measured TDEE". `trainingKcalPerDay` is the preset calories within that average. */
  measuredTdee: z.object({ kcal: z.number().positive(), trainingKcalPerDay: z.number().nonnegative() }).optional(),
  /** Signed weekly body-weight change target; negative for fat loss. */
  goalRateKgPerWeek: z.number().min(-1.5).max(1.5).default(0),
  updatedAt: z.string().optional(),
})

export const ACTIVITY_MULTIPLIERS: Record<z.infer<typeof ActivityLevelSchema>, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
}

/** Daily life without sport. `athlete` only exists with sport included and counts as `active` here. */
export const DAILY_ACTIVITY_MULTIPLIERS: Record<z.infer<typeof ActivityLevelSchema>, number> = {
  sedentary: 1.2,
  light: 1.35,
  moderate: 1.5,
  active: 1.7,
  athlete: 1.7,
}

export const GOAL_DEFAULT_RATES: Record<z.infer<typeof FitnessGoalSchema>, number> = {
  'lose-fat': -0.5,
  maintain: 0,
  'gain-muscle': 0.25,
  recomp: 0,
  athletic: 0,
}
