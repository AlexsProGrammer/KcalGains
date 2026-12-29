import type { LoggedExercise, TrainingPlanDay } from '@/types'

/** The planned sets of a day as sets of a workout, keeping the real exercise ids. */
export function exercisesForDay(day: TrainingPlanDay, isCompleted = false): LoggedExercise[] {
  return day.exercises.map((exercise) => ({
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.name,
    notes: exercise.notes || undefined,
    sets: exercise.sets.map((set, index) => ({
      setId: crypto.randomUUID(),
      setNumber: index + 1,
      type: 'normal' as const,
      weightKg: set.weightKg,
      reps: set.reps,
      rpe: set.rpe,
      isCompleted,
    })),
  }))
}
