import { useT } from '@/i18n'
import { Alert } from '@/components/ui/alert'
import type { BalancerResult } from '@/types/balancer.types'

export function OptimizationErrorAlert({ result }: { result: BalancerResult }) {
  const { t } = useT()
  if (result.status !== 'infeasible') return null
  return <Alert className="mt-3" variant="warning" title={t.balancer.optimizationInfeasible}>{t.balancer.infeasibleAlert}</Alert>
}
