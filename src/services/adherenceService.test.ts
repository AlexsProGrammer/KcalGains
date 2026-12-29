import { describe, expect, it } from 'vitest'
import { daysOnTarget, isOnTarget, loggingStreak } from '@/services/adherenceService'

describe('days on target', () => {
  it('allows 10% above and below, and no more', () => {
    expect(isOnTarget(2200, 2000)).toBe(true)
    expect(isOnTarget(1800, 2000)).toBe(true)
    expect(isOnTarget(2600, 2000)).toBe(false)
    expect(isOnTarget(1700, 2000)).toBe(false)
    expect(isOnTarget(0, undefined)).toBe(false)
    expect(daysOnTarget([{ caloriesConsumed: 2000, targetCalories: 2000 }, { caloriesConsumed: 2600, targetCalories: 2000 }])).toBe(1)
  })
})

describe('logging streak', () => {
  it('stops at a gap', () => {
    expect(loggingStreak(new Set(['2026-12-29', '2026-12-28', '2026-12-26']), '2026-12-29')).toBe(2)
  })

  it('is not broken by a today without food', () => {
    expect(loggingStreak(new Set(['2026-12-28', '2026-12-27']), '2026-12-29')).toBe(2)
    expect(loggingStreak(new Set(['2026-12-27']), '2026-12-29')).toBe(0)
  })

  it('counts over the clock change', () => {
    expect(loggingStreak(new Set(['2026-03-28', '2026-03-29', '2026-03-30']), '2026-03-30')).toBe(3)
  })
})
