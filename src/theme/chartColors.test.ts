import { describe, expect, it } from 'vitest'
import { MACRO_COLORS, macroSlices } from '@/theme/chartColors'

describe('macro colours', () => {
  it('stay with their macro when another one is 0', () => {
    expect(macroSlices({ protein: 0, carbs: 100, fat: 10 })).toEqual([
      { key: 'carbs', value: 400, color: MACRO_COLORS.carbs },
      { key: 'fat', value: 90, color: MACRO_COLORS.fat },
    ])
  })
})
