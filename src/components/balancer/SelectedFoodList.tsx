import { useT } from '@/i18n'
import type { Food } from '@/types'
import type { IngredientConstraint } from '@/types/balancer.types'
import type { IngredientError } from '@/services/balancerValidation'
import { FoodConstraintRow } from '@/components/balancer/FoodConstraintRow'

type Props = { foods: Food[]; constraints: IngredientConstraint[]; grams: Map<string, number>; errors: Record<string, IngredientError>; onUpdate: (foodId: string, updates: Partial<Omit<IngredientConstraint, 'foodId'>>) => void; onRemove: (foodId: string) => void }

export function SelectedFoodList({ foods, constraints, grams, errors, onUpdate, onRemove }: Props) {
  const { t } = useT()
  if (foods.length === 0) return <p className="mt-4 text-sm text-slate-600">{t.balancer.selectAtLeastOne}</p>
  return <div className="mt-4 space-y-2"><div className="grid grid-cols-[1fr_4.5rem_4.5rem_auto_auto] gap-2 text-xs uppercase tracking-wide text-slate-500"><span>{t.balancer.ingredient}</span><span>{t.balancer.minColumn}</span><span>{t.balancer.maxColumn}</span><span>{t.balancer.lockColumn}</span><span /></div>{foods.map((food) => { const constraint = constraints.find((item) => item.foodId === food.id); return constraint ? <FoodConstraintRow key={food.id} food={food} constraint={constraint} calculatedGrams={grams.get(food.id)} error={errors[food.id]} onUpdate={(updates) => onUpdate(food.id, updates)} onRemove={() => onRemove(food.id)} /> : null })}</div>
}
