import type { Locale } from '@/types'
import type { Food, Profile } from '@/types'
import { normalizeFoodMicros } from '@/schemas/food.schema'

export const MICRONUTRIENT_KEYS = [
  'sodiumMg',
  'potassiumMg',
  'magnesiumMg',
  'calciumMg',
  'zincMg',
  'ironMg',
  'seleniumMcg',
  'vitaminDMcg',
  'vitaminB6Mg',
  'vitaminB12Mcg',
  'vitaminCMg',
] as const

export type MicronutrientKey = (typeof MICRONUTRIENT_KEYS)[number]
export type MicronutrientTotals = Record<MicronutrientKey, number>
export type MicronutrientTargets = Record<MicronutrientKey, number>

const DEFAULT_MALE_TARGETS: MicronutrientTargets = {
  sodiumMg: 2000,
  potassiumMg: 3500,
  magnesiumMg: 350,
  calciumMg: 1000,
  zincMg: 11,
  ironMg: 10,
  seleniumMcg: 55,
  vitaminDMcg: 20,
  vitaminB6Mg: 1.3,
  vitaminB12Mcg: 2.4,
  vitaminCMg: 90,
}

const DEFAULT_FEMALE_TARGETS: MicronutrientTargets = {
  sodiumMg: 2000,
  potassiumMg: 3500,
  magnesiumMg: 300,
  calciumMg: 1000,
  zincMg: 8,
  ironMg: 15,
  seleniumMcg: 55,
  vitaminDMcg: 20,
  vitaminB6Mg: 1.3,
  vitaminB12Mcg: 2.4,
  vitaminCMg: 75,
}

export function createEmptyMicronutrientTotals(): MicronutrientTotals {
  return Object.fromEntries(MICRONUTRIENT_KEYS.map((key) => [key, 0])) as MicronutrientTotals
}

export function mergeMicronutrientTotals(left: Partial<MicronutrientTotals>, right: Partial<MicronutrientTotals>): MicronutrientTotals {
  const next = createEmptyMicronutrientTotals()

  for (const key of MICRONUTRIENT_KEYS) {
    next[key] = (left[key] ?? 0) + (right[key] ?? 0)
  }

  return next
}

export function getMicronutrientValueFromFood(food: Pick<Food, 'micros'> | null | undefined, key: MicronutrientKey): number {
  const source = normalizeFoodMicros(food?.micros as Record<string, unknown> | undefined)
  return source[key] ?? 0
}

export function calculateMealMicrosFromItems(
  items: Array<{ amountInGrams: number; food?: Pick<Food, 'micros'> | null }>,
): MicronutrientTotals {
  const totals = createEmptyMicronutrientTotals()

  for (const item of items) {
    const factor = item.amountInGrams / 100
    const micros = normalizeFoodMicros(item.food?.micros as Record<string, unknown> | undefined)
    for (const key of MICRONUTRIENT_KEYS) {
      totals[key] += (micros[key] ?? 0) * factor
    }
  }

  return totals
}

export function resolveMicronutrientTargets(
  profile?: Partial<Profile> | null,
  offsets?: Partial<Pick<MicronutrientTargets, 'sodiumMg' | 'potassiumMg'>>,
): MicronutrientTargets {
  const sex = profile?.sex ?? 'male'
  const base = sex === 'female' ? DEFAULT_FEMALE_TARGETS : DEFAULT_MALE_TARGETS
  const overrides = profile?.micronutrientTargets ?? {}

  return {
    ...base,
    ...overrides,
    sodiumMg: (overrides.sodiumMg ?? base.sodiumMg) + (offsets?.sodiumMg ?? 0),
    potassiumMg: (overrides.potassiumMg ?? base.potassiumMg) + (offsets?.potassiumMg ?? 0),
  }
}

/** The entered values that differ from the default, which are the only ones to store. */
export function changedMicronutrientTargets(
  entered: Partial<Record<MicronutrientKey, number>>,
  sex: Profile['sex'],
): Partial<MicronutrientTargets> {
  const defaults = resolveMicronutrientTargets({ sex })
  return Object.fromEntries(
    MICRONUTRIENT_KEYS.filter((key) => entered[key] !== undefined && entered[key] !== defaults[key]).map((key) => [key, entered[key]]),
  )
}

/** The unit is the end of the key: `…Mg` or `…Mcg`. A missing value shows as a dash. */
export function formatMicronutrient(value: number | undefined, key: MicronutrientKey, locale: Locale = 'en'): string {
  if (value === undefined) return '–'
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: value < 10 ? 2 : 0 }).format(value)} ${key.endsWith('Mcg') ? 'µg' : 'mg'}`
}

/** Below this share of the day's calories, a nutrient says too little to be rated. */
export const MIN_MICRONUTRIENT_COVERAGE = 0.5

/** Per nutrient, the share of the calories that comes from foods with a known value. */
export function micronutrientCoverage(
  items: Array<{ calories: number; food?: Pick<Food, 'micros'> | null }>,
): MicronutrientTotals {
  const coverage = createEmptyMicronutrientTotals()
  const total = items.reduce((sum, item) => sum + item.calories, 0)
  if (total <= 0) return coverage

  for (const item of items) {
    const micros = normalizeFoodMicros(item.food?.micros as Record<string, unknown> | undefined)
    for (const key of MICRONUTRIENT_KEYS) {
      if (micros[key] !== undefined) coverage[key] += item.calories / total
    }
  }

  return coverage
}

export function getMicronutrientProgress(value: number, target: number): number {
  if (!Number.isFinite(target) || target <= 0) return 0
  return Math.min(100, (value / target) * 100)
}
