import { z } from 'zod'
import { db } from '@/db'
import { DailyLogSchema } from '@/schemas/dailyLog.schema'
import { FoodSchema } from '@/schemas/food.schema'
import { MealItemSchema, MealSchema } from '@/schemas/meal.schema'
import { StoredPlannerPlanSchema } from '@/schemas/plannerPlan.schema'
import { ProfileSchema } from '@/schemas/profile.schema'
import { AppSettingsSchema } from '@/schemas/settings.schema'
import { TrainingDayContextSchema } from '@/schemas/trainingContext.schema'
import { TrainingPlanSchema } from '@/schemas/trainingPlan.schema'
import { WeightEntrySchema } from '@/schemas/weightLog.schema'
import { ExerciseDefinitionSchema, WorkoutLogSchema, WorkoutSchema } from '@/schemas/workout.schema'
import { PLANNER_STORAGE_KEY } from '@/services/plannerStorage'

/**
 * The only list of what a backup contains. Order, selection, summary and counts
 * are derived from it. A test fails when a database table is missing here.
 */
export const BACKUP_TABLES = [
  { name: 'foods', table: () => db.foods, schema: FoodSchema },
  { name: 'meals', table: () => db.meals, schema: MealSchema },
  { name: 'workouts', table: () => db.workouts, schema: z.union([WorkoutSchema, WorkoutLogSchema]) },
  { name: 'dailyLogs', table: () => db.dailyLogs, schema: DailyLogSchema },
  { name: 'profile', table: () => db.profile, schema: ProfileSchema },
  { name: 'weightLogs', table: () => db.weightLogs, schema: WeightEntrySchema },
  { name: 'settings', table: () => db.settings, schema: AppSettingsSchema },
  { name: 'exerciseDefinitions', table: () => db.exerciseDefinitions, schema: ExerciseDefinitionSchema },
  { name: 'trainingContext', table: () => db.trainingContext, schema: TrainingDayContextSchema },
  { name: 'trainingPlans', table: () => db.trainingPlans, schema: TrainingPlanSchema },
] as const

/** Database tables deliberately left out of backups, each with a reason. */
export const EXCLUDED_TABLES: string[] = []

export type BackupTableName = (typeof BACKUP_TABLES)[number]['name']

/** localStorage data that belongs in a backup. */
export const LOCAL_BACKUP_KEYS = {
  favoriteMeals: 'kcalgains.favoriteMeals',
  plannerPlan: PLANNER_STORAGE_KEY,
  activeWorkout: 'kcalgains-active-workout',
} as const

export const LOCAL_BACKUP_ENTRIES = [
  {
    key: LOCAL_BACKUP_KEYS.favoriteMeals,
    isList: true,
    schema: z.object({ id: z.string(), label: z.string(), items: z.array(MealItemSchema) }).passthrough(),
  },
  {
    key: LOCAL_BACKUP_KEYS.plannerPlan,
    isList: false,
    schema: StoredPlannerPlanSchema,
  },
  { key: LOCAL_BACKUP_KEYS.activeWorkout, isList: false, schema: WorkoutLogSchema },
] as const
