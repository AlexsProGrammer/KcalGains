import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarRange, ChefHat, Lock, Plus, RefreshCw, Star, Unlock, WandSparkles } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { hiddenSummary } from '@/components/food/hiddenSummary'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, SelectInput } from '@/components/ui/field'
import { db } from '@/db'
import { balancedItems } from '@/hooks/useMealLogger'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { announceLogged, announceSaveFailed, formatDay } from '@/components/log/announceLogged'
import { FoodPicker } from '@/components/log/FoodPicker'
import { SaveFavoriteDialog } from '@/components/nutrition/SaveFavoriteDialog'
import { Dialog } from '@/components/ui/dialog'
import { buildMeal, logNewMeals } from '@/services/mealService'
import { CompleteProfileCard } from '@/components/targets/CompleteProfileCard'
import { costText } from '@/components/planner/costText'
import { RemainingBasis } from '@/components/planner/RemainingBasis'
import { useDayData } from '@/hooks/useDaySummary'
import { summarizeDay } from '@/services/daySummaryService'
import { costOfAmounts, costOfMeals } from '@/services/mealCost'
import { readPlannerPlan, writePlannerPlan, type PlannerPlan } from '@/services/plannerStorage'
import { useProfile } from '@/hooks/useProfile'
import { filterFoodsByProfile } from '@/services/foodFilterService'
import { calculateMealMicrosFromItems, getMicronutrientProgress, MICRONUTRIENT_KEYS, resolveMicronutrientTargets } from '@/services/micronutrientTargetService'
import { MIN_PLANNABLE_KCAL, mergePlannedMeals, openMealTypes, planDay, subtractTargets, suggestMeal, replaceFood, type MealType, type PlannedMeal } from '@/services/mealPlannerService'
import { foodName } from '@/utils/foodName'
import type { Food, Meal } from '@/types'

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
  const data = useDayData()
  const summary = data ? summarizeDay(data, dateKey) : ({ status: 'loading' } as const)
  const dayMeals = data?.mealsByDate.get(dateKey) ?? []
  const [favoriteSource, setFavoriteSource] = useState<Meal | null>(null)
  const [swapping, setSwapping] = useState<{ mealType: MealType; foodId: string } | null>(null)
  const [pantryFilter, setPantryFilter] = useState<PantryFilter>('all')
  const [chosenType, setChosenType] = useState<MealType>('lunch')
  const [stored, setStored] = useState<PlannerPlan>(readPlannerPlan)
  const [error, setError] = useState<string | null>(null)
  const [expandedMeals, setExpandedMeals] = useState<Record<string, boolean>>({})
  const [budgetEnabled, setBudgetEnabled] = useState(true)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  useEffect(() => {
    writePlannerPlan(stored)
  }, [stored])

  const pool = useMemo(
    () => (pantryFilter === 'custom' ? allFoods.filter((food) => food.isCustom) : allFoods),
    [allFoods, pantryFilter],
  )
  const { filtered: foods, hidden } = useMemo(() => filterFoodsByProfile(pool, profile), [pool, profile])
  const foodMap = useMemo(() => new Map(allFoods.map((food) => [food.id, food])), [allFoods])
  const foodNames = useMemo(() => new Map(allFoods.map((food) => [food.id, foodName(food, locale)])), [allFoods, locale])

  const isStale = stored.meals.length > 0 && stored.date !== dateKey
  const plan = isStale ? [] : stored.meals

  // A saved plan may predate the current allergies, so it is checked again.
  const safePlan = useMemo(() => {
    const safe = new Set(filterFoodsByProfile(allFoods, profile).filtered.map((food) => food.id))
    return plan.filter((meal) => meal.result.solution.every((item) => item.grams <= 0 || safe.has(item.foodId)))
  }, [allFoods, plan, profile])
  const excludedMeals = allFoods.length > 0 ? plan.length - safePlan.length : 0

  // Undo and deleting take the food out again; then the planned meal can be logged once more.
  const isLogged = (planned: PlannedMeal) =>
    dayMeals.some((meal) => meal.id === planned.loggedMealId && meal.items.some((item) =>
      planned.result.solution.some((entry) => entry.grams > 0 && entry.foodId === item.foodId)))
  const loggedTypes = new Set(dayMeals.map((meal) => meal.mealType))
  const openTypes = openMealTypes(loggedTypes)
  const mealType = openTypes.includes(chosenType) ? chosenType : openTypes[0]
  // A meal that was logged by hand needs no suggestion any more.
  const shown = safePlan
    .map((planned) => (isLogged(planned) ? planned : { ...planned, loggedMealId: undefined }))
    .filter((planned) => planned.loggedMealId || !loggedTypes.has(planned.mealType))
  const unlogged = shown.filter((planned) => !planned.loggedMealId)

  const remaining = summary.status === 'ready' ? summary.remaining : { calories: 0, protein: 0, carbs: 0, fat: 0 }
  const microTargets = resolveMicronutrientTargets(profile, summary.status === 'ready' ? summary.training ?? undefined : undefined)
  const budgetCap = profile?.budgetPerDay ?? 15
  const budgetRest = Math.max(0, budgetCap - costOfMeals(dayMeals, foodMap))

  // Locked meals are already spoken for; the others share the rest.
  const locked = unlogged.filter((planned) => planned.locked)
  const open = openTypes.filter((type) => !locked.some((planned) => planned.mealType === type))
  const left = locked.reduce((rest, planned) => subtractTargets(rest, planned.result.totalMacros), remaining)
  const budgetLeft = budgetEnabled ? budgetRest - locked.reduce((sum, planned) => sum + planned.result.totalCost, 0) : undefined
  const targetReached = remaining.calories < MIN_PLANNABLE_KCAL
  const canPlan = !targetReached && left.calories >= MIN_PLANNABLE_KCAL && open.length > 0 && foods.length >= 2

  const setPlan = (meals: PlannedMeal[]) => setStored({ date: dateKey, meals })

  function show(incoming: PlannedMeal[], emptyMessage: string) {
    setError(incoming.length === 0 ? emptyMessage : null)
    setPlan(mergePlannedMeals(shown, incoming))
  }

  function handleSuggest() {
    if (!canPlan) return
    const type = open.includes(mealType) ? mealType : open[0]
    const suggestion = suggestMeal(foods, left, type, { open, budgetLeft })
    show(suggestion ? [suggestion] : [], t.planner.notEnoughFoods)
  }

  function handlePlanDay() {
    if (!canPlan) return
    show(planDay(foods, left, open, { budgetLeft }).meals, t.planner.notEnoughFoodsDay)
  }

  function toggleMealLock(mealTypeKey: MealType) {
    setPlan(shown.map((entry) => entry.mealType === mealTypeKey ? { ...entry, locked: !entry.locked } : entry))
  }

  async function favouriteMeal(planned: PlannedMeal) {
    setFavoriteSource(buildMeal({ date: dateKey, mealType: planned.mealType, items: await balancedItems(planned.result) }))
  }

  function swapFood(food: Food) {
    const planned = shown.find((entry) => entry.mealType === swapping?.mealType)
    if (!planned || !swapping) return
    const next = replaceFood(planned, swapping.foodId, food)
    setSwapping(null)
    if (!next) return setError(t.log.swapFailed)
    setError(null)
    setPlan(shown.map((entry) => (entry.mealType === next.mealType ? next : entry)))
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

  async function log(planned: PlannedMeal[]) {
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    try {
      const entries = await Promise.all(planned.map(async (meal) => ({ mealType: meal.mealType, items: await balancedItems(meal.result) })))
      const logged = await logNewMeals(dateKey, entries)
      const ids = new Map(logged.map(({ meal }) => [meal.mealType, meal.id]))
      setStored((current) => ({
        ...current,
        meals: current.meals.map((meal) => (ids.has(meal.mealType) ? { ...meal, loggedMealId: ids.get(meal.mealType) } : meal)),
      }))
      setError(null)
      announceLogged(logged)
    } catch (failure) {
      announceSaveFailed(failure)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function adoptStalePlan() {
    setStored({ date: dateKey, meals: stored.meals.map((meal) => ({ ...meal, loggedMealId: undefined })) })
  }

  if (summary.status === 'loading') return null
  if (summary.status === 'no-profile') return <CompleteProfileCard />

  return (
    <Card>
      <CardHeader icon={<ChefHat />} title={t.planner.title} />
      <CardContent className="space-y-4">
        {isToday ? null : <p className="text-xs text-warning">{t.log.day}: {formatDay(dateKey, locale)}</p>}
        <RemainingBasis summary={summary} />
        {targetReached ? <Alert variant="success">{t.planner.reached}</Alert> : openTypes.length === 0 ? <Alert>{t.planner.allLogged}</Alert> : null}
        {isStale ? (
          <Alert variant="warning">
            <p>{stored.date ? t.planner.stale.replace('{day}', formatDay(stored.date, locale)) : t.planner.staleUnknown}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={adoptStalePlan}>{isToday ? t.planner.useToday : t.planner.useDay.replace('{day}', formatDay(dateKey, locale))}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setPlan([])}>{t.planner.discard}</Button>
            </div>
          </Alert>
        ) : null}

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
            <SelectInput value={mealType ?? ''} onChange={(event) => setChosenType(event.target.value as MealType)}>
              {openTypes.map((type) => (
                <option key={type} value={type}>
                  {t.common.mealTypes[type]}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>

        <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-md border border-line p-3 text-sm text-ink-hi">
          <span>
            {t.planner.useBudget}
            <span className="block text-xs text-ink-low">{t.planner.budgetLeft.replace('{budget}', budgetCap.toFixed(2)).replace('{left}', budgetRest.toFixed(2))}</span>
          </span>
          <input type="checkbox" checked={budgetEnabled} onChange={(event) => setBudgetEnabled(event.target.checked)} className="h-5 w-5 accent-emerald-400" />
        </label>

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={handleSuggest} disabled={!canPlan}>
            <ChefHat className="mr-2 h-4 w-4" />
            {t.common.suggestMeal}
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={handlePlanDay} disabled={!canPlan}>
            <CalendarRange className="mr-2 h-4 w-4" />
            {t.common.planDay}
          </Button>
          {unlogged.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!canPlan}
              onClick={() => (shown.length > 1 ? handlePlanDay() : handleSuggest())}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              {t.common.regenerate}
            </Button>
          ) : null}
        </div>

        {hidden.length > 0 ? <p className="text-xs text-slate-500">{hiddenSummary(t, hidden)}</p> : null}
        {excludedMeals > 0 ? <Alert variant="warning">{t.planner.excludedMeals.replace('{count}', String(excludedMeals))}</Alert> : null}
        {error ? <Alert variant="warning">{error}</Alert> : null}
        

        {shown.map((planned) => {
          const mealFoods = planned.result.solution
            .map((item) => ({ foodId: item.foodId, grams: item.grams, food: allFoods.find((food) => food.id === item.foodId) }))
            .filter((entry) => entry.food)
          const allergens = Array.from(new Set(mealFoods.flatMap(({ food }) => food?.allergenTags ?? [])))
          const micros = calculateMealMicrosFromItems(
            mealFoods.map(({ food, grams }) => ({ amountInGrams: grams, food: food ?? undefined })),
          )
          const isExpanded = expandedMeals[planned.mealType] ?? false
          const logged = Boolean(planned.loggedMealId)
          const cost = costOfAmounts(planned.result.solution, foodMap)

          return (
            <div key={planned.mealType} className="rounded-md border border-slate-800 bg-slate-950 p-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-100">{t.common.mealTypes[planned.mealType]}</h3>
                <div className="flex items-center gap-2">
                  {logged ? <span className="rounded-full border border-success/50 px-2 py-1 text-xs text-ink-hi">{t.planner.logged}</span> : (
                  <button
                      type="button"
                      onClick={() => toggleMealLock(planned.mealType)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-700 px-2 py-1 text-[10px] uppercase tracking-wide text-slate-300"
                    >
                      {planned.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      {planned.locked ? t.common.locked : t.common.lock}
                    </button>
                  )}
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
                        {logged ? null : <button type="button" className="text-xs font-medium text-accent-text" aria-label={t.log.replaceFood.replace('{name}', foodNames.get(item.foodId) ?? item.foodId)} onClick={() => setSwapping({ mealType: planned.mealType, foodId: item.foodId })}>{t.log.swap}</button>}
                      </span>
                    </li>
                  ))}
              </ul>

              <div className="mt-2 space-y-1 rounded-md border border-slate-800 bg-slate-950/60 p-2 text-[11px] text-slate-300">
                <div className="flex items-center justify-between gap-3"><span>{t.common.price}</span><strong className="text-right text-emerald-300">{costText(t, cost)}</strong></div>
                {planned.budget !== undefined ? <div className="flex items-center justify-between"><span>{t.common.budget}</span><strong>€{planned.budget.toFixed(2)}</strong></div> : null}
                {planned.budget !== undefined && planned.result.totalCost > planned.budget + 0.005 ? <p className="text-warning">{t.planner.overBudget.replace('{budget}', planned.budget.toFixed(2))}</p> : null}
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
                {logged ? null : (
                  <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => void log([planned])}>
                    <Plus className="mr-2 h-4 w-4" />
                    {t.common.logThisMeal}
                  </Button>
                )}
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

        {unlogged.length > 1 ? (
          <Button type="button" size="sm" disabled={saving} onClick={() => void log(unlogged)}>
            <Plus className="mr-2 h-4 w-4" />
            {t.planner.logAll.replace('{count}', String(unlogged.length))}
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
