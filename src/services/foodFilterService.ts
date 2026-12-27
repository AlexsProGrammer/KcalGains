import type { AllergenTag, Food, Profile } from '@/types'

export type HiddenReason = 'allergen' | 'unknown' | 'diet'

export type HiddenFood<T extends Food = Food> = {
  food: T
  reason: HiddenReason
  /** The selected allergens the food contains; empty for other reasons. */
  tags: AllergenTag[]
}

export type FoodFilterResult<T extends Food = Food> = {
  filtered: T[]
  hidden: HiddenFood<T>[]
}

/**
 * `suggest` is for anything the app proposes itself (planner, balancer).
 * `search` is for what the user looks up, where foods with unknown allergens stay visible.
 */
export type FilterMode = 'suggest' | 'search'

/** Open Food Facts lists allergens but not fructose, so it cannot clear a food of it. */
function allergensAreUnknown(food: Food, selected: Set<AllergenTag>): boolean {
  if (food.allergenStatus !== 'known') return true
  return selected.has('fructose') && food.id.startsWith('off-') && !food.isCustom
}

function fitsDiet(food: Food, diet: Profile['dietaryPattern']): boolean {
  const has = (tag: AllergenTag) => food.allergenTags.includes(tag)

  switch (diet) {
    case 'ketogenic':
      return food.carbs <= 8
    case 'diabetic_friendly':
      return food.carbs <= 25 && !has('fructose') && !has('lactose')
    case 'low_fodmap':
      return !has('fructose') && !has('lactose') && !has('gluten')
    default:
      return true
  }
}

export function filterFoodsByProfile<T extends Food>(
  foods: T[],
  profile?: Partial<Profile> | null,
  mode: FilterMode = 'suggest',
): FoodFilterResult<T> {
  const selected = new Set(profile?.allergens ?? [])
  const diet = profile?.dietaryPattern ?? 'standard'
  const filtered: T[] = []
  const hidden: HiddenFood<T>[] = []

  for (const food of foods) {
    const tags = (food.allergenTags ?? []).filter((tag) => selected.has(tag))

    if (tags.length > 0) hidden.push({ food, reason: 'allergen', tags })
    else if (!fitsDiet(food, diet)) hidden.push({ food, reason: 'diet', tags })
    else if (mode === 'suggest' && selected.size > 0 && allergensAreUnknown(food, selected)) hidden.push({ food, reason: 'unknown', tags })
    else filtered.push(food)
  }

  return { filtered, hidden }
}

/** Counts per reason, so that the parts add up to the number of hidden foods. */
export function summarizeHidden(hidden: HiddenFood[]): Array<{ key: AllergenTag | 'unknown' | 'diet'; count: number }> {
  const counts = new Map<AllergenTag | 'unknown' | 'diet', number>()

  for (const { reason, tags } of hidden) {
    const key = reason === 'allergen' ? tags[0] : reason
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return [...counts].map(([key, count]) => ({ key, count }))
}
