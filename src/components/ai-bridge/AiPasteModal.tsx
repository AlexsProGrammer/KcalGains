import { ClipboardPaste } from 'lucide-react'
import { useState } from 'react'
import { readFromClipboard } from '@/services/clipboardService'
import { useAiIngestion } from '@/hooks/useAiIngestion'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { useT } from '@/i18n'
import { SchemaValidationAlert } from '@/components/ai-bridge/SchemaValidationAlert'
import { IngestionPreviewTable } from '@/components/ai-bridge/IngestionPreviewTable'
import { Dialog } from '@/components/ui/dialog'

type Props = { open: boolean; onClose: () => void }
export function AiPasteModal({ open, onClose }: Props) {
  const { t } = useT()
  const ingestion = useAiIngestion()
  const [clipboardError, setClipboardError] = useState<string | null>(null)
  
  async function paste() { try { setClipboardError(null); await ingestion.validate(await readFromClipboard()) } catch (error) { setClipboardError(error instanceof Error ? error.message : t.more.aiBridgeTitle) } }
  return <Dialog open={open} onClose={onClose} size="lg" eyebrow={t.more.aiBridgeTag} title={t.more.pasteMealJson}><div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" onClick={() => void paste()}><ClipboardPaste className="mr-2 h-4 w-4" />{t.more.pasteClipboard}</Button><span className="self-center text-xs text-slate-500">{t.more.pasteManual}</span></div>{clipboardError ? <Alert className="mt-3" variant="warning">{clipboardError}</Alert> : null}<textarea value={ingestion.rawText} onChange={(event) => { ingestion.setRawText(event.target.value); void ingestion.validate(event.target.value) }} placeholder={t.more.pasteJsonPlaceholder} className="mt-4 min-h-40 w-full rounded-md border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 outline-none focus:border-emerald-400" /><div className="mt-3"><SchemaValidationAlert errors={ingestion.errors} /></div>{ingestion.parsedMeal ? <div className="mt-4"><IngestionPreviewTable meal={ingestion.parsedMeal} links={ingestion.linkedFoods} isProcessing={ingestion.isProcessing} onChangeGrams={ingestion.updateItem} onCommit={() => void ingestion.commit()} /></div> : null}{ingestion.isCommitted ? <Alert className="mt-4" variant="success">{t.more.mealSaved}</Alert> : null}</Dialog>
}
