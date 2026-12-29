import { Download, Smartphone, X } from 'lucide-react'
import { useState } from 'react'
import { Floating } from '@/components/app-shell/FloatingArea'
import { Button } from '@/components/ui/button'
import { IosInstallInstructionsModal } from '@/components/pwa/IosInstallInstructionsModal'
import { usePWAInstall } from '@/hooks/usePWAInstall'
import { dismissInstallBanner, isInstallBannerSnoozed } from '@/services/installBanner'
import { useT } from '@/i18n'

export function InstallBanner() {
  const { canInstall, platform, promptInstall } = usePWAInstall()
  const [dismissed, setDismissed] = useState(() => isInstallBannerSnoozed())
  const [iosOpen, setIosOpen] = useState(false)
  const { t } = useT()
  if (!canInstall || dismissed) return null

  function dismiss() {
    dismissInstallBanner()
    setDismissed(true)
  }

  return (
    <>
      <Floating>
        <div data-testid="install-banner" className="order-3 flex w-full max-w-sm items-center gap-3 rounded-lg border border-accent/30 bg-surface-2 px-4 py-2 text-sm text-ink-hi shadow-elevation-3">
          <Smartphone className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
          <span className="min-w-0 flex-1">{t.common.installPrompt}</span>
          <Button type="button" size="sm" onClick={() => (platform === 'ios' ? setIosOpen(true) : void promptInstall())}>
            <Download className="h-4 w-4" aria-hidden="true" />{t.common.install}
          </Button>
          <Button type="button" variant="ghost" size="icon" onClick={dismiss} aria-label={t.common.dismiss}>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </Floating>
      <IosInstallInstructionsModal open={iosOpen} onClose={() => setIosOpen(false)} />
    </>
  )
}
