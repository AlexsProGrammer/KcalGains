import { db } from '@/db'
import { getSettings, updateSettings } from '@/db/settingsRepository'
import { TRAINING_PLAN_DAY_KEYS, TrainingPlanSchema } from '@/schemas/trainingPlan.schema'
import { SETTINGS_SINGLETON_ID } from '@/schemas/settings.schema'
import { contextForMode, getPlannedDay } from '@/services/plannedDay'
import type { TrainingPlan } from '@/types'
import { addDays, getWeekStart, toDateKey } from '@/utils/dates'

type DayKey = (typeof TRAINING_PLAN_DAY_KEYS)[number]
type Loose = Record<string, unknown>

const DAY_LABELS: Record<DayKey, string> = {
  monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday',
  friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday',
}

const isObject = (value: unknown): value is Loose => value !== null && typeof value === 'object' && !Array.isArray(value)
const objects = (value: unknown): Loose[] => (Array.isArray(value) ? value.filter(isObject) : [])
const text = (value: unknown, fallback: string) => (typeof value === 'string' && value.trim() ? value : fallback)

/** Keeps a readable id, and replaces a missing or repeated one. */
function uniqueId(value: unknown, fallback: string, seen: Set<string>): string {
  const base = text(value, fallback)
  const id = seen.has(base) ? `${base}-${crypto.randomUUID()}` : base
  seen.add(id)
  return id
}

/** Brings the shapes of older versions up to date. Does not change any value the user entered. */
function normalize(raw: Loose): Loose {
  const legacy = objects(raw.entries)
  const rawDays: Loose[] = Array.isArray(raw.days)
    ? (raw.days as Loose[])
    : TRAINING_PLAN_DAY_KEYS.map((dayKey, index) => {
        const entry = legacy[index] ?? {}
        return { ...entry, id: entry.id ?? `legacy-day-${index}`, dayKey, trainingMode: entry.trainingMode ?? entry.sportType }
      })

  const seenDayIds = new Set<string>()
  const days = rawDays.map((day, index) => {
    if (!isObject(day)) return day
    const dayKey = (day.dayKey ?? TRAINING_PLAN_DAY_KEYS[index % 7]) as DayKey
    const id = uniqueId(day.id, `${String(raw.id)}-${dayKey}-${index}`, seenDayIds)
    const seenExerciseIds = new Set<string>()
    const exercises = objects(day.exercises).map((exercise, exerciseIndex) => {
      const exerciseId = uniqueId(exercise.id, `${id}-exercise-${exerciseIndex}`, seenExerciseIds)
      const seenSetIds = new Set<string>()
      const sets = objects(exercise.sets).map((set, setIndex) => ({ ...set, id: uniqueId(set.id, `${exerciseId}-set-${setIndex}`, seenSetIds) }))
      return { ...exercise, id: exerciseId, sets }
    })
    return { ...day, id, dayKey, label: day.label ?? DAY_LABELS[dayKey], trainingMode: day.trainingMode ?? 'rest', notes: day.notes ?? '', exercises }
  })

  return {
    ...raw,
    title: raw.title ?? 'Training plan',
    repeatWeeks: Number(raw.repeatWeeks ?? 1),
    weekStart: raw.weekStart ?? getWeekStart(toDateKey()),
    completedDayIds: Array.isArray(raw.completedDayIds) ? raw.completedDayIds : [],
    days,
  }
}

export type BrokenPlan = { id: string; title: string; record: Loose & { id: string } }
export type ReadPlans = { plans: TrainingPlan[]; broken: BrokenPlan[] }

/** Reads stored plans one by one, so that one bad record cannot take the others down. */
export function readPlans(records: unknown[]): ReadPlans {
  const result: ReadPlans = { plans: [], broken: [] }

  for (const record of records) {
    if (!isObject(record)) continue
    const parsed = TrainingPlanSchema.safeParse(normalize(record))
    if (parsed.success) result.plans.push(parsed.data)
    else result.broken.push({ id: String(record.id), title: text(record.title, ''), record: record as BrokenPlan['record'] })
  }

  return result
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const number = Number(value)
  return value !== null && value !== '' && Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

/** Limits values to the allowed range and fills empty texts. */
export function repairPlan(record: Loose, names = { title: 'Training plan', exercise: 'Exercise' }): TrainingPlan {
  const plan = normalize(record)
  const days = objects(plan.days)

  return TrainingPlanSchema.parse({
    ...plan,
    id: text(record.id, crypto.randomUUID()),
    title: text(record.title, names.title),
    repeatWeeks: Math.round(clamp(record.repeatWeeks, 1, 999, 1)),
    weekStart: /^\d{4}-\d{2}-\d{2}$/.test(String(plan.weekStart)) ? plan.weekStart : getWeekStart(toDateKey()),
    completedDayIds: (plan.completedDayIds as unknown[]).filter((id) => typeof id === 'string'),
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : undefined,
    days: TRAINING_PLAN_DAY_KEYS.map((dayKey) => {
      const day = days.find((entry) => entry.dayKey === dayKey) ?? {}
      return {
        id: text(day.id, `${dayKey}-${crypto.randomUUID()}`),
        dayKey,
        label: text(day.label, DAY_LABELS[dayKey]),
        trainingMode: text(day.trainingMode, 'rest'),
        notes: typeof day.notes === 'string' ? day.notes : '',
        exercises: objects(day.exercises).map((exercise) => ({
          id: exercise.id,
          exerciseId: text(exercise.exerciseId, String(exercise.id)),
          name: text(exercise.name, names.exercise),
          notes: typeof exercise.notes === 'string' ? exercise.notes : undefined,
          sets: objects(exercise.sets).map((set) => ({
            id: set.id,
            reps: Math.round(clamp(set.reps, 0, 1000, 0)),
            weightKg: clamp(set.weightKg, 0, 1000, 0),
            rpe: set.rpe == null ? undefined : clamp(set.rpe, 1, 10, 8),
            note: typeof set.note === 'string' ? set.note : undefined,
          })),
        })),
      }
    }),
  })
}

function createPlan(title: string, repeatWeeks: number, modes: Partial<Record<DayKey, string>>): TrainingPlan {
  return TrainingPlanSchema.parse({
    id: crypto.randomUUID(),
    title,
    repeatWeeks,
    weekStart: getWeekStart(toDateKey()),
    days: TRAINING_PLAN_DAY_KEYS.map((dayKey) => ({
      id: `${dayKey}-${crypto.randomUUID()}`,
      dayKey,
      label: DAY_LABELS[dayKey],
      trainingMode: modes[dayKey] ?? 'rest',
      notes: '',
    })),
  })
}

export type PlanTemplate = 'empty' | '3x' | '5x'

export function planFromTemplate(template: PlanTemplate, title: string): TrainingPlan {
  if (template === '3x') return createPlan(title, 4, { monday: 'strength', wednesday: 'strength', friday: 'strength' })
  if (template === '5x') return createPlan(title, 4, { monday: 'strength', tuesday: 'hypertrophy', thursday: 'strength', friday: 'hypertrophy', saturday: 'cardio' })
  return createPlan(title, 1, {})
}

/** The followed plan. With a single plan and no answer yet, that one. */
export function getActivePlan(activePlanId: string | null | undefined, { plans, broken }: ReadPlans): TrainingPlan | null {
  if (activePlanId === undefined) return plans.length === 1 && broken.length === 0 ? plans[0] : null
  return plans.find((plan) => plan.id === activePlanId) ?? null
}

/** For use inside live queries: reads only. */
export async function loadActivePlan(): Promise<TrainingPlan | null> {
  const [records, settings] = await Promise.all([db.trainingPlans.toArray(), db.settings.get(SETTINGS_SINGLETON_ID)])
  return getActivePlan(settings?.activePlanId, readPlans(records))
}

/**
 * Stores the past days of a plan before it changes or is replaced, so that past
 * targets stay as they were.
 */
async function keepPastDays(plan: TrainingPlan): Promise<void> {
  const today = toDateKey()
  const start = getWeekStart(plan.weekStart ?? today)
  const yearAgo = addDays(today, -366)

  for (let date = start > yearAgo ? start : yearAgo; date < today; date = addDays(date, 1)) {
    const planned = getPlannedDay(plan, date)
    if (!planned || (await db.trainingContext.where('date').equals(date).count()) > 0) continue
    await db.trainingContext.put(contextForMode(date, planned.day.trainingMode))
  }
}

const schedule = (plan: TrainingPlan) =>
  JSON.stringify([plan.weekStart, plan.repeatWeeks, plan.days.map((day) => [day.dayKey, day.trainingMode])])

const planTables = () => [db.trainingPlans, db.trainingContext, db.settings]

/** The only way a plan is written. Throws a ZodError for invalid values. */
export async function writePlan(plan: TrainingPlan): Promise<TrainingPlan> {
  const parsed = TrainingPlanSchema.parse(plan)

  await db.transaction('rw', planTables(), async () => {
    const active = await loadActivePlan()
    if (active?.id === parsed.id && schedule(active) !== schedule(parsed)) await keepPastDays(active)
    await db.trainingPlans.put(parsed)
  })

  return parsed
}

/** Adds a plan without changing which one is followed. */
export async function addPlan(plan: TrainingPlan): Promise<TrainingPlan> {
  const active = await loadActivePlan()
  // With a second plan, "the only one" no longer answers which is followed.
  if (active && (await getSettings()).activePlanId === undefined) await updateSettings({ activePlanId: active.id })
  return writePlan(plan)
}

/** `null` follows no plan. A plan that has ended starts again this week. */
export async function followPlan(planId: string | null): Promise<void> {
  await db.transaction('rw', planTables(), async () => {
    const active = await loadActivePlan()
    const next = readPlans(await db.trainingPlans.toArray()).plans.find((plan) => plan.id === planId)
    const today = toDateKey()
    const restarts = Boolean(next && getPlannedDay(next, today) === null && getWeekStart(next.weekStart ?? today) <= today)
    // Following the same plan on changes no past day. That includes a new, single plan.
    if (active && (active.id !== planId || restarts)) await keepPastDays(active)

    if (next && restarts) {
      await db.trainingPlans.put(TrainingPlanSchema.parse({ ...next, weekStart: getWeekStart(today) }))
    }

    await updateSettings({ activePlanId: planId })
  })
}

/** "Done without logging" for one day in one week. */
export async function toggleTick(planId: string, tick: string): Promise<void> {
  const plan = readPlans(await db.trainingPlans.where('id').equals(planId).toArray()).plans[0]
  if (!plan) return
  const completedDayIds = plan.completedDayIds.includes(tick)
    ? plan.completedDayIds.filter((entry) => entry !== tick)
    : [...plan.completedDayIds, tick]
  await writePlan({ ...plan, completedDayIds })
}
