import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Pencil, Star, Trash2 } from 'lucide-react'
import { db } from '@/db'
import { MealMicronutrientSummary } from '@/components/nutrition/MealMicronutrientSummary'
import { useT } from '@/i18n'
import { foodName } from '@/utils/foodName'
import type { Food, Meal, Profile } from '@/types'

type MealLogCardProps = {
  meal: Meal
  profile?: Profile | null
  offsets?: { sodiumMg: number; potassiumMg: number }
  onEdit?: (meal: Meal) => void
  onDelete?: (mealId: string) => void
  onFavorite?: (meal: Meal) => void
  onUseInBalancer?: (meal: Meal) => void
}

export function MealLogCard({ meal, profile, offsets, onEdit, onDelete, onFavorite, onUseInBalancer }: MealLogCardProps) {
  const { t, locale, format, plural } = useT()
  const [itemsOpen, setItemsOpen] = useState(false)

  const foodIds = useMemo(() => [...new Set(meal.items.map((item) => item.foodId))], [meal.items])
  const foods = useLiveQuery(() => {
    if (foodIds.length === 0) return [] as Food[]
    return db.foods.where('id').anyOf(foodIds).toArray() as Promise<Food[]>
  }, [foodIds.join(',')], []) as Food[]

  const foodMap = useMemo(() => new Map((foods ?? []).map((food) => [food.id, food])), [foods])

  const count = plural(meal.items.length, t.log.items)
  const named = (template: string) => template.replace('{meal}', t.common.mealTypes[meal.mealType])
  const heading = (
    <>
      <span className="block text-sm font-medium text-ink-hi">{t.common.mealTypes[meal.mealType]}</span>
      <span className="mt-1 block text-[11px] text-ink-mid">{count}</span>
    </>
  )

  return (
    <div className="rounded-xl border border-line bg-surface-0 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          {onEdit ? (
            <button type="button" className="text-left" onClick={() => onEdit(meal)}>{heading}</button>
          ) : heading}
        </div>
        <div className="flex items-center gap-2">
          <span className="num text-xs text-ink-mid">{format.energy(meal.totalCalories)} kcal</span>
          {onFavorite ? (
            <button type="button" aria-label={named(t.nutrition.saveNamed)} onClick={() => onFavorite(meal)} className="rounded-md border border-line p-1.5 text-ink-mid transition hover:border-accent/40 hover:text-accent-text" title={t.common.saveToFavorites}>
              <Star className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {onUseInBalancer ? (
            <button type="button" aria-label={named(t.nutrition.balanceNamed)} onClick={() => onUseInBalancer(meal)} className="rounded-md border border-line p-1.5 text-ink-mid transition hover:border-accent/40 hover:text-accent-text" title={t.common.useInBalancer}>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {onEdit ? (
            <button type="button" aria-label={named(t.nutrition.editNamed)} onClick={() => onEdit(meal)} className="rounded-md border border-line p-1.5 text-ink-mid transition hover:border-accent/40 hover:text-accent-text" title={t.nutrition.editMeal}>
              <Pencil className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {onDelete ? (
            <button type="button" aria-label={named(t.nutrition.deleteNamed)} onClick={() => onDelete(meal.id)} className="rounded-md border border-line p-1.5 text-ink-mid transition hover:border-danger/40 hover:text-danger" title={t.nutrition.deleteMeal}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-3 grid gap-2 text-[11px] text-ink-mid sm:grid-cols-4">
        <div>
          <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-low">{t.common.protein}</span>
          <span className="num">{format.macro(meal.totalProtein)} g</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-low">{t.common.carbs}</span>
          <span className="num">{format.macro(meal.totalCarbs)} g</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-low">{t.common.fat}</span>
          <span className="num">{format.macro(meal.totalFat)} g</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-low">{t.common.items}</span>
          <span className="num">{meal.items.length}</span>
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-line bg-surface-1">
        <button
          type="button"
          onClick={() => setItemsOpen((value) => !value)}
          aria-expanded={itemsOpen}
          className="flex w-full items-center justify-between px-3 py-2 text-left text-[10px] font-medium uppercase tracking-[0.12em] text-ink-low"
        >
          <span>{t.common.items}</span>
          <span className="text-base leading-none text-ink-mid">{itemsOpen ? '−' : '+'}</span>
        </button>

        {itemsOpen ? (
          <div className="space-y-2 border-t border-line p-3">
            {meal.items.map((item, index) => {
              const food = foodMap.get(item.foodId)
              return (
                <div key={`${item.foodId}-${index}`} className="rounded-md border border-line bg-surface-0 p-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-ink-hi">{food ? foodName(food, locale) : item.name || t.log.deletedFood}</span>
                    {item.kind === 'quick' ? null : <span className="num text-[11px] text-ink-mid">{format.macro(item.amountInGrams)} g</span>}
                  </div>
                  <div className="mt-2 grid gap-1 text-[11px] text-ink-mid sm:grid-cols-4">
                    <span>kcal {format.energy(item.calories)}</span>
                    <span>{t.common.macroShort.protein} {format.macro(item.protein)}</span>
                    <span>{t.common.macroShort.carbs} {format.macro(item.carbs)}</span>
                    <span>{t.common.macroShort.fat} {format.macro(item.fat)}</span>
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}
      </div>

      <MealMicronutrientSummary meal={meal} profile={profile} offsets={offsets} compact />
    </div>
  )
}
