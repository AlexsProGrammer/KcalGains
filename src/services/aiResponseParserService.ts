import { AiMealResponseSchema } from '@/schemas/aiResponse.schema'
import { FoodSchema } from '@/schemas/food.schema'
import { db } from '@/db'
import { itemMicros, logItems, round, type Logged, type MealType } from '@/services/mealService'
import type { AiMealItem, AiMealResponse, Food, MealItem } from '@/types'
import type { FitnessTrackerDB } from '@/db/schema'

export type ParsedAiResponse =
  | { success: true; data: AiMealResponse }
  | { success: false; errors: AiResponseIssue[] }

/** What is wrong with an answer. The component words it. */
export type AiResponseIssue =
  | { code: 'noJson' | 'incompleteJson' | 'unreadable' | 'noDay' | 'saveFailed' }
  | { code: 'invalidField'; field: string }
  | { code: 'zeroGrams'; name: string }

export type LinkedAiFood = {
  item: AiMealItem
  /** Missing for a food that is not in the library yet. */
  foodId?: string
}

export function extractJsonFromText(rawText: string): string {
  const withoutFences = rawText.replace(/```(?:json)?/gi, '').replace(/```/g, '')
  const start = withoutFences.indexOf('{')
  if (start < 0) throw new Error('noJson')

  let depth = 0
  let inString = false
  let escaped = false
  for (let index = start; index < withoutFences.length; index += 1) {
    const character = withoutFences[index]
    if (escaped) { escaped = false; continue }
    if (character === '\\' && inString) { escaped = true; continue }
    if (character === '"') { inString = !inString; continue }
    if (inString) continue
    if (character === '{') depth += 1
    if (character === '}') {
      depth -= 1
      if (depth === 0) return withoutFences.slice(start, index + 1).replace(/,\s*([}\]])/g, '$1')
    }
  }

  throw new Error('incompleteJson')
}

export function parseAndValidateAiResponse(rawText: string): ParsedAiResponse {
  try {
    const parsed = JSON.parse(extractJsonFromText(rawText))
    const validation = AiMealResponseSchema.safeParse(parsed)
    if (!validation.success) return { success: false, errors: validation.error.issues.map((issue) => ({ code: 'invalidField' as const, field: issue.path.join('.') || 'response' })) }
    const empty = validation.data.items.filter((item) => !(item.grams > 0))
    if (empty.length > 0) {
      return { success: false, errors: empty.map((item) => ({ code: 'zeroGrams' as const, name: item.name })) }
    }
    return { success: true, data: validation.data }
  } catch (error) {
    const code = error instanceof Error && (error.message === 'noJson' || error.message === 'incompleteJson') ? error.message : 'unreadable'
    return { success: false, errors: [{ code }] }
  }
}

/** The stated totals and those of the items, when they are more than rounding apart. */
export function aiTotalsMismatch(meal: AiMealResponse): { stated: number; sum: number } | null {
  const sum = meal.items.reduce((total, item) => total + item.calories, 0)
  const tolerance = Math.max(10, sum * 0.05)
  if (Math.abs(meal.totalCalories - sum) <= tolerance) return null
  return { stated: Math.round(meal.totalCalories), sum: Math.round(sum) }
}

const normalizeName = (name: string) => name.trim().toLocaleLowerCase()

function findByName(catalog: Food[], name: string): Food | undefined {
  const wanted = normalizeName(name)
  return catalog.find((food) => [food.name, food.nameEn].some((entry) => entry && normalizeName(entry) === wanted))
}

export async function resolveAndLinkFoods(aiMeal: AiMealResponse, database: FitnessTrackerDB): Promise<LinkedAiFood[]> {
  const catalog = await database.foods.toArray()
  return aiMeal.items.map((item) => ({ item, foodId: findByName(catalog, item.name)?.id }))
}

/** The answer holds the values of the whole amount; a food holds them per 100 g. */
export function foodFromAiItem(item: AiMealItem): Food {
  const per100 = (value: number) => round((value * 100) / item.grams)
  return FoodSchema.parse({
    id: `ai-${crypto.randomUUID()}`,
    name: item.name.trim(),
    servingSize: round(item.grams),
    calories: per100(item.calories),
    protein: per100(item.protein),
    carbs: per100(item.carbs),
    fat: per100(item.fat),
    fiber: 0,
    isCustom: true,
    createdAt: new Date().toISOString(),
  })
}

/** Creates the missing foods and logs the items. Amounts are those shown in the preview. */
export async function saveAiMeal(items: AiMealItem[], date: string, mealType: MealType): Promise<Logged> {
  return db.transaction('rw', db.foods, db.meals, async () => {
    const catalog = await db.foods.toArray()
    const mealItems: MealItem[] = []

    for (const item of items) {
      let food = findByName(catalog, item.name)
      if (!food) {
        food = foodFromAiItem(item)
        await db.foods.add(food)
        catalog.push(food)
      }

      mealItems.push({
        foodId: food.id,
        name: item.name.trim(),
        kind: 'food',
        amountInGrams: item.grams,
        calories: round(item.calories),
        protein: round(item.protein),
        carbs: round(item.carbs),
        fat: round(item.fat),
        micros: itemMicros(food, item.grams),
      })
    }

    return logItems(date, mealType, mealItems)
  })
}
