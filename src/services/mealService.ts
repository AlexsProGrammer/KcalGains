import { db } from '@/db'
import { buildMeal, type MealType } from '@/services/mealItems'
import type { Meal, MealItem } from '@/types'

export * from '@/services/mealItems'

export type Logged = { meal: Meal; items: MealItem[] }

/** Adds to the meal of that day and type, or starts it. */
export async function logItems(date: string, mealType: MealType, items: MealItem[]): Promise<Logged> {
  if (items.length === 0) throw new Error('A meal needs at least one item.')
  return db.transaction('rw', db.meals, async () => {
    const existing = await db.meals.where('[date+mealType]').equals([date, mealType]).first()
    const meal = buildMeal({ id: existing?.id, date, mealType, items: [...(existing?.items ?? []), ...items] }, existing)
    await db.meals.put(meal)
    return { meal, items }
  })
}

/** Logs several meals at once, or none. A meal type that the day already has is left alone. */
export async function logNewMeals(date: string, meals: Array<{ mealType: MealType; items: MealItem[] }>): Promise<Logged[]> {
  return db.transaction('rw', db.meals, async () => {
    const logged: Logged[] = []
    for (const { mealType, items } of meals) {
      if (await db.meals.where('[date+mealType]').equals([date, mealType]).count()) continue
      logged.push(await logItems(date, mealType, items))
    }
    return logged
  })
}

const sameItem = (left: MealItem, right: MealItem) =>
  left.foodId === right.foodId && left.amountInGrams === right.amountInGrams && left.calories === right.calories

/** Takes exactly these items out again; what was logged afterwards stays. */
export async function removeLogged({ meal, items }: Logged): Promise<void> {
  await db.transaction('rw', db.meals, async () => {
    const current = await db.meals.get(meal.id)
    if (!current) return

    const rest = [...current.items]
    for (const item of items) {
      const index = rest.map((entry) => sameItem(entry, item)).lastIndexOf(true)
      if (index >= 0) rest.splice(index, 1)
    }

    if (rest.length === 0) await db.meals.delete(current.id)
    else await db.meals.put(buildMeal({ ...current, items: rest }, current))
  })
}

/** The amount of this food that was logged last. */
export async function lastUsedGrams(foodId: string): Promise<number | undefined> {
  const meals = await db.meals.orderBy('date').reverse().toArray()
  for (const meal of meals) {
    const item = [...meal.items].reverse().find((entry) => entry.foodId === foodId && entry.amountInGrams > 0)
    if (item) return item.amountInGrams
  }
  return undefined
}
