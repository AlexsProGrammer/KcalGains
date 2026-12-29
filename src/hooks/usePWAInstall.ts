import { useEffect, useState, useSyncExternalStore } from 'react'
import { isNativeInstallPromptAvailable, promptNativeInstall, subscribeToInstallPrompt } from '@/services/pwaService'
import { getPlatform, isIosSafari, isStandalone, type Platform } from '@/utils/platformDetect'

export function usePWAInstall() {
  const isInstallable = useSyncExternalStore(subscribeToInstallPrompt, isNativeInstallPromptAvailable, () => false)
  const [isInstalled, setIsInstalled] = useState(isStandalone)
  const [platform] = useState<Platform>(getPlatform)

  useEffect(() => {
    const onInstalled = () => setIsInstalled(true)
    window.addEventListener('appinstalled', onInstalled)
    return () => window.removeEventListener('appinstalled', onInstalled)
  }, [])

  async function promptInstall(): Promise<void> {
    await promptNativeInstall()
    setIsInstalled(isStandalone())
  }

  /** iOS has no install prompt; only Safari can add the app to the home screen. */
  const canInstall = !isInstalled && (platform === 'ios' ? isIosSafari() : isInstallable)

  return { canInstall, isInstalled, platform, promptInstall }
}
