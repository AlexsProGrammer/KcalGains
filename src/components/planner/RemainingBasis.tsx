import { useT } from '@/i18n'
import type { ResolvedDaySummary } from '@/services/daySummaryService'

/** What planner and balancer work from: the same value as on Today. */
export function RemainingBasis({ summary }: { summary: Extract<ResolvedDaySummary, { status: 'ready' }> }) {
  const { t, format } = useT()
  const left = Math.round(summary.remaining.calories)
  const template = left < 0 ? t.planner.basisOver : t.planner.basis

  return (
    <p data-testid="remaining-basis" className="text-sm text-ink-mid">
      {template
        .replace('{left}', format.energy(left))
        .replace('{over}', format.energy(-left))
        .replace('{target}', format.energy(summary.target.calories))}
    </p>
  )
}
