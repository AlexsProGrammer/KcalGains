import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { Field, TextInput } from '@/components/ui/field'
import { showToast } from '@/components/ui/toastStore'
import { ExerciseSetTable } from '@/components/workout/ExerciseSetTable'
import { weekdayLabel } from '@/components/train/planLabels'
import { saveWorkoutLog } from '@/db/workoutRepository'
import { useT } from '@/i18n'
import { WorkoutLogSchema } from '@/schemas/workout.schema'
import type { PlannedDay } from '@/services/plannedDay'
import { exercisesForDay } from '@/services/plannedWorkout'
import type { ExerciseSet, TrainingPlan } from '@/types'
import { addDays, parseDateKey, toDateKey } from '@/utils/dates'
import { TRAINING_PLAN_DAY_KEYS } from '@/schemas/trainingPlan.schema'

type Props = { plan: TrainingPlan; planned: PlannedDay; onClose: () => void }

/** Review the planned sets and save them as a finished workout. */
export function LogAsDoneDialog({ plan, planned, onClose }: Props) {
  const { t } = useT()
  const label = weekdayLabel(t, planned.day.dayKey)
  const [exercises, setExercises] = useState(() => exercisesForDay(planned.day, true))
  const [date, setDate] = useState(() => {
    const dayDate = addDays(planned.weekStart, TRAINING_PLAN_DAY_KEYS.indexOf(planned.day.dayKey))
    return dayDate < toDateKey() ? dayDate : toDateKey()
  })
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState(false)

  function updateSets(exerciseId: string, change: (sets: ExerciseSet[]) => ExerciseSet[]) {
    setDirty(true)
    setExercises((current) => current.map((exercise) => exercise.exerciseId === exerciseId
      ? { ...exercise, sets: change(exercise.sets).map((set, index) => ({ ...set, setNumber: index + 1 })) }
      : exercise))
  }

  async function save() {
    const startTime = date === toDateKey() ? new Date() : parseDateKey(date)
    const workout = WorkoutLogSchema.safeParse({
      id: crypto.randomUUID(),
      date,
      startTime,
      endTime: startTime,
      title: `${label} · ${plan.title}`,
      exercises,
      plan: { planId: plan.id, dayId: planned.day.id, weekStart: planned.weekStart },
    })
    if (!workout.success) {
      setError(true)
      return
    }
    await saveWorkoutLog(workout.data)
    showToast(t.train.savedAsWorkout.replace('{label}', label))
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dirty={dirty}
      size="lg"
      eyebrow={t.train.logAsDone}
      title={`${label} · ${plan.title}`}
      footer={
        <>
          <DialogClose asChild><Button type="button" variant="secondary">{t.common.cancel}</Button></DialogClose>
          <Button type="button" onClick={() => void save()}>{t.common.save}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t.common.date}>
          <TextInput type="date" value={date} max={toDateKey()} onChange={(event) => { setDirty(true); setDate(event.target.value) }} />
        </Field>
        {exercises.map((exercise) => (
          <section key={exercise.exerciseId} className="rounded-md border border-line p-3">
            <h3 className="font-medium text-ink-hi">{exercise.exerciseName}</h3>
            <ExerciseSetTable
              exerciseId={exercise.exerciseId}
              sets={exercise.sets}
              onAdd={() => updateSets(exercise.exerciseId, (sets) => [...sets, { setId: crypto.randomUUID(), setNumber: 1, type: 'normal', weightKg: 0, reps: 0, isCompleted: true }])}
              onUpdate={(setId, updates) => updateSets(exercise.exerciseId, (sets) => sets.map((set) => (set.setId === setId ? { ...set, ...updates } : set)))}
              onToggle={(setId) => updateSets(exercise.exerciseId, (sets) => sets.map((set) => (set.setId === setId ? { ...set, isCompleted: !set.isCompleted } : set)))}
              onRemove={(setId) => updateSets(exercise.exerciseId, (sets) => sets.filter((set) => set.setId !== setId))}
            />
          </section>
        ))}
        {error ? <p role="alert" className="text-danger">{t.train.errValues}</p> : null}
      </div>
    </Dialog>
  )
}
