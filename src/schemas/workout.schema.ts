import { z } from 'zod'

const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date in YYYY-MM-DD format')

export const SetSchema = z.object({
  reps: z.number().int().positive(),
  weight: z.number().nonnegative(),
  rpe: z.number().min(1).max(10).optional(),
})

export const WorkoutSchema = z.object({
  id: z.string().min(1),
  date: IsoDateSchema,
  title: z.string().min(1),
  type: z.enum(['strength', 'cardio', 'other']),
  durationMinutes: z.number().nonnegative(),
  caloriesBurned: z.number().nonnegative().optional(),
  sets: z.array(SetSchema),
  updatedAt: z.string().optional(),
})

export const ExerciseDefinitionSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  category: z.enum(['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio']),
  defaultRestSeconds: z.number().int().nonnegative(),
})

export const ExerciseSetSchema = z.object({
  setId: z.string().min(1),
  setNumber: z.number().int().positive(),
  type: z.enum(['warmup', 'normal', 'drop', 'failure']),
  weightKg: z.number().nonnegative(),
  reps: z.number().int().nonnegative(),
  rpe: z.number().min(1).max(10).optional(),
  isCompleted: z.boolean(),
})

export const LoggedExerciseSchema = z.object({
  exerciseId: z.string().min(1),
  exerciseName: z.string().min(1),
  sets: z.array(ExerciseSetSchema),
  notes: z.string().optional(),
})

/** The plan day a workout was done for, in the week that starts on `weekStart`. */
export const PlanReferenceSchema = z.object({
  planId: z.string().min(1),
  dayId: z.string().min(1),
  weekStart: IsoDateSchema,
})

export const WorkoutLogSchema = z.object({
  id: z.string().uuid(),
  date: IsoDateSchema,
  startTime: z.coerce.date(),
  endTime: z.coerce.date().optional(),
  title: z.string().min(1),
  exercises: z.array(LoggedExerciseSchema),
  estimatedCaloriesBurned: z.number().nonnegative().optional(),
  plan: PlanReferenceSchema.optional(),
  /** Set when a workout is edited in the history; the logger leaves them out. */
  type: z.enum(['strength', 'cardio', 'other']).optional(),
  durationMinutes: z.number().nonnegative().optional(),
  updatedAt: z.string().optional(),
})
