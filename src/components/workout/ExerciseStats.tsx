import { useT } from '@/i18n'
import { bestOneRepMax, countedExercises, groupSets, lastPerformance, previousBest, type StoredWorkout } from '@/services/volumeCalculatorService'
import type { LoggedExercise } from '@/types'

type Props = { exercise: LoggedExercise; history: StoredWorkout[]; workoutId: string; date: string }

/** "Last time", the estimated 1RM of the ticked sets, and whether it is a record. */
export function ExerciseStats({ exercise, history, workoutId, date }: Props) {
  const { t, formatNumber } = useT()
  const context = { workoutId, date, exerciseId: exercise.exerciseId }
  const last = lastPerformance(history, context)
  const estimate = bestOneRepMax(countedExercises({ id: workoutId, date, exercises: [exercise] })[0].sets)
  const best = previousBest(history, context)

  if (!last && estimate === undefined) return null

  return (
    <div className="num mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-mid">
      {last ? (
        <span>
          {t.stats.lastTime.replace('{sets}', groupSets(last).map((group) => t.stats.setGroup
            .replace('{count}', String(group.count))
            .replace('{reps}', String(group.reps))
            .replace('{weight}', formatNumber(group.weightKg))).join(', '))}
        </span>
      ) : null}
      {estimate !== undefined ? <span>{t.stats.oneRepMax.replace('{weight}', formatNumber(estimate, { maximumFractionDigits: 1 }))}</span> : null}
      {estimate !== undefined && best !== undefined && estimate > best ? (
        <span className="rounded-full bg-accent/10 px-2 py-0.5 text-accent-text">{t.stats.newRecord}</span>
      ) : null}
    </div>
  )
}
