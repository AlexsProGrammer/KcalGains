import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import seedFoods from '@/data/seedFoods.json'
import { convertOffMicros, repairFood } from '@/db/foodDataRepair'
import { FitnessTrackerDB } from '@/db/schema'
import { seedDatabaseIfEmpty } from '@/db/seed'

// What the old name matching wrote onto rice, because "Reis" contains "ei" (egg).
const EGG = {
  micros: { sodiumMg: 1, potassiumMg: 35, magnesiumMg: 12, zincMg: 0.4, calciumMg: 56, ironMg: 1.8, vitaminDMcg: 41 },
  allergenTags: ['eggs'], costPer100g: 0.35, notes: 'Eggs are a complete protein but a common allergen for many people.',
}
const STAMP = '2026-12-01T10:00:00.000Z'
const rice = {
  id: 'food-004', name: 'Basmatireis, gekocht', servingSize: 100, calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4,
  isCustom: false, createdAt: STAMP, ...EGG,
}
const own = { ...rice, id: 'mine', name: 'Reis Pfanne', isCustom: true, servingSize: 250, micros: { ...EGG.micros, potassiumMg: 200 } }
const scanned = {
  id: 'off-1', name: 'Crackers', servingSize: 100, calories: 450, protein: 8, carbs: 60, fat: 20, fiber: 3,
  micros: { sodiumMg: 0.4, vitaminDMcg: 7.5e-7, ironMg: 0 }, allergenTags: [], isCustom: false, createdAt: STAMP,
}

describe('repairFood', () => {
  it('replaces an untouched built-in food with the new record', () => {
    const repaired = repairFood(rice)
    expect(repaired).toMatchObject({ allergenTags: [], allergenStatus: 'known', nameEn: 'Basmati rice, cooked' })
    expect(repaired.micros.vitaminDMcg).toBe(0)
    expect(repaired.costPer100g).toBeUndefined()
  })

  it('keeps the edits of a built-in food and only adds tags', () => {
    const repaired = repairFood({ ...rice, calories: 150, allergenTags: ['soy'] })
    expect(repaired).toMatchObject({ calories: 150, allergenTags: ['soy'], allergenStatus: 'known' })
    expect(repaired.micros.vitaminDMcg).toBe(0)
  })

  it('clears only what matches the old guess on other foods, and keeps their tags', () => {
    const repaired = repairFood(own)
    expect(repaired).toMatchObject({ allergenTags: ['eggs'], allergenStatus: 'unknown' })
    // Calcium, iron, vitamin D and magnesium are the egg values; the rest is the user's.
    expect(repaired.micros).toEqual({ sodiumMg: 1, potassiumMg: 200, zincMg: 0.4 })
    expect(repaired.notes).toBeUndefined()
  })

  it('converts saved Open Food Facts values once', () => {
    const repaired = repairFood(scanned)
    expect(repaired.micros).toEqual({ sodiumMg: 400, vitaminDMcg: 0.75 })
    expect(repairFood(repaired)).toBe(repaired)
  })

  it('does not convert values that came from the reference list', () => {
    expect(convertOffMicros({ potassiumMg: 358, sodiumMg: 1 })).toBeUndefined()
  })
})

describe('version 15', () => {
  afterEach(async () => {
    await Dexie.delete('KcalGains')
  })

  async function seedVersion14() {
    const old = new Dexie('KcalGains')
    old.version(14).stores({
      foods: 'id, name, brand, barcode, isCustom, createdAt',
      meals: 'id, date, mealType, [date+mealType]',
      workouts: 'id, date, type',
      dailyLogs: 'id, date',
      profile: 'id',
      weightLogs: 'id, date',
      exerciseDefinitions: 'id, name, category',
      settings: 'id',
      trainingContext: 'id, date',
      trainingPlans: 'id, weekStart, goal, sportType',
    })
    await old.table('foods').bulkAdd([rice, own, scanned])
    await old.table('profile').add({ id: 'primary-profile', allergens: ['nuts', 'fish'] })
    await old.table('settings').add({ id: 'app-settings', locale: 'de' })
    old.close()
  }

  it('repairs foods, splits allergens and notes what to tell the user', async () => {
    await seedVersion14()
    const db = new FitnessTrackerDB()

    expect((await db.foods.get('food-004'))?.allergenTags).toEqual([])
    expect((await db.foods.get('off-1'))?.micros?.sodiumMg).toBe(400)
    expect((await db.profile.get('primary-profile'))?.allergens).toEqual(['nuts', 'fish', 'peanuts', 'shellfish'])
    expect(await db.settings.get('app-settings')).toMatchObject({
      locale: 'de',
      foodNotice: { addedAllergens: ['peanuts', 'shellfish'], checkFoods: ['Reis Pfanne'] },
    })
    db.close()
  })

  it('leaves cleared allergens cleared after a restart', async () => {
    const first = new FitnessTrackerDB()
    await seedDatabaseIfEmpty(first)
    expect(await first.foods.count()).toBe(seedFoods.length)
    await first.foods.add({ ...own, allergenTags: [], allergenStatus: 'known' } as never)
    const before = await first.foods.toArray()
    first.close()

    const second = new FitnessTrackerDB()
    await seedDatabaseIfEmpty(second)
    expect(await second.foods.toArray()).toEqual(before)
    second.close()
  })
})
