import { useLiveQuery } from 'dexie-react-hooks'
import { Calculator, WandSparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { useT } from '@/i18n'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, SelectInput } from '@/components/ui/field'
import { db } from '@/db'
import { RemainingBasis } from '@/components/planner/RemainingBasis'
import { useDayData } from '@/hooks/useDaySummary'
import { summarizeDay } from '@/services/daySummaryService'
import { costOfMeals } from '@/services/mealCost'
import { MEAL_TYPES, mealTypeForTime, type MealType } from '@/services/mealItems'
import { MIN_PLANNABLE_KCAL, mealShare, openMealTypes, splitTargetsForMeal } from '@/services/mealPlannerService'
import { useMealBalancer } from '@/hooks/useMealBalancer'
import { useMealLogger } from '@/hooks/useMealLogger'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { announceLogged, announceSaveFailed, formatDay } from '@/components/log/announceLogged'
import { FoodPicker } from '@/components/log/FoodPicker'
import { useProfile } from '@/hooks/useProfile'
import { filterFoodsByProfile } from '@/services/foodFilterService'
import { readBalancerTemplateFromSession } from '@/services/favoritesService'
import { MacroTargetControls } from '@/components/balancer/MacroTargetControls'
import { OptimizationErrorAlert } from '@/components/balancer/OptimizationErrorAlert'
import { BalancerResultsCard } from '@/components/balancer/BalancerResultsCard'
import { SelectedFoodList } from '@/components/balancer/SelectedFoodList'
import type { Food } from '@/types'
import { foodName } from '@/utils/foodName'

export function BalancerContainer() {
  const { t, locale } = useT()
  const { profile: currentProfile } = useProfile()
  const foods = useLiveQuery(() => db.foods.orderBy('name').toArray(), [], [])
  const { dateKey, isToday } = useSelectedDay()
  const data = useDayData()
  const summary = data ? summarizeDay(data, dateKey) : undefined
  const ready = summary?.status === 'ready' ? summary : undefined
  const dayMeals = data?.mealsByDate.get(dateKey) ?? []
  const balancer = useMealBalancer()
  const { commitBalancedMealToLog } = useMealLogger()
  const [mealType, setMealType] = useState<MealType>(mealTypeForTime)
  const [proteinFocus, setProteinFocus] = useState(50)
  const [saving, setSaving] = useState(false)
  const filteredFoodPool = filterFoodsByProfile(foods, currentProfile)
  const names = new Map(balancer.selectedFoods.map((food) => [food.id, foodName(food, locale)]))
  const foodMap = new Map(foods.map((food) => [food.id, food]))
  const grams = new Map(balancer.result?.solution.map((item) => [item.foodId, item.grams]))

  const openTypes = openMealTypes(dayMeals.map((meal) => meal.mealType))
  const share = ready ? splitTargetsForMeal(ready.remaining, mealType, openTypes) : undefined
  const budgetRest = Math.max(0, (currentProfile?.budgetPerDay ?? 15) - costOfMeals(dayMeals, foodMap))
  const suggested = share ? { ...share, maxBudget: Number((budgetRest * mealShare(mealType, openTypes)).toFixed(2)) } : undefined
  const suggestedKey = JSON.stringify(suggested)

  useEffect(() => {
    if (!suggested) return
    // A budget that was switched off stays off.
    balancer.suggestTargets(suggested)
  }, [suggestedKey])

  useEffect(() => {
    const template = readBalancerTemplateFromSession()
    if (!template || !foods?.length) return

    for (const item of template.items) {
      const food = foods.find((entry) => entry.id === item.foodId)
      if (!food) continue

      if (!balancer.selectedFoods.some((entry) => entry.id === food.id)) {
        balancer.addFood(food)
      }

      balancer.updateConstraint(food.id, {
        minGrams: item.amountInGrams,
        maxGrams: item.amountInGrams,
      })
    }

    if (template.targetMealType) {
      setMealType(template.targetMealType)
    }

    window.sessionStorage.removeItem('kcalgains.balancerTemplate')
  }, [foods, balancer])

  const [removedCount, setRemovedCount] = useState(0)
  const safeIds = filteredFoodPool.filtered.map((food) => food.id).join()

  // Foods loaded from a template or selected before an allergy change are dropped.
  useEffect(() => {
    if (!foods.length) return
    const safe = new Set(safeIds.split(','))
    const unsafe = balancer.selectedFoods.find((food) => !safe.has(food.id))
    if (!unsafe) return
    balancer.removeFood(unsafe.id)
    setRemovedCount((count) => count + 1)
  }, [foods.length, safeIds, balancer.selectedFoods])

  function toggleFood(food: Food) {
    if (balancer.selectedFoods.some((selected) => selected.id === food.id)) balancer.removeFood(food.id)
    else if (balancer.selectedFoods.length < 8) balancer.addFood(food)
  }

  async function logMeal(force = false) {
    if (saving || !balancer.result || (!force && balancer.result.status === 'infeasible')) return
    setSaving(true)
    try {
      announceLogged(await commitBalancedMealToLog(balancer.result, mealType, dateKey))
    } catch (error) {
      announceSaveFailed(error)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader icon={<Calculator />} title={t.balancer.title} />
      <CardContent>
        <div className="mb-4 space-y-3">
          {isToday ? null : <p className="text-xs text-warning">{t.log.day}: {formatDay(dateKey, locale)}</p>}
          {ready ? <RemainingBasis summary={ready} /> : null}
          {ready && ready.remaining.calories < MIN_PLANNABLE_KCAL ? <Alert variant="success">{t.planner.reached}</Alert> : null}
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t.log.meal} className="min-w-40">
              <SelectInput value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
                {MEAL_TYPES.map((type) => <option key={type} value={type}>{t.common.mealTypes[type]}</option>)}
              </SelectInput>
            </Field>
            {suggested && balancer.hasTypedTargets ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => balancer.resetTargets(suggested)}>{t.balancer.useLeft}</Button>
            ) : null}
          </div>
        </div>
        <MacroTargetControls targets={balancer.targets} errors={balancer.check.targets} onChange={balancer.setTargets} />
        <div className="mt-4 flex flex-wrap items-end gap-3 rounded-md border border-emerald-400/20 bg-emerald-400/5 p-3">
          <div className="min-w-56 flex-1">
            <div className="flex justify-between text-xs text-slate-400"><span>{t.balancer.autoBalanceFocus}</span><span>{proteinFocus < 40 ? t.balancer.proteinAccuracy : proteinFocus > 60 ? t.balancer.calorieAccuracy : t.balancer.balanced}</span></div>
            <input type="range" min="0" max="100" value={proteinFocus} aria-label={t.balancer.autoBalanceFocus} onChange={(event) => setProteinFocus(Number(event.target.value))} className="mt-2 w-full accent-emerald-400" />
            <div className="flex justify-between text-[11px] text-slate-500"><span>{t.balancer.proteinTag}</span><span>{t.balancer.caloriesTag}</span></div>
          </div>
          <Button type="button" onClick={() => balancer.autoBalance(proteinFocus)} disabled={!balancer.check.input}><WandSparkles className="mr-2 h-4 w-4" />{t.balancer.autoBalance}</Button>
        </div>
        <div className="mt-5 space-y-2 border-t border-line pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-low">{t.balancer.foodPool} ({balancer.selectedFoods.length}/8)</h3>
          <FoodPicker filterMode="suggest" selectedIds={balancer.selectedFoods.map((food) => food.id)} full={balancer.selectedFoods.length >= 8} onSelect={toggleFood} />
        </div>
        {removedCount > 0 ? <Alert className="mt-3" variant="warning">{t.balancer.removedFoods.replace('{count}', String(removedCount))}</Alert> : null}
        {balancer.check.tooMany ? <Alert className="mt-3" variant="warning">{t.balancer.tooMany}</Alert> : null}
        <SelectedFoodList foods={balancer.selectedFoods} constraints={balancer.constraints} grams={grams} errors={balancer.check.ingredients} onUpdate={balancer.updateConstraint} onRemove={balancer.removeFood} />
        {balancer.result ? (
          <>
            <OptimizationErrorAlert result={balancer.result} />
            <BalancerResultsCard result={balancer.result} names={names} foods={foodMap} targets={balancer.targets} onLog={(force) => void logMeal(force)} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
