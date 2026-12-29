import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { HistoryList, type HistoryRange } from '@/components/history/HistoryList'
import { MealQuickEditorModal } from '@/components/nutrition/MealQuickEditorModal'
import { db } from '@/db'
import { useT } from '@/i18n'
import { deleteWithUndo } from '@/services/deleteWithUndo'
import type { Meal } from '@/types'

export function MealHistoryList({ days }: { days: HistoryRange }) {
  const { t, format, plural } = useT()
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
          name: `${t.common.mealTypes[meal.mealType]} · ${format.date(meal.date, { weekday: 'short', day: 'numeric', month: 'short' })}`,
          detail: `${format.energy(meal.totalCalories)} ${t.common.kcal} · ${plural(meal.items.length, t.log.items)}`,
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
