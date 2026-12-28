import { DecimalInput } from '@/components/ui/decimal-input'
import { Lock, LockOpen, Trash2 } from 'lucide-react'
import { useT } from '@/i18n'
import type { Food } from '@/types'
import { foodName } from '@/utils/foodName'
import type { IngredientConstraint } from '@/types/balancer.types'
import type { IngredientError } from '@/services/balancerValidation'

type Props = {
  food: Food
  constraint: IngredientConstraint
  /** The amount in the current result; locking keeps it. */
  calculatedGrams?: number
  error?: IngredientError
  onUpdate: (updates: Partial<Omit<IngredientConstraint, 'foodId'>>) => void
  onRemove: () => void
}

const inputStyles = 'min-h-8 w-full min-w-0 rounded border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100 aria-[invalid=true]:border-danger'

export function FoodConstraintRow({ food, constraint, calculatedGrams, error, onUpdate, onRemove }: Props) {
  const { t, locale } = useT()
  const name = foodName(food, locale)
  const locked = constraint.minGrams === constraint.maxGrams

  function toggleLock() {
    if (locked) return onUpdate({ minGrams: 0, maxGrams: 1000 })
    const grams = calculatedGrams ?? (constraint.minGrams || 0)
    onUpdate({ minGrams: grams, maxGrams: grams })
  }

  return (
    <div>
      <div className="grid grid-cols-[1fr_4.5rem_4.5rem_auto_auto] items-center gap-2 text-sm">
        <span className="truncate text-slate-300">{name}</span>
        <DecimalInput value={constraint.minGrams} aria-label={t.balancer.minGrams.replace('{name}', name)} aria-invalid={error === 'minAboveMax'} onValue={(minGrams) => onUpdate({ minGrams })} className={inputStyles} />
        <DecimalInput value={constraint.maxGrams} aria-label={t.balancer.maxGrams.replace('{name}', name)} aria-invalid={Boolean(error)} onValue={(maxGrams) => onUpdate({ maxGrams })} className={inputStyles} />
        <button type="button" onClick={toggleLock} aria-label={(locked ? t.balancer.unlockNamed : t.balancer.lockNamed).replace('{name}', name)} aria-pressed={locked} className="text-slate-400 hover:text-emerald-300">
          {locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
        </button>
        <button type="button" onClick={onRemove} aria-label={t.log.removeNamed.replace('{name}', name)} className="text-slate-500 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
      </div>
      {error ? <p role="alert" className="mt-1 text-xs text-danger">{t.balancer[error]}</p> : null}
    </div>
  )
}
