import { useT } from '@/i18n'
import type { ResolvedDaySummary } from '@/services/daySummaryService'

/** What planner and balancer work from: the same value as on Today. */
export function RemainingBasis({ summary }: { summary: Extract<ResolvedDaySummary, { status: 'ready' }> }) {
  const { t, formatNumber } = useT()
  const left = Math.round(summary.remaining.calories)
  const template = left < 0 ? t.planner.basisOver : t.planner.basis

  return (
    <p data-testid="remaining-basis" className="text-sm text-ink-mid">
      {template
        .replace('{left}', formatNumber(left))
        .replace('{over}', formatNumber(-left))
        .replace('{target}', formatNumber(Math.round(summary.target.calories)))}
    </p>
  )
}
