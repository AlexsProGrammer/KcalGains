import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { FoodDetailModal } from '@/components/food/FoodDetailModal'
import { FoodSchema } from '@/schemas/food.schema'
import { classifyFood } from '@/services/foodClassifierService'
import { calculateFoodMacros } from '@/utils/macroCalculations'

afterEach(cleanup)

const bar = FoodSchema.parse({
  id: 'bar', name: 'Protein bar', servingSize: 50, calories: 380, protein: 30, carbs: 40, fat: 10, isCustom: true, createdAt: '2026-12-01',
})

it('shows a food with a 50 g serving like the log counts it', () => {
  render(<FoodDetailModal food={bar} onClose={() => undefined} onSaved={() => undefined} />)

  expect(calculateFoodMacros(bar, 100).calories).toBe(380)
  expect(screen.getByText('380 kcal')).toBeTruthy()
  expect(classifyFood(bar).caloriesPer100g).toBe(380)
})
