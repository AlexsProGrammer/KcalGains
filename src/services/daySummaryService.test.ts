import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db'
import { ProfileSchema } from '@/schemas/profile.schema'
import { DEFAULT_APP_SETTINGS } from '@/schemas/settings.schema'
import { ensureDailySnapshots, loadDayData, prepareDayData, summarizeDay, type DayRecords } from '@/services/daySummaryService'
import { computeMeasuredTdee } from '@/services/tdeeEngineService'
import { saveWeight } from '@/services/weightService'
import type { AppSettings, Meal, Profile } from '@/types'
import { addDays } from '@/utils/dates'

const TODAY = '2026-12-28'

const profile: Profile = ProfileSchema.parse({
  id: 'primary-profile', targetCalories: 2100, targetMacros: { protein: 150, carbs: 210, fat: 70 },
  heightCm: 180, weightKg: 80, birthYear: 1995, sex: 'male', activityLevel: 'light',
})

const meal = (date: string, calories: number, id = date): Meal => ({
  totalMicros: {} as Meal['totalMicros'],
  id, date, mealType: 'lunch', items: [], totalCalories: calories, totalProtein: calories / 20, totalCarbs: calories / 8, totalFat: calories / 45,
})

const weight = (date: string, weightKg: number) => ({ id: `weight-${date}`, date, weightKg, smoothedWeightKg: weightKg })

const gym = (date: string) => ({
  id: `training-context-${date}`, date, sportType: 'strength', presetId: 'strength', intensity: 'moderate' as const, durationMinutes: 60, seasonPhase: 'offseason' as const,
})

const withGym = (caloriesDelta: number) => DEFAULT_APP_SETTINGS.trainingModes.map((mode) => (mode.id === 'strength' ? { ...mode, caloriesDelta } : mode))

const data = (extra: Partial<DayRecords> = {}) => prepareDayData({
  today: TODAY, profile, settings: DEFAULT_APP_SETTINGS, weights: [], meals: [], workouts: [], contexts: [], logs: [], plan: null, ...extra,
})

function ready(input = data(), date = TODAY) {
  const summary = summarizeDay(input, date)
  if (summary.status !== 'ready') throw new Error('not ready')
  return summary
}

describe('day summary', () => {
  it('uses the logged weight, or the profile weight when that is switched off', () => {
    const weights = [weight(TODAY, 95)]
    expect(ready(data({ weights })).weightKg).toBe(95)
    const off = { ...DEFAULT_APP_SETTINGS, autoWeightFromLogs: false }
    expect(ready(data({ weights, settings: off })).weightKg).toBe(80)
    expect(ready(data({ weights }), addDays(TODAY, -1)).weightKg).toBe(80)
  })

  it('adds exactly the preset calories in `separate` and nothing in `included`', () => {
    for (const [trainingCalories, added] of [['separate', 1000], ['included', 0]] as const) {
      const settings: AppSettings = { ...DEFAULT_APP_SETTINGS, trainingCalories, trainingModes: withGym(1000) }
      const rest = ready(data({ settings }))
      const training = ready(data({ settings, contexts: [gym(TODAY)] }))
      expect(training.target.calories - rest.target.calories).toBe(added)
      expect(training.training?.kcal).toBe(added)
      expect(training.base).toBe(rest.target.calories)
    }
  })

  it('takes protein and fat from the preset and fills the rest with carbs', () => {
    const rest = ready()
    const day = ready(data({ contexts: [gym(TODAY)] }))
    expect(day.target.protein - rest.target.protein).toBe(30)
    expect(day.target.fat).toBe(rest.target.fat)
    expect(day.target.carbs - rest.target.carbs).toBe((180 - 30 * 4) / 4)
  })

  it('tells two presets of the same sport type apart', () => {
    const heavy = { ...DEFAULT_APP_SETTINGS.trainingModes[0], id: 'custom-1', label: 'Heavy', caloriesDelta: 500 }
    const settings = { ...DEFAULT_APP_SETTINGS, trainingModes: [...DEFAULT_APP_SETTINGS.trainingModes, heavy] }
    const day = ready(data({ settings, contexts: [{ ...gym(TODAY), presetId: 'custom-1' }] }))
    expect(day.training).toMatchObject({ label: 'Heavy', kcal: 500 })
  })

  it('counts a workout on a rest day with the preset of its type', () => {
    expect(ready(data({ workouts: [{ date: TODAY, type: 'cardio' }] })).training?.label).toBe('Cardio')
    expect(ready(data({ workouts: [{ date: TODAY }] })).training?.label).toBe('Gym')
  })

  it('shows no target without a profile', () => {
    const summary = summarizeDay(data({ profile: null, meals: [meal(TODAY, 500)] }), TODAY)
    expect(summary).toMatchObject({ status: 'no-profile', eaten: { calories: 500 } })
    expect(summarizeDay(data({ profile: { ...profile, sex: undefined } }), TODAY).status).toBe('no-profile')
  })

  it('always has remaining = target − eaten', () => {
    for (let run = 0; run < 200; run += 1) {
      const meals = Array.from({ length: run % 5 }, (_, index) => meal(TODAY, Math.random() * 2000, String(index)))
      const contexts = run % 2 ? [gym(TODAY)] : []
      const summary = ready(data({ meals, contexts }))
      for (const key of ['calories', 'protein', 'carbs', 'fat'] as const) {
        expect(summary.remaining[key]).toBe(summary.target[key] - summary.eaten[key])
      }
    }
  })
})

describe('stored targets', () => {
  beforeEach(async () => {
    await db.open()
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('keeps yesterday’s target when the profile changes', async () => {
    const yesterday = addDays(TODAY, -1)
    await db.profile.put(profile)
    await db.meals.add(meal(yesterday, 2000))
    await ensureDailySnapshots(TODAY)
    const before = ready(await loadDayData(TODAY), yesterday)

    await db.profile.put({ ...profile, goalRateKgPerWeek: -0.5 })
    const after = await loadDayData(TODAY)

    expect(ready(after, yesterday).target).toEqual(before.target)
    expect(ready(after).target.calories).toBeLessThan(before.target.calories)
    expect((await db.dailyLogs.toArray()).map((log) => log.id)).toEqual([yesterday])
  })

  it('stores nothing without a profile', async () => {
    await db.meals.add(meal(addDays(TODAY, -1), 2000))
    await ensureDailySnapshots(TODAY)
    expect(await db.dailyLogs.count()).toBe(0)
  })

  it('keeps one weight per day', async () => {
    await saveWeight(TODAY, 80, 'Morning')
    await saveWeight(TODAY, 81)
    expect(await db.weightLogs.toArray()).toMatchObject([{ id: `weight-${TODAY}`, weightKg: 81, note: 'Morning' }])
    await saveWeight(TODAY, 81, '')
    expect((await db.weightLogs.toArray())[0].note).toBeUndefined()
  })
})

describe('measured TDEE', () => {
  const calories = (days: number) => new Map(Array.from({ length: days }, (_, index) => [addDays(TODAY, -index - 1), 2500]))
  const measure = (days: number, weights = [weight(addDays(TODAY, -15), 80), weight(addDays(TODAY, -1), 80)]) =>
    computeMeasuredTdee({ weights, caloriesByDate: calories(days), bmr: 1800, today: TODAY })

  it('needs 14 complete days', () => {
    expect(measure(13)).toMatchObject({ completeDays: 13, tdee: null })
    expect(measure(14)).toMatchObject({ completeDays: 14, tdee: 2500 })
  })

  it('ignores days without meals or with little logged', () => {
    const caloriesByDate = calories(14)
    caloriesByDate.set(addDays(TODAY, -1), 300)
    expect(computeMeasuredTdee({ weights: [], caloriesByDate, bmr: 1800, today: TODAY }).completeDays).toBe(13)
  })

  it('needs weights that span 14 days', () => {
    expect(measure(14, [weight(addDays(TODAY, -3), 80), weight(addDays(TODAY, -1), 80)])).toMatchObject({ weightSpanDays: 2, tdee: null })
  })

  it('accounts for the weight change', () => {
    // 1 kg down in 14 days is 550 kcal a day more than was eaten.
    expect(measure(14, [weight(addDays(TODAY, -15), 81), weight(addDays(TODAY, -1), 80)]).tdee).toBe(2500 + 550)
  })
})
