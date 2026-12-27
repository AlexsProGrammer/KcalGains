import { BalancerDevPanel } from '@/components/balancer/BalancerDevPanel'
import { DatabaseDebugger } from '@/components/DatabaseDebugger'

export default function DeveloperPanel() {
  return (
    <div className="space-y-4">
      <DatabaseDebugger />
      <BalancerDevPanel />
    </div>
  )
}
