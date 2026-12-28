import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Dumbbell, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, SelectInput, TextInput } from '@/components/ui/field'
import { db } from '@/db'
import { DEFAULT_TRAINING_MODES, TrainingModePresetSchema } from '@/schemas/settings.schema'
import { ExerciseDefinitionSchema } from '@/schemas/workout.schema'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import type { ExerciseDefinition } from '@/types'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { showToast } from '@/components/ui/toastStore'
import { getSettings, updateSettings } from '@/db/settingsRepository'
import { deleteWithUndo, UNDO_DURATION_MS } from '@/services/deleteWithUndo'
import { presetCarbs } from '@/services/sportsPeriodizationService'

type TrainingModeDraft = {
  id: string
  label: string
  sportType: string
  description: string
  intensity: 'low' | 'moderate' | 'high'
  durationMinutes: number
  seasonPhase: 'offseason' | 'competition_prep' | 'competition' | 'recovery'
  caloriesDelta: number
  proteinDelta: number
  carbsDelta: number
  fatDelta: number
  sodiumMgDelta: number
  potassiumMgDelta: number
  hydrationMl: number
  notes: string
}

type ExerciseDraft = {
  id: string
  name: string
  category: ExerciseDefinition['category']
  defaultRestSeconds: number
}

const emptyMode: TrainingModeDraft = {
  id: '',
  label: '',
  sportType: 'strength',
  description: '',
  intensity: 'moderate',
  durationMinutes: 60,
  seasonPhase: 'offseason',
  caloriesDelta: 0,
  proteinDelta: 0,
  carbsDelta: 0,
  fatDelta: 0,
  sodiumMgDelta: 0,
  potassiumMgDelta: 0,
  hydrationMl: 0,
  notes: '',
}

const emptyExercise: ExerciseDraft = {
  id: '',
  name: '',
  category: 'chest',
  defaultRestSeconds: 60,
}

function sportLabel(t: ReturnType<typeof useT>['t'], value: string): string {
  const map: Record<string, string> = {
    strength: t.more.sportStrength,
    hypertrophy: t.more.sportHypertrophy,
    cardio: t.more.sportCardio,
    mma: t.more.sportMma,
    combat_sport: t.more.sportCombat,
    endurance: t.more.sportEndurance,
    rest: t.more.sportRest,
  }
  return map[value] ?? value
}

function intensityLabel(t: ReturnType<typeof useT>['t'], value: string): string {
  const map: Record<string, string> = {
    low: t.more.intensityLow,
    moderate: t.more.intensityModerate,
    high: t.more.intensityHigh,
  }
  return map[value] ?? value
}

function phaseLabel(t: ReturnType<typeof useT>['t'], value: string): string {
  const map: Record<string, string> = {
    offseason: t.more.phaseOffseason,
    competition_prep: t.more.phaseCompetitionPrep,
    competition: t.more.phaseCompetition,
    recovery: t.more.phaseRecovery,
  }
  return map[value] ?? value
}

function categoryLabel(t: ReturnType<typeof useT>['t'], value: string): string {
  const map: Record<string, string> = {
    chest: t.more.catChest,
    back: t.more.catBack,
    legs: t.more.catLegs,
    shoulders: t.more.catShoulders,
    arms: t.more.catArms,
    core: t.more.catCore,
    cardio: t.more.catCardio,
  }
  return map[value] ?? value
}

function TrainingModeModal({
  open,
  mode,
  onClose,
  onSave,
}: {
  open: boolean
  mode: TrainingModeDraft
  onClose: () => void
  onSave: (mode: TrainingModeDraft) => void
}) {
  const { t } = useT()
  const [draft, setDraft] = useState<TrainingModeDraft>(mode)

  useEffect(() => {
    if (open) setDraft(mode)
  }, [open, mode])

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      eyebrow={t.more.trainingPreset}
      title={mode.id ? t.more.editPreset : t.more.addPreset}
      dirty={JSON.stringify(draft) !== JSON.stringify(mode)}
      footer={
        <>
          <DialogClose asChild><Button type="button" variant="secondary">{t.more.cancel}</Button></DialogClose>
          <Button type="button" onClick={() => onSave(draft)}>{t.more.savePreset}</Button>
        </>
      }
    >
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t.more.name}>
            <TextInput value={draft.label} onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))} placeholder="Cycling heavy" />
          </Field>
          <Field label={t.more.type}>
            <SelectInput value={draft.sportType} onChange={(event) => setDraft((current) => ({ ...current, sportType: event.target.value }))}>
              {(['strength', 'hypertrophy', 'cardio', 'mma', 'combat_sport', 'endurance', 'rest'] as string[]).map((value) => (
                <option key={value} value={value}>{sportLabel(t, value)}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t.more.intensity}>
            <SelectInput value={draft.intensity} onChange={(event) => setDraft((current) => ({ ...current, intensity: event.target.value as TrainingModeDraft['intensity'] }))}>
              <option value="low">{t.more.intensityLow}</option>
              <option value="moderate">{t.more.intensityModerate}</option>
              <option value="high">{t.more.intensityHigh}</option>
            </SelectInput>
          </Field>
          <Field label={t.more.durationMin}>
            <TextInput type="number" min="0" step="5" value={draft.durationMinutes} onChange={(event) => setDraft((current) => ({ ...current, durationMinutes: Number(event.target.value || 0) }))} />
          </Field>
          <Field label={t.more.caloriesDelta}>
            <TextInput type="number" step="5" value={draft.caloriesDelta} onChange={(event) => setDraft((current) => ({ ...current, caloriesDelta: Number(event.target.value || 0) }))} />
          </Field>
          <Field label={t.more.proteinDelta}>
            <TextInput type="number" step="5" value={draft.proteinDelta} onChange={(event) => setDraft((current) => ({ ...current, proteinDelta: Number(event.target.value || 0) }))} />
          </Field>
          <Field label={t.more.fatDelta}>
            <TextInput type="number" step="5" value={draft.fatDelta} onChange={(event) => setDraft((current) => ({ ...current, fatDelta: Number(event.target.value || 0) }))} />
          </Field>
          <p className="self-end pb-3 text-sm text-ink-mid">{t.targets.carbsFromRest.replace('{value}', String(presetCarbs(draft)))}</p>
          <Field label={t.more.hydration}>
            <TextInput type="number" step="50" value={draft.hydrationMl} onChange={(event) => setDraft((current) => ({ ...current, hydrationMl: Number(event.target.value || 0) }))} />
          </Field>
          <Field label={t.more.sodium}>
            <TextInput type="number" step="50" value={draft.sodiumMgDelta} onChange={(event) => setDraft((current) => ({ ...current, sodiumMgDelta: Number(event.target.value || 0) }))} />
          </Field>
          <Field label={t.more.potassium}>
            <TextInput type="number" step="50" value={draft.potassiumMgDelta} onChange={(event) => setDraft((current) => ({ ...current, potassiumMgDelta: Number(event.target.value || 0) }))} />
          </Field>
          <Field label={t.more.phase} className="md:col-span-2">
            <SelectInput value={draft.seasonPhase} onChange={(event) => setDraft((current) => ({ ...current, seasonPhase: event.target.value as TrainingModeDraft['seasonPhase'] }))}>
              {(['offseason', 'competition_prep', 'competition', 'recovery'] as string[]).map((value) => (
                <option key={value} value={value}>{phaseLabel(t, value)}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t.more.modeDescription} className="md:col-span-2">
            <TextInput value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} placeholder={t.more.modeDescriptionPlaceholder} />
          </Field>
        </div>
    </Dialog>
  )
}

function ExerciseModal({
  open,
  exercise,
  onClose,
  onSave,
}: {
  open: boolean
  exercise: ExerciseDraft
  onClose: () => void
  onSave: (exercise: ExerciseDraft) => void
}) {
  const { t } = useT()
  const [draft, setDraft] = useState<ExerciseDraft>(exercise)

  useEffect(() => {
    if (open) setDraft(exercise)
  }, [open, exercise])

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={t.more.workoutExercise}
      title={exercise.id ? t.more.editExercise : t.more.addExercise}
      dirty={JSON.stringify(draft) !== JSON.stringify(exercise)}
      footer={
        <>
          <DialogClose asChild><Button type="button" variant="secondary">{t.more.cancel}</Button></DialogClose>
          <Button type="button" onClick={() => onSave(draft)}>{t.more.saveExercise}</Button>
        </>
      }
    >
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t.more.name} className="md:col-span-2">
            <TextInput value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Bench press" />
          </Field>
          <Field label={t.more.category}>
            <SelectInput value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value as ExerciseDefinition['category'] }))}>
              {(['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio'] as string[]).map((value) => (
                <option key={value} value={value}>{categoryLabel(t, value)}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t.more.restSeconds}>
            <TextInput type="number" min="0" step="15" value={draft.defaultRestSeconds} onChange={(event) => setDraft((current) => ({ ...current, defaultRestSeconds: Number(event.target.value || 0) }))} />
          </Field>
        </div>
    </Dialog>
  )
}

export function TrainingModeSettingsForm() {
  const { t } = useT()
  const { settings } = useSettings()
  const modes = settings.trainingModes
  const exerciseDefinitions = useLiveQuery(() => db.exerciseDefinitions.orderBy('name').toArray(), [], [])
  const [modalOpen, setModalOpen] = useState(false)
  const [exerciseModalOpen, setExerciseModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null)

  const modalMode = useMemo<TrainingModeDraft>(() => {
    const existing = modes.find((mode) => mode.id === editingId)
    return existing ? { ...existing } : { ...emptyMode, id: `custom-${Date.now()}` }
  }, [editingId, modes])

  const exerciseModalData = useMemo<ExerciseDraft>(() => {
    const existing = exerciseDefinitions.find((exercise) => exercise.id === editingExerciseId)
    return existing ? { id: existing.id, name: existing.name, category: existing.category, defaultRestSeconds: existing.defaultRestSeconds } : { ...emptyExercise, id: `custom-exercise-${Date.now()}` }
  }, [editingExerciseId, exerciseDefinitions])

  /** Every change to the presets is saved at once. */
  async function saveModes(change: (current: typeof modes) => typeof modes) {
    const current = (await getSettings()).trainingModes
    await updateSettings({ trainingModes: change(current).map((mode) => TrainingModePresetSchema.parse(mode)) })
  }

  function openAddModal() {
    setEditingId(null)
    setModalOpen(true)
  }

  function openEditModal(id: string) {
    setEditingId(id)
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setEditingId(null)
  }

  async function saveModal(mode: TrainingModeDraft) {
    const parsed = TrainingModePresetSchema.safeParse({
      ...mode,
      carbsDelta: presetCarbs(mode),
      id: mode.id || `custom-${Date.now()}`,
      label: mode.label || 'Custom mode',
      sportType: mode.sportType || 'strength',
      description: mode.description || mode.notes || 'Custom training mode',
      notes: mode.notes || mode.description || '',
    })
    if (!parsed.success) {
      showToast(parsed.error.issues[0].message)
      return
    }

    await saveModes((current) => editingId
      ? current.map((item) => (item.id === editingId ? parsed.data : item))
      : [...current, parsed.data])

    closeModal()
    showToast(editingId ? t.more.presetUpdated : t.more.presetAdded)
  }

  function removeMode(id: string) {
    const index = modes.findIndex((mode) => mode.id === id)
    if (index < 0) return

    void deleteWithUndo({
      delete: () => saveModes((current) => current.filter((mode) => mode.id !== id)),
      put: (mode) => saveModes((current) => [...current.slice(0, index), mode, ...current.slice(index)]),
    }, modes[index], modes[index].label)
  }

  async function restoreDefaults() {
    const previous = modes
    await saveModes(() => TrainingModePresetSchema.array().parse(DEFAULT_TRAINING_MODES))
    showToast(t.more.defaultsRestored, { duration: UNDO_DURATION_MS, onUndo: () => void saveModes(() => previous) })
  }

  async function saveExercise(exercise: ExerciseDraft) {
    const parsed = ExerciseDefinitionSchema.parse({
      id: exercise.id || crypto.randomUUID(),
      name: exercise.name.trim() || 'Custom exercise',
      category: exercise.category,
      defaultRestSeconds: Number(exercise.defaultRestSeconds || 60),
    })
    await db.exerciseDefinitions.put(parsed)
    setExerciseModalOpen(false)
    setEditingExerciseId(null)
    showToast(editingExerciseId ? t.more.exerciseUpdated : t.more.exerciseAdded)
  }

  async function removeExercise(exercise: ExerciseDefinition) {
    await deleteWithUndo(db.exerciseDefinitions, exercise, exercise.name)
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader icon={<Dumbbell />} title={t.more.trainingTitle} />
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-ink-mid">
              {t.more.trainingDesc}
              {settings.trainingCalories === 'included' ? <p className="mt-1 text-xs text-warning">{t.targets.trainingIncludedHint}</p> : null}
            </div>
            <Button type="button" onClick={openAddModal}>
              <Plus className="mr-2 h-4 w-4" />{t.more.addPreset}
            </Button>
          </div>

          <div className="space-y-3">
            {modes.map((mode) => (
              <div key={mode.id} className="rounded-xl border border-line bg-surface-0 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-ink-hi">{mode.label}</div>
                    <div className="text-xs text-ink-mid">{mode.description || mode.notes || 'Custom training mode'}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => openEditModal(mode.id)} aria-label={t.more.editAria.replace('{name}', mode.label)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeMode(mode.id)} aria-label={t.more.removeAria.replace('{name}', mode.label)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 text-xs text-ink-mid sm:grid-cols-2">
                  <span>{t.more.rowType.replace('{value}', sportLabel(t, mode.sportType))}</span>
                  <span>{t.more.rowIntensity.replace('{value}', intensityLabel(t, mode.intensity))}</span>
                  <span>{t.more.rowDuration.replace('{value}', String(mode.durationMinutes))}</span>
                  <span>{t.more.rowPhase.replace('{value}', phaseLabel(t, mode.seasonPhase))}</span>
                  <span>{t.more.rowCalories.replace('{value}', String(mode.caloriesDelta))}</span>
                  <span>{t.targets.carbsFromRest.replace('{value}', String(presetCarbs(mode)))}</span>
                  <span>{t.more.rowProtein.replace('{value}', String(mode.proteinDelta))}</span>
                  <span>{t.more.rowFat.replace('{value}', String(mode.fatDelta))}</span>
                  <span>{t.more.rowHydration.replace('{value}', String(mode.hydrationMl))}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="secondary" onClick={() => void restoreDefaults()}>{t.more.resetDefaults}</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader icon={<Dumbbell />} title={t.more.workoutExercises} />
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-medium text-ink-hi">{t.more.exerciseLibrary}</div>
              <div className="text-xs text-ink-mid">{t.more.exerciseLibraryDesc}</div>
            </div>
            <Button type="button" onClick={() => { setEditingExerciseId(null); setExerciseModalOpen(true) }}>
              <Plus className="mr-2 h-4 w-4" />{t.more.addExercise}
            </Button>
          </div>

          <div className="space-y-2">
            {(exerciseDefinitions ?? []).map((exercise) => (
              <div key={exercise.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-1 p-3">
                <div>
                  <div className="font-medium text-ink-hi">{exercise.name}</div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-ink-mid">{categoryLabel(t, exercise.category)} · {t.more.restLabel.replace('{value}', String(exercise.defaultRestSeconds))}</div>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => { setEditingExerciseId(exercise.id); setExerciseModalOpen(true) }} aria-label={t.more.editAria.replace('{name}', exercise.name)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => void removeExercise(exercise)} aria-label={t.more.removeAria.replace('{name}', exercise.name)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
            {(exerciseDefinitions ?? []).length === 0 ? <div className="rounded-lg border border-dashed border-line bg-surface-1 p-4 text-sm text-ink-mid">{t.more.noCustomExercises}</div> : null}
          </div>
        </CardContent>
      </Card>

      <TrainingModeModal open={modalOpen} mode={modalMode} onClose={closeModal} onSave={saveModal} />
      <ExerciseModal open={exerciseModalOpen} exercise={exerciseModalData} onClose={() => { setExerciseModalOpen(false); setEditingExerciseId(null) }} onSave={saveExercise} />
    </div>
  )
}