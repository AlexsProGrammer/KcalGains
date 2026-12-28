import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { HistoryList, type HistoryRange } from '@/components/history/HistoryList'
import { WorkoutEditorDialog } from '@/components/workout/WorkoutEditorDialog'
import { db } from '@/db'
import { useT } from '@/i18n'
import { deleteWithUndo } from '@/services/deleteWithUndo'
import { countedExercises, recordWorkoutIds, totalsOf, type StoredWorkout } from '@/services/volumeCalculatorService'
import { parseDateKey } from '@/utils/dates'

export function WorkoutHistoryList({ days }: { days: HistoryRange }) {
  const { t, locale, formatNumber } = useT()
  const workouts = useLiveQuery(async () => (await db.workouts.toArray()) as unknown as StoredWorkout[], [], [])
  // Over all workouts, so that the range does not change what counts as a record.
  const records = useMemo(() => recordWorkoutIds(workouts), [workouts])
  const [editing, setEditing] = useState<StoredWorkout | null | undefined>(undefined)

  return (
    <>
      <HistoryList
        title={t.history.workouts}
        entries={workouts}
        days={days}
        dateOf={(workout) => workout.date}
        describe={(workout) => {
          const totals = totalsOf(countedExercises(workout))
          return {
            name: workout.title || t.train.workoutTitle,
            detail: [
              parseDateKey(workout.date).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }),
              totals.sets === 1 ? t.stats.oneSet : t.stats.manySets.replace('{count}', String(totals.sets)),
              `${formatNumber(totals.volume)} ${t.common.kg}`,
              workout.durationMinutes ? `${workout.durationMinutes} ${t.common.minutes}` : '',
            ].filter(Boolean).join(' · '),
            badge: records.has(workout.id) ? <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs text-accent-text">{t.stats.newRecord}</span> : null,
          }
        }}
        onOpen={setEditing}
        onDelete={(workout) => void deleteWithUndo(db.workouts, workout as never, workout.title || t.train.workoutTitle)}
        onAdd={() => setEditing(null)}
        addLabel={t.history.addWorkout}
        emptyText={t.history.noWorkouts}
      />
      {editing !== undefined ? <WorkoutEditorDialog workout={editing} onClose={() => setEditing(undefined)} /> : null}
    </>
  )
}
