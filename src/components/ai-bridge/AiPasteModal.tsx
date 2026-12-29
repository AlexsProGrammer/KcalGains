import { ClipboardPaste, Save } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IngestionPreviewTable } from '@/components/ai-bridge/IngestionPreviewTable'
import { SchemaValidationAlert } from '@/components/ai-bridge/SchemaValidationAlert'
import { useSelectedDay } from '@/components/app-shell/SelectedDay'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { SelectInput, TextInput } from '@/components/ui/field'
import { useAiIngestion } from '@/hooks/useAiIngestion'
import { useT } from '@/i18n'
import { readFromClipboard } from '@/services/clipboardService'
import { MEAL_TYPES, mealTypeForTime, type MealType } from '@/services/mealService'

type Props = { open: boolean; onClose: () => void }

export function AiPasteModal({ open, onClose }: Props) {
  const { t, format } = useT()
  const navigate = useNavigate()
  const ingestion = useAiIngestion()
  const selectedDay = useSelectedDay()
  const [mealType, setMealType] = useState<MealType>(() => mealTypeForTime())
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  const date = pickedDate ?? selectedDay.dateKey
  const [clipboardError, setClipboardError] = useState<'clipboardDenied' | 'clipboardUnsupported' | null>(null)

  async function paste() {
    try {
      setClipboardError(null)
      await ingestion.validate(await readFromClipboard())
    } catch (error) {
      setClipboardError(error instanceof Error && error.message === 'clipboardUnsupported' ? 'clipboardUnsupported' : 'clipboardDenied')
    }
  }

  function viewMeal() {
    if (ingestion.savedDate) selectedDay.setDateKey(ingestion.savedDate)
    onClose()
    navigate('/nutrition?tab=log')
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={t.more.aiBridgeTag}
      title={t.more.pasteMealJson}
      footer={
        ingestion.parsedMeal ? (
          ingestion.savedDate ? (
            <Button type="button" onClick={viewMeal}>{t.log.aiViewMeal}</Button>
          ) : (
            <Button type="button" disabled={ingestion.isProcessing} onClick={() => void ingestion.commit(mealType, date)}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {ingestion.isProcessing ? t.log.aiSaving : t.log.aiSave}
            </Button>
          )
        ) : null
      }
    >
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => void paste()}>
          <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
          {t.more.pasteClipboard}
        </Button>
        <span className="self-center text-xs text-ink-low">{t.more.pasteManual}</span>
      </div>
      {clipboardError ? <Alert className="mt-3" variant="warning">{t.ai.errors[clipboardError]}</Alert> : null}
      <textarea
        value={ingestion.rawText}
        onChange={(event) => void ingestion.validate(event.target.value)}
        placeholder={t.more.pasteJsonPlaceholder}
        aria-label={t.more.pasteMealJson}
        className="mt-4 min-h-40 w-full rounded-md border border-line bg-surface-0 p-3 font-mono text-xs text-ink-hi outline-none focus:border-accent"
      />
      <div className="mt-3"><SchemaValidationAlert errors={ingestion.errors} /></div>

      {ingestion.parsedMeal ? (
        <div className="mt-4 space-y-3">
          {ingestion.mismatch ? (
            <Alert variant="warning">
              {t.log.aiTotalsMismatch.replace('{stated}', format.energy(ingestion.mismatch.stated)).replace('{sum}', format.energy(ingestion.mismatch.sum))}
            </Alert>
          ) : null}
          <IngestionPreviewTable items={ingestion.items} links={ingestion.linkedFoods} amounts={ingestion.amounts} onChangeAmount={ingestion.updateAmount} />
          <fieldset disabled={Boolean(ingestion.savedDate)}>
            <legend className="mb-1 text-xs font-medium text-ink-low">{t.log.aiDayAndMeal}</legend>
            <div className="grid grid-cols-2 gap-3">
              <SelectInput aria-label={t.log.meal} value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
                {MEAL_TYPES.map((type) => <option key={type} value={type}>{t.common.mealTypes[type]}</option>)}
              </SelectInput>
              <TextInput type="date" aria-label={t.log.day} value={date} onChange={(event) => setPickedDate(event.target.value)} />
            </div>
          </fieldset>
        </div>
      ) : null}
      {ingestion.savedDate ? <Alert className="mt-4" variant="success">{t.more.mealSaved}</Alert> : null}
    </Dialog>
  )
}
