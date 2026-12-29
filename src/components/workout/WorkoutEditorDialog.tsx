import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { Field, SelectInput, TextInput } from '@/components/ui/field'
import { showToast } from '@/components/ui/toastStore'
import { ExercisePickerModal } from '@/components/workout/ExercisePickerModal'
import { ExerciseSetTable } from '@/components/workout/ExerciseSetTable'
import { ExerciseStats } from '@/components/workout/ExerciseStats'
import { db } from '@/db'
import { useT } from '@/i18n'
import { SetSchema, WorkoutLogSchema, WorkoutSchema } from '@/schemas/workout.schema'
import type { StoredWorkout } from '@/services/volumeCalculatorService'
import type { ExerciseSet, LoggedExercise, Workout } from '@/types'
import { parseDateKey } from '@/utils/dates'

type Props = {
  /** `null` adds a workout. */
  workout: StoredWorkout | null
  onClose: () => void
}

const newSet = (isCompleted = true): ExerciseSet => ({ setId: crypto.randomUUID(), setNumber: 1, type: 'normal', weightKg: 0, reps: 0, isCompleted })

const numbered = (sets: ExerciseSet[]) => sets.map((set, index) => ({ ...set, setNumber: index + 1 }))

/** Edits a stored workout of either format, and keeps the format it has. */
export function WorkoutEditorDialog({ workout, onClose }: Props) {
  const { t } = useT()
  const selectedDay = useSelectedDay()
  const history = useLiveQuery(async () => (await db.workouts.toArray()) as unknown as StoredWorkout[], [], [])
  const [id] = useState(() => workout?.id ?? crypto.randomUUID())
  const [date, setDate] = useState(workout?.date ?? selectedDay.dateKey)
  const [title, setTitle] = useState(workout?.title ?? t.train.workoutTitle)
  const [type, setType] = useState<Workout['type']>(workout?.type ?? 'strength')
  const [duration, setDuration] = useState(workout?.durationMinutes ? String(workout.durationMinutes) : '')
  const [exercises, setExercises] = useState<LoggedExercise[]>(workout?.exercises ?? [])
  // The older format: sets that belong to no exercise.
  const [flatSets, setFlatSets] = useState<ExerciseSet[] | null>(() =>
    workout && !workout.exercises?.length && workout.sets?.length
      ? workout.sets.map((set, index) => ({ ...newSet(), setNumber: index + 1, reps: set.reps ?? 0, weightKg: set.weight ?? set.weightKg ?? 0, rpe: set.rpe }))
      : null,
  )
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState<'title' | 'duration' | 'values' | null>(null)
  const snapshot = () => JSON.stringify([date, title, type, duration, exercises, flatSets])
  const [initial] = useState(snapshot)

  const updateSets = (exerciseId: string, change: (sets: ExerciseSet[]) => ExerciseSet[]) =>
    setExercises((current) => current.map((exercise) => (exercise.exerciseId === exerciseId ? { ...exercise, sets: numbered(change(exercise.sets)) } : exercise)))

  const table = (key: string, sets: ExerciseSet[], change: (change: (sets: ExerciseSet[]) => ExerciseSet[]) => void, hideDone?: boolean) => (
    <ExerciseSetTable
      exerciseId={key}
      sets={sets}
      hideDone={hideDone}
      onAdd={() => change((current) => [...current, newSet()])}
      onUpdate={(setId, updates) => change((current) => current.map((set) => (set.setId === setId ? { ...set, ...updates } : set)))}
      onToggle={(setId) => change((current) => current.map((set) => (set.setId === setId ? { ...set, isCompleted: !set.isCompleted } : set)))}
      onRemove={(setId) => change((current) => current.filter((set) => set.setId !== setId))}
    />
  )

  async function save() {
    setError(null)
    if (!title.trim()) return setError('title')
    const minutes = duration.trim() === '' ? undefined : Number(duration.replace(',', '.'))
    if (minutes !== undefined && !(minutes >= 0)) return setError('duration')

    const common = { date, title: title.trim(), type }

    if (flatSets) {
      const sets = SetSchema.array().safeParse(flatSets.map((set) => ({ reps: set.reps, weight: set.weightKg, rpe: set.rpe })))
      const patch = WorkoutSchema.pick({ date: true, title: true, type: true, durationMinutes: true }).safeParse({ ...common, durationMinutes: minutes ?? 0 })
      if (!sets.success || !patch.success) return setError('values')
      await db.workouts.update(id, { ...patch.data, sets: sets.data })
    } else {
      const startTime = workout?.startTime ?? parseDateKey(date)
      const parsed = WorkoutLogSchema.safeParse({
        ...common, id, startTime, endTime: workout ? workout.endTime : startTime, durationMinutes: minutes, exercises, plan: workout?.plan,
      })
      if (!parsed.success) return setError('values')
      if (workout) {
        // `update`, not `put`: keeps fields this editor does not show. An empty flat set list goes away.
        await db.workouts.update(id, { ...common, durationMinutes: minutes, exercises: parsed.data.exercises, startTime: parsed.data.startTime, sets: undefined } as never)
      } else {
        await db.workouts.put(parsed.data as never)
      }
    }

    showToast(t.train.saved)
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      eyebrow={t.train.workoutTitle}
      title={workout ? t.history.editWorkout : t.history.addWorkout}
      dirty={snapshot() !== initial}
      footer={
        <>
          {error === 'values' ? <p role="alert" className="w-full text-xs text-danger">{t.train.errValues}</p> : null}
          <DialogClose asChild><Button type="button" variant="secondary">{t.common.cancel}</Button></DialogClose>
          <Button type="button" onClick={() => void save()}>{t.common.save}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.train.titleLabel} className="col-span-2">
            <TextInput value={title} aria-invalid={error === 'title'} onChange={(event) => setTitle(event.target.value)} />
            {error === 'title' ? <span role="alert" className="mt-1 block text-xs text-danger">{t.train.errTitle}</span> : null}
          </Field>
          <Field label={t.common.date} className="col-span-2 sm:col-span-1">
            <TextInput type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label={t.common.type}>
            <SelectInput value={type} onChange={(event) => setType(event.target.value as Workout['type'])}>
              <option value="strength">{t.train.strength}</option>
              <option value="cardio">{t.train.cardio}</option>
              <option value="other">{t.train.other}</option>
            </SelectInput>
          </Field>
          <Field label={t.history.durationMinutes}>
            <TextInput inputMode="decimal" value={duration} aria-invalid={error === 'duration'} onChange={(event) => setDuration(event.target.value)} />
            {error === 'duration' ? <span role="alert" className="mt-1 block text-xs text-danger">{t.log.numberError}</span> : null}
          </Field>
        </div>

        {flatSets ? (
          table('flat', flatSets, (change) => setFlatSets((current) => numbered(change(current ?? []))), true)
        ) : (
          <>
            {exercises.map((exercise) => (
              <section key={exercise.exerciseId} className="rounded-md border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-medium text-ink-hi">{exercise.exerciseName}</h3>
                  <Button type="button" variant="ghost" size="icon" aria-label={t.train.remove.replace('{name}', exercise.exerciseName)} onClick={() => setExercises((current) => current.filter((entry) => entry.exerciseId !== exercise.exerciseId))}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
                <ExerciseStats exercise={exercise} history={history} workoutId={id} date={date} />
                {table(exercise.exerciseId, exercise.sets, (change) => updateSets(exercise.exerciseId, change))}
              </section>
            ))}
            <Button type="button" size="sm" variant="secondary" onClick={() => setPicking(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t.train.exercise}
            </Button>
          </>
        )}
      </div>
      <ExercisePickerModal
        open={picking}
        onClose={() => setPicking(false)}
        onSelect={(definition) => setExercises((current) => current.some((exercise) => exercise.exerciseId === definition.id)
          ? current
          : [...current, { exerciseId: definition.id, exerciseName: definition.name, sets: [] }])}
      />
    </Dialog>
  )
}
