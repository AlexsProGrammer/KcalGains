import { z } from 'zod'

export const DailyLogSchema = z.object({
  id: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date in YYYY-MM-DD format'),
  targetCalories: z.number().nonnegative(),
  targetProtein: z.number().nonnegative(),
  targetCarbs: z.number().nonnegative(),
  targetFat: z.number().nonnegative(),
  caloriesConsumed: z.number().nonnegative().optional(),
  weightKg: z.number().positive().optional(),
  notes: z.string().optional(),
  /** How the target came about. Missing in logs from older versions. */
  baseCalories: z.number().nonnegative().optional(),
  tdee: z.number().nonnegative().optional(),
  training: z
    .object({
      presetId: z.string(),
      label: z.string(),
      kcal: z.number(),
      sodiumMg: z.number(),
      potassiumMg: z.number(),
      hydrationMl: z.number(),
    })
    .optional(),
})
