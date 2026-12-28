import { Target } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useT } from '@/i18n'

/** Shown instead of targets that would have to be invented. */
export function CompleteProfileCard({ children }: { children?: ReactNode }) {
  const { t } = useT()

  return (
    <Card>
      <CardHeader icon={<Target />} title={t.targets.completeTitle} />
      <CardContent className="space-y-3 text-sm text-ink-mid">
        <p>{t.targets.completeText}</p>
        {children}
        <Link to="/more/profile" className="inline-block font-medium text-accent-text underline">{t.targets.openProfile}</Link>
      </CardContent>
    </Card>
  )
}
