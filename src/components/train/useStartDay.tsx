import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { showToast } from '@/components/ui/toastStore'
import { weekdayLabel } from '@/components/train/planLabels'
import { useWorkoutLogger } from '@/hooks/useWorkoutLogger'
import { useT } from '@/i18n'
import { exercisesForDay } from '@/services/plannedWorkout'
import type { PlannedDay } from '@/services/plannedDay'
import type { TrainingPlan } from '@/types'

type Start = { plan: TrainingPlan; planned: PlannedDay }

/** Loads a plan day into the running workout, asking first when it already has exercises. */
export function useStartDay(onStarted?: () => void) {
  const { t } = useT()
  const logger = useWorkoutLogger()
  const [pending, setPending] = useState<Start | null>(null)

  function load({ plan, planned }: Start, mode: 'replace' | 'add') {
    const label = weekdayLabel(t, planned.day.dayKey)
    logger.loadPlanned(
      exercisesForDay(planned.day),
      { title: `${label} · ${plan.title}`, plan: { planId: plan.id, dayId: planned.day.id, weekStart: planned.weekStart } },
      mode,
    )
    setPending(null)
    onStarted?.()
    showToast(t.train.addedToWorkout.replace('{label}', label))
    window.setTimeout(() => document.getElementById('running-workout')?.scrollIntoView?.({ block: 'start' }))
  }

  function start(plan: TrainingPlan, planned: PlannedDay) {
    if (logger.workout.exercises.length > 0) setPending({ plan, planned })
    else load({ plan, planned }, 'replace')
  }

  const dialog = (
    <Dialog
      open={pending !== null}
      onClose={() => setPending(null)}
      title={t.train.replaceTitle}
      size="sm"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={() => pending && load(pending, 'add')}>{t.train.addToWorkout}</Button>
          <Button type="button" onClick={() => pending && load(pending, 'replace')}>{t.train.replaceWorkout}</Button>
        </>
      }
    >
      <p>{t.train.replaceText}</p>
    </Dialog>
  )

  return { start, dialog }
}
