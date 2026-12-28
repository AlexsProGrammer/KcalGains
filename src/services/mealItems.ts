/** Pure: the database upgrade imports this, so it must not import the database. */
import { MealSchema } from '@/schemas/meal.schema'
import { calculateMealMicrosFromItems, createEmptyMicronutrientTotals, MICRONUTRIENT_KEYS, type MicronutrientTotals } from '@/services/micronutrientTargetService'
import type { Food, Locale, Meal, MealItem } from '@/types'
import { foodName } from '@/utils/foodName'
import { calculateFoodMacros } from '@/utils/macroCalculations'

export type MealType = Meal['mealType']
export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']
export const ITEM_MACROS = ['calories', 'protein', 'carbs', 'fat'] as const
export type ItemMacros = Record<(typeof ITEM_MACROS)[number], number>

export const round = (value: number, digits = 2) => Number(value.toFixed(digits))

export function mealTypeForTime(date = new Date()): MealType {
  const hour = date.getHours() + date.getMinutes() / 60
  if (hour >= 4 && hour < 10.5) return 'breakfast'
  if (hour >= 11 && hour < 14.5) return 'lunch'
  if (hour >= 17 && hour < 21.5) return 'dinner'
  return 'snack'
}

const scaledMicros = (micros: MealItem['micros'], factor: number) =>
  micros && (Object.fromEntries(Object.entries(micros).map(([key, value]) => [key, value === undefined ? undefined : round(value * factor, 4)])) as MealItem['micros'])

/** The item's values for one gram of the food, times the amount. Unknown nutrients stay unknown. */
export function itemMicros(food: Pick<Food, 'micros'>, grams: number): MealItem['micros'] {
  return scaledMicros(food.micros, grams / 100)
}

export function itemFromFood(food: Food, grams: number, locale: Locale): MealItem {
  const macros = calculateFoodMacros(food, grams)
  return {
    foodId: food.id,
    name: foodName(food, locale),
    kind: 'food',
    amountInGrams: grams,
    calories: round(macros.calories, 1),
    protein: round(macros.protein, 1),
    carbs: round(macros.carbs, 1),
    fat: round(macros.fat, 1),
    micros: itemMicros(food, grams),
  }
}

export function quickItem(name: string, macros: Partial<ItemMacros>): MealItem {
  return {
    foodId: `quick-${crypto.randomUUID()}`,
    name,
    kind: 'quick',
    amountInGrams: 0,
    calories: macros.calories ?? 0,
    protein: macros.protein ?? 0,
    carbs: macros.carbs ?? 0,
    fat: macros.fat ?? 0,
  }
}

/** Another amount of the same item. Works without the food, from the item's own values. */
export function scaleItem(item: MealItem, grams: number, food?: Food): MealItem {
  if (item.amountInGrams <= 0) {
    return food ? { ...itemFromFood(food, grams, 'de'), name: item.name } : { ...item, amountInGrams: grams }
  }
  const factor = grams / item.amountInGrams
  return {
    ...item,
    amountInGrams: grams,
    calories: round(item.calories * factor, 1),
    protein: round(item.protein * factor, 1),
    carbs: round(item.carbs * factor, 1),
    fat: round(item.fat * factor, 1),
    micros: scaledMicros(item.micros, factor),
  }
}

export function sumItems(items: MealItem[]): ItemMacros {
  const sum: ItemMacros = { calories: 0, protein: 0, carbs: 0, fat: 0 }
  for (const item of items) for (const key of ITEM_MACROS) sum[key] += item[key]
  for (const key of ITEM_MACROS) sum[key] = round(sum[key])
  return sum
}

export function sumItemMicros(items: MealItem[]): MicronutrientTotals {
  return calculateMealMicrosFromItems(items.map((item) => ({ amountInGrams: 100, food: { micros: item.micros } })))
}

/**
 * Old meals can have micronutrient totals that no item carries (the food was gone
 * at the upgrade). They stay as long as such an item does.
 */
function mealMicros(items: MealItem[], previous?: Meal): MicronutrientTotals {
  const totals = sumItemMicros(items)
  const unassigned = new Set(previous?.items.filter((item) => !item.micros).map((item) => item.foodId))
  if (!previous || !items.some((item) => !item.micros && unassigned.has(item.foodId))) return totals

  const carried = sumItemMicros(previous.items)
  const result = createEmptyMicronutrientTotals()
  for (const key of MICRONUTRIENT_KEYS) result[key] = totals[key] + Math.max(0, (previous.totalMicros?.[key] ?? 0) - carried[key])
  return result
}

type MealInput = { id?: string; date: string; mealType: MealType; items: MealItem[] }

/** The only way a meal is put together: its totals always come from its items. */
export function buildMeal({ id, date, mealType, items }: MealInput, previous?: Meal): Meal {
  const totals = sumItems(items)
  return MealSchema.parse({
    id: id ?? crypto.randomUUID(),
    date,
    mealType,
    items,
    totalCalories: totals.calories,
    totalProtein: totals.protein,
    totalCarbs: totals.carbs,
    totalFat: totals.fat,
    totalMicros: mealMicros(items, previous),
  })
}

