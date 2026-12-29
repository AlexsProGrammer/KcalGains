import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db'
import { getPlannedDay, isDayDone, isPlanFinished, manualTick, resolveDayContext, contextForMode } from '@/services/plannedDay'
import { addPlan, followPlan, getActivePlan, planFromTemplate, readPlans, repairPlan, writePlan } from '@/services/trainingPlanService'
import type { TrainingPlan } from '@/types'
import { addDays, getWeekStart, toDateKey } from '@/utils/dates'

const plan = (extra: Partial<TrainingPlan> = {}): TrainingPlan => ({ ...planFromTemplate('3x', 'Plan'), weekStart: '2026-10-19', ...extra })

const withSet = (base: TrainingPlan, reps: number) => ({
  ...base,
  days: base.days.map((day, index) => index === 0
    ? { ...day, exercises: [{ id: 'e', exerciseId: 'bench', name: 'Bench', sets: [{ id: 's', reps, weightKg: 60 }] }] }
    : day),
})

beforeEach(async () => {
  await db.open()
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('planned day', () => {
  it('covers the first day, the last day and the day after the end', () => {
    const fourWeeks = plan()
    expect(getPlannedDay(fourWeeks, '2026-10-18')).toBeNull()
    expect(getPlannedDay(fourWeeks, '2026-10-19')).toMatchObject({ week: 1, day: { dayKey: 'monday', trainingMode: 'strength' } })
    expect(getPlannedDay(fourWeeks, '2026-11-15')).toMatchObject({ week: 4, weekStart: '2026-11-09', day: { dayKey: 'sunday' } })
    expect(getPlannedDay(fourWeeks, '2026-11-16')).toBeNull()
    expect(isPlanFinished(fourWeeks, '2026-11-16')).toBe(true)
    expect(isPlanFinished(fourWeeks, '2026-10-18')).toBe(false)
  })

  it('stays on the right weekday across a clock change', () => {
    // Europe leaves summer time on 25 October 2026.
    expect(getPlannedDay(plan(), '2026-10-26')).toMatchObject({ week: 2, day: { dayKey: 'monday' } })
    expect(getPlannedDay(plan(), '2026-10-25')).toMatchObject({ week: 1, day: { dayKey: 'sunday' } })
  })

  it('never ends when repeating forever', () => {
    expect(getPlannedDay(plan({ repeatWeeks: 999 }), '2030-01-07')).not.toBeNull()
  })

  it('lets a choice by hand win, and follows plan changes on every other day', () => {
    const manual = contextForMode('2026-10-19', 'cardio')
    const changed = plan()
    changed.days[0].trainingMode = 'hypertrophy'
    changed.days[2].trainingMode = 'hypertrophy'

    expect(resolveDayContext(manual, changed, '2026-10-19')?.sportType).toBe('cardio')
    expect(resolveDayContext(null, changed, '2026-10-21')?.sportType).toBe('hypertrophy')
    expect(resolveDayContext(null, null, '2026-10-21')).toBeNull()
  })

  it('is done through a saved workout, only in that week', () => {
    const followed = plan({ completedDayIds: [] })
    const dayId = followed.days[0].id
    const workouts = [{ plan: { planId: followed.id, dayId, weekStart: '2026-10-19' } }]

    expect(isDayDone(workouts, followed, dayId, '2026-10-19')).toBe(true)
    expect(isDayDone(workouts, followed, dayId, '2026-10-26')).toBe(false)
    expect(isDayDone([], followed, dayId, '2026-10-19')).toBe(false)
    expect(isDayDone([], { ...followed, completedDayIds: [manualTick('2026-10-19', dayId)] }, dayId, '2026-10-19')).toBe(true)
  })
})

describe('stored plans', () => {
  it('can save 50 reps', async () => {
    await writePlan(withSet(plan(), 50))
    expect((await db.trainingPlans.toArray())[0].days[0].exercises[0].sets[0].reps).toBe(50)
  })

  it('does not throw on a broken plan, which can be repaired', () => {
    const broken = { ...withSet(plan(), 5000), title: '' }
    const read = readPlans([broken, plan(), { id: 'junk', days: 'no' }, null])

    expect(read.plans).toHaveLength(2)
    expect(read.broken.map((entry) => entry.id)).toEqual([broken.id])
    const repaired = repairPlan(read.broken[0].record)
    expect(repaired.title).toBe('Training plan')
    expect(repaired.days[0].exercises[0].sets[0].reps).toBe(1000)
  })

  it('refuses to write invalid values', async () => {
    await expect(writePlan(withSet(plan(), 1001))).rejects.toThrow()
    expect(await db.trainingPlans.count()).toBe(0)
  })

  it('keeps following the first plan when a second one is added', async () => {
    const first = await addPlan(planFromTemplate('3x', 'First'))
    await addPlan(planFromTemplate('5x', 'Second'))

    const settings = await db.settings.get('app-settings')
    expect(getActivePlan(settings?.activePlanId, readPlans(await db.trainingPlans.toArray()))?.id).toBe(first.id)
  })

  it('keeps past days when another plan is followed, and restarts a finished one', async () => {
    const monday = getWeekStart(toDateKey())
    const old = await addPlan({ ...planFromTemplate('3x', 'Old'), weekStart: addDays(monday, -7) })
    const ended = await addPlan({ ...planFromTemplate('5x', 'Ended'), weekStart: addDays(monday, -70) })

    await followPlan(ended.id)

    expect((await db.trainingContext.where('date').equals(addDays(monday, -7)).first())?.sportType).toBe('strength')
    expect(await db.trainingContext.where('date').aboveOrEqual(toDateKey()).count()).toBe(0)
    expect((await db.trainingPlans.get(ended.id))?.weekStart).toBe(monday)
    expect((await db.trainingPlans.get(old.id))?.weekStart).toBe(addDays(monday, -7))
  })
})
