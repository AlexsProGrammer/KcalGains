import type { MacroTarget } from '@/types/balancer.types'
import type { TargetField } from '@/services/balancerValidation'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'

type Props = { targets: MacroTarget; errors: TargetField[]; onChange: (updates: Partial<MacroTarget>) => void }
const fields = ['calories', 'protein', 'carbs', 'fat'] as const
const inputStyles = 'min-h-[44px] w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none focus:border-emerald-400 aria-[invalid=true]:border-danger'
const shown = (value: number) => (Number.isNaN(value) ? '' : value)
const read = (value: string) => (value === '' ? Number.NaN : Number(value))

export function MacroTargetControls({ targets, errors, onChange }: Props) {
  const { t } = useT()
  const budgetEnabled = targets.maxBudget !== undefined
  const error = (field: TargetField) => (errors.includes(field) ? <span role="alert" className="mt-1 block text-xs text-danger">{t.balancer.targetInvalid}</span> : null)

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {fields.map((field) => (
          <label key={field}>
            <span className="mb-1 block text-xs font-medium text-slate-400">{t.common[field]}</span>
            <input type="number" min="0" step="any" value={shown(targets[field])} aria-invalid={errors.includes(field)} onChange={(event) => onChange({ [field]: read(event.target.value) })} className={inputStyles} />
            {error(field)}
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="max-w-xs flex-1">
          <span className="mb-1 block text-xs font-medium text-slate-400">{t.common.priority}</span>
          <select value={targets.priority} onChange={(event) => onChange({ priority: event.target.value as MacroTarget['priority'] })} className={inputStyles}>
            <option value="balanced">{t.common.balanced}</option>
            <option value="protein-first">{t.common.proteinFirst}</option>
            <option value="exact-calories">{t.common.exactCalories}</option>
          </select>
        </label>
        <label className="flex min-h-[44px] items-center gap-2 text-xs text-slate-300">
          <input type="checkbox" checked={budgetEnabled} onChange={(event) => onChange({ maxBudget: event.target.checked ? 5 : undefined })} className="h-5 w-5 accent-emerald-400" />
          {t.planner.useBudget}
        </label>
        {budgetEnabled ? (
          <label className="max-w-[180px] flex-1">
            <span className="mb-1 block text-xs font-medium text-slate-400">{t.balancer.mealBudget}</span>
            <input type="number" min="0" step="0.5" value={shown(targets.maxBudget!)} aria-invalid={errors.includes('maxBudget')} onChange={(event) => onChange({ maxBudget: read(event.target.value) })} className={inputStyles} />
            {error('maxBudget')}
          </label>
        ) : null}
        <Button type="button" size="sm" variant="secondary" onClick={() => onChange({ calories: 300, protein: 30, carbs: 25, fat: 10 })}>{t.common.highProteinSnack}</Button>
      </div>
    </div>
  )
}
