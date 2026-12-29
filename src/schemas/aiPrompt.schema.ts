import { z } from 'zod'

const NonNegativeNumberSchema = z.coerce.number().nonnegative()

const MacrosSchema = z.object({
  calories: NonNegativeNumberSchema,
  protein: NonNegativeNumberSchema,
  carbs: NonNegativeNumberSchema,
  fat: NonNegativeNumberSchema,
})

export const PromptContextSchema = z.object({
  /** Left today; absent without a profile. */
  remainingMacros: MacrosSchema.optional(),
  /** The chosen meal's share of it. */
  mealMacros: MacrosSchema.optional(),
  allergies: z.array(z.string().min(1)).default([]),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'flexible']),
  pantryFoods: z.array(z.string().min(1)),
  dietaryPreferences: z.array(z.string().min(1)),
  maxIngredients: z.coerce.number().int().positive().default(4),
})
