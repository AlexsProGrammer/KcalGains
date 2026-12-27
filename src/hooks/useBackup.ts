import { useState } from 'react'
import { useT } from '@/i18n'
import {
  affectedSections,
  applyImport,
  exportDatabaseToJson,
  previewImport,
  type BackupSectionName,
  type BackupSelection,
  type ImportError,
  type ImportMode,
  type ImportPreview,
  type ImportSummary,
} from '@/services/backupService'

export function useBackupLabels(): Record<BackupSectionName, string> {
  const { t } = useT()
  return {
    foods: t.more.tableFoods,
    meals: t.more.tableMeals,
    workouts: t.more.tableWorkouts,
    dailyLogs: t.more.tableDailyLogs,
    profile: t.more.tableProfile,
    weightLogs: t.more.tableWeights,
    settings: t.more.tableSettings,
    exerciseDefinitions: t.more.tableExercises,
    trainingContext: t.more.tableContext,
    trainingPlans: t.more.tablePlans,
    local: t.more.tableLocal,
  }
}

export function useBackup() {
  const { t } = useT()
  const labels = useBackupLabels()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)

  const errorMessages: Record<ImportError, string> = {
    'invalid-json': t.more.errorInvalidJson,
    'not-a-backup': t.more.errorNotBackup,
    'newer-version': t.more.errorNewerVersion,
    'nothing-selected': t.more.errorNothingSelected,
    'write-failed': t.more.errorWriteFailed,
  }

  async function run(task: () => Promise<void>) {
    setIsLoading(true)
    setError(null)
    setSuccessMessage(null)
    setSummary(null)
    try {
      await task()
    } finally {
      setIsLoading(false)
    }
  }

  const exportBackup = (selection: BackupSelection) =>
    run(async () => {
      try {
        const { invalid } = await exportDatabaseToJson(selection)
        const list = Object.entries(invalid)
          .map(([name, count]) => `${labels[name as BackupSectionName]}: ${count}`)
          .join(', ')
        setSuccessMessage(list ? t.more.exportedWithInvalid.replace('{list}', list) : t.more.exported)
      } catch {
        setError(t.more.errorExport)
      }
    })

  const loadBackup = (file: File) =>
    run(async () => {
      setPreview(null)
      const result = await previewImport(file)
      if (result.success) setPreview(result.preview)
      else setError(errorMessages[result.error])
    })

  /** Resolves to true once the data has been written. */
  async function importPreview(mode: ImportMode, selection: BackupSelection): Promise<boolean> {
    if (!preview) return false
    let imported = false

    await run(async () => {
      const affected = affectedSections(preview, selection)

      if (mode === 'overwrite' && affected.length > 0) {
        try {
          await exportDatabaseToJson(null, 'kcalgains-safety-backup')
        } catch {
          setError(t.more.errorSafetyBackup)
          return
        }

        const list = affected.map((name) => `• ${labels[name]}`).join('\n')
        if (!window.confirm(t.more.overwriteConfirm.replace('{list}', list))) return
      }

      const result = await applyImport(preview, mode, selection)
      if (!result.success) {
        setError(errorMessages[result.error])
        return
      }

      imported = true
      setPreview(null)
      setSummary(result.summary)
      setSuccessMessage(t.more.imported)
      if (result.localFailed) setError(t.more.errorLocalWrite)
    })

    return imported
  }

  return {
    error,
    exportBackup,
    importPreview,
    isLoading,
    loadBackup,
    preview,
    cancelImport: () => setPreview(null),
    successMessage,
    summary,
  }
}
