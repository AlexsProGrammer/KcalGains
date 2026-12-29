import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { WeightQuickAddModal } from '@/components/analytics/WeightQuickAddModal'
import { HistoryList, type HistoryRange } from '@/components/history/HistoryList'
import { db } from '@/db'
import { useT } from '@/i18n'
import { deleteWithUndo } from '@/services/deleteWithUndo'
import type { WeightEntry } from '@/types'

export function WeightHistoryList({ days }: { days: HistoryRange }) {
  const { t, format } = useT()
  const entries = useLiveQuery(() => db.weightLogs.toArray(), [], [])
  const [editing, setEditing] = useState<WeightEntry | null | undefined>(undefined)

  const label = (entry: WeightEntry) => `${format.bodyWeight(entry.weightKg)} ${t.common.kg}`
  const date = (entry: WeightEntry) => format.date(entry.date, { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <>
      <HistoryList
        title={t.history.weights}
        entries={entries}
        days={days}
        dateOf={(entry) => entry.date}
        describe={(entry) => ({ name: label(entry), detail: [date(entry), entry.note].filter(Boolean).join(' · ') })}
        onOpen={setEditing}
        onDelete={(entry) => void deleteWithUndo(db.weightLogs, entry, `${label(entry)} (${date(entry)})`)}
        onAdd={() => setEditing(null)}
        addLabel={t.history.addWeight}
        emptyText={t.history.noWeights}
      />
      <WeightQuickAddModal open={editing !== undefined} entry={editing ?? undefined} onClose={() => setEditing(undefined)} />
    </>
  )
}
