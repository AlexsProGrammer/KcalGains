import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarRange, ChefHat, Lock, Plus, RefreshCw, Star, Unlock, WandSparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { hiddenSummary } from '@/components/food/hiddenSummary'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, SelectInput } from '@/components/ui/field'
import { db } from '@/db'
import { balancedItems, commitBalancedMealToLog } from '@/hooks/useMealLogger'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { announceLogged, formatDay } from '@/components/log/announceLogged'
import { FoodPicker } from '@/components/log/FoodPicker'
import { SaveFavoriteDialog } from '@/components/nutrition/SaveFavoriteDialog'
import { Dialog } from '@/components/ui/dialog'
import { buildMeal } from '@/services/mealService'
import { CompleteProfileCard } from '@/components/targets/CompleteProfileCard'
import { useDaySummary } from '@/hooks/useDaySummary'
import { useProfile } from '@/hooks/useProfile'
import { filterFoodsByProfile } from '@/services/foodFilterService'
import { calculateMealMicrosFromItems, getMicronutrientProgress, MICRONUTRIENT_KEYS, resolveMicronutrientTargets } from '@/services/micronutrientTargetService'
import { mergePlannedMeals, planDay, readPersistedPlannerPlan, suggestMeal, replaceFood, writePersistedPlannerPlan, type MealType, type PlannedMeal } from '@/services/mealPlannerService'
import { foodName } from '@/utils/foodName'
import type { Food, Meal } from '@/types'

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

type PantryFilter = 'all' | 'custom'

export function AutoMealPlanner() {
  const { t, locale } = useT()
  const PANTRY_FILTERS = [
    { value: 'all', label: t.common.wholeLibrary },
    { value: 'custom', label: t.common.myPantry },
  ] as const
  const navigate = useNavigate()
  const { profile } = useProfile()
  const allFoods = useLiveQuery(() => db.foods.toArray(), [], [])
  const { dateKey, isToday } = useSelectedDay()
  const summary = useDaySummary(dateKey)
  const [favoriteSource, setFavoriteSource] = useState<Meal | null>(null)
  const [swapping, setSwapping] = useState<{ mealType: MealType; foodId: string } | null>(null)
  const [pantryFilter, setPantryFilter] = useState<PantryFilter>('all')
  const [mealType, setMealType] = useState<MealType>('lunch')
  const [plan, setPlan] = useState<PlannedMeal[]>(() => readPersistedPlannerPlan())
  const [error, setError] = useState<string | null>(null)
  const [expandedMeals, setExpandedMeals] = useState<Record<string, boolean>>({})
  const [budgetEnabled, setBudgetEnabled] = useState(true)

  useEffect(() => {
    writePersistedPlannerPlan(plan)
  }, [plan])

  const pool = useMemo(
    () => (pantryFilter === 'custom' ? allFoods.filter((food) => food.isCustom) : allFoods),
    [allFoods, pantryFilter],
  )
  const { filtered: foods, hidden } = useMemo(() => filterFoodsByProfile(pool, profile), [pool, profile])
  const foodNames = useMemo(() => new Map(allFoods.map((food) => [food.id, foodName(food, locale)])), [allFoods, locale])

  // A saved plan may predate the current allergies, so it is checked again.
  const safePlan = useMemo(() => {
    const safe = new Set(filterFoodsByProfile(allFoods, profile).filtered.map((food) => food.id))
    return plan.filter((meal) => meal.result.solution.every((item) => item.grams <= 0 || safe.has(item.foodId)))
  }, [allFoods, plan, profile])
  const excludedMeals = allFoods.length > 0 ? plan.length - safePlan.length : 0

  const dailyTargets = summary.status === 'ready' ? summary.target : { calories: 0, protein: 0, carbs: 0, fat: 0 }
  const microTargets = resolveMicronutrientTargets(profile, summary.status === 'ready' ? summary.training ?? undefined : undefined)
  const budgetCap = profile?.budgetPerDay ?? 15
  const effectiveBudget = budgetEnabled ? budgetCap : undefined

  function reset(next: PlannedMeal[], emptyMessage: string) {
    if (next.length === 0) {
      setError(emptyMessage)
      setPlan([])
      return
    }
    setError(null)
    setPlan(next)
  }

  function handleSuggest() {
    const suggestion = suggestMeal(foods, dailyTargets, mealType, Math.random, effectiveBudget)
    if (!suggestion) {
      reset([], 'Not enough foods to build a meal. Add more to your library.')
      return
    }

    const merged = mergePlannedMeals(safePlan, [{ ...suggestion, locked: false }])
    reset(merged, 'Not enough foods to build a meal. Add more to your library.')
  }

  function handlePlanDay() {
    const result = planDay(foods, dailyTargets, ['breakfast', 'lunch', 'dinner', 'snack'], Math.random, effectiveBudget)
    const merged = mergePlannedMeals(safePlan, result.meals)
    reset(merged, 'Not enough foods to plan a day. Add more to your library.')
  }

  function toggleMealLock(mealTypeKey: MealType) {
    setPlan((current) => current.map((entry) => entry.mealType === mealTypeKey ? { ...entry, locked: !entry.locked } : entry))
  }

  async function favouriteMeal(planned: PlannedMeal) {
    setFavoriteSource(buildMeal({ date: dateKey, mealType: planned.mealType, items: await balancedItems(planned.result) }))
  }

  function swapFood(food: Food) {
    const planned = plan.find((entry) => entry.mealType === swapping?.mealType)
    if (!planned || !swapping) return
    const next = replaceFood(planned, swapping.foodId, food, effectiveBudget)
    setSwapping(null)
    if (!next) return setError(t.log.swapFailed)
    setError(null)
    setPlan((current) => current.map((entry) => (entry.mealType === next.mealType ? next : entry)))
  }

  function loadMealIntoBalancer(planned: PlannedMeal) {
    const template = {
      targetMealType: planned.mealType,
      items: planned.result.solution.filter((item) => item.grams > 0).map((item) => ({
        foodId: item.foodId,
        amountInGrams: item.grams,
        calories: item.computedCalories,
        protein: item.computedProtein,
        carbs: item.computedCarbs,
        fat: item.computedFat,
      })),
    }

    window.sessionStorage.setItem('kcalgains.balancerTemplate', JSON.stringify(template))
    navigate('/nutrition?tab=balance', { replace: true })
  }

  async function logPlannedMeal(planned: PlannedMeal) {
    try {
      announceLogged(await commitBalancedMealToLog(planned.result, planned.mealType, dateKey))
    } catch {
      setError(t.planner.couldNotLog)
    }
  }

  async function logAll() {
    const logged = []
    try {
      for (const planned of safePlan) logged.push(await commitBalancedMealToLog(planned.result, planned.mealType, dateKey))
    } catch {
      setError(t.planner.couldNotLog)
    }
    announceLogged(logged)
  }

  if (summary.status === 'loading') return null
  if (summary.status === 'no-profile') return <CompleteProfileCard />

  return (
    <Card>
      <CardHeader icon={<ChefHat />} title={t.planner.title} />
      <CardContent className="space-y-4">
        {isToday ? null : <p className="text-xs text-warning">{t.log.day}: {formatDay(dateKey, locale)}</p>}
        <p className="text-sm text-slate-400">
          {t.planner.description
            .replace('{calories}', String(Math.round(dailyTargets.calories)))
            .replace('{protein}', String(Math.round(dailyTargets.protein)))
            .replace('{source}', summary.source === 'goal' ? t.common.byGoal : t.common.byManual)}
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t.common.foodPool}>
            <SelectInput value={pantryFilter} onChange={(event) => setPantryFilter(event.target.value as PantryFilter)}>
              {PANTRY_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t.common.mealToSuggest}>
            <SelectInput value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
              {MEAL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-950/50 p-3 text-sm text-slate-300">
          <div>
            <div className="text-xs uppercase tracking-wide text-slate-500">{t.common.budgetCap}</div>
            <div className="mt-1 text-slate-200">€{budgetCap.toFixed(2)} / day</div>
          </div>
          <button
            type="button"
            onClick={() => setBudgetEnabled((value) => !value)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${budgetEnabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-200'}`}
          >
            {budgetEnabled ? t.common.enable : t.common.disable}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={handleSuggest} disabled={foods.length < 2}>
            <ChefHat className="mr-2 h-4 w-4" />
            {t.common.suggestMeal}
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={handlePlanDay} disabled={foods.length < 2}>
            <CalendarRange className="mr-2 h-4 w-4" />
            {t.common.planDay}
          </Button>
          {safePlan.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => (safePlan.length > 1 ? handlePlanDay() : handleSuggest())}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              {t.common.regenerate}
            </Button>
          ) : null}
        </div>

        {hidden.length > 0 ? <p className="text-xs text-slate-500">{hiddenSummary(t, hidden)}</p> : null}
        {excludedMeals > 0 ? <Alert variant="warning">{t.planner.excludedMeals.replace('{count}', String(excludedMeals))}</Alert> : null}
        {error ? <Alert variant="warning">{error}</Alert> : null}
        

        {safePlan.map((planned) => {
          const mealFoods = planned.result.solution
            .map((item) => ({ foodId: item.foodId, grams: item.grams, food: allFoods.find((food) => food.id === item.foodId) }))
            .filter((entry) => entry.food)
          const allergens = Array.from(new Set(mealFoods.flatMap(({ food }) => food?.allergenTags ?? [])))
          const micros = calculateMealMicrosFromItems(
            mealFoods.map(({ food, grams }) => ({ amountInGrams: grams, food: food ?? undefined })),
          )
          const isExpanded = expandedMeals[planned.mealType] ?? false

          return (
            <div key={planned.mealType} className="rounded-md border border-slate-800 bg-slate-950 p-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold capitalize text-slate-100">{planned.mealType}</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleMealLock(planned.mealType)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-700 px-2 py-1 text-[10px] uppercase tracking-wide text-slate-300"
                  >
                    {planned.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    {planned.locked ? t.common.locked : t.common.lock}
                  </button>
                  <span className="text-xs text-slate-500">
                    {Math.round(planned.result.totalMacros.calories)} / {planned.targets.calories} kcal
                  </span>
                </div>
              </div>

              <ul className="mt-2 space-y-1 text-sm text-slate-300">
                {planned.result.solution
                  .filter((item) => item.grams > 0)
                  .map((item) => (
                    <li key={item.foodId} className="flex justify-between gap-3">
                      <span>{foodNames.get(item.foodId) ?? item.foodId}</span>
                      <span className="flex items-center gap-2">
                        <span className="text-slate-500">{Math.round(item.grams)} g</span>
                        <button type="button" className="text-xs font-medium text-accent-text" aria-label={t.log.replaceFood.replace('{name}', foodNames.get(item.foodId) ?? item.foodId)} onClick={() => setSwapping({ mealType: planned.mealType, foodId: item.foodId })}>{t.log.swap}</button>
                      </span>
                    </li>
                  ))}
              </ul>

              <div className="mt-2 space-y-1 rounded-md border border-slate-800 bg-slate-950/60 p-2 text-[11px] text-slate-300">
                <div className="flex items-center justify-between"><span>{t.common.price}</span><strong className="text-emerald-300">€{planned.result.totalCost.toFixed(2)}</strong></div>
                <div className="flex items-center justify-between"><span>{t.common.budget}</span><strong>{`€${planned.result.totalCost.toFixed(2)} / €${budgetCap.toFixed(2)}`}</strong></div>
                <div className="flex items-center justify-between"><span>{t.common.allergens}</span><span className="text-right text-amber-300">{allergens.length > 0 ? allergens.map((tag) => t.allergen[tag]).join(', ') : t.common.none}</span></div>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                P {Math.round(planned.result.totalMacros.protein)} g · C {Math.round(planned.result.totalMacros.carbs)} g · F{' '}
                {Math.round(planned.result.totalMacros.fat)} g
              </p>

              <div className="mt-3 rounded-md border border-slate-800 bg-slate-950/50 p-3">
                <button type="button" className="flex w-full items-center justify-between text-left text-[10px] font-medium uppercase tracking-[0.12em] text-slate-300" onClick={() => setExpandedMeals((current) => ({ ...current, [planned.mealType]: !isExpanded }))}>
                  <span>{t.nutrition.micros}</span>
                  <span>{isExpanded ? '−' : '+'}</span>
                </button>
                {isExpanded ? (
                  <div className="mt-3 space-y-2">
                    {MICRONUTRIENT_KEYS.filter((key) => microTargets[key] > 0).map((key) => {
                      const target = microTargets[key]
                      const value = micros[key] ?? 0
                      const percent = getMicronutrientProgress(value, target)
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400"><span>{key === 'sodiumMg' ? 'Sodium' : key === 'potassiumMg' ? 'Potassium' : key === 'magnesiumMg' ? 'Magnesium' : key === 'calciumMg' ? 'Calcium' : key === 'zincMg' ? 'Zinc' : key === 'ironMg' ? 'Iron' : key === 'seleniumMcg' ? 'Selenium' : key === 'vitaminDMcg' ? 'Vitamin D' : key === 'vitaminB6Mg' ? 'Vitamin B6' : key === 'vitaminB12Mcg' ? 'Vitamin B12' : 'Vitamin C'}</span><span>{value.toFixed(0)}/{target.toFixed(0)}</span></div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${Math.min(100, percent)}%` }} /></div>
                        </div>
                      )
                    })}
                  </div>
                ) : null}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={() => void logPlannedMeal(planned)}>
                  <Plus className="mr-2 h-4 w-4" />
                  {t.common.logThisMeal}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => void favouriteMeal(planned)}>
                  <Star className="mr-2 h-4 w-4" />
                  {t.common.savedToFavorites}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => loadMealIntoBalancer(planned)}>
                  <WandSparkles className="mr-2 h-4 w-4" />
                  {t.common.useInBalancer}
                </Button>
              </div>
            </div>
          )
        })}

        {safePlan.length > 1 ? (
          <Button type="button" size="sm" onClick={() => void logAll()}>
            <Plus className="mr-2 h-4 w-4" />
            Log all {safePlan.length} meals
          </Button>
        ) : null}
      </CardContent>
      {favoriteSource ? <SaveFavoriteDialog meal={favoriteSource} onClose={() => setFavoriteSource(null)} /> : null}
      {swapping ? (
        <Dialog open onClose={() => setSwapping(null)} title={t.log.replaceFood.replace('{name}', foodNames.get(swapping.foodId) ?? '')}>
          <FoodPicker filterMode="suggest" onSelect={swapFood} />
        </Dialog>
      ) : null}
    </Card>
  )
}
