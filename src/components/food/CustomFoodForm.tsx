import { DecimalTextInput } from '@/components/ui/decimal-input'
import { useEffect, useState, type FormEvent } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { createFood, getFoodById, updateFood } from '@/db/foodRepository'
import { useT } from '@/i18n'
import { ALLERGEN_TAGS, normalizeFoodMicros, type AllergenTag } from '@/schemas/food.schema'
import type { Food } from '@/types'

type CustomFoodFormProps = {
  initialFood?: Food
  onSaved: (food: Food) => void
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
  /** Keeps Save visible while a surrounding dialog scrolls. */
  stickyActions?: boolean
}

type FormValues = {
  name: string
  brand: string
  calories: string
  protein: string
  carbs: string
  fat: string
  fiber: string
  servingSize: string
  price: string
  costPer100g: string
  currency: string
  notes: string
  allergenTags: AllergenTag[]
  allergensChecked: boolean
  perServing: boolean
  sodiumMg: string
  potassiumMg: string
  magnesiumMg: string
  calciumMg: string
  zincMg: string
  ironMg: string
  seleniumMcg: string
  vitaminDMcg: string
  vitaminB6Mg: string
  vitaminB12Mcg: string
  vitaminCMg: string
}

type MicronutrientField = 'sodiumMg' | 'potassiumMg' | 'magnesiumMg' | 'calciumMg' | 'zincMg' | 'ironMg' | 'seleniumMcg' | 'vitaminDMcg' | 'vitaminB6Mg' | 'vitaminB12Mcg' | 'vitaminCMg'

const micronutrientFields: Array<[MicronutrientField, string]> = [
  ['sodiumMg', 'mg'],
  ['potassiumMg', 'mg'],
  ['magnesiumMg', 'mg'],
  ['calciumMg', 'mg'],
  ['zincMg', 'mg'],
  ['ironMg', 'mg'],
  ['seleniumMcg', 'µg'],
  ['vitaminDMcg', 'µg'],
  ['vitaminB6Mg', 'mg'],
  ['vitaminB12Mcg', 'µg'],
  ['vitaminCMg', 'mg'],
]

function valuesFromFood(food?: Food): FormValues {
  const micros = normalizeFoodMicros(food?.micros as Record<string, unknown> | undefined)

  return {
    name: food?.name ?? '',
    brand: food?.brand ?? '',
    calories: String(food?.calories ?? ''),
    protein: String(food?.protein ?? ''),
    carbs: String(food?.carbs ?? ''),
    fat: String(food?.fat ?? ''),
    fiber: String(food?.fiber ?? 0),
    servingSize: String(food?.servingSize ?? 100),
    price: String(food?.price ?? ''),
    costPer100g: String(food?.costPer100g ?? ''),
    currency: String(food?.currency ?? 'EUR'),
    notes: String(food?.notes ?? ''),
    allergenTags: (food?.allergenTags ?? []) as AllergenTag[],
    allergensChecked: food?.allergenStatus === 'known',
    perServing: false,
    sodiumMg: String(micros.sodiumMg ?? ''),
    potassiumMg: String(micros.potassiumMg ?? ''),
    magnesiumMg: String(micros.magnesiumMg ?? ''),
    calciumMg: String(micros.calciumMg ?? ''),
    zincMg: String(micros.zincMg ?? ''),
    ironMg: String(micros.ironMg ?? ''),
    seleniumMcg: String(micros.seleniumMcg ?? ''),
    vitaminDMcg: String(micros.vitaminDMcg ?? ''),
    vitaminB6Mg: String(micros.vitaminB6Mg ?? ''),
    vitaminB12Mcg: String(micros.vitaminB12Mcg ?? ''),
    vitaminCMg: String(micros.vitaminCMg ?? ''),
  }
}

export function CustomFoodForm({ initialFood, onSaved, onCancel, onDirtyChange, stickyActions }: CustomFoodFormProps) {
  const { t, format } = useT()
  const [values, setValues] = useState(() => valuesFromFood(initialFood))
  const [initialValues] = useState(() => JSON.stringify(values))
  useEffect(() => onDirtyChange?.(JSON.stringify(values) !== initialValues), [values])
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(Boolean(initialFood?.micros && Object.keys(initialFood.micros).length > 0))
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormValues, string>>>({})
  const protein = Number(values.protein) || 0
  const carbs = Number(values.carbs) || 0
  const fat = Number(values.fat) || 0
  const calories = Number(values.calories) || 0
  const macroCalories = protein * 4 + carbs * 4 + fat * 9
  // A hint only: fibre, alcohol and rounding on labels make exact matches rare.
  const caloriesMismatch = values.calories.trim() !== '' && Math.abs(macroCalories - calories) > Math.max(calories, macroCalories) * 0.2

  function updateField(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function toggleAllergen(tag: AllergenTag) {
    setValues((current) => ({
      ...current,
      allergenTags: current.allergenTags.includes(tag)
        ? current.allergenTags.filter((currentTag) => currentTag !== tag)
        : [...current.allergenTags, tag],
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})
    const missing: typeof fieldErrors = {}
    if (!values.name.trim()) missing.name = t.food.nameRequired
    // An empty field is not 0 kcal.
    if (!values.calories.trim()) missing.calories = t.food.caloriesRequired
    if (Object.keys(missing).length > 0) {
      setFieldErrors(missing)
      return
    }

    const numericValues = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'servingSize'].map((field) => Number(values[field as keyof FormValues]))

    if (numericValues.some((value) => !Number.isFinite(value) || value < 0) || Number(values.servingSize) <= 0) {
      setError(t.food.invalidValues)
      return
    }

    // Everything is stored per 100 g.
    const factor = values.perServing ? 100 / Number(values.servingSize) : 1
    const per100g = (value: number) => Math.round(value * factor * 10_000) / 10_000
    // An empty field is unknown; a typed 0 is a value.
    const micros = Object.fromEntries(
      micronutrientFields.map(([field]) => [field, values[field].trim() === '' ? undefined : per100g(Number(values[field]))]),
    )

    const selectedAllergens = values.allergenTags
    const costPer100g = Number(values.costPer100g) || undefined
    const price = Number(values.price) || undefined

    const foodData = {
      name: values.name.trim(),
      // A renamed built-in food no longer matches its English name.
      nameEn: values.name.trim() === initialFood?.name ? initialFood.nameEn : undefined,
      brand: values.brand.trim() || undefined,
      servingSize: Number(values.servingSize),
      calories: per100g(calories),
      protein: per100g(protein),
      carbs: per100g(carbs),
      fat: per100g(fat),
      fiber: per100g(Number(values.fiber)),
      allergenTags: selectedAllergens,
      allergenStatus: values.allergensChecked ? 'known' as const : 'unknown' as const,
      price,
      costPer100g,
      currency: values.currency.trim() || 'EUR',
      notes: values.notes.trim() || undefined,
      source: initialFood?.source ?? 'manual',
      micros: Object.values(micros).some((value) => value !== undefined) ? micros as Food['micros'] : undefined,
      isCustom: true,
    }

    try {
      // A looked-up product may not be in the library yet.
      const stored = initialFood ? await getFoodById(initialFood.id) : undefined
      const id = stored ? stored.id : await createFood({ ...initialFood, ...foodData })
      if (stored) {
        await updateFood(id, foodData)
      }
      onSaved({
        ...initialFood,
        ...foodData,
        id,
        createdAt: initialFood?.createdAt ?? new Date().toISOString(),
      })
    } catch {
      setError(t.food.saveError)
    }
  }

  const basis = values.perServing ? t.food.perServing : t.food.per100g

  const fields: Array<[keyof FormValues, string, string]> = [
    ['name', t.food.name, 'text'], ['brand', t.food.brand, 'text'], ['servingSize', t.food.servingSize, 'number'],
    ['calories', `${t.common.calories} ${basis}`, 'number'], ['protein', `${t.food.protein} ${basis}`, 'number'], ['carbs', `${t.food.carbs} ${basis}`, 'number'],
    ['fat', `${t.food.fat} ${basis}`, 'number'], ['fiber', `${t.food.fiber} ${basis}`, 'number'],
  ]

  const metadataFields: Array<[keyof Pick<FormValues, 'price' | 'costPer100g' | 'currency' | 'notes'>, string, string]> = [
    ['price', t.common.price, 'number'],
    ['costPer100g', t.common.costPer100g, 'number'],
    ['currency', t.food.currency, 'text'],
    ['notes', t.food.notes, 'text'],
  ]

  return (
    <form className="space-y-3" onSubmit={handleSubmit}>
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([field, label, type]) => (
          <label key={field} className={field === 'name' || field === 'brand' ? 'sm:col-span-2' : ''}>
            <span className="mb-1 block text-xs font-medium text-slate-400">{label}</span>
            {type === 'number' ? (
              <DecimalTextInput required={field === 'name'} aria-invalid={Boolean(fieldErrors[field])} value={String(values[field])} onText={(text) => updateField(field, text)} />
            ) : (
              <input required={field === 'name'} aria-invalid={Boolean(fieldErrors[field])} value={String(values[field])} onChange={(event) => updateField(field, event.target.value)} className="min-h-9 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none focus:border-emerald-400" />
            )}
            {fieldErrors[field] ? <span role="alert" className="mt-1 block text-xs text-rose-300">{fieldErrors[field]}</span> : null}
          </label>
        ))}
        <label className="flex items-center gap-2 text-xs text-slate-300 sm:col-span-2">
          <input type="checkbox" checked={values.perServing} onChange={(event) => setValues((current) => ({ ...current, perServing: event.target.checked }))} className="h-4 w-4 accent-emerald-400" />
          {t.food.enterPerServing}
        </label>
      </div>
      <div className="space-y-3 rounded-md border border-slate-700 bg-slate-950/40 p-3">
        <div className="grid gap-2 sm:grid-cols-2">
          {metadataFields.map(([field, label, type]) => (
            <label key={field} className={field === 'notes' ? 'sm:col-span-2' : ''}>
              <span className="mb-1 block text-xs font-medium text-slate-400">{label}</span>
              {type === 'number' ? (
              <DecimalTextInput value={String(values[field])} onText={(text) => updateField(field, text)} />
            ) : (
              <input value={String(values[field])} onChange={(event) => updateField(field, event.target.value)} className="min-h-9 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none focus:border-emerald-400" />
            )}
            </label>
          ))}
        </div>
        <div>
          <span className="mb-2 block text-xs font-medium text-slate-400">{t.food.allergens}</span>
          <div className="flex flex-wrap gap-2">
            {ALLERGEN_TAGS.map((tag) => (
              <button key={tag} type="button" onClick={() => toggleAllergen(tag)} className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${values.allergenTags.includes(tag) ? 'border-emerald-400 bg-emerald-500/10 text-emerald-300' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>
                {t.allergen[tag]}
              </button>
            ))}
          </div>
          <label className="mt-3 flex items-start gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={values.allergensChecked} onChange={(event) => setValues((current) => ({ ...current, allergensChecked: event.target.checked }))} className="mt-0.5 h-4 w-4 accent-emerald-400" />
            {t.food.allergensChecked}
          </label>
        </div>
      </div>
      <div className="rounded-md border border-slate-700 bg-slate-950/40 p-2">
        <button type="button" onClick={() => setIsAdvancedOpen((current) => !current)} className="flex w-full items-center justify-between text-left text-sm font-medium text-slate-200">
          <span>{t.food.advancedNutrients}</span>
          <span>{isAdvancedOpen ? '−' : '+'}</span>
        </button>
        {isAdvancedOpen ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {micronutrientFields.map(([field, unit]) => (
              <label key={field}>
                <span className="mb-1 block text-xs font-medium text-slate-400">{t.micro[field]} ({unit})</span>
                <DecimalTextInput value={values[field]} onText={(text) => updateField(field, text)} />
              </label>
            ))}
          </div>
        ) : null}
      </div>
      {caloriesMismatch ? <p className="text-xs text-amber-300">{t.food.macroHint.replace('{calories}', format.energy(macroCalories))}</p> : null}
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div className={stickyActions ? 'sticky -bottom-4 -mx-4 -mb-4 flex gap-2 border-t border-line bg-surface-1 px-4 py-3 sm:-mx-5 sm:px-5' : 'flex gap-2'}>
        <Button type="submit">{initialFood ? t.food.saveChanges : t.food.addToLocalLibrary}</Button>
        {onCancel ? <Button type="button" variant="ghost" onClick={onCancel}>{t.common.cancel}</Button> : null}
      </div>
    </form>
  )
}
