import { useLiveQuery } from 'dexie-react-hooks'
import { PencilLine, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { announceLogged } from '@/components/log/announceLogged'
import { FoodPicker } from '@/components/log/FoodPicker'
import { favoriteItems } from '@/components/log/LogFoodDialog'
import { QuickEntryForm } from '@/components/log/QuickEntryForm'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { SelectInput, TextInput } from '@/components/ui/field'
import { showToast } from '@/components/ui/toastStore'
import { db } from '@/db'
import { useT } from '@/i18n'
import { buildMeal, ITEM_MACROS, itemFromFood, lastUsedGrams, logItems, MEAL_TYPES, mealTypeForTime, scaleItem, sumItemMicros, sumItems, type MealType } from '@/services/mealService'
import { formatMicronutrient, MICRONUTRIENT_KEYS } from '@/services/micronutrientTargetService'
import type { Food, Meal, MealItem } from '@/types'
import { foodName } from '@/utils/foodName'

type MealQuickEditorModalProps = {
  open: boolean
  meal?: Meal | null
  /** The day of a new meal; the selected day when left out. */
  date?: string
  mealType?: MealType
  onClose: () => void
}

export function MealQuickEditorModal({ open, ...props }: MealQuickEditorModalProps) {
  // Mounted while open, so that every opening starts from the stored meal.
  return open ? <Editor key={props.meal?.id ?? 'new'} {...props} /> : null
}

type Row = {
  key: string
  /** What another amount is calculated from. */
  base: MealItem
  item: MealItem
  amount: string
  /** Values typed in the details, kept as text while typing. */
  typed: Partial<Record<(typeof ITEM_MACROS)[number], string>>
}

const toRow = (item: MealItem): Row => ({
  key: crypto.randomUUID(),
  base: item,
  item,
  amount: item.kind === 'food' ? String(item.amountInGrams) : '',
  typed: {},
})

const validAmount = (row: Row) => row.item.kind === 'quick' || (row.amount.trim() !== '' && Number(row.amount) > 0)

function Editor({ meal, date: initialDate, mealType: initialType, onClose }: Omit<MealQuickEditorModalProps, 'open'>) {
  const { t, locale } = useT()
  const selectedDay = useSelectedDay()
  const [date, setDate] = useState(meal?.date ?? initialDate ?? selectedDay.dateKey)
  const [mealType, setMealType] = useState<MealType>(meal?.mealType ?? initialType ?? mealTypeForTime())
  const [rows, setRows] = useState<Row[]>(() => meal?.items.map(toRow) ?? [])
  const [adding, setAdding] = useState<'food' | 'quick' | null>(meal ? null : 'food')
  const [showErrors, setShowErrors] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const snapshot = () => JSON.stringify([date, mealType, rows.map((row) => [row.item, row.amount, row.typed])])
  const [initial] = useState(snapshot)

  const foodIds = [...new Set(rows.map((row) => row.item.foodId))]
  const foods = useLiveQuery(() => db.foods.bulkGet(foodIds), [foodIds.join()], [] as Array<Food | undefined>)
  const foodById = new Map(foods.flatMap((food) => (food ? [[food.id, food] as const] : [])))
  const name = (item: MealItem) => {
    const food = foodById.get(item.foodId)
    return food ? foodName(food, locale) : item.name || t.log.deletedFood
  }

  const items = rows.map((row) => row.item)
  const totals = sumItems(items)
  const micros = sumItemMicros(items)

  const add = (...added: MealItem[]) => setRows((current) => [...current, ...added.map(toRow)])
  const change = (key: string, update: (row: Row) => Row) => setRows((current) => current.map((row) => (row.key === key ? update(row) : row)))

  async function addFood(food: Food) {
    const grams = (await lastUsedGrams(food.id)) ?? (food.servingSize > 0 ? food.servingSize : 100)
    add(itemFromFood(food, grams, locale))
  }

  function setAmount(key: string, amount: string) {
    change(key, (row) => {
      const grams = Number(amount)
      const item = grams > 0 ? scaleItem(row.base, grams, foodById.get(row.base.foodId)) : row.item
      return { ...row, amount, item, typed: {} }
    })
  }

  function setMacro(key: string, macro: (typeof ITEM_MACROS)[number], value: string) {
    change(key, (row) => {
      const number = Number(value)
      const item = Number.isFinite(number) && number >= 0 ? { ...row.item, [macro]: number } : row.item
      return { ...row, item, base: item, typed: { ...row.typed, [macro]: value } }
    })
  }

  const invalidMacro = (row: Row, macro: (typeof ITEM_MACROS)[number]) => {
    const text = row.typed[macro]
    return text !== undefined && !(text.trim() !== '' && Number(text) >= 0)
  }

  async function save() {
    setShowErrors(true)
    setSaveFailed(false)
    if (!date || rows.length === 0 || !rows.every(validAmount) || rows.some((row) => ITEM_MACROS.some((macro) => invalidMacro(row, macro)))) return

    try {
      if (meal) {
        await db.meals.put(buildMeal({ id: meal.id, date, mealType, items }, meal))
        showToast(t.common.mealSaved)
      } else {
        announceLogged(await logItems(date, mealType, items))
      }
      onClose()
    } catch {
      setSaveFailed(true)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      eyebrow={t.nutrition.mealLabel}
      title={meal ? t.nutrition.mealDetails : t.nutrition.addMealTitle}
      dirty={snapshot() !== initial}
      footer={
        <>
          {showErrors && rows.length === 0 ? <p role="alert" className="w-full text-xs text-danger">{t.log.emptyMeal}</p> : null}
          <DialogClose asChild><Button type="button" variant="secondary">{t.common.close}</Button></DialogClose>
          <Button type="button" onClick={() => void save()}>{t.nutrition.saveMeal}</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-medium text-ink-low">{t.log.day}</span>
          <TextInput type="date" value={date} aria-invalid={showErrors && !date} onChange={(event) => setDate(event.target.value)} />
          {showErrors && !date ? <span role="alert" className="mt-1 block text-xs text-danger">{t.log.dayError}</span> : null}
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-medium text-ink-low">{t.log.meal}</span>
          <SelectInput value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
            {MEAL_TYPES.map((type) => <option key={type} value={type}>{t.common.mealTypes[type]}</option>)}
          </SelectInput>
        </label>
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={adding === 'food' ? 'tonal' : 'secondary'} aria-expanded={adding === 'food'} onClick={() => setAdding(adding === 'food' ? null : 'food')}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.log.addFood}
          </Button>
          <Button type="button" size="sm" variant={adding === 'quick' ? 'tonal' : 'secondary'} aria-expanded={adding === 'quick'} onClick={() => setAdding(adding === 'quick' ? null : 'quick')}>
            <PencilLine className="h-4 w-4" aria-hidden="true" />
            {t.log.quickEntry}
          </Button>
        </div>
        {adding === 'food' ? (
          <FoodPicker
            onSelect={(food) => void addFood(food)}
            onSelectFavorite={(favorite) => void favoriteItems(favorite, locale).then((added) => add(...added))}
          />
        ) : null}
        {adding === 'quick' ? <QuickEntryForm submitLabel={t.log.addEntry} onAdd={(item) => { add(item); setAdding(null) }} /> : null}
      </div>

      <ul className="mt-4 space-y-2">
        {rows.map((row) => (
          <li key={row.key} className="rounded-lg border border-line bg-surface-0 p-3">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-medium text-ink-hi">{name(row.item)}</span>
              <span className="num shrink-0 text-xs">{Math.round(row.item.calories)} {t.common.kcal}</span>
              {row.item.kind === 'food' ? (
                <TextInput
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  className="w-20 shrink-0"
                  value={row.amount}
                  aria-label={t.log.amountFor.replace('{name}', name(row.item))}
                  aria-invalid={showErrors && !validAmount(row)}
                  onChange={(event) => setAmount(row.key, event.target.value)}
                />
              ) : null}
              <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label={t.log.removeNamed.replace('{name}', name(row.item))} onClick={() => setRows((current) => current.filter((entry) => entry.key !== row.key))}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {showErrors && !validAmount(row) ? <p role="alert" className="mt-1 text-xs text-danger">{t.log.amountError}</p> : null}
          </li>
        ))}
      </ul>

      {rows.length > 0 ? (
        <p className="num mt-3 font-medium text-ink-hi">
          {t.log.total}: {Math.round(totals.calories)} {t.common.kcal} · {t.common.protein} {Math.round(totals.protein)} g · {t.common.carbs} {Math.round(totals.carbs)} g · {t.common.fat} {Math.round(totals.fat)} g
        </p>
      ) : null}
      {saveFailed ? <Alert className="mt-3" variant="error">{t.log.saveFailed}</Alert> : null}

      {rows.length > 0 ? (
        <details className="mt-4 rounded-xl border border-line bg-surface-0 p-3">
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.12em] text-ink-low">{t.log.details}</summary>
          <div className="mt-3 space-y-3">
            {rows.map((row) => (
              <fieldset key={row.key}>
                <legend className="mb-1 text-xs font-medium text-ink-hi">{name(row.item)}</legend>
                <div className="grid grid-cols-4 gap-2">
                  {ITEM_MACROS.map((macro) => (
                    <label key={macro} className="min-w-0">
                      <span className="mb-1 block truncate text-[10px] text-ink-low">{t.common[macro]}</span>
                      <TextInput type="number" min={0} step="any" className="px-2" value={row.typed[macro] ?? String(row.item[macro])} aria-invalid={invalidMacro(row, macro)} onChange={(event) => setMacro(row.key, macro, event.target.value)} />
                      {invalidMacro(row, macro) ? <span role="alert" className="mt-1 block text-[10px] text-danger">{t.log.numberError}</span> : null}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
              {MICRONUTRIENT_KEYS.map((key) => (
                <div key={key} className="flex justify-between gap-2">
                  <dt className="text-ink-low">{key.replace(/(Mg|Mcg)$/, '').replace(/([A-Z])/g, ' $1').replace(/^./, (char) => char.toUpperCase())}</dt>
                  <dd className="num">{formatMicronutrient(micros[key], key)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
      ) : null}
    </Dialog>
  )
}
