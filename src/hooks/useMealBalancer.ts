import { useEffect, useMemo, useRef, useState } from 'react'
import { validateBalancer, type BalancerCheck } from '@/services/balancerValidation'
import { autoBalanceMeal, solveMealBalance } from '@/services/lpSolverService'
import type { BalancerResult, IngredientConstraint, MacroTarget } from '@/types/balancer.types'
import type { Food } from '@/types'

export type MealBalancerState = {
  targets: MacroTarget
  selectedFoods: Food[]
  constraints: IngredientConstraint[]
  /** The last one that could be calculated. */
  result: BalancerResult | undefined
  check: BalancerCheck
  addFood: (food: Food, constraint?: Partial<IngredientConstraint>) => void
  removeFood: (foodId: string) => void
  updateConstraint: (foodId: string, updates: Partial<Omit<IngredientConstraint, 'foodId'>>) => void
  /** What the user typed; `suggestTargets` leaves these fields alone afterwards. */
  setTargets: (updates: Partial<MacroTarget>) => void
  suggestTargets: (updates: Partial<MacroTarget>) => void
  resetTargets: (updates: Partial<MacroTarget>) => void
  hasTypedTargets: boolean
  autoBalance: (proteinFocus?: number) => void
}

const defaultTargets: MacroTarget = {
  calories: 500,
  protein: 40,
  carbs: 50,
  fat: 15,
  priority: 'balanced',
  maxBudget: 15,
}

export function useMealBalancer(initialTargets: Partial<MacroTarget> = {}): MealBalancerState {
  const [targets, setTargetState] = useState<MacroTarget>({
    ...defaultTargets,
    ...initialTargets,
    maxBudget: initialTargets.maxBudget ?? defaultTargets.maxBudget,
  })
  const [selectedFoods, setSelectedFoods] = useState<Food[]>([])
  const [constraints, setConstraints] = useState<IngredientConstraint[]>([])
  const [result, setResult] = useState<BalancerResult>()
  const [typed, setTyped] = useState<ReadonlySet<keyof MacroTarget>>(new Set())
  const typedRef = useRef(typed)
  typedRef.current = typed

  const foodCatalog = useMemo(() => new Map(selectedFoods.map((food) => [food.id, food])), [selectedFoods])
  const check = useMemo(() => validateBalancer(targets, constraints), [targets, constraints])
  function setTargets(updates: Partial<MacroTarget>) {
    setTyped((current) => new Set([...current, ...(Object.keys(updates) as Array<keyof MacroTarget>).filter((key) => key !== 'priority')]))
    setTargetState((current) => ({ ...current, ...updates }))
  }

  function suggestTargets(updates: Partial<MacroTarget>) {
    const free = Object.fromEntries(Object.entries(updates).filter(([key]) => !typedRef.current.has(key as keyof MacroTarget)))
    setTargetState((current) => ({ ...current, ...free }))
  }

  function resetTargets(updates: Partial<MacroTarget>) {
    setTyped(new Set())
    setTargetState((current) => ({ ...current, ...updates }))
  }

  function addFood(food: Food, constraint: Partial<IngredientConstraint> = {}) {
    setSelectedFoods((current) => current.some((item) => item.id === food.id) ? current : [...current, food])
    setConstraints((current) => current.some((item) => item.foodId === food.id)
      ? current
      : [...current, { foodId: food.id, minGrams: 0, maxGrams: 1000, ...constraint }])
  }

  function removeFood(foodId: string) {
    setSelectedFoods((current) => current.filter((food) => food.id !== foodId))
    setConstraints((current) => current.filter((constraint) => constraint.foodId !== foodId))
  }

  function updateConstraint(foodId: string, updates: Partial<Omit<IngredientConstraint, 'foodId'>>) {
    setConstraints((current) => current.map((constraint) => constraint.foodId === foodId ? { ...constraint, ...updates } : constraint))
  }

  function autoBalance(proteinFocus = 50) {
    if (check.input) setResult(autoBalanceMeal(check.input, foodCatalog, proteinFocus))
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (constraints.length === 0) setResult(undefined)
      else if (check.input) setResult(solveMealBalance(check.input, foodCatalog))
    }, 150)
    return () => window.clearTimeout(timeout)
  }, [check, foodCatalog])

  return {
    addFood,
    autoBalance,
    check,
    constraints,
    hasTypedTargets: typed.size > 0,
    removeFood,
    // A removed food, such as one with an allergen, must not stay in an old result.
    result: result?.solution.every((item) => foodCatalog.has(item.foodId)) ? result : undefined,
    resetTargets,
    selectedFoods,
    setTargets,
    suggestTargets,
    targets,
    updateConstraint,
  }
}
