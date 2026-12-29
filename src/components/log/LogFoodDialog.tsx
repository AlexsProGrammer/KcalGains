import { ArrowLeft, PencilLine } from 'lucide-react'
import { useState } from 'react'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { formatDay, logWithToast } from '@/components/log/announceLogged'
import { FoodPicker } from '@/components/log/FoodPicker'
import { LogFoodForm } from '@/components/log/LogFoodForm'
import { QuickEntryForm } from '@/components/log/QuickEntryForm'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { db } from '@/db'
import { repairMeal } from '@/db/mealMigrations'
import { useT } from '@/i18n'
import type { FavoriteMeal } from '@/services/favoritesService'
import { mealTypeForTime, type MealType } from '@/services/mealService'
import { foodName } from '@/utils/foodName'
import type { Food, Locale, MealItem } from '@/types'

/** A favorite's items with names, also for favorites saved by older versions. */
export async function favoriteItems(favorite: FavoriteMeal, locale: Locale): Promise<MealItem[]> {
  const foods = await db.foods.bulkGet(favorite.items.map((item) => item.foodId))
  const byId = new Map(foods.flatMap((food) => (food ? [[food.id, food] as const] : [])))
  return (repairMeal(favorite, byId, locale) as FavoriteMeal).items
}

type Props = {
  /** Starts at the amount of this food; otherwise at the picker. */
  food?: Food
  mealType?: MealType
  onClose: () => void
}

/** Picking and logging in one dialog, so that no dialogs stack. */
export function LogFoodDialog({ food: initialFood, mealType, onClose }: Props) {
  const { t, locale } = useT()
  const { dateKey, isToday } = useSelectedDay()
  const [food, setFood] = useState(initialFood)
  const [quick, setQuick] = useState(false)
  const target = mealType ?? mealTypeForTime()

  async function logAndClose(items: MealItem[], type: MealType) {
    if (await logWithToast(dateKey, type, items)) onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={isToday ? t.common.mealTypes[target] : `${t.common.mealTypes[target]} · ${formatDay(dateKey, locale)}`}
      title={food ? foodName(food, locale) : quick ? t.log.quickEntry : t.log.addFood}
    >
      {(food && !initialFood) || quick ? (
        <Button type="button" variant="ghost" size="sm" className="mb-3" onClick={() => { setFood(undefined); setQuick(false) }}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.log.back}
        </Button>
      ) : null}

      {food ? (
        <LogFoodForm food={food} mealType={target} onLogged={onClose} />
      ) : quick ? (
        <QuickEntryForm submitLabel={t.log.log} onAdd={(item) => void logAndClose([item], target)} />
      ) : (
        <div className="space-y-3">
          <FoodPicker
            onSelect={setFood}
            onSelectFavorite={(favorite) => void favoriteItems(favorite, locale).then((items) => logAndClose(items, mealType ?? favorite.mealType))}
          />
          <Button type="button" variant="ghost" size="sm" onClick={() => setQuick(true)}>
            <PencilLine className="h-4 w-4" aria-hidden="true" />
            {t.log.quickEntry}
          </Button>
        </div>
      )}
    </Dialog>
  )
}
