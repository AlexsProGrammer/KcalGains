import { ArrowLeft, ArrowRight, Sparkles, Target, Trophy } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Field, SelectInput, TextInput } from '@/components/ui/field'
import { getSettings, updateSettings } from '@/db/settingsRepository'
import { useT } from '@/i18n'
import { ALLERGEN_TAGS } from '@/schemas/food.schema'
import { ActivityLevelSchema, DietaryPatternSchema, FitnessGoalSchema, GOAL_DEFAULT_RATES, SweatTypeSchema } from '@/schemas/profile.schema'
import { isValidBirthYear, isValidHeight, isValidWeight, loadWizardForm, saveOnboarding, type WizardForm } from '@/services/onboardingService'
import { ACCENT_OPTIONS } from '@/theme/accents'
import type { AccentName, ActivityLevel, AllergenTag, BiologicalSex, DietaryPattern, FitnessGoal, SweatType } from '@/types'
import { Dialog } from '@/components/ui/dialog'

const ONBOARDING_STATE_KEY = 'kcalgains.onboardingState'

type WizardStep = {
  id: 'welcome' | 'body' | 'activity' | 'goal' | 'health' | 'weight' | 'theme'
  title: string
  subtitle: string
  isValid: () => boolean
  content: ReactNode
}

function persistOnboardingDecision(state: 'completed' | 'dismissed') {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    storage.setItem(ONBOARDING_STATE_KEY, state)
    storage.removeItem('kcalgains.forceOnboarding')
  }
}

function FieldError({ message }: { message?: string }) {
  return message ? <p role="alert" className="mt-1 text-xs text-danger">{message}</p> : null
}

export function OnboardingPage({ modalMode = false }: { modalMode?: boolean }) {
  const navigate = useNavigate()
  const { t } = useT()
  const text = t.onboarding

  const [step, setStep] = useState(0)
  const [form, setForm] = useState<WizardForm | null>(null)
  // Errors appear after an attempt to continue, not while the first value is being typed.
  const [showErrors, setShowErrors] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [isDirty, setIsDirty] = useState(false)

  // Loaded once: later database changes must not overwrite what the user typed.
  useEffect(() => {
    let cancelled = false
    void loadWizardForm()
      .then((loaded) => { if (!cancelled) setForm(loaded) })
      .catch(() => { if (!cancelled) setError(text.loadFailed) })
    return () => { cancelled = true }
  }, [])

  function update<Key extends keyof WizardForm>(key: Key, value: WizardForm[Key]) {
    setIsDirty(true)
    setForm((current) => (current ? { ...current, [key]: value } : current))
  }

  function leave() {
    if (window.location.pathname !== '/today') navigate('/today', { replace: true })
  }

  async function handleSkip() {
    // Skipping a later run must not undo a completed setup.
    if (!(await getSettings()).onboardingCompleted) {
      await updateSettings({ onboardingCompleted: true, onboardingDismissed: true })
      persistOnboardingDecision('dismissed')
    }
    leave()
  }

  // Closing the dialog is the same as "Skip for now".
  const inDialog = (title: string, content: ReactNode, footer?: ReactNode, header?: ReactNode) => (
    <Dialog open closeOnOutsideClick={false} onClose={() => void handleSkip()} dirty={isDirty} size="lg" eyebrow={t.nav.onboarding} title={title} header={header} footer={footer}>
      {content}
    </Dialog>
  )

  if (!form) {
    const problem = error ? <Alert className="m-auto" variant="error">{error}</Alert> : null
    return modalMode ? inDialog(t.shell.setup, problem) : <div className="flex min-h-[70vh]">{problem}</div>
  }

  const heightError = showErrors && !isValidHeight(form.heightCm) ? text.heightError : undefined
  const birthYearError = showErrors && !isValidBirthYear(form.birthYear) ? text.birthYearError.replace('{year}', String(new Date().getFullYear())) : undefined
  const sexError = showErrors && !form.sex ? text.sexError : undefined
  const weightError = showErrors && !isValidWeight(form.weightKg) ? text.weightError : undefined

  const steps: WizardStep[] = [
    {
      id: 'welcome',
      title: text.welcomeTitle,
      subtitle: text.welcomeSubtitle,
      isValid: () => true,
      content: (
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface-1 p-5 text-sm text-ink-mid">{text.welcomeText}</div>
          <div className="grid gap-3 md:grid-cols-3">
            {[[Target, text.bodyProfile], [Sparkles, text.goals], [Trophy, text.tracking]].map(([Icon, label]) => {
              const StepIcon = Icon as typeof Target
              return (
                <div key={label as string} className="rounded-xl border border-line bg-surface-0 p-4">
                  <StepIcon className="mb-2 h-5 w-5 text-accent-text" />
                  <div className="text-sm font-medium text-ink-hi">{label as string}</div>
                </div>
              )
            })}
          </div>
        </div>
      ),
    },
    {
      id: 'body',
      title: text.bodyTitle,
      subtitle: text.bodySubtitle,
      isValid: () => isValidHeight(form.heightCm) && isValidBirthYear(form.birthYear) && form.sex !== '',
      content: (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Field label={text.height}>
              <TextInput type="number" inputMode="decimal" min="80" max="260" step="0.5" value={form.heightCm} aria-invalid={Boolean(heightError)} onChange={(event) => update('heightCm', event.target.value)} placeholder="180" />
            </Field>
            <FieldError message={heightError} />
          </div>
          <div>
            <Field label={text.birthYear}>
              <TextInput type="number" inputMode="numeric" min="1900" max={new Date().getFullYear()} step="1" value={form.birthYear} aria-invalid={Boolean(birthYearError)} onChange={(event) => update('birthYear', event.target.value)} placeholder="1995" />
            </Field>
            <FieldError message={birthYearError} />
          </div>
          <div className="md:col-span-2">
            <Field label={text.sex}>
              <SelectInput value={form.sex} aria-invalid={Boolean(sexError)} onChange={(event) => update('sex', event.target.value as BiologicalSex | '')}>
                <option value="">{text.notSet}</option>
                <option value="male">{text.male}</option>
                <option value="female">{text.female}</option>
              </SelectInput>
            </Field>
            <FieldError message={sexError} />
          </div>
        </div>
      ),
    },
    {
      id: 'activity',
      title: text.activityTitle,
      subtitle: text.activitySubtitle,
      isValid: () => true,
      content: (
        <Field label={text.activityLevel}>
          <SelectInput value={form.activityLevel} onChange={(event) => update('activityLevel', event.target.value as ActivityLevel)}>
            {ActivityLevelSchema.options.map((value) => <option key={value} value={value}>{text.activity[value]}</option>)}
          </SelectInput>
        </Field>
      ),
    },
    {
      id: 'goal',
      title: text.goalTitle,
      subtitle: text.goalSubtitle,
      isValid: () => true,
      content: (
        <div className="space-y-4">
          <Field label={text.primaryGoal}>
            <SelectInput
              value={form.goal}
              onChange={(event) => {
                const goal = event.target.value as FitnessGoal
                update('goal', goal)
                update('goalRate', GOAL_DEFAULT_RATES[goal].toString())
              }}
            >
              {FitnessGoalSchema.options.map((value) => <option key={value} value={value}>{text.goal[value]}</option>)}
            </SelectInput>
          </Field>
          <Field label={text.targetRate.replace('{rate}', `${Number(form.goalRate) > 0 ? '+' : ''}${Number(form.goalRate).toFixed(2)}`)}>
            <input type="range" min="-1.5" max="1.5" step="0.05" value={form.goalRate} onChange={(event) => update('goalRate', event.target.value)} className="mt-1 w-full accent-emerald-500" />
          </Field>
        </div>
      ),
    },
    {
      id: 'health',
      title: text.healthTitle,
      subtitle: text.healthSubtitle,
      isValid: () => true,
      content: (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t.common.dietaryPattern}>
              <SelectInput value={form.dietaryPattern} onChange={(event) => update('dietaryPattern', event.target.value as DietaryPattern)}>
                {DietaryPatternSchema.options.filter((value) => value !== 'low_fodmap' || form.dietaryPattern === value).map((value) => <option key={value} value={value}>{text.diet[value]}</option>)}
              </SelectInput>
            </Field>
            <Field label={t.common.sweatType}>
              <SelectInput value={form.sweatType} onChange={(event) => update('sweatType', event.target.value as SweatType)}>
                {SweatTypeSchema.options.map((value) => <option key={value} value={value}>{text.sweat[value]}</option>)}
              </SelectInput>
            </Field>
          </div>

          <div className="rounded-md border border-line bg-surface-0 p-3">
            <div className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-ink-low">{t.common.allergens}</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ALLERGEN_TAGS.map((value) => (
                <label key={value} className="flex items-center gap-2 rounded-md border border-line bg-surface-1 px-2 py-2 text-sm text-ink-hi">
                  <input
                    type="checkbox"
                    checked={form.allergens.includes(value)}
                    onChange={() => update('allergens', form.allergens.includes(value) ? form.allergens.filter((item) => item !== value) : [...form.allergens, value])}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  <span>{t.allergen[value]}</span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-low">{t.more.allergenDisclaimer}</p>
            {form.dietaryPattern === 'low_fodmap' ? <p className="mt-2 text-xs text-warning">{t.more.lowFodmapWarning}</p> : null}
          </div>
        </div>
      ),
    },
    {
      id: 'weight',
      title: text.weightTitle,
      subtitle: text.weightSubtitle,
      isValid: () => isValidWeight(form.weightKg),
      content: (
        <div>
          <Field label={text.weight}>
            <TextInput type="number" inputMode="decimal" min="30" max="350" step="0.1" value={form.weightKg} aria-invalid={Boolean(weightError)} onChange={(event) => update('weightKg', event.target.value)} placeholder="80.0" />
          </Field>
          <FieldError message={weightError} />
        </div>
      ),
    },
    {
      id: 'theme',
      title: text.themeTitle,
      subtitle: text.themeSubtitle,
      isValid: () => true,
      content: (
        <div className="space-y-4">
          <div>
            <p className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-ink-low">{text.accent}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {ACCENT_OPTIONS.map((option) => {
                const active = form.accent === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update('accent', option.value as AccentName)}
                    className={`flex items-center gap-2 rounded-xl border px-2 py-2 text-left transition-colors ${active ? 'border-accent/40 bg-accent/12 text-accent-text' : 'border-line bg-surface-0 text-ink-mid hover:bg-surface-1'}`}
                  >
                    <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: option.swatch }} />
                    <span className="text-[11px] font-medium">{option.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-md border border-line bg-surface-0 p-3 text-sm text-ink-hi">
            <input type="checkbox" checked={form.createPlan} onChange={(event) => update('createPlan', event.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" />
            <span>
              <span className="block font-medium">{text.createPlan}</span>
              <span className="block text-xs text-ink-low">{text.createPlanHint}</span>
            </span>
          </label>
        </div>
      ),
    },
  ]

  const currentStep = steps[step]
  const isLastStep = step === steps.length - 1

  function goTo(next: number) {
    setShowErrors(false)
    setError(null)
    setStep(next)
  }

  async function handleComplete(values: WizardForm) {
    setError(null)
    setIsSubmitting(true)

    try {
      const title = values.goal === 'lose-fat' ? text.planFatLoss : values.goal === 'gain-muscle' ? text.planMuscle : text.planBalanced
      await saveOnboarding(values, { title })
      persistOnboardingDecision('completed')
      leave()
    } catch {
      setError(text.saveFailed)
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleContinue(values: WizardForm) {
    if (!currentStep.isValid()) {
      setShowErrors(true)
      return
    }

    if (isLastStep) void handleComplete(values)
    else goTo(step + 1)
  }

  const progress = (
    <div className="mb-3">
      <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-low">
        <span>{t.shell.setup}</span>
        <span>{step + 1}/{steps.length}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent-fill transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>
    </div>
  )

  const content = (
    <div className="space-y-5">
      <p className="text-sm text-ink-mid">{currentStep.subtitle}</p>
      {currentStep.content}
      {error ? <Alert variant="error">{error}</Alert> : null}
    </div>
  )

  const actions = (
    <div className="flex w-full flex-wrap items-center justify-between gap-3">
      <Button type="button" variant="ghost" onClick={() => void handleSkip()} disabled={isSubmitting}>{text.skip}</Button>

      <div className="ml-auto flex gap-3">
        {step > 0 ? (
          <Button type="button" variant="secondary" onClick={() => goTo(step - 1)} disabled={isSubmitting}>
            <ArrowLeft className="h-4 w-4" />
            {text.back}
          </Button>
        ) : null}
        <Button type="button" onClick={() => handleContinue(form)} disabled={isSubmitting}>
          {isLastStep ? text.finish : text.continue}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )

  if (modalMode) return inDialog(currentStep.title, content, actions, progress)

  return (
    <div className="flex min-h-[70vh]">
      <Card className="m-auto w-full max-w-2xl overflow-hidden">
        <CardContent className="space-y-5 p-5 sm:p-6">
          {progress}
          <h2 className="text-2xl font-semibold text-ink-hi">{currentStep.title}</h2>
          {content}
          {actions}
        </CardContent>
      </Card>
    </div>
  )
}
