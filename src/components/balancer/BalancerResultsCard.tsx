import { Save } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import type { AllergenTag } from '@/types'
import { createEmptyMicronutrientTotals, getMicronutrientProgress, MICRONUTRIENT_KEYS, resolveMicronutrientTargets, type MicronutrientKey } from '@/services/micronutrientTargetService'
import type { Food } from '@/types'
import { costOfAmounts } from '@/services/mealCost'
import { costText } from '@/components/planner/costText'
import type { BalancerResult } from '@/types/balancer.types'

type Props = { result: BalancerResult; names: Map<string, string>; foods: Map<string, Food>; targets: { calories: number; protein: number; carbs: number; fat: number; maxBudget?: number }; onLog: (force?: boolean) => void; onFavorite?: () => void }
const MACROS = ['calories', 'protein', 'carbs', 'fat'] as const

export function BalancerResultsCard({ result, names, foods, targets, onLog, onFavorite }: Props) {
  const { t, locale, format } = useT()
  const [showMicros, setShowMicros] = useState(false)
  const [logAnyway, setLogAnyway] = useState(false)

  const allergenSummary = useMemo(() => {
    const set = new Set<AllergenTag>()
    for (const item of result.solution) {
      const food = foods.get(item.foodId)
      for (const tag of food?.allergenTags ?? []) set.add(tag)
    }
    return [...set]
  }, [foods, result.solution])

  const micros = useMemo(() => {
    const totals = createEmptyMicronutrientTotals()
    for (const item of result.solution) {
      const food = foods.get(item.foodId)
      if (!food?.micros) continue
      const scale = item.grams / 100
      for (const key of MICRONUTRIENT_KEYS) {
        totals[key] += (food.micros[key] ?? 0) * scale
      }
    }
    return totals
  }, [foods, result.solution])

  const price = costText(t, locale, costOfAmounts(result.solution, foods))
  const overBudget = targets.maxBudget !== undefined && result.totalCost > targets.maxBudget + 0.005
  const budgetStatus = targets.maxBudget !== undefined ? format.price(targets.maxBudget) : t.common.budgetOff

  return <div className="mt-5 border-t border-slate-800 pt-4"><div className="flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.balancer.solverResult}</h3><span className={`rounded-full px-2 py-1 text-xs ${result.status === 'feasible' ? 'bg-emerald-400/10 text-emerald-300' : 'bg-amber-400/10 text-amber-300'}`}>{t.balancer.status[result.status]}</span></div><div className="mt-3 grid gap-2 sm:grid-cols-2">{result.solution.map((item) => <div key={item.foodId} className="rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2"><span className="text-sm text-slate-500">{names.get(item.foodId) ?? item.foodId}</span><strong className="ml-2 text-lg text-slate-100">{format.macro(item.grams)} g</strong></div>)}</div><div className="mt-3 space-y-2 rounded-md border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-300"><div className="flex items-center justify-between"><span>{t.balancer.mealPrice}</span><strong className="text-emerald-300">{price}</strong></div><div className="flex items-center justify-between"><span>{t.balancer.budget}</span><strong>{budgetStatus}</strong></div>{overBudget ? <p className="text-warning">{t.balancer.overBudget.replace('{budget}', format.price(targets.maxBudget!))}</p> : null}{allergenSummary.length > 0 ? <div className="flex items-center justify-between gap-3"><span>{t.balancer.allergens}</span><span className="text-right text-amber-300">{allergenSummary.map((tag) => t.allergen[tag]).join(', ')}</span></div> : <div className="flex items-center justify-between"><span>{t.balancer.allergens}</span><span className="text-slate-500">{t.balancer.none}</span></div>}</div><div className="mt-4 grid gap-3 sm:grid-cols-2">{MACROS.map((key) => { const label = t.common[key]; const shown = key === 'calories' ? format.energy : format.macro; const actual = result.totalMacros[key]; const target = targets[key]; const delta = actual - target; const tolerance = key === 'calories' ? 10 : 2; const percent = target > 0 ? Math.min(100, actual / target * 100) : 0; const healthy = Math.abs(delta) <= tolerance; return <div key={key}><div className={`flex justify-between text-xs ${healthy ? 'text-slate-500' : 'text-rose-300'}`}><span>{label}</span><span>{shown(actual)} / {shown(target)} ({format.signed(Number(shown === format.energy ? delta.toFixed(0) : delta.toFixed(1)))})</span></div><div className="mt-1 h-2 rounded-full bg-slate-800"><div className={`h-2 rounded-full ${healthy ? 'bg-emerald-400' : 'bg-rose-400'}`} style={{ width: `${percent}%` }} /></div></div> })}</div><div className="mt-3 rounded-md border border-slate-800 bg-slate-950/40 p-3"><button type="button" onClick={() => setShowMicros((value) => !value)} className="flex w-full items-center justify-between text-left text-[10px] font-medium uppercase tracking-[0.12em] text-slate-300"><span>{t.balancer.mealMicros}</span><span>{showMicros ? '−' : '+'}</span></button>{showMicros ? <div className="mt-3 space-y-2">{MICRONUTRIENT_KEYS.filter((key) => (resolveMicronutrientTargets()[key] ?? 0) > 0).map((key) => { const target = resolveMicronutrientTargets()[key]; const value = micros[key] ?? 0; const percent = getMicronutrientProgress(value, target); return <div key={key} className="space-y-1"><div className="flex items-center justify-between gap-2 text-[10px] text-slate-400"><span>{t.micro[key]}</span><span>{format.macro(value)}/{format.macro(target)}</span></div><div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${Math.min(100, percent)}%` }} /></div></div> })}</div> : null}</div><p className="mt-3 text-xs text-slate-500">{t.balancer.delta.replace('{protein}', format.macro(result.deviation.deltaProtein)).replace('{carbs}', format.macro(result.deviation.deltaCarbs)).replace('{fat}', format.macro(result.deviation.deltaFat))}</p><div className="mt-4 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-[11px] text-slate-300"><input type="checkbox" checked={logAnyway} onChange={(event) => setLogAnyway(event.target.checked)} className="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-emerald-400" />{t.common.logAnyway}</label><Button type="button" disabled={!logAnyway && result.status === 'infeasible'} onClick={() => onLog(logAnyway)}><Save className="mr-2 h-4 w-4" />{t.balancer.logThisMeal}</Button></div></div>
}
