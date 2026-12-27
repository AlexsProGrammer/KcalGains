import { z } from 'zod'

// `lactose` also stands for milk allergy and is labelled "Milk / lactose".
export const AllergenTagSchema = z.enum(['gluten', 'lactose', 'nuts', 'peanuts', 'soy', 'eggs', 'fish', 'shellfish', 'sesame', 'fructose'])
export type AllergenTag = z.infer<typeof AllergenTagSchema>
export const ALLERGEN_TAGS = AllergenTagSchema.options

/** `unknown` means the allergen list may be incomplete. */
export const AllergenStatusSchema = z.enum(['known', 'unknown'])

const LEGACY_MICRONUTRIENT_ALIASES = {
  sodium: 'sodiumMg',
  potassium: 'potassiumMg',
  magnesium: 'magnesiumMg',
  calcium: 'calciumMg',
  zinc: 'zincMg',
  iron: 'ironMg',
  selenium: 'seleniumMcg',
  vitaminD: 'vitaminDMcg',
  vitaminB6: 'vitaminB6Mg',
  vitaminB12: 'vitaminB12Mcg',
  vitaminC: 'vitaminCMg',
} as const

export function normalizeMicronutrientFieldMap(value: Record<string, unknown> | undefined): Record<string, number | undefined> {
  if (!value) {
    return {}
  }

  const normalized: Record<string, number | undefined> = {}

  for (const [key, rawValue] of Object.entries(value)) {
    const candidate = typeof rawValue === 'number' ? rawValue : Number(rawValue)
    if (Number.isFinite(candidate) && candidate >= 0) {
      normalized[key] = candidate
    }
  }

  for (const [legacyKey, canonicalKey] of Object.entries(LEGACY_MICRONUTRIENT_ALIASES)) {
    const legacyValue = normalized[legacyKey]
    const canonicalValue = normalized[canonicalKey]

    if (legacyValue !== undefined && canonicalValue === undefined) {
      normalized[canonicalKey] = legacyValue
    }
  }

  return normalized
}

export function normalizeFoodMicros(value: Record<string, unknown> | undefined): Partial<Record<keyof typeof LEGACY_MICRONUTRIENT_ALIASES | 'sodiumMg' | 'potassiumMg' | 'magnesiumMg' | 'calciumMg' | 'zincMg' | 'ironMg' | 'seleniumMcg' | 'vitaminDMcg' | 'vitaminB6Mg' | 'vitaminB12Mcg' | 'vitaminCMg', number>> {
  const normalized = normalizeMicronutrientFieldMap(value)

  return {
    sodiumMg: normalized.sodiumMg,
    potassiumMg: normalized.potassiumMg,
    magnesiumMg: normalized.magnesiumMg,
    calciumMg: normalized.calciumMg,
    zincMg: normalized.zincMg,
    ironMg: normalized.ironMg,
    seleniumMcg: normalized.seleniumMcg,
    vitaminDMcg: normalized.vitaminDMcg,
    vitaminB6Mg: normalized.vitaminB6Mg,
    vitaminB12Mcg: normalized.vitaminB12Mcg,
    vitaminCMg: normalized.vitaminCMg,
  }
}

export const MicronutrientSchema = z.object({
  sodiumMg: z.number().nonnegative().optional(),
  potassiumMg: z.number().nonnegative().optional(),
  magnesiumMg: z.number().nonnegative().optional(),
  calciumMg: z.number().nonnegative().optional(),
  zincMg: z.number().nonnegative().optional(),
  ironMg: z.number().nonnegative().optional(),
  seleniumMcg: z.number().nonnegative().optional(),
  vitaminDMcg: z.number().nonnegative().optional(),
  vitaminB6Mg: z.number().nonnegative().optional(),
  vitaminB12Mcg: z.number().nonnegative().optional(),
  vitaminCMg: z.number().nonnegative().optional(),
}).catchall(z.number().nonnegative().optional()).transform((value) => {
  const normalized = normalizeMicronutrientFieldMap(value)
  return {
    sodiumMg: normalized.sodiumMg,
    potassiumMg: normalized.potassiumMg,
    magnesiumMg: normalized.magnesiumMg,
    calciumMg: normalized.calciumMg,
    zincMg: normalized.zincMg,
    ironMg: normalized.ironMg,
    seleniumMcg: normalized.seleniumMcg,
    vitaminDMcg: normalized.vitaminDMcg,
    vitaminB6Mg: normalized.vitaminB6Mg,
    vitaminB12Mcg: normalized.vitaminB12Mcg,
    vitaminCMg: normalized.vitaminCMg,
  }
})

export const AdditionalFoodMetadataSchema = z.object({
  price: z.number().nonnegative().optional(),
  costPer100g: z.number().nonnegative().optional(),
  currency: z.string().default('EUR'),
  source: z.string().optional(),
  notes: z.string().optional(),
  allergenTags: z.array(AllergenTagSchema).default([]),
}).passthrough()

export const FoodSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nameEn: z.string().min(1).optional(),
  brand: z.string().min(1).optional(),
  barcode: z.string().min(1).optional(),
  servingSize: z.number().nonnegative(),
  calories: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  fiber: z.number().nonnegative().default(0),
  micros: MicronutrientSchema.optional(),
  allergenTags: z.array(AllergenTagSchema).default([]),
  allergenStatus: AllergenStatusSchema.default('unknown'),
  price: z.number().nonnegative().optional(),
  costPer100g: z.number().nonnegative().optional(),
  currency: z.string().optional(),
  source: z.string().optional(),
  notes: z.string().optional(),
  isCustom: z.boolean(),
  createdAt: z.string().datetime().or(z.string()),
  updatedAt: z.string().optional(),
}).passthrough()
