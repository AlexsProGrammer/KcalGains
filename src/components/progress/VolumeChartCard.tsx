import { useLiveQuery } from 'dexie-react-hooks'
import { BarChart3 } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { SelectInput } from '@/components/ui/field'
import { SegmentedControl } from '@/components/ui/segmented'
import { db } from '@/db'
import { useToday } from '@/hooks/useToday'
import { useT } from '@/i18n'
import { countedExercises, weeklyVolume, type Category, type StoredWorkout } from '@/services/volumeCalculatorService'
import { AXIS_COLOR, GRID_COLOR, TOOLTIP_STYLE } from '@/theme/chartColors'
import { addDays, parseDateKey } from '@/utils/dates'

export function VolumeChartCard({ days }: { days: number | 'all' }) {
  const { t, locale, formatNumber } = useT()
  const today = useToday()
  const [metric, setMetric] = useState<'volume' | 'sets'>('volume')
  // '' is everything, otherwise 'category:<key>' or 'exercise:<id>'.
  const [filter, setFilter] = useState('')

  const workouts = useLiveQuery(async () => (await db.workouts.toArray()) as unknown as StoredWorkout[], [], [])
  const definitions = useLiveQuery(() => db.exerciseDefinitions.orderBy('name').toArray(), [], [])

  const categoryById = new Map(definitions.map((definition) => [definition.id, definition.category]))
  // Only what was trained, so that every choice has something to show.
  const trained = new Map(workouts.flatMap(countedExercises).flatMap((exercise) => (exercise.exerciseId && exercise.sets.length > 0 ? [[exercise.exerciseId, exercise.name ?? exercise.exerciseId] as const] : [])))
  const categories = [...new Set([...trained.keys()].flatMap((id) => categoryById.get(id) ?? []))]
  const labels: Record<Category, string> = {
    chest: t.more.catChest, back: t.more.catBack, legs: t.more.catLegs, shoulders: t.more.catShoulders,
    arms: t.more.catArms, core: t.more.catCore, cardio: t.more.catCardio,
  }

  const [kind, key] = filter.split(/:(.*)/)
  const weeks = weeklyVolume(workouts, {
    from: days === 'all' ? undefined : addDays(today, 1 - days),
    to: today,
    category: kind === 'category' ? (key as Category) : undefined,
    exerciseId: kind === 'exercise' ? key : undefined,
    categoryById,
  })
  const data = weeks.map((week) => ({ ...week, label: parseDateKey(week.weekStart).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) }))
  const name = metric === 'volume' ? t.stats.volumeKg : t.train.sets

  return (
    <Card>
      <CardHeader icon={<BarChart3 />} title={t.progress.volumeTrend} />
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl value={metric} onValueChange={(next) => setMetric(next as 'volume' | 'sets')} items={[{ value: 'volume', label: t.train.volume }, { value: 'sets', label: t.train.sets }]} />
          <SelectInput className="min-w-0 flex-1" aria-label={t.stats.filter} value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">{t.stats.allExercises}</option>
            <optgroup label={t.stats.muscleGroup}>
              {categories.map((category) => <option key={category} value={`category:${category}`}>{labels[category]}</option>)}
            </optgroup>
            <optgroup label={t.train.exercise}>
              {[...trained].sort((left, right) => left[1].localeCompare(right[1])).map(([id, label]) => <option key={id} value={`exercise:${id}`}>{label}</option>)}
            </optgroup>
          </SelectInput>
        </div>

        {data.some((week) => week.sets > 0) ? (
          <>
            <p className="text-xs text-ink-low">{t.stats.perWeek.replace('{metric}', name)}</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke={AXIS_COLOR} />
                  <YAxis tick={{ fontSize: 10 }} stroke={AXIS_COLOR} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number) => formatNumber(value)} />
                  <Bar dataKey={metric} fill="rgb(var(--accent-400))" name={name} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <p className="py-16 text-center text-ink-low">{t.stats.volumeEmpty}</p>
        )}
        <p className="text-xs text-ink-low">{t.stats.countedHint}</p>
      </CardContent>
    </Card>
  )
}
