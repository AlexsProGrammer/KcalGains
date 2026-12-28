import { useMemo, useState } from 'react'
import { BmiCard } from '@/components/analytics/BmiCard'
import { MacroTrendChart } from '@/components/analytics/MacroTrendChart'
import { MealBreakdownChart } from '@/components/analytics/MealBreakdownChart'
import { TdeeStatsCard } from '@/components/analytics/TdeeStatsCard'
import { WeightTrendChart } from '@/components/analytics/WeightTrendChart'
import { FoodHistoryList } from '@/components/history/FoodHistoryList'
import { MealHistoryList } from '@/components/history/MealHistoryList'
import { ViewModeToggle } from '@/components/history/ViewModeToggle'
import { WeightHistoryList } from '@/components/history/WeightHistoryList'
import { WorkoutHistoryList } from '@/components/history/WorkoutHistoryList'
import { VolumeChartCard } from '@/components/progress/VolumeChartCard'
import { SegmentedControl } from '@/components/ui/segmented'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import type { ViewMode } from '@/types'

export function ProgressPage() {
  const { t } = useT()
  const [range, setRange] = useState<'7' | '30' | '90' | 'all'>('30')
  const { settings } = useSettings()
  // The setting is the start view; switching here only applies until the page is left.
  const [pickedView, setViewMode] = useState<ViewMode | null>(null)
  const viewMode = pickedView ?? settings.defaultView

  const ranges = [
    { value: '7', label: t.progress.last7d },
    { value: '30', label: t.progress.last30d },
    { value: '90', label: t.progress.last90d },
    { value: 'all', label: t.progress.all },
  ]
  const chartDays = useMemo(() => {
    if (range === 'all') return 'all'
    return Number(range)
  }, [range])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-text">{t.nav.progress}</p>
          <h2 className="mt-1 text-2xl font-semibold text-ink-hi">{t.progress.pageTitle}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl value={range} onValueChange={(next) => setRange(next as '7' | '30' | '90' | 'all')} items={ranges} />
          <ViewModeToggle value={viewMode} onChange={setViewMode} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <WeightTrendChart days={chartDays} />
        <BmiCard />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <MacroTrendChart days={chartDays} />
        <MealBreakdownChart days={chartDays} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <VolumeChartCard days={chartDays} />
        <TdeeStatsCard />
      </div>

      {viewMode === 'list' ? (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <MealHistoryList days={chartDays} />
          <WorkoutHistoryList days={chartDays} />
          <WeightHistoryList days={chartDays} />
          <FoodHistoryList days={chartDays} />
        </div>
      ) : null}
    </div>
  )
}
