import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CustomFoodForm } from '@/components/food/CustomFoodForm'
import { HistoryList, type HistoryRange } from '@/components/history/HistoryList'
import { Dialog } from '@/components/ui/dialog'
import { showToast } from '@/components/ui/toastStore'
import { db } from '@/db'
import { useT } from '@/i18n'
import { deleteWithUndo } from '@/services/deleteWithUndo'
import type { Food } from '@/types'
import { toDateKey } from '@/utils/dates'
import { foodName } from '@/utils/foodName'

/** The local day the food was created; old records without a readable date sort last. */
function createdDay(food: Food): string {
  const date = new Date(food.createdAt)
  return Number.isNaN(date.getTime()) ? '1970-01-01' : toDateKey(date)
}

export function FoodHistoryList({ days }: { days: HistoryRange }) {
  const { t, locale, formatNumber } = useT()
  // isCustom is a boolean, which IndexedDB cannot use as a key, so filter in memory.
  const foods = useLiveQuery(async () => (await db.foods.toArray()).filter((food) => food.isCustom), [], [])
  const [editing, setEditing] = useState<Food | null | undefined>(undefined)

  return (
    <>
      <HistoryList
        title={t.history.foods}
        entries={foods}
        days={days}
        dateOf={createdDay}
        describe={(food) => ({
          name: foodName(food, locale),
          detail: `${formatNumber(Math.round(food.calories))} ${t.common.kcal} ${t.food.per100g}`,
        })}
        onOpen={setEditing}
        onDelete={(food) => void deleteWithUndo(db.foods, food, foodName(food, locale))}
        onAdd={() => setEditing(null)}
        addLabel={t.history.addFood}
        emptyText={t.history.noFoods}
      />
      {editing !== undefined ? <FoodEditor food={editing ?? undefined} onClose={() => setEditing(undefined)} /> : null}
    </>
  )
}

function FoodEditor({ food, onClose }: { food?: Food; onClose: () => void }) {
  const { t, locale } = useT()
  const [dirty, setDirty] = useState(false)

  return (
    <Dialog open onClose={onClose} dirty={dirty} eyebrow={t.food.localFood} title={food ? foodName(food, locale) : t.history.addFood}>
      <CustomFoodForm
        stickyActions
        initialFood={food}
        onDirtyChange={setDirty}
        onCancel={onClose}
        onSaved={(saved) => {
          showToast((food ? t.food.updated : t.food.saved).replace('{name}', foodName(saved, locale)))
          onClose()
        }}
      />
    </Dialog>
  )
}
