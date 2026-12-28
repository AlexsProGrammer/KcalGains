import { Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, SelectInput, TextInput } from '@/components/ui/field'
import { useProfile } from '@/hooks/useProfile'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import { ALLERGEN_TAGS } from '@/schemas/food.schema'
import { GOAL_DEFAULT_RATES, ProfileSchema } from '@/schemas/profile.schema'
import { usesAutomaticTargets } from '@/services/daySummaryService'
import { changedMicronutrientTargets, resolveMicronutrientTargets, type MicronutrientKey } from '@/services/micronutrientTargetService'
import type { ActivityLevel, BiologicalSex, AllergenTag, DietaryPattern, FitnessGoal, TrainingCalories } from '@/types'
import { showToast } from '@/components/ui/toastStore'

function goalLabel(t: ReturnType<typeof useT>['t'], value: FitnessGoal): string {
  const map: Record<FitnessGoal, string> = {
    'lose-fat': t.more.goalLoseFat,
    maintain: t.more.goalMaintain,
    'gain-muscle': t.more.goalGainMuscle,
    recomp: t.more.goalRecomp,
    athletic: t.more.goalAthletic,
  }
  return map[value]
}

function activityLabel(t: ReturnType<typeof useT>['t'], value: ActivityLevel): string {
  const map: Record<ActivityLevel, string> = {
    sedentary: t.more.actSedentary,
    light: t.more.actLight,
    moderate: t.more.actModerate,
    active: t.more.actActive,
    athlete: t.more.actAthlete,
  }
  return map[value]
}

function dietLabel(t: ReturnType<typeof useT>['t'], value: DietaryPattern): string {
  const map: Record<DietaryPattern, string> = {
    standard: t.more.dietStandard,
    ketogenic: t.more.dietKetogenic,
    diabetic_friendly: t.more.dietDiabetic,
    low_fodmap: t.more.dietLowFodmap,
  }
  return map[value]
}

const MICRONUTRIENT_FIELDS = [
  { key: 'sodiumMg', label: 'Sodium (mg)' },
  { key: 'potassiumMg', label: 'Potassium (mg)' },
  { key: 'magnesiumMg', label: 'Magnesium (mg)' },
  { key: 'calciumMg', label: 'Calcium (mg)' },
  { key: 'zincMg', label: 'Zinc (mg)' },
  { key: 'ironMg', label: 'Iron (mg)' },
  { key: 'seleniumMcg', label: 'Selenium (mcg)' },
  { key: 'vitaminDMcg', label: 'Vitamin D (mcg)' },
  { key: 'vitaminB6Mg', label: 'Vitamin B6 (mg)' },
  { key: 'vitaminB12Mcg', label: 'Vitamin B12 (mcg)' },
  { key: 'vitaminCMg', label: 'Vitamin C (mg)' },
] as const

function toNumberOrUndefined(value: string): number | undefined {
  const parsed = Number(value)
  return value.trim() === '' || Number.isNaN(parsed) ? undefined : parsed
}

export function ProfileGoalForm() {
  const navigate = useNavigate()
  const { t } = useT()
  const { profile, isLoading, saveProfile } = useProfile()
  const { settings, setSetting } = useSettings()
  const automatic = usesAutomaticTargets(settings)
  const [heightCm, setHeightCm] = useState('')
  const [weightKg, setWeightKg] = useState('')
  const [birthYear, setBirthYear] = useState('')
  const [sex, setSex] = useState<BiologicalSex | ''>('')
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate')
  const [goal, setGoal] = useState<FitnessGoal>('maintain')
  const [goalRate, setGoalRate] = useState('0')
  const [dietaryPattern, setDietaryPattern] = useState<DietaryPattern>('standard')
  const [allergens, setAllergens] = useState<AllergenTag[]>([])
  const [pickedTraining, setPickedTraining] = useState<TrainingCalories | null>(null)
  const trainingCalories = pickedTraining ?? settings.trainingCalories ?? 'separate'
  const [manual, setManual] = useState({ calories: '', protein: '', carbs: '', fat: '' })
  const [budgetPerDay, setBudgetPerDay] = useState('')
  const [micronutrientTargets, setMicronutrientTargets] = useState<Partial<Record<MicronutrientKey, string>>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isLoading) return
    setHeightCm(profile.heightCm?.toString() ?? '')
    setWeightKg(profile.weightKg?.toString() ?? '')
    setBirthYear(profile.birthYear?.toString() ?? '')
    setSex(profile.sex ?? '')
    setActivityLevel(profile.activityLevel)
    setGoal(profile.goal)
    setGoalRate(profile.goalRateKgPerWeek.toString())
    setDietaryPattern(profile.dietaryPattern ?? 'standard')
    setAllergens(profile.allergens)
    setManual({
      calories: String(profile.targetCalories),
      protein: String(profile.targetMacros.protein),
      carbs: String(profile.targetMacros.carbs),
      fat: String(profile.targetMacros.fat),
    })
    setBudgetPerDay(profile.budgetPerDay?.toString() ?? '')
    // Only changed values are filled in; empty fields show the default.
    setMicronutrientTargets(Object.fromEntries(Object.entries(profile.micronutrientTargets ?? {}).map(([key, value]) => [key, String(value)])))
  }, [isLoading, profile])

  function selectGoal(nextGoal: FitnessGoal) {
    setGoal(nextGoal)
    setGoalRate(GOAL_DEFAULT_RATES[nextGoal].toString())
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const manualValues = {
      targetCalories: Number(manual.calories),
      targetMacros: { protein: Number(manual.protein), carbs: Number(manual.carbs), fat: Number(manual.fat) },
    }
    const entered = Object.fromEntries(
      Object.entries(micronutrientTargets).filter(([, value]) => value.trim() !== '').map(([key, value]) => [key, Number(value)]),
    )
    const updates = {
      heightCm: toNumberOrUndefined(heightCm),
      weightKg: toNumberOrUndefined(weightKg),
      birthYear: toNumberOrUndefined(birthYear),
      sex: sex === '' ? undefined : sex,
      activityLevel: trainingCalories === 'separate' && activityLevel === 'athlete' ? 'active' as const : activityLevel,
      goal,
      dietaryPattern,
      allergens,
      budgetPerDay: toNumberOrUndefined(budgetPerDay),
      micronutrientTargets: changedMicronutrientTargets(entered, sex === '' ? undefined : sex),
      goalRateKgPerWeek: Number(goalRate) || 0,
      ...(automatic ? {} : manualValues),
    }

    if (!ProfileSchema.safeParse({ ...profile, ...updates }).success) {
      setError(t.targets.profileInvalid)
      return
    }

    await saveProfile(updates)
    if (pickedTraining) {
      await setSetting('trainingCalories', pickedTraining)
      await setSetting('trainingCaloriesNotice', false)
    }
    showToast(t.more.profileSaved)
  }

  const macroCalories = Math.round(Number(manual.protein) * 4 + Number(manual.carbs) * 4 + Number(manual.fat) * 9)
  const macrosFit = Math.abs(macroCalories - Number(manual.calories)) <= Number(manual.calories) * 0.1
  const microDefaults = resolveMicronutrientTargets({ sex: sex === '' ? undefined : sex })
  const levels: ActivityLevel[] = trainingCalories === 'separate' ? ['sedentary', 'light', 'moderate', 'active'] : ['sedentary', 'light', 'moderate', 'active', 'athlete']

  return (
    <Card>
      <CardHeader icon={<Target />} title={t.more.bodyAndGoal} />
      <CardContent>
        <form className="space-y-4" onSubmit={(event) => void submit(event)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.more.heightCm}>
              <TextInput type="number" min="80" max="260" step="0.5" value={heightCm} onChange={(event) => setHeightCm(event.target.value)} placeholder="180" />
            </Field>
            <Field label={t.more.weightKg} hint={t.more.weightUsedHint}>
              <TextInput type="number" min="30" max="350" step="0.1" value={weightKg} onChange={(event) => setWeightKg(event.target.value)} placeholder="80.0" />
            </Field>
            <Field label={t.more.birthYear}>
              <TextInput type="number" min="1900" max={new Date().getFullYear()} step="1" value={birthYear} onChange={(event) => setBirthYear(event.target.value)} placeholder="1995" />
            </Field>
            <Field label={t.more.sex} hint={t.more.sexHint}>
              <SelectInput value={sex} onChange={(event) => setSex(event.target.value as BiologicalSex | '')}>
                <option value="">{t.more.notSet}</option>
                <option value="male">{t.more.male}</option>
                <option value="female">{t.more.female}</option>
              </SelectInput>
            </Field>
            <Field label={trainingCalories === 'separate' ? t.targets.dailyActivityLabel : t.more.activityLevel}>
              <SelectInput value={trainingCalories === 'separate' && activityLevel === 'athlete' ? 'active' : activityLevel} onChange={(event) => setActivityLevel(event.target.value as ActivityLevel)}>
                {levels.map((option) => (
                  <option key={option} value={option}>{trainingCalories === 'separate' ? t.targets.dailyActivity[option] : activityLabel(t, option)}</option>
                ))}
              </SelectInput>
            </Field>
            <Field label={t.targets.trainingCalories}>
              <SelectInput value={trainingCalories} onChange={(event) => setPickedTraining(event.target.value as TrainingCalories)}>
                <option value="separate">{t.targets.trainingSeparate}</option>
                <option value="included">{t.targets.trainingIncluded}</option>
              </SelectInput>
            </Field>
            <Field label={t.more.goal}>
              <SelectInput value={goal} onChange={(event) => selectGoal(event.target.value as FitnessGoal)}>
                {(['lose-fat', 'maintain', 'gain-muscle', 'recomp', 'athletic'] as FitnessGoal[]).map((option) => (
                  <option key={option} value={option}>{goalLabel(t, option)}</option>
                ))}
              </SelectInput>
            </Field>
          </div>

          {automatic && profile.measuredTdee ? (
            <p className="text-xs text-ink-mid">{t.targets.measuredInUse.replace('{kcal}', String(profile.measuredTdee.kcal))}</p>
          ) : null}

          {automatic ? null : (
            <div className="rounded-xl border border-line bg-surface-1 p-3">
              <div className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-low">{t.targets.manualTitle}</div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {([['calories', t.common.calories], ['protein', t.food.protein], ['carbs', t.food.carbs], ['fat', t.food.fat]] as const).map(([key, label]) => (
                  <Field key={key} label={label}>
                    <TextInput type="number" min="0" step="1" value={manual[key]} onChange={(event) => setManual((current) => ({ ...current, [key]: event.target.value }))} />
                  </Field>
                ))}
              </div>
              {macrosFit ? null : <p className="mt-2 text-xs text-warning">{t.targets.manualHint.replace('{calories}', String(macroCalories))}</p>}
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-line bg-surface-1 p-3">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-low">{t.more.healthConstraints}</div>
            <Field label={t.more.dietPattern}>
              <SelectInput value={dietaryPattern} onChange={(event) => setDietaryPattern(event.target.value as DietaryPattern)}>
                {(['standard', 'ketogenic', 'diabetic_friendly', 'low_fodmap'] as DietaryPattern[]).filter((option) => option !== 'low_fodmap' || dietaryPattern === option).map((option) => (
                  <option key={option} value={option}>{dietLabel(t, option)}</option>
                ))}
              </SelectInput>
            </Field>
            <div>
              <div className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-ink-low">{t.more.allergens}</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ALLERGEN_TAGS.map((option) => (
                  <label key={option} className="flex items-center gap-2 rounded-md border border-line bg-surface-0 px-2 py-2 text-sm text-ink-hi">
                    <input
                      type="checkbox"
                      checked={allergens.includes(option)}
                      onChange={() => setAllergens((current) => (current.includes(option) ? current.filter((item) => item !== option) : [...current, option]))}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    <span>{t.allergen[option]}</span>
                  </label>
                ))}
              </div>
            </div>
            <p className="text-xs text-ink-low">{t.more.allergenDisclaimer}</p>
            {dietaryPattern === 'low_fodmap' ? <p className="text-xs text-warning">{t.more.lowFodmapWarning}</p> : null}
          </div>

          <Field label={t.more.dailyBudget} hint={t.more.dailyBudgetHint}>
            <TextInput type="number" min="0" step="1" value={budgetPerDay} onChange={(event) => setBudgetPerDay(event.target.value)} placeholder="15" />
          </Field>

          <div className="rounded-xl border border-line bg-surface-1 p-3">
            <div className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-low">{t.more.micronutrientTargets}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              {MICRONUTRIENT_FIELDS.map((field) => (
                <Field key={field.key} label={field.label}>
                  <TextInput
                    type="number"
                    min="0"
                    step="any"
                    value={micronutrientTargets[field.key] ?? ''}
                    placeholder={String(microDefaults[field.key])}
                    onChange={(event) => setMicronutrientTargets((current) => ({ ...current, [field.key]: event.target.value }))}
                  />
                </Field>
              ))}
            </div>
            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setMicronutrientTargets({})}>{t.targets.resetMicros}</Button>
          </div>

          <Field label={t.more.targetRate.replace('{value}', `${Number(goalRate) > 0 ? '+' : ''}${Number(goalRate).toFixed(2)}`)} hint={t.more.targetRateHint}>
            <input
              type="range"
              min="-1.5"
              max="1.5"
              step="0.05"
              value={goalRate}
              onChange={(event) => setGoalRate(event.target.value)}
              className="mt-1 w-full accent-accent"
            />
          </Field>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit">{t.more.saveProfile}</Button>
            <Button type="button" variant="secondary" onClick={() => navigate('/onboarding')}>
              {t.more.openSetupWizard}
            </Button>
          </div>
          
          {error ? <Alert variant="error">{error}</Alert> : null}
        </form>
      </CardContent>
    </Card>
  )
}
