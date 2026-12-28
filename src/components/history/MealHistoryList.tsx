import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { HistoryList, type HistoryRange } from '@/components/history/HistoryList'
import { MealQuickEditorModal } from '@/components/nutrition/MealQuickEditorModal'
import { db } from '@/db'
import { useT } from '@/i18n'
import { deleteWithUndo } from '@/services/deleteWithUndo'
import type { Meal } from '@/types'
import { parseDateKey } from '@/utils/dates'

export function MealHistoryList({ days }: { days: HistoryRange }) {
  const { t, locale, formatNumber } = useT()
  const meals = useLiveQuery(() => db.meals.toArray(), [], [])
  // `null` is a new meal, `undefined` closes the editor.
  const [editing, setEditing] = useState<Meal | null | undefined>(undefined)

  return (
    <>
      <HistoryList
        title={t.history.meals}
        entries={meals}
        days={days}
        dateOf={(meal) => meal.date}
        describe={(meal) => ({
          name: `${t.common.mealTypes[meal.mealType]} · ${parseDateKey(meal.date).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}`,
          detail: `${formatNumber(Math.round(meal.totalCalories))} ${t.common.kcal} · ${meal.items.length === 1 ? t.log.oneItem : t.log.manyItems.replace('{count}', String(meal.items.length))}`,
        })}
        onOpen={setEditing}
        onDelete={(meal) => void deleteWithUndo(db.meals, meal, t.common.mealTypes[meal.mealType])}
        onAdd={() => setEditing(null)}
        addLabel={t.history.addMeal}
        emptyText={t.history.noMeals}
      />
      <MealQuickEditorModal open={editing !== undefined} meal={editing} onClose={() => setEditing(undefined)} />
    </>
  )
}
