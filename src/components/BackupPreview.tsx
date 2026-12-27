import { Button } from '@/components/ui/button'
import { useBackupLabels } from '@/hooks/useBackup'
import { useT } from '@/i18n'
import {
  affectedSections,
  BACKUP_SECTIONS,
  normalizeBackupSelection,
  type BackupSectionName,
  type BackupSelection,
  type ImportMode,
  type ImportPreview,
} from '@/services/backupService'

type Props = {
  preview: ImportPreview
  mode: ImportMode
  selection: BackupSelection
  disabled: boolean
  onImport: () => void
  onCancel: () => void
}

export function BackupPreview({ preview, mode, selection, disabled, onImport, onCancel }: Props) {
  const { t } = useT()
  const labels = useBackupLabels()
  const include = normalizeBackupSelection(selection)
  const affected = affectedSections(preview, selection)

  function describe(name: BackupSectionName) {
    const { present, current, skipped, ...rest } = name === 'local' ? preview.local : preview.tables[name]
    const count = 'records' in rest
      ? rest.records.length
      : Object.values(rest.data).reduce<number>((sum, value) => sum + (Array.isArray(value) ? value.length : 1), 0)
    const template = !present
      ? t.more.previewUntouched
      : !include[name]
        ? t.more.previewNotSelected
        : name === 'local'
          ? t.more.previewLocal
          : mode === 'overwrite'
            ? t.more.previewReplace
            : t.more.previewMerge
    const text = template.replace('{current}', String(current)).replace('{count}', String(count))

    return skipped > 0 ? `${text} · ${t.more.previewSkipped.replace('{skipped}', String(skipped))}` : text
  }

  return (
    <section className="mt-4 rounded-md border border-accent/30 bg-accent/5 p-4" aria-label={t.more.previewTitle}>
      <h3 className="text-sm font-semibold text-slate-100">{t.more.previewTitle}</h3>
      <dl className="mt-2 divide-y divide-slate-800 text-sm">
        {BACKUP_SECTIONS.map((name) => (
          <div key={name} className="flex flex-wrap justify-between gap-x-4 py-1.5">
            <dt className="text-slate-300">{labels[name]}</dt>
            <dd className={affected.includes(name) ? 'text-slate-100' : 'text-slate-500'}>{describe(name)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex flex-wrap gap-3">
        <Button type="button" onClick={onImport} disabled={disabled || affected.length === 0}>
          {mode === 'overwrite' ? t.more.confirmOverwrite : t.more.confirmMerge}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={disabled}>
          {t.more.cancelImport}
        </Button>
      </div>
    </section>
  )
}
