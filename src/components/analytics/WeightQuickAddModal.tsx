import { DecimalTextInput } from '@/components/ui/decimal-input'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { Field, TextInput } from '@/components/ui/field'
import { showToast } from '@/components/ui/toastStore'
import { db } from '@/db'
import { useT } from '@/i18n'
import { weightId } from '@/schemas/weightLog.schema'
import { saveWeight } from '@/services/weightService'
import type { WeightEntry } from '@/types'

type WeightQuickAddModalProps = {
  open: boolean
  onClose: () => void
  /** The selected day when left out. */
  defaultDate?: string
  /** Edits this entry; changing its date moves it. */
  entry?: WeightEntry
}

export function WeightQuickAddModal({ open, ...props }: WeightQuickAddModalProps) {
  // Mounted while open, so that every opening starts with the current day and stored values.
  return open ? <WeightForm {...props} /> : null
}

function WeightForm({ onClose, defaultDate, entry }: Omit<WeightQuickAddModalProps, 'open'>) {
  const { t, format } = useT()
  const selectedDay = useSelectedDay()
  const [pickedDate, setDate] = useState<string | null>(null)
  // `null` shows the stored value of the day.
  const [typedWeight, setWeight] = useState<string | null>(null)
  const [typedNote, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const date = pickedDate ?? entry?.date ?? defaultDate ?? selectedDay.dateKey

  const stored = useLiveQuery(async () => ({ date, entry: await db.weightLogs.where('date').equals(date).first() }), [date])
  const source = entry ?? (stored?.date === date ? stored.entry : undefined)
  const weight = typedWeight ?? (source ? String(source.weightKg) : '')
  const note = typedNote ?? source?.note ?? ''

  async function save(event: FormEvent) {
    event.preventDefault()
    setError(null)

    // A comma is the decimal sign in many languages.
    const weightKg = weight.trim() === '' ? NaN : Number(weight.trim().replace(',', '.'))

    try {
      // `undefined` keeps the stored note, which may not have loaded yet.
      const saved = await db.transaction('rw', db.weightLogs, async () => {
        if (!entry || date === entry.date) return saveWeight(date, weightKg, typedNote ?? entry?.note)
        // The date is part of the ID. An entry of the target day is not overwritten.
        if (await db.weightLogs.get(weightId(date))) return null
        await db.weightLogs.delete(entry.id)
        return saveWeight(date, weightKg, typedNote ?? entry.note)
      })
      if (!saved) return setError(t.targets.weightDateTaken)
      showToast(t.common.weightSaved.replace('{weight}', format.bodyWeight(saved.weightKg)).replace('{date}', format.date(saved.date)))
      onClose()
    } catch {
      setError(t.weight.error)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={entry ? t.weight.editTitle : t.weight.title}
      dirty={pickedDate !== null || typedWeight !== null || typedNote !== null}
      footer={
        <>
          <DialogClose asChild><Button type="button" variant="secondary">{t.common.cancel}</Button></DialogClose>
          <Button type="submit" form="weight-form">{t.weight.save}</Button>
        </>
      }
    >
      <form id="weight-form" className="space-y-3" onSubmit={(event) => void save(event)} noValidate>
        <Field label={t.common.date}>
          <TextInput type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label={t.weight.label}>
          <DecimalTextInput value={weight} aria-invalid={Boolean(error)} onText={setWeight} placeholder={format.bodyWeight(80)} />
        </Field>
        <Field label={t.weight.note}>
          <TextInput value={note} onChange={(event) => setNote(event.target.value)} placeholder={t.weight.notePlaceholder} />
        </Field>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </form>
    </Dialog>
  )
}
