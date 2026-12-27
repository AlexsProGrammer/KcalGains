import { Share } from 'lucide-react'
import { Dialog } from '@/components/ui/dialog'

type Props = { open: boolean; onClose: () => void }
export function IosInstallInstructionsModal({ open, onClose }: Props) {
  return (
    <Dialog open={open} onClose={onClose} eyebrow="iPhone installation" title="Add KcalGains to your Home Screen">
      <ol className="space-y-4 text-sm text-slate-300"><li><strong className="text-slate-100">1.</strong> In Safari, tap the <Share className="mx-1 inline h-4 w-4 text-sky-300" /> share icon.</li><li><strong className="text-slate-100">2.</strong> Scroll down and choose “Add to Home Screen”.</li><li><strong className="text-slate-100">3.</strong> Confirm with “Add” in the top-right corner.</li></ol><p className="mt-5 rounded-md border border-emerald-400/20 bg-emerald-400/5 p-3 text-xs leading-5 text-slate-400">Opening the app from the Home Screen gives it a standalone storage container and helps protect local data from iOS cache cleanup.</p>
    </Dialog>
  )
}
