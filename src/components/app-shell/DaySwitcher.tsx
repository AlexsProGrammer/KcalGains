import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { useT } from '@/i18n'
import { addDays } from '@/utils/dates'

export function DaySwitcher() {
  const { t } = useT()
  const { dateKey, today, isToday, setDateKey } = useSelectedDay()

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
      <DatePicker
        value={dateKey}
        onChange={setDateKey}
        maxDate={today}
        todayKey={today}
        testId="selected-day"
      />
    </div>
  )
}
