import { afterEach, describe, expect, it, vi } from 'vitest'
import { getDateForDayKey, syncTrainingPlanContexts } from '@/components/train/TrainingPlanGenerator'
import { db } from '@/db'
import type { TrainingPlan } from '@/types'

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const

describe('training plan dates', () => {
  afterEach(() => vi.useRealTimers())

  it('keeps the week start itself for Monday', () => {
    expect(getDateForDayKey('2026-12-21', 'monday')).toBe('2026-12-21')
    expect(getDateForDayKey('2026-12-21', 'sunday')).toBe('2026-12-27')
  })

  it("puts Monday's session on Monday", async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 21, 0, 30))
    const plan: TrainingPlan = {
      id: 'plan',
      title: 'Plan',
      repeatWeeks: 1,
      completedDayIds: [],
      days: DAY_KEYS.map((dayKey) => ({ id: dayKey, dayKey, label: dayKey, trainingMode: dayKey === 'monday' ? 'strength' : 'rest', exercises: [] })),
    }

    await syncTrainingPlanContexts(plan)

    expect((await db.trainingContext.where('date').equals('2026-12-21').first())?.sportType).toBe('strength')
    expect(await db.trainingContext.count()).toBe(7)
  })
})
