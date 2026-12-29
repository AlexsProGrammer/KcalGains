import { getLabels } from '@/i18n/labels'
import { Search } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '@/db'
import { useT } from '@/i18n'
import type { ExerciseDefinition } from '@/types'
import { Dialog } from '@/components/ui/dialog'

type Props = { open: boolean; onClose: () => void; onSelect: (exercise: ExerciseDefinition) => void }
export function ExercisePickerModal({ open, onClose, onSelect }: Props) {
  const { t } = useT()
  const [query, setQuery] = useState('')
  const exercises = useLiveQuery(() => db.exerciseDefinitions.orderBy('name').toArray(), [], [])
  const categories = getLabels(t).category
  const filtered = exercises.filter((exercise) => `${exercise.name} ${categories[exercise.category]}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <Dialog open={open} onClose={onClose} title={t.train.chooseExercise}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-low" aria-hidden="true" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.train.searchMovement} aria-label={t.train.searchMovement} className="min-h-10 w-full rounded border border-line bg-surface-0 pl-10 text-sm text-ink-hi" />
      </div>
      <div className="mt-3 space-y-1">
        {filtered.map((exercise) => (
          <button key={exercise.id} type="button" onClick={() => { onSelect(exercise); onClose() }} className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded px-3 py-2 text-left text-sm text-ink-hi hover:bg-surface-2">
            <span>{exercise.name}</span>
            <span className="text-xs uppercase text-ink-low">{categories[exercise.category]}</span>
          </button>
        ))}
      </div>
    </Dialog>
  )
}
