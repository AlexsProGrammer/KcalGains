import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarRange, Check, Play } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { DailyModeSelector } from '@/components/train/DailyModeSelector'
import { LogAsDoneDialog } from '@/components/train/LogAsDoneDialog'
import { modeLabel, weekdayLabel } from '@/components/train/planLabels'
import { useStartDay } from '@/components/train/useStartDay'
import { WorkoutLoggerCard } from '@/components/workout/WorkoutLoggerCard'
import { db } from '@/db'
import { useSettings } from '@/hooks/useSettings'
import { useToday } from '@/hooks/useToday'
import { useTrainingPlans } from '@/hooks/useTrainingPlans'
import { useT } from '@/i18n'
import { TRAINING_PLAN_DAY_KEYS } from '@/schemas/trainingPlan.schema'
import { getPlannedDay, isDayDone, isDayLogged, isPlanFinished, manualTick, type PlannedDay } from '@/services/plannedDay'
import { followPlan, toggleTick } from '@/services/trainingPlanService'
import type { WorkoutLog } from '@/types'
import { addDays, getWeekStart, parseDateKey } from '@/utils/dates'

const linkStyles = 'text-sm font-medium text-accent-text underline-offset-4 hover:underline'

/** Today's session, the running workout and this week, in that order. */
export function PlanSection() {
  const { t } = useT()
  const { settings } = useSettings()
  const today = useToday()
  const { plans, broken, activePlan, needsChoice, isLoading } = useTrainingPlans()
  const storedWorkouts = useLiveQuery(() => db.workouts.toArray(), []) as unknown as WorkoutLog[] | undefined
  const workouts = storedWorkouts ?? []
  const location = useLocation()
  const navigate = useNavigate()
  const handledStart = useRef<string | null>(null)
  const [openDate, setOpenDate] = useState<string | null>(null)
  const [logging, setLogging] = useState<PlannedDay | null>(null)
  const { start, dialog: startDialog } = useStartDay(() => setOpenDate(null))

  const weekStart = getWeekStart(today)
  const todayPlanned = activePlan ? getPlannedDay(activePlan, today) : null
  const openDay = activePlan && openDate ? getPlannedDay(activePlan, openDate) : null
  const done = (planned: PlannedDay) => Boolean(activePlan && isDayDone(workouts, activePlan, planned.day.id, planned.weekStart))

  // The quick action "Start workout" arrives here and starts today's session.
  useEffect(() => {
    if (!(location.state as { startToday?: boolean } | null)?.startToday) return
    if (isLoading || storedWorkouts === undefined || handledStart.current === location.key) return
    handledStart.current = location.key
    navigate(location.pathname, { replace: true, state: null })

    const trains = todayPlanned && (todayPlanned.day.trainingMode !== 'rest' || todayPlanned.day.exercises.length > 0)
    if (activePlan && todayPlanned && trains && !done(todayPlanned)) start(activePlan, todayPlanned)
    else window.setTimeout(() => document.getElementById('running-workout')?.scrollIntoView?.({ block: 'start' }))
  }, [location, isLoading, storedWorkouts])

  function session() {
    if (isLoading) return null

    if (needsChoice) {
      return (
        <div className="space-y-2">
          <p className="font-medium text-ink-hi">{t.train.whichPlan}</p>
          <div className="flex flex-wrap gap-2">
            {plans.map((plan) => (
              <Button key={plan.id} type="button" variant="secondary" onClick={() => void followPlan(plan.id)}>{plan.title}</Button>
            ))}
            <Button type="button" variant="ghost" onClick={() => void followPlan(null)}>{t.train.noneOfThese}</Button>
          </div>
        </div>
      )
    }

    if (!activePlan) {
      return <p className="text-sm text-ink-mid">{t.train.noPlanFollowed} <Link to="/train/plans" className={linkStyles}>{t.train.choosePlan}</Link></p>
    }

    if (!todayPlanned) {
      if (!isPlanFinished(activePlan, today)) {
        const date = parseDateKey(getWeekStart(activePlan.weekStart ?? today)).toLocaleDateString(settings.locale)
        return <p className="text-sm text-ink-mid">{t.train.startsOn.replace('{title}', activePlan.title).replace('{date}', date)}</p>
      }
      return (
        <div className="space-y-2">
          <p className="text-sm text-ink-mid">{t.train.planFinished.replace('{title}', activePlan.title)}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => void followPlan(activePlan.id)}>{t.train.repeatPlan}</Button>
            <Link to="/train/plans" className={linkStyles}>{t.train.chooseNewPlan}</Link>
          </div>
        </div>
      )
    }

    const { day } = todayPlanned
    const trains = day.trainingMode !== 'rest' || day.exercises.length > 0

    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs text-ink-low">{activePlan.title}</p>
          <p className="text-lg font-semibold text-ink-hi">{modeLabel(t, settings.trainingModes, day.trainingMode)}</p>
          <p className="text-xs text-ink-mid">
            {[day.notes, day.exercises.length > 0 ? t.train.exercisesCount.replace('{count}', String(day.exercises.length)) : ''].filter(Boolean).join(' · ')}
          </p>
        </div>
        {done(todayPlanned) ? (
          <span className="flex items-center gap-1 text-sm font-medium text-success"><Check className="h-4 w-4" />{t.train.done}</span>
        ) : trains ? (
          <Button type="button" onClick={() => start(activePlan, todayPlanned)}><Play className="mr-2 h-4 w-4" />{t.train.start}</Button>
        ) : null}
      </div>
    )
  }

  return (
    <>
      {broken.length > 0 ? (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-ink-hi">
          {t.train.needsRepair} <Link to="/train/plans" className={linkStyles}>{t.train.managePlans}</Link>
        </p>
      ) : null}

      <DailyModeSelector>{session()}</DailyModeSelector>

      <div id="running-workout" className="scroll-mt-20">
        <WorkoutLoggerCard />
      </div>

      <Card>
        <CardHeader icon={<CalendarRange />} title={t.train.thisWeek} />
        <CardContent className="space-y-3">
          {activePlan ? (
            <div className="grid grid-cols-7 gap-1">
              {TRAINING_PLAN_DAY_KEYS.map((key, index) => {
                const date = addDays(weekStart, index)
                const planned = getPlannedDay(activePlan, date)
                const label = planned ? modeLabel(t, settings.trainingModes, planned.day.trainingMode) : '–'
                const isDone = planned ? done(planned) : false
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!planned}
                    onClick={() => setOpenDate(date)}
                    aria-label={`${weekdayLabel(t, key)}: ${label}${isDone ? `, ${t.train.done}` : ''}`}
                    aria-current={date === today ? 'date' : undefined}
                    className={clsx('flex min-h-16 min-w-0 flex-col items-center gap-1 rounded-lg border px-0.5 py-2', date === today ? 'border-accent bg-accent/10' : 'border-line bg-surface-0')}
                  >
                    <span className="text-[10px] uppercase text-ink-low">{weekdayLabel(t, key).slice(0, 2)}</span>
                    <span className="w-full truncate text-[10px] text-ink-hi">{label}</span>
                    {isDone ? <Check className="h-4 w-4 text-success" /> : null}
                  </button>
                )
              })}
            </div>
          ) : null}
          <Link to="/train/plans" className={linkStyles}>{t.train.managePlans}</Link>
        </CardContent>
      </Card>

      {activePlan && openDay && !logging ? (
        <Dialog
          open
          onClose={() => setOpenDate(null)}
          title={weekdayLabel(t, openDay.day.dayKey)}
          eyebrow={modeLabel(t, settings.trainingModes, openDay.day.trainingMode)}
          footer={
            <>
              {isDayLogged(workouts, activePlan.id, openDay.day.id, openDay.weekStart) ? null : (
                <Button type="button" variant="ghost" onClick={() => void toggleTick(activePlan.id, manualTick(openDay.weekStart, openDay.day.id))}>
                  {done(openDay) ? t.train.unmarkDone : t.train.markDone}
                </Button>
              )}
              {openDay.day.exercises.length > 0 ? (
                <Button type="button" variant="secondary" onClick={() => setLogging(openDay)}>{t.train.logAsDone}</Button>
              ) : null}
              <Button type="button" onClick={() => start(activePlan, openDay)}>{t.train.start}</Button>
            </>
          }
        >
          <div className="space-y-2">
            {done(openDay) ? <p className="flex items-center gap-1 text-success"><Check className="h-4 w-4" />{t.train.done}</p> : null}
            {openDay.day.notes ? <p>{openDay.day.notes}</p> : null}
            {openDay.day.exercises.length === 0 ? <p>{t.train.noExercises}</p> : null}
            <ul className="space-y-1">
              {openDay.day.exercises.map((exercise) => (
                <li key={exercise.id}>
                  <span className="font-medium text-ink-hi">{exercise.name}</span>{' '}
                  {exercise.sets.map((set) => `${set.reps} × ${set.weightKg} kg`).join(', ')}
                </li>
              ))}
            </ul>
          </div>
        </Dialog>
      ) : null}

      {activePlan && logging ? <LogAsDoneDialog plan={activePlan} planned={logging} onClose={() => { setLogging(null); setOpenDate(null) }} /> : null}
      {startDialog}
    </>
  )
}
