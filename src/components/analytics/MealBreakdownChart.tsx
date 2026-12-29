import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { db } from '@/db'
import { useT } from '@/i18n'
import type { Meal } from '@/types'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useToday } from '@/hooks/useToday'
import { addDays } from '@/utils/dates'
import { macroSlices, TOOLTIP_STYLE } from '@/theme/chartColors'

function getRangeDates(days: number | 'all', meals: Meal[], endKey: string) {
  const uniqueDates = [...new Set(meals.map((meal) => meal.date).filter(Boolean))].sort()
  if (uniqueDates.length === 0) return []

  if (days === 'all') return uniqueDates

  const startKey = addDays(endKey, 1 - Math.max(1, days))

  return uniqueDates.filter((date) => date >= startKey && date <= endKey)
}

export function MealBreakdownChart({ days = 30 }: { days?: number | 'all' }) {
  const { t, format } = useT()
  const meals = useLiveQuery(() => db.meals.toArray(), [], []) as Meal[]

  const today = useToday()
  const periodDates = useMemo(() => getRangeDates(days, meals, today), [days, meals, today])

  const macroAverage = useMemo(() => {
    if (periodDates.length === 0) {
      return {
        protein: 0,
        carbs: 0,
        fat: 0,
        calories: 0,
        totalDays: 0,
      }
    }

    const totals = meals
      .filter((meal) => periodDates.includes(meal.date))
      .reduce(
        (acc, meal) => ({
          protein: acc.protein + meal.totalProtein,
          carbs: acc.carbs + meal.totalCarbs,
          fat: acc.fat + meal.totalFat,
          calories: acc.calories + meal.totalCalories,
        }),
        { protein: 0, carbs: 0, fat: 0, calories: 0 },
      )

    const totalDays = new Set(periodDates).size || 1

    return {
      protein: totals.protein / totalDays,
      carbs: totals.carbs / totalDays,
      fat: totals.fat / totalDays,
      calories: totals.calories / totalDays,
      totalDays,
    }
  }, [meals, periodDates])

  const breakdownData = macroSlices(macroAverage).map((slice) => ({ ...slice, name: t.progress[slice.key] }))

  const label = days === 'all' ? t.progress.allTime : t.progress.daysShort.replace('{days}', String(days))

  return (
    <Card>
      <CardHeader title={t.progress.avgMacroBreakdown.replace('{days}', label)} />
      <CardContent>
        {breakdownData.length === 0 ? (
          <div className="py-16 text-center text-sm text-ink-low">{t.progress.macroBreakdownEmpty}</div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={breakdownData} cx="50%" cy="50%" labelLine={false} label={({ name, value }) => `${name} ${format.energy(value)}`} outerRadius="60%" fill="rgb(var(--accent-fill))" dataKey="value">
                    {breakdownData.map((slice) => <Cell key={slice.key} fill={slice.color} />)}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number) => t.progress.kcalPerDay.replace('{value}', format.energy(value))} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="rounded-md bg-surface-1 p-3">
                <p className="text-xs text-ink-mid">{t.progress.protein}</p>
                <p className="text-lg font-semibold text-macro-protein">{format.macro(macroAverage.protein)} g</p>
              </div>
              <div className="rounded-md bg-surface-1 p-3">
                <p className="text-xs text-ink-mid">{t.progress.carbs}</p>
                <p className="text-lg font-semibold text-macro-carbs">{format.macro(macroAverage.carbs)} g</p>
              </div>
              <div className="rounded-md bg-surface-1 p-3">
                <p className="text-xs text-ink-mid">{t.progress.fat}</p>
                <p className="text-lg font-semibold text-macro-fat">{format.macro(macroAverage.fat)} g</p>
              </div>
            </div>

            <div className="w-full text-center">
              <p className="text-sm font-semibold text-ink-hi">{t.progress.avgTotal.replace('{calories}', format.energy(macroAverage.calories))}</p>
              <p className="text-xs text-ink-mid">{t.progress.acrossDays.replace('{days}', String(macroAverage.totalDays))}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
