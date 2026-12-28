import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CustomFoodForm } from '@/components/food/CustomFoodForm'
import { db } from '@/db'
import { useT } from '@/i18n'
import { cacheFoodFromOpenFoodFacts } from '@/services/openFoodFactsService'
import type { Food } from '@/types'
import { foodName } from '@/utils/foodName'
import { calculateFoodMacros } from '@/utils/macroCalculations'
import { Dialog, DialogClose } from '@/components/ui/dialog'

type FoodDetailModalProps = {
  food: Food | null
  onClose: () => void
  onSaved: (food: Food) => void
  onDelete?: (food: Food) => void
  onLog?: (food: Food) => void
}

export function FoodDetailModal({ food: selected, onClose, onSaved, onDelete, onLog }: FoodDetailModalProps) {
  const { t, locale, format } = useT()
  const [grams, setGrams] = useState(100)
  const [isEditing, setIsEditing] = useState(false)
  const [isDirty, setIsDirty] = useState(false)

  // `null` once the database has answered that the food is not in the library.
  const stored = useLiveQuery(async () => (selected ? (await db.foods.get(selected.id)) ?? null : null), [selected?.id])

  if (!selected) return null
  const food = stored ?? selected
  const name = foodName(food, locale)
  const amounts = calculateFoodMacros(food, grams)
  const currency = food.currency ?? 'EUR'
  const nutrientEntries = [
    { label: t.common.calories, value: amounts.calories, unit: t.common.kcal },
    { label: t.common.protein, value: amounts.protein, unit: t.common.grams },
    { label: t.common.carbs, value: amounts.carbs, unit: t.common.grams },
    { label: t.common.fat, value: amounts.fat, unit: t.common.grams },
  ]

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={food.isCustom ? t.food.localFood : t.food.foodDetail}
      title={name}
      dirty={isEditing && isDirty}
      footer={isEditing ? null : (
        <>
          {onDelete && stored ? (
            <button type="button" className="mr-auto text-sm font-medium text-danger underline underline-offset-4" onClick={() => onDelete(food)}>
              {t.food.deleteFromDb}
            </button>
          ) : null}
          <DialogClose asChild><Button type="button" variant="ghost">{t.common.close}</Button></DialogClose>
          <Button type="button" variant={onLog ? 'secondary' : 'primary'} onClick={() => setIsEditing(true)}>{t.common.edit}</Button>
          {onLog ? <Button type="button" onClick={() => onLog(food)}>{t.log.logFood}</Button> : null}
        </>
      )}
    >
        {isEditing ? <CustomFoodForm stickyActions initialFood={food} onDirtyChange={setIsDirty} onSaved={(savedFood) => { onSaved(savedFood); setIsEditing(false) }} onCancel={() => setIsEditing(false)} /> : <>
          {food.brand ? <p className="mt-1 text-sm text-slate-500">{food.brand}</p> : null}
          <div className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {nutrientEntries.map(({ label, value, unit }) => <div key={label} className="rounded-md border border-slate-800 bg-slate-950/60 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold text-slate-100">{(unit === t.common.kcal ? format.energy : format.macro)(Number(value))} {unit}</p></div>)}
          </div>
          <p className="mt-3 text-sm text-amber-300">
            {food.allergenTags.length > 0 ? `${t.common.allergens}: ${food.allergenTags.map((tag) => t.allergen[tag]).join(', ')}` : null}
            {food.allergenTags.length > 0 && food.allergenStatus === 'unknown' ? ' · ' : null}
            {food.allergenStatus === 'unknown' ? t.food.allergensUnknown : null}
          </p>
          {(food.price !== undefined || food.costPer100g !== undefined || food.notes) ? (
            <div className="mt-5 rounded-md border border-slate-800 bg-slate-950/60 p-3 text-sm text-slate-300">
              <p className="text-xs uppercase tracking-wide text-slate-500">{t.food.metadata}</p>
              <div className="mt-2 space-y-2">
                {food.price !== undefined ? <p>{t.common.price}: {format.price(food.price, currency)}</p> : null}
                {food.costPer100g !== undefined ? <p>{t.common.costPer100g}: {format.price(food.costPer100g, currency)}</p> : null}
                {food.notes ? <p>{t.common.notes}: {food.notes}</p> : null}
              </div>
            </div>
          ) : null}
          {stored === null ? <Button type="button" className="mt-5 w-full" onClick={() => void cacheFoodFromOpenFoodFacts(selected)}>{t.barcode.addToLibrary}</Button> : null}
          <label className="mt-5 block text-sm text-slate-300">{t.food.amountLabel.replace('{grams}', format.macro(grams))}<input type="range" min="1" max="500" value={grams} onChange={(event) => setGrams(Number(event.target.value))} className="mt-2 w-full accent-emerald-400" /></label>
        </>}
    </Dialog>
  )
}
