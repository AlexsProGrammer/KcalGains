import { DecimalTextInput } from '@/components/ui/decimal-input'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { logWithToast } from '@/components/log/announceLogged'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { SelectInput, TextInput } from '@/components/ui/field'
import { useProfile } from '@/hooks/useProfile'
import { useT } from '@/i18n'
import { itemFromFood, lastUsedGrams, MEAL_TYPES, mealTypeForTime, type MealType } from '@/services/mealService'
import { ensureStoredFood } from '@/services/openFoodFactsService'
import type { Food } from '@/types'
import { calculateFoodMacros } from '@/utils/macroCalculations'

type Props = { food: Food; mealType?: MealType; onLogged: () => void }

/** Amount, meal and day of one food. */
export function LogFoodForm({ food, mealType: preselected, onLogged }: Props) {
  const { t, locale, format } = useT()
  const { dateKey } = useSelectedDay()
  const { profile } = useProfile()
  // `null` until the amount was touched: the default may arrive after the first render.
  const [typed, setTyped] = useState<string | null>(null)
  const [mealType, setMealType] = useState<MealType>(() => preselected ?? mealTypeForTime())
  const [date, setDate] = useState(dateKey)
  const [error, setError] = useState<{ field: 'amount' | 'day' | 'save'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const lastUsed = useLiveQuery(async () => (await lastUsedGrams(food.id)) ?? null, [food.id])

  const serving = food.servingSize > 0 ? food.servingSize : undefined
  const amount = typed ?? String(lastUsed ?? serving ?? 100)
  const grams = Number(amount)
  const valid = amount.trim() !== '' && Number.isFinite(grams) && grams > 0
  const live = calculateFoodMacros(food, valid ? grams : 0)
  const allergens = food.allergenTags.filter((tag) => profile.allergens.includes(tag))

  const presets = [
    { grams: 100, label: t.log.hundred },
    ...(serving && serving !== 100 ? [{ grams: serving, label: t.log.serving.replace('{grams}', format.macro(serving)) }] : []),
    ...(lastUsed ? [{ grams: lastUsed, label: t.log.lastUsed.replace('{grams}', format.macro(lastUsed)) }] : []),
  ]

  async function save() {
    if (!valid) return setError({ field: 'amount', text: t.log.amountError })
    if (!date) return setError({ field: 'day', text: t.log.dayError })
    if (saving) return
    setSaving(true)
    setError(null)

    try {
      const stored = await ensureStoredFood(food)
      if (await logWithToast(date, mealType, [itemFromFood(stored, grams, locale)])) return onLogged()
      setSaving(false)
    } catch {
      setError({ field: 'save', text: t.log.saveFailed })
      setSaving(false)
    }
  }

  const fieldError = (field: 'amount' | 'day') =>
    error?.field === field ? <span role="alert" className="mt-1 block text-xs text-danger">{error.text}</span> : null

  return (
    <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void save() }}>
      {allergens.length > 0 ? (
        <Alert variant="warning">{t.log.containsAllergen.replace('{allergens}', allergens.map((tag) => t.allergen[tag]).join(', '))}</Alert>
      ) : null}
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-ink-low">{t.log.amount}</span>
        <DecimalTextInput value={amount} aria-invalid={error?.field === 'amount'} onText={setTyped} />
        {fieldError('amount')}
      </label>
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <Button key={preset.label} type="button" size="sm" variant={grams === preset.grams ? 'tonal' : 'secondary'} onClick={() => setTyped(String(preset.grams))}>
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-medium text-ink-low">{t.log.meal}</span>
          <SelectInput value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
            {MEAL_TYPES.map((type) => <option key={type} value={type}>{t.common.mealTypes[type]}</option>)}
          </SelectInput>
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-medium text-ink-low">{t.log.day}</span>
          <TextInput type="date" value={date} aria-invalid={error?.field === 'day'} onChange={(event) => setDate(event.target.value)} />
          {fieldError('day')}
        </label>
      </div>
      <div className="rounded-xl border border-line bg-surface-0 p-3 text-center" aria-live="polite">
        <p className="num text-2xl font-semibold text-ink-hi">{format.energy(live.calories)} {t.common.kcal}</p>
        <p className="num mt-1 text-xs text-ink-mid">
          {t.common.protein} {format.macro(live.protein)} g · {t.common.carbs} {format.macro(live.carbs)} g · {t.common.fat} {format.macro(live.fat)} g
        </p>
      </div>
      {error?.field === 'save' ? <Alert variant="error">{error.text}</Alert> : null}
      <Button type="submit" className="w-full" disabled={saving}>{t.log.log}</Button>
    </form>
  )
}
