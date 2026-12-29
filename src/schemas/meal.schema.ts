import { z } from 'zod'
import { MicronutrientSchema } from '@/schemas/food.schema'

const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date in YYYY-MM-DD format')

export const MealItemSchema = z.object({
  /** A quick entry has an id of its own that belongs to no food. */
  foodId: z.string().min(1),
  /** Stored with the item, so that deleting a food does not change old meals. */
  name: z.string().default(''),
  /** A quick entry has a name and calories, and needs no amount. */
  kind: z.enum(['food', 'quick']).default('food'),
  /** 0 stays valid so that old items load; the editor asks for more for foods. */
  amountInGrams: z.number().nonnegative(),
  calories: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  /** For this amount. Kept so that the amount can still change after the food is gone. */
  micros: MicronutrientSchema.optional(),
})

export const MealSchema = z.object({
  id: z.string().min(1),
  date: IsoDateSchema,
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  items: z.array(MealItemSchema),
  totalCalories: z.number().nonnegative(),
  totalProtein: z.number().nonnegative(),
  totalCarbs: z.number().nonnegative(),
  totalFat: z.number().nonnegative(),
  totalMicros: MicronutrientSchema.default({}),
  updatedAt: z.string().optional(),
})
