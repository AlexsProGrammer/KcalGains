import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'

type StatCardProps = {
  icon?: ReactNode
  label: string
  value: ReactNode
}

export function StatCard({ icon, label, value }: StatCardProps) {
  return (
    <Card className="min-w-0 p-3">
      <div className="flex items-start gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-low">
        {icon ? <span className="shrink-0 text-accent-text [&>svg]:h-3.5 [&>svg]:w-3.5" aria-hidden="true">{icon}</span> : null}
        <span className="min-w-0 break-words">{label}</span>
      </div>
      <div className="num mt-1 break-words text-lg font-semibold text-ink-hi">{value}</div>
    </Card>
  )
}
