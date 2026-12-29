import { RefreshCw } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'

export function ReloadPrompt() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()
  const { t } = useT()
  if (!needRefresh) return null
  return <div className="fixed right-4 top-4 z-50 flex items-center gap-3 rounded-lg border border-info/30 bg-surface-1 px-4 py-3 text-sm text-ink-hi shadow-xl"><RefreshCw className="h-4 w-4 text-info" />{t.common.newVersion}<Button type="button" size="sm" onClick={() => void updateServiceWorker(true)}>{t.common.refresh}</Button></div>
}
