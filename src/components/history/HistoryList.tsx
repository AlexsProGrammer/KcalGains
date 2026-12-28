import { Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useToday } from '@/hooks/useToday'
import { useT } from '@/i18n'
import { addDays, parseDateKey } from '@/utils/dates'

export type HistoryRange = number | 'all'

const PAGE_SIZE = 20

/** Newest first, limited to the last `days` days. */
export function selectHistory<T>(entries: T[], dateOf: (entry: T) => string, days: HistoryRange, today: string): T[] {
  const from = days === 'all' ? '' : addDays(today, 1 - days)
  return entries
    .filter((entry) => dateOf(entry) >= from)
    .sort((left, right) => dateOf(right).localeCompare(dateOf(left)))
}

type HistoryListProps<T extends { id: string }> = {
  title: string
  entries: T[]
  days: HistoryRange
  dateOf: (entry: T) => string
  /** The text of a row; `name` also labels its delete button. */
  describe: (entry: T) => { name: string; detail: string; badge?: ReactNode }
  onOpen: (entry: T) => void
  onDelete: (entry: T) => void
  onAdd: () => void
  addLabel: string
  emptyText: string
}

export function HistoryList<T extends { id: string }>({ title, entries, days, dateOf, describe, onOpen, onDelete, onAdd, addLabel, emptyText }: HistoryListProps<T>) {
  const { t, locale } = useT()
  const today = useToday()
  // Another range starts from the top again.
  const [page, setPage] = useState({ days, limit: PAGE_SIZE })
  const limit = page.days === days ? page.limit : PAGE_SIZE

  const inRange = selectHistory(entries, dateOf, days, today)
  const hidden = entries.length - inRange.length

  const months: Array<{ month: string; entries: T[] }> = []
  for (const entry of inRange.slice(0, limit)) {
    const month = dateOf(entry).slice(0, 7)
    if (months.at(-1)?.month !== month) months.push({ month, entries: [] })
    months.at(-1)!.entries.push(entry)
  }

  return (
    <Card>
      <CardHeader
        title={title}
        actions={
          <Button type="button" size="sm" variant="secondary" onClick={onAdd}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {addLabel}
          </Button>
        }
      />
      <CardContent className="space-y-3">
        {entries.length === 0 ? <p className="text-ink-low">{emptyText}</p> : null}
        {hidden > 0 ? <p className="text-xs text-ink-low">{t.history.outsideRange.replace('{count}', String(hidden))}</p> : null}

        {months.map(({ month, entries: rows }) => (
          <section key={month} className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-low">
              {parseDateKey(`${month}-01`).toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
            </h3>
            <ul className="space-y-2">
              {rows.map((entry) => {
                const { name, detail, badge } = describe(entry)
                return (
                  <li key={entry.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface-0 pr-1">
                    <button type="button" className="min-h-[44px] min-w-0 flex-1 rounded-lg px-3 py-2 text-left hover:bg-surface-2" onClick={() => onOpen(entry)}>
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium text-ink-hi">{name}</span>
                        {badge}
                      </span>
                      <span className="num block text-xs text-ink-mid">{detail}</span>
                    </button>
                    <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label={t.history.deleteNamed.replace('{name}', name)} onClick={() => onDelete(entry)}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}

        {inRange.length > limit ? (
          <Button type="button" variant="ghost" className="w-full" onClick={() => setPage({ days, limit: limit + PAGE_SIZE })}>
            {t.history.showMore}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}
