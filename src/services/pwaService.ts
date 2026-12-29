type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()

function setPrompt(prompt: BeforeInstallPromptEvent | null) {
  deferredPrompt = prompt
  listeners.forEach((listener) => listener())
}

// The browser offers installation once, often before any component is mounted, so listen from the start.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    setPrompt(event as BeforeInstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setPrompt(null))
}

export function subscribeToInstallPrompt(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function isNativeInstallPromptAvailable(): boolean {
  return deferredPrompt !== null
}

export async function promptNativeInstall(): Promise<boolean> {
  if (!deferredPrompt) return false
  const prompt = deferredPrompt
  setPrompt(null)
  await prompt.prompt()
  return (await prompt.userChoice).outcome === 'accepted'
}
