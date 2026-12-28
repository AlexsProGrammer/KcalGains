import { Database, Globe2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import type { Food } from '@/types'
import { foodName } from '@/utils/foodName'

type FoodItemCardProps = {
  food: Food
  onSelect: (food: Food) => void
  onCache?: (food: Food) => void
  onDelete?: (food: Food) => void
  onLog?: (food: Food) => void
}

export function FoodItemCard({ food, onSelect, onCache, onDelete, onLog }: FoodItemCardProps) {
  const { t, locale, format } = useT()
  const currency = food.currency ?? 'EUR'
  const allergenSummary = food.allergenTags.map((tag) => t.allergen[tag]).join(', ')

  return (
    <article className="flex flex-col gap-3 border-b border-slate-800 px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <button type="button" className="min-w-0 text-left" onClick={() => onSelect(food)}>
        <div className="flex items-center gap-2">
          {food.isCustom ? <Database className="h-3.5 w-3.5 text-emerald-400" aria-label={t.food.localFood} /> : <Globe2 className="h-3.5 w-3.5 text-sky-400" aria-label={t.food.externalFood} />}
          <h3 className="truncate font-medium text-slate-100">{foodName(food, locale)}</h3>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {food.brand ? <span>{food.brand}</span> : null}
          {(food.costPer100g ?? food.price) !== undefined ? (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-emerald-300">
              {food.costPer100g !== undefined ? `${format.price(food.costPer100g, currency)}/100 g` : format.price(food.price ?? 0, currency)}
            </span>
          ) : null}
          {allergenSummary ? (
            <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-amber-300">
              {t.common.allergens}: {allergenSummary}
            </span>
          ) : null}
          {food.allergenStatus === 'unknown' ? (
            <span className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-amber-300">{t.food.allergensUnknown}</span>
          ) : null}
        </div>
      </button>
      <div className="flex items-center gap-3 text-xs text-slate-400">
        <span>{format.energy(food.calories)} kcal</span>
        <span>{t.common.macroShort.protein} {format.macro(food.protein)} g</span>
        <span>{t.common.macroShort.carbs} {format.macro(food.carbs)} g</span>
        <span>{t.common.macroShort.fat} {format.macro(food.fat)} g</span>
        {onLog ? <Button type="button" size="sm" onClick={() => onLog(food)}>{t.log.log}</Button> : null}
        {onCache ? <Button type="button" size="sm" variant="secondary" onClick={() => onCache(food)}>{t.food.saveLocally}</Button> : null}
        {onDelete && food.isCustom ? <Button type="button" size="sm" variant="danger" onClick={() => onDelete(food)}>{t.common.delete}</Button> : null}
      </div>
    </article>
  )
}
