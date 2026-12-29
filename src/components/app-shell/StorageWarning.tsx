import { useSyncExternalStore } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { showToast } from '@/components/ui/toastStore'
import { useT } from '@/i18n'
import { markStorageWarningSeen, storageWarningSeen, subscribeBackupReminder } from '@/services/backupReminder'
import { exportDatabaseToJson } from '@/services/backupService'

/** Shown once, when the browser does not promise to keep the data. */
export function StorageWarning() {
  const { t } = useT()
  const seen = useSyncExternalStore(subscribeBackupReminder, storageWarningSeen)

  if (seen) return null

  async function exportBackup() {
    try {
      const { invalid } = await exportDatabaseToJson()
      // With records set aside, the message stays until the user has seen the details under Data.
      if (Object.keys(invalid).length === 0) markStorageWarningSeen()
      showToast(t.more.exported)
    } catch {
      showToast(t.more.errorExport)
    }
  }

  return (
    <Alert variant="warning" className="mb-4">
      <p>{t.shell.storageWarning}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => void exportBackup()}>{t.shell.exportBackup}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={markStorageWarningSeen}>{t.shell.gotIt}</Button>
      </div>
    </Alert>
  )
}
