import { useCallback, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, CalendarRange, Check, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { Link, useBlocker } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { SelectInput } from '@/components/ui/field'
import { showToast } from '@/components/ui/toastStore'
import { PlanEditor, type PlanErrors } from '@/components/train/PlanEditor'
import { db } from '@/db'
import { useTrainingPlans } from '@/hooks/useTrainingPlans'
import { useT } from '@/i18n'
import { TrainingPlanSchema } from '@/schemas/trainingPlan.schema'
import { deleteWithUndo } from '@/services/deleteWithUndo'
import { addPlan, followPlan, planFromTemplate, repairPlan, writePlan, type BrokenPlan, type PlanTemplate } from '@/services/trainingPlanService'
import type { TrainingPlan } from '@/types'

export function PlansPage() {
  const { t } = useT()
  const { plans, broken, activePlan, isLoading } = useTrainingPlans()
  const exercises = useLiveQuery(() => db.exerciseDefinitions.orderBy('name').toArray(), [], [])
  const [selectedId, setSelectedId] = useState('')
  const [draft, setDraft] = useState<TrainingPlan | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [errors, setErrors] = useState<PlanErrors>({})
  const [choosingTemplate, setChoosingTemplate] = useState(false)
  /** What the user wanted to do while there were unsaved changes. */
  const [pending, setPending] = useState<{ run: () => void; cancel?: () => void } | null>(null)

  const stored = plans.find((plan) => plan.id === selectedId) ?? activePlan ?? plans[0] ?? null
  // The draft exists only while it differs from the stored plan.
  const plan = draft && draft.id === stored?.id ? draft : stored
  const dirty = Boolean(plan && stored && JSON.stringify(plan) !== JSON.stringify(stored))

  const blocker = useBlocker(dirty)

  useEffect(() => {
    if (blocker.state === 'blocked') setPending({ run: () => blocker.proceed(), cancel: () => blocker.reset() })
  }, [blocker])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const discard = useCallback(() => {
    setDraft(null)
    setErrors({})
  }, [])

  /** Runs `action` at once, or after the user decided about unsaved changes. */
  const leave = (action: () => void) => (dirty ? setPending({ run: action }) : action())

  function errorFor(field: string | number | undefined): string {
    if (field === 'reps') return t.train.errReps
    if (field === 'weightKg') return t.train.errWeight
    if (field === 'rpe') return t.train.errRpe
    if (field === 'title') return t.train.errTitle
    return t.train.errValues
  }

  async function save(): Promise<boolean> {
    if (!plan) return false
    const parsed = TrainingPlanSchema.safeParse(plan)
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.'), errorFor(issue.path.at(-1))])))
      showToast(t.train.errValues)
      return false
    }
    await writePlan(parsed.data)
    discard()
    showToast(t.train.profileSaved)
    return true
  }

  function show(id: string) {
    discard()
    setSelectedId(id)
  }

  async function create(template: PlanTemplate) {
    const titles = { empty: `Plan ${plans.length + 1}`, '3x': t.train.template3x, '5x': t.train.template5x }
    const next = await addPlan(planFromTemplate(template, titles[template]))
    setChoosingTemplate(false)
    show(next.id)
    setIsEditing(template === 'empty')
    showToast(t.train.newProfileCreated)
  }

  async function duplicate() {
    if (!stored) return
    const next = await addPlan({ ...stored, id: crypto.randomUUID(), title: `${stored.title} ${t.train.copySuffix}`, completedDayIds: [] })
    show(next.id)
    showToast(t.train.profileDuplicated)
  }

  async function remove(record: { id: string }, title: string) {
    await deleteWithUndo(db.trainingPlans, record as TrainingPlan, title)
    show('')
  }

  async function repair(entry: BrokenPlan) {
    await writePlan(repairPlan(entry.record, { title: t.train.untitledPlan, exercise: t.train.exercise }))
    showToast(t.train.repaired)
  }

  async function resolvePending(choice: 'save' | 'discard' | 'keep') {
    const action = pending
    setPending(null)
    if (!action) return
    if (choice === 'keep' || (choice === 'save' && !(await save()))) {
      action.cancel?.()
      return
    }
    discard()
    action.run()
  }

  return (
    <div className="space-y-4">
      <Link to="/train" className="inline-flex items-center gap-1 text-sm font-medium text-accent-text">
        <ArrowLeft className="h-4 w-4" />{t.train.backToTrain}
      </Link>

      {broken.map((entry) => (
        <Card key={entry.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <div className="min-w-0">
              <p className="font-medium text-ink-hi">{entry.title || t.train.untitledPlan}</p>
              <p className="text-xs text-warning">{t.train.needsRepairShort}</p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => void repair(entry)}>{t.train.repair}</Button>
              <Button type="button" variant="danger" onClick={() => void remove(entry.record, entry.title || t.train.untitledPlan)}>{t.common.delete}</Button>
            </div>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader icon={<CalendarRange />} title={t.train.plansTitle} />
        <CardContent className="space-y-4">
          {plan ? (
            <SelectInput value={plan.id} aria-label={t.train.plansTitle} onChange={(event) => { const id = event.target.value; leave(() => show(id)) }}>
              {plans.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.id === activePlan?.id ? `${entry.title} (${t.train.following})` : entry.title}</option>
              ))}
            </SelectInput>
          ) : isLoading ? null : <p className="text-sm text-ink-mid">{t.train.noTrainingProfile}</p>}

          <div className="flex flex-wrap gap-2">
            {plan && plan.id !== activePlan?.id ? (
              <Button type="button" onClick={() => void followPlan(plan.id)}><Check className="mr-2 h-4 w-4" />{t.train.followPlan}</Button>
            ) : null}
            {plan ? (
              <Button type="button" variant={isEditing ? 'tonal' : 'secondary'} aria-pressed={isEditing} onClick={() => (isEditing ? leave(() => setIsEditing(false)) : setIsEditing(true))}>
                <Pencil className="mr-2 h-4 w-4" />{t.train.editMode}
              </Button>
            ) : null}
            <Button type="button" variant="secondary" onClick={() => leave(() => setChoosingTemplate(true))}>
              <Plus className="mr-2 h-4 w-4" />{t.train.newProfile}
            </Button>
            {plan && isEditing ? (
              <>
                <Button type="button" onClick={() => void save()}><Save className="mr-2 h-4 w-4" />{t.common.save}</Button>
                <Button type="button" variant="secondary" onClick={() => leave(() => void duplicate())}><Plus className="mr-2 h-4 w-4" />{t.train.duplicate}</Button>
                <Button type="button" variant="danger" onClick={() => void remove(plan, plan.title)}><Trash2 className="mr-2 h-4 w-4" />{t.common.delete}</Button>
              </>
            ) : null}
          </div>

          {plan ? (
            <PlanEditor plan={plan} isEditing={isEditing} errors={errors} exercises={exercises} onChange={(next) => { setDraft(next); setErrors({}) }} />
          ) : null}
        </CardContent>
      </Card>

      <Dialog open={choosingTemplate} onClose={() => setChoosingTemplate(false)} title={t.train.newProfile} size="sm">
        <div className="flex flex-col gap-2">
          <Button type="button" variant="secondary" onClick={() => void create('empty')}>{t.train.emptyPlan}</Button>
          <Button type="button" variant="secondary" onClick={() => void create('3x')}>{t.train.template3x}</Button>
          <Button type="button" variant="secondary" onClick={() => void create('5x')}>{t.train.template5x}</Button>
        </div>
      </Dialog>

      <Dialog
        open={pending !== null}
        onClose={() => void resolvePending('keep')}
        title={t.train.unsavedTitle}
        size="sm"
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => void resolvePending('keep')}>{t.train.keepEditing}</Button>
            <Button type="button" variant="danger" onClick={() => void resolvePending('discard')}>{t.train.discard}</Button>
            <Button type="button" onClick={() => void resolvePending('save')}>{t.common.save}</Button>
          </>
        }
      >
        <p>{t.train.unsavedText}</p>
      </Dialog>
    </div>
  )
}
