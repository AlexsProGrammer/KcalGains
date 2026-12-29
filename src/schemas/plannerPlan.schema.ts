import { z } from 'zod'
import { BalancerResultSchema } from '@/schemas/balancer.schema'

const TargetsSchema = z.object({ calories: z.number(), protein: z.number(), carbs: z.number(), fat: z.number() })

export const PlannedMealSchema = z.object({
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  foods: z.array(z.object({ id: z.string() }).passthrough()),
  result: BalancerResultSchema,
  targets: TargetsSchema,
  score: z.number(),
  locked: z.boolean().optional(),
  budget: z.number().nonnegative().optional(),
  loggedMealId: z.string().optional(),
})

/** What a backup accepts: the stored plan, or the plain list of older versions. */
const StoredMealSchema = z.object({ mealType: z.string() }).passthrough()
export const StoredPlannerPlanSchema = z.union([
  z.array(StoredMealSchema),
  z.object({ version: z.literal(2), date: z.string().nullable(), meals: z.array(StoredMealSchema) }),
])
