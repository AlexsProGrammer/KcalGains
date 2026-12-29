import { BalancerInputSchema } from '@/schemas/balancer.schema'
import type { BalancerInput, IngredientConstraint, MacroTarget } from '@/types/balancer.types'

export type IngredientError = 'maxMissing' | 'minAboveMax'
export type TargetField = 'calories' | 'protein' | 'carbs' | 'fat' | 'maxBudget'

export type BalancerCheck = {
  /** Only when everything can be calculated. */
  input?: BalancerInput
  targets: TargetField[]
  ingredients: Record<string, IngredientError>
  tooMany: boolean
}

/** An emptied field arrives as `NaN`. */
export function validateBalancer(targets: MacroTarget, constraints: IngredientConstraint[]): BalancerCheck {
  const parsed = BalancerInputSchema.safeParse({
    targets,
    ingredients: constraints.map((entry) => ({ ...entry, minGrams: Number.isNaN(entry.minGrams) ? 0 : entry.minGrams })),
  })
  const check: BalancerCheck = { targets: [], ingredients: {}, tooMany: false }
  if (parsed.success) return { ...check, input: parsed.data }

  for (const issue of parsed.error.issues) {
    const [group, key] = issue.path
    if (group === 'targets') check.targets.push(key as TargetField)
    else if (typeof key === 'number') check.ingredients[constraints[key].foodId] = issue.code === 'custom' ? 'minAboveMax' : 'maxMissing'
    else if (issue.code === 'too_big') check.tooMany = true
  }

  return check
}
