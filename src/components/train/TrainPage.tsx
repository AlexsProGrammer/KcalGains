import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Clock3, Dumbbell, Flame, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { PlanSection } from '@/components/train/PlanSection'
import { WorkoutEditorDialog } from '@/components/workout/WorkoutEditorDialog'
import { useToday } from '@/hooks/useToday'
import { db } from '@/db'
import { useT } from '@/i18n'
import { countedExercises, totalsOf, weekSummary, type StoredWorkout } from '@/services/volumeCalculatorService'
import { parseDateKey } from '@/utils/dates'
import { deleteWithUndo } from '@/services/deleteWithUndo'

export function TrainPage() {
  const { t, locale, formatNumber } = useT()
  const today = useToday()
  const [editing, setEditing] = useState<StoredWorkout | null>(null)
  const workouts = useLiveQuery(async () => (await db.workouts.toArray()) as unknown as StoredWorkout[], [], [])

  const recentWorkouts = useMemo(() => [...workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3), [workouts])
  const week = useMemo(() => weekSummary(workouts, today), [workouts, today])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-text">{t.nav.train}</p>
          <h2 className="mt-1 text-2xl font-semibold text-ink-hi">{t.train.pageTitle}</h2>
        </div>
      </div>

      <PlanSection />

      <Card>
        <CardHeader icon={<TrendingUp />} title={t.train.recentWorkouts} />
        <CardContent className="space-y-3">
          {recentWorkouts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface-0 p-5 text-sm text-ink-mid">
              {t.train.noWorkouts}
            </div>
          ) : (
            recentWorkouts.map((workout) => {
              const totals = totalsOf(countedExercises(workout))
              const title = workout.title || t.train.workoutTitle

              return (
                <div key={workout.id} className="rounded-xl border border-line bg-surface-0 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-ink-hi">{title}</p>
                      <p className="text-[11px] text-ink-mid">{parseDateKey(workout.date).toLocaleDateString(locale, { month: 'short', day: 'numeric' })}</p>
                    </div>
                    <span className="num rounded-full bg-accent/10 px-2 py-1 text-xs text-accent-text">{totals.sets} {t.train.sets}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[11px] text-ink-mid">
                    <div className="flex flex-wrap gap-3">
                      <span>{t.train[workout.type ?? 'strength']}</span>
                      <span className="num">{formatNumber(totals.volume)} {t.common.kg}</span>
                      {workout.durationMinutes ? <span className="num">{workout.durationMinutes} {t.common.minutes}</span> : null}
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(workout)}>{t.train.edit}</Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => void deleteWithUndo(db.workouts, workout as never, title)}>{t.train.delete}</Button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-ink-hi">{t.train.thisWeek}</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          <StatCard icon={<Dumbbell />} label={t.train.sessions} value={week.sessions} />
          <StatCard icon={<Flame />} label={t.stats.volumeKg} value={formatNumber(week.volume)} />
          <StatCard icon={<Clock3 />} label={t.train.sets} value={week.sets} />
        </div>
      </section>

      {editing ? <WorkoutEditorDialog workout={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}
