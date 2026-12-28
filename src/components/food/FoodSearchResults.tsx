import { useT } from '@/i18n'
import type { Food } from '@/types'
import { FoodItemCard } from '@/components/food/FoodItemCard'

type FoodSearchResultsProps = {
  foods: Food[]
  emptyMessage?: string
  onSelect: (food: Food) => void
  onCache?: (food: Food) => void
  onDelete?: (food: Food) => void
  onLog?: (food: Food) => void
}

export function FoodSearchResults({ foods, emptyMessage, onSelect, onCache, onDelete, onLog }: FoodSearchResultsProps) {
  const { t } = useT()
  if (foods.length === 0) {
    return <p className="px-4 py-4 text-sm text-slate-600">{emptyMessage ?? t.food.noneFound}</p>
  }

  return (
    <div className="overflow-hidden rounded-md border border-slate-800">
      {foods.map((food) => <FoodItemCard key={food.id} food={food} onSelect={onSelect} onCache={onCache} onDelete={onDelete} onLog={onLog} />)}
    </div>
  )
}
