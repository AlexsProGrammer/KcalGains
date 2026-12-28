import { autoBalanceMeal, macroDeviationMagnitude } from '@/services/lpSolverService'
import { MEAL_TYPES } from '@/services/mealItems'
import { groupByRole, type ClassifiedFood, type MacroRole } from '@/services/foodClassifierService'
import type { BalancerInput, BalancerResult, MacroTarget } from '@/types/balancer.types'
import type { Food, Meal } from '@/types'

export type MealType = Meal['mealType']

export type MealTargets = Pick<MacroTarget, 'calories' | 'protein' | 'carbs' | 'fat'>

export type PlannedMeal = {
  mealType: MealType
  foods: Food[]
  result: BalancerResult
  targets: MealTargets
  score: number
  locked?: boolean
  /** The meal's share of the budget when it was planned; absent when the budget is off. */
  budget?: number
  /** Set once the meal is in the log. */
  loggedMealId?: string
}

export type PlanDayResult = {
  meals: PlannedMeal[]
  totals: MealTargets
  unplanned: MealType[]
}

/** Fraction of the daily target allocated to each meal; keys must sum to 1. */
export const MEAL_SPLIT: Record<MealType, number> = {
  breakfast: 0.25,
  lunch: 0.35,
  dinner: 0.3,
  snack: 0.1,
}

const MEAL_TEMPLATES: Record<MealType, MacroRole[]> = {
  breakfast: ['protein', 'carb', 'fat'],
  lunch: ['protein', 'carb', 'vegetable', 'fat'],
  dinner: ['protein', 'carb', 'vegetable', 'fat'],
  snack: ['protein', 'carb'],
}

const MAX_INGREDIENTS = 5
const CANDIDATES_PER_TEMPLATE = 6

/** Below this many calories there is nothing left worth planning. */
export const MIN_PLANNABLE_KCAL = 150

export const openMealTypes = (logged: Iterable<MealType>): MealType[] => {
  const taken = new Set(logged)
  return MEAL_TYPES.filter((type) => !taken.has(type))
}

/** This meal's part of what the open meals share. */
export function mealShare(mealType: MealType, open: MealType[] = MEAL_TYPES): number {
  const types = new Set([...open, mealType])
  return MEAL_SPLIT[mealType] / [...types].reduce((sum, type) => sum + MEAL_SPLIT[type], 0)
}

export function splitTargetsForMeal(remaining: MealTargets, mealType: MealType, open: MealType[] = MEAL_TYPES): MealTargets {
  const share = mealShare(mealType, open)
  const part = (value: number) => Math.max(0, Math.round(value * share))
  return { calories: part(remaining.calories), protein: part(remaining.protein), carbs: part(remaining.carbs), fat: part(remaining.fat) }
}

export function subtractTargets(from: MealTargets, amount: MealTargets): MealTargets {
  return {
    calories: from.calories - amount.calories,
    protein: from.protein - amount.protein,
    carbs: from.carbs - amount.carbs,
    fat: from.fat - amount.fat,
  }
}

export type PlanOptions = {
  /** The meals that share what is left. */
  open?: MealType[]
  random?: () => number
  /** What is left of the day's budget; absent when the budget is off. */
  budgetLeft?: number
}

function pickRandom<T>(items: T[], count: number, random: () => number): T[] {
  const pool = [...items]
  const picked: T[] = []

  while (pool.length > 0 && picked.length < count) {
    picked.push(...pool.splice(Math.floor(random() * pool.length), 1))
  }

  return picked
}

function buildCandidateFoods(
  groups: Record<MacroRole, ClassifiedFood[]>,
  template: MacroRole[],
  random: () => number,
): Food[] {
  const selected: Food[] = []
  const seen = new Set<string>()

  for (const role of template) {
    const available = groups[role].filter((entry) => !seen.has(entry.food.id))
    if (available.length === 0) continue

    const [chosen] = pickRandom(available, 1, random)
    seen.add(chosen.food.id)
    selected.push(chosen.food)
  }

  if (selected.length < 2) {
    const fallback = groups.mixed.filter((entry) => !seen.has(entry.food.id))
    for (const entry of pickRandom(fallback, 2 - selected.length, random)) {
      seen.add(entry.food.id)
      selected.push(entry.food)
    }
  }

  return selected.slice(0, MAX_INGREDIENTS)
}

function balanceCandidate(foods: Food[], targets: MealTargets): BalancerResult | null {
  if (foods.length === 0) return null

  // Without the budget: a suggestion that is too expensive is dropped, not shrunk.
  const input: BalancerInput = {
    targets: { ...targets, priority: 'exact-calories' },
    ingredients: foods.map((food) => ({ foodId: food.id, minGrams: 0, maxGrams: 400 })),
  }

  const catalog = new Map(foods.map((food) => [food.id, food]))
  return autoBalanceMeal(input, catalog)
}

/** Locked and logged meals stay; everything else is replaced by the new suggestions. */
export function mergePlannedMeals(current: PlannedMeal[], incoming: PlannedMeal[]): PlannedMeal[] {
  const kept = current.filter((entry) => entry.locked || entry.loggedMealId)
  const merged = [...kept, ...incoming.filter((entry) => !kept.some((item) => item.mealType === entry.mealType))]
  return merged.sort((left, right) => MEAL_TYPES.indexOf(left.mealType) - MEAL_TYPES.indexOf(right.mealType))
}

export function suggestMeal(
  foods: Food[],
  remaining: MealTargets,
  mealType: MealType,
  { open = MEAL_TYPES, random = Math.random, budgetLeft }: PlanOptions = {},
): PlannedMeal | null {
  if (foods.length < 2 || remaining.calories <= 0) return null

  const groups = groupByRole(foods)
  const targets = splitTargetsForMeal(remaining, mealType, open)
  const budget = budgetLeft === undefined ? undefined : Math.max(0, budgetLeft) * mealShare(mealType, open)
  const tooExpensive = (entry: PlannedMeal) => budget !== undefined && entry.result.totalCost > budget + 0.005

  let best: PlannedMeal | null = null
  let cheapest: PlannedMeal | null = null

  for (let attempt = 0; attempt < CANDIDATES_PER_TEMPLATE; attempt += 1) {
    const candidate = buildCandidateFoods(groups, MEAL_TEMPLATES[mealType], random)
    const result = balanceCandidate(candidate, targets)
    if (!result || result.status === 'infeasible') continue

    const planned: PlannedMeal = { mealType, foods: candidate, result, targets, score: macroDeviationMagnitude(result), locked: false, budget }
    if (!cheapest || result.totalCost < cheapest.result.totalCost) cheapest = planned
    if (!tooExpensive(planned) && (!best || planned.score < best.score)) best = planned
  }

  return best ?? cheapest
}

/**
 * Plans the open meals. Each takes its share of what the earlier ones left, the
 * largest last, so that the day adds up.
 */
export function planDay(
  foods: Food[],
  remaining: MealTargets,
  mealTypes: MealType[] = MEAL_TYPES,
  { random = Math.random, budgetLeft }: PlanOptions = {},
): PlanDayResult {
  const meals: PlannedMeal[] = []
  const unplanned: MealType[] = []
  let left = remaining
  let money = budgetLeft
  let open = [...mealTypes].sort((a, b) => MEAL_SPLIT[a] - MEAL_SPLIT[b])

  for (const mealType of [...open]) {
    const planned = suggestMeal(foods, left, mealType, { open, random, budgetLeft: money })
    open = open.filter((type) => type !== mealType)
    if (!planned) {
      unplanned.push(mealType)
      continue
    }
    meals.push(planned)
    left = subtractTargets(left, planned.result.totalMacros)
    if (money !== undefined) money -= planned.result.totalCost
  }

  meals.sort((a, b) => MEAL_TYPES.indexOf(a.mealType) - MEAL_TYPES.indexOf(b.mealType))
  const totals = meals.reduce<MealTargets>(
    (sum, meal) => ({
      calories: sum.calories + meal.result.totalMacros.calories,
      protein: sum.protein + meal.result.totalMacros.protein,
      carbs: sum.carbs + meal.result.totalMacros.carbs,
      fat: sum.fat + meal.result.totalMacros.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )

  return { meals, totals, unplanned }
}

/** Swaps one food of a planned meal and balances it again; `null` when that does not work out. */
export function replaceFood(planned: PlannedMeal, foodId: string, food: Food): PlannedMeal | null {
  if (planned.foods.some((entry) => entry.id === food.id)) return null
  const foods = planned.foods.map((entry) => (entry.id === foodId ? food : entry))
  const result = balanceCandidate(foods, planned.targets)
  if (!result || result.status === 'infeasible') return null
  return { ...planned, foods, result, score: macroDeviationMagnitude(result) }
}
