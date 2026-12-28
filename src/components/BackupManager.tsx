import { Check, Copy, Download, FileJson, Sparkles, Upload } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { BackupPreview } from '@/components/BackupPreview'
import { useBackup, useBackupLabels } from '@/hooks/useBackup'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, SelectInput } from '@/components/ui/field'
import { copyToClipboard } from '@/services/clipboardService'
import { useT } from '@/i18n'
import { extractJsonFromText } from '@/services/aiResponseParserService'
import {
  BACKUP_SECTIONS,
  DEFAULT_BACKUP_SELECTION,
  type BackupSectionName,
  type BackupSelection,
  type ImportMode,
} from '@/services/backupService'
import { generateBackupImportPrompt } from '@/services/promptSynthesizerService'

export function BackupManager() {
  const { t } = useT()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [mode, setMode] = useState<ImportMode>('merge')
  const [selection, setSelection] = useState<BackupSelection>({ ...DEFAULT_BACKUP_SELECTION })
  const [sourceText, setSourceText] = useState('')
  const [responseText, setResponseText] = useState('')
  const [copied, setCopied] = useState(false)
  const [pasteError, setPasteError] = useState<'noJson' | 'incompleteJson' | null>(null)
  const { cancelImport, error, exportBackup, importPreview, isLoading, loadBackup, preview, successMessage, summary } = useBackup()
  const labels = useBackupLabels()

  function updateSelection(section: BackupSectionName, nextValue: boolean) {
    setSelection((current) => ({ ...current, [section]: nextValue }))
  }

  async function handleFile(file: File | undefined) {
    if (file) await loadBackup(file)
  }

  async function copyImportPrompt() {
    const success = await copyToClipboard(generateBackupImportPrompt(sourceText))
    setCopied(success)
  }

  async function importPastedResponse() {
    setPasteError(null)

    let json: string
    try {
      json = extractJsonFromText(responseText)
    } catch (extractError) {
      const code = extractError instanceof Error && extractError.message === 'incompleteJson' ? 'incompleteJson' : 'noJson'
      setPasteError(code)
      return
    }

    await loadBackup(new File([json], 'ai-import.json', { type: 'application/json' }))
  }

  async function confirmImport() {
    if (await importPreview(mode, selection)) setResponseText('')
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    void handleFile(event.dataTransfer.files[0])
  }

  return (
    <Card>
      <CardHeader icon={<FileJson />} title={t.more.backupRestore} />
      <CardContent>
        <p>{t.more.backupDesc}</p>
        <Field
          className="mt-4 max-w-xs"
          label={t.more.importMode}
          hint={mode === 'merge' ? t.more.mergeHint : t.more.overwriteHint}
        >
          <SelectInput value={mode} onChange={(event) => setMode(event.target.value as ImportMode)}>
            <option value="merge">{t.more.mergeOpt}</option>
            <option value="overwrite">{t.more.overwriteOpt}</option>
          </SelectInput>
        </Field>
        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/40 p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{t.more.backupContents}</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {BACKUP_SECTIONS.map((section) => (
              <label key={section} className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950/60 px-2 py-2 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(selection[section])}
                  onChange={(event) => updateSelection(section, event.target.checked)}
                />
                {labels[section]}
              </label>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="button" onClick={() => void exportBackup(selection)} disabled={isLoading}>
            <Download className="mr-2 h-4 w-4" aria-hidden="true" />
            {t.more.exportBackup}
          </Button>
          <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={isLoading}>
            <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
            {t.more.importBackup}
          </Button>
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              void handleFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </div>
        <div
          className={`mt-4 rounded-md border border-dashed px-4 py-5 text-center text-sm transition-colors ${isDragging ? 'border-accent/40 bg-accent/10 text-accent-text' : 'border-slate-700 text-slate-500'}`}
          onDragEnter={(event) => {
            event.preventDefault()
            setIsDragging(true)
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {t.more.dropBackup}
        </div>

        <div className="mt-5 rounded-md border border-accent/30 bg-accent/5 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Sparkles className="h-4 w-4 text-accent-text" aria-hidden="true" />
            {t.more.aiImportTitle}
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            {t.more.aiImportDesc}
          </p>

          <Field className="mt-3" label={t.more.trackedMeals} hint={t.more.trackedMealsHint}>
            <textarea
              value={sourceText}
              onChange={(event) => {
                setSourceText(event.target.value)
                setCopied(false)
              }}
              placeholder={t.ai.importExample}
              className="min-h-24 w-full rounded-md border border-slate-700 bg-slate-950 p-3 text-xs text-slate-100 outline-none focus:border-emerald-400"
            />
          </Field>

          <div className="mt-3 flex items-center gap-3">
            <Button type="button" size="sm" onClick={() => void copyImportPrompt()}>
              <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
              {t.more.copyImportPrompt}
            </Button>
            {copied ? (
              <span className="flex items-center gap-1 text-xs text-emerald-300">
                <Check className="h-4 w-4" aria-hidden="true" />
                {t.more.copied}
              </span>
            ) : null}
          </div>

          <Field className="mt-4" label={t.more.pasteAiJson} hint={t.more.pasteAiJsonHint}>
            <textarea
              value={responseText}
              onChange={(event) => setResponseText(event.target.value)}
              placeholder='{ "version": 1, "exportedAt": "...", "foods": [...] }'
              className="min-h-24 w-full rounded-md border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 outline-none focus:border-emerald-400"
            />
          </Field>

          <Button
            className="mt-3"
            type="button"
            size="sm"
            variant="secondary"
            disabled={isLoading || responseText.trim().length === 0}
            onClick={() => void importPastedResponse()}
          >
            <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
            {t.more.importPasted.replace('{mode}', mode === 'merge' ? t.more.mergeShort : t.more.overwriteShort)}
          </Button>

          {pasteError ? <Alert className="mt-3" variant="warning">{t.ai.errors[pasteError]}</Alert> : null}
        </div>
        {preview ? (
          <BackupPreview
            preview={preview}
            mode={mode}
            selection={selection}
            disabled={isLoading}
            onImport={() => void confirmImport()}
            onCancel={cancelImport}
          />
        ) : null}
        {successMessage ? <Alert className="mt-4" variant="success">{successMessage}</Alert> : null}
        {summary ? (
          <div className="mt-3 overflow-hidden rounded-md border border-slate-800">
            <div className="grid grid-cols-4 gap-2 border-b border-slate-800 px-3 py-2 text-xs uppercase tracking-wide text-slate-500">
              <span>{t.more.tableCol}</span>
              <span>{t.more.addedCol}</span>
              <span>{t.more.updatedCol}</span>
              <span>{t.more.skippedCol}</span>
            </div>
            {Object.entries(summary).map(([table, counts]) => (
              <div key={table} className="grid grid-cols-4 gap-2 border-b border-slate-800 px-3 py-2 text-sm text-slate-300 last:border-0">
                <span>{labels[table as BackupSectionName]}</span>
                <span>{counts.added}</span>
                <span>{counts.updated}</span>
                <span>{counts.skipped}</span>
              </div>
            ))}
          </div>
        ) : null}
        {error ? (
          <Alert className="mt-4" variant="error" title={t.more.backupErrorTitle}>
            <p>{error}</p>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  )
}
