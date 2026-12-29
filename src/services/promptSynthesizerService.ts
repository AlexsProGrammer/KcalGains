import { PromptContextSchema } from '@/schemas/aiPrompt.schema'
import { en } from '@/i18n/en'
import { summarizeDay, type DayData, type Macros } from '@/services/daySummaryService'
import { filterFoodsByProfile } from '@/services/foodFilterService'
import { openMealTypes, splitTargetsForMeal } from '@/services/mealPlannerService'
import { foodName } from '@/utils/foodName'
import type { Food, Profile } from '@/types'
import { buildBackupImportPrompt, buildMealPrompt } from '@/utils/promptTemplates'
import type { PromptContext } from '@/types'

export type PromptMode = 'meal' | 'import'

export function generatePrompt(context: PromptContext): string {
  return buildMealPrompt(PromptContextSchema.parse(context))
}

export function generateBackupImportPrompt(sourceText: string): string {
  return buildBackupImportPrompt(sourceText)
}

const DIETS: Record<Profile['dietaryPattern'], string | null> = {
  standard: null,
  ketogenic: 'ketogenic',
  diabetic_friendly: 'diabetic friendly',
  low_fodmap: 'low FODMAP',
}

const MAX_PANTRY_FOODS = 30

/** A prompt cannot ask for a negative amount. */
const rounded = (macros: Macros): Macros => ({
  calories: Math.max(0, Math.round(macros.calories)),
  protein: Math.max(0, Math.round(macros.protein)),
  carbs: Math.max(0, Math.round(macros.carbs)),
  fat: Math.max(0, Math.round(macros.fat)),
})

export function buildPromptContext(
  data: DayData,
  foods: Food[],
  { mealType, maxIngredients }: Pick<PromptContext, 'mealType' | 'maxIngredients'>,
): PromptContext {
  const summary = summarizeDay(data, data.today)
  const remaining = summary.status === 'ready' ? rounded(summary.remaining) : undefined
  const logged = (data.mealsByDate.get(data.today) ?? []).map((meal) => meal.mealType)
  const diet = DIETS[data.profile?.dietaryPattern ?? 'standard']
  const pantry = filterFoodsByProfile(foods.filter((food) => food.isCustom), data.profile).filtered

  return {
    mealType,
    // An emptied field arrives as 0.
    maxIngredients: Math.max(1, Math.round(maxIngredients) || 1),
    remainingMacros: remaining,
    mealMacros: remaining && mealType !== 'flexible' ? splitTargetsForMeal(remaining, mealType, openMealTypes(logged)) : undefined,
    allergies: (data.profile?.allergens ?? []).map((tag) => en.allergen[tag]),
    dietaryPreferences: diet ? [diet] : [],
    pantryFoods: pantry.slice(0, MAX_PANTRY_FOODS).map((food) => foodName(food, 'en')),
  }
}
