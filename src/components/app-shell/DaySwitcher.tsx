import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { useT } from '@/i18n'
import { addDays, parseDateKey } from '@/utils/dates'

export function DaySwitcher() {
  const { t, locale } = useT()
  const { dateKey, today, isToday, setDateKey } = useSelectedDay()
  const label = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(parseDateKey(dateKey))

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => setDateKey(addDays(dateKey, -1))} aria-label={t.common.previousDay}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => setDateKey(addDays(dateKey, 1))} aria-label={t.common.nextDay} disabled={isToday}>
          <ArrowRight className="h-4 w-4" />
        </Button>
        {isToday ? null : (
          <Button variant="ghost" size="sm" onClick={() => setDateKey(today)}>{t.log.goToToday}</Button>
        )}
      </div>
      <div className="rounded-full border border-line bg-surface-1 px-3 py-1.5 text-sm font-medium text-ink-hi" data-testid="selected-day">
        {isToday ? `${t.common.today} · ${label}` : label}
      </div>
    </div>
  )
}
