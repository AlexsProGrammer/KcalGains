import type { Transaction } from 'dexie'
import { mergeFoodNotice } from '@/db/foodDataRepair'
import { rewrite } from '@/db/targetMigrations'
import { mealRepairNames } from '@/i18n/shared'
import { DEFAULT_APP_SETTINGS, SETTINGS_SINGLETON_ID } from '@/schemas/settings.schema'
import { itemMicros, ITEM_MACROS, quickItem, round, sumItemMicros, sumItems, type ItemMacros } from '@/services/mealItems'
import type { Food, Locale, MealItem } from '@/types'
import { foodName } from '@/utils/foodName'

type Loose = Record<string, any>

const isObject = (value: unknown): value is Loose => value !== null && typeof value === 'object' && !Array.isArray(value)
const number = (value: unknown) => (Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0)

const TOTAL_FIELDS = { calories: 'totalCalories', protein: 'totalProtein', carbs: 'totalCarbs', fat: 'totalFat' } as const

/**
 * Gives every item a name, turns calories without items into a quick entry and
 * makes the totals the sum of the items. A meal that is already right is
 * returned as the same object.
 */
export function repairMeal(meal: unknown, foods: Map<string, Food>, locale: Locale): unknown {
  if (!isObject(meal) || (meal.items !== undefined && !Array.isArray(meal.items))) return meal
  const texts = mealRepairNames[locale === 'de' ? 'de' : 'en']
  const stored: unknown[] = meal.items ?? []
  let changed = meal.items === undefined

  let items = stored.map((entry) => {
    if (!isObject(entry) || (entry.name && entry.kind)) return entry as MealItem
    changed = true
    const food = foods.get(String(entry.foodId))
    const micros = entry.micros ?? (food && number(entry.amountInGrams) > 0 ? itemMicros(food, number(entry.amountInGrams)) : undefined)
    return {
      ...entry,
      name: entry.name || (food ? foodName(food, locale) : texts.deletedFood),
      kind: entry.kind ?? 'food',
      ...(micros ? { micros } : {}),
    } as MealItem
  })

  if (!items.every(isObject)) return meal

  const totals = Object.fromEntries(ITEM_MACROS.map((key) => [key, number(meal[TOTAL_FIELDS[key]])])) as ItemMacros
  const sum = sumItems(items)
  // What the totals have beyond the items was typed in by hand. It is kept as an entry of its own.
  const extra = Object.fromEntries(ITEM_MACROS.map((key) => [key, round(Math.max(0, totals[key] - sum[key]))])) as ItemMacros
  const above = ITEM_MACROS.some((key) => totals[key] - sum[key] > 1)
  const below = ITEM_MACROS.some((key) => sum[key] - totals[key] > 1)

  if (above && (items.length === 0 || !below)) {
    changed = true
    items = [...items, quickItem(items.length === 0 ? texts.quickEntry : texts.otherEntry, extra)]
  }

  const next = sumItems(items)
  if (ITEM_MACROS.some((key) => Math.abs(next[key] - totals[key]) > 0.05)) changed = true
  if (!changed) return meal

  const hasMicros = isObject(meal.totalMicros) && Object.values(meal.totalMicros).some((value) => Number(value) > 0)
  return {
    ...meal,
    items,
    ...Object.fromEntries(ITEM_MACROS.map((key) => [TOTAL_FIELDS[key], next[key]])),
    totalMicros: hasMicros ? meal.totalMicros : sumItemMicros(items),
  }
}

/**
 * The AI import used to store the values of the whole amount as values per 100 g.
 * A meal item with another amount than 100 g and exactly the food's calories
 * shows that. Foods that cannot be told apart are listed for the user to check.
 */
export function repairAiFoods(foods: unknown[], meals: unknown[]): { foods: unknown[]; check: string[] } {
  const items = meals.flatMap((meal) => (isObject(meal) && Array.isArray(meal.items) ? meal.items.filter(isObject) : []))
  const check: string[] = []

  const next = foods.map((food) => {
    if (!isObject(food) || !String(food.id).startsWith('ai-') || !(number(food.calories) > 0)) return food

    const used = items.filter((item) => item.foodId === food.id && number(item.amountInGrams) > 0 && Math.abs(number(item.amountInGrams) - 100) > 0.5)
    // Already per 100 g: an item's calories follow from them.
    if (used.some((item) => Math.abs((food.calories * item.amountInGrams) / 100 - item.calories) < 0.5)) return food

    const whole = used.find((item) => Math.abs(item.calories - food.calories) < 0.001)
    if (!whole) {
      check.push(String(food.name))
      return food
    }

    const per100 = (value: unknown) => round((number(value) * 100) / whole.amountInGrams)
    return { ...food, calories: per100(food.calories), protein: per100(food.protein), carbs: per100(food.carbs), fat: per100(food.fat), fiber: per100(food.fiber) }
  })

  return { foods: next, check }
}

export async function unifyMealData(transaction: Transaction): Promise<void> {
  const settings = transaction.table('settings')
  const stored = await settings.get(SETTINGS_SINGLETON_ID)
  const locale: Locale = stored?.locale === 'de' ? 'de' : 'en'
  const meals = await transaction.table('meals').toArray()

  let check: string[] = []
  await rewrite(transaction, 'foods', (foods) => {
    const repaired = repairAiFoods(foods, meals)
    check = repaired.check
    return repaired.foods
  })

  const foods = new Map((await transaction.table<Food>('foods').toArray()).map((food) => [food.id, food]))
  await rewrite(transaction, 'meals', (records) => records.map((meal) => repairMeal(meal, foods, locale)))

  const foodNotice = mergeFoodNotice(stored?.foodNotice, { addedAllergens: [], checkFoods: [], checkAiFoods: check })
  if (check.length > 0) await settings.put({ ...(stored ?? DEFAULT_APP_SETTINGS), id: SETTINGS_SINGLETON_ID, foodNotice })
}
