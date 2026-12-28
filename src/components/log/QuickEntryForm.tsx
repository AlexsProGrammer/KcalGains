import { DecimalTextInput } from '@/components/ui/decimal-input'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { TextInput } from '@/components/ui/field'
import { useT } from '@/i18n'
import { ITEM_MACROS, quickItem, type ItemMacros } from '@/services/mealService'
import type { MealItem } from '@/types'

type Values = Record<'name' | (typeof ITEM_MACROS)[number], string>

const EMPTY: Values = { name: '', calories: '', protein: '', carbs: '', fat: '' }

/** Name and calories, macros optional. Not a `<form>`, so that it can sit inside other forms. */
export function QuickEntryForm({ onAdd, submitLabel }: { onAdd: (item: MealItem) => void; submitLabel: string }) {
  const { t } = useT()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<Partial<Values>>({})

  function submit() {
    const next: Partial<Values> = {}
    if (!values.name.trim()) next.name = t.log.quickNameError
    if (!values.calories.trim()) next.calories = t.log.quickCaloriesError
    for (const key of ITEM_MACROS) {
      const value = Number(values[key])
      if (!next[key] && values[key].trim() && !(Number.isFinite(value) && value >= 0)) next[key] = t.log.numberError
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return

    const macros = Object.fromEntries(ITEM_MACROS.map((key) => [key, Number(values[key]) || 0])) as ItemMacros
    onAdd(quickItem(values.name.trim(), macros))
    setValues(EMPTY)
  }

  const labels: Values = {
    name: t.log.quickName,
    calories: t.log.quickCalories,
    protein: t.log.optionalMacro.replace('{macro}', t.common.protein),
    carbs: t.log.optionalMacro.replace('{macro}', t.common.carbs),
    fat: t.log.optionalMacro.replace('{macro}', t.common.fat),
  }

  return (
    <div
      className="grid gap-3 sm:grid-cols-2"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
          event.preventDefault()
          submit()
        }
      }}
    >
      {(['name', ...ITEM_MACROS] as const).map((key) => (
        <label key={key} className={key === 'name' || key === 'calories' ? 'sm:col-span-2' : undefined}>
          <span className="mb-1 block text-xs font-medium text-ink-low">{labels[key]}</span>
          {key === 'name' ? (
            <TextInput value={values[key]} aria-invalid={Boolean(errors[key])} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} />
          ) : (
            <DecimalTextInput value={values[key]} aria-invalid={Boolean(errors[key])} onText={(text) => setValues((current) => ({ ...current, [key]: text }))} />
          )}
          {errors[key] ? <span role="alert" className="mt-1 block text-xs text-danger">{errors[key]}</span> : null}
        </label>
      ))}
      <Button type="button" className="sm:col-span-2" onClick={submit}>{submitLabel}</Button>
    </div>
  )
}
