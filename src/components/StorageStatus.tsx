import { useSyncExternalStore } from 'react'
import { HardDrive, ShieldCheck, ShieldOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useT } from '@/i18n'
import { useStoragePersistence } from '@/hooks/useStoragePersistence'
import { isBackupDue, lastExportAt, subscribeBackupReminder } from '@/services/backupReminder'
import { toDateKey } from '@/utils/dates'

export function StorageStatus() {
  const { t, format } = useT()
  const formatMegabytes = (bytes: number | null) => (bytes === null ? t.common.unavailable : `${format.macro(bytes / (1024 * 1024))} MB`)
  const { isPersisted, quotaUsageBytes, quotaTotalBytes, requestPermission } = useStoragePersistence()
  const lastExport = useSyncExternalStore(subscribeBackupReminder, lastExportAt)
  const StatusIcon = isPersisted ? ShieldCheck : ShieldOff
  const statusLabel = isPersisted === null ? t.more.storageChecking : isPersisted ? t.more.storageGranted : t.more.storageUnavailable

  return (
    <Card>
      <CardHeader icon={<HardDrive />} title={t.more.browserStorage} />
      <CardContent>
        <div className="flex items-center gap-2 font-medium text-ink-hi">
          <StatusIcon className={isPersisted ? 'h-4 w-4 text-success' : 'h-4 w-4 text-warning'} aria-hidden="true" />
          <span className={`rounded-full border px-2 py-0.5 text-xs ${isPersisted ? 'border-success/30 bg-success/10 text-success' : 'border-warning/30 bg-warning/10 text-warning'}`}>
            {statusLabel}
          </span>
        </div>
        <p className="mt-2">{t.more.storageUsage.replace('{used}', formatMegabytes(quotaUsageBytes)).replace('{total}', formatMegabytes(quotaTotalBytes))}</p>
        {isBackupDue(lastExport) ? (
          <p className="mt-2 text-sm text-ink-mid">
            {lastExport === null ? t.more.backupNever : t.more.backupOld.replace('{date}', format.date(toDateKey(new Date(lastExport))))}
          </p>
        ) : null}
        {isPersisted === false ? (
          <div className="mt-3">
            <Button type="button" size="sm" onClick={() => void requestPermission()}>{t.more.allowPersistent}</Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
