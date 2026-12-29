import type { IScannerControls } from '@zxing/browser'
import { getFoodByBarcode } from '@/db/foodRepository'
import { fetchProductByBarcode, type ProductLookup } from '@/services/openFoodFactsService'

/** The component words these. */
export type CameraError = 'needsHttps' | 'denied' | 'noCamera' | 'failed'

export function cameraError(error: unknown): CameraError {
  const code = error instanceof Error ? error.message : ''
  return code === 'needsHttps' || code === 'denied' || code === 'noCamera' ? code : 'failed'
}

export type BarcodeScannerControls = {
  stop: () => void
  toggleTorch: () => Promise<boolean>
}

async function requestCameraPermission(): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('needsHttps')
  }

  if (typeof window !== 'undefined' && !window.isSecureContext) {
    throw new Error('needsHttps')
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'environment' },
    })
    stream.getTracks().forEach((track) => track.stop())
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      throw new Error('denied')
    }

    if (error instanceof DOMException && error.name === 'NotFoundError') {
      throw new Error('noCamera')
    }

    throw new Error('failed')
  }
}

export async function startBarcodeScanner(
  videoElement: HTMLVideoElement,
  onDetected: (barcode: string) => void,
  onError: (error: Error) => void,
): Promise<BarcodeScannerControls> {
  await requestCameraPermission()

  // The decoder is large, so it is only loaded when the camera is used.
  const { BrowserMultiFormatReader } = await import('@zxing/browser')
  const reader = new BrowserMultiFormatReader()
  let scannerControls: IScannerControls | undefined
  let hasReportedResult = false

  try {
    scannerControls = await reader.decodeFromConstraints(
      { video: { facingMode: 'environment' } },
      videoElement,
      (result, error) => {
        if (result && !hasReportedResult) {
          hasReportedResult = true
          onDetected(result.getText())
        } else if (error && error.name !== 'NotFoundException') {
          onError(error)
        }
      },
    )
  } catch (error) {
    throw error instanceof Error ? error : new Error('failed')
  }

  return {
    stop: () => {
      scannerControls?.stop()
      const stream = videoElement.srcObject
      if (stream instanceof MediaStream) {
        stream.getTracks().forEach((track) => track.stop())
      }
      videoElement.srcObject = null
    },
    toggleTorch: async () => {
      const stream = videoElement.srcObject
      const track = stream instanceof MediaStream ? stream.getVideoTracks()[0] : undefined
      const capabilities = track?.getCapabilities() as (MediaTrackCapabilities & { torch?: boolean }) | undefined

      if (!track || !capabilities?.torch) {
        return false
      }

      const settings = track.getSettings() as MediaTrackSettings & { torch?: boolean }
      const constraints = { advanced: [{ torch: !settings.torch }] } as unknown as MediaTrackConstraints
      await track.applyConstraints(constraints)
      return true
    },
  }
}

/** Looks in the library first, then online. Saves nothing. */
export async function resolveBarcode(barcode: string): Promise<ProductLookup> {
  const normalizedBarcode = barcode.trim()

  if (!normalizedBarcode) {
    return { status: 'not_found' }
  }

  try {
    const localFood = await getFoodByBarcode(normalizedBarcode)
    return localFood ? { status: 'found', food: localFood } : await fetchProductByBarcode(normalizedBarcode)
  } catch {
    return { status: 'error' }
  }
}
