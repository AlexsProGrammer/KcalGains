import { db } from '@/db'
import { FoodSchema } from '@/schemas/food.schema'
import { initializeSearchIndex } from '@/services/searchIndexService'
import type { AllergenTag, Food } from '@/types'

const SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl'
const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product'
const FIELDS = 'code,product_name,product_name_en,brands,nutriments,allergens_tags'

export type LookupStatus = 'found' | 'not_found' | 'offline' | 'error'
export type ProductLookup = { status: LookupStatus; food?: Food }
export type ProductSearch = { status: LookupStatus; foods: Food[] }

// Open Food Facts gives every micronutrient in grams.
const MICRONUTRIENT_FIELDS = {
  sodiumMg: 'sodium_100g',
  potassiumMg: 'potassium_100g',
  magnesiumMg: 'magnesium_100g',
  calciumMg: 'calcium_100g',
  zincMg: 'zinc_100g',
  ironMg: 'iron_100g',
  seleniumMcg: 'selenium_100g',
  vitaminDMcg: 'vitamin-d_100g',
  vitaminB6Mg: 'vitamin-b6_100g',
  vitaminB12Mcg: 'vitamin-b12_100g',
  vitaminCMg: 'vitamin-c_100g',
} as const

const ALLERGEN_MAP: Record<string, AllergenTag> = {
  'en:gluten': 'gluten',
  'en:milk': 'lactose',
  'en:eggs': 'eggs',
  'en:fish': 'fish',
  'en:crustaceans': 'shellfish',
  'en:molluscs': 'shellfish',
  'en:nuts': 'nuts',
  'en:peanuts': 'peanuts',
  'en:soybeans': 'soy',
  'en:sesame-seeds': 'sesame',
}

type RawProduct = {
  code?: unknown
  product_name?: unknown
  product_name_en?: unknown
  brands?: unknown
  nutriments?: unknown
  allergens_tags?: unknown
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
}

function optionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

function textValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function macro(nutriments: Record<string, unknown>, ...keys: string[]): number {
  for (const key of keys) {
    const value = optionalNumber(nutriments[key])
    if (value !== undefined) return value
  }

  return 0
}

function parseMicros(nutriments: Record<string, unknown>): Record<string, number> | undefined {
  const entries = Object.entries(MICRONUTRIENT_FIELDS).flatMap(([key, field]) => {
    const grams = optionalNumber(nutriments[field])
    if (grams === undefined) return []
    const amount = grams * (key.endsWith('Mcg') ? 1_000_000 : 1_000)
    return [[key, Math.round(amount * 10_000) / 10_000] as const]
  })

  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

function parseAllergens(value: unknown): Pick<Food, 'allergenTags' | 'allergenStatus'> {
  const raw = Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
  const allergenTags = [...new Set(raw.flatMap((entry) => ALLERGEN_MAP[entry] ?? []))]
  // Entries without the `en:` prefix are free text that Open Food Facts did not recognise.
  const complete = raw.length > 0 && raw.every((entry) => entry.startsWith('en:'))
  return { allergenTags, allergenStatus: complete ? 'known' : 'unknown' }
}

export function parseOpenFoodFactsProduct(rawProduct: unknown, fallbackBarcode?: string): Food | undefined {
  const product = asRecord(rawProduct) as RawProduct
  const nutriments = asRecord(product.nutriments)
  const barcode = textValue(product.code) ?? fallbackBarcode
  const name = textValue(product.product_name) ?? textValue(product.product_name_en)

  if (!name) {
    return undefined
  }

  return FoodSchema.parse({
    id: barcode ? `off-${barcode}` : `off-${crypto.randomUUID()}`,
    name,
    brand: textValue(product.brands),
    barcode,
    servingSize: 100,
    calories: macro(nutriments, 'energy-kcal_100g', 'energy-kcal'),
    protein: macro(nutriments, 'proteins_100g'),
    carbs: macro(nutriments, 'carbohydrates_100g', 'carbohydrates'),
    fat: macro(nutriments, 'fat_100g'),
    fiber: macro(nutriments, 'fiber_100g', 'fiber'),
    micros: parseMicros(nutriments),
    ...parseAllergens(product.allergens_tags),
    source: 'openfoodfacts',
    isCustom: false,
    createdAt: new Date().toISOString(),
  })
}

const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine

export async function fetchFromOpenFoodFacts(query: string): Promise<ProductSearch> {
  const normalizedQuery = query.trim()

  if (!normalizedQuery) return { status: 'not_found', foods: [] }
  if (isOffline()) return { status: 'offline', foods: [] }

  const url = new URL(SEARCH_URL)
  url.search = new URLSearchParams({
    search_terms: normalizedQuery,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '20',
    fields: FIELDS,
  }).toString()

  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } })

    if (!response.ok) return { status: 'error', foods: [] }

    const payload = asRecord(await response.json())
    const products = Array.isArray(payload.products) ? payload.products : []
    const foods = products.flatMap((product) => parseOpenFoodFactsProduct(product) ?? [])
    return { status: foods.length > 0 ? 'found' : 'not_found', foods }
  } catch {
    return { status: isOffline() ? 'offline' : 'error', foods: [] }
  }
}

export async function fetchProductByBarcode(barcode: string): Promise<ProductLookup> {
  const normalizedBarcode = barcode.trim()

  if (!normalizedBarcode) return { status: 'not_found' }
  if (isOffline()) return { status: 'offline' }

  try {
    const response = await fetch(`${PRODUCT_URL}/${encodeURIComponent(normalizedBarcode)}.json?fields=${FIELDS}`, {
      headers: { Accept: 'application/json' },
    })

    if (response.status === 404) return { status: 'not_found' }
    if (!response.ok) return { status: 'error' }

    const payload = asRecord(await response.json())
    const food = parseOpenFoodFactsProduct(payload.product, normalizedBarcode)
    return food ? { status: 'found', food } : { status: 'not_found' }
  } catch {
    return { status: isOffline() ? 'offline' : 'error' }
  }
}

/** Saves a product in the library. A copy the user has edited is kept as it is. */
export async function cacheFoodFromOpenFoodFacts(food: Food): Promise<Food> {
  await initializeSearchIndex()
  const existing = await db.foods.get(food.id)
  if (existing?.isCustom) return existing

  await db.foods.put({ ...food, isCustom: false })
  return food
}

/** A looked-up product may not be in the library yet; logging or selecting it saves it. */
export async function ensureStoredFood(food: Food): Promise<Food> {
  const existing = (await db.foods.get(food.id)) ?? (food.barcode ? await db.foods.where('barcode').equals(food.barcode).first() : undefined)
  if (existing) return existing

  if (food.id.startsWith('off-')) return cacheFoodFromOpenFoodFacts(food)
  await initializeSearchIndex()
  await db.foods.add(food)
  return food
}
