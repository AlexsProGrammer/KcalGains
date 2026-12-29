import { useT } from '@/i18n'
import { Share } from 'lucide-react'
import { Dialog } from '@/components/ui/dialog'

type Props = { open: boolean; onClose: () => void }
export function IosInstallInstructionsModal({ open, onClose }: Props) {
  const { t } = useT()
  return (
    <Dialog open={open} onClose={onClose} eyebrow={t.pwa.iosEyebrow} title={t.pwa.iosTitle}>
      <ol className="space-y-4 text-sm text-ink-mid">
        <li><strong className="text-ink-hi">1.</strong> {t.pwa.iosShareBefore} <Share className="mx-1 inline h-4 w-4 text-info" /> {t.pwa.iosShareAfter}</li>
        <li><strong className="text-ink-hi">2.</strong> {t.pwa.iosAdd}</li>
        <li><strong className="text-ink-hi">3.</strong> {t.pwa.iosConfirm}</li>
      </ol>
      <p className="mt-5 rounded-md border border-accent/20 bg-accent/5 p-3 text-xs leading-5 text-ink-mid">{t.pwa.iosNote}</p>
    </Dialog>
  )
}
