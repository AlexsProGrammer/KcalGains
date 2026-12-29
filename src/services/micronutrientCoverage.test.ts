import { expect, it } from 'vitest'
import { formatMicronutrient, micronutrientCoverage } from '@/services/micronutrientTargetService'

it('measures per nutrient how many calories come from foods with a known value', () => {
  const coverage = micronutrientCoverage([
    { calories: 400, food: { micros: { ironMg: 0, sodiumMg: 1 } as never } },
    { calories: 600, food: { micros: { sodiumMg: 5 } as never } },
  ])

  expect(coverage.ironMg).toBe(0.4)
  expect(coverage.sodiumMg).toBe(1)
})

it('takes the unit from the end of the key', () => {
  expect(formatMicronutrient(1.2, 'vitaminB6Mg')).toBe('1.2 mg')
  expect(formatMicronutrient(90, 'vitaminCMg')).toBe('90 mg')
  expect(formatMicronutrient(0.75, 'vitaminDMcg')).toBe('0.75 µg')
  expect(formatMicronutrient(undefined, 'ironMg')).toBe('–')
})
