/**
 * One-time repair of food data written by versions up to 0.7.6. It runs in the database
 * upgrade and on backups made by those versions, never on current data.
 */
import type { Transaction } from 'dexie'
import seedFoods from '@/data/seedFoods.json'
import legacyReference from '@/db/legacyFoodReference.json'
import { FoodSchema, normalizeFoodMicros } from '@/schemas/food.schema'
import { DEFAULT_APP_SETTINGS, SETTINGS_SINGLETON_ID, type FoodNotice } from '@/schemas/settings.schema'
import type { AllergenTag, Food } from '@/types'

type StoredFood = Record<string, any>

const SEED = new Map(FoodSchema.array().parse(seedFoods).map((food) => [food.id, food]))

// The old name matching, kept unchanged so that its guesses can be recognised.
function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function scoreMatch(input: string, candidate: string): number {
  const tokens = (value: string) => new Set(normalizeName(value).split(' ').filter(Boolean))
  const inputTokens = tokens(input)
  const candidateTokens = tokens(candidate)
  if (inputTokens.size === 0 || candidateTokens.size === 0) return 0

  let score = 0
  for (const token of inputTokens) {
    if (candidateTokens.has(token)) score += 3
    else if (candidate.includes(token)) score += 1
  }

  const left = normalizeName(input)
  const right = normalizeName(candidate)
  if (left === right) score += 10
  if (left.includes(right) || right.includes(left)) score += 4
  return score
}

function findOldGuess(name: string) {
  const input = normalizeName(name)
  if (!input) return undefined

  let best: (typeof legacyReference)[number] | undefined
  let bestScore = 0
  for (const entry of legacyReference) {
    const score = Math.max(...[entry.name, ...entry.aliases].map((candidate) => scoreMatch(input, candidate)))
    if (score > bestScore) {
      bestScore = score
      best = entry
    }
  }
  return bestScore >= 2 ? best : undefined
}

function definedMicros(value: unknown): Record<string, number> {
  const micros = normalizeFoodMicros(value as Record<string, unknown> | undefined)
  return Object.fromEntries(Object.entries(micros).filter((entry): entry is [string, number] => entry[1] !== undefined))
}

/** Removes nutrients, cost and notes that exactly match what the old guess wrote. */
function clearOldGuess(food: StoredFood): StoredFood {
  const guess = findOldGuess(String(food.name ?? ''))
  if (!guess) return food

  const reference: Record<string, number> = guess.micros
  const next: StoredFood = {
    ...food,
    micros: Object.fromEntries(Object.entries(definedMicros(food.micros)).filter(([key, value]) => reference[key] !== value)),
  }
  if (next.costPer100g === guess.costPer100g) delete next.costPer100g
  if (next.notes === guess.notes) delete next.notes
  return next
}

/**
 * Old Open Food Facts imports stored grams as milligrams or micrograms and missing values as 0.
 * Returns nothing when a converted value would exceed 100 g per 100 g: such values came from
 * the reference list and are in the right unit already.
 */
export function convertOffMicros(value: unknown): Record<string, number> | undefined {
  const converted: Record<string, number> = {}

  for (const [key, grams] of Object.entries(definedMicros(value))) {
    const perGram = key.endsWith('Mcg') ? 1_000_000 : 1_000
    const amount = Math.round(grams * perGram * 10_000) / 10_000
    if (amount > 100 * perGram) return undefined
    if (amount > 0) converted[key] = amount
  }

  return converted
}

const COMPARED = ['name', 'servingSize', 'calories', 'protein', 'carbs', 'fat', 'fiber'] as const

function repairBuiltInFood(food: StoredFood, seed: Food): StoredFood {
  const edited = food.isCustom || COMPARED.some((field) => (food[field] ?? 0) !== seed[field])

  if (!edited) {
    return { ...seed, createdAt: food.createdAt ?? seed.createdAt, updatedAt: food.updatedAt }
  }

  const cleared = clearOldGuess(food)
  const sameName = food.name === seed.name
  return {
    ...cleared,
    // Tags are only ever added: removing one could be unsafe.
    allergenTags: [...new Set([...(food.allergenTags ?? []), ...seed.allergenTags])],
    allergenStatus: sameName ? 'known' : 'unknown',
    ...(sameName ? { nameEn: seed.nameEn, micros: { ...definedMicros(seed.micros), ...definedMicros(cleared.micros) } } : {}),
  }
}

/** Food without an `allergenStatus` was written by an old version; anything else is left alone. */
export function repairFood(food: StoredFood): StoredFood {
  if (food.allergenStatus !== undefined) return food

  const seed = SEED.get(food.id)
  if (seed && (!food.isCustom || food.name === seed.name)) return repairBuiltInFood(food, seed)

  const unknown = { ...food, allergenStatus: 'unknown' }
  if (String(food.id).startsWith('off-') && !food.isCustom) {
    const micros = convertOffMicros(food.micros)
    if (micros) return { ...unknown, micros }
  }
  return clearOldGuess(unknown)
}

/** The basis of the values is unclear when a user's own food has a serving other than 100 g. */
export function hasUnclearBasis(food: StoredFood): boolean {
  return !SEED.has(food.id) && Number(food.servingSize) > 0 && Number(food.servingSize) !== 100
}

/** Peanuts and shellfish used to be covered by "nuts" and "fish". */
export function addSplitAllergens(profile: StoredFood): { profile: StoredFood; added: AllergenTag[] } {
  const allergens: AllergenTag[] = profile.allergens ?? []
  const added = ([['nuts', 'peanuts'], ['fish', 'shellfish']] as const)
    .filter(([old, split]) => allergens.includes(old) && !allergens.includes(split))
    .map(([, split]) => split)

  return added.length > 0 ? { profile: { ...profile, allergens: [...allergens, ...added] }, added } : { profile, added }
}

/** Combines what the user still has to be told. Returns nothing when there is nothing to tell. */
export function mergeFoodNotice(current: FoodNotice | undefined, next: FoodNotice): FoodNotice | undefined {
  const merged = {
    addedAllergens: [...new Set([...(current?.addedAllergens ?? []), ...next.addedAllergens])],
    checkFoods: [...new Set([...(current?.checkFoods ?? []), ...next.checkFoods])],
    checkAiFoods: [...new Set([...(current?.checkAiFoods ?? []), ...next.checkAiFoods])],
  }
  return merged.addedAllergens.length + merged.checkFoods.length + merged.checkAiFoods.length > 0 ? merged : undefined
}

export async function upgradeFoodData(transaction: Transaction): Promise<void> {
  const notice: FoodNotice = { addedAllergens: [], checkFoods: [], checkAiFoods: [] }

  await transaction.table('foods').toCollection().modify((food: StoredFood, ref: { value: StoredFood }) => {
    const repaired = repairFood(food)
    if (repaired === food) return
    if (hasUnclearBasis(repaired)) notice.checkFoods.push(String(repaired.name))
    ref.value = repaired
  })

  await transaction.table('profile').toCollection().modify((profile: StoredFood, ref: { value: StoredFood }) => {
    const { profile: next, added } = addSplitAllergens(profile)
    if (added.length === 0) return
    notice.addedAllergens.push(...added)
    ref.value = next
  })

  const settings = transaction.table('settings')
  const stored = await settings.get(SETTINGS_SINGLETON_ID)
  const foodNotice = mergeFoodNotice(stored?.foodNotice, notice)
  if (foodNotice) {
    await settings.put({ ...(stored ?? DEFAULT_APP_SETTINGS), id: SETTINGS_SINGLETON_ID, foodNotice })
  }
}
