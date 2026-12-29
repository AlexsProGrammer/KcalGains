import { useEffect, useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import { clsx } from 'clsx'
import { useT } from '@/i18n'

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

function monthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function addMonths(date: Date, delta: number) {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1)
}

function sameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
}

type DatePickerProps = {
  value: string
  onChange: (dateKey: string) => void
  maxDate?: string
  todayKey?: string
  className?: string
}

export function DatePicker({ value, onChange, maxDate, todayKey, className }: DatePickerProps) {
  const { t, locale } = useT()
  const [open, setOpen] = useState(false)

  const resolvedTodayKey = todayKey ?? toDateKey(new Date())
  const selectedDate = useMemo(() => parseDateKey(value), [value])
  const [viewMonth, setViewMonth] = useState(() => monthStart(selectedDate))

  useEffect(() => {
    if (open) {
      setViewMonth(monthStart(parseDateKey(value)))
    }
  }, [open, value])

  const weekdayLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short' })
    // 2024-01-01 is a Monday.
    return Array.from({ length: 7 }, (_, i) => formatter.format(new Date(2024, 0, 1 + i)).slice(0, 2))
  }, [locale])

  const monthLabel = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(viewMonth),
    [locale, viewMonth],
  )

  const triggerLabel = useMemo(() => {
    const formatted = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      ...(selectedDate.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' as const } : {}),
    }).format(selectedDate)
    return value === resolvedTodayKey ? `${t.common.today} · ${formatted}` : formatted
  }, [locale, resolvedTodayKey, selectedDate, t.common.today, value])

  const calendarDays = useMemo(() => {
    const first = monthStart(viewMonth)
    // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6.
    const startOffset = (first.getDay() + 6) % 7
    const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - startOffset)
    return Array.from({ length: 42 }, (_, i) => {
      const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i)
      return {
        date,
        key: toDateKey(date),
        inMonth: sameMonth(date, viewMonth),
      }
    })
  }, [viewMonth])

  const maxMonth = maxDate ? monthStart(parseDateKey(maxDate)) : null
  const canGoNext = !maxMonth || addMonths(viewMonth, 1) <= maxMonth

  function handleSelect(dateKey: string) {
    if (maxDate && dateKey > maxDate) return
    onChange(dateKey)
    setOpen(false)
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={t.common.selectDate}
          className={clsx(
            'inline-flex min-h-[36px] items-center gap-2 rounded-full border border-line bg-surface-1 px-3.5 py-1.5 text-sm font-medium text-ink-hi shadow-elevation-1 transition-colors hover:border-line-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text/70',
            open && 'border-accent/50 bg-surface-2',
            className,
          )}
        >
          <Calendar className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
          <span>{triggerLabel}</span>
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 w-[19rem] rounded-2xl border border-line bg-surface-1/95 p-3.5 shadow-elevation-2 backdrop-blur-xl animate-scale-in focus:outline-none"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setViewMonth((prev) => addMonths(prev, -1))}
              aria-label={t.common.previousMonth}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-mid transition-colors hover:bg-surface-2 hover:text-ink-hi focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text/70"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-sm font-semibold text-ink-hi capitalize">{monthLabel}</div>
            <button
              type="button"
              onClick={() => setViewMonth((prev) => addMonths(prev, 1))}
              disabled={!canGoNext}
              aria-label={t.common.nextMonth}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-mid transition-colors hover:bg-surface-2 hover:text-ink-hi focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text/70 disabled:pointer-events-none disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 gap-1 text-center">
            {weekdayLabels.map((label, i) => (
              <div key={i} className="py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-low">
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1" role="grid">
            {calendarDays.map(({ date, key, inMonth }) => {
              const isSelected = key === value
              const isToday = key === resolvedTodayKey
              const isDisabled = Boolean(maxDate && key > maxDate)

              return (
                <button
                  key={key}
                  type="button"
                  disabled={isDisabled}
                  aria-pressed={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                  onClick={() => handleSelect(key)}
                  className={clsx(
                    'flex h-9 w-full items-center justify-center rounded-xl text-xs font-medium num transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text/70',
                    isSelected
                      ? 'bg-accent-fill font-semibold text-accent-contrast shadow-accent-glow'
                      : isToday
                        ? 'bg-accent/10 font-semibold text-accent-text ring-1 ring-inset ring-accent/40 hover:bg-accent/20'
                        : inMonth
                          ? 'text-ink-hi hover:bg-surface-2'
                          : 'text-ink-low/50 hover:bg-surface-2/60 hover:text-ink-mid',
                    isDisabled && 'pointer-events-none opacity-30',
                  )}
                >
                  {date.getDate()}
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
            <button
              type="button"
              onClick={() => handleSelect(resolvedTodayKey)}
              className={clsx(
                'rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text/70',
                value === resolvedTodayKey
                  ? 'text-ink-low hover:bg-surface-2 hover:text-ink-mid'
                  : 'text-accent-text hover:bg-accent/10',
              )}
            >
              {t.common.today}
            </button>
            <Popover.Close asChild>
              <button
                type="button"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-mid transition-colors hover:bg-surface-2 hover:text-ink-hi focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text/70"
              >
                {t.common.close}
              </button>
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
