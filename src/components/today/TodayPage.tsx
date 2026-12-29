import { useMemo, useState } from 'react'
import { Dumbbell, Flame, Plus, Target, TrendingUp, Trophy } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { DatePicker } from '@/components/ui/date-picker'
import { ProgressBar, ProgressRing } from '@/components/ui/progress'
import { db } from '@/db'
import { useCurrentWeight, useDayData, useDaySummary } from '@/hooks/useDaySummary'
import { daysOnTarget, isOnTarget, loggingStreak } from '@/services/adherenceService'
import { CompleteProfileCard } from '@/components/targets/CompleteProfileCard'
import { TargetCalculation } from '@/components/targets/TargetCalculation'
import { TrainingCaloriesNotice } from '@/components/targets/TrainingCaloriesNotice'
import { useNutritionTrend } from '@/hooks/useNutritionTrend'
import { useProfile } from '@/hooks/useProfile'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import { MealLogCard } from '@/components/nutrition/MealLogCard'
import { DaySwitcher } from '@/components/app-shell/DaySwitcher'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { useLogActions } from '@/components/log/LogActions'
import { MealQuickEditorModal } from '@/components/nutrition/MealQuickEditorModal'
import type { Meal } from '@/types'
import { sumMeals } from '@/services/daySummaryService'
import { round } from '@/services/mealService'
import { getLabels } from '@/i18n/labels'
import { deleteWithUndo } from '@/services/deleteWithUndo'

const mealOrder = ['breakfast', 'lunch', 'dinner', 'snack'] as const

function getDayStart(date: Date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

function toNumber(value: number | undefined, fallback: number) {
  return Number.isFinite(value) ? value! : fallback
}

export function TodayPage() {
  const { t, format, plural } = useT()
  const { dateKey: selectedDate, today: todayKey } = useSelectedDay()
  const { addFood } = useLogActions()
  const [editing, setEditing] = useState<Meal | null>(null)
  const { settings } = useSettings()
  const { profile } = useProfile()
  const summary = useDaySummary(selectedDate)
  const ready = summary.status === 'ready' ? summary : null
  const targets = ready?.target ?? { calories: '–', protein: '–', carbs: '–', fat: '–' }
  const weightKg = useCurrentWeight()
  const { trend } = useNutritionTrend(7)
  const dayData = useDayData()

  const meals = useLiveQuery(() => db.meals.where('date').equals(selectedDate).toArray(), [selectedDate], []) as Meal[]
  const workoutCount = useLiveQuery(() => db.workouts.where('date').equals(selectedDate).count(), [selectedDate], 0)
  const dayLog = useLiveQuery(() => db.dailyLogs.get(selectedDate), [selectedDate])

  const totals = useMemo(() => {
    const sum = sumMeals(meals)
    return { calories: round(sum.calories, 1), protein: round(sum.protein, 1), carbs: round(sum.carbs, 1), fat: round(sum.fat, 1) }
  }, [meals])

  const caloriesRemaining = Math.round(ready?.remaining.calories ?? 0)
  const calorieProgress = ready ? Math.min((totals.calories / Math.max(ready.target.calories, 1)) * 100, 100) : 0
  const onTarget = (day: (typeof trend)[number]) => isOnTarget(day.caloriesConsumed, day.targetCalories)
  const onTargetDays = daysOnTarget(trend)
  const streak = dayData ? loggingStreak(dayData.mealsByDate, dayData.today) : 0

  const groupedMeals = mealOrder.map((mealType) => ({ mealType, meals: meals.filter((meal) => meal.mealType === mealType) }))

  const energy = (value: number | string) => (typeof value === 'number' ? format.energy(value) : value)
  const macroValue = (value: number | string) => (typeof value === 'number' ? format.macro(value) : value)

  const bmi = useMemo(() => {
    if (!weightKg || !profile.heightCm) return null
    const heightMeters = profile.heightCm / 100
    return weightKg / (heightMeters * heightMeters)
  }, [profile.heightCm, weightKg])

  async function handleDeleteMeal(mealId: string) {
    const meal = meals.find((entry) => entry.id === mealId)
    if (meal) await deleteWithUndo(db.meals, meal, t.common.mealTypes[meal.mealType])
  }

  const renderHero = () => {
    if (summary.status === 'no-profile') {
      return (
        <CompleteProfileCard>
          <p className="num text-ink-hi">
            {t.targets.eatenTitle}: {format.energy(summary.eaten.calories)} kcal · {t.today.protein} {format.macro(summary.eaten.protein)} g · {t.today.carbs} {format.macro(summary.eaten.carbs)} g · {t.common.fat} {format.macro(summary.eaten.fat)} g
          </p>
          <ul>
            {!profile.heightCm ? <li>• {t.today.setupHeight}</li> : null}
            {!weightKg ? <li>• {t.today.setupWeight}</li> : null}
            {!profile.birthYear ? <li>• {t.today.setupBirthYear}</li> : null}
            {!profile.sex ? <li>• {t.today.setupSex}</li> : null}
          </ul>
        </CompleteProfileCard>
      )
    }

    if (settings.todayHero === 'weight') {
      return (
        <Card className="p-0 overflow-hidden">
          <CardContent className="grid gap-4 p-5 md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-text">{t.today.heroWeight}</p>
              <div className="mt-3 flex items-end gap-3">
                <span className="text-4xl font-semibold text-ink-hi num">{weightKg ? format.bodyWeight(weightKg) : '--'} kg</span>
                <span className="text-sm text-ink-mid">BMI {bmi ? format.bodyWeight(bmi) : '--'}</span>
              </div>
              <ProgressBar className="mt-5" value={Math.min(100, ((bmi ?? 22) / 30) * 100)} color="accent" />
              <div className="mt-2 flex justify-between text-[11px] text-ink-low">
                <span>{t.today.healthyRange}</span>
                <span>{format.macro(18.5)}–{format.macro(24.9)}</span>
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface-0 p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-ink-low">{t.today.diet}</p>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-ink-mid">{t.today.calories}</span>
                  <span className="num font-medium text-ink-hi">{format.energy(totals.calories)}/{energy(targets.calories)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-mid">{t.today.protein}</span>
                  <span className="num font-medium text-ink-hi">{format.macro(totals.protein)}/{macroValue(targets.protein)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-mid">{t.today.carbs}</span>
                  <span className="num font-medium text-ink-hi">{format.macro(totals.carbs)}/{macroValue(targets.carbs)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )
    }

    if (settings.todayHero === 'stats') {
      return (
        <Card>
          <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
            {[
              [t.today.calories, `${format.energy(totals.calories)}/${energy(targets.calories)}`],
              [t.today.protein, `${format.macro(totals.protein)}/${macroValue(targets.protein)} g`],
              [t.today.carbs, `${format.macro(totals.carbs)}/${macroValue(targets.carbs)} g`],
              [t.common.fat, `${format.macro(totals.fat)}/${macroValue(targets.fat)} g`],
              [t.today.daysOnTarget, `${onTargetDays}/7`],
              [t.today.streak, plural(streak, t.common.days)],
              [t.train.sessions, `${workoutCount}`],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-xl border border-line bg-surface-0 p-3">
                <p className="text-[9px] uppercase tracking-[0.12em] text-ink-low">{label}</p>
                <p className="mt-1 text-base font-semibold text-ink-hi num sm:text-lg">{value}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )
    }

    if (settings.todayHero === 'streak') {
      return (
        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-accent-text">{t.today.adherence}</p>
                <h3 className="mt-2 text-2xl font-semibold text-ink-hi">{onTargetDays}/7 {t.today.daysOnTarget}</h3>
                <p className="num text-sm text-ink-mid">{t.today.streak}: {plural(streak, t.common.days)}</p>
              </div>
              <Trophy className="h-9 w-9 text-accent-text" />
            </div>
            <div className="flex gap-2">
              {trend.slice(-7).map((day, index) => {
                const active = onTarget(day)
                return (
                  <div key={`${day.date}-${index}`} className="flex flex-1 flex-col items-center gap-2">
                    <div className={`h-12 w-full rounded-full ${active ? 'bg-accent-fill' : 'bg-surface-2'}`} />
                    <span className="text-[10px] text-ink-low">{format.date(day.date, { weekday: 'short' }).slice(0, 1)}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )
    }

    return (
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col items-center gap-4 p-6 md:flex-row md:justify-between">
          <div className="flex items-center gap-5">
            <ProgressRing value={Math.max(0, Math.min(100, calorieProgress))} max={100} size={118} strokeWidth={10} color="accent" label="kcal" />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-text">{t.today.calories}</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold text-ink-hi num">{format.energy(totals.calories)}</span>
                <span className="text-sm text-ink-mid">/ {energy(targets.calories)}</span>
              </div>
              <p className={`mt-2 text-sm ${caloriesRemaining >= 0 ? 'text-accent-text' : 'text-warning'}`}>
                {!ready ? '' : caloriesRemaining >= 0 ? t.today.caloriesRemaining.replace('{value}', format.energy(caloriesRemaining)) : t.today.caloriesOver.replace('{value}', format.energy(Math.abs(caloriesRemaining)))}
              </p>
            </div>
          </div>

          <div className="w-full max-w-md space-y-3">
            {([
              ['protein', t.today.protein, totals.protein, targets.protein],
              ['carbs', t.today.carbs, totals.carbs, targets.carbs],
              ['fat', t.common.fat, totals.fat, targets.fat],
            ] as const).map(([macro, label, current, target]) => (
              <div key={macro}>
                <div className="mb-1 flex items-center justify-between text-xs text-ink-mid">
                  <span>{label}</span>
                  <span className="num">{format.macro(current)}/{macroValue(target)} g</span>
                </div>
                <ProgressBar value={Number(current) / Math.max(Number(target), 1) * 100} color={macro} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <DaySwitcher />

      <TrainingCaloriesNotice />

      {renderHero()}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <Card>
          <CardHeader icon={<Flame />} title={selectedDate === todayKey ? t.today.todayMeals : t.log.dayMeals} />
          <CardContent className="space-y-4">
            {meals.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-dashed border-line bg-surface-0 p-5 text-sm text-ink-mid">
                <p>{t.log.noMealsDay}</p>
                <Button type="button" onClick={() => addFood()}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t.log.addFood}
                </Button>
              </div>
            ) : (
              groupedMeals.map(({ mealType, meals: mealEntries }) => (
                <section key={mealType} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-medium text-ink-hi">{t.common.mealTypes[mealType]}</h3>
                    <div className="flex items-center gap-2">
                      <span className="num text-xs text-ink-low">{format.energy(sumMeals(mealEntries).calories)} kcal</span>
                      <Button type="button" size="sm" variant="ghost" aria-label={t.log.addToMeal.replace('{meal}', t.common.mealTypes[mealType])} onClick={() => addFood(mealType)}>
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        {t.log.addFood}
                      </Button>
                    </div>
                  </div>
                  {mealEntries.map((entry) => (
                    <MealLogCard
                      key={entry.id}
                      meal={entry}
                      profile={profile}
                      offsets={ready?.training ?? undefined}
                      onEdit={setEditing}
                      onDelete={handleDeleteMeal}
                    />
                  ))}
                </section>
              ))
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader icon={<Dumbbell />} title={t.today.workout} />
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-ink-mid">{t.today.activeSessions}</span>
                <span className="num text-ink-hi">{workoutCount}</span>
              </div>
              <div className="rounded-xl border border-line bg-surface-0 p-3 text-sm text-ink-mid">
                {workoutCount > 0 ? t.today.workoutAlready : t.today.workoutNone}
              </div>
            </CardContent>
          </Card>

          {ready ? (
            <Card>
              <CardHeader icon={<Target />} title={t.today.targets} />
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-ink-mid">{t.common.source}</span>
                  <span className="text-ink-hi">{getLabels(t).targetSource[ready.source]}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-mid">{t.today.calories}</span>
                  <span className="num text-ink-hi">{format.energy(ready.target.calories)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-mid">{t.today.protein}</span>
                  <span className="num text-ink-hi">{format.macro(ready.target.protein)} g</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-mid">{t.today.carbs}</span>
                  <span className="num text-ink-hi">{format.macro(ready.target.carbs)} g</span>
                </div>
                <TargetCalculation summary={ready} />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <MealQuickEditorModal open={editing !== null} meal={editing} onClose={() => setEditing(null)} />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader icon={<TrendingUp />} title={t.today.quickStats} />
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between"><span className="text-ink-mid">{t.today.tdee}</span><span className="num text-ink-hi">{ready ? format.energy(ready.tdee) : '–'}</span></div>
            <div className="flex items-center justify-between"><span className="text-ink-mid">{t.today.weight}</span><span className="num text-ink-hi">{weightKg ? format.bodyWeight(weightKg) : '--'} kg</span></div>
            <div className="flex items-center justify-between"><span className="text-ink-mid">{t.today.daysOnTarget}</span><span className="num text-ink-hi">{onTargetDays}/7</span></div>
            <div className="flex items-center justify-between"><span className="text-ink-mid">{t.today.streak}</span><span className="num text-ink-hi">{plural(streak, t.common.days)}</span></div>
          </CardContent>
        </Card>

      </div>
    </div>
  )
}
