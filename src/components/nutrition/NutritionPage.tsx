import { LazyBoundary } from '@/components/app-shell/LazyBoundary'
import { useEffect, useMemo, useState, lazy } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarRange, ChartColumn, Dumbbell, Plus, Star, Trash2, UtensilsCrossed } from 'lucide-react'
import { BarcodeNutritionTab } from '@/components/nutrition/BarcodeNutritionTab'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { SegmentedControl } from '@/components/ui/segmented'
import { StatCard } from '@/components/ui/stat-card'
import { db } from '@/db'
import { FoodManagement } from '@/components/food/FoodManagement'
import { MealLogCard } from '@/components/nutrition/MealLogCard'
import { MealQuickEditorModal } from '@/components/nutrition/MealQuickEditorModal'
import { MicronutrientRadar } from '@/components/nutrition/MicronutrientRadar'
import { useDaySummary } from '@/hooks/useDaySummary'
import { useProfile } from '@/hooks/useProfile'
import { useT } from '@/i18n'
import { readFavoriteMeals, removeFavoriteMeal, writeFavoriteMeals, type FavoriteMeal } from '@/services/favoritesService'
import type { Meal } from '@/types'
import { DaySwitcher } from '@/components/app-shell/DaySwitcher'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { useLogActions } from '@/components/log/LogActions'
import { logWithToast } from '@/components/log/announceLogged'
import { favoriteItems } from '@/components/log/LogFoodDialog'
import { SaveFavoriteDialog } from '@/components/nutrition/SaveFavoriteDialog'
import { sumMeals } from '@/services/daySummaryService'
import { deleteWithUndo } from '@/services/deleteWithUndo'

const AutoMealPlanner = lazy(() => import('@/components/planner/AutoMealPlanner').then((module) => ({ default: module.AutoMealPlanner })))
const BalancerContainer = lazy(() => import('@/components/balancer/BalancerContainer').then((module) => ({ default: module.BalancerContainer })))

function FavoritesTab() {
  const { t, locale, format } = useT()
  const navigate = useNavigate()
  const { dateKey } = useSelectedDay()
  const [favorites, setFavorites] = useState(() => readFavoriteMeals())
  const [renaming, setRenaming] = useState<FavoriteMeal | null>(null)

  useEffect(() => {
    setFavorites(readFavoriteMeals())
  }, [])

  async function remove(favorite: (typeof favorites)[number]) {
    const index = favorites.findIndex((entry) => entry.id === favorite.id)
    await deleteWithUndo({
      delete: (id) => {
        removeFavoriteMeal(id)
        setFavorites(readFavoriteMeals())
      },
      put: (record) => {
        const next = readFavoriteMeals()
        next.splice(index, 0, record)
        writeFavoriteMeals(next)
        setFavorites(next)
      },
    }, favorite, favorite.label)
  }

  async function addToLog(favorite: FavoriteMeal) {
    await logWithToast(dateKey, favorite.mealType, await favoriteItems(favorite, locale))
  }

  function useInBalancer(favoriteMeal: (typeof favorites)[number]) {
    window.sessionStorage.setItem('kcalgains.balancerTemplate', JSON.stringify({
      targetMealType: favoriteMeal.mealType,
      items: favoriteMeal.items,
    }))
    navigate('/nutrition?tab=balance', { replace: true })
  }

  return (
    <Card>
      <CardHeader icon={<Star />} title={t.nutrition.favoriteMeals} />
      <CardContent className="space-y-3">
        {favorites.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-surface-0 p-5 text-sm text-ink-mid">
            {t.nutrition.noFavorites}
          </div>
        ) : null}

        {favorites.map((favorite) => (
          <div key={favorite.id} className="rounded-xl border border-line bg-surface-0 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-ink-hi">{favorite.label}</div>
                <div className="mt-1 text-[11px] text-ink-mid">{t.common.mealTypes[favorite.mealType]} • {format.energy(favorite.totalCalories)} kcal</div>
              </div>
              <button type="button" className="text-xs text-ink-mid hover:text-danger" onClick={() => void remove(favorite)}>{t.nutrition.remove}</button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={() => useInBalancer(favorite)}>{t.nutrition.useInBalancer}</Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => void addToLog(favorite)}>{t.nutrition.addToLog}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setRenaming(favorite)}>{t.log.rename}</Button>
            </div>
          </div>
        ))}
      </CardContent>
      {renaming ? <SaveFavoriteDialog favorite={renaming} onClose={() => { setRenaming(null); setFavorites(readFavoriteMeals()) }} /> : null}
    </Card>
  )
}

export function NutritionPage() {
  const { t, format } = useT()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') ?? 'log'
  const { dateKey, isToday } = useSelectedDay()
  const { addFood } = useLogActions()
  const summary = useDaySummary(dateKey)
  const ready = summary.status === 'ready' ? summary : null
  const offsets = ready?.training ?? undefined
  const { profile } = useProfile()
  const [mealEditorOpen, setMealEditorOpen] = useState(false)
  const [favoriteSource, setFavoriteSource] = useState<Meal | null>(null)
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null)

  const meals = useLiveQuery(() => db.meals.where('date').equals(dateKey).toArray(), [dateKey], []) as Meal[]

  const totals = useMemo(() => sumMeals(meals), [meals])

  const tabs = [
    { value: 'log', label: t.nutrition.log },
    { value: 'favorites', label: t.nutrition.favorites },
    { value: 'barcode', label: t.nutrition.barcode },
    { value: 'micros', label: t.nutrition.micros },
    { value: 'plan', label: t.nutrition.plan },
    { value: 'balance', label: t.nutrition.balance },
    { value: 'library', label: t.nutrition.library },
  ]

    const activeTab = tabs.some((entry) => entry.value === tab) ? tab : 'log'

  const handleTabChange = (nextValue: string) => {
    setSearchParams({ tab: nextValue }, { replace: true })
  }

  function openAddMeal() {
    setSelectedMeal(null)
    setMealEditorOpen(true)
  }

  function openEditMeal(meal: Meal) {
    setSelectedMeal(meal)
    setMealEditorOpen(true)
  }

  async function handleDeleteMeal(mealId: string) {
    const meal = meals.find((entry) => entry.id === mealId)
    if (meal) await deleteWithUndo(db.meals, meal, t.common.mealTypes[meal.mealType])
  }

  function handleUseInBalancer(meal: Meal) {
    window.sessionStorage.setItem('kcalgains.balancerTemplate', JSON.stringify({
      targetMealType: meal.mealType,
      items: meal.items,
    }))
    setSearchParams({ tab: 'balance' }, { replace: true })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-text">{t.nav.nutrition}</p>
          <h2 className="mt-1 text-2xl font-semibold text-ink-hi">{t.nutrition.pageTitle}</h2>
        </div>
        <SegmentedControl value={activeTab} onValueChange={handleTabChange} items={tabs} />
      </div>

      <DaySwitcher />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <StatCard icon={<UtensilsCrossed />} label={t.common.calories} value={<>{format.energy(totals.calories)}<span className="ml-1 text-[11px] text-ink-mid">/ {ready ? format.energy(ready.target.calories) : '–'}</span></>} />
        {([[t.common.protein, totals.protein, ChartColumn], [t.common.carbs, totals.carbs, CalendarRange], [t.common.fat, totals.fat, Dumbbell]] as const).map(([label, total, Icon]) => (
          <StatCard key={label} icon={<Icon />} label={label} value={<>{format.macro(total)}<span className="ml-1 text-[11px] text-ink-mid">g</span></>} />
        ))}
      </div>

      {activeTab === 'log' ? (
        <Card>
          <CardHeader
            icon={<UtensilsCrossed />}
            title={isToday ? t.nutrition.todayLog : t.log.dayMeals}
            actions={
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={() => addFood()}>
                  <Plus className="h-4 w-4" />
                  {t.log.addFood}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={openAddMeal}>
                  {t.nutrition.addMeal}
                </Button>
              </div>
            }
          />
          <CardContent className="space-y-3">
            {meals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line bg-surface-0 p-5 text-sm text-ink-mid">
                {isToday ? t.nutrition.noMeals : t.log.noMealsDay}
              </div>
            ) : (
              meals.map((meal) => (
                <MealLogCard
                  key={meal.id}
                  meal={meal}
                  profile={profile}
                  offsets={offsets}
                  onEdit={openEditMeal}
                  onDelete={handleDeleteMeal}
                  onFavorite={setFavoriteSource}
                  onUseInBalancer={handleUseInBalancer}
                />
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === 'favorites' ? <FavoritesTab /> : null}
      {activeTab === 'barcode' ? <BarcodeNutritionTab /> : null}
      {activeTab === 'micros' ? <MicronutrientRadar meals={meals} offsets={offsets} /> : null}
      {activeTab === 'plan' ? <LazyBoundary><AutoMealPlanner /></LazyBoundary> : null}
      {activeTab === 'balance' ? <LazyBoundary><BalancerContainer /></LazyBoundary> : null}
      {activeTab === 'library' ? <FoodManagement /> : null}

      <MealQuickEditorModal
        open={mealEditorOpen}
        meal={selectedMeal}
        onClose={() => {
          setMealEditorOpen(false)
          setSelectedMeal(null)
        }}
      />
      {favoriteSource ? <SaveFavoriteDialog meal={favoriteSource} onClose={() => setFavoriteSource(null)} /> : null}
    </div>
  )
}
