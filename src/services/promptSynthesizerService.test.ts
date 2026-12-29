import { describe, expect, it } from 'vitest'
import { ProfileSchema } from '@/schemas/profile.schema'
import { DEFAULT_APP_SETTINGS } from '@/schemas/settings.schema'
import { prepareDayData } from '@/services/daySummaryService'
import { buildMeal, quickItem } from '@/services/mealItems'
import { buildPromptContext, generatePrompt } from '@/services/promptSynthesizerService'

const today = '2026-12-28'
const profile = ProfileSchema.parse({
  id: 'profile', allergens: ['nuts', 'lactose'], dietaryPattern: 'ketogenic',
  targetCalories: 2751, targetMacros: { protein: 160, carbs: 300, fat: 90 },
})
const data = (eaten: number) => prepareDayData({
  today, profile, settings: { ...DEFAULT_APP_SETTINGS, autoTargetsFromGoal: false }, weights: [], workouts: [], contexts: [], logs: [], plan: null,
  meals: [buildMeal({ date: today, mealType: 'breakfast', items: [quickItem('x', { calories: eaten })] })],
})
const prompt = (eaten: number, mealType: 'flexible' | 'lunch' = 'flexible') =>
  generatePrompt(buildPromptContext(data(eaten), [], { mealType, maxIngredients: 4 }))

describe('AI meal prompt', () => {
  it('contains the allergies, the diet and what is left today', () => {
    const text = prompt(2400)
    expect(text).toContain('Calories: 351')
    expect(text).toContain('Tree nuts')
    expect(text).toContain('Milk / lactose')
    expect(text).toContain('ketogenic')
  })

  it('asks for the share of the chosen meal', () => {
    // Lunch, dinner and snack are open: 35 of 75.
    expect(prompt(2001, 'lunch')).toContain('Calories: 350')
  })

  it('survives an emptied ingredient field', () => {
    expect(() => generatePrompt(buildPromptContext(data(0), [], { mealType: 'lunch', maxIngredients: 0 }))).not.toThrow()
  })
})
