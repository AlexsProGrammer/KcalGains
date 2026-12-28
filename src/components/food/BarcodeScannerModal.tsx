import { Camera, Flashlight, ScanLine } from 'lucide-react'
import { useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { resolveBarcode } from '@/services/barcodeScannerService'
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner'
import type { Food } from '@/types'
import { Dialog } from '@/components/ui/dialog'

type BarcodeScannerModalProps = {
  open: boolean
  onClose: () => void
  onFoodResolved?: (food: Food) => void
}

export function BarcodeScannerModal({ open, onClose, onFoodResolved }: BarcodeScannerModalProps) {
  const { t } = useT()

  return (
    <Dialog open={open} onClose={onClose} eyebrow={t.common.lookup} title={t.common.scanBarcode}>
      {/* Mounted only while open: unmounting stops the camera, however the dialog was closed. */}
      <Scanner onClose={onClose} onFoodResolved={onFoodResolved} />
    </Dialog>
  )
}

function Scanner({ onClose, onFoodResolved }: Omit<BarcodeScannerModalProps, 'open'>) {
  const { t } = useT()
  const [manualBarcode, setManualBarcode] = useState('')
  const [isResolving, setIsResolving] = useState(false)
  const [resolveError, setResolveError] = useState<string | null>(null)
  const [torchEnabled, setTorchEnabled] = useState(false)

  async function handleBarcode(barcode: string) {
    setIsResolving(true)
    setResolveError(null)

    try {
      const { status, food } = await resolveBarcode(barcode)

      if (!food) {
        setResolveError(status === 'offline' ? t.barcode.offline : status === 'error' ? t.barcode.lookupError : t.barcode.noMatch)
        return
      }

      onFoodResolved?.(food)
      onClose()
    } catch {
      setResolveError(t.barcode.lookupError)
    } finally {
      setIsResolving(false)
    }
  }

  const { error: scannerError, isScanning, toggleTorch, videoRef } = useBarcodeScanner({
    enabled: true,
    onDetected: (barcode) => void handleBarcode(barcode),
  })

  return (
    <>
        <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
          <video ref={videoRef} className="h-full w-full object-cover" autoPlay muted playsInline />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-28 w-56 border-2 border-emerald-400 shadow-[0_0_0_999px_rgba(2,6,23,0.45)]" />
          </div>
          <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-slate-950/75 px-3 py-1 text-xs text-slate-200">
            <ScanLine className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            {isScanning ? t.common.searching : t.barcode.startingCamera}
          </div>
          <Button type="button" variant="secondary" size="sm" className="absolute bottom-3 right-3" aria-label={t.barcode.torch} onClick={() => void toggleTorch().then(setTorchEnabled)}>
            <Flashlight className={`h-4 w-4 ${torchEnabled ? 'text-amber-300' : ''}`} aria-hidden="true" />
          </Button>
        </div>

        <div className="space-y-4 pt-4">
          {scannerError ? <Alert variant="warning" title={t.barcode.cameraUnavailable}>{t.barcode.cameraErrors[scannerError]} {t.barcode.useManual}</Alert> : null}
          {resolveError ? <Alert variant="error">{resolveError}</Alert> : null}
          <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); void handleBarcode(manualBarcode) }}>
            <input
              value={manualBarcode}
              onChange={(event) => setManualBarcode(event.target.value)}
              inputMode="numeric"
              pattern="[0-9]+"
              placeholder={t.barcode.placeholder}
              aria-label={t.barcode.manual}
              className="min-h-10 min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-emerald-400"
            />
            <Button type="submit" disabled={!manualBarcode.trim() || isResolving}>
              <Camera className="mr-2 h-4 w-4" aria-hidden="true" />
              {isResolving ? t.common.lookingUp : t.barcode.lookUp}
            </Button>
          </form>
        </div>
    </>
  )
}
