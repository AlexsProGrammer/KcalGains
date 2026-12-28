import { useT } from '@/i18n'
import type { DaySummary } from '@/services/daySummaryService'

/** "2,751 + 180 Gym = 2,931 kcal", when training changed the day's target. */
export function TargetCalculation({ summary }: { summary: DaySummary }) {
  const { t, formatNumber } = useT()
  if (summary.status !== 'ready' || !summary.training || summary.training.kcal === 0) return null
  const { base, training, target } = summary

  return (
    <p className="num text-xs text-ink-mid">
      {t.targets.calculation
        .replace('{base}', formatNumber(base))
        .replace('{sign}', training.kcal < 0 ? '−' : '+')
        .replace('{kcal}', formatNumber(Math.abs(training.kcal)))
        .replace('{label}', training.label)
        .replace('{total}', formatNumber(target.calories))}
    </p>
  )
}
