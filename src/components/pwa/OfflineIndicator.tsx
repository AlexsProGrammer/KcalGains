import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Floating } from '@/components/app-shell/FloatingArea'
import { useT } from '@/i18n'

export function OfflineIndicator() {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)
  const { t } = useT()
  useEffect(() => {
    const online = () => setOffline(false)
    const offline = () => setOffline(true)
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline) }
  }, [])
  if (!offline) return null
  return (
    <Floating>
      <div role="status" className="order-2 flex items-center gap-2 self-start rounded-full border border-warning/40 bg-surface-2 px-3 py-2 text-xs text-warning shadow-elevation-3">
        <WifiOff className="h-4 w-4" aria-hidden="true" /> {t.common.offline}
      </div>
    </Floating>
  )
}
