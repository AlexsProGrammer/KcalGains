import { useEffect, useState } from 'react'
import { WorkoutLogSchema } from '@/schemas/workout.schema'
import { saveWorkoutLog } from '@/db/workoutRepository'
import type { ExerciseSet, LoggedExercise, WorkoutLog } from '@/types'
import { toDateKey } from '@/utils/dates'

const storageKey = 'kcalgains-active-workout'

type WorkoutState = { workout: WorkoutLog; restSeconds: number }

function newWorkout(): WorkoutLog {
  return WorkoutLogSchema.parse({ id: crypto.randomUUID(), date: toDateKey(), startTime: new Date(), title: 'Workout', exercises: [] })
}

function loadWorkout(): WorkoutLog {
  if (typeof localStorage === 'undefined') return newWorkout()
  try {
    const saved = localStorage.getItem(storageKey)
    return saved ? WorkoutLogSchema.parse(JSON.parse(saved)) : newWorkout()
  } catch {
    return newWorkout()
  }
}

export function useWorkoutLogger() {
  const [workout, setWorkout] = useState<WorkoutLog>(loadWorkout)
  const [restSeconds, setRestSeconds] = useState(0)

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== storageKey || !event.newValue) return
      try {
        const parsed = WorkoutLogSchema.parse(JSON.parse(event.newValue))
        setWorkout(parsed)
      } catch {
        // ignore corrupt saved state and keep the current value
      }
    }

    const handleWorkoutSync = (event: Event) => {
      const customEvent = event as CustomEvent<WorkoutLog>
      if (!customEvent.detail) return
      setWorkout(WorkoutLogSchema.parse(customEvent.detail))
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener('kcalgains-workout-sync', handleWorkoutSync)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('kcalgains-workout-sync', handleWorkoutSync)
    }
  }, [])

  function emitWorkout(nextWorkout: WorkoutLog) {
    const normalized = WorkoutLogSchema.parse(nextWorkout)
    setWorkout(normalized)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(storageKey, JSON.stringify(normalized))
      window.dispatchEvent(new CustomEvent<WorkoutLog>('kcalgains-workout-sync', { detail: normalized }))
    }
    return normalized
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    localStorage.setItem(storageKey, JSON.stringify(workout))
  }, [workout])

  useEffect(() => {
    if (restSeconds <= 0) return
    const timer = window.setInterval(() => setRestSeconds((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [restSeconds])

  function updateWorkout(updates: Partial<WorkoutLog>) {
    setWorkout((current) => {
      const next = WorkoutLogSchema.parse({ ...current, ...updates })
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(storageKey, JSON.stringify(next))
        window.dispatchEvent(new CustomEvent<WorkoutLog>('kcalgains-workout-sync', { detail: next }))
      }
      return next
    })
  }

  /** Loads a plan day into the draft. `replace` starts over, `add` keeps what is there. */
  function loadPlanned(exercises: LoggedExercise[], { title, plan }: Pick<WorkoutLog, 'title' | 'plan'>, mode: 'replace' | 'add'): void {
    const base = mode === 'replace' || workout.exercises.length === 0 ? { ...newWorkout(), id: workout.id } : workout
    const merged = base.exercises.map((exercise) => ({ ...exercise }))
    for (const exercise of exercises) {
      const existing = merged.find((item) => item.exerciseId === exercise.exerciseId)
      if (existing) existing.sets = [...existing.sets, ...exercise.sets].map((set, index) => ({ ...set, setNumber: index + 1 }))
      else merged.push(exercise)
    }
    if (mode === 'replace') setRestSeconds(0)
    emitWorkout({ ...base, title: base.exercises.length > 0 ? base.title : title, exercises: merged, plan })
  }

  function addExercise(exerciseId: string, exerciseName: string): void {
    const exercise: LoggedExercise = { exerciseId, exerciseName, sets: [], notes: undefined }
    updateWorkout({ exercises: [...workout.exercises, exercise] })
  }

  function removeExercise(exerciseId: string): void {
    const exercises = workout.exercises.filter((exercise) => exercise.exerciseId !== exerciseId)
    // An emptied draft no longer belongs to a plan day.
    updateWorkout(exercises.length > 0 ? { exercises } : { exercises, plan: undefined })
  }

  function addSet(exerciseId: string, set?: Partial<ExerciseSet>): void {
    const exercise = workout.exercises.find((item) => item.exerciseId === exerciseId)
    if (!exercise) return
    const nextSet: ExerciseSet = { setId: crypto.randomUUID(), setNumber: exercise.sets.length + 1, type: 'normal', weightKg: 0, reps: 0, isCompleted: false, ...set }
    updateWorkout({ exercises: workout.exercises.map((item) => item.exerciseId === exerciseId ? { ...item, sets: [...item.sets, nextSet] } : item) })
  }

  function updateSet(exerciseId: string, setId: string, updates: Partial<ExerciseSet>): void {
    updateWorkout({ exercises: workout.exercises.map((exercise) => exercise.exerciseId === exerciseId ? { ...exercise, sets: exercise.sets.map((set) => set.setId === setId ? { ...set, ...updates } : set) } : exercise) })
  }

  function removeSet(exerciseId: string, setId: string): void {
    updateWorkout({ exercises: workout.exercises.map((exercise) => exercise.exerciseId === exerciseId ? { ...exercise, sets: exercise.sets.filter((set) => set.setId !== setId) } : exercise) })
  }

  function toggleSetCompleted(exerciseId: string, setId: string, restDuration = 90): void {
    const exercise = workout.exercises.find((item) => item.exerciseId === exerciseId)
    const set = exercise?.sets.find((item) => item.setId === setId)
    if (!set) return
    updateSet(exerciseId, setId, { isCompleted: !set.isCompleted })
    if (!set.isCompleted) setRestSeconds(restDuration)
  }

  async function finishWorkout(targetWorkout: WorkoutLog = workout): Promise<WorkoutLog> {
    const completed = WorkoutLogSchema.parse({ ...targetWorkout, endTime: new Date() })
    await saveWorkoutLog(completed)
    if (typeof window !== 'undefined') {
      localStorage.removeItem(storageKey)
      window.dispatchEvent(new CustomEvent('kcalgains-workout-sync', { detail: newWorkout() }))
    }
    setWorkout(newWorkout())
    setRestSeconds(0)
    return completed
  }

  return { addExercise, addSet, finishWorkout, loadPlanned, isResting: restSeconds > 0, removeExercise, removeSet, restSeconds, setRestSeconds, toggleSetCompleted, updateSet, updateWorkout, workout }
}
