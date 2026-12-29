/** Training statistics. Only ticked sets count, and warm-ups never do. */
import type { ExerciseDefinition, LoggedExercise, Workout, WorkoutLog } from '@/types'
import { addDays, getWeekStart } from '@/utils/dates'

/** A record of the `workouts` table: logged with exercises, or in the older flat format. */
export type StoredWorkout = {
  id: string
  date: string
  title?: string
  type?: Workout['type']
  durationMinutes?: number
  startTime?: Date | string
  endTime?: Date | string
  exercises?: LoggedExercise[]
  sets?: Array<{ reps?: number; weight?: number; weightKg?: number; rpe?: number }>
  plan?: WorkoutLog['plan']
}

export type CountedSet = { weightKg: number; reps: number }

/** Sets of the older format belong to no exercise. */
export type CountedExercise = { exerciseId?: string; name?: string; sets: CountedSet[] }

export type Category = ExerciseDefinition['category']

/** Above this the 1RM formula is no longer useful. */
export const MAX_1RM_REPS = 12

export function countedExercises(workout: StoredWorkout): CountedExercise[] {
  if (!workout.exercises?.length) {
    const sets = (workout.sets ?? [])
      .map((set) => ({ weightKg: Number(set.weight ?? set.weightKg ?? 0), reps: Number(set.reps ?? 0) }))
      .filter((set) => set.reps > 0)
    return sets.length > 0 ? [{ sets }] : []
  }

  return workout.exercises.map((exercise) => ({
    exerciseId: exercise.exerciseId,
    name: exercise.exerciseName,
    sets: (exercise.sets ?? [])
      // Records from before sets could be ticked have no `isCompleted` and count.
      .filter((set) => set.isCompleted !== false && set.type !== 'warmup' && set.reps > 0)
      .map((set) => ({ weightKg: set.weightKg, reps: set.reps })),
  }))
}

export function totalsOf(exercises: CountedExercise[]): { sets: number; volume: number } {
  let sets = 0
  let volume = 0
  for (const exercise of exercises) {
    for (const set of exercise.sets) {
      sets += 1
      volume += set.reps * set.weightKg
    }
  }
  return { sets, volume }
}

export type WeekVolume = { weekStart: string; sets: number; volume: number }

type VolumeFilter = {
  /** First day that counts; the first workout when left out. */
  from?: string
  to: string
  exerciseId?: string
  category?: Category
  categoryById?: Map<string, Category>
}

/** One entry per calendar week, also for weeks without training. */
export function weeklyVolume(workouts: StoredWorkout[], { from, to, exerciseId, category, categoryById }: VolumeFilter): WeekVolume[] {
  const inRange = workouts.filter((workout) => workout.date <= to && (!from || workout.date >= from))
  const first = from ?? inRange.reduce<string | undefined>((min, workout) => (!min || workout.date < min ? workout.date : min), undefined)
  if (!first) return []

  const weeks = new Map<string, WeekVolume>()
  for (let weekStart = getWeekStart(first); weekStart <= to; weekStart = addDays(weekStart, 7)) {
    weeks.set(weekStart, { weekStart, sets: 0, volume: 0 })
  }

  for (const workout of inRange) {
    const exercises = countedExercises(workout).filter((exercise) => {
      if (exerciseId) return exercise.exerciseId === exerciseId
      if (category) return exercise.exerciseId !== undefined && categoryById?.get(exercise.exerciseId) === category
      return true
    })
    const week = weeks.get(getWeekStart(workout.date))!
    const totals = totalsOf(exercises)
    week.sets += totals.sets
    week.volume += totals.volume
  }

  return [...weeks.values()]
}

/** The calendar week (Monday to Sunday) that contains `today`. */
export function weekSummary(workouts: StoredWorkout[], today: string): { sessions: number; sets: number; volume: number } {
  const weekStart = getWeekStart(today)
  const weekEnd = addDays(weekStart, 6)
  const week = workouts.filter((workout) => workout.date >= weekStart && workout.date <= weekEnd)
  return { sessions: week.length, ...totalsOf(week.flatMap(countedExercises)) }
}

export function calculateEstimated1RM(weightKg: number, reps: number): number {
  if (weightKg < 0 || reps <= 0) return 0
  if (reps === 1) return weightKg
  const denominator = 1.0278 - 0.0278 * reps
  return denominator > 0 ? weightKg / denominator : weightKg
}

/** The best estimate of these sets, or nothing when none has few enough reps and a weight. */
export function bestOneRepMax(sets: CountedSet[]): number | undefined {
  let best: number | undefined
  for (const set of sets) {
    if (set.weightKg <= 0 || set.reps < 1 || set.reps > MAX_1RM_REPS) continue
    const estimate = calculateEstimated1RM(set.weightKg, set.reps)
    if (best === undefined || estimate > best) best = estimate
  }
  return best
}

const setsOf = (workout: StoredWorkout, exerciseId: string) =>
  countedExercises(workout).filter((exercise) => exercise.exerciseId === exerciseId).flatMap((exercise) => exercise.sets)

const chronological = (left: StoredWorkout, right: StoredWorkout) =>
  left.date.localeCompare(right.date) || new Date(left.startTime ?? 0).getTime() - new Date(right.startTime ?? 0).getTime()

type History = { workoutId: string; date: string; exerciseId: string }

/** Workouts before the given one that have counted sets of the exercise, oldest first. */
function earlier(workouts: StoredWorkout[], { workoutId, date, exerciseId }: History): CountedSet[][] {
  return workouts
    .filter((workout) => workout.id !== workoutId && workout.date <= date)
    .sort(chronological)
    .map((workout) => setsOf(workout, exerciseId))
    .filter((sets) => sets.length > 0)
}

export function lastPerformance(workouts: StoredWorkout[], history: History): CountedSet[] | undefined {
  return earlier(workouts, history).at(-1)
}

export function previousBest(workouts: StoredWorkout[], history: History): number | undefined {
  return bestOneRepMax(earlier(workouts, history).flat())
}

/** Neighbouring sets with the same reps and weight, for "3 × 8 at 60 kg". */
export function groupSets(sets: CountedSet[]): Array<CountedSet & { count: number }> {
  const groups: Array<CountedSet & { count: number }> = []
  for (const set of sets) {
    const last = groups.at(-1)
    if (last && last.reps === set.reps && last.weightKg === set.weightKg) last.count += 1
    else groups.push({ ...set, count: 1 })
  }
  return groups
}

/** Workouts that beat an earlier 1RM estimate. The first time of an exercise is no record. */
export function recordWorkoutIds(workouts: StoredWorkout[]): Set<string> {
  const best = new Map<string, number>()
  const records = new Set<string>()

  for (const workout of [...workouts].sort(chronological)) {
    for (const { exerciseId } of countedExercises(workout)) {
      if (!exerciseId) continue
      const value = bestOneRepMax(setsOf(workout, exerciseId))
      if (value === undefined) continue
      const before = best.get(exerciseId)
      if (before !== undefined && value > before) records.add(workout.id)
      if (before === undefined || value > before) best.set(exerciseId, value)
    }
  }

  return records
}
