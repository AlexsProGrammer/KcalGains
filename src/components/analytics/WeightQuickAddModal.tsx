import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { db } from '@/db'
import { WeightEntrySchema } from '@/schemas/weightLog.schema'
import { useToday } from '@/hooks/useToday'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { showToast } from '@/components/ui/toastStore'
import { useT } from '@/i18n'

type WeightQuickAddModalProps = {
  open: boolean
  onClose: () => void
  defaultDate?: string
}

export function WeightQuickAddModal({ open, onClose, defaultDate }: WeightQuickAddModalProps) {
  const { t } = useT()
  const today = useToday()
  // Empty until the user picks a date, so the default follows the selected day.
  const [pickedDate, setDate] = useState('')
  const date = pickedDate || defaultDate || today
  const [weightKg, setWeightKg] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  function close() {
    setDate('')
    setWeightKg('')
    setNote('')
    setError(null)
    onClose()
  }

  async function handleSave() {
    setError(null)

    try {
      const value = Number(weightKg)
      const entry = WeightEntrySchema.parse({
        id: crypto.randomUUID(),
        date,
        weightKg: value,
        smoothedWeightKg: value,
        note: note.trim() || undefined,
      })

      await db.weightLogs.put(entry)
      showToast(t.common.weightSaved.replace('{weight}', entry.weightKg.toFixed(1)).replace('{date}', entry.date))
      close()
    } catch {
      setError('Enter a valid weight between 30 and 350 kg.')
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      size="sm"
      title="Log weight"
      dirty={Boolean(pickedDate || weightKg || note)}
      footer={
        <>
          <DialogClose asChild><Button type="button" variant="secondary">{t.common.cancel}</Button></DialogClose>
          <Button type="button" onClick={() => void handleSave()}>Save weight</Button>
        </>
      }
    >
        <div className="space-y-3">
          <label className="block text-sm text-ink-mid">
            <span className="mb-1 block text-xs uppercase tracking-[0.12em] text-ink-low">Date</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="min-h-10 w-full rounded-md border border-line bg-surface-0 px-3 text-ink-hi" />
          </label>

          <label className="block text-sm text-ink-mid">
            <span className="mb-1 block text-xs uppercase tracking-[0.12em] text-ink-low">Weight (kg)</span>
            <input type="number" min="30" max="350" step="0.1" value={weightKg} onChange={(event) => setWeightKg(event.target.value)} placeholder="80.0" className="min-h-10 w-full rounded-md border border-line bg-surface-0 px-3 text-ink-hi" />
          </label>

          <label className="block text-sm text-ink-mid">
            <span className="mb-1 block text-xs uppercase tracking-[0.12em] text-ink-low">Note</span>
            <input type="text" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Morning" className="min-h-10 w-full rounded-md border border-line bg-surface-0 px-3 text-ink-hi" />
          </label>

          {error ? <p className="text-sm text-red-400">{error}</p> : null}
        </div>
    </Dialog>
  )
}
