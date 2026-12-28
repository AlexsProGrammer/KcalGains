import { presetText } from '@/i18n/labels'
import { DecimalInput } from '@/components/ui/decimal-input'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, SelectInput, TextInput } from '@/components/ui/field'
import { weekdayLabel } from '@/components/train/planLabels'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import { findPreset } from '@/services/sportsPeriodizationService'
import type { ExerciseDefinition, PlannedExercise, PlannedSet, TrainingPlan, TrainingPlanDay } from '@/types'
import { getWeekStart } from '@/utils/dates'

/** Messages by field path, such as `days.0.exercises.0.sets.1.reps`. */
export type PlanErrors = Record<string, string>

type Props = {
  plan: TrainingPlan
  isEditing: boolean
  errors: PlanErrors
  exercises: ExerciseDefinition[]
  onChange: (plan: TrainingPlan) => void
}

function FieldError({ message }: { message?: string }) {
  return message ? <p role="alert" className="mt-1 text-xs text-danger">{message}</p> : null
}

const newSet = (): PlannedSet => ({ id: crypto.randomUUID(), reps: 0, weightKg: 0, rpe: 8, note: '' })

export function PlanEditor({ plan, isEditing, errors, exercises, onChange }: Props) {
  const { t, format } = useT()
  const { settings } = useSettings()
  const modes = settings.trainingModes.filter((mode) => mode.sportType.toLowerCase() !== 'rest')

  const updateDay = (dayId: string, change: (day: TrainingPlanDay) => TrainingPlanDay) =>
    onChange({ ...plan, days: plan.days.map((day) => (day.id === dayId ? change(day) : day)) })

  const updateExercise = (dayId: string, exerciseId: string, change: (exercise: PlannedExercise) => PlannedExercise) =>
    updateDay(dayId, (day) => ({ ...day, exercises: day.exercises.map((entry) => (entry.id === exerciseId ? change(entry) : entry)) }))

  const updateSet = (dayId: string, exerciseId: string, setId: string, updates: Partial<PlannedSet>) =>
    updateExercise(dayId, exerciseId, (exercise) => ({ ...exercise, sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...updates } : set)) }))

  return (
    <div className="space-y-4">
      {isEditing ? (
        <Field label={t.train.trainingProfileName}>
          <TextInput value={plan.title} aria-invalid={Boolean(errors.title)} onChange={(event) => onChange({ ...plan, title: event.target.value })} />
          <FieldError message={errors.title} />
        </Field>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={t.train.repeatWeeks}>
          <SelectInput value={String(plan.repeatWeeks)} onChange={(event) => onChange({ ...plan, repeatWeeks: Number(event.target.value) })} disabled={!isEditing}>
            <option value="1">{t.train.weeks1}</option>
            <option value="2">{t.train.weeks2}</option>
            <option value="3">{t.train.weeks3}</option>
            <option value="4">{t.train.weeks4}</option>
            {[1, 2, 3, 4, 999].includes(plan.repeatWeeks) ? null : <option value={plan.repeatWeeks}>{plan.repeatWeeks}</option>}
            <option value="999">{t.train.infinite}</option>
          </SelectInput>
        </Field>
        <Field label={t.train.weekStart}>
          <TextInput type="date" value={plan.weekStart ?? ''} readOnly={!isEditing} onChange={(event) => event.target.value && onChange({ ...plan, weekStart: getWeekStart(event.target.value) })} />
        </Field>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {plan.days.map((day, dayIndex) => (
          <div key={day.id} className="min-w-0 space-y-2 rounded-xl border border-line bg-surface-0 p-3">
            <div className="font-medium text-ink-hi">{weekdayLabel(t, day.dayKey)}</div>
            <SelectInput value={findPreset(modes, day.trainingMode)?.id ?? day.trainingMode} disabled={!isEditing} aria-label={`${weekdayLabel(t, day.dayKey)}: ${t.common.type}`} onChange={(event) => updateDay(day.id, (current) => ({ ...current, trainingMode: event.target.value }))}>
              <option value="rest">{t.train.rest}</option>
              {modes.map((mode) => <option key={mode.id} value={mode.id}>{presetText(t, mode)}</option>)}
              {day.trainingMode === 'rest' || findPreset(modes, day.trainingMode) ? null : <option value={day.trainingMode}>{day.trainingMode}</option>}
            </SelectInput>
            {isEditing ? (
              <TextInput value={day.notes ?? ''} placeholder={t.train.sessionNotes} onChange={(event) => updateDay(day.id, (current) => ({ ...current, notes: event.target.value }))} />
            ) : (
              <p className="text-xs text-ink-mid">{day.notes || t.train.noSessionNotes}</p>
            )}

            {day.exercises.map((exercise, exerciseIndex) => (
              <div key={exercise.id} className="space-y-2 rounded-lg border border-line bg-surface-1 p-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink-hi">{exercise.name}</span>
                  {isEditing ? (
                    <button type="button" className="text-ink-low hover:text-rose-300" aria-label={t.train.remove.replace('{name}', exercise.name)} onClick={() => updateDay(day.id, (current) => ({ ...current, exercises: current.exercises.filter((entry) => entry.id !== exercise.id) }))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>

                {isEditing ? (
                  <TextInput value={exercise.notes ?? ''} placeholder={t.train.exerciseNotes} className="px-2 text-xs" onChange={(event) => updateExercise(day.id, exercise.id, (current) => ({ ...current, notes: event.target.value }))} />
                ) : exercise.notes ? <p className="text-xs text-ink-mid">{exercise.notes}</p> : null}

                {exercise.sets.length === 0 ? <p className="text-xs text-ink-mid">{t.train.noSets}</p> : (
                  <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_1.5rem] items-center gap-2 text-[10px] uppercase text-ink-low">
                    <span>{t.train.repsHeader}</span><span>{t.train.kgHeader}</span><span>{t.train.rpeHeader}</span><span />
                  </div>
                )}

                {exercise.sets.map((set, setIndex) => {
                  const path = `days.${dayIndex}.exercises.${exerciseIndex}.sets.${setIndex}`
                  const number = setIndex + 1
                  return (
                    <div key={set.id}>
                      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_1.5rem] items-center gap-2 text-xs text-ink-mid">
                        {isEditing ? (
                          <>
                            <TextInput type="number" inputMode="numeric" min="0" value={set.reps} aria-label={`${exercise.name} ${number}: ${t.train.repsHeader}`} aria-invalid={Boolean(errors[`${path}.reps`])} className="px-2 text-xs" onChange={(event) => updateSet(day.id, exercise.id, set.id, { reps: Number(event.target.value || 0) })} />
                            <DecimalInput value={set.weightKg} aria-label={`${exercise.name} ${number}: ${t.train.kgHeader}`} aria-invalid={Boolean(errors[`${path}.weightKg`])} className="px-2 text-xs" onValue={(weightKg) => updateSet(day.id, exercise.id, set.id, { weightKg: weightKg || 0 })} />
                            <DecimalInput value={set.rpe} aria-label={`${exercise.name} ${number}: ${t.train.rpeHeader}`} aria-invalid={Boolean(errors[`${path}.rpe`])} className="px-2 text-xs" onValue={(rpe) => updateSet(day.id, exercise.id, set.id, { rpe: Number.isNaN(rpe) ? undefined : rpe })} />
                            <button type="button" className="text-ink-low hover:text-rose-300" aria-label={t.train.removeSet} onClick={() => updateExercise(day.id, exercise.id, (current) => ({ ...current, sets: current.sets.filter((entry) => entry.id !== set.id) }))}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        ) : (
                          <><span>{set.reps}</span><span>{format.liftWeight(set.weightKg)}</span><span>{set.rpe === undefined ? '–' : format.macro(set.rpe)}</span><span /></>
                        )}
                      </div>
                      <FieldError message={errors[`${path}.reps`]} />
                      <FieldError message={errors[`${path}.weightKg`]} />
                      <FieldError message={errors[`${path}.rpe`]} />
                    </div>
                  )
                })}

                {isEditing ? (
                  <Button type="button" variant="secondary" size="sm" onClick={() => updateExercise(day.id, exercise.id, (current) => ({ ...current, sets: [...current.sets, newSet()] }))}>{t.train.addSet}</Button>
                ) : null}
              </div>
            ))}

            {isEditing ? (
              <SelectInput
                value=""
                aria-label={`${weekdayLabel(t, day.dayKey)}: ${t.train.addExercisePlaceholder}`}
                onChange={(event) => {
                  const exercise = exercises.find((item) => item.id === event.target.value)
                  if (!exercise) return
                  updateDay(day.id, (current) => ({ ...current, exercises: [...current.exercises, { id: crypto.randomUUID(), exerciseId: exercise.id, name: exercise.name, notes: '', sets: [newSet()] }] }))
                }}
              >
                <option value="">{t.train.addExercisePlaceholder}</option>
                {exercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
              </SelectInput>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}
