import { describe, expect, it } from 'vitest'
import { bestOneRepMax, countedExercises, groupSets, lastPerformance, recordWorkoutIds, weeklyVolume, weekSummary, type StoredWorkout } from '@/services/volumeCalculatorService'
import type { ExerciseSet } from '@/types'

const set = (weightKg: number, reps: number, extra: Partial<ExerciseSet> = {}): ExerciseSet => ({
  setId: crypto.randomUUID(), setNumber: 1, type: 'normal', weightKg, reps, isCompleted: true, ...extra,
})

const workout = (date: string, sets: ExerciseSet[], exerciseId = 'bench', id = date): StoredWorkout => ({
  id, date, exercises: [{ exerciseId, exerciseName: exerciseId, sets }],
})

describe('training statistics', () => {
  it('sums weeks across a year change without warm-up and unfinished sets', () => {
    const workouts = [
      workout('2026-12-31', [set(100, 5), set(40, 10, { type: 'warmup' }), set(100, 5, { isCompleted: false })]),
      workout('2027-01-03', [set(60, 10)]), // Sunday of the same week
      workout('2027-01-11', [set(50, 8)]),
    ]

    expect(weeklyVolume(workouts, { from: '2026-12-28', to: '2027-01-12' })).toEqual([
      { weekStart: '2026-12-28', sets: 2, volume: 1100 },
      { weekStart: '2027-01-04', sets: 0, volume: 0 },
      { weekStart: '2027-01-11', sets: 1, volume: 400 },
    ])
  })

  it('filters by exercise and muscle group, and starts at the first workout without a range', () => {
    const workouts = [workout('2026-12-01', [set(100, 5)]), workout('2026-12-02', [set(120, 5)], 'squat')]
    const categoryById = new Map([['bench', 'chest' as const], ['squat', 'legs' as const]])

    expect(weeklyVolume(workouts, { to: '2026-12-02', exerciseId: 'bench' })).toEqual([{ weekStart: '2026-11-30', sets: 1, volume: 500 }])
    expect(weeklyVolume(workouts, { to: '2026-12-02', category: 'legs', categoryById })[0].volume).toBe(600)
    expect(weeklyVolume([], { to: '2026-12-02' })).toEqual([])
  })

  it('reads the older flat format', () => {
    const legacy = { id: 'old', date: '2026-12-01', sets: [{ weight: 100, reps: 8 }] }
    expect(countedExercises(legacy)).toEqual([{ sets: [{ weightKg: 100, reps: 8 }] }])
    expect(weekSummary([legacy], '2026-12-03')).toEqual({ sessions: 1, sets: 1, volume: 800 })
  })

  it('counts this week only', () => {
    const workouts = [workout('2026-12-27', [set(100, 5)]), workout('2026-12-28', [set(100, 5)])]
    expect(weekSummary(workouts, '2026-12-29')).toEqual({ sessions: 1, sets: 1, volume: 500 })
  })

  it('has no 1RM above 12 reps', () => {
    expect(bestOneRepMax([{ weightKg: 40, reps: 20 }])).toBeUndefined()
    expect(bestOneRepMax([{ weightKg: 100, reps: 1 }, { weightKg: 40, reps: 20 }])).toBe(100)
  })

  it('marks only workouts that beat an earlier one', () => {
    const workouts = [
      workout('2026-12-08', [set(105, 5)]),
      workout('2026-12-01', [set(100, 5)]),
      workout('2026-12-15', [set(105, 5)]),
    ]
    expect([...recordWorkoutIds(workouts)]).toEqual(['2026-12-08'])
  })

  it('finds the last performance and groups equal sets', () => {
    const workouts = [
      workout('2026-12-01', [set(55, 8)]),
      workout('2026-12-08', [set(60, 8), set(60, 8), set(65, 6)]),
      workout('2026-12-15', [set(70, 3, { isCompleted: false })]),
    ]
    const last = lastPerformance(workouts, { workoutId: 'draft', date: '2026-12-22', exerciseId: 'bench' })
    expect(groupSets(last!)).toEqual([{ count: 2, weightKg: 60, reps: 8 }, { count: 1, weightKg: 65, reps: 6 }])
  })
})
